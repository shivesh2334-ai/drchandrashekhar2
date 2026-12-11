# drchandrashekhar2

## Appointment requests

The booking calendar follows Easy My Care's schedule-based appointment flow. It lists future 15-minute slots during North West Heart Centre's published hours in Asia/Kolkata, Monday to Saturday, 09:00–11:00 and 18:00–20:00, up to 30 days ahead. Slot lists come from clinic hours and do not track reservations or holidays. Clinic staff confirm requests and resolve any conflicting requests in their own schedule.

Set `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` in the Vercel project's server-side environment variables and redeploy. Use the doctor's private chat or a private clinic channel. The doctor must start the bot in a private chat, or the bot must have permission to post to the clinic's private destination.

Each delivered request shows an on-screen reference. The clinic's Telegram message includes the same reference, requested time, patient name, and mobile number. Failed or uncertain Telegram delivery prompts the patient to call the clinic. There is no separate booking database or automatic retry.

## Publishing
Upload UTF-8 plain text files under posts/ on main. Name each YYYY-MM-DD-topic.txt. Put the title on line one and the article below it, separating paragraphs with blank lines. Newest filenames appear first. Every .txt here is public after deployment. Keep drafts and patient information out of this repository.

Edit links.json to set youtube (channel), linkedin and x to full HTTPS profile URLs. Add entries inside the videos array in display order, for example
```json
[{"title":"Video title","url":"https://www.youtube.com/watch?v=VIDEO_ID"}]
```
Commit to main to publish. Run node publish.mjs locally to preview public/.
