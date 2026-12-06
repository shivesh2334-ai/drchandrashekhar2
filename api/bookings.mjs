const indiaDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata' });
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

// Easy My Care's schedule-based slot generation using this clinic's own hours.
function scheduledSlots(day, now = new Date()) {
    const today = indiaDate.format(now);
    const lastDate = indiaDate.format(new Date(+now + 30 * 86400000));
    const midnight = new Date(day + 'T00:00:00+05:30');
    if (day < today || day > lastDate || new Date(day).getUTCDay() === 0) return [];

    const slots = [];
    for (const [opens, closes] of [[9 * 60, 11 * 60], [18 * 60, 20 * 60]]) {
        for (let minute = opens; minute < closes; minute += 15) {
            const start = new Date(+midnight + minute * 60000);
            if (start > now) slots.push(start.toISOString());
        }
    }
    return slots;
}

async function sendTelegram({ id, start, name, phone, reason }, { token, chatId }) {
    const response = await fetch('https://api.telegram.org/bot' + token + '/sendMessage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            chat_id: chatId,
            text: [
                '🩺 North West Heart Centre — Appointment Request',
                'Patient: ' + name,
                'Patient mobile: ' + phone,
                'Requested time: ' + indiaDateTime.format(new Date(start)) + ' IST',
                'Booking reference: ' + id,
                reason ? 'Reason: ' + reason : null,
            ].filter(Boolean).join('\n'),
            disable_web_page_preview: true,
        }),
        cache: 'no-store',
        signal: AbortSignal.timeout(5000),
    });
    const result = await response.json().catch(() => null);
    if (response.ok && result?.ok === true) return null;

    const description = typeof result?.description === 'string' ? result.description.toLowerCase() : '';
    if (response.status === 401 || response.status === 404) return 'invalid_bot_token';
    if (description.includes('chat not found')) return 'chat_not_found';
    if (response.status === 403) return 'bot_cannot_message_chat';
    if (response.status === 429) return 'telegram_rate_limit';
    return 'telegram_http_' + response.status;
}

async function submitRequest(request, telegram) {
    if (request.headers.get('Content-Type')?.split(';')[0].trim() !== 'application/json') {
        return json({ error: 'Use the booking form to submit your appointment request.' }, 415);
    }

    let payload;
    try {
        const content = await request.text();
        if (content.length > 2048) return json({ error: 'Booking details are too long.' }, 413);
        payload = JSON.parse(content);
    } catch {
        return json({ error: 'Invalid booking details.' }, 400);
    }

    const { id, start, name, phone, reason } = payload ?? {};
    const patientName = typeof name === 'string' ? name.trim() : '';
    const visitReason = typeof reason === 'string' ? reason.trim() : '';
    const patientPhone = typeof phone === 'string' ? phone.replace(/[\s()-]/g, '') : '';
    if (typeof id !== 'string' || !uuidPattern.test(id)
        || typeof start !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00\.000Z$/.test(start)
        || !validDate(start.slice(0, 10)) || !Number.isFinite(Date.parse(start))
        || patientName.length < 2 || patientName.length > 80 || /[\x00-\x1f\x7f]/.test(patientName)
        || visitReason.length > 120 || /[\x00-\x1f\x7f]/.test(visitReason)
        || !/^(?:\+91)?[6-9]\d{9}$/.test(patientPhone)) {
        return json({ error: 'Enter your name, a valid Indian mobile number, and a scheduled time.' }, 400);
    }

    if (!scheduledSlots(indiaDate.format(new Date(start))).includes(start)) {
        return json({ error: 'This time is outside the current booking schedule. Please choose another time.' }, 409);
    }

    let failure;
    try {
        failure = await sendTelegram({
            id, start, name: patientName, phone: '+91' + patientPhone.slice(-10), reason: visitReason,
        }, telegram);
        if (!failure) return json({ id, start }, 201);
    } catch (error) {
        failure = error?.name === 'TimeoutError' ? 'telegram_timeout' : 'telegram_network_error';
    }

    console.error('Telegram delivery could not be verified', { reference: id, failure });
    return json({ error: 'We could not verify that your request reached the clinic. Please call the clinic with reference ' + id + '.' }, 502);
}

export default {
    async fetch(request) {
        if (!['GET', 'POST'].includes(request.method)) {
            return new Response(null, { status: 405, headers: { Allow: 'GET, POST' } });
        }
        const telegram = {
            token: process.env.TELEGRAM_BOT_TOKEN?.trim(),
            chatId: process.env.TELEGRAM_CHAT_ID?.trim(),
        };
        const onlineBooking = Boolean(telegram.token && telegram.chatId);
        if (request.method === 'POST') {
            if (!onlineBooking) {
                return json({ error: 'Online appointment requests are currently unavailable. Please call the clinic.' }, 503);
            }
            return submitRequest(request, telegram);
        }
        const day = new URL(request.url).searchParams.get('date') ?? '';
        if (!validDate(day)) return json({ error: 'Choose a valid appointment date.' }, 400);
        return json({ slots: scheduledSlots(day), onlineBooking });
    },
};
