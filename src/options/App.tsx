import React, { useCallback, useEffect, useState } from 'react';
import type { HistoryEntry, MessageResponse, UserSettings } from '@shared/types';
import SettingsForm from './components/SettingsForm';
import TrustedDomains from './components/TrustedDomains';

export const App: React.FC = () => {
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void refresh();
  }, []);

  useEffect(() => {
    document.body.classList.toggle('senior', Boolean(settings?.seniorMode));
  }, [settings?.seniorMode]);

  const refresh = useCallback(async () => {
    try {
      const [s, h] = await Promise.all([
        send<UserSettings>('getSettings'),
        send<HistoryEntry[]>('getHistory'),
      ]);
      setSettings(s);
      setHistory(h);
    } catch (err) {
      setError((err as Error).message);
    }
  }, []);

  const update = useCallback(async (partial: Partial<UserSettings>) => {
    try {
      const next = await send<UserSettings>('updateSettings', partial);
      setSettings(next);
      setSaved(true);
      setTimeout(() => setSaved(false), 1200);
    } catch (err) {
      setError((err as Error).message);
    }
  }, []);

  const addDomain = useCallback(
    async (domain: string) => {
      const next = await send<UserSettings>('saveTrustedDomain', { domain });
      setSettings(next);
    },
    [],
  );

  const removeDomain = useCallback(async (domain: string) => {
    const next = await send<UserSettings>('removeTrustedDomain', { domain });
    setSettings(next);
  }, []);

  const exportHistory = useCallback(() => {
    const blob = new Blob([JSON.stringify(history, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `safebrowse-history-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }, [history]);

  const clearHistory = useCallback(async () => {
    if (!confirm('Clear all scan history?')) return;
    await send<{ cleared: boolean }>('clearHistory');
    await refresh();
  }, [refresh]);

  if (!settings) {
    return (
      <div className="page">
        <p>Loading…</p>
      </div>
    );
  }

  return (
    <div className="page">
      <h1>SafeBrowse AI</h1>
      <p className="subtitle">Scam, phishing and fraud protection — settings</p>

      {saved && <p className="saved">Saved</p>}
      {error && <p style={{ color: '#dc2626' }}>{error}</p>}

      <SettingsForm settings={settings} onChange={update} />

      <TrustedDomains
        domains={settings.trustedDomains}
        onAdd={addDomain}
        onRemove={removeDomain}
      />

      <div className="card">
        <h2>History</h2>
        <p style={{ marginTop: 0, color: '#64748b' }}>
          SafeBrowse keeps the last {history.length} scans (capped at 100) locally on this device.
        </p>
        <div className="inline">
          <button className="btn secondary" onClick={exportHistory} disabled={!history.length}>
            Export JSON
          </button>
          <button className="btn danger" onClick={clearHistory} disabled={!history.length}>
            Clear history
          </button>
        </div>

        {history.length > 0 && (
          <pre className="history" style={{ marginTop: 12 }}>
            {history
              .slice(0, 20)
              .map(
                (h) =>
                  `[${new Date(h.timestamp).toLocaleString()}] ${h.riskLevel.toUpperCase()} ${Math.round(h.score)} — ${h.url}`,
              )
              .join('\n')}
          </pre>
        )}
      </div>

      <div className="card">
        <h2>Privacy</h2>
        <p>
          SafeBrowse AI runs detection locally on your device. We do not send your browsing history
          or page content anywhere. No analytics are collected in this build. If external
          reputation services are added later, they will be clearly labelled and disabled by
          default.
        </p>
      </div>
    </div>
  );
};

async function send<T>(action: string, payload?: unknown): Promise<T> {
  const resp = (await chrome.runtime.sendMessage({ action, payload })) as MessageResponse<T>;
  if (!resp?.ok) throw new Error(resp?.error ?? `Message ${action} failed`);
  return resp.data as T;
}

export default App;
