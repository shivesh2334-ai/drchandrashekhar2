(() => {
    const byId = id => document.getElementById(id);
    const form = byId('booking-form');
    const fields = byId('booking-fields');
    const date = byId('booking-date');
    const times = byId('booking-times');
    const options = byId('booking-time-options');
    const patient = byId('booking-patient');
    const name = byId('booking-name');
    const phone = byId('booking-phone');
    const reason = byId('booking-reason');
    const next = byId('booking-continue');
    const submit = byId('booking-submit');
    const availability = byId('booking-availability');
    const error = byId('booking-error');
    const call = byId('booking-call');
    const flow = byId('booking-flow');
    const slip = byId('booking-slip');
    const zone = 'Asia/Kolkata';
    const dayKey = new Intl.DateTimeFormat('sv-SE', { timeZone: zone });
    const dayFormat = new Intl.DateTimeFormat('en-IN', { dateStyle: 'full', timeZone: zone });
    const timeFormat = new Intl.DateTimeFormat('en-IN', {
        hour: 'numeric', minute: '2-digit', timeZone: zone,
    });
    let lookup;
    let selected;
    let onlineBooking = false;
    let lastSubmission;

    function resetSlot() {
        selected = undefined;
        onlineBooking = false;
        call.hidden = true;
        options.replaceChildren();
        times.hidden = true;
        next.hidden = true;
        patient.hidden = true;
        patient.disabled = true;
    }

    async function loadSlots() {
        lookup?.abort();
        resetSlot();
        error.textContent = '';
        availability.textContent = '';
        if (!date.value || !date.validity.valid) return;

        lookup = new AbortController();
        const { signal } = lookup;
        availability.textContent = 'Loading scheduled times…';
        try {
            const response = await fetch('/api/bookings?date=' + encodeURIComponent(date.value), { signal });
            const result = await response.json();
            if (signal.aborted) return;
            if (!response.ok) {
                availability.textContent = result.error;
                return;
            }
            if (!result.slots.length) {
                availability.textContent = 'No scheduled times on this date. Choose another day.';
                return;
            }

            byId('booking-times-heading').textContent = 'Scheduled times — ' + dayFormat.format(new Date(result.slots[0]));
            for (const start of result.slots) {
                const button = document.createElement('button');
                button.type = 'button';
                button.dataset.start = start;
                button.setAttribute('aria-pressed', 'false');
                button.textContent = timeFormat.format(new Date(start));
                options.append(button);
            }
            onlineBooking = result.onlineBooking === true;
            availability.textContent = '';
            call.hidden = onlineBooking;
            times.hidden = false;
        } catch {
            if (!signal.aborted) {
                availability.textContent = 'Scheduled times could not be loaded. Try another date or call the clinic.';
            }
        }
    }

    const today = new Date();
    date.min = dayKey.format(today);
    date.max = dayKey.format(new Date(+today + 30 * 86400000));
    fields.disabled = false;
    date.addEventListener('change', loadSlots);

    options.addEventListener('click', event => {
        const button = event.target.closest('button[data-start]');
        if (!button) return;
        options.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed', 'false');
        button.setAttribute('aria-pressed', 'true');
        selected = button.dataset.start;
        error.textContent = '';
        next.hidden = !onlineBooking || !patient.hidden;
    });

    next.addEventListener('click', () => {
        next.hidden = true;
        patient.hidden = false;
        patient.disabled = false;
        name.focus();
    });

    form.addEventListener('submit', async event => {
        event.preventDefault();
        if (!onlineBooking || fields.disabled || patient.disabled || !selected || !form.reportValidity()) return;

        const payload = { start: selected, name: name.value.trim(), phone: phone.value.trim(), reason: reason.value.trim() };
        const submission = JSON.stringify(payload);
        if (lastSubmission?.payload !== submission) {
            lastSubmission = { payload: submission, id: crypto.randomUUID() };
        }

        fields.disabled = true;
        submit.textContent = 'Sending…';
        error.textContent = '';
        try {
            const response = await fetch('/api/bookings', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ...payload, id: lastSubmission.id }),
            });
            const result = await response.json();
            if (!response.ok) {
                if (response.status === 409 || response.status === 503) await loadSlots();
                error.textContent = result.error;
                return;
            }

            const start = new Date(result.start);
            byId('booking-reference').textContent = result.id;
            byId('booking-slip-patient').textContent = payload.name;
            byId('booking-slip-date').textContent = dayFormat.format(start);
            byId('booking-slip-time').textContent = timeFormat.format(start) + ' IST';
            flow.hidden = true;
            slip.hidden = false;
            byId('booking-slip-heading').focus();
        } catch {
            error.textContent = 'We could not verify delivery. Please call the clinic with reference ' + lastSubmission.id + '.';
        } finally {
            fields.disabled = false;
            submit.textContent = 'Confirm Appointment';
        }
    });

    byId('booking-another').addEventListener('click', () => {
        form.reset();
        lastSubmission = undefined;
        slip.hidden = true;
        flow.hidden = false;
        date.dispatchEvent(new Event('change'));
        byId('booking-heading').setAttribute('tabindex', '-1');
        byId('booking-heading').focus();
    });
})();
