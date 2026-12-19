import { useId, useState, type FormEvent } from 'react';
import { useLogSession } from '../api/hooks';
import { errorMessage } from '../api/client';
import { formatSigned, formatWords } from '../lib/format';

interface Props {
  projectId: string;
  projectTitle: string;
  currentTotal: number;
}

/** One-field logger: type the words you just wrote, or the document's new total. */
export function QuickLog({ projectId, projectTitle, currentTotal }: Props) {
  const id = useId();
  const [mode, setMode] = useState<'add' | 'total'>('add');
  const [value, setValue] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const log = useLogSession(projectId);

  function submit(e: FormEvent) {
    e.preventDefault();
    setDone(null);
    const n = Number(value.replace(/[,\s]/g, ''));
    if (value.trim() === '' || !Number.isInteger(n)) return setProblem('Enter a whole number.');
    if (mode === 'add' && n === 0) return setProblem('Enter the words you wrote (not zero).');
    if (mode === 'total' && n < 0) return setProblem('The total cannot be negative.');
    if (mode === 'total' && n === currentTotal) return setProblem('That is already the total.');
    setProblem(null);
    const body = mode === 'add' ? { words: n } : { totalWords: n };
    log.mutate(body, {
      onSuccess: (session) => {
        setValue('');
        setDone(`Logged ${formatSigned(session.words)} words.`);
      },
      onError: (error) => setProblem(errorMessage(error)),
    });
  }

  return (
    <form onSubmit={submit} className="space-y-2" aria-label={`Log words for ${projectTitle}`}>
      <div className="flex items-center gap-1 text-xs">
        {(['add', 'total'] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMode(m)}
            aria-pressed={mode === m}
            className={`rounded-full px-2.5 py-1 font-medium ${
              mode === m ? 'bg-accent-soft text-accent' : 'text-muted hover:text-ink'
            }`}
          >
            {m === 'add' ? 'Words written' : 'New total'}
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        <label htmlFor={id} className="sr-only">
          {mode === 'add' ? `Words written for ${projectTitle}` : `New total for ${projectTitle}`}
        </label>
        <input
          id={id}
          inputMode="numeric"
          className="input num text-base"
          placeholder={mode === 'add' ? 'e.g. 650' : formatWords(currentTotal)}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          autoComplete="off"
        />
        <button className="btn-primary shrink-0" disabled={log.isPending}>
          {log.isPending ? 'Saving…' : 'Log'}
        </button>
      </div>
      {problem && (
        <p role="alert" className="text-xs text-behind">
          {problem}
        </p>
      )}
      {done && (
        <p role="status" className="text-xs text-ahead">
          {done}
        </p>
      )}
    </form>
  );
}
