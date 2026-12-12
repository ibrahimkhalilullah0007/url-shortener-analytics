# URL Shortener with Analytics

A portfolio project by Ibrahim Khalil Ullah, a full stack developer who works with React, Node.js, TypeScript, Express and MongoDB.

Live demo: link will be added after Vercel connection.

GitHub link: link will be added after GitHub connection.

## What it does

This app turns a long web address into a short and memorable link. You can choose your own alias or let the app generate a code, copy the finished link, and watch click analytics grow as visits are recorded. A search box and sorting options keep a growing list of links easy to manage.

## Features

1. Short link creation from a long web address with clear validation.
2. Custom alias option with letters and numbers only, plus a duplicate check.
3. Automatic code generation when the alias field is left blank.
4. Copy button with confirmation feedback and a manual copy fallback message.
5. Click simulation button that records a visit and updates analytics at once.
6. Click count and last clicked time shown on every link card.
7. Stats summary covering saved links, total clicks, average clicks and the top link.
8. Search across title, alias and long address, with sorting by newest, clicks or title.
9. Delete action for any link, plus restore samples and clear all controls.
10. Empty state guidance when no link exists or a search matches nothing.
11. Persistence through browser local storage, so links survive a page refresh.

## Stack

1. React with TypeScript for the interface and the typed link model.
2. Vite for local development and the production build.
3. Plain CSS for the layout, the cards and the responsive behaviour.
4. Browser local storage for persistence, with the clipboard API for copying.

## How to run

1. Open the project folder in a terminal.
2. Install the packages with `npm install`.
3. Start the local site with `npm run dev`.
4. Open the local address that the terminal prints.
5. Build for production with `npm run build`.
6. Preview the production build with `npm run preview`.

## What it proves to an employer

1. Input validation for web addresses and aliases, including duplicate detection.
2. State management for a record list with create, update and delete actions.
3. Analytics thinking through totals, averages and a top performer view.
4. Browser storage used well, with sample data restored on demand.
5. Clipboard integration with honest feedback when the browser blocks copying.
6. Clear product communication about what the demo does and does not do.

## Honesty note

This is a portfolio project built to show skill. The demo stores links in the browser only, short links use a sample domain for display, and all sample links and click counts are invented sample data. No real campaign, client or result is claimed anywhere in this project. A production version would store links in a database and redirect visitors from a real domain.
