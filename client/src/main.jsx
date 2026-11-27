/**
 * =============================================================================
 *  Entry point for a standalone page bundle
 * =============================================================================
 *
 *  Use this file as the bundle entry when the dashboard has a page of its
 *  own (UI Page). It mounts into the first element it finds:
 *      <div id="infra-monitor-root"></div>   (hosting/ui-page.html)
 *      <div id="root"></div>                 (ServiceNow SDK index.html template)
 *
 *  Embedding in an existing app instead? Don't import this file; use
 *  mount.jsx or render <InfraMonitorApp /> yourself.
 * =============================================================================
 */
import { mountInfraMonitor } from './mount';

const target = document.getElementById('infra-monitor-root') || document.getElementById('root');
if (target) {
    mountInfraMonitor(target);
} else {
    // eslint-disable-next-line no-console
    console.error('[InfraMonitor] No #infra-monitor-root or #root element found on the page.');
}
