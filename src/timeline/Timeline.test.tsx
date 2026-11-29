import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { OpportunityView } from '../opportunity/OpportunityView';
import { makeOpp, NOW } from '../test/fixtures';
import { Timeline } from './Timeline';

describe('Timeline', () => {
  const items = [
    makeOpp('dec', { apply_deadline: '2026-12-05T00:00:00Z' }),
    makeOpp('jan', { apply_deadline: '2027-01-13T00:00:00Z' }),
    makeOpp('roll', { apply_deadline: null }),
    makeOpp('past', { apply_deadline: '2026-10-01T00:00:00Z' }),
  ];

  it('places items under their deadline month, starting this month', () => {
    render(<Timeline items={items} now={NOW} />);
    const months = screen.getAllByRole('region').map((r) => r.getAttribute('aria-label'));
    expect(months).toEqual(['Nov 2026', 'Dec 2026', 'Jan 2027', 'No date']);
    expect(within(screen.getByRole('region', { name: 'Dec 2026' })).getByText('Launch dec')).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Jan 2027' })).getByText('Launch jan')).toBeInTheDocument();
    expect(screen.queryByText('Launch past')).not.toBeInTheDocument();
  });

  it('lists rolling items in the no date strip', () => {
    render(<Timeline items={items} now={NOW} />);
    expect(within(screen.getByRole('region', { name: 'No date' })).getByText('Launch roll')).toBeInTheDocument();
  });

  it('links each item to its page', () => {
    render(<Timeline items={items} now={NOW} />);
    expect(screen.getByRole('link', { name: /Launch dec/ })).toHaveAttribute('href', '#/o/dec');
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
});
