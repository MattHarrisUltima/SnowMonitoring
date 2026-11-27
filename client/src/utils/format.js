/**
 * Formatting and threshold helpers shared by the components.
 * All functions tolerate null/undefined/strings and return "—" for no data.
 */
import { MEMORY_CRIT_PCT, MEMORY_WARN_PCT } from '../config';

export const NO_DATA = '—';

/** Coerce a metric (number | numeric string | null) to a number or null. */
export function asNum(v) {
    if (v === null || v === undefined || v === '') return null;
    const n = typeof v === 'number' ? v : parseFloat(v);
    return isNaN(n) ? null : n;
}

export function fmtNum(v, digits = 0) {
    const n = asNum(v);
    return n === null ? NO_DATA : n.toLocaleString(undefined, { maximumFractionDigits: digits });
}

/** Megabytes → "812 MB" / "1.9 GB". */
export function fmtMb(v) {
    const n = asNum(v);
    if (n === null) return NO_DATA;
    return n >= 1_024 ? `${(n / 1_024).toFixed(1)} GB` : `${Math.round(n)} MB`;
}

/** Milliseconds → "240 ms" / "3.2 s". */
export function fmtMs(v) {
    const n = asNum(v);
    if (n === null) return NO_DATA;
    return n >= 1_000 ? `${(n / 1_000).toFixed(1)} s` : `${Math.round(n)} ms`;
}

/** part/whole as 0..100, or null. */
export function pct(part, whole) {
    const p = asNum(part);
    const w = asNum(whole);
    if (p === null || w === null || w === 0) return null;
    return Math.max(0, Math.min(100, (p / w) * 100));
}

/** JVM memory used % from a metrics object; prefers in-use/max, falls back to pct.free. */
export function memPct(metrics) {
    if (!metrics) return null;
    const direct = pct(metrics.memInUseMb, metrics.memMaxMb);
    if (direct !== null) return direct;
    const free = asNum(metrics.memPctFree);
    return free === null ? null : 100 - free;
}

/** Map a value to a status level used as a CSS modifier: ok | warn | crit | na. */
export function level(value, warn = MEMORY_WARN_PCT, crit = MEMORY_CRIT_PCT) {
    if (value === null || value === undefined) return 'na';
    if (value >= crit) return 'crit';
    if (value >= warn) return 'warn';
    return 'ok';
}

/**
 * ServiceNow getValue() date/times are UTC "yyyy-MM-dd HH:mm:ss".
 * Show them in the browser's local time.
 */
export function shortTime(s) {
    if (!s) return NO_DATA;
    const str = String(s);
    const iso = str.includes('T') ? str : `${str.replace(' ', 'T')}Z`;
    const d = new Date(iso);
    return isNaN(d.getTime()) ? s : d.toLocaleString();
}

export function isOnline(status) {
    return String(status ?? '').toLowerCase() === 'online';
}
