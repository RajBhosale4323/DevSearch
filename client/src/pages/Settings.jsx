import { useState } from 'react';
import { BrowserModelSettings } from './BrowserModel.jsx';
import { setModelEnabled } from './browserModel.js';
import { settings, preferences, normalize, save } from '../preferences';
import { DEFAULT_LAUNCH_SPEED, LAUNCH_SPEEDS, readLaunchSpeed, writeLaunchSpeed } from './languageLaunchSettings';

const groups = {
    'Paper & ink': ['paper', 'tone', 'ink', 'type', 'scale'],
    'Reading & search': ['layout', 'order', 'density', 'batch', 'wrap'],
    'Motion': ['motion'],
};

export default function Settings() {
    const [prefs, setPrefs] = useState(preferences);
    const [speed, setSpeed] = useState(readLaunchSpeed);
    const [saved, setSaved] = useState(null);
    function update(values, launch = speed) {
        setPrefs(values);
        setSpeed(launch);
        const stored = save(values);
        setSaved(writeLaunchSpeed(launch) && stored);
    }

    let status = 'Changes apply immediately in this browser.';
    if (saved === true) status = 'Saved in this browser.';
    if (saved === false) status = 'Storage unavailable. Some changes may not persist.';

    return (
        <section className="desk settings-desk">
            <header>
                <span className="folio">Notebook / Preferences</span>
                <h1>Make it yours</h1>
                <p role="status">{status}</p>
            </header>
            <aside className="sample-sheet">
                <span className="folio">Live preview</span>
                <h2>Python · Lists</h2>
                <p>Keep the first three items.</p>
                <pre><code>first_three = items[:3]</code></pre>
                <button className="paper-btn" onClick={() => {
                    update(normalize(), DEFAULT_LAUNCH_SPEED);
                    if (!setModelEnabled(false)) setSaved(false);
                }}>
                    Restore defaults
                </button>
            </aside>
            <div>
                {Object.entries(groups).map(([title, fields]) => (
                    <fieldset key={title}>
                        <legend>{title}</legend>
                        {fields.map(name => {
                            const [label, ...options] = settings[name];
                            return (
                                <label key={name}>
                                    {label}
                                    <select aria-label={label} value={prefs[name]}
                                        onChange={event => update({ ...prefs, [name]: event.target.value })}>
                                        {options.map(value => <option key={value}>{value}</option>)}
                                    </select>
                                </label>
                            );
                        })}
                        {title === 'Motion' && (
                            <>
                                <label>
                                    Opening speed
                                    <select disabled={prefs.motion === 'Off'} value={speed}
                                        onChange={event => update(prefs, event.target.value)}>
                                        {LAUNCH_SPEEDS.map(({ value, label, description }) => (
                                            <option key={value} value={value}>{label} · {description}</option>
                                        ))}
                                    </select>
                                </label>
                                <small>Reduced motion on your device always takes priority.</small>
                            </>
                        )}
                    </fieldset>
                ))}
                <BrowserModelSettings onSave={setSaved} />
            </div>
        </section>
    );
}
