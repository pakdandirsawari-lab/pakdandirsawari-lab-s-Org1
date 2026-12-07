import type { ReactNode } from 'react';
import { CheckCircle2, Clock3, CheckCheck, XCircle, Circle } from 'lucide-react';

interface StatusStyle {
  classes: string;
  icon: ReactNode;
}

const STATUS_STYLES: Record<string, StatusStyle> = {
  Confirmed: {
    classes:
      'bg-green-50 text-green-700 border-green-300 dark:bg-green-950/60 dark:text-green-300 dark:border-green-900',
    icon: <CheckCircle2 className="w-3.5 h-3.5" />,
  },
  Active: {
    classes:
      'bg-green-50 text-green-700 border-green-300 dark:bg-green-950/60 dark:text-green-300 dark:border-green-900',
    icon: <CheckCircle2 className="w-3.5 h-3.5" />,
  },
  Completed: {
    classes:
      'bg-green-100 text-green-800 border-green-400 dark:bg-green-950/70 dark:text-green-300 dark:border-green-800',
    icon: <CheckCheck className="w-3.5 h-3.5" />,
  },
  Pending: {
    classes:
      'bg-yellow-50 text-yellow-800 border-yellow-300 dark:bg-yellow-950/60 dark:text-yellow-300 dark:border-yellow-900',
    icon: <Clock3 className="w-3.5 h-3.5" />,
  },
  Seasonal: {
    classes:
      'bg-yellow-50 text-yellow-800 border-yellow-300 dark:bg-yellow-950/60 dark:text-yellow-300 dark:border-yellow-900',
    icon: <Clock3 className="w-3.5 h-3.5" />,
  },
  'On Leave': {
    classes:
      'bg-yellow-50 text-yellow-800 border-yellow-300 dark:bg-yellow-950/60 dark:text-yellow-300 dark:border-yellow-900',
    icon: <Clock3 className="w-3.5 h-3.5" />,
  },
  Cancelled: {
    classes:
      'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-900',
    icon: <XCircle className="w-3.5 h-3.5" />,
  },
  Inactive: {
    classes:
      'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700',
    icon: <XCircle className="w-3.5 h-3.5" />,
  },
};

export function StatusBadge({ status }: { status: string }) {
  const style = STATUS_STYLES[status] || {
    classes:
      'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
    icon: <Circle className="w-3.5 h-3.5" />,
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 text-xs font-medium rounded-md border whitespace-nowrap ${style.classes}`}
    >
      {style.icon}
      <span>{status}</span>
    </span>
  );
}
