// Calendar navigation adapted from Easy My Care's BookingWidget.
// The existing date input remains the source of truth for slot lookups.
(() => {
    const date = document.getElementById('booking-date');
    const fields = document.getElementById('booking-fields');
    const calendar = document.createElement('div');
    calendar.className = 'booking-calendar';
    calendar.innerHTML = `
        <div class="booking-calendar-header">
            <button type="button" data-step="-1" aria-label="Previous month">‹</button>
            <strong aria-live="polite"></strong>
            <button type="button" data-step="1" aria-label="Next month">›</button>
        </div>
        <div class="booking-calendar-grid" aria-hidden="true">
            <span>Su</span><span>Mo</span><span>Tu</span><span>We</span><span>Th</span><span>Fr</span><span>Sa</span>
        </div>
        <div class="booking-calendar-grid" role="group" aria-label="Appointment dates"></div>
    `;

    const heading = calendar.querySelector('strong');
    const days = calendar.querySelector('[role="group"]');
    const arrows = calendar.querySelectorAll('[data-step]');
    const monthFormat = new Intl.DateTimeFormat('en-IN', {
        month: 'long', year: 'numeric', timeZone: 'UTC',
    });
    const dayFormat = new Intl.DateTimeFormat('en-IN', { dateStyle: 'full', timeZone: 'UTC' });
    let month = date.value.slice(0, 7);

    function shiftMonth(key, offset) {
        const value = new Date(key + '-01T00:00:00Z');
        value.setUTCMonth(value.getUTCMonth() + offset);
        return value.toISOString().slice(0, 7);
    }

    function render() {
        const first = new Date(month + '-01T00:00:00Z');
        const lastDay = new Date(new Date(shiftMonth(month, 1) + '-01T00:00:00Z') - 86400000).getUTCDate();
        heading.textContent = monthFormat.format(first);
        arrows[0].disabled = month <= date.min.slice(0, 7);
        arrows[1].disabled = month >= date.max.slice(0, 7);
        days.replaceChildren();
        for (let i = 0; i < first.getUTCDay(); i++) days.append(document.createElement('span'));
        for (let day = 1; day <= lastDay; day++) {
            const key = month + '-' + String(day).padStart(2, '0');
            const value = new Date(key + 'T00:00:00Z');
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = day;
            button.dataset.date = key;
            button.setAttribute('aria-label', dayFormat.format(value));
            button.setAttribute('aria-pressed', String(key === date.value));
            button.disabled = key < date.min || key > date.max || value.getUTCDay() === 0;
            days.append(button);
        }
    }

    fields.prepend(calendar);
    arrows.forEach(arrow => {
        arrow.addEventListener('click', () => {
            month = shiftMonth(month, Number(arrow.dataset.step));
            render();
            if (arrow.disabled) {
                const other = arrows[arrow === arrows[0] ? 1 : 0];
                if (!other.disabled) other.focus();
            }
        });
    });

    days.addEventListener('click', event => {
        const button = event.target.closest('button[data-date]');
        if (!button || button.disabled || fields.disabled) return;
        date.value = button.dataset.date;
        date.dispatchEvent(new Event('change'));
        days.querySelector('[aria-pressed="true"]')?.focus();
    });

    date.addEventListener('change', () => {
        if (date.value && date.validity.valid) month = date.value.slice(0, 7);
        render();
    });

    render();
})();
