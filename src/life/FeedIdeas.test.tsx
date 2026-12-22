import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Feed } from './Feed';
import { Ideas } from './Ideas';
import type { LifeEvent, Note } from './model';

const events: LifeEvent[] = [
  { id: 2, kind: 'won', at: '2026-12-20T10:00:00Z', title: 'Agent Harness', amount: 500, currency: 'USD' },
  { id: 1, kind: 'took', at: '2026-12-16T10:00:00Z', title: 'CERN Summer Student', amount: null, currency: null },
];

describe('Feed', () => {
  it('shows the week as rows with stamps, results in red and decisions faded', () => {
    render(<Feed events={events} voiceNotes={4} />);
    expect(screen.getByText((_, el) => el?.tagName === 'SPAN' && el.textContent === 'голосовых 4')).toBeInTheDocument();
    expect(screen.getByText('ПОБЕДА')).toHaveAttribute('data-red');
    expect(screen.getByText('ВЗЯЛ')).not.toHaveAttribute('data-red');
  });

  it('copies the week as a post', async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    render(<Feed events={events} voiceNotes={4} />);
    await user.click(screen.getByRole('button', { name: 'Скопировать для поста' }));
    expect(writeText.mock.calls[0][0]).toMatch(/^16\.12 Взял в работу: CERN Summer Student\n20\.12 Победа: Agent Harness, 500/);
    expect(screen.getByRole('status')).toHaveTextContent('Скопировано');
  });

  it('has a line for an empty week', () => {
    render(<Feed events={[]} voiceNotes={0} />);
    expect(screen.getByText(/ни одной отметки/)).toBeInTheDocument();
  });
});

const note = (id: string, project: string, extra: Partial<Note> = {}): Note => ({
  id, kind: 'text', body: `заметка ${id}`, project, transcribed: true, duration_s: null, idea_id: null, routed_by: null, routed_word: null, created_at: '2026-12-21T05:00:00Z', ...extra,
});

describe('Ideas', () => {
  it('filters notes by project', async () => {
    const user = userEvent.setup();
    render(<Ideas notes={[note('1', 'Swarm'), note('2', 'Swarm'), note('3', 'общее', { kind: 'voice', duration_s: 42 })]} />);
    expect(screen.getByText(/голос 42 с/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /общее/ }));
    expect(screen.queryByText('заметка 1')).not.toBeInTheDocument();
    expect(screen.getByText('заметка 3')).toBeInTheDocument();
  });

  it('tells how notes get here when there are none', () => {
    render(<Ideas notes={[]} />);
    expect(screen.getByText(/боту T-minus/)).toBeInTheDocument();
  });
});
