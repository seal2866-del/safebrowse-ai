import React from 'react';

interface Props {
  reasons: string[];
  emptyMessage?: string;
}

export const ReasonList: React.FC<Props> = ({ reasons, emptyMessage }) => {
  if (!reasons.length) {
    return <p className="empty">{emptyMessage ?? 'No risk indicators were triggered.'}</p>;
  }
  return (
    <ul className="reasons">
      {reasons.map((r, i) => (
        <li key={`${i}-${r}`}>{r}</li>
      ))}
    </ul>
  );
};

export default ReasonList;
