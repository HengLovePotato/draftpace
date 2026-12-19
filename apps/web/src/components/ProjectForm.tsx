import { useState, type FormEvent } from 'react';
import type { ProjectInput, ProjectKind } from '../api/types';
import { KIND_LABELS, addDays, describeWritingDays } from '../lib/format';
import { ErrorNote } from './Feedback';
import { WeekdayPicker } from './WeekdayPicker';

interface Props {
  initial?: Partial<ProjectInput>;
  today: string;
  submitLabel: string;
  pending: boolean;
  error: unknown;
  onSubmit: (input: ProjectInput) => void;
  onCancel?: () => void;
}

type Errors = Partial<Record<keyof ProjectInput, string>>;

export function validateProject(v: {
  title: string;
  targetWords: string;
  startingWords: string;
  startDate: string;
  deadline: string;
  writingDays: number;
}): Errors {
  const errors: Errors = {};
  const target = Number(v.targetWords);
  const starting = v.startingWords === '' ? 0 : Number(v.startingWords);
  if (!v.title.trim()) errors.title = 'Give the project a title.';
  if (!Number.isInteger(target) || target < 1)
    errors.targetWords = 'Enter a target of at least 1 word.';
  if (!Number.isInteger(starting) || starting < 0) errors.startingWords = 'Enter 0 or more words.';
  else if (!errors.targetWords && starting >= target)
    errors.startingWords = 'Words already written must be less than the target.';
  if (!v.startDate) errors.startDate = 'Pick a start date.';
  if (!v.deadline) errors.deadline = 'Pick a deadline.';
  else if (v.startDate && v.deadline < v.startDate)
    errors.deadline = 'The deadline must be on or after the start date.';
  if (v.writingDays === 0) errors.writingDays = 'Choose at least one writing day.';
  return errors;
}

export function ProjectForm({
  initial,
  today,
  submitLabel,
  pending,
  error,
  onSubmit,
  onCancel,
}: Props) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [kind, setKind] = useState<ProjectKind>(initial?.kind ?? 'NOVEL');
  const [targetWords, setTargetWords] = useState(String(initial?.targetWords ?? 50000));
  const [startingWords, setStartingWords] = useState(String(initial?.startingWords ?? 0));
  const [startDate, setStartDate] = useState(initial?.startDate ?? today);
  const [deadline, setDeadline] = useState(initial?.deadline ?? addDays(today, 90));
  const [writingDays, setWritingDays] = useState(initial?.writingDays ?? 127);
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [errors, setErrors] = useState<Errors>({});

  function submit(e: FormEvent) {
    e.preventDefault();
    const found = validateProject({
      title,
      targetWords,
      startingWords,
      startDate,
      deadline,
      writingDays,
    });
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    onSubmit({
      title: title.trim(),
      kind,
      targetWords: Number(targetWords),
      startingWords: startingWords === '' ? 0 : Number(startingWords),
      startDate,
      deadline,
      writingDays,
      notes: notes.trim() || null,
    });
  }

  const field = (name: keyof ProjectInput) =>
    errors[name] ? (
      <p id={`${name}-error`} className="mt-1 text-xs text-behind">
        {errors[name]}
      </p>
    ) : null;
  const describedBy = (name: keyof ProjectInput) => (errors[name] ? `${name}-error` : undefined);

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <div>
        <label className="label" htmlFor="title">
          Title
        </label>
        <input
          id="title"
          className="input"
          value={title}
          maxLength={120}
          onChange={(e) => setTitle(e.target.value)}
          aria-invalid={!!errors.title}
          aria-describedby={describedBy('title')}
        />
        {field('title')}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label className="label" htmlFor="kind">
            Kind
          </label>
          <select
            id="kind"
            className="input"
            value={kind}
            onChange={(e) => setKind(e.target.value as ProjectKind)}
          >
            {Object.entries(KIND_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="targetWords">
            Target words
          </label>
          <input
            id="targetWords"
            className="input num"
            inputMode="numeric"
            value={targetWords}
            onChange={(e) => setTargetWords(e.target.value.replace(/[^\d]/g, ''))}
            aria-invalid={!!errors.targetWords}
            aria-describedby={describedBy('targetWords')}
          />
          {field('targetWords')}
        </div>
        <div>
          <label className="label" htmlFor="startingWords">
            Already written
          </label>
          <input
            id="startingWords"
            className="input num"
            inputMode="numeric"
            value={startingWords}
            onChange={(e) => setStartingWords(e.target.value.replace(/[^\d]/g, ''))}
            aria-invalid={!!errors.startingWords}
            aria-describedby={describedBy('startingWords')}
          />
          {field('startingWords')}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="startDate">
            Start date
          </label>
          <input
            id="startDate"
            type="date"
            className="input"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            aria-invalid={!!errors.startDate}
            aria-describedby={describedBy('startDate')}
          />
          {field('startDate')}
        </div>
        <div>
          <label className="label" htmlFor="deadline">
            Deadline
          </label>
          <input
            id="deadline"
            type="date"
            className="input"
            value={deadline}
            onChange={(e) => setDeadline(e.target.value)}
            aria-invalid={!!errors.deadline}
            aria-describedby={describedBy('deadline')}
          />
          {field('deadline')}
        </div>
      </div>

      <div>
        <span className="label">Writing days</span>
        <WeekdayPicker value={writingDays} onChange={setWritingDays} />
        <p className="mt-1 text-xs text-muted">
          {writingDays ? `${describeWritingDays(writingDays)}. ` : ''}Your daily target is spread
          over these days only.
        </p>
        {field('writingDays')}
      </div>

      <div>
        <label className="label" htmlFor="notes">
          Notes <span className="font-normal text-muted">(optional)</span>
        </label>
        <textarea
          id="notes"
          className="input min-h-20"
          maxLength={2000}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </div>

      <ErrorNote error={error} />
      <div className="flex gap-2">
        <button className="btn-primary" disabled={pending}>
          {pending ? 'Saving…' : submitLabel}
        </button>
        {onCancel && (
          <button type="button" className="btn-secondary" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
