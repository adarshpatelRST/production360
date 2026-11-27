import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  PauseCircle,
  XCircle,
  CircleDot,
} from 'lucide-react';

type StatusTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

const STATUS_TONE_MAP: Record<string, StatusTone> = {
  Active: 'success',
  Completed: 'success',
  Approved: 'success',
  Pass: 'success',
  Passed: 'success',
  'Partially Passed': 'info',
  'Rework Required': 'warning',
  Released: 'success',
  Ready: 'success',
  Sufficient: 'success',
  Receipt: 'success',
  'In Progress': 'info',
  Scheduled: 'info',
  'Ready for Production': 'info',
  'Under Review': 'info',
  'Pending Approval': 'warning',
  Submitted: 'info',
  Upcoming: 'info',
  Planned: 'info',
  Issue: 'info',
  Adjustment: 'info',
  Reservation: 'info',
  'Partially Approved': 'info',
  Reviewed: 'success',
  'Pending Review': 'warning',
  Flagged: 'danger',
  'Partial Hold': 'warning',
  'On Hold': 'warning',
  Hold: 'warning',
  Rework: 'warning',
  Return: 'warning',
  'At Risk': 'warning',
  'Shortage Detected': 'warning',
  'Low Stock': 'warning',
  'Pending Inspection': 'warning',
  'Pending Quality': 'warning',
  Pending: 'warning',
  Medium: 'warning',
  High: 'danger',
  Rejected: 'danger',
  Reject: 'danger',
  Cancelled: 'danger',
  Delayed: 'danger',
  'Out of Stock': 'danger',
  Inactive: 'neutral',
  Draft: 'neutral',
  Closed: 'neutral',
  Low: 'neutral',
};

const TONE_STYLES: Record<StatusTone, string> = {
  success: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  warning: 'bg-amber-50 text-amber-800 border-amber-200',
  danger: 'bg-red-50 text-red-800 border-red-200',
  info: 'bg-blue-50 text-blue-800 border-blue-200',
  neutral: 'bg-slate-100 text-slate-700 border-slate-200',
};

function renderToneIcon(tone: StatusTone) {
  switch (tone) {
    case 'success':
      return <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
    case 'warning':
      return <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
    case 'danger':
      return <XCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
    case 'info':
      return <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
    default:
      return <PauseCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
  }
}

interface StatusBadgeProps {
  status: string;
  toneOverride?: StatusTone;
  showIcon?: boolean;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  status,
  toneOverride,
  showIcon = true,
}) => {
  const tone = toneOverride ?? STATUS_TONE_MAP[status] ?? 'neutral';
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-xs font-medium whitespace-nowrap shrink-0 ${TONE_STYLES[tone]}`}
    >
      {showIcon ? renderToneIcon(tone) : <CircleDot className="w-3 h-3 shrink-0" />}
      <span>{status}</span>
    </span>
  );
};
