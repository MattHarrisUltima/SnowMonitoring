/**
 * =============================================================================
 *  SCRIPTED REST RESOURCE (ES12): GET /debug/raw-stats
 * =============================================================================
 *
 *  WHERE THIS GOES
 *  ---------------
 *  Parent API     : Infrastructure Monitor  (API ID: infra)
 *  Record type    : Scripted REST Resource  (sys_ws_operation)
 *  Name           : raw_stats
 *  HTTP method    : GET
 *  Relative path  : /debug/raw-stats
 *  Security tab   : Requires authentication = true
 *                   Requires ACL authorization = true
 *                   ACLs = "Infra Monitor API"
 *  Query parameters (optional, for docs):
 *                   node: system_id of the node (default: first node)
 *  Script         : paste the function below
 *
 *  PURPOSE
 *  -------
 *  Returns the raw XML of the newest sys_cluster_node_stats snapshot so you
 *  can see the tag names your release uses and update
 *  InfraMonitorUtils.CONFIG.metricTags / CONFIG.semaphoreTags. You can deactivate this
 *  resource once everything shows data.
 *
 *  RESPONSE
 *  --------
 *  200 { systemId, capturedAt, xml }
 *  404 { error } when there's no snapshot for that node.
 * =============================================================================
 *
 *  REQUIREMENT: application JavaScript Mode = ECMAScript 2021 (ES12).
 */
(function process(/*RESTAPIRequest*/ request, /*RESTAPIResponse*/ response) {
    try {
        const node = request.queryParams.node?.[0] ?? null;
        const result = new InfraMonitorUtils().getRawStats(node);
        if (!result) {
            response.setStatus(404);
            response.setBody({ error: `No stats snapshot found${node ? ` for node ${node}` : ''}` });
            return;
        }
        response.setBody(result);
    } catch (e) {
        gs.error(`[InfraMonitor] GET /debug/raw-stats failed: ${e}`);
        response.setStatus(500);
        response.setBody({ error: `Failed to read raw stats: ${e}` });
    }
})(request, response);
