import React from 'react';

interface DetailRowProps {
  label: string;
  value: React.ReactNode;
}

export const DetailRow: React.FC<DetailRowProps> = ({ label, value }) => (
  <div className="py-2.5 border-b border-slate-100 flex items-start justify-between gap-4 text-sm">
    <span className="text-slate-500 shrink-0">{label}</span>
    <span className="text-slate-900 font-medium text-right">{value}</span>
  </div>
);
