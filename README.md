# Uni Time

Turns a screenshot of a UTech Module Timetable into a clear day and week view, and shows which friends are in class or free right now.

## Run it

```
npm install
npm run dev
```

Open http://localhost:3000. Other commands: `npm test`, `npm run lint`, `npm run build`.

To try the friends screens with made-up people, open http://localhost:3000/?demo. It only works with `npm run dev`, and saves nothing.

## Screens

- **Today:** the class you're in or your next one, how long is left, and the rest of the day.
- **Timetable:** day and week views.
- **Friends:** who is in class, for how long, where, and until when; each friend's timetable; and times a group is free together.
- **You:** edit classes, import a new screenshot, sign out or delete the account.

`src/lib/status.ts` works out what someone is doing from their saved classes. It uses Jamaican time on every device. Someone with no classes saved this week is never shown as free, because they may just not have imported it.

## How import works

Screenshots are read in the browser with tesseract.js and are never uploaded. The text reader itself is downloaded from a public CDN on first use.

1. `src/lib/preprocess.ts` cleans up the image, including the white-on-blue date headings.
2. `src/lib/reader.ts` finds each table row, reads it, and counts any row it could not read.
3. `src/lib/parse.ts` turns the text into dated classes. This is the only part tied to UTech's layout.

Students check the result before it is saved. Without an account, a timetable stays in the browser on that device.

## Accounts and friends

Accounts, timetables and friendships are in Supabase. Copy `.env.example` to `.env.local` and fill it in; without it, the app runs with no Friends page.

The rules for who can see what are in `supabase/migrations`. To test them against a local Supabase (needs Docker), run `npx supabase start`, set `TEST_SUPABASE_URL`, `TEST_SUPABASE_KEY` and `TEST_SUPABASE_SECRET` from `npx supabase status`, then run `npm run test:db`.

## Privacy

- Signed-in students can find each other by name. Only accepted friends see a timetable.
- A student's ID must never appear in anything another student can see.
- Never commit a real timetable or screenshot. Tests use made-up people.
