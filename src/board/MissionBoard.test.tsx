import { fireEvent, render, screen, within } from '@testing-library/react';
import { vi } from 'vitest';
import { describe, expect, it } from 'vitest';
import type { Milestone, MyOpportunity } from '../lib/types';
import { MissionBoard } from './MissionBoard';

const now = new Date('2026-11-29T12:00:00Z');
const opp = (id: string, extra: Partial<MyOpportunity> = {}): MyOpportunity => ({
  id, kind: 'hackathon', title: `Launch ${id}`, org: null, url: `https://x.dev/${id}`, summary: null, location_country: null, mode: null,
  apply_deadline: '2026-12-20T00:00:00Z', starts_at: null, ends_at: null, funding: null, cost_estimate_usd: null, prize_usd: null,
  requirements: {}, status: 'open', discovered_at: '2026-11-01T00:00:00Z', verdict: 'yes', reason: 'ok', track_id: `t-${id}`, track_status: 'in_progress',
  ...extra,
});
const ms = (track: string, n: number, done: number): Milestone[] =>
  Array.from({ length: n }, (_, i) => ({ id: `${track}-${i}`, track_id: track, title: `Step ${i}`, due_at: null, done_at: i < done ? now.toISOString() : null, sort: i }));

/** The nearest track goes to Next up; tests about the groups put one there first. */
const lead = opp('lead', { kind: 'product', apply_deadline: '2026-11-30T00:00:00Z' });

const renderBoard = (items: MyOpportunity[], milestones: Milestone[] = []) =>
  render(<MissionBoard items={items} milestones={milestones} now={now} onToggleMilestone={() => {}} />);

describe('MissionBoard', () => {
  it('shows only tracks in active statuses', () => {
    renderBoard([opp('a'), opp('b', { track_status: 'skip' }), opp('c', { track_status: 'new', track_id: null }), opp('d', { track_status: 'want' })]);
    expect(screen.getByText('Launch a')).toBeInTheDocument();
    expect(screen.getByText('Launch d')).toBeInTheDocument();
    expect(screen.queryByText('Launch b')).not.toBeInTheDocument();
    expect(screen.queryByText('Launch c')).not.toBeInTheDocument();
  });

  it('marks a launch under 72 hours as urgent', () => {
    renderBoard([opp('hot', { apply_deadline: '2026-12-01T00:00:00Z' }), opp('cool')]);
    expect(screen.getByText('Launch hot').closest('[data-urgent]')).toHaveAttribute('data-urgent', 'true');
    expect(screen.getByText('Launch cool').closest('[data-urgent]')).toHaveAttribute('data-urgent', 'false');
  });

  it('keeps submitted launches quiet even when the deadline is near', () => {
    renderBoard([opp('sent', { track_status: 'submitted', apply_deadline: '2026-12-01T00:00:00Z' })]);
    const row = screen.getByText('Launch sent').closest('li')!;
    expect(row).toHaveAttribute('data-urgent', 'false');
    expect(row).toHaveAttribute('data-waiting', 'true');
  });

  it('puts closed launches in the collapsed past group', () => {
    renderBoard([opp('old', { apply_deadline: '2026-11-01T00:00:00Z' })]);
    const past = screen.getByText('Past', { exact: false, selector: 'summary' }).closest('details')!;
    expect(past).not.toHaveAttribute('open');
    expect(within(past).getByText('Launch old')).toBeInTheDocument();
    expect(within(past).getByText('Closed')).toBeInTheDocument();
  });

  it('shows milestone progress', () => {
    renderBoard([opp('a')], ms('t-a', 5, 2));
    expect(screen.getByText('2/5')).toBeInTheDocument();
  });

  it('invites to Radar when the pad is empty', () => {
    renderBoard([]);
    expect(screen.getByText((_, el) => el?.tagName === 'P' && el.textContent === 'Nothing on the pad. Open Radar.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open Radar.' })).toHaveAttribute('href', '#/radar');
  });
  it('splits hackathons from applications', () => {
    renderBoard([lead, opp('h'), opp('j', { kind: 'job' })]);
    expect(within(screen.getByRole('region', { name: 'Hackathons' })).getByText('Launch h')).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Applications' })).getByText('Launch j')).toBeInTheDocument();
  });

  it('lists applications by kind, jobs first, with the kind on each', () => {
    renderBoard([lead, opp('s', { kind: 'summer_school' }), opp('j', { kind: 'job' }), opp('i', { kind: 'internship' })]);
    const titles = within(screen.getByRole('region', { name: 'Applications' })).getAllByRole('link').map((a) => a.textContent);
    expect(titles).toEqual(['Launch j', 'Launch i', 'Launch s']);
    expect(screen.getByText(/^Job,/)).toBeInTheDocument();
  });

  it('lets an untouched pick be taken back, and only that', () => {
    const onSetStatus = vi.fn();
    render(<MissionBoard items={[opp('p', { track_status: 'want', kind: 'internship' }), opp('w', { track_status: 'want' })]}
      milestones={ms('t-w', 2, 1)} now={now} onToggleMilestone={() => {}} onSetStatus={onSetStatus} />);
    const buttons = screen.getAllByRole('button', { name: 'Not for me' });
    expect(buttons).toHaveLength(1);
    fireEvent.click(buttons[0]);
    expect(onSetStatus).toHaveBeenCalledWith('p', 'skip');
  });

  it('moves a track with every step ticked to its own group, where it can be sent or closed', () => {
    const onSetStatus = vi.fn();
    render(<MissionBoard items={[lead, opp('fin', { track_status: 'want' }), opp('open')]}
      milestones={[...ms('t-fin', 3, 3), ...ms('t-open', 3, 1)]} now={now} onToggleMilestone={() => {}} onSetStatus={onSetStatus} />);
    const done = screen.getByRole('region', { name: 'All steps done' });
    expect(within(done).getByText('Launch fin')).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Hackathons' })).queryByText('Launch fin')).not.toBeInTheDocument();
    fireEvent.click(within(done).getByRole('button', { name: 'Mark sent' }));
    expect(onSetStatus).toHaveBeenCalledWith('fin', 'submitted');
    fireEvent.click(within(done).getByRole('button', { name: 'Close' }));
    expect(onSetStatus).toHaveBeenCalledWith('fin', 'done');
  });

  it('folds sent tracks into a collapsed waiting group and counts everything on top', () => {
    renderBoard([opp('a'), opp('s1', { track_status: 'submitted', apply_deadline: null }), opp('s2', { track_status: 'submitted' })]);
    const waiting = screen.getByText('Waiting for answers', { exact: false, selector: 'summary' }).closest('details')!;
    expect(waiting).not.toHaveAttribute('open');
    expect(within(waiting).getByText('Launch s1')).toBeInTheDocument();
    expect(within(waiting).getByText('Launch s2')).toBeInTheDocument();
    expect(screen.getByText('to do').parentElement).toHaveTextContent('1 to do');
    expect(screen.getByText('waiting').parentElement).toHaveTextContent('2 waiting');
  });

  it('orders applications by the nearest deadline before kind', () => {
    renderBoard([lead, opp('j', { kind: 'job', apply_deadline: '2027-02-01T00:00:00Z' }), opp('s', { kind: 'summer_school', apply_deadline: '2026-12-05T00:00:00Z' })]);
    const titles = within(screen.getByRole('region', { name: 'Applications' })).getAllByRole('link').map((a) => a.textContent);
    expect(titles).toEqual(['Launch s', 'Launch j']);
  });

  it('shows when the next step is due', () => {
    renderBoard([opp('a')], [{ id: 's', track_id: 't-a', title: 'Record video', due_at: '2026-12-14T06:00:00Z', done_at: null, sort: 0 }]);
    expect(screen.getByText(/Next: Record video/)).toHaveTextContent('Next: Record video, due 14 Dec');
  });

  it('gives the nearest track the big clock in Next up and short countdowns to the rest', () => {
    renderBoard([opp('far', { apply_deadline: '2027-01-10T00:00:00Z' }), opp('near', { apply_deadline: '2026-12-02T00:00:00Z' })]);
    const next = screen.getByRole('region', { name: 'Next up' });
    expect(within(next).getByText('Launch near')).toBeInTheDocument();
    expect(within(next).getByRole('timer')).toBeInTheDocument();
    expect(screen.getAllByRole('timer')).toHaveLength(1);
    expect(within(screen.getByRole('region', { name: 'Hackathons' })).getByText('41d 12h')).toBeInTheDocument();
  });

  it('flags an overdue next step and counts it on top', () => {
    renderBoard([opp('a')], [{ id: 's', track_id: 't-a', title: 'Join', due_at: '2026-11-26T06:00:00Z', done_at: null, sort: 0 }]);
    expect(screen.getByText(/Next: Join/)).toHaveTextContent('Next: Join, overdue 3 days');
    expect(screen.getByText(/Next: Join/)).toHaveAttribute('data-late', 'true');
    expect(screen.getByText('overdue').parentElement).toHaveTextContent('1 overdue');
  });
});
