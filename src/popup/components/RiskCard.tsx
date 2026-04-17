import React from 'react';
import type { ScanResult } from '@shared/types';
import StatusBadge from './StatusBadge';
import ReasonList from './ReasonList';
import { formatTimestamp } from '@shared/utils';

interface Props {
  result: ScanResult | null;
  seniorMode: boolean;
}

export const RiskCard: React.FC<Props> = ({ result, seniorMode }) => {
  if (!result) {
    return (
      <div className="riskCard">
        <p className="empty">Scanning this page…</p>
      </div>
    );
  }

  return (
    <div className="riskCard">
      <div className="top">
        <StatusBadge level={result.riskLevel} />
        <div className="score" aria-label={`Risk score ${Math.round(result.score)} out of 100`}>
          {Math.round(result.score)}
          <span style={{ fontSize: seniorMode ? 14 : 12, color: '#64748b', fontWeight: 500 }}> /100</span>
        </div>
      </div>

      <p className="explanation" style={{ marginTop: 10 }}>
        {result.shortExplanation}
      </p>

      {result.reasons.length > 0 && (
        <details style={{ marginTop: 10 }}>
          <summary style={{ cursor: 'pointer', fontWeight: 600 }}>
            Why this rating?
          </summary>
          <div style={{ marginTop: 8 }}>
            <ReasonList reasons={result.reasons} />
            {result.detailedExplanation && (
              <p style={{ marginTop: 8, color: '#334155' }}>{result.detailedExplanation}</p>
            )}
          </div>
        </details>
      )}

      <p className="url" title={result.url}>
        {result.url}
      </p>
      <p className="url" style={{ marginTop: 4 }}>
        Scanned {formatTimestamp(result.timestamp)}
      </p>
    </div>
  );
};

export default RiskCard;
