# Infrastructure Monitor: transplant guide (JavaScript ES12)

A drop-in infrastructure dashboard for an **existing ServiceNow scoped app**. It shows:

- application nodes (`sys_cluster_state`)
- JVM memory and semaphores for each node (`sys_cluster_node_stats`)
- scheduler backlog (`sys_trigger`)
- transaction load and response times (`syslog_transaction`)

All code is written as **JavaScript ES12 (ECMAScript 2021)**. The server side is a Script Include plus Scripted REST resource scripts. The client is React in JSX with basic, unthemed CSS, bundled to an ES2021 target.

> **Prerequisite:** your scoped app must run in ES12 mode. On the application record (`sys_app`), set **JavaScript Mode = ECMAScript 2021 (ES12)**. In Studio this is under File → Settings. In Compatibility or ES5 Standards mode the server scripts won't compile. Switching an existing app's mode affects all of its server scripts, so check them on a sub-production instance first.

### ES12 conventions used

| Where | Used | Avoided, because it isn't ES12 or doesn't work server-side |
|---|---|---|
| Server | `class`, `const`/`let`, arrow functions, template literals, destructuring, default params, spread/rest, `?.`, `??`, `for...of`, `Object.entries`/`fromEntries`, `String.replaceAll`, numeric separators (`1_440`) | class fields (`static X =`, `#private`) and `Array.at`, which are ES2022; `async`/`await` |
| Client | the same, plus `fetch`/`async`/`await`, `URLSearchParams`, optional `catch` binding | ES2022+ syntax (esbuild `--target=es2021` will flag it) |

The Script Include is declared as `var InfraMonitorUtils = class { ... }` rather than a top-level `class InfraMonitorUtils {}`. The platform can evaluate a Script Include more than once in the same scope, and redeclaring a `class` or `const` would throw. Everything inside the class is ES12.

All names below use the placeholder scope **`x_acme_infra`**. Replace it with your own scope everywhere.

---

## 1. What's in the package

```
server/
  script-include/InfraMonitorUtils.js     ← Script Include (all the logic + config)
  rest-resources/
    01_get_nodes.js                       ← Scripted REST resource  GET /nodes
    02_get_node_history.js                ←                          GET /nodes/{id}/history
    03_get_scheduler.js                   ←                          GET /scheduler
    04_get_transactions.js                ←                          GET /transactions
    05_get_raw_stats.js                   ←                          GET /debug/raw-stats
  test/background-test.js                 ← optional smoke test (Scripts - Background)

client/
  package.json                            ← only needed for Option B (bundle build)
  src/
    main.jsx                              ← standalone page entry (auto-mounts)
    mount.jsx                             ← mountInfraMonitor(el) for embedding
    InfraMonitorApp.jsx                   ← root component
    config.js                             ← API base path, refresh rates, thresholds
    api/infraApi.js                       ← all fetch calls (X-UserToken auth)
    hooks/usePolling.js
    utils/format.js
    components/
      StatTile.jsx  Meter.jsx  Panel.jsx  NodeTable.jsx  LineChart.jsx
      NodeHistory.jsx  SchedulerPanel.jsx  TransactionsPanel.jsx  RawStatsPanel.jsx
    infra-monitor.css                     ← plain styles, "im-" prefix, CSS variables
  hosting/
    ui-page.html                          ← UI Page HTML for Option B
    sdk-index.html                        ← index.html for Option A (SDK project)
```

Every file starts with a header comment covering where it goes, which record fields to set, and what it returns.

---

## 2. Server setup (instance records)

Create these records in the order below. **Switch the Application picker to your scoped app first** so every record lands in your scope.

### Step 1: Role

| Field | Value |
|---|---|
| Table | `sys_user_role` (User Administration → Roles) |
| Name | `x_acme_infra.infra_viewer` |
| Description | Can view the Infrastructure Monitor |

Admins pass role checks automatically. Grant this role to anyone else who needs the dashboard.

### Step 2: Script Include

| Field | Value |
|---|---|
| Table | `sys_script_include` |
| Name | `InfraMonitorUtils` |
| Accessible from | This application scope only |
| Client callable | false |
| Script | contents of `server/script-include/InfraMonitorUtils.js` |

All tunable settings are in the `static get CONFIG()` block at the top of the class: table names, XML tag names, query limits, and `useSecureGlide`.

### Step 3: Scripted REST API

| Field | Value |
|---|---|
| Table | `sys_ws_definition` (System Web Services → Scripted REST APIs) |
| Name | `Infrastructure Monitor` |
| API ID | `infra` |
| Base API path | *(auto)* `/api/x_acme_infra/infra` |
| Default ACLs | `Infra Monitor API` (created in Step 4; come back and set it) |

Then add one **Resource** per file in `server/rest-resources/`:

| Name | HTTP method | Relative path | Script file |
|---|---|---|---|
| nodes | GET | `/nodes` | `01_get_nodes.js` |
| node_history | GET | `/nodes/{id}/history` | `02_get_node_history.js` |
| scheduler | GET | `/scheduler` | `03_get_scheduler.js` |
| transactions | GET | `/transactions` | `04_get_transactions.js` |
| raw_stats | GET | `/debug/raw-stats` | `05_get_raw_stats.js` |

On each resource's **Security** tab, set *Requires authentication* to true, *Requires ACL authorization* to true, and ACLs to `Infra Monitor API`.

> If you turn on API versioning, the path becomes `/api/x_acme_infra/v1/infra`. Update `apiBase` on the client to match.

### Step 4: REST endpoint ACL

| Field | Value |
|---|---|
| Table | `sys_security_acl` (elevate to `security_admin` first) |
| Type | `REST_Endpoint` |
| Operation | `execute` |
| Name | `Infra Monitor API` (pick it from the resource list, or set it to the API name) |
| Requires role | `x_acme_infra.infra_viewer` |

Go back to the REST API record and set this ACL as the **Default ACL**.

### Step 5: Cross-scope access

The Script Include reads four **global** tables. Your scope needs read access to each one:

| Target table | Operation |
|---|---|
| `sys_cluster_state` | Read |
| `sys_cluster_node_stats` | Read |
| `sys_trigger` | Read |
| `syslog_transaction` | Read |

To set this up, either:
- run the smoke test (Step 6). Any blocked access creates a *Requested* record under **System Applications → Application Cross-Scope Access**; set each one to **Allowed**. Or
- create the `sys_scope_privilege` records yourself, with Source scope = your app, Target scope = Global, Target type = Table, Status = Allowed.

### Step 6: Smoke test

Go to **System Definition → Scripts - Background**, set *in scope* to `x_acme_infra`, and run `server/test/background-test.js`. It prints:
- the node count
- the first node's metrics
- the scheduler states
- the transaction total
- the first 2,000 characters of the raw stats XML

If memory values come back `null`, look at the printed XML and add the right tag names to `CONFIG.metricTags` in the Script Include. A syntax error on line 1 means the app isn't in ES12 mode.

---

## 3. Client setup: pick one hosting option

The React code is the same for every option. Only the way it gets onto a page changes.

### Option A: your scoped app is a ServiceNow SDK (Fluent) project

1. Copy `client/src/*` into `src/client/infra-monitor/`.
2. Copy `client/hosting/sdk-index.html` to `src/client/infra-monitor/index.html`, and set `apiBase` in it.
3. Make sure `react` and `react-dom` 18.2.0 are in your project's `package.json`.
4. Add a UI page definition, e.g. `src/fluent/infra-monitor-page.now.ts`. The snippet contains no TypeScript-only syntax:
   ```js
   import { UiPage } from '@servicenow/sdk/core'
   import page from '../client/infra-monitor/index.html'

   UiPage({
       $id: Now.ID['infra-monitor-page'],
       endpoint: 'x_acme_infra_infra_monitor.do', // must start with <scope>_
       html: page,
       direct: true,
   })
   ```
5. Build and deploy. The page is at `/x_acme_infra_infra_monitor.do`.

### Option B: no SDK; create the UI page by hand

1. Build the bundle locally:
   ```bash
   cd client
   npm install
   npm run build          # → dist/infra-monitor.js and dist/infra-monitor.css
   ```
2. **UI Script** (`sys_ui_script`):

   | Field | Value |
   |---|---|
   | API Name | `x_acme_infra.InfraMonitorBundle` |
   | UI Type | Desktop |
   | Global | **false** |
   | Script | contents of `dist/infra-monitor.js` |

3. **UI Page** (`sys_ui_page`):

   | Field | Value |
   |---|---|
   | Name | `infra_monitor` |
   | Direct | true |
   | HTML | `client/hosting/ui-page.html` |

   In the HTML, replace the scope, then paste `dist/infra-monitor.css` into the `<style>` block (or link a Style Sheet record).
4. Open `/x_acme_infra_infra_monitor.do`.
5. (Optional) Hide the page itself from users without the role by adding a `ui_page` ACL: operation `read`, name `x_acme_infra_infra_monitor`, role `x_acme_infra.infra_viewer`.

To update the client later, rebuild and paste the new bundle into the UI Script.

### Option C: embed in a React app you already have

Copy `client/src/` (without `main.jsx`) into your source tree and do one of the following:

```jsx
// Inside your own React tree
import InfraMonitorApp from './infra-monitor/InfraMonitorApp';
import './infra-monitor/infra-monitor.css';
<InfraMonitorApp />

// Or mount into any element, from non-React code
import { mountInfraMonitor } from './infra-monitor/mount';
mountInfraMonitor(document.getElementById('somewhere'));
```

Set `window.INFRA_MONITOR_CONFIG = { apiBase: '/api/x_acme_infra/infra' }` before the app loads, or edit `DEFAULT_API_BASE` in `config.js`. The page must provide `window.g_ck`.

---

## 4. Configuration reference

### Client (`client/src/config.js`, or `window.INFRA_MONITOR_CONFIG` at runtime)

| Setting | Runtime key | Default | Purpose |
|---|---|---|---|
| `API_BASE` | `apiBase` | `/api/x_acme_infra/infra` | Scripted REST base path |
| `REFRESH_MS` | `refreshMs` | 30000 | Nodes and scheduler polling interval |
| `TXN_REFRESH_MS` | `txnRefreshMs` | 60000 | Transactions polling interval |
| `SHOW_DEBUG_PANEL` | `showDebug` | true | Show the raw XML panel |
| `MEMORY_WARN_PCT` / `MEMORY_CRIT_PCT` | – | 70 / 85 | Memory colour thresholds |
| `RESPONSE_WARN_MS` / `RESPONSE_CRIT_MS` | – | 1000 / 3000 | Response time colour thresholds |

Polling pauses while the browser tab is hidden.

### Server (`static get CONFIG()` in `InfraMonitorUtils.js`)

| Setting | Purpose |
|---|---|
| `useSecureGlide` | `true` makes queries use GlideRecordSecure, so table ACLs apply to each user |
| `statsNodeField` / `statsXmlField` | Field names on `sys_cluster_node_stats` |
| `metricTags` | XML tag candidates for each metric; the first match wins |
| `semaphoreTags` | Element names for semaphore sets |
| `numericMetrics` | Metrics converted to numbers |
| `jobStates` | Fallback labels for `sys_trigger.state` |
| `limits` | Caps on history hours, row counts and transaction window |

---

## 5. REST API reference

Base: `/api/x_acme_infra/infra`. Every response is wrapped as `{ "result": ... }`. The client unwraps it.

| Endpoint | Params | Returns |
|---|---|---|
| `GET /nodes` | – | `{ generatedAt, count, nodes: [{ sysId, systemId, status, schedulers, stats: { capturedAt, metrics, semaphores } }] }` |
| `GET /nodes/{id}/history` | `hours` 1–72 (default 24) | `{ node, hours, sampled, points: [{ t, memInUseMb, memMaxMb, transactions, errors, sessions }] }`, or 404 |
| `GET /scheduler` | – | `{ byState, runningByNode, overdueCount, overdue }` |
| `GET /transactions` | `minutes` 5–1440 (default 60) | `{ total, perNode, byType, slowest }` |
| `GET /debug/raw-stats` | `node` (system_id) | `{ systemId, capturedAt, xml }`, or 404 |

All date/time values are UTC `yyyy-MM-dd HH:mm:ss`. The client shows them in the browser's local time.

Example call from the browser console on the instance:
```js
fetch('/api/x_acme_infra/infra/nodes', { headers: { Accept: 'application/json', 'X-UserToken': g_ck } })
  .then(r => r.json()).then(console.log);
```

---

## 6. Styling (skinning later)

- All classes are prefixed `im-` and sit under `.im-app`, so they won't clash with platform or portal CSS.
- To restyle, override the variables instead of editing rules:
  ```css
  .im-app { --im-accent: #0b5cad; --im-font: "Lato", sans-serif; --im-card: #fff; }
  ```
- Status modifiers are consistent across components: `--ok`, `--warn`, `--crit`, `--na` (for example `im-tile--warn` and `im-meter__fill--crit`).
- Chart series colours come from `.im-line--a` to `.im-line--d`.
- `LineChart.jsx` is a small SVG chart with no library. Swap in Recharts or Chart.js if you like; its props are simple.

---

## 7. Notes and limits

- **Security.** With `useSecureGlide: false` (the default), the REST ACL is the only gate. Anyone with `infra_viewer` sees system table data through this API, so grant the role deliberately.
- **Cumulative counters.** `transactions` and `errors` count from node start. The history chart plots the change between samples, and a drop (node restart) is treated as a reset.
- **`syslog_transaction` is huge.** Every query is filtered by time and the window is capped at 24 hours. Lower `CONFIG.limits.txnMaxMinutes` if it's slow.
- **No CPU or host metrics.** These aren't stored on the instance. Use Instance Observer for them.
- **Tag names vary by release.** Use the Debug panel or `/debug/raw-stats` after your first deploy, then deactivate that resource.

## 8. Tested here

- The client bundle builds with esbuild at `--target=es2021`.
- The bundle was rendered in a headless DOM (jsdom) with mocked API responses. All panels, tiles and charts rendered and the `X-UserToken` header was sent.
- The ES12 Script Include's XML parsing, clamping and downsampling were unit-tested in Node. The resource scripts were syntax-checked, and the server code contains no ES2022 syntax.
- Not tested on a live instance. Validate on a sub-production instance first.
