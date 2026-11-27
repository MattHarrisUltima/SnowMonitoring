/**
 * =============================================================================
 *  Infra Monitor: client configuration
 * =============================================================================
 *
 *  API_BASE must match your Scripted REST API's "Base API path", which
 *  ServiceNow shows on the API record:
 *      /api/<scope>/<API ID>        e.g. /api/x_acme_infra/infra
 *
 *  You can either edit DEFAULT_API_BASE below, or set it from the hosting
 *  page before the bundle loads (no rebuild needed):
 *
 *      <script>
 *        window.INFRA_MONITOR_CONFIG = { apiBase: '/api/x_acme_infra/infra' };
 *      </script>
 *
 *  If your API uses versioning, include the version: /api/x_acme_infra/v1/infra
 * =============================================================================
 */

const DEFAULT_API_BASE = '/api/x_acme_infra/infra';

const runtime = globalThis.window?.INFRA_MONITOR_CONFIG ?? {};

export const API_BASE = runtime.apiBase ?? DEFAULT_API_BASE;

/** How often the live panels refresh (ms). Polling pauses while the tab is hidden. */
export const REFRESH_MS = runtime.refreshMs ?? 30_000;

/** Transactions are heavier to aggregate, so they refresh less often. */
export const TXN_REFRESH_MS = runtime.txnRefreshMs ?? 60_000;

/** Show the "raw stats XML" debug panel. Set false once CONFIG.metricTags are tuned. */
export const SHOW_DEBUG_PANEL = runtime.showDebug ?? true;

/** Thresholds (%) for memory colouring: below warn = ok. */
export const MEMORY_WARN_PCT = 70;
export const MEMORY_CRIT_PCT = 85;

/** Thresholds (ms) for average response time colouring. */
export const RESPONSE_WARN_MS = 1_000;
export const RESPONSE_CRIT_MS = 3_000;
