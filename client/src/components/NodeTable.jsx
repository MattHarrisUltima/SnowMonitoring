/**
 * NodeTable: one row per application node (sys_cluster_state) with the
 * latest JVM memory and transaction counters from sys_cluster_node_stats.
 *
 * Props
 *   nodes     Array   nodes[] from GET /nodes
 *   selected  string  system_id of the highlighted node
 *   onSelect  (systemId) => void   called when a row is clicked
 *
 * Clicking the ▸ toggle expands the row to show that node's semaphore sets
 * (Default, API_INT, AMB, ...), the pools that cap concurrent transactions.
 */
import React, { Fragment, useState } from 'react';
import { fmtMb, fmtNum, isOnline, memPct, shortTime } from '../utils/format';
import Meter from './Meter';

export default function NodeTable({ nodes, selected, onSelect }) {
    const [expanded, setExpanded] = useState(null);

    if (!nodes?.length) return <p className="im-muted">No nodes returned.</p>;

    return (
        <table className="im-table">
            <thead>
                <tr>
                    <th aria-label="Expand" />
                    <th>Node</th>
                    <th>Status</th>
                    <th>Scheduler</th>
                    <th>JVM memory</th>
                    <th className="im-num">In use / Max</th>
                    <th className="im-num">Transactions</th>
                    <th className="im-num">Errors</th>
                    <th>Snapshot</th>
                </tr>
            </thead>
            <tbody>
                {nodes.map((n) => {
                    const m = n.stats?.metrics;
                    const isOpen = expanded === n.systemId;
                    const rowClass = `im-row${selected === n.systemId ? ' im-row--selected' : ''}`;
                    return (
                        <Fragment key={n.sysId}>
                            <tr className={rowClass} onClick={() => onSelect(n.systemId)}>
                                <td>
                                    <button
                                        type="button"
                                        className="im-btn im-btn--icon"
                                        aria-expanded={isOpen}
                                        aria-label="Show semaphores"
                                        onClick={(e) => {
                                            e.stopPropagation(); // don't also select the row
                                            setExpanded(isOpen ? null : n.systemId);
                                        }}
                                    >
                                        {isOpen ? '▾' : '▸'}
                                    </button>
                                </td>
                                <td>
                                    <div className="im-mono">{n.systemId}</div>
                                    {m?.hostname && <div className="im-muted im-small">{m.hostname}</div>}
                                </td>
                                <td>
                                    <span className={`im-pill im-pill--${isOnline(n.status) ? 'ok' : 'crit'}`}>
                                        {n.status ?? 'unknown'}
                                    </span>
                                </td>
                                <td>{n.schedulers ?? '—'}</td>
                                <td className="im-col-meter">
                                    <Meter percent={memPct(m)} />
                                </td>
                                <td className="im-num">
                                    {fmtMb(m?.memInUseMb)} / {fmtMb(m?.memMaxMb)}
                                </td>
                                <td className="im-num">{fmtNum(m?.transactions)}</td>
                                <td className="im-num">{fmtNum(m?.errors)}</td>
                                <td className="im-small">{shortTime(n.stats?.capturedAt)}</td>
                            </tr>
                            {isOpen ? (
                                <tr className="im-row im-row--detail">
                                    <td />
                                    <td colSpan={8}>
                                        <SemaphoreList semaphores={n.stats?.semaphores ?? []} />
                                    </td>
                                </tr>
                            ) : null}
                        </Fragment>
                    );
                })}
            </tbody>
        </table>
    );
}

/** Semaphore sets for one node, rendered as small key/value cards. */
function SemaphoreList({ semaphores }) {
    if (!semaphores?.length) {
        return (
            <p className="im-muted im-small">
                No semaphore data in the latest snapshot. Check CONFIG.semaphoreTags in the InfraMonitorUtils Script Include.
            </p>
        );
    }
    return (
        <div className="im-sem-grid">
            {semaphores.map((s) => (
                <div className="im-sem" key={s.name}>
                    <div className="im-sem__name">{s.name}</div>
                    {Object.entries(s.values)
                        .slice(0, 8)
                        .map(([k, v]) => (
                            <div className="im-sem__kv" key={k}>
                                <span className="im-muted">{k}</span>
                                <span className="im-mono">{v}</span>
                            </div>
                        ))}
                </div>
            ))}
        </div>
    );
}
