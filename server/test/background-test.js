/**
 * =============================================================================
 *  OPTIONAL: smoke test from Scripts - Background            (ES12)
 * =============================================================================
 *
 *  HOW TO RUN
 *  ----------
 *  1. System Definition > Scripts - Background
 *  2. Set "in scope" to your scoped app (e.g. x_acme_infra). This matters,
 *     because the Script Include is only accessible from its own scope and ES12
 *     syntax only compiles under an ES12-mode scope.
 *  3. Paste this file and click "Run script".
 *
 *  WHAT TO LOOK FOR
 *  ----------------
 *  - "nodes: N" should match the number of rows in sys_cluster_state.
 *  - "first node metrics" should have numbers for memMaxMb / memInUseMb.
 *    If they're null, look at the printed XML and update CONFIG.metricTags.
 *  - "Access to table ... refused" means a cross-scope privilege is missing
 *    (README, section 2, Step 5).
 *  - A syntax error on the first line usually means the app isn't in
 *    ECMAScript 2021 mode.
 * =============================================================================
 */
(() => {
    const log = (msg) => gs.info(`[InfraMonitor test] ${msg}`);
    const u = new InfraMonitorUtils();

    const { count, nodes } = u.getNodes();
    log(`nodes: ${count}`);

    const [first] = nodes;
    if (first) {
        log(`first node: ${first.systemId} status=${first.status}`);
        log(`first node metrics: ${JSON.stringify(first.stats?.metrics ?? null)}`);
        log(`first node semaphores: ${first.stats?.semaphores.length ?? 0}`);

        const hist = u.getNodeHistory(first.systemId, 1);
        log(`history points (1h): ${hist?.points.length ?? 'node not found'}`);
    }

    const { byState, overdueCount } = u.getScheduler();
    log(`scheduler states: ${JSON.stringify(byState)} overdue=${overdueCount}`);

    const tx = u.getTransactions(15);
    log(`transactions (15m): ${tx.total} across ${tx.perNode.length} node(s)`);

    const raw = u.getRawStats();
    log(`raw XML (first 2000 chars):\n${raw ? String(raw.xml).substring(0, 2_000) : 'none'}`);
})();
