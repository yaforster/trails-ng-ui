# Trails · Clarity client

Use Node 24 and the locked npm dependencies. From this directory:

```sh
npm ci
npm run start
```

Open the local URL printed by Angular’s Vite development server. The client includes the offline preview and live-service workflows. In live mode, Data management and Test results use the configured Trails API. The Test plan modeller opens from the header or a plan's graph action; it loads the selected application/stage's active elements and test data, supports graph editing and definition import/export, and creates a test plan after graph validation. Opening a persisted plan is read/edit mode; since the API has no update operation, saving it creates another plan.

The preview URLs under `/preview/` use local fixtures only. They are not authenticated sessions. Editing, account sign-in, execution, notification, downloads and printing are unavailable; nothing is submitted or persisted.

## Live service discovery

**Check live service access** opens `/live`. This route reads `trails.conf` and anonymously requests capabilities. No credential provider or bearer is involved. An explicit SDK `AUTHENTICATION_REQUIRED` value of `"false"` opens the unrestricted live landing; `"true"` shows the protected login. Any other response, invalid configuration or failed discovery blocks live access. Neither result enables preview fixtures in live mode.

Set a single public entry in `public/trails.conf` for development, e.g. `TRAILS_SERVICE_LOCATION=/tenant/api`. Use a same-origin absolute path or an HTTP(S) service URL; trailing slashes and the optional `/api` suffix are supported. Cross-origin services must permit browser CORS. Never supply credentials, query parameters or secrets. The default empty entry intentionally disables live discovery.

For a build-time default supply `TRAILS_SERVICE_LOCATION` in the build environment (Docker: build argument of the same name). After `npm run build`, replace only `dist/trails-frontend-clarity/browser/trails.conf` beside `index.html`, or mount a replacement at `/usr/share/nginx/html/trails.conf` in the image. No rebuild or JS config generation is needed. Configure static hosting with SPA fallback for routes and no caching for the config.

## Verification

```sh
npm run compare:api       # reads the sibling SDK, never writes it
npm run generate:api      # REST + AsyncAPI from local mirrors
npm run lint
npm run typecheck
npm test                 # Angular unit-test builder + Vitest
npm run build
```

For headless desktop verification with a locally installed Chromium-based browser:

```sh
node scripts/check-desktop.mjs "<browser executable>" "<dev server origin>" "<existing temporary directory>"
node scripts/check-config.mjs "<browser executable>" "<existing temporary directory>"
```

The first driver saves six screenshots and the observed request list. The second serves the same built assets with replacement configuration and checks the discovered URLs, credentials omission and live access states. Neither contacts a Trails backend.
