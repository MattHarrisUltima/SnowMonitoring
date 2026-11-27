/**
 * =============================================================================
 *  SCRIPTED REST RESOURCE (ES12): GET /transactions
 * =============================================================================
 *
 *  WHERE THIS GOES
 *  ---------------
 *  Parent API     : Infrastructure Monitor  (API ID: infra)
 *  Record type    : Scripted REST Resource  (sys_ws_operation)
 *  Name           : transactions
 *  HTTP method    : GET
 *  Relative path  : /transactions
 *  Security tab   : Requires authentication = true
 *                   Requires ACL authorization = true
 *                   ACLs = "Infra Monitor API"
 *  Query parameters (optional, for docs):
 *                   minutes: look-back window, 5..1440 (default 60)
 *  Script         : paste the function below
 *
 *  PERFORMANCE
 *  -----------
 *  syslog_transaction is one of the largest tables on an instance. Every
 *  query here is filtered on sys_created_on. If aggregation is slow, lower
 *  CONFIG.limits.txnMaxMinutes in the Script Include.
 *
 *  RESPONSE
 *  --------
 *  {
 *    generatedAt, minutes, total,
 *    perNode: [{ systemId, count, avgMs, maxMs }],
 *    byType:  [{ type, count, avgMs }],
 *    slowest: [{ sysId, url, responseMs, systemId, user, at }]
 *  }
 * =============================================================================
 *
 *  REQUIREMENT: application JavaScript Mode = ECMAScript 2021 (ES12).
 */
(function process(/*RESTAPIRequest*/ request, /*RESTAPIResponse*/ response) {
    try {
        const minutes = request.queryParams.minutes?.[0] ?? null;
        response.setBody(new InfraMonitorUtils().getTransactions(minutes));
    } catch (e) {
        gs.error(`[InfraMonitor] GET /transactions failed: ${e}`);
        response.setStatus(500);
        response.setBody({ error: `Failed to read transaction data: ${e}` });
    }
})(request, response);
