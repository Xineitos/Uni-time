# Uni Time

Turns a screenshot of a UTech Module Timetable into a clear day and week view, showing each class's time, room and whether it is online or in person.

## Run it

```
npm install
npm run dev
```

Open http://localhost:3000. Other commands: `npm test`, `npm run lint`, `npm run build`.

## How import works

Screenshots are read in the browser with tesseract.js and are never uploaded. The text reader itself is downloaded from a public CDN on first use.

1. `src/lib/preprocess.ts` cleans up the image, including the white-on-blue date headings.
2. `src/lib/reader.ts` finds each table row, reads it, and counts any row it could not read.
3. `src/lib/parse.ts` turns the text into dated classes. This is the only part tied to UTech's layout.

Students check the result before it is saved. Timetables are currently saved in the browser on that device only.

## Privacy

- A student's ID must never appear in anything another student can see.
- Never commit a real timetable or screenshot. Tests use made-up people.
