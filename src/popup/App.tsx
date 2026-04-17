import React, { useCallback, useEffect, useState } from 'react';
import type {
  HistoryEntry,
  MessageResponse,
  ScanResult,
  UserSettings,
} from '@shared/types';
import RiskCard from './components/RiskCard';
import HistoryList from './components/HistoryList';

type Tab = 'status' | 'history';

export const App: React.FC = () => {
  const [result, setResult] = useState<ScanResult | null>(null);
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>('status');
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    void refresh();
  }, []);

  useEffect(() => {
    document.body.classList.toggle('senior', Boolean(settings?.seniorMode));
  }, [settings?.seniorMode]);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2000);
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [scan, s, h] = await Promise.all([
        send<ScanResult>('getCurrentScanResult'),
        send<UserSettings>('getSettings'),
        send<HistoryEntry[]>('getHistory'),
      ]);
      setResult(scan);
      setSettings(s);
      setHistory(h);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  const rescan = useCallback(async () => {
    setLoading(true);
    try {
      const scan = await send<ScanResult>('scanCurrentPage', { force: true });
      setResult(scan);
      const h = await send<HistoryEntry[]>('getHistory');
      setHistory(h);
      notify('Rescan complete');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [notify]);

  const toggleSenior = useCallback(async () => {
    if (!settings) return;
    const next = await send<UserSettings>('updateSettings', { seniorMode: !settings.seniorMode });
    setSettings(next);
  }, [settings]);

  const trustCurrentSite = useCallback(async () => {
    if (!result) return;
    try {
      const hostname = new URL(result.url).hostname;
      const next = await send<UserSettings>('saveTrustedDomain', { domain: hostname });
      setSettings(next);
      notify(`Trusted ${hostname}`);
      await refresh();
    } catch (err) {
      setError((err as Error).message);
    }
  }, [result, refresh, notify]);

  const trustDomain = useCallback(
    async (domain: string) => {
      try {
        const next = await send<UserSettings>('saveTrustedDomain', { domain });
        setSettings(next);
        notify(`Trusted ${domain}`);
      } catch (err) {
        setError((err as Error).message);
      }
    },
    [notify],
  );

  const clearAllHistory = useCallback(async () => {
    if (!confirm('Clear all scan history?')) return;
    await send<{ cleared: boolean }>('clearHistory');
    setHistory([]);
    notify('History cleared');
  }, [notify]);

  const openOptions = useCallback(() => chrome.runtime.openOptionsPage?.(), []);

  const reportSite = useCallback(async () => {
    if (!result) return;
    const blob = `SafeBrowse AI report for ${result.url}\nScore ${result.score}/100 (${result.riskLevel})\nReasons:\n- ${result.reasons.join('\n- ')}`;
    try {
      await navigator.clipboard.writeText(blob);
      notify('Report copied to clipboard');
    } catch {
      alert('Could not copy report — please select it manually.');
    }
  }, [result, notify]);

  const senior = Boolean(settings?.seniorMode);

  return (
    <div className={`app ${senior ? 'senior' : ''}`}>
      <header className="header">
        <div>
          <h1>SafeBrowse AI</h1>
          <p className="subtitle">Scam, phishing &amp; fraud shield</p>
        </div>
        <button
          className="icon-btn"
          onClick={openOptions}
          title="Settings"
          aria-label="Open settings"
        >
          ⚙
        </button>
      </header>

      <div className="toggleRow" title="Show bigger text and simpler language">
        <label htmlFor="seniorToggle">Senior Mode</label>
        <label className="switch">
          <input
            id="seniorToggle"
            type="checkbox"
            checked={senior}
            onChange={toggleSenior}
          />
          <span className="slider" />
        </label>
      </div>

      <nav className="actions" role="tablist" aria-label="Popup sections">
        <button
          className={`btn ${tab === 'status' ? '' : 'secondary'}`}
          role="tab"
          aria-selected={tab === 'status'}
          onClick={() => setTab('status')}
        >
          Current page
        </button>
        <button
          className={`btn ${tab === 'history' ? '' : 'secondary'}`}
          role="tab"
          aria-selected={tab === 'history'}
          onClick={() => setTab('history')}
        >
          History ({history.length})
        </button>
      </nav>

      {toast && <div className="toast">{toast}</div>}

      {error && (
        <div className="riskCard" style={{ borderColor: '#fecaca', background: '#fef2f2' }}>
          <strong>Something went wrong:</strong>
          <p style={{ margin: 0 }}>{error}</p>
        </div>
      )}

      {tab === 'status' && (
        <>
          <RiskCard result={loading && !result ? null : result} seniorMode={senior} />
          <div className="actions">
            <button className="btn" onClick={rescan} disabled={loading}>
              {loading ? 'Scanning…' : 'Rescan'}
            </button>
            <button className="btn secondary" onClick={trustCurrentSite} disabled={!result}>
              Trust site
            </button>
            <button className="btn secondary" onClick={reportSite} disabled={!result}>
              Report site
            </button>
            <button className="btn link" onClick={openOptions}>
              Settings
            </button>
          </div>
        </>
      )}

      {tab === 'history' && (
        <HistoryList items={history} onTrustDomain={trustDomain} onClearAll={clearAllHistory} />
      )}

      <footer className="footer">
        <span>v0.2.0</span>
        <span>Local-first scanning</span>
      </footer>
    </div>
  );
};

async function send<T>(action: string, payload?: unknown): Promise<T> {
  const resp = (await chrome.runtime.sendMessage({ action, payload })) as MessageResponse<T>;
  if (!resp?.ok) throw new Error(resp?.error ?? `Message ${action} failed`);
  return resp.data as T;
}

export default App;
