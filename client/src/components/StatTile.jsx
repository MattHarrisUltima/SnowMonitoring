/**
 * StatTile: one headline number in the summary row.
 *
 * Props
 *   label  string   caption above the value
 *   value  string   the formatted value
 *   sub    string?  small line under the value
 *   tone   'ok' | 'warn' | 'crit' | 'na'   → CSS modifier im-tile--<tone>
 */
import React from 'react';

export default function StatTile({ label, value, sub, tone = 'na' }) {
    return (
        <div className={`im-tile im-tile--${tone}`}>
            <div className="im-tile__label">{label}</div>
            <div className="im-tile__value">{value}</div>
            {sub && <div className="im-tile__sub">{sub}</div>}
        </div>
    );
}
