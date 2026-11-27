/**
 * Panel: card wrapper with a title bar, optional controls, refresh button
 * and error banner. Used by every section of the dashboard.
 *
 * Props
 *   title      string
 *   updatedAt  Date?       shows "Updated hh:mm:ss"
 *   loading    boolean?    disables the refresh button
 *   error      string?     shown as an error banner above the content
 *   onRefresh  function?   shows a Refresh button when provided
 *   actions    node?       extra controls (e.g. a time-window <select>)
 *   children   node
 */
import React from 'react';

export default function Panel({ title, updatedAt, loading, error, onRefresh, actions, children }) {
    return (
        <section className="im-panel">
            <header className="im-panel__head">
                <h2 className="im-panel__title">{title}</h2>
                <div className="im-panel__actions">
                    {actions}
                    {updatedAt ? <span className="im-muted">Updated {updatedAt.toLocaleTimeString()}</span> : null}
                    {onRefresh ? (
                        <button type="button" className="im-btn" onClick={onRefresh} disabled={loading}>
                            {loading ? 'Loading…' : 'Refresh'}
                        </button>
                    ) : null}
                </div>
            </header>
            {error ? <div className="im-alert">{error}</div> : null}
            <div className="im-panel__body">{children}</div>
        </section>
    );
}
