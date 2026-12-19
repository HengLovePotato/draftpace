import type { ProjectInput } from '../api/types';

/** Client-side mirror of the API's project rules, for instant feedback. */
export type ProjectErrors = Partial<Record<keyof ProjectInput, string>>;

export function validateProject(v: {
  title: string;
  targetWords: string;
  startingWords: string;
  startDate: string;
  deadline: string;
  writingDays: number;
}): ProjectErrors {
  const errors: ProjectErrors = {};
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
