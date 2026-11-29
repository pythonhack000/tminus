import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { makeOpp, NOW } from '../test/fixtures';
import { Radar } from './Radar';

const items = [
  makeOpp('a', { apply_deadline: '2026-12-02T00:00:00Z' }),
  makeOpp('b', { apply_deadline: '2026-12-10T00:00:00Z' }),
  makeOpp('no', { verdict: 'no', reason: 'citizenship not eligible, open to: US' }),
  makeOpp('taken', { track_status: 'want', track_id: 't1' }),
  makeOpp('shut', { status: 'closed', apply_deadline: null }),
];

const setup = () => {
  const onSetStatus = vi.fn();
  render(<Radar items={items} now={NOW} onSetStatus={onSetStatus} />);
  return { onSetStatus, user: userEvent.setup() };
};

describe('Radar', () => {
  it('lists only untriaged items and hides ineligible ones', async () => {
    const { user } = setup();
    expect(screen.getByRole('heading', { name: 'Launch a' })).toBeInTheDocument();
    expect(screen.getByText('1 of 2')).toBeInTheDocument();
    expect(screen.queryByText('Launch taken')).not.toBeInTheDocument();
    expect(screen.queryByText('Launch no')).not.toBeInTheDocument();
    await user.click(screen.getByRole('checkbox', { name: 'Show ineligible' }));
    expect(screen.getByText('1 of 3')).toBeInTheDocument();
  });

  it('marks want with W and moves to the next item', async () => {
    const { user, onSetStatus } = setup();
    await user.keyboard('w');
    expect(onSetStatus).toHaveBeenCalledWith({ opportunityId: 'a', status: 'want' });
    expect(screen.getByRole('heading', { name: 'Launch b' })).toBeInTheDocument();
  });

  it('marks skip with S', async () => {
    const { user, onSetStatus } = setup();
    await user.keyboard('s');
    expect(onSetStatus).toHaveBeenCalledWith({ opportunityId: 'a', status: 'skip' });
  });

  it('moves with J and K', async () => {
    const { user } = setup();
    await user.keyboard('j');
    expect(screen.getByRole('heading', { name: 'Launch b' })).toBeInTheDocument();
    await user.keyboard('k');
    expect(screen.getByRole('heading', { name: 'Launch a' })).toBeInTheDocument();
  });

  it('ignores keys while typing in an input', async () => {
    const { user, onSetStatus } = setup();
    const input = document.createElement('input');
    document.body.append(input);
    input.focus();
    await user.keyboard('w');
    expect(onSetStatus).not.toHaveBeenCalled();
    input.remove();
  });

  it('shows the verdict, money and countdown', () => {
    render(
      <Radar
        items={[makeOpp('m', { verdict: 'maybe', reason: 'needs IELTS/TOEFL', funding: 'fully_funded', prize_usd: 30000 })]}
        now={NOW}
        onSetStatus={() => {}}
      />,
    );
    expect(screen.getByText('needs IELTS/TOEFL')).toBeInTheDocument();
    expect(screen.getByText('Prize $30,000, fully funded')).toBeInTheDocument();
    expect(screen.getByRole('timer')).toBeInTheDocument();
  });

  it('marks a find under 72 hours as urgent', () => {
    render(<Radar items={[makeOpp('hot', { apply_deadline: '2026-12-01T00:00:00Z' })]} now={NOW} onSetStatus={() => {}} />);
    expect(screen.getByRole('article')).toHaveAttribute('data-urgent', 'true');
  });

  it('says when the radar is clear', () => {
    render(<Radar items={[]} now={NOW} onSetStatus={() => {}} />);
    expect(screen.getByText('Radar is clear. New finds land here after each scan.')).toBeInTheDocument();
  });
});
