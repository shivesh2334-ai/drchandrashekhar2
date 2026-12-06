const indiaDateTime = new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'full', timeStyle: 'short', timeZone: 'Asia/Kolkata',
});
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function json(body, status = 200) {
    return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

function validDate(date) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
    const parsed = new Date(date);
    return Number.isFinite(+parsed) && parsed.toISOString().slice(0, 10) === date;
}

async function database(path, method, body, prefer) {
    const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY: key } = process.env;
    const response = await fetch(new URL('/rest/v1/' + path, SUPABASE_URL), {
        method,
        headers: {
            apikey: key,
            Authorization: 'Bearer ' + key,
            'Content-Type': 'application/json',
            ...(prefer && { Prefer: prefer }),
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) throw new Error('Booking database request failed');
    return response.status === 204 ? null : response.json();
}

async function notifyDoctor(id, start) {
    const { TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID } = process.env;
    if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID) return false;

    try {
        const response = await fetch('https://api.telegram.org/bot' + TELEGRAM_BOT_TOKEN + '/sendMessage', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                chat_id: TELEGRAM_CHAT_ID,
                text: [
                    '🩺 North West Heart Centre — New Appointment',
                    'Date and time: ' + indiaDateTime.format(new Date(start)) + ' IST',
                    'Booking reference: ' + id,
                ].join('\n'),
                disable_web_page_preview: true,
            }),
            cache: 'no-store',
            signal: AbortSignal.timeout(5000),
        });
        if (!response.ok || !(await response.json()).ok) throw new Error('Telegram rejected the notification');
    } catch {
        console.error('Telegram notification failed for booking', id);
        return false;
    }

    try {
        await database('clinic_bookings?id=eq.' + id, 'PATCH', {
            telegram_notified_at: new Date().toISOString(),
        }, 'return=minimal');
    } catch {
        console.error('Telegram notification status could not be saved for booking', id);
    }
    return true;
}

async function reserve(request) {
    if (!request.headers.get('Content-Type')?.startsWith('application/json')) {
        return json({ error: 'Use the booking form to submit your appointment.' }, 415);
    }

    let payload;
    try {
        const content = await request.text();
        if (content.length > 2048) return json({ error: 'Booking details are too long.' }, 413);
        payload = JSON.parse(content);
    } catch {
        return json({ error: 'Invalid booking details.' }, 400);
    }

    const { id, start, name, phone } = payload ?? {};
    const patientName = typeof name === 'string' ? name.trim() : '';
    const patientPhone = typeof phone === 'string' ? phone.replace(/[\s()-]/g, '') : '';
    if (typeof id !== 'string' || !uuidPattern.test(id)
        || typeof start !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00\.000Z$/.test(start)
        || !validDate(start.slice(0, 10)) || !Number.isFinite(Date.parse(start))
        || patientName.length < 2 || patientName.length > 80 || /[\x00-\x1f\x7f]/.test(patientName)
        || !/^(?:\+91)?[6-9]\d{9}$/.test(patientPhone)) {
        return json({ error: 'Enter your name, a valid Indian mobile number, and an available time.' }, 400);
    }

    const booking = await database('rpc/clinic_book_slot', 'POST', {
        p_id: id, p_start: start, p_name: patientName,
        p_phone: '+91' + patientPhone.slice(-10),
    });

    if (booking.status === 'unavailable' || booking.status === 'conflict') {
        return json({ error: 'This time is no longer available. Please choose another slot.' }, 409);
    }

    const created = booking.status === 'created';
    const notified = created ? await notifyDoctor(id, start) : booking.notified;
    return json({ id, start, notified }, created ? 201 : 200);
}

export default {
    async fetch(request) {
        if (!['GET', 'POST'].includes(request.method)) {
            return new Response(null, { status: 405, headers: { Allow: 'GET, POST' } });
        }
        if (!['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY']
            .every(key => process.env[key])) {
            return json({ error: 'Online booking is currently unavailable. Please call the clinic.' }, 503);
        }
        try {
            if (request.method === 'POST') return await reserve(request);
            const date = new URL(request.url).searchParams.get('date');
            if (!validDate(date ?? '')) return json({ error: 'Choose a valid appointment date.' }, 400);
            const rows = await database('rpc/clinic_open_slots', 'POST', { p_day: date });
            return json({ slots: rows.map(row => new Date(row.starts_at).toISOString()) });
        } catch {
            console.error('Booking service request failed');
            return json({ error: 'The booking service is temporarily unavailable. Please try again or call the clinic.' }, 503);
        }
    },
};
