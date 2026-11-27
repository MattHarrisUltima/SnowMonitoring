/**
 * SchedulerPanel: background job health from sys_trigger.
 * Data: GET /scheduler (polling owned by the parent so the summary tile can
 * reuse the same result).
 *
 * Props
 *   poll  { data, error, loading, updatedAt, refresh }  from usePolling()
 *
 * "Overdue" = state Ready with next_action more than 60 s in the past.
 * A steadily growing number means the scheduler workers can't keep up.
 */
import React from 'react';
import { fmtNum, shortTime } from '../utils/format';
import Panel from './Panel';

export default function SchedulerPanel({ poll }) {
    const { data, error, loading, updatedAt, refresh } = poll;

    return (
        <Panel title="Scheduler (sys_trigger)" updatedAt={updatedAt} loading={loading} error={error} onRefresh={refresh}>
            {data ? (
                <>
                    <div className="im-split">
                        <div>
                            <h3 className="im-subhead">Jobs by state</h3>
                            <table className="im-table im-table--compact">
                                <tbody>
                                    {data.byState.map((s) => (
                                        <tr key={s.state}>
                                            <td>{s.label}</td>
                                            <td className="im-num">{fmtNum(s.count)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <div>
                            <h3 className="im-subhead">Running per node</h3>
                            <table className="im-table im-table--compact">
                                <tbody>
                                    {data.runningByNode.length === 0 ? (
                                        <tr>
                                            <td className="im-muted">Nothing running</td>
                                        </tr>
                                    ) : (
                                        data.runningByNode.map((r) => (
                                            <tr key={r.node}>
                                                <td className="im-mono">{r.node}</td>
                                                <td className="im-num">{fmtNum(r.count)}</td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <h3 className="im-subhead">
                        Overdue ready jobs{' '}
                        <span className={`im-pill im-pill--${data.overdueCount ? 'warn' : 'ok'}`}>
                            {fmtNum(data.overdueCount)}
                        </span>
                    </h3>
                    {data.overdue.length ? (
                        <table className="im-table im-table--compact">
                            <thead>
                                <tr>
                                    <th>Job</th>
                                    <th>Due</th>
                                    <th>Type</th>
                                    <th className="im-num">Priority</th>
                                </tr>
                            </thead>
                            <tbody>
                                {data.overdue.map((j) => (
                                    <tr key={j.sysId}>
                                        <td>
                                            <a href={`/sys_trigger.do?sys_id=${j.sysId}`} target="_blank" rel="noreferrer">
                                                {j.name}
                                            </a>
                                        </td>
                                        <td className="im-small">{shortTime(j.nextAction)}</td>
                                        <td>{j.triggerType}</td>
                                        <td className="im-num">{j.priority}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    ) : null}
                </>
            ) : null}
        </Panel>
    );
}
