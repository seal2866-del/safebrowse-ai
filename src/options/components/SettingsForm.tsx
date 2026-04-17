import React from 'react';
import type { UserSettings } from '@shared/types';

interface Props {
  settings: UserSettings;
  onChange: (partial: Partial<UserSettings>) => void;
}

interface ToggleProps {
  title: string;
  description: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}

const Toggle: React.FC<ToggleProps> = ({ title, description, checked, onChange }) => {
  const id = React.useId();
  return (
    <div className="row">
      <div className="info">
        <h3>{title}</h3>
        <p>{description}</p>
      </div>
      <label className="switch" htmlFor={id}>
        <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span className="slider" />
      </label>
    </div>
  );
};

export const SettingsForm: React.FC<Props> = ({ settings, onChange }) => (
  <div className="card">
    <h2>Protection</h2>
    <Toggle
      title="Automatic scanning"
      description="Scan every page you visit for scam, phishing, and impersonation signals."
      checked={settings.autoScan}
      onChange={(v) => onChange({ autoScan: v })}
    />
    <Toggle
      title="Show in-page warnings"
      description="Display a banner on pages flagged as suspicious or dangerous."
      checked={settings.showWarnings}
      onChange={(v) => onChange({ showWarnings: v })}
    />
    <Toggle
      title="Block dangerous pages"
      description="Replace the page with a full-screen warning when the risk is high. You can still continue if you want."
      checked={settings.blockDangerous}
      onChange={(v) => onChange({ blockDangerous: v })}
    />
    <Toggle
      title="Senior Mode"
      description="Larger text, simpler language, and louder warnings. Designed for seniors and people new to the web."
      checked={settings.seniorMode}
      onChange={(v) => onChange({ seniorMode: v })}
    />
    <Toggle
      title="Aggressive detection"
      description="More sensitive heuristics. May produce more false positives, especially on small or new sites."
      checked={settings.aggressiveMode}
      onChange={(v) => onChange({ aggressiveMode: v })}
    />
  </div>
);

export default SettingsForm;
