import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockApi, renderWithProviders } from '../test/utils';
import { QuickLog } from './QuickLog';

afterEach(() => vi.unstubAllGlobals());

const session = (words: number) => ({
  id: 's1',
  projectId: 'p1',
  date: '2026-12-19',
  words,
  minutes: null,
  note: null,
  createdAt: '',
});

describe('QuickLog', () => {
  it('validates before sending', async () => {
    const { calls } = mockApi({});
    const user = userEvent.setup();
    renderWithProviders(<QuickLog projectId="p1" projectTitle="Novel" currentTotal={1000} />);
    await user.click(screen.getByRole('button', { name: 'Log' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a whole number.');
    await user.type(screen.getByLabelText('Words written for Novel'), '0');
    await user.click(screen.getByRole('button', { name: 'Log' }));
    expect(screen.getByRole('alert')).toHaveTextContent('not zero');
    expect(calls).toHaveLength(0);
  });

  it('logs words written and confirms', async () => {
    const { calls } = mockApi({
      'POST /projects/p1/sessions': { status: 201, body: session(1250) },
    });
    const user = userEvent.setup();
    renderWithProviders(<QuickLog projectId="p1" projectTitle="Novel" currentTotal={1000} />);
    await user.type(screen.getByLabelText('Words written for Novel'), '1,250');
    await user.click(screen.getByRole('button', { name: 'Log' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Logged +1,250 words.');
    expect(calls[0]).toEqual({
      method: 'POST',
      path: '/projects/p1/sessions',
      body: { words: 1250 },
    });
    expect(screen.getByLabelText('Words written for Novel')).toHaveValue('');
  });

  it('sends a new running total in total mode', async () => {
    const { calls } = mockApi({
      'POST /projects/p1/sessions': { status: 201, body: session(-200) },
    });
    const user = userEvent.setup();
    renderWithProviders(<QuickLog projectId="p1" projectTitle="Novel" currentTotal={1000} />);
    await user.click(screen.getByRole('button', { name: 'New total' }));
    await user.type(screen.getByLabelText('New total for Novel'), '1000');
    await user.click(screen.getByRole('button', { name: 'Log' }));
    expect(screen.getByRole('alert')).toHaveTextContent('already the total');
    await user.clear(screen.getByLabelText('New total for Novel'));
    await user.type(screen.getByLabelText('New total for Novel'), '800');
    await user.click(screen.getByRole('button', { name: 'Log' }));
    await waitFor(() => expect(calls[0]?.body).toEqual({ totalWords: 800 }));
    expect(await screen.findByRole('status')).toHaveTextContent('Logged −200 words.');
  });

  it('shows the server error', async () => {
    mockApi({
      'POST /projects/p1/sessions': {
        status: 409,
        body: { message: 'This project is paused; resume or reopen it to log words.' },
      },
    });
    const user = userEvent.setup();
    renderWithProviders(<QuickLog projectId="p1" projectTitle="Novel" currentTotal={1000} />);
    await user.type(screen.getByLabelText('Words written for Novel'), '300');
    await user.click(screen.getByRole('button', { name: 'Log' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('This project is paused');
  });
});
