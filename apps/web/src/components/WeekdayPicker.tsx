import { WEEKDAYS } from '../lib/format';

interface Props {
  value: number;
  onChange: (mask: number) => void;
}

/** Seven toggle buttons for the writing-days bit mask (Mon=1 … Sun=64). */
export function WeekdayPicker({ value, onChange }: Props) {
  return (
    <div role="group" aria-label="Writing days" className="flex flex-wrap gap-1.5">
      {WEEKDAYS.map((d) => {
        const on = (value & d.bit) !== 0;
        return (
          <button
            key={d.bit}
            type="button"
            aria-pressed={on}
            aria-label={d.short}
            onClick={() => onChange(value ^ d.bit)}
            className={`h-9 w-11 rounded-lg border text-sm font-medium transition-colors ${
              on
                ? 'border-accent bg-accent text-white'
                : 'border-line bg-white text-muted hover:border-accent/50'
            }`}
          >
            {d.short}
          </button>
        );
      })}
    </div>
  );
}
