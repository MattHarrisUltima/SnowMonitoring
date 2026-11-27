/**
 * TransactionsPanel: request load and response times from syslog_transaction.
 * Data: GET /transactions?minutes=N (polling owned by the parent).
 *
 * Props
 *   poll       { data, error, loading, updatedAt, refresh }  from usePolling()
 *   minutes    number   current look-back window
 *   onMinutes  (n) => void   called when the user picks a new window
 *
 * The "Share" column is a bar showing each node's share of the busiest node's
 * count. An uneven spread can point at sticky sessions or a node problem.
 */
import React from 'react';
import { fmtMs, fmtNum, shortTime } from '../utils/format';
import Panel from './Panel';

const WINDOWS = [15, 60, 240, 1440]; // minutes; server caps at 1440

function windowLabel(m) {
    return m >= 60 ? `${m / 60}h` : `${m}m`;
}

export default function TransactionsPanel({ poll, minutes, onMinutes }) {
    const { data, error, loading, updatedAt, refresh } = poll;
    const maxCount = Math.max(1, ...(data?.perNode ?? []).map((p) => p.count));

    const windowSelect = (
        <select className="im-select" value={minutes} onChange={(e) => onMinutes(Number(e.target.value))}>
            {WINDOWS.map((m) => (
                <option key={m} value={m}>
                    Last {windowLabel(m)}
                </option>
            ))}
        </select>
    );

    return (
        <Panel
            title="Transactions (syslog_transaction)"
            updatedAt={updatedAt}
            loading={loading}
            error={error}
            onRefresh={refresh}
            actions={windowSelect}
        >
            {data ? (
                <>
                    <div className="im-split">
                        <div>
                            <h3 className="im-subhead">Per node: {fmtNum(data.total)} total</h3>
                            <table className="im-table im-table--compact">
                                <thead>
                                    <tr>
                                        <th>Node</th>
                                        <th>Share</th>
                                        <th className="im-num">Count</th>
                                        <th className="im-num">Avg</th>
                                        <th className="im-num">Max</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {data.perNode.map((p) => (
                                        <tr key={p.systemId}>
                                            <td className="im-mono">{p.systemId}</td>
                                            <td className="im-col-bar">
                                                <div className="im-bar" style={{ width: `${(p.count / maxCount) * 100}%` }} />
                                            </td>
                                            <td className="im-num">{fmtNum(p.count)}</td>
                                            <td className="im-num">{fmtMs(p.avgMs)}</td>
                                            <td className="im-num">{fmtMs(p.maxMs)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <div>
                            <h3 className="im-subhead">By type</h3>
                            <table className="im-table im-table--compact">
                                <thead>
                                    <tr>
                                        <th>Type</th>
                                        <th className="im-num">Count</th>
                                        <th className="im-num">Avg</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {data.byType.map((t) => (
                                        <tr key={t.type}>
                                            <td>{t.type}</td>
                                            <td className="im-num">{fmtNum(t.count)}</td>
                                            <td className="im-num">{fmtMs(t.avgMs)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <h3 className="im-subhead">Slowest</h3>
                    <table className="im-table im-table--compact">
                        <thead>
                            <tr>
                                <th>URL</th>
                                <th className="im-num">Time</th>
                                <th>Node</th>
                                <th>User</th>
                                <th>At</th>
                            </tr>
                        </thead>
                        <tbody>
                            {data.slowest.map((s) => (
                                <tr key={s.sysId}>
                                    <td className="im-truncate" title={s.url}>
                                        {s.url}
                                    </td>
                                    <td className="im-num">{fmtMs(s.responseMs)}</td>
                                    <td className="im-mono im-small">{s.systemId}</td>
                                    <td>{s.user}</td>
                                    <td className="im-small">{shortTime(s.at)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </>
            ) : null}
        </Panel>
    );
}
