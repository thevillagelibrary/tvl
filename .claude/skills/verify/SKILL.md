---
name: verify
description: Verify a change to the Village Library website in the running app. Starts the dev server, uses the site in a real browser as a visitor would, tries to break the change, and reports with screenshots and output. Use when asked to verify, test or check a change, or to prove that a fix works.
---

# Verify a change

Show whether the change works by using the site, not by reading the code. The project has no test suite, so the running app is the evidence. Report what you find; don't fix the code unless the user asks.

## 1. Work out what to test

Use the change the user names. Otherwise use the uncommitted diff, or the last commit if there is none. Work out which pages a visitor would see it on, including shared code: `getFutureEvents` feeds both `/` and `/upcomingevents`, for example. Write down what the visitor should see before you look.

If the change can't be seen in the browser (docs, comments), say so and stop.

## 2. Start the app

Run this in the background from the project root. It avoids `npm run dev`, which opens a browser window on the user's screen:

```bash
npx vite --port 5199 --strictPort
```

Wait until `curl -sf http://localhost:5199/` answers. If the port is taken, use another and pass it to the driver as the base URL; the server already there isn't yours to stop.

The app needs the user's `.env` for live data. Never print that file or its values.

## 3. Use it like a visitor

Write a steps file in a temporary folder outside the repo and run it with [drive.mjs](drive.mjs), which drives the installed Chrome without adding packages:

```bash
node .claude/skills/verify/drive.mjs <temp>/steps.mjs <temp>/evidence
```

```js
export default async ({ goto, click, text, shot, check, setDate, mockSheet, phone }) => {
  await goto('/');
  await click('a', 'Donate');
  const seen = await text('main');
  check('Donate page opens', seen.includes('Donate'), seen);
  await shot('donate');
};
```

| Tool | What it does |
|---|---|
| `goto(path)` | Opens a page and waits for it to settle |
| `click(selector, exactText?)` | Real mouse click; fails if the element is missing or covered |
| `text(selector?)`, `eval(js)` | Visible text; any value from the page |
| `check(name, ok, seen)` | Prints PASS or FAIL with what was seen |
| `shot(name, selector?)` | Saves a screenshot of the visible screen, scrolled to the element if one is given |
| `phone()`, `desktop()` | Switches screen size |
| `setDate('2027-01-31T12:00')` | Fakes today's date from the next `goto`; `null` undoes it |
| `mockSheet({ Tab: rows })` | Replaces sheet tabs from the next request. A status such as `500`, or `'offline'`, makes it fail. Tabs left out of a mocked request come back empty, so on `/` mock `Hours` too. `mockSheet()` goes back to live data |

Start on the live data and get to the page by clicking from the home page. Never edit the Google Sheet to set up a test: visitors see it. Use `mockSheet`.

Check that the test can fail. If the user asks for a comparison, the bug is hard to reproduce, or the change is risky, run the same steps on the old code, served from a temporary copy. Don't stash or check out in the user's folder. From the project root, with `OLD` set to a new temporary folder and `<commit>` to the last commit without the change (`HEAD` if the change is uncommitted):

```bash
mkdir -p "$OLD" && git archive <commit> | tar -x -C "$OLD" --exclude public/album
ln -s "$PWD/.env" "$OLD/.env"
cd "$OLD" && npm ci --prefer-offline --ignore-scripts --no-audit --no-fund
npx vite --port 5198 --strictPort   # in the background
```

Don't link or copy the project's `node_modules`. Two servers sharing it overwrite each other's cache and the page fails with "Invalid hook call", and copying is very slow because Dropbox keeps most of those files online-only. The old code counts as failing only if its page loads and the check for the bug itself fails.

## 4. Try to break it

Pick the cases that could plausibly break this change, and add ones specific to it:

- **Sheet data:** no rows, blank cells, short rows (Sheets drops trailing blanks), unreadable dates, very long text, characters such as `<`, `&` and `’`
- **Sheet failures:** `500` and `'offline'`
- **Dates:** today, yesterday, month ends, December 31, February 29, late evening
- **Navigation:** opening the address directly, Back, reload, clicking twice
- **Screen:** `phone()`, looking for sideways scrolling or covered text

When something breaks, find out whether the change caused it by trying the same case on the old code.

## 5. Look, then report

Open every screenshot you cite: a check can pass on a page that looks wrong. Then stop the servers you started, remove any temporary copy that links to `.env`, and confirm with `git status` that the repo is as you found it.

Report in this order:

1. **Verdict:** works, broken, or could not verify, in one sentence.
2. **Evidence:** a table of what you did, what you expected and what you saw, with the real output, and full paths to the screenshots.
3. **Attempts to break it:** what held and what didn't, with steps to reproduce. Keep problems the change caused apart from ones that were already there.
4. **Not checked:** anything skipped, and which results used a faked date or sheet data.

Never report a check you didn't run. Browser problems the driver lists belong in the report even if every check passed.
