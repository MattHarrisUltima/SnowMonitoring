/**
 * NodeHistory: memory and transaction charts for the selected node.
 * Data: GET /nodes/{id}/history?hours=N (fetched when node or window changes).
 *
 * Props
 *   systemId  string   node to chart
 *
 * transactions/errors in the snapshot are cumulative since node start, so
 * this charts the change between consecutive samples. A drop (node restart)
 * is treated as a counter reset.
 */
import React, { useState } from 'react';
import { infraApi } from '../api/infraApi';
import { usePolling } from '../hooks/usePolling';
import { fmtMb, shortTime } from '../utils/format';
import LineChart from './LineChart';
import Panel from './Panel';

const WINDOWS = [1, 6, 24, 72]; // hours; server caps at 72

function deltas(points, key) {
    return points.map((p, i) => {
        if (i === 0) return null;
        const a = points[i - 1][key];
        const b = p[key];
        if (a == null || b == null) return null; // null or undefined
        return b >= a ? b - a : b;
    });
}

export default function NodeHistory({ systemId }) {
    const [hours, setHours] = useState(24);
    const { data, error, loading, updatedAt, refresh } = usePolling(
        () => infraApi.history(systemId, hours),
        0, // fetch on demand only, since history is heavier than the live panels
        [systemId, hours]
    );

    const points = data?.points ?? [];
    const labels = points.map((p) => shortTime(p.t));

    const windowSelect = (
        <select className="im-select" value={hours} onChange={(e) => setHours(Number(e.target.value))}>
            {WINDOWS.map((h) => (
                <option key={h} value={h}>
                    Last {h}h
                </option>
            ))}
        </select>
    );

    return (
        <Panel
            title={`History: ${systemId}`}
            updatedAt={updatedAt}
            loading={loading}
            error={error}
            onRefresh={refresh}
            actions={windowSelect}
        >
            <h3 className="im-subhead">JVM memory</h3>
            <LineChart
                labels={labels}
                format={fmtMb}
                series={[
                    { name: 'In use', className: 'im-line--a', values: points.map((p) => p.memInUseMb) },
                    { name: 'Max', className: 'im-line--b', values: points.map((p) => p.memMaxMb) },
                ]}
            />
            <h3 className="im-subhead">Transactions per sample</h3>
            <LineChart
                labels={labels}
                series={[
                    { name: 'Transactions', className: 'im-line--c', values: deltas(points, 'transactions') },
                    { name: 'Errors', className: 'im-line--d', values: deltas(points, 'errors') },
                ]}
            />
            {data && (
                <p className="im-muted im-small">
                    {data.sampled} snapshots in window, {points.length} plotted.
                </p>
            )}
        </Panel>
    );
}
