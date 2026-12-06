begin;

create table if not exists public.clinic_bookings (
    id uuid primary key,
    starts_at timestamptz not null unique,
    patient_name text not null check (char_length(patient_name) between 2 and 80),
    patient_phone text not null check (patient_phone ~ '^[+]91[6-9][0-9]{9}$'),
    created_at timestamptz not null default now(),
    telegram_notified_at timestamptz
);

create table if not exists public.clinic_booking_closures (
    closed_date date primary key
);

alter table public.clinic_bookings enable row level security;
alter table public.clinic_booking_closures enable row level security;
revoke all on public.clinic_bookings, public.clinic_booking_closures from public, anon, authenticated;
grant select, insert on public.clinic_bookings to service_role;
grant update (telegram_notified_at) on public.clinic_bookings to service_role;
grant select on public.clinic_booking_closures to service_role;

create or replace function public.clinic_day_slots(p_day date)
returns table (starts_at timestamptz)
language sql stable set search_path = ''
as $$
    select slot.value at time zone 'Asia/Kolkata'
    from (
        values (time '09:00', time '11:00'), (time '18:00', time '20:00')
    ) as hours(opens, closes)
    cross join lateral pg_catalog.generate_series(
        p_day + hours.opens, p_day + hours.closes - interval '15 minutes',
        interval '15 minutes'
    ) as slot(value)
    where p_day between (now() at time zone 'Asia/Kolkata')::date
        and (now() at time zone 'Asia/Kolkata')::date + 30
      and extract(isodow from p_day) <= 6
      and slot.value at time zone 'Asia/Kolkata' > now()
      and not exists (
          select 1 from public.clinic_booking_closures where closed_date = p_day
      );
$$;

create or replace function public.clinic_open_slots(p_day date)
returns table (starts_at timestamptz)
language sql stable set search_path = ''
as $$
    select slot.starts_at from public.clinic_day_slots(p_day) as slot
    where not exists (
        select 1 from public.clinic_bookings as booking where booking.starts_at = slot.starts_at
    )
    order by slot.starts_at;
$$;

create or replace function public.clinic_book_slot(
    p_id uuid, p_start timestamptz, p_name text, p_phone text
)
returns jsonb
language plpgsql set search_path = ''
as $$
declare
    booking public.clinic_bookings%rowtype;
begin
    -- Serialize submissions for the same day, including concurrent retries.
    perform pg_catalog.pg_advisory_xact_lock(
        47116, (p_start at time zone 'Asia/Kolkata')::date - date '2000-01-01'
    );

    select * into booking from public.clinic_bookings where id = p_id;
    if found then
        if booking.starts_at <> p_start or booking.patient_name <> p_name or booking.patient_phone <> p_phone then
            return jsonb_build_object('status', 'conflict');
        end if;
        return jsonb_build_object('status', 'existing', 'notified', booking.telegram_notified_at is not null);
    end if;

    if not exists (
        select 1 from public.clinic_day_slots((p_start at time zone 'Asia/Kolkata')::date) as slot
        where slot.starts_at = p_start and slot.starts_at > clock_timestamp()
    ) then
        return jsonb_build_object('status', 'unavailable');
    end if;

    insert into public.clinic_bookings (id, starts_at, patient_name, patient_phone)
    values (p_id, p_start, p_name, p_phone)
    on conflict do nothing;

    if not found then
        return jsonb_build_object('status', 'unavailable');
    end if;

    return jsonb_build_object('status', 'created');
end;
$$;

revoke execute on function public.clinic_day_slots(date), public.clinic_open_slots(date),
    public.clinic_book_slot(uuid, timestamptz, text, text) from public, anon, authenticated;
grant execute on function public.clinic_day_slots(date), public.clinic_open_slots(date),
    public.clinic_book_slot(uuid, timestamptz, text, text) to service_role;

commit;
