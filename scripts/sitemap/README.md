# Sitemap: how the pages link to each other

An interactive graph of all routes and the links between them, generated from the source code.
Use it to spot dead ends, pages nobody links to, or links to routes that don't exist. All related files are dropped when building, thanks to [import.meta.env.DEV](/src/routes/sitemap/+server.ts#8)

## Open it

| Way                     | How                                                                  | Updates                 |
| ----------------------- | -------------------------------------------------------------------- | ----------------------- |
| In the dev server       | `npm run dev`, then open [`/sitemap`](http://localhost:5173/sitemap) | on every page reload    |
| As a standalone file    | `npm run sitemap`, then open `scripts/sitemap/sitemap.html`          | run the command again   |
| Standalone, auto-update | `npm run sitemap -- --watch`                                         | whenever `src/` changes |

`/sitemap` only exists in development; a production build returns 404.

## What it detects

The script scans `src/routes` for:

- `<a href="...">`
- `<form action="...">` and `formaction="..."` (a form without action counts as a link to its own page)
- `goto('...')`
- `redirect(303, '...')`
- `fetch('...')` and `new EventSource('...')`

It also follows two indirections:

- **Layouts:** a link in a `+layout` file (like the nav link to `/` in the root layout) is drawn on every page that layout wraps.
- **Helpers in `src/lib`:** if a route imports a helper that contains a link (e.g. `requireLogin` redirects to `/login`), the link is drawn from that route. Only one level deep.

Targets that match no route are shown as red "no matching route" nodes; URLs computed at runtime as "URL computed at runtime".

## Using the page

- **Toggles** in the sidebar hide/show each link type, the links of each layout (e.g. all the "back to start page" links), loops, API endpoints, and unresolved targets.
- **Hover** a page or arrow to highlight it and see where the link is written; **click** to pin the details.
- **Click an arrow** to open that exact line in VS Code (can be switched off in the sidebar). **Double-click** a page to open its file.
- **Drag** pages to rearrange them (positions are remembered in the browser), **scroll** to zoom, drag the background to pan. "Re-arrange" resets the layout.

If two pages link to each other, the arrows are curved apart so both stay visible.

## Files

| File            | Purpose                                                                                      |
| --------------- | -------------------------------------------------------------------------------------------- |
| `generate.js`   | Scans the code and fills the template. Run directly or imported by the `/sitemap` route.     |
| `generate.d.ts` | Types for the route's import, so `npm run check` doesn't type-check the JS script.           |
| `template.html` | The viewer (plain HTML/CSS/JS, no dependencies). Edit this to change how the graph looks.    |
| `sitemap.html`  | Generated output. Git-ignored, because it contains your local paths (for the VS Code links). |

## Limits

Links are found with regular expressions, not a real parser, so unusual syntax (e.g. a URL built in a separate variable) shows up as "computed at runtime" or is missed. Redirects in `hooks.server.ts` are not scanned.
