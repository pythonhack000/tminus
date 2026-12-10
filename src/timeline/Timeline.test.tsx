import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { OpportunityView } from '../opportunity/OpportunityView';
import type { Milestone } from '../lib/types';
import { makeOpp, NOW } from '../test/fixtures';
import { Timeline } from './Timeline';

describe('Timeline', () => {
  // NOW is 29 Nov 17:00 in Dushanbe.
  const mine = (id: string, extra = {}) => makeOpp(id, { track_id: `t-${id}`, track_status: 'want', ...extra });
  const step = (track: string, title: string, due_at: string | null, done_at: string | null = null): Milestone =>
    ({ id: `${track}-${title}`, track_id: track, title, due_at, done_at, sort: 0 });

  it('shows only his working tracks, not untriaged or sent ones, and points to Radar for the rest', () => {
    render(<Timeline items={[mine('a'), makeOpp('found'), mine('sent', { track_status: 'submitted' })]} now={NOW} />);
    expect(screen.getByText('Deadline: Launch a')).toBeInTheDocument();
    expect(screen.queryByText(/Launch found/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Launch sent/)).not.toBeInTheDocument();
    expect(screen.getByText(/1 more finds wait on/)).toBeInTheDocument();
  });

  it('puts open steps and deadlines in overdue, today, this week, next week and month groups', () => {
    const items = [mine('a', { apply_deadline: '2026-12-08T06:00:00Z' }), mine('b', { apply_deadline: '2027-01-20T06:00:00Z' })];
    const steps = [
      step('t-a', 'Join on Devpost', '2026-11-27T06:00:00Z'),
      step('t-a', 'Record video', '2026-11-29T15:00:00Z'),
      step('t-a', 'Old done step', '2026-11-20T06:00:00Z', '2026-11-20T06:00:00Z'),
      step('t-b', 'Write README', '2026-12-02T06:00:00Z'),
    ];
    render(<Timeline items={items} milestones={steps} now={NOW} />);
    const labels = screen.getAllByRole('region').map((r) => r.getAttribute('aria-label'));
    expect(labels).toEqual(['Overdue', 'Today', 'This week', 'Next week', 'January 2027']);
    expect(within(screen.getByRole('region', { name: 'Overdue' })).getByText('Join on Devpost')).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Overdue' })).getByText('overdue 2 days')).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Next week' })).getByText('Deadline: Launch a')).toBeInTheDocument();
    expect(screen.queryByText('Old done step')).not.toBeInTheDocument();
  });

  it('lists undated tracks under no date and links every row to its page', () => {
    render(<Timeline items={[mine('roll', { apply_deadline: null }), mine('a')]} now={NOW} />);
    expect(within(screen.getByRole('region', { name: 'No date' })).getByText('Launch roll')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Deadline: Launch a/ })).toHaveAttribute('href', '#/o/a');
  });
});

describe('OpportunityView', () => {
  it('saves a title and deadline edit as an override and shows it', async () => {
    const onSaveOverride = vi.fn();
    const user = userEvent.setup();
    render(<OpportunityView item={makeOpp('x')} milestones={[]} now={NOW} onSaveOverride={onSaveOverride} onToggleMilestone={() => {}} />);
    await user.click(screen.getByRole('button', { name: 'Edit' }));
    await user.clear(screen.getByLabelText('Title'));
    await user.type(screen.getByLabelText('Title'), 'My title');
    await user.clear(screen.getByLabelText('Deadline, Dushanbe time'));
    await user.type(screen.getByLabelText('Deadline, Dushanbe time'), '2026-12-05T03:00');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSaveOverride).toHaveBeenCalledWith({
      opportunityId: 'x',
      fields: { title: 'My title', apply_deadline: '2026-12-05T03:00:00+05:00' },
    });
    expect(screen.getByRole('heading', { name: 'My title' })).toBeInTheDocument();
  });

  it('hides the eligibility line once you are in', () => {
    render(<OpportunityView item={makeOpp('x', { track_status: 'in_progress', track_id: 't' })} milestones={[]} now={NOW} onSaveOverride={() => {}} onToggleMilestone={() => {}} />);
    expect(screen.queryByText('Can I enter')).not.toBeInTheDocument();
  });

  it('shows each step with its evidence and the linked project folder', () => {
    render(
      <OpportunityView
        item={makeOpp('x', { track_status: 'in_progress', track_id: 't', project_path: '/Users/bekha/Projects/kiroween-2026', checked_at: '2026-11-29T06:00:00Z' })}
        milestones={[
          { id: 'm1', track_id: 't', title: 'Demo video', due_at: null, done_at: '2026-11-29T06:00:00Z', sort: 0, evidence: 'media/demo.mp4, 2:41', source: 'check' },
          { id: 'm2', track_id: 't', title: 'Blog post', due_at: null, done_at: null, sort: 1, evidence: 'no draft found', source: 'check' },
        ]}
        now={NOW}
        onSaveOverride={() => {}}
        onToggleMilestone={() => {}}
      />,
    );
    expect(screen.getByText('media/demo.mp4, 2:41')).toBeInTheDocument();
    expect(screen.getByText('no draft found')).toBeInTheDocument();
    expect(screen.getByText(/kiroween-2026/)).toBeInTheDocument();
    expect(screen.getByText(/checked 29 NOV 11:00/)).toBeInTheDocument();
  });

  it('orders steps by due date, flags the late one, and offers sent, close and not for me', async () => {
    const onSetStatus = vi.fn();
    const user = userEvent.setup();
    render(
      <OpportunityView
        item={makeOpp('x', { track_status: 'want', track_id: 't' })}
        milestones={[
          { id: 'b', track_id: 't', title: 'Letter', due_at: '2026-12-05T06:00:00Z', done_at: null, sort: 0 },
          { id: 'a', track_id: 't', title: 'Account', due_at: '2026-11-26T06:00:00Z', done_at: null, sort: 1 },
        ]}
        now={NOW}
        onSaveOverride={() => {}}
        onToggleMilestone={() => {}}
        onSetStatus={onSetStatus}
      />,
    );
    const stepList = screen.getAllByRole('list').at(-1)!;
    const titles = within(stepList).getAllByRole('listitem').map((li) => li.textContent);
    expect(titles).toEqual(['Account, overdue 3 days', 'Letter, due 5 Dec']);
    expect(screen.queryByText(/next version/)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Mark sent' }));
    expect(onSetStatus).toHaveBeenCalledWith('x', 'submitted');
    await user.click(screen.getByRole('button', { name: 'Not for me' }));
    expect(onSetStatus).toHaveBeenCalledWith('x', 'skip');
  });
});
