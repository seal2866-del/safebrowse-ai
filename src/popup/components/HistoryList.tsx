import React, { useMemo, useState } from 'react';
import type { HistoryEntry, RiskLevel } from '@shared/types';
import { formatTimestamp } from '@shared/utils';
import StatusBadge from './StatusBadge';

interface Props {
  items: HistoryEntry[];
  onTrustDomain: (domain: string) => void | Promise<void>;
  onClearAll: () => void | Promise<void>;
}

const LEVEL_FILTERS: Array<{ key: 'all' | RiskLevel; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'dangerous', label: 'Dangerous' },
  { key: 'suspicious', label: 'Suspicious' },
  { key: 'caution', label: 'Caution' },
  { key: 'safe', label: 'Safe' },
];

export const HistoryList: React.FC<Props> = ({ items, onTrustDomain, onClearAll }) => {
  const [query, setQuery] = useState('');
  const [level, setLevel] = useState<'all' | RiskLevel>('all');
  const [expanded, setExpanded] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((h) => {
      if (level !== 'all' && h.riskLevel !== level) return false;
      if (!q) return true;
      return (
        h.url.toLowerCase().includes(q) ||
        h.title.toLowerCase().includes(q) ||
        h.reasons.some((r) => r.toLowerCase().includes(q))
      );
    });
  }, [items, query, level]);

  return (
    <div className="historyPane">
      <div className="historyControls">
        <input
          type="search"
          placeholder="Search URL, title, or reason…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search history"
        />
        <div className="filterChips" role="tablist" aria-label="Filter by risk level">
          {LEVEL_FILTERS.map((f) => (
            <button
              key={f.key}
              className={`chip ${level === f.key ? 'active' : ''}`}
              onClick={() => setLevel(f.key)}
              role="tab"
              aria-selected={level === f.key}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="historyMeta">
        <span>
          {filtered.length} of {items.length} scans
        </span>
        {items.length > 0 && (
          <button className="btn link danger-link" onClick={() => void onClearAll()}>
            Clear all
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <p className="empty">No scans match these filters.</p>
      ) : (
        <ul className="historyRows">
          {filtered.map((h, i) => {
            const key = `${h.url}-${h.timestamp}-${i}`;
            const host = hostnameOf(h.url);
            const isOpen = expanded === key;
            return (
              <li key={key} className={`historyRow ${h.riskLevel}`}>
                <button
                  className="historyRowTop"
                  onClick={() => setExpanded(isOpen ? null : key)}
                  aria-expanded={isOpen}
                >
                  <StatusBadge level={h.riskLevel} />
                  <span className="host" title={h.url}>
                    {host}
                  </span>
                  <span className="time">{new Date(h.timestamp).toLocaleTimeString()}</span>
                  <span className="score">{Math.round(h.score)}</span>
                </button>
                {isOpen && (
                  <div className="historyRowBody">
                    {h.title && <p className="title">{h.title}</p>}
                    <p className="url" title={h.url}>
                      {h.url}
                    </p>
                    <p className="explanation">{h.shortExplanation}</p>
                    {h.reasons.length > 0 && (
                      <ul className="reasons">
                        {h.reasons.slice(0, 5).map((r, j) => (
                          <li key={j}>{r}</li>
                        ))}
                      </ul>
                    )}
                    <div className="actions">
                      <a
                        className="btn secondary"
                        href={h.url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Open
                      </a>
                      <button className="btn secondary" onClick={() => void onTrustDomain(host)}>
                        Trust {host}
                      </button>
                      <span className="time">Scanned {formatTimestamp(h.timestamp)}</span>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

function hostnameOf(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

export default HistoryList;
