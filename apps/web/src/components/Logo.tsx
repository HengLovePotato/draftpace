export function Logo({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <svg viewBox="0 0 32 32" className="h-7 w-7" aria-hidden>
        <rect width="32" height="32" rx="7" fill="#24365c" />
        <path d="M9 23.5 21.5 11a2.5 2.5 0 0 1 3.5 3.5L12.5 27H9z" fill="#f7f3ec" />
        <path d="M7 8h10M7 12.5h6" stroke="#e9a23b" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
      <span className="font-serif text-xl font-semibold tracking-tight text-accent">Draftpace</span>
    </span>
  );
}
