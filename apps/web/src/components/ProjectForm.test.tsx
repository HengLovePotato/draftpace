import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { validateProject } from '../lib/validation';
import { ProjectForm } from './ProjectForm';

const valid = {
  title: 'Novel',
  targetWords: '50000',
  startingWords: '0',
  startDate: '2026-12-01',
  deadline: '2027-03-01',
  writingDays: 127,
};

describe('validateProject', () => {
  it('accepts a sensible project', () => {
    expect(validateProject(valid)).toEqual({});
  });

  it('catches every rule the API enforces', () => {
    expect(
      validateProject({
        ...valid,
        title: ' ',
        targetWords: '0',
        deadline: '2026-11-01',
        writingDays: 0,
      }),
    ).toEqual({
      title: 'Give the project a title.',
      targetWords: 'Enter a target of at least 1 word.',
      deadline: 'The deadline must be on or after the start date.',
      writingDays: 'Choose at least one writing day.',
    });
    expect(validateProject({ ...valid, startingWords: '50000' }).startingWords).toMatch(
      /less than the target/,
    );
  });
});

describe('ProjectForm', () => {
  it('shows errors inline and does not submit', async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(
      <ProjectForm
        today="2026-12-19"
        submitLabel="Create"
        pending={false}
        error={null}
        onSubmit={onSubmit}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Create' }));
    expect(screen.getByText('Give the project a title.')).toBeInTheDocument();
    expect(screen.getByLabelText('Title')).toHaveAttribute('aria-invalid', 'true');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('submits a typed project input', async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(
      <ProjectForm
        today="2026-12-19"
        submitLabel="Create"
        pending={false}
        error={null}
        onSubmit={onSubmit}
      />,
    );
    await user.type(screen.getByLabelText('Title'), '  Night Train ');
    await user.selectOptions(screen.getByLabelText('Kind'), 'SCRIPT');
    await user.clear(screen.getByLabelText('Target words'));
    await user.type(screen.getByLabelText('Target words'), '20k000');
    await user.click(screen.getByRole('button', { name: 'Sat' }));
    await user.click(screen.getByRole('button', { name: 'Sun' }));
    await user.click(screen.getByRole('button', { name: 'Create' }));
    expect(onSubmit).toHaveBeenCalledWith({
      title: 'Night Train',
      kind: 'SCRIPT',
      targetWords: 20000,
      startingWords: 0,
      startDate: '2026-12-19',
      deadline: '2027-03-19',
      writingDays: 31,
      notes: null,
    });
    expect(screen.getByText(/Weekdays\./)).toBeInTheDocument();
  });
});
