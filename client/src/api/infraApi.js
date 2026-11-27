/**
 * =============================================================================
 *  Infra Monitor: API service layer
 * =============================================================================
 *
 *  Every call to the Scripted REST API goes through here.
 *
 *  AUTHENTICATION
 *  --------------
 *  Requests run as the logged-in user via their session cookie. ServiceNow
 *  also requires the session's CSRF token in the X-UserToken header, read
 *  from window.g_ck. g_ck is set by:
 *    - classic (non-direct) UI pages: automatically
 *    - ServiceNow SDK UiPage: <sdk:now-ux-globals>
 *    - direct UI pages built by hand: see hosting/ui-page.html
 *
 *  RESPONSE SHAPE
 *  --------------
 *  Scripted REST wraps whatever setBody() returned in { result: ... }.
 *  get() unwraps it, so callers receive the object the Script Include built.
 * =============================================================================
 */
import { API_BASE } from '../config';

/** Error carrying the HTTP status, so the UI can tell 401/403 apart from 500. */
export class ApiError extends Error {
    constructor(status, message) {
        super(message);
        this.name = 'ApiError';
        this.status = status;
    }
}

/** { a: 1, b: null } → "?a=1" (null/undefined/'' are dropped). */
function buildQuery(params = {}) {
    const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '');
    return entries.length ? `?${new URLSearchParams(entries.map(([k, v]) => [k, String(v)]))}` : '';
}

async function get(path, params) {
    const res = await fetch(`${API_BASE}${path}${buildQuery(params)}`, {
        method: 'GET',
        credentials: 'same-origin',
        headers: {
            Accept: 'application/json',
            'X-UserToken': window.g_ck ?? '',
        },
    });

    if (!res.ok) {
        let message = `${res.status} ${res.statusText}`;
        try {
            const body = await res.json();
            // Our own errors: { result: { error } }; platform errors: { error: { message } }
            message = body?.result?.error ?? body?.error?.message ?? body?.error ?? message;
        } catch {
            /* body wasn't JSON */
        }
        if (res.status === 401 || res.status === 403) {
            message = `Not authorised (${res.status}). You need the Infra Monitor viewer role. ${message}`;
        }
        throw new ApiError(res.status, typeof message === 'string' ? message : JSON.stringify(message));
    }

    const body = await res.json();
    return body && 'result' in body ? body.result : body;
}

export const infraApi = {
    /** GET /nodes → { generatedAt, count, nodes[] } */
    nodes: () => get('/nodes'),

    /** GET /nodes/{id}/history?hours= → { node, hours, sampled, points[] } */
    history: (systemId, hours) => get(`/nodes/${encodeURIComponent(systemId)}/history`, { hours }),

    /** GET /scheduler → { byState[], runningByNode[], overdueCount, overdue[] } */
    scheduler: () => get('/scheduler'),

    /** GET /transactions?minutes= → { total, perNode[], byType[], slowest[] } */
    transactions: (minutes) => get('/transactions', { minutes }),

    /** GET /debug/raw-stats?node= → { systemId, capturedAt, xml } */
    rawStats: (systemId) => get('/debug/raw-stats', { node: systemId }),
};
