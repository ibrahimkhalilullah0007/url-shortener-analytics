# URL Shortener with Analytics

A portfolio project by Ibrahim Khalil Ullah, a full stack developer who works with React, Node.js, TypeScript, Express and MongoDB. Built in December 2026.

Live demo: https://short-links-gray.vercel.app

Source code: https://github.com/ibrahimkhalilullah0007/url-shortener-analytics

## What it does

This app turns a long web address into a short and memorable link. You can choose your own alias or let the app generate a code, copy the finished link, and watch click analytics grow as visits are recorded. Every link carries its own daily click history, so the app can show trends, sources and devices per link instead of one flat counter.

## Customer journey

For a marketer sharing campaign links who wants a memorable address and a clear answer on where every click came from.

1. Paste the long address, add a title if you like, and choose a custom alias or leave it blank for a generated code. The preview shows the finished shape and whether the alias looks available.
2. Create the link. The app checks the address and alias first, lists anything to fix, and opens the new link card when the checks pass.
3. Copy the short link, ready to share. In this demo the short address uses a sample domain for display, so it does not redirect visitors from a public server.
4. Watch clicks arrive. The sample links carry clearly labelled sample click histories, and Simulate click records one visit with a source and a device.
5. Open View analytics for the fourteen day click trend, where clicks came from and the device split, with totals, weekly change and the top link in the summary cards.
6. Manage the list with search and sorting, copy the long address, or delete a link after confirming, with Undo ready if you change your mind. Links stay in this browser, and Restore samples brings the sample set back.

## Key features

1. Short link creation from a long web address with clear validation for the address, the title and the alias.
2. Custom alias option with letters and numbers only, a length rule, a reserved word check and a duplicate check, plus a live preview that says whether the alias looks available.
3. Automatic code generation when the alias field is left blank.
4. Copy actions for both the short link and the long address, with confirmation feedback and a manual copy fallback message.
5. A summary header computed from the click histories, covering saved links, active links, total clicks, average clicks, clicks this week with a week on week change, and the top link.
6. Per link analytics that expand inside the card, with a fourteen day click trend chart drawn in SVG, a referrer breakdown and a device breakdown.
7. Eight sample links with realistic daily click histories across different ages, growth patterns and source mixes.
8. Click simulation that records a visit with a source and a device, updating the history, the breakdowns and every total at once.
9. Search across title, alias and long address, with sorting by most clicks, most clicks this week, newest, oldest or title.
10. Delete with an inline confirmation step, plus restore samples and clear all controls.
11. Empty state guidance when no link exists or a search matches nothing.
12. Persistence through browser local storage, so links and their histories survive a page refresh. Links saved by the earlier version of this demo are migrated automatically.
13. A sticky section bar with How it works, Create and Your links, an active section cue and a live summary of saved links and clicks this week, so the primary action is always one tap away.
14. Form guidance with helper text, character counts and inline validation beside each field, plus Enter to create the link and keyboard shortcuts that jump to the address field or to search.
15. Safer destructive actions. Clearing every link asks for confirmation first, and delete, clear and restore samples all offer Undo in the status bar.
16. A sticky status bar that confirms copies, creations, simulated clicks and undo actions wherever you are on the page, with a clear search action and a live result count above the list.

## How the data works

Each link stores a daily click history plus referrer and device counts. Totals, weekly clicks, share of all clicks, the top link and the trend chart are all calculated from that history at render time. The sample histories are generated in code with launch spikes, weekend dips and growth curves, and they are clearly labelled as sample data in the interface.

## Stack

1. React with TypeScript for the interface and the typed link model.
2. Vite for local development and the production build.
3. Plain CSS with a small design system of colour, spacing and shadow tokens.
4. Hand written SVG for the trend charts, with no external chart library.
5. Browser local storage for persistence, with the clipboard API for copying.
6. ESLint and Prettier for code quality and consistent formatting.

## How to run

1. Open the project folder in a terminal.
2. Install the packages with `npm install`.
3. Start the local site with `npm run dev`.
4. Open the local address that the terminal prints.
5. Run the automated tests with `npm test`.
6. Check the code with `npm run lint` and `npm run format:check`.
7. Build for production with `npm run build`.
8. Preview the production build with `npm run preview`.

## What it proves to an employer

1. Input validation for web addresses and aliases, including duplicate and reserved word detection.
2. State management for a record list with create, update and delete actions.
3. Analytics thinking through histories, trends, weekly change and a top performer view.
4. Browser storage used well, with versioned data, migration from an earlier shape and sample data restored on demand.
5. Clipboard integration with honest feedback when the browser blocks copying.
6. Clear product communication about what the demo does and does not do.

## Architecture

1. `src/data.ts` holds the typed link model, the sample link generator and the click counting helpers. Each link stores a daily click history plus referrer and device counts, and totals are always derived from that history.
2. `src/logic.ts` holds the pure product logic with no rendering code. Address and alias validation, alias availability, code generation, search, sorting, summary statistics and click recording all live here, which keeps them directly unit testable.
3. `src/App.tsx` holds the interface components and state, including the creation form, the link cards, the expandable analytics panels and the SVG trend chart.
4. `src/styles.css` holds the design system. Colour, spacing, radius and shadow tokens sit at the top, and every component draws from them.
5. `src/logic.test.ts` holds the Vitest unit tests for sample data consistency, alias and address validation, code generation, click counting, search, sorting and summary statistics. `src/journey.test.ts` checks that the customer journey section renders with every step.

Key decisions, in plain terms. Click totals are never stored as a separate counter, they are summed from the daily history, so the trend chart, the breakdowns and the summary header cannot drift apart. Storage is versioned, and links saved by the earlier version of this demo are migrated into the history shape on load. Validation returns a list of plain language problems, so the form can show every issue at once instead of failing one field at a time.

## Honest limitations

This is a front end portfolio project with sample data, and it says so in the interface. Short links use a sample domain and do not redirect anywhere, and links live only in the browser that created them. A production version would store links in a hosted database, serve redirects from a real short domain with a fast lookup and click logging, add authentication so each user manages only their own links, and guard alias creation against abuse with rate limits and reserved route checks on the server. The validation and analytics shapes in the logic module are written so they could move behind that API without changing the interface contract.

## Tests

Run `npm test` for the Vitest unit suite, `npm run lint` for ESLint, `npm run format:check` for Prettier, and `npm run build` for the TypeScript check plus the production build.

## Quality notes

1. Address checks accept a plain domain, a domain with a port and a protocol relative address, while unsafe schemes and addresses carrying a username or password are refused with a plain message.
2. Alias availability now follows the same rules as creation. A reserved word or a malformed alias is never shown as available, and the preview says whether the alias is available, taken or in need of a small fix.
3. Generated codes stay unique even when repeated random rolls collide, with a tested fallback that skips codes already in use.
4. The alias preview announces its result politely, so the answer is clear without watching the screen.

## Sample data note

This is a portfolio project built to show skill. The demo stores links in the browser only, short links use a sample domain for display, and all sample links and click histories are invented sample data. No real campaign, client or business result is claimed anywhere in this project. A production version would store links in a database and redirect visitors from a real domain.
