/**
 * =============================================================================
 *  SCRIPTED REST RESOURCE (ES12): GET /nodes/{id}/history
 * =============================================================================
 *
 *  WHERE THIS GOES
 *  ---------------
 *  Parent API     : Infrastructure Monitor  (API ID: infra)
 *  Record type    : Scripted REST Resource  (sys_ws_operation)
 *  Name           : node_history
 *  HTTP method    : GET
 *  Relative path  : /nodes/{id}/history
 *  Security tab   : Requires authentication = true
 *                   Requires ACL authorization = true
 *                   ACLs = "Infra Monitor API"
 *  Query parameters (optional, add under "Query Parameters" related list for docs):
 *                   hours: look-back window, 1..72 (default 24)
 *  Script         : paste the function below
 *
 *  PATH PARAM
 *  ----------
 *  {id}: system_id OR sys_id of a sys_cluster_state record.
 *
 *  RESPONSE
 *  --------
 *  200 { node: {...}, hours, sampled, points: [{ t, memInUseMb, memMaxMb,
 *                                                 transactions, errors, sessions }] }
 *  404 { error } when the node doesn't exist.
 *
 *  NOTE: transactions/errors are cumulative counters since node start. The
 *  client charts the difference between samples.
 * =============================================================================
 *
 *  REQUIREMENT: application JavaScript Mode = ECMAScript 2021 (ES12).
 */
(function process(/*RESTAPIRequest*/ request, /*RESTAPIResponse*/ response) {
    try {
        const { id } = request.pathParams;
        // Query params arrive as arrays in Scripted REST.
        const hours = request.queryParams.hours?.[0] ?? null;

        const result = new InfraMonitorUtils().getNodeHistory(id, hours);
        if (!result) {
            response.setStatus(404);
            response.setBody({ error: `Node not found: ${id}` });
            return;
        }
        response.setBody(result);
    } catch (e) {
        gs.error(`[InfraMonitor] GET /nodes/{id}/history failed: ${e}`);
        response.setStatus(500);
        response.setBody({ error: `Failed to read node history: ${e}` });
    }
})(request, response);
