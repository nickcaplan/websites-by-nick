# Working in this repo

Use the [shared QA and release checklist](https://github.com/nickcaplan/site-qa/blob/main/qa/README.md) alongside this repository's own checks.

Guidance for anyone contributing changes, including automated contributors. The requirements are in `docs/PROJECT-BRIEF.md` and important decisions are logged in `docs/decisions.md`; this file covers how to work here.

## What the site is

Multi-page static site (Home, About, Charity, Pricing, Contact and Privacy, with retained Experience routing) with shared CSS (`assets/css/site.css`) and vanilla JS (`assets/js/`). No build step and no runtime dependencies - edit files directly and keep it that way unless Nick decides otherwise.

## Running the checks locally

For local development, run `npm run dev` and open http://127.0.0.1:8080.
There is no build step; refresh the browser after editing. `npm start` is an alias.

```
npm ci                 # one-time setup (Playwright only; the unit checks need no dependencies)
npm run test:unit      # fast DOM and content checks: node --test tests/*.test.mjs
npm run test:e2e       # browser checks: npx playwright test
```

- The unit checks are dependency-free; `node --test tests/*.test.mjs` works without `npm ci`.
- Locally the Chromium and mobile-Chrome projects drive the system-installed Chrome, so no browser download is needed for those. Firefox and WebKit need `npx playwright install firefox webkit` first; the full four-browser matrix always runs in CI.
- The Playwright config starts a local static server itself (`scripts/serve-static.mjs`) on a free port; just run the tests.

## How changes ship

1. Work happens on a branch and a pull request. Every push and PR runs `.github/workflows/test.yml`: the unit checks plus the full Playwright matrix (Chromium, Firefox, WebKit, mobile Chrome) in the official Playwright container. All checks must be green before a change is presented as ready.
   `.github/workflows/android-chrome.yml` is a proof of concept that boots an Android emulator and runs checks in real Chrome for Android (`tests/android/`). It only runs when its own files change, so it adds no time to ordinary pull requests.
2. PR previews are opt in to save build minutes: add the `preview` label to the PR, then push (an empty commit is enough) and Netlify builds a deploy preview. Without the label no preview builds. Verify the change on the preview - real pages, phone and desktop widths - before calling it ready.
3. Only `main` deploys the live site (`.github/workflows/pages.yml` -> GitHub Pages). After any merge to `main`, check the live site once to confirm the deploy landed as intended.

## Documentation

- `docs/PROJECT-BRIEF.md` describes what the site must do. Update it only when the project's direction or requirements change, not for each change.
- `docs/decisions.md` records important decisions and the reason for each, newest first. Add an entry only when a choice would otherwise be questioned or reversed later. Small fixes and implementation details belong in the pull request.

## House rules

- Never remove, skip, or weaken a check to make the suite green. When the DOM or design changes intentionally, update the expectations to assert the new intended state with the same rigour.
- When a check fails, explain the cause and the planned fix before changing code.
- Never merge a pull request without Nick's explicit approval.

## Batch changes for merge throughput

Keep only two or three PRs in flight at once. Sync or push a PR only when it is next to merge, merge it after green checks and review, then start the next. Never start checks across all open PRs together. Cancel redundant runs on superseded commits when safe, not useful checks on current heads. Add each prospect to `/prospects/` as its page is deployed and verified live; never publish a dead listing.

## Final design and performance review

Before calling a visible change ready, inspect the hosted phone and desktop experience in light/dark mode and with enlarged text. Make separate whole-journey and whole-page passes: try controls, repeated actions, loading and error states, then judge the complete page's hierarchy, spacing, readability and consistency. Passing tests or finding no overlap is not a design verdict (confirmed 5 November 2026).

Check performance after changes (confirmed 2 November 2026). For loading or animation changes, compare like-for-like phone and desktop cold/warm measurements before and after, flag measured slowdowns before merge and check production after deployment. State when a baseline or live check is missing rather than claiming zero impact.

## Sign-ins (every agent, every site)

No sign-in to Nick's accounts, no app or extension authorisation, and no access change without his own yes, in a message from him, for that account and occasion. Cite it before signing in: channel, date and time, and his words. No citation, no sign-in: stop at the login screen, leave the session alone, and ask through the main agent with the site, the account, what it would do there and why. A yes for a task never covers the login it triggers; each Authorise / Allow / Continue with screen and each app permission is its own ask. Standing sign-in exceptions, with sources, are only these: read-only GitHub and Cloudflare sign-ins (31 Dec 2026), read-only Colourstrings admin sign-ins (18 Dec 2026) and Formspree (7 Nov 2026). Anything that changes something still needs his own yes, and so does any Google sign-in screen or phone prompt. Two location exceptions are recorded: GitHub and Cloudflare sign-ins may come from a non-UK connection, only if it causes no problems, and the Colourstrings admin site may be signed in to from the US (8 Nov 2026). A location exception is about where the connection comes from, never permission to sign in for anything that changes something. Report every sign-in with the cited yes; a sign-in with no citation is a miss and is said at the time.

## Merging: QA and code review verdicts

A pull request merges only when the current commit carries a QA pass and an independent code review pass. Each is a pull request comment whose first two lines are exactly (no quoting, list marker or indentation):

    Verdict: QA PASS
    Head: <the full 40-character commit SHA>

Use a verdict line of CODE REVIEW PASS for the review. Write HOLD instead of PASS to block. The SHA must be the current head of the pull request, so any new commit needs both verdicts again. Only the newest verdict for each role counts, so post a fresh comment rather than editing an old one, and a later HOLD blocks again. Verdicts from any account other than the repository owner are ignored. Post each verdict as its own comment. A comment carrying both a QA line and a CODE REVIEW line registers only the QA one.


The gate catches a skipped, stale or missing verdict. It cannot prove who wrote one: verdicts post through the repository owner's account, and a commit date can be backdated.

Whoever wrote the change never posts its verdicts. The person or agent that made any commit on a pull request does not post its QA PASS or CODE REVIEW PASS; both come from reviewers that did not write the change. A verdict posts through the repository owner's account, so a PASS comment on its own does not show who wrote it: whoever merges confirms with the review and QA agents that they posted the verdicts for this exact head.

The workflow .github/workflows/verdict-gate.yml reports this as the QA + code review status, which branch protection requires. Never merge past it, and never weaken it without Nick's explicit instruction.
