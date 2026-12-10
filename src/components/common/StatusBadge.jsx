const STATUS_STYLES = {
  Live: {
    container: 'bg-orange-50 text-orange-700 border-orange-200/80',
    dot: 'bg-orange-500 animate-pulse',
    label: 'Live',
  },
  Completed: {
    container: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
    dot: 'bg-emerald-500',
    label: 'Completed',
  },
  Upcoming: {
    container: 'bg-neutral-100 text-neutral-600 border-neutral-200/80',
    dot: 'bg-neutral-400',
    label: 'Upcoming',
  },
};

export default function StatusBadge({ status, size = 'sm' }) {
  const style = STATUS_STYLES[status] || STATUS_STYLES.Upcoming;
  const padding = size === 'md' ? 'px-2.5 py-1 text-xs' : 'px-2 py-0.5 text-[11px]';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border font-medium tracking-tight ${padding} ${style.container}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      {style.label}
    </span>
  );
}
