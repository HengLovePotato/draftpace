import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { PaceBadge, StatusBadge } from './Badges';
import { BurnUpChart, Heatmap, WeekBars } from './Charts';
import { shadeFor } from '../lib/heatmap';
import { ProgressBar } from './ProgressBar';
import { WeekdayPicker } from './WeekdayPicker';

describe('ProgressBar', () => {
  it('exposes clamped progress to assistive tech', () => {
    render(<ProgressBar value={1500} max={1000} label="Today" />);
    const bar = screen.getByRole('progressbar', { name: 'Today' });
    expect(bar).toHaveAttribute('aria-valuenow', '1000');
    expect(bar).toHaveAttribute('aria-valuemax', '1000');
  });
});

describe('badges', () => {
  it('labels pace and lifecycle states', () => {
    render(
      <>
        <PaceBadge status="on_track" />
        <PaceBadge status="overdue" />
        <StatusBadge status="REVISING" />
      </>,
    );
    expect(screen.getByText('On track')).toBeInTheDocument();
    expect(screen.getByText('Past deadline')).toBeInTheDocument();
    expect(screen.getByText('Revising')).toBeInTheDocument();
  });
});

describe('WeekdayPicker', () => {
  function Harness() {
    const [mask, setMask] = useState(31);
    return (
      <>
        <WeekdayPicker value={mask} onChange={setMask} />
        <output>{mask}</output>
      </>
    );
  }

  it('toggles weekday bits', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    expect(screen.getByRole('button', { name: 'Mon' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Sat' })).toHaveAttribute('aria-pressed', 'false');
    await user.click(screen.getByRole('button', { name: 'Sat' }));
    expect(screen.getByRole('status')).toHaveTextContent('63');
    await user.click(screen.getByRole('button', { name: 'Mon' }));
    expect(screen.getByRole('status')).toHaveTextContent('62');
  });
});

describe('charts', () => {
  it('summarises the burn-up chart in its accessible name', () => {
    render(
      <BurnUpChart
        target={3000}
        today="2026-12-02"
        points={[
          { date: '2026-12-01', planned: 1000, actual: 900 },
          { date: '2026-12-02', planned: 2000, actual: 2100 },
          { date: '2026-12-03', planned: 3000, actual: null },
        ]}
      />,
    );
    expect(screen.getByRole('img', { name: /2,100 of 3,000 words by Dec 2/ })).toBeInTheDocument();
    expect(screen.getByText('Today')).toBeInTheDocument();
  });

  it('marks days off in the week bars', () => {
    render(
      <WeekBars
        days={[
          { date: '2026-12-18', words: 900, isDayOff: false },
          { date: '2026-12-19', words: 0, isDayOff: true },
        ]}
      />,
    );
    expect(screen.getByText('Dec 18: 900 words')).toBeInTheDocument();
    expect(screen.getByText('Dec 19: day off')).toBeInTheDocument();
  });

  it('draws one heatmap cell per day of the year', () => {
    const { container } = render(
      <Heatmap year={2026} days={[{ date: '2026-12-19', words: 1600 }]} />,
    );
    const cells = container.querySelectorAll('rect[data-date]');
    expect(cells).toHaveLength(365);
    expect(container.querySelector('rect[data-date="2026-12-19"]')).toHaveAttribute(
      'fill',
      shadeFor(1600),
    );
    expect(shadeFor(0)).not.toBe(shadeFor(100));
  });
});
