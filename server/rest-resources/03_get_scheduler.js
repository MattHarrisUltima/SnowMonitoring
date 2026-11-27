/**
 * =============================================================================
 *  SCRIPTED REST RESOURCE (ES12): GET /scheduler
 * =============================================================================
 *
 *  WHERE THIS GOES
 *  ---------------
 *  Parent API     : Infrastructure Monitor  (API ID: infra)
 *  Record type    : Scripted REST Resource  (sys_ws_operation)
 *  Name           : scheduler
 *  HTTP method    : GET
 *  Relative path  : /scheduler
 *  Security tab   : Requires authentication = true
 *                   Requires ACL authorization = true
 *                   ACLs = "Infra Monitor API"
 *  Script         : paste the function below
 *
 *  RESPONSE
 *  --------
 *  {
 *    generatedAt,
 *    byState:       [{ state: "0", label: "Ready", count: 812 }, ...],
 *    runningByNode: [{ node: "<system_id>", count: 3 }, ...],
 *    overdueCount:  12,           // Ready jobs whose next_action is > 60 s ago
 *    overdue:       [{ sysId, name, nextAction, priority, systemId, triggerType }]
 *  }
 * =============================================================================
 *
 *  REQUIREMENT: application JavaScript Mode = ECMAScript 2021 (ES12).
 */
(function process(/*RESTAPIRequest*/ request, /*RESTAPIResponse*/ response) {
    try {
        response.setBody(new InfraMonitorUtils().getScheduler());
    } catch (e) {
        gs.error(`[InfraMonitor] GET /scheduler failed: ${e}`);
        response.setStatus(500);
        response.setBody({ error: `Failed to read scheduler data: ${e}` });
    }
})(request, response);
