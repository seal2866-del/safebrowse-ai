import React from 'react';
import type { RiskLevel } from '@shared/types';

interface Props {
  level: RiskLevel;
}

const LABELS: Record<RiskLevel, string> = {
  safe: 'Safe',
  caution: 'Caution',
  suspicious: 'Suspicious',
  dangerous: 'Dangerous',
};

const ICONS: Record<RiskLevel, string> = {
  safe: '✓',
  caution: '•',
  suspicious: '!',
  dangerous: '⚠',
};

export const StatusBadge: React.FC<Props> = ({ level }) => (
  <span className={`badge ${level}`} aria-label={`Risk: ${LABELS[level]}`}>
    <span aria-hidden="true">{ICONS[level]}</span>
    {LABELS[level]}
  </span>
);

export default StatusBadge;
