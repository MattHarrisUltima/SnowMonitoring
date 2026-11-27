/**
 * usePolling(fetcher, intervalMs, deps)
 *
 * Calls `fetcher()` straight away, then every `intervalMs` while the browser
 * tab is visible. Pass intervalMs = 0 to fetch once (re-fetches when deps change).
 *
 * Returns { data, error, loading, updatedAt, refresh }
 *   data      last successful result (kept while a refresh is in flight)
 *   error     message string from the last failed call, or null
 *   loading   true while a request is running
 *   updatedAt Date of the last successful fetch
 *   refresh   call to fetch immediately
 */
import { useCallback, useEffect, useRef, useState } from 'react';

export function usePolling(fetcher, intervalMs, deps = []) {
    const [data, setData] = useState(null);
    const [error, setError] = useState(null);
    const [loading, setLoading] = useState(true);
    const [updatedAt, setUpdatedAt] = useState(null);
    const mounted = useRef(true);

    // Re-create the fetcher only when the caller's deps change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    const run = useCallback(fetcher, deps);

    const refresh = useCallback(() => {
        setLoading(true);
        run()
            .then((result) => {
                if (!mounted.current) return;
                setData(result);
                setError(null);
                setUpdatedAt(new Date());
            })
            .catch((e) => {
                if (mounted.current) setError(e?.message ?? String(e));
            })
            .finally(() => {
                if (mounted.current) setLoading(false);
            });
    }, [run]);

    useEffect(() => {
        mounted.current = true;
        refresh();
        if (!intervalMs) {
            return () => {
                mounted.current = false;
            };
        }
        const id = window.setInterval(() => {
            if (document.visibilityState === 'visible') refresh();
        }, intervalMs);
        return () => {
            mounted.current = false;
            window.clearInterval(id);
        };
    }, [refresh, intervalMs]);

    return { data, error, loading, updatedAt, refresh };
}
