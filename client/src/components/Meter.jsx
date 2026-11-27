/**
 * Meter: horizontal usage bar (e.g. JVM memory %).
 *
 * Props
 *   percent  number | null   0..100, null renders an empty grey bar
 *   label    string?         text to the right (defaults to "NN%")
 *
 * Colour comes from CSS: im-meter__fill--ok | --warn | --crit | --na
 */
import React from 'react';
import { level, NO_DATA } from '../utils/format';

export default function Meter({ percent, label }) {
    const tone = level(percent);
    const text = label ?? (percent === null ? NO_DATA : `${Math.round(percent)}%`);
    return (
        <div className="im-meter" title={percent === null ? 'No data' : `${percent.toFixed(1)}%`}>
            <div className="im-meter__track">
                <div className={`im-meter__fill im-meter__fill--${tone}`} style={{ width: `${percent ?? 0}%` }} />
            </div>
            <span className="im-meter__label">{text}</span>
        </div>
    );
}
