import React, { useState } from 'react';
import { normalizeHostname } from '@shared/utils';

interface Props {
  domains: string[];
  onAdd: (domain: string) => void;
  onRemove: (domain: string) => void;
}

export const TrustedDomains: React.FC<Props> = ({ domains, onAdd, onRemove }) => {
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const raw = value.trim();
    if (!raw) return;
    // Accept either bare hostname or full URL.
    let host = raw;
    try {
      if (raw.includes('://')) host = new URL(raw).hostname;
    } catch {
      /* ignore */
    }
    host = normalizeHostname(host);
    if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(host)) {
      setError('Please enter a valid domain such as example.com');
      return;
    }
    onAdd(host);
    setValue('');
  };

  return (
    <div className="card">
      <h2>Trusted domains</h2>
      <p style={{ marginTop: 0, color: '#64748b' }}>
        SafeBrowse AI will skip warnings on domains you trust. Add only sites you know are safe.
      </p>
      <form className="inline" onSubmit={submit}>
        <input
          type="text"
          placeholder="example.com"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          aria-label="Domain to trust"
        />
        <button className="btn" type="submit">
          Add
        </button>
      </form>
      {error && <p style={{ color: '#dc2626', marginTop: 6 }}>{error}</p>}
      <div className="trusted" aria-live="polite">
        {domains.length === 0 && (
          <p style={{ color: '#64748b', fontStyle: 'italic' }}>No trusted domains yet.</p>
        )}
        {domains.map((d) => (
          <span key={d} className="chip">
            {d}
            <button aria-label={`Remove ${d}`} onClick={() => onRemove(d)}>
              ×
            </button>
          </span>
        ))}
      </div>
    </div>
  );
};

export default TrustedDomains;
