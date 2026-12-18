import { useState } from 'react';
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
    return <section className="desk settings-desk">
        <header><span className="folio">Notebook / Preferences</span><h1>Make it yours</h1>
            <p role="status">{saved === false ? 'Storage unavailable. Some changes may not persist.' : saved ? 'Saved in this browser.' : 'Changes apply immediately in this browser.'}</p>
        </header>
        <aside className="sample-sheet"><span className="folio">Live preview</span><h2>Python · Lists</h2>
            <p>Keep the first three items.</p><pre><code>first_three = items[:3]</code></pre>
            <button className="paper-btn" onClick={() => update(normalize(), DEFAULT_LAUNCH_SPEED)}>Restore defaults</button>
        </aside>
        <div>{Object.entries(groups).map(([title, fields]) => <fieldset key={title}>
            <legend>{title}</legend>
            {fields.map(name => <label key={name}>{settings[name][0]}
                <select aria-label={settings[name][0]} value={prefs[name]} onChange={e => update({ ...prefs, [name]: e.target.value })}>
                    {settings[name].slice(1).map(value => <option key={value}>{value}</option>)}
                </select></label>)}
            {title === 'Motion' && <><label>Opening speed<select disabled={prefs.motion === 'Off'} value={speed} onChange={e => update(prefs, e.target.value)}>
                {LAUNCH_SPEEDS.map(s => <option key={s.value} value={s.value}>{s.label} · {s.description}</option>)}
            </select></label><small>Reduced motion on your device always takes priority.</small></>}
        </fieldset>)}</div>
    </section>;
}
