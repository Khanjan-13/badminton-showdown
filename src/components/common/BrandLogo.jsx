export default function BrandLogo({ compact = false, subtitle = 'Tournament Suite' }) {
  return (
    <div className="flex items-center gap-3 select-none">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#2563EB] text-white shadow-sm">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-5 w-5"
          aria-hidden="true"
        >
          <path d="M12 19l-5-11 5-3 5 3-5 11z" />
          <path d="M9.5 13.5h5" />
          <circle cx="12" cy="19.5" r="2" fill="currentColor" />
        </svg>
      </div>
      {!compact && (
        <div className="leading-tight">
          <div className="text-[15px] font-semibold tracking-tight text-[#1D1D1F]">
            ShuttleOS
          </div>
          {subtitle && (
            <div className="text-[11px] font-medium text-[#6E6E73]">
              {subtitle}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
