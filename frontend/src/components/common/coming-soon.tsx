interface ComingSoonProps {
  title: string;
  description: string;
  icon: React.ReactNode;
}

export function ComingSoon({ title, description, icon }: ComingSoonProps) {
  return (
    <div className="flex h-full min-h-[60vh] flex-col items-center justify-center px-6 text-center">
      {/* Glow ring */}
      <div className="relative mb-8 flex h-24 w-24 items-center justify-center">
        <span className="absolute h-full w-full animate-ping rounded-full bg-zinc-200 opacity-20 dark:bg-zinc-700" />
        <span className="absolute h-3/4 w-3/4 rounded-full bg-zinc-100 dark:bg-zinc-800/60" />
        <span className="relative flex h-14 w-14 items-center justify-center rounded-2xl border border-zinc-200 bg-white text-zinc-400 shadow-sm dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-500">
          {icon}
        </span>
      </div>

      <div className="max-w-sm space-y-2">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-zinc-100 px-3 py-1 text-xs font-medium text-zinc-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-400">
          <span className="h-1.5 w-1.5 rounded-full bg-zinc-400 dark:bg-zinc-500" />
          Coming Soon
        </div>
        <h2 className="mt-3 text-xl font-semibold text-zinc-900 dark:text-zinc-100">{title}</h2>
        <p className="text-sm leading-relaxed text-zinc-500 dark:text-zinc-400">{description}</p>
      </div>

      <div className="mt-8 flex items-center gap-2 text-xs text-zinc-400 dark:text-zinc-600">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="12" cy="12" r="10" />
          <polyline points="12 6 12 12 16 14" />
        </svg>
        Planned for a future release
      </div>
    </div>
  );
}
