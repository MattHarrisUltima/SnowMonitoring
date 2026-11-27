/**
 * mountInfraMonitor(element): render the dashboard into any DOM element.
 *
 * Use this from an existing (non-React or multi-root) app:
 *
 *     import { mountInfraMonitor } from './infra-monitor/mount';
 *     const root = mountInfraMonitor(document.querySelector('#my-container'));
 *     // later: root.unmount();
 *
 * If you already have a React tree, skip this and render <InfraMonitorApp />
 * directly (and import './infra-monitor.css' once).
 */
import React from 'react';
import { createRoot } from 'react-dom/client';
import InfraMonitorApp from './InfraMonitorApp';
import './infra-monitor.css';

export function mountInfraMonitor(element) {
    if (!element) return null;
    const root = createRoot(element);
    root.render(
        <React.StrictMode>
            <InfraMonitorApp />
        </React.StrictMode>
    );
    return root;
}
