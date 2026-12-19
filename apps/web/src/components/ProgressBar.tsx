interface Props {
  value: number;
  max: number;
  label: string;
  tone?: 'accent' | 'ahead' | 'behind' | 'gold';
  size?: 'sm' | 'md';
}

const TONES = { accent: 'bg-accent', ahead: 'bg-ahead', behind: 'bg-behind', gold: 'bg-gold' };

export function ProgressBar({ value, max, label, tone = 'accent', size = 'md' }: Props) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.max(0, Math.min(value, max))}
      className={`w-full overflow-hidden rounded-full bg-line/70 ${size === 'sm' ? 'h-1.5' : 'h-2.5'}`}
    >
      <div
        className={`h-full rounded-full ${TONES[tone]} transition-[width] duration-500`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
