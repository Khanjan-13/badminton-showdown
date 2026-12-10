import { AlertCircle, CheckCircle2, Inbox, Loader2, RefreshCw } from 'lucide-react';
import Button from './Button';

export function LoadingState({ message = 'Loading tournament data...' }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-neutral-200/80 bg-white px-6 py-16 text-center">
      <Loader2 className="h-7 w-7 animate-spin text-[#2563EB]" />
      <p className="mt-3 text-sm font-medium text-[#6E6E73]">{message}</p>
    </div>
  );
}

export function ErrorState({ message = 'Something went wrong.', onRetry }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-red-200 bg-red-50/40 px-6 py-12 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-red-100 text-red-600">
        <AlertCircle className="h-5 w-5" />
      </div>
      <h3 className="mt-3 text-sm font-semibold text-[#1D1D1F]">
        Unable to load data
      </h3>
      <p className="mt-1 max-w-md text-sm text-[#6E6E73]">{message}</p>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry} className="mt-4">
          <RefreshCw className="h-3.5 w-3.5" />
          Try again
        </Button>
      )}
    </div>
  );
}

export function EmptyState({ title = 'No records found', description, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-neutral-200/80 bg-white px-6 py-14 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-neutral-100 text-neutral-500">
        <Inbox className="h-5 w-5" />
      </div>
      <h3 className="mt-3 text-sm font-semibold text-[#1D1D1F]">{title}</h3>
      {description && (
        <p className="mt-1 max-w-sm text-sm text-[#6E6E73]">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function InlineAlert({ type = 'info', message, onDismiss }) {
  if (!message) return null;

  const isSuccess = type === 'success';
  const isError = type === 'error';

  const containerStyle = isError
    ? 'border-red-200 bg-red-50 text-red-800'
    : isSuccess
      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
      : 'border-blue-200 bg-blue-50 text-blue-800';

  const Icon = isSuccess ? CheckCircle2 : AlertCircle;

  return (
    <div
      className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium ${containerStyle}`}
      role="status"
    >
      <div className="flex items-center gap-2.5">
        <Icon className="h-4 w-4 shrink-0" />
        <span>{message}</span>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="text-xs font-semibold opacity-75 hover:opacity-100"
        >
          Dismiss
        </button>
      )}
    </div>
  );
}
