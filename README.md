# drchandrashekhar2

## Appointment booking

The calendar and Telegram confirmation flow are adapted from Easy My Care. The Vercel site uses `/api/bookings` and a Supabase database. Slots use the published clinic hours in Asia/Kolkata, Monday to Saturday, 09:00–11:00 and 18:00–20:00. The default appointment length is 15 minutes and the calendar opens 30 days ahead. Add dates to `clinic_booking_closures` to close the online calendar for holidays.

1. Apply [supabase/booking.sql](supabase/booking.sql) in the clinic's Supabase project.
2. Set `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (the JWT service-role key), `TELEGRAM_BOT_TOKEN`, and `TELEGRAM_CHAT_ID` as server-side Vercel environment variables. The doctor must start the bot in a private chat, or the bot must have permission to post to the clinic's private destination.
3. Redeploy and make a test reservation. Check that the time disappears from availability, the reference appears on screen, and the Telegram message arrives. Delete the test row from `clinic_bookings` to release the slot.

Telegram receives the appointment time and booking reference. Authorized clinic staff can use the reference to look up the patient's name and mobile number in Supabase. A blank `telegram_notified_at` means delivery has not been recorded. If a notification fails the booking stays reserved, and the patient's confirmation asks them to call the clinic. Bookings still work when Telegram is unconfigured, provided Supabase is configured. There is no automatic re-send.
