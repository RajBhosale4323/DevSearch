import { useState, useSyncExternalStore } from 'react';
import { settings } from '../preferences';
import { LAUNCH_SPEEDS, getLaunchDuration } from './languageLaunchSettings';
import { motionPresets, presetSpeed } from './motionPresets';
import './motionStudio.css';

const media = window.matchMedia('(prefers-reduced-motion: reduce)');
function subscribe(onChange) {
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
}

function MotionSample({ prefs, speed, reduced }) {
    const [take, replay] = useState(0);
    const duration = getLaunchDuration(speed);
    const off = prefs.motion === 'Off' || reduced;
    const previewDuration = duration || getLaunchDuration('1x');
    const note = reduced ? 'Device reduced motion is on.' : off ? 'Animations are off.' :
        !duration ? 'Instant opening · 460 ms preview' : `${prefs.turn} · ${duration} ms`;
    return (
        <div className="motion-stage">
            <div className="stage-art" aria-hidden="true">
                <div className="mini-stack">
                    <div className="mini-paper" key={`${prefs.turn}-${prefs.accent}-${speed}-${take}`}
                        style={{ '--launch-duration': `${previewDuration}ms` }}>
                        <div className="mini-tab" />
                        <span className="mini-star">✦</span>
                        <span className="mini-title">DevSearch</span>
                        <span className="mini-code">const idea = 'hello'</span>
                        <i /><i />
                    </div>
                </div>
            </div>
            <div className="stage-controls">
                <span role="status">{note}</span>
                <button type="button" className="paper-btn" disabled={off} onClick={() => replay(n => n + 1)}>
                    <span aria-hidden="true">↻ </span>Replay
                </button>
            </div>
        </div>
    );
}

export default function MotionStudio({ prefs, speed, update }) {
    const reduced = useSyncExternalStore(subscribe, () => media.matches);
    const disabled = reduced || prefs.motion === 'Off';
    const setting = name => {
        const [label, ...options] = settings[name];
        return <label key={name}>{label}
            <select aria-label={label} value={prefs[name]} disabled={name !== 'motion' && disabled}
                onChange={event => update({ ...prefs, [name]: event.target.value })}>
                {options.map(option => <option key={option}>{option}</option>)}
            </select>
        </label>;
    };
    return (
        <section className="motion-panel" aria-labelledby="studio-title">
            <div className="studio-top">
                <h2 id="studio-title">Motion studio</h2>
                {setting('motion')}
            </div>
            <div className="studio-body">
                <div className="motion-picker" role="radiogroup" aria-label="Page style">
                    {motionPresets.map(({ label, path }) => (
                        <label key={label}>
                            <input type="radio" name="page-style" value={label} checked={label === prefs.turn}
                                disabled={disabled} onChange={() => update({ ...prefs, turn: label }, presetSpeed(speed))} />
                            <span>
                                <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
                                    <path d={path} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                                </svg>
                                {label}
                            </span>
                        </label>
                    ))}
                </div>
                <MotionSample prefs={prefs} speed={speed} reduced={reduced} />
            </div>
            <div className="studio-options">
                <label>Opening speed
                    <select aria-label="Opening speed" disabled={disabled} value={speed}
                        onChange={event => update(prefs, event.target.value)}>
                        {LAUNCH_SPEEDS.map(option => <option key={option.value} value={option.value}>
                            {option.duration ? `${option.label} · ${option.description}` : 'Instant'}
                        </option>)}
                    </select>
                </label>
                {['hover', 'accent', 'response'].map(setting)}
            </div>
            <p>Choosing a new style switches Instant to 230 ms. Search never waits for the animation. Your device’s reduced motion setting always wins.</p>
        </section>
    );
}
