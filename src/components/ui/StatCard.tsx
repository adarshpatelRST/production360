import React from 'react';
import { ArrowUpRight } from 'lucide-react';

interface StatCardProps {
  label: string;
  value: string | number;
  detail?: string;
  tone?: 'neutral' | 'positive' | 'warning' | 'critical';
  icon?: React.ReactNode;
  onClick?: () => void;
  actionLabel?: string;
}

const TONE_TEXT: Record<NonNullable<StatCardProps['tone']>, string> = {
  neutral: 'text-slate-600',
  positive: 'text-emerald-700',
  warning: 'text-amber-700',
  critical: 'text-red-700',
};

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  detail,
  tone = 'neutral',
  icon,
  onClick,
  actionLabel,
}) => {
  const baseClasses =
    'bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-3 text-left w-full';

  const content = (
    <>
      <div className="flex items-center justify-between gap-3 w-full">
        <span className="text-xs font-medium text-slate-500 truncate">{label}</span>
        <span className="flex items-center gap-1 text-slate-400 shrink-0">
          {icon}
          {onClick && (
            <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-700 transition-colors" />
          )}
        </span>
      </div>
      <div>
        <div className="text-2xl font-semibold text-slate-900 tabular-nums tracking-tight">
          {value}
        </div>
        {detail && (
          <p className={`text-xs mt-1 tabular-nums ${TONE_TEXT[tone]}`}>{detail}</p>
        )}
        {onClick && actionLabel && (
          <p className="text-[11px] font-medium text-blue-700 mt-1.5 opacity-90 group-hover:underline">
            {actionLabel}
          </p>
        )}
      </div>
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`${baseClasses} group hover:border-blue-600 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600`}
      >
        {content}
      </button>
    );
  }

  return <div className={baseClasses}>{content}</div>;
};
