# Trails · Clarity client

Use Node 24 and the locked npm dependencies. From this directory:

```sh
cp dev-config/trails.conf.example dev-config/trails.conf
npm ci
npm run start
```

Open the local URL printed by Angular’s Vite development server. The client includes the offline preview and live-service workflows. In live mode, Data management and Test results use the configured Trails API. The Test plan modeller opens from the header or a plan's graph action; it loads the selected application/stage's active elements and test data, supports graph editing and definition import/export, and creates a test plan after graph validation. Opening a persisted plan is read/edit mode; since the API has no update operation, saving it creates another plan.

The preview URLs under `/preview/` use local fixtures only. They are not authenticated sessions. Editing, account sign-in, execution, notification, downloads and printing are unavailable; nothing is submitted or persisted.

In live Data management, test plans can be selected across table pages and filters and started together. One shared
`POST /api/test` request starts the selected plans independently, returning a separate run and result for each.
Changing application or stage clears the selection.

## Live service discovery

Before opening a workspace route, the client reads `trails.conf` and anonymously requests capabilities to confirm that the configured service is reachable and returns valid metadata. The `AUTHENTICATION_REQUIRED` capability is deliberately ignored; the current frontend targets the unprotected service and has no sign-in flow. Invalid configuration, missing metadata or failed discovery opens the service error page.

The development server reads `dev-config/trails.conf`. After copying the template above, set `TRAILS_SERVICE_LOCATION` in that ignored local file to a same-origin absolute path or HTTP(S) service URL. The file is also excluded from the Docker build context. Production builds otherwise use `public/trails.conf`, whose empty default intentionally disables live discovery. Cross-origin services must permit browser CORS. Never put credentials, query parameters or secrets in these files; the browser must be able to read the service location.

For a local production build, create the ignored build environment file from its empty template:

```sh
cp trails-frontend.env.template trails-frontend.env
```

Set `TRAILS_SERVICE_LOCATION` there; `npm run build` reads it during `postbuild` and writes it to `dist/trails-frontend-clarity/browser/trails.conf`. A value already set in the process environment takes precedence. For Docker, set/export the variable in the calling shell and pass it as a build argument; the ignored file is excluded from the build context:

```sh
docker build --build-arg TRAILS_SERVICE_LOCATION -t trails-frontend-clarity .
```

You can also replace the generated `trails.conf` beside `index.html` or mount one at `/usr/share/nginx/html/trails.conf`. Configure static hosting with SPA fallback for routes and no caching for the config.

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

The desktop driver captures the live navigation shell and checks that no login UI or identity-provider request is present. The configuration driver serves the built assets with replacement service URLs, checks that different authentication metadata values do not change navigation, and verifies that discovery omits cookies and authorization headers. Neither contacts a Trails backend.
