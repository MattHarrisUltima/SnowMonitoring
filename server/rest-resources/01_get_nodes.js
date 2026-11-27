/**
 * =============================================================================
 *  SCRIPTED REST RESOURCE (ES12): GET /nodes
 * =============================================================================
 *
 *  WHERE THIS GOES
 *  ---------------
 *  Parent API     : Infrastructure Monitor  (API ID: infra; see README)
 *  Record type    : Scripted REST Resource  (sys_ws_operation)
 *  Name           : nodes
 *  HTTP method    : GET
 *  Relative path  : /nodes
 *  Security tab   : Requires authentication = true
 *                   Requires ACL authorization = true
 *                   ACLs = "Infra Monitor API" (the rest_endpoint ACL from README)
 *  Content negotiation : Default (application/json)
 *  Script         : paste the function below
 *
 *  RESPONSE  (wrapped by ServiceNow in { "result": ... })
 *  --------
 *  {
 *    generatedAt: "2026-11-26 10:15:00",        // UTC
 *    count: 4,
 *    nodes: [{
 *      sysId, systemId, nodeId, status, schedulers, nodeType,
 *      mostRecentMessage, lastUpdated,
 *      stats: {                                 // null if no snapshot yet
 *        capturedAt,
 *        metrics: { memMaxMb, memInUseMb, memPctFree, transactions, errors, ... },
 *        semaphores: [{ name: "Default", values: { available: "14", ... } }]
 *      }
 *    }]
 *  }
 * =============================================================================
 *
 *  REQUIREMENT: application JavaScript Mode = ECMAScript 2021 (ES12).
 */
(function process(/*RESTAPIRequest*/ request, /*RESTAPIResponse*/ response) {
    try {
        response.setBody(new InfraMonitorUtils().getNodes());
    } catch (e) {
        gs.error(`[InfraMonitor] GET /nodes failed: ${e}`);
        response.setStatus(500);
        response.setBody({ error: `Failed to read node data: ${e}` });
    }
})(request, response);
