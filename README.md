# McLab repo context and build assumptions

## Purpose (high level)

A mono-repo of small web apps/experiments plus a static homepage that links to them, plus a Telegram bot and a Netlify serverless function. The root build produces a single static `build/` folder containing the homepage and each app’s compiled assets.

## Hosting

- Static site is hosted on Netlify.
- Netlify is configured as repo → site and runs `npm run build`, serving the `build/` directory.
- Subpath deployments are intentional and preferred.

## What’s in the repo

- `homepage/`: static landing page that lists apps (data is hard-coded in JS).
- `bingo/`, `pokemon-list/`, `switch/`: React apps built as static bundles with Vite.
- `build/`: compiled output (generated; ignored by git).
- `functions/bin/`: a Netlify Function for bin collection notifications.
- `telegram-bot/`: a Node.js Telegram bot (with Notion integration) intended to run on a server or Raspberry Pi.
- `steam-news/`: a Node.js service that merges the Steam news feeds of all followed games into one RSS feed, run on the same Pi and published through `functions/steam-news.js`.
- Root `Makefile`: orchestrates building apps and assembling `build/` output.

## Tooling and conventions

- Node version: see `.node-version`.
- Formatting: Prettier uses tabs with `tabWidth: 2` (see `.prettierrc`).
- Package manager: npm (via `npm install`, `npm run build`).
- Git ignores: `node_modules`, `build/`, Netlify folder, etc.
- Renovate checks on Mondays from midnight to 06:00 London time and groups non-major npm updates for automerge after checks pass.

## Root scripts (package.json)

- `npm run dev`: runs `make build` then serves `build/` on http://localhost:8080 (no cache).
- `npm run homepage:dev`: serves the homepage only (http://localhost:8080).
- `npm run anniversaries:dev`: serves only the `anniversaries/` static app locally via Netlify Dev (http://localhost:8888).
- `npm run telegram:dev`: runs the Telegram bot locally using `.env` in `telegram-bot/`.
- `npm ci --prefix telegram-bot`: installs Telegram bot dependencies.

## Build and CI

Run `npm ci` at the root for a clean install of all web workspaces.
Steam News and the Telegram bot each have their own lockfile and need
`npm ci` in their respective directories.

Netlify runs `npm run build` after installing dependencies. This lints CSS,
then runs `make build` to build seven apps in parallel and assemble their
subpaths, the homepage, Anniversaries and the shared theme in `build/`.

Netlify skips production builds when all changes since the cached commit
are confined to the standalone services, YIR, editor skills, selected docs
or repository automation listed in [the ignore script](scripts/netlify-ignore.sh).
Deploy previews still run for branch protection. Changes to Netlify functions
(including the Steam News endpoint), unknown paths and mixed changes still build.

GitHub Actions runs on pull requests and pushes to `master`. It runs Steam
News tests, checks Telegram and Netlify function syntax, lints JavaScript with `npm run lint:js`, and runs the Bingo
and Switch tests. Add new frontend test suites to the workflow's workspace list.

Renovate handles non-major automerges itself so it waits for reported checks.
GitHub branch protection is managed separately.

## Individual apps

### bingo/

- React app with `react`, `react-dom`, `vite` and `styled-components`.
- `homepage` is set to `https://lab.yamanickill.com/bingo`.

### pokemon-list/

- React app with testing libs and `web-vitals`.
- `homepage` field is present (matches a subpath in production).

### switch/

- React app with `cheerio` and `fetch-jsonp`.
- `homepage` is set to `https://lab.yamanickill.com/switch`.

## Homepage

- Static HTML/CSS/JS in `homepage/`.
- App list is defined in `homepage/script.js` as a `const apps` array.
- App thumbnails are local files referenced by relative path.

## Functions (Netlify)

- `functions/bin/bin.js` uses `node-fetch` and expects `API_TOKEN` in environment.
- Fetches bin collection data from Fife Council APIs.
- Pushes a notification via Pushbullet.

Assumption:

- This is deployed as a Netlify Function, with env vars configured in Netlify.

## Telegram bot

- Runs separately from Netlify (typically on a home Raspberry Pi).
- Purpose: a Telegram bot for the McKinlays that records day ratings to Notion.
- Full bot setup and operation details are in [telegram-bot/README.md](telegram-bot/README.md).

## Steam news feed

- Runs on the Pi next to the Telegram bot and pushes a merged RSS feed to the Netlify function at `/steam-news.xml` (stored in Netlify Blobs).
- Requires `STEAM_NEWS_PUSH_SECRET` in the Netlify environment.
- Setup, Steam login and systemd details are in [steam-news/README.md](steam-news/README.md).

## Adding a new app (expected pattern)

If you add a new app, you’ll likely want to:

1. Create a new subfolder (React preferred unless requested otherwise).
2. Register the workspace in the root `package.json` and add its build target to `buildAll` in the Makefile.
3. Update `copyBuilds` to move the new app’s `build/` into `build/<app-name>`.
4. Set the app `homepage` field in `package.json` to match the deployed subpath.
5. Add the app entry in `homepage/script.js` so it appears on the homepage.
6. If the app needs server-side logic, add a new Netlify function under `functions/`.

### Static app checklist (HTML/CSS/JS, non-React)

Use this when adding small read-only/static tools (like `anniversaries/`) so they fit repo conventions and can run independently.

1. Create app folder with `index.html`, `styles.css`, `script.js`, and optional `data.js` config.
2. Add `netlify.toml` in the app folder:

- `[dev]`
- `publish = "."`
- `port = 8888`

3. Add a root script in `package.json` (for example: `"my-app:dev": "cd my-app && netlify dev"`).
4. Use shared theme variables in app HTML (`<link rel="stylesheet" href="../theme-variables.css" />`) and include theme toggle behavior.
5. Add the app to homepage cards in `homepage/script.js` with `url: "/<app-folder>"`.
6. Update `Makefile` `copyBuilds` to copy the folder into `build/<app-folder>` (for example `cp -R my-app build/my-app`).
7. Validate with:

- `npm run lint:css`
- `npm run build`
- `npm run <app>:dev`

Notes:

- Root `npm run dev` is a full multi-app build + serve flow and may be heavy locally; per-app `:<name>:dev` scripts are preferred for day-to-day local work on static apps.

## Assumptions I will follow when adding or updating things

- Prefer React for new front-end tools unless requested otherwise (Vite is configured; use what fits best).
- Keep apps deployable under subpaths and update `homepage` accordingly.
- Keep formatting with tabs (Prettier default in this repo).
- Use npm, not yarn/pnpm, unless requested.
- Keep `build/` generated and never commit it.
- If a change affects build assembly, update the root `Makefile`.
- Netlify is the host for static apps and serverless functions.
- Avoid introducing TypeScript unless explicitly requested (existing apps are JS).

## Shared resources

All apps have access to shared resources in the `/shared` directory:

- **`shared/theme-variables.css`** - Consistent theme colors (dark/light navy professional)
- **`shared/utils.js`** - Shared utilities (theme functions, URL encoding/decoding)
- **`shared/package.json`** - Publishes `shared-utils` as a local package for React apps

### Using shared utilities in React apps

**For JavaScript utilities:**

```javascript
import { encodeToURL, decodeFromURL } from "shared-utils";
import { initializeTheme, applyTheme, toggleTheme } from "shared-utils";
```

**For CSS:**

Import in your `src/App.jsx` or main entry point:

```javascript
import "shared-utils/theme-variables.css";
```

This approach works because the `/shared` directory is registered as a local package in `package.json`:

```json
"shared-utils": "file:../shared"
```

Then CSS is imported from the JavaScript entry point, allowing webpack to properly resolve the node_modules path.

### Using shared utilities in static HTML/JS apps

**For CSS:**

Add a link tag to your HTML:

```html
<link rel="stylesheet" href="../shared/theme-variables.css" />
```

**For JavaScript:**

```javascript
import { initializeTheme, toggleTheme } from "../shared/utils.js";
```

## Conventions

- Naming: folder name = subpath = homepage entry slug (e.g., `pokemon-list` → `/pokemon-list`).
- Formatting: always run Prettier (tabs, tabWidth 2) and keep formatting consistent across apps.
- Linting/testing: keep basic linting and tests enabled where available; CSS linting via `npm run lint:css`.
- Homepage cards use screenshots/thumbnails stored alongside the homepage assets.
- Thumbnail naming convention: `homepage/<app>-thumbnail.png` (match the app slug).
- **CSS imports:** For React apps, import shared CSS from JavaScript (not CSS @import).

## App structure template

For consistency, new React apps should follow this structure:

```
my-app/
├── package.json            (includes: "shared-utils": "file:../shared")
├── public/
│   ├── index.html          (add: <meta name="color-scheme" content="light dark" />)
│   └── ...
├── src/
│   ├── App.css             (imports shared-styles, app-specific)
│   ├── App.jsx              (imports shared CSS and utilities)
│   ├── app-specific.css    (component-specific styles)
│   ├── shared-styles.css   (optional: reusable component styles)
│   ├── index.css           (global resets, body styles)
│   ├── index.js            (entry point)
│   └── ...
├── README.md
└── ...
```

### CSS organization in App.css

```css@import url("../../shared/theme-variables.css");
@import url("./shared-styles.css"); /* Optional: shared components */
@import url("./app-specific.css"); /* App-specific styling */
```

## Routing and Netlify notes

- If an app uses client-side routing, ensure deep links work on Netlify (e.g., add a redirect rule or set a basename).
- The shared Vite config uses the workspace directory name as the deployed subpath.
- Redirect rules are not currently committed; if needed, add `netlify.toml` at repo root or `_redirects` in `homepage/` (copied into `build/`).

## CSS and Theme System

All projects use a **shared navy professional dark/light theme system** for consistency.

### Architecture

Apps are styled using modular CSS files:

1. **theme-variables.css** - CSS custom properties for dark/light themes (colors, gradients, shadows)
2. **shared-styles.css** - Reusable base styles (typography, layout, forms, buttons)
3. **app-specific.css** - App-specific components
4. **Main CSS file** - Imports the three modules above

See `CSS_SYSTEM.md` for detailed documentation.

### Using the theme system in a new app

1. Copy the theme variable definitions from an existing app (e.g., `game-draft/src/theme-variables.css`)
2. Create/organize your CSS using the modular approach above
3. Add the theme toggle button and script logic (see `homepage/script.js` for reference)
4. Always use CSS variables (e.g., `var(--bg-card)`, `var(--text-primary)`) instead of hard-coded colors

### Key implementation details

- **CSS selectors**: Use `html[data-theme="dark"]` and `html[data-theme="light"]`, NOT `body[data-theme]` (avoids cascade issues)
- **Theme toggle icon**: Show the _opposite_ icon to indicate what clicking will do (☀️ in dark mode, 🌙 in light mode)
- **Theme detection hierarchy**:
  1. Saved preference (localStorage)
  2. System preference (`prefers-color-scheme` media query)
  3. Default (light theme)
- **Meta tags**: Add `<meta name="color-scheme" content="light dark" />` for browser/extension compatibility

### Color palette (Navy Professional)

**Dark Theme:**

- Background: `#0a1128` → `#1c2541`
- Text: `#c9d1d9` (primary) → `#e6edf3` (headings)
- Accent: `#79c0ff` (blue), `#238636` (success)

**Light Theme:**

- Background: `#e6f0ff` → `#f0f4ff`
- Text: `#24292f` (primary) → `#0a1128` (headings)
- Accent: `#0969da` (blue), `#1a7f37` (success)

## Environment/config expectations

- No secrets are committed to the repo. Runtime secrets live in Netlify env vars (functions) or on the Pi for the Telegram bot.
- `functions/bin` expects `API_TOKEN` (Pushbullet) configured in Netlify env vars.
- `telegram-bot` runs on a home Raspberry Pi and expects `TELEGRAM_BOT_TOKEN` and `NOTION_TOKEN` in a local `.env` on that machine.

## Netlify Serverless Functions

Apps can use Netlify Functions (in `functions/`) to solve server-side problems like CORS proxying.

### Pattern: CORS proxy

If a front-end app needs to fetch from an external API that doesn't allow cross-origin requests:

1. Create a function in `functions/<app-name>/` that accepts the request parameters
2. Have the function fetch the external API server-side (no CORS issues)
3. Return the data to the client
4. Call the function from the client via `/.netlify/functions/<app-name>`

Example: `game-draft` uses `metacritic-proxy` to fetch game scores from Metacritic without CORS errors.

## Data persistence patterns

Apps use different persistence strategies depending on use case:

- **localStorage**: User's personal data that should persist across sessions (e.g., draft scores, preferences)
- **URL query params**: Data to be shared with others (can be encoded/decoded for complex objects)
- **Combination**: Save to localStorage for primary persistence, allow sharing via URL params with a prompt to merge or overwrite

Example: `game-draft` lets users save scores locally, but also generate shareable links that encode the entire draft state in the URL.

### Encoding complex data in URLs

For complex objects, use base64 URL-safe encoding:

```javascript
// Encode
const encoded = btoa(JSON.stringify(data))
	.replace(/\+/g, "-")
	.replace(/\//g, "_")
	.replace(/=/g, "");

// Decode
const decoded = JSON.parse(atob(encoded.replace(/-/g, "+").replace(/_/g, "/")));
```

## App-specific notes: Game Draft

`game-draft/` is a fantasy draft scoring tool with these features:

- **Metacritic integration**: Fetches game scores via the `metacritic-proxy` Netlify function
- **Shareable drafts**: Encodes the entire draft state in the URL (base64 encoded JSON)
- **View-only mode**: Shared links can be view-only (read-only state, no localStorage writes) or overwrite mode (asks user to confirm before replacing their data)
- **Dark/light theme**: Full dark mode support with system preference detection and manual toggle
- **Error handling**: Graceful fallback if Metacritic fetches fail; user can enter scores manually

Key files:

- `src/App.jsx`: Main component with state management
- `src/metacritic.js`: API integration
- `src/theme-variables.css`, `shared-styles.css`, `app-specific.css`: Modular CSS
- `public/index.html`: Includes color-scheme meta tag

## Potential improvements for future work

These are structural changes that would reduce duplication and improve consistency:

### 1. Centralized CSS System

Currently theme variables are duplicated in each app. Better approach:

- Create a `shared/` directory at the root with `theme.css` (or `theme-variables.css`)
- Have all apps import from this single source
- Prevents drift and makes color changes easier

Benefit: One place to update colors instead of multiple files.

### 2. Shared utilities library

Both homepage and game-draft have duplicate code:

- `initializeTheme()` and related functions (theme detection, toggle logic)
- URL encoding/decoding functions
- App card rendering logic

Better: Extract into `shared/utils.js` or similar that apps can import.

Benefit: DRY principle, easier to maintain, consistent behavior across apps.

### 4. CSS linting

Add `stylelint` to Prettier pipeline or as separate check to enforce CSS conventions:

- Consistent selector format (e.g., always use `html[data-theme]`, never `body[data-theme]`)
- Variable naming standards
- Color consistency

Benefit: Prevents the CSS selector bug we hit (body vs html); improves code quality.

### 5. Consistent app structure

Not critical but could standardize:

- All apps use `src/` for source files
- All apps export main CSS as `App.css` that imports theme and shared styles
- Create a template/boilerplate for new apps

Benefit: Faster onboarding, less decision-making for new projects.

## Adding a new app (quick checklist)

1. **Create the app** (React preferred unless requested otherwise)
2. **Follow the app structure template** (see "App structure template" section above)
3. **Set `homepage`** in `package.json` to relative path (e.g., `/my-app`)
4. **Import shared theme** in your main CSS: `@import url('../../shared/theme-variables.css');`
5. **Add to homepage** in `homepage/script.js` (card definition + thumbnail image)
6. **Add build target** to root `Makefile` and update `copyBuilds` step
7. **Add color-scheme meta tag** to `public/index.html`: `<meta name="color-scheme" content="light dark" />`
8. **Add theme toggle button** (optional): `<button class="theme-toggle" id="themeToggle">☀️</button>`
9. **Initialize theme** in your JS if you added the toggle button (see `homepage/script.js` for example)
10. **Run CSS linter** before committing: `npm run lint:css`

## Gaps / unknowns

- None noted currently.
