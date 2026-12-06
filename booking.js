(() => {
    const form = document.getElementById('booking-form');
    const fields = document.getElementById('booking-fields');
    const date = document.getElementById('booking-date');
    const time = document.getElementById('booking-time');
    const name = document.getElementById('booking-name');
    const phone = document.getElementById('booking-phone');
    const submit = document.getElementById('booking-submit');
    const availability = document.getElementById('booking-availability');
    const error = document.getElementById('booking-error');
    const confirmation = document.getElementById('booking-confirmation');
    const zone = 'Asia/Kolkata';
    const dateFormat = new Intl.DateTimeFormat('sv-SE', { timeZone: zone });
    const timeFormat = new Intl.DateTimeFormat('en-IN', {
        hour: 'numeric', minute: '2-digit', timeZone: zone,
    });
    const appointmentFormat = new Intl.DateTimeFormat('en-IN', {
        dateStyle: 'full', timeStyle: 'short', timeZone: zone,
    });
    let lookup;
    let lastSubmission;

    function setDateBounds() {
        const today = new Date();
        date.min = dateFormat.format(today);
        date.max = dateFormat.format(new Date(+today + 30 * 86400000));
    }

    async function loadSlots() {
        lookup?.abort();
        submit.disabled = true;
        time.disabled = true;
        time.replaceChildren(new Option('Choose a date first', ''));
        availability.textContent = '';
        if (!date.value || !date.validity.valid) return;

        lookup = new AbortController();
        const { signal } = lookup;
        availability.textContent = 'Checking availability…';
        try {
            const response = await fetch('/api/bookings?date=' + encodeURIComponent(date.value), { signal });
            const result = await response.json();
            if (signal.aborted) return;
            if (!response.ok) {
                availability.textContent = result.error;
                return;
            }
            if (!result.slots.length) {
                availability.textContent = 'No appointments are available on this date. Choose another day.';
                return;
            }

            time.replaceChildren(new Option('Choose an available time', ''));
            for (const start of result.slots) {
                time.add(new Option(timeFormat.format(new Date(start)), start));
            }
            time.disabled = false;
            availability.textContent = result.slots.length + ' available time slots.';
        } catch {
            if (!signal.aborted) {
                availability.textContent = 'Availability is temporarily unavailable. Try another date or call the clinic.';
            }
        }
    }

    setDateBounds();
    date.value = date.min;
    fields.disabled = false;
    date.addEventListener('focus', setDateBounds);
    date.addEventListener('change', () => {
        error.textContent = '';
        confirmation.textContent = '';
        void loadSlots();
    });
    time.addEventListener('change', () => {
        submit.disabled = !time.value;
        confirmation.textContent = '';
        error.textContent = '';
    });

    form.addEventListener('submit', async event => {
        event.preventDefault();
        if (fields.disabled || time.disabled || !form.reportValidity()) return;

        const payload = { start: time.value, name: name.value.trim(), phone: phone.value.trim() };
        const submission = JSON.stringify(payload);
        if (lastSubmission?.payload !== submission) {
            lastSubmission = { payload: submission, id: crypto.randomUUID() };
        }

        fields.disabled = true;
        submit.textContent = 'Confirming…';
        error.textContent = '';
        confirmation.textContent = '';
        try {
            const response = await fetch('/api/bookings', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ...payload, id: lastSubmission.id }),
            });
            const result = await response.json();
            if (!response.ok) {
                error.textContent = result.error;
                if (response.status === 409) await loadSlots();
                return;
            }

            const when = appointmentFormat.format(new Date(result.start));
            confirmation.textContent = 'Appointment booked for ' + when + ' IST. Reference: ' + result.id + '.'
                + (result.notified ? '' : ' We could not verify the clinic notification. Please call the clinic with your reference.');
            name.value = '';
            phone.value = '';
            lastSubmission = undefined;
            await loadSlots();
        } catch {
            error.textContent = 'We could not check the booking result. Retry with the same details or call the clinic.';
        } finally {
            fields.disabled = false;
            submit.textContent = 'Confirm appointment';
        }
    });

    void loadSlots();
})();
