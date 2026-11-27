/**
 * RawStatsPanel: debug helper that shows the raw stats XML for a node.
 * Data: GET /debug/raw-stats?node=<system_id> (loaded on button click only).
 *
 * Props
 *   systemId  string | null   node to inspect (null = first node)
 *
 * Use it when a column shows "—": find the tag holding the value and add it
 * to CONFIG.metricTags in the InfraMonitorUtils Script Include. Hide the panel with
 * SHOW_DEBUG_PANEL = false in config.js once you're done.
 */
import React, { useState } from 'react';
import { infraApi } from '../api/infraApi';
import Panel from './Panel';

export default function RawStatsPanel({ systemId }) {
    const [result, setResult] = useState(null);
    const [error, setError] = useState(null);
    const [loading, setLoading] = useState(false);

    const load = () => {
        setLoading(true);
        infraApi
            .rawStats(systemId)
            .then((r) => {
                setResult(r);
                setError(null);
            })
            .catch((e) => setError(e.message))
            .finally(() => setLoading(false));
    };

    return (
        <Panel title="Debug: raw stats XML" error={error}>
            <p className="im-muted im-small">
                If a column shows “—”, find the tag in this XML and add it to <code>CONFIG.metricTags</code> in the
                InfraMonitorUtils Script Include.
            </p>
            <button type="button" className="im-btn" onClick={load} disabled={loading}>
                {loading ? 'Loading…' : `Load XML for ${systemId ?? 'first node'}`}
            </button>
            {result ? (
                <>
                    <p className="im-muted im-small">
                        {result.systemId}, captured {result.capturedAt} (UTC)
                    </p>
                    <pre className="im-xml">{result.xml}</pre>
                </>
            ) : null}
        </Panel>
    );
}
