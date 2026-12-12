import React, { useState } from 'react';

import { LAUNCH_SPEEDS, readLaunchSpeed, writeLaunchSpeed } from './languageLaunchSettings.js';

export default function Settings() {
    const [launchSpeed, setLaunchSpeed] = useState(() => readLaunchSpeed());

    const updateLaunchSpeed = (value) => {
        setLaunchSpeed(value);
        writeLaunchSpeed(value);
    };

    return (
        <section className="row justify-content-center my-4">
            <div className="col-lg-8">
                <h1 className="display-5 fw-bold text-dark mb-2">Settings</h1>
                <p className="text-secondary mb-4">Personalize how DevSearch feels.</p>
                <div className="card p-4">
                    <h2 className="h4 fw-bold text-dark">Language launch animation</h2>
                    <p id="launch-speed-help" className="text-secondary">Choose how quickly the language-opening transition completes.</p>
                    <fieldset className="border-0 p-0 m-0">
                        <legend className="visually-hidden">Animation speed</legend>
                        <div className="d-flex flex-wrap gap-3" role="radiogroup" aria-describedby="launch-speed-help">
                            {LAUNCH_SPEEDS.map((speed) => (
                                <label className={`settings-speed-option${launchSpeed === speed.value ? ' is-selected' : ''}`} key={speed.value}>
                                    <input
                                        className="form-check-input me-2"
                                        type="radio"
                                        name="launch-speed"
                                        value={speed.value}
                                        checked={launchSpeed === speed.value}
                                        onChange={() => updateLaunchSpeed(speed.value)}
                                    />
                                    <span className="fw-bold">{speed.label}</span>
                                    <span className="d-block small text-secondary">{speed.description}</span>
                                </label>
                            ))}
                        </div>
                    </fieldset>
                    <p className="small text-secondary mt-3 mb-0" role="status" aria-live="polite">
                        Selected: {LAUNCH_SPEEDS.find((speed) => speed.value === launchSpeed)?.label}
                    </p>
                </div>
            </div>
        </section>
    );
}
