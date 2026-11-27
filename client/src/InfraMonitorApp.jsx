/**
 * =============================================================================
 *  InfraMonitorApp: root component of the Infrastructure Monitor dashboard
 * =============================================================================
 *
 *  Layout (top to bottom)
 *    1. Summary tiles   nodes online, peak JVM memory, overdue jobs, txn load
 *    2. NodeTable       every node + memory bar; click a row to chart it
 *    3. NodeHistory     memory / transaction charts for the selected node
 *    4. Scheduler + Transactions panels side by side
 *    5. RawStatsPanel   debug only (config.SHOW_DEBUG_PANEL)
 *
 *  Data flow
 *    This component owns polling for /nodes, /scheduler and /transactions,
 *    so the summary tiles and the panels share a single request each.
 *    NodeHistory fetches its own data when the selected node changes.
 *
 *  Embedding
 *    Import this into any React tree:  <InfraMonitorApp />
 *    It renders inside a single .im-app wrapper and all CSS classes are
 *    prefixed "im-", so it won't clash with the host page's styles.
 * =============================================================================
 */
import React, { useEffect, useState } from 'react';
import { infraApi } from './api/infraApi';
import NodeHistory from './components/NodeHistory';
import NodeTable from './components/NodeTable';
import Panel from './components/Panel';
import RawStatsPanel from './components/RawStatsPanel';
import SchedulerPanel from './components/SchedulerPanel';
import StatTile from './components/StatTile';
import TransactionsPanel from './components/TransactionsPanel';
import { REFRESH_MS, RESPONSE_CRIT_MS, RESPONSE_WARN_MS, SHOW_DEBUG_PANEL, TXN_REFRESH_MS } from './config';
import { usePolling } from './hooks/usePolling';
import { asNum, fmtMb, fmtMs, fmtNum, isOnline, level, memPct } from './utils/format';

export default function InfraMonitorApp() {
    const [selected, setSelected] = useState(null); // system_id of charted node
    const [txnMinutes, setTxnMinutes] = useState(60);

    const nodes = usePolling(() => infraApi.nodes(), REFRESH_MS);
    const scheduler = usePolling(() => infraApi.scheduler(), REFRESH_MS);
    const txns = usePolling(() => infraApi.transactions(txnMinutes), TXN_REFRESH_MS, [txnMinutes]);

    const list = nodes.data?.nodes ?? [];

    // Select the first node once data arrives.
    useEffect(() => {
        if (!selected && list.length) setSelected(list[0].systemId);
    }, [list, selected]);

    /* ---- Summary figures ---- */
    const online = list.filter((n) => isOnline(n.status)).length;

    const memPcts = list.map((n) => memPct(n.stats?.metrics)).filter((p) => p !== null);
    const peakMem = memPcts.length ? Math.max(...memPcts) : null;

    const totalHeapMb = list.reduce((sum, n) => sum + (asNum(n.stats?.metrics.memMaxMb) ?? 0), 0);

    const avgMs = txns.data?.total
        ? txns.data.perNode.reduce((sum, p) => sum + (p.avgMs ?? 0) * p.count, 0) / txns.data.total
        : null;

    let nodesTone = 'na';
    if (list.length) nodesTone = online === list.length ? 'ok' : 'crit';

    let jobsTone = 'na';
    if (scheduler.data) {
        const c = scheduler.data.overdueCount;
        jobsTone = c > 50 ? 'crit' : c > 0 ? 'warn' : 'ok';
    }

    return (
        <div className="im-app">
            <header className="im-header">
                <h1 className="im-title">Infrastructure Monitor</h1>
                <p className="im-muted">Application nodes, JVM memory, scheduler and transaction load for this instance.</p>
            </header>

            <div className="im-tiles">
                <StatTile label="Nodes online" value={`${online} / ${list.length}`} tone={nodesTone} />
                <StatTile
                    label="Peak JVM memory"
                    value={peakMem === null ? '—' : `${Math.round(peakMem)}%`}
                    sub={`of ${fmtMb(totalHeapMb)} total heap`}
                    tone={level(peakMem)}
                />
                <StatTile label="Overdue jobs" value={fmtNum(scheduler.data?.overdueCount)} tone={jobsTone} />
                <StatTile
                    label={`Transactions (${txnMinutes}m)`}
                    value={fmtNum(txns.data?.total)}
                    sub={`avg ${fmtMs(avgMs)}`}
                    tone={level(avgMs, RESPONSE_WARN_MS, RESPONSE_CRIT_MS)}
                />
            </div>

            <Panel
                title="Cluster nodes (sys_cluster_state)"
                updatedAt={nodes.updatedAt}
                loading={nodes.loading}
                error={nodes.error}
                onRefresh={nodes.refresh}
            >
                <NodeTable nodes={list} selected={selected} onSelect={setSelected} />
                <p className="im-muted im-small">Click a row to chart it. ▸ shows semaphore sets.</p>
            </Panel>

            {selected && <NodeHistory systemId={selected} />}

            <div className="im-split">
                <SchedulerPanel poll={scheduler} />
                <TransactionsPanel poll={txns} minutes={txnMinutes} onMinutes={setTxnMinutes} />
            </div>

            {SHOW_DEBUG_PANEL && <RawStatsPanel systemId={selected} />}
        </div>
    );
}
