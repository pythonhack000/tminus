import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { cleanDraft, type Idea, type IdeaSource } from '../lib/ideaModel';
import { IdeasView } from './IdeasView';

const idea = (id: string, over: Partial<Idea> = {}): Idea => ({
  id, user_id: 'me', title: `Idea ${id}`, pitch: '', niche: null, edge: null, next_step: null,
  status: 'spark', from_starter: null, sort: 0, updated_at: '2026-12-07T00:00:00Z',
  origin: over.user_id === null ? 'starter' : 'owner', source_name: null, source_url: null, signal: null, score: null, fit: null,
  adaptation: null, donor_url: null, design_url: null, reviewed_at: null, ...over,
});

const ideas = [
  idea('wash', { niche: 'car wash', next_step: 'Call two owners' }),
  idea('pitch', { status: 'building' }),
  idea('core', { user_id: null, title: 'One booking core' }),
  idea('garage', { user_id: null, title: 'Garage by plate' }),
  idea('taken', { from_starter: 'garage', title: 'My garage' }),
];
const sources: IdeaSource[] = [
  { id: 's1', kind: 'engine', name: 'Cal.com', url: 'https://github.com/calcom/cal.com', note: 'Open-source scheduling', sort: 1 },
];

const setup = () => {
  const handlers = { onCreate: vi.fn(), onSave: vi.fn(), onSetStatus: vi.fn(), onDelete: vi.fn() };
  render(<IdeasView ideas={ideas} sources={sources} {...handlers} />);
  return { ...handlers, user: userEvent.setup() };
};

describe('IdeasView', () => {
  it('splits own ideas from read-only starters', () => {
    setup();
    const mine = screen.getByRole('region', { name: /Yours/ });
    expect(within(mine).getByRole('heading', { name: 'Idea wash' })).toBeInTheDocument();
    expect(within(mine).queryByText('One booking core')).not.toBeInTheDocument();
    const starters = screen.getByRole('region', { name: 'Starters' });
    expect(within(starters).queryByRole('radiogroup')).not.toBeInTheDocument();
    expect(within(starters).queryByRole('button', { name: /Edit/ })).not.toBeInTheDocument();
  });

  it('adds an idea from the form', async () => {
    const { user, onCreate } = setup();
    await user.type(screen.getByPlaceholderText('Name the idea'), 'Barber queue');
    await user.click(screen.getByRole('button', { name: 'Add idea' }));
    expect(onCreate).toHaveBeenCalledWith(expect.objectContaining({ title: 'Barber queue' }));
    expect(screen.getByPlaceholderText('Name the idea')).toHaveValue('');
  });

  it('will not add an idea without a name', () => {
    setup();
    expect(screen.getByRole('button', { name: 'Add idea' })).toBeDisabled();
  });

  it('changes status with one click', async () => {
    const { user, onSetStatus } = setup();
    const group = screen.getByRole('radiogroup', { name: 'Status of Idea wash' });
    expect(within(group).getByRole('radio', { name: 'Spark' })).toBeChecked();
    await user.click(within(group).getByRole('radio', { name: 'Research' }));
    expect(onSetStatus).toHaveBeenCalledWith('wash', 'research');
  });

  it('edits and deletes only after a second click', async () => {
    const { user, onSave, onDelete } = setup();
    await user.click(screen.getByRole('button', { name: 'Edit Idea wash' }));
    const name = screen.getByDisplayValue('Idea wash');
    await user.clear(name);
    await user.type(name, 'Wash by box');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSave).toHaveBeenCalledWith('wash', expect.objectContaining({ title: 'Wash by box' }));

    await user.click(screen.getByRole('button', { name: 'Edit Idea wash' }));
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    expect(onDelete).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Delete for good' }));
    expect(onDelete).toHaveBeenCalledWith('wash');
  });

  it('takes a starter once', async () => {
    const { user, onCreate } = setup();
    await user.click(screen.getByRole('button', { name: 'Take One booking core' }));
    expect(onCreate).toHaveBeenCalledWith(expect.objectContaining({ title: 'One booking core' }), 'core');
    expect(screen.getByRole('button', { name: 'Garage by plate is in your ideas' })).toBeDisabled();
  });

  it('filters by status', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: /Building/ }));
    expect(screen.queryByRole('heading', { name: 'Idea wash' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Idea pitch' })).toBeInTheDocument();
  });

  it('shows the source atlas with safe external links', () => {
    setup();
    const link = screen.getByRole('link', { name: /Cal\.com/ });
    expect(link).toHaveAttribute('href', 'https://github.com/calcom/cal.com');
    expect(link).toHaveAttribute('rel', expect.stringContaining('noopener'));
  });
});

describe('found by the scout', () => {
  const found = (id: string, over: Partial<Idea> = {}) =>
    idea(id, { origin: 'auto', status: 'new', title: `Find ${id}`, score: 60, signal: 'GitHub, 100 stars', source_url: `https://github.com/x/${id}`, ...over });
  const finds = [
    found('plain', { score: 90 }),
    found('adapted', { score: 55, reviewed_at: '2026-12-07T00:00:00Z', adaptation: 'Telegram Mini App for Dushanbe salons', donor_url: 'https://github.com/calcom/cal.com' }),
    found('bad', { score: 50, design_url: 'javascript:alert(1)' }),
    found('gone', { status: 'dismissed' }),
    ...['a', 'b', 'c'].map((n) => found(n, { score: 40 })),
  ];
  const renderFound = () => {
    const handlers = { onCreate: vi.fn(), onSave: vi.fn(), onSetStatus: vi.fn(), onDelete: vi.fn() };
    render(<IdeasView ideas={[idea('mine'), ...finds]} sources={[]} {...handlers} />);
    return { ...handlers, user: userEvent.setup() };
  };

  it('keeps finds out of his own list and hides dismissed ones', () => {
    renderFound();
    const mine = screen.getByRole('region', { name: /Yours/ });
    expect(within(mine).queryByText('Find plain')).not.toBeInTheDocument();
    expect(screen.queryByText('Find gone')).not.toBeInTheDocument();
  });

  it('puts adapted finds first and shows the adaptation', () => {
    renderFound();
    const region = screen.getByRole('region', { name: /Found by the scout/ });
    const titles = within(region).getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
    expect(titles[0]).toBe('Find adapted');
    expect(within(region).getByText('Telegram Mini App for Dushanbe salons')).toBeInTheDocument();
  });

  it('takes a find into his ideas or dismisses it', async () => {
    const { user, onSetStatus } = renderFound();
    await user.click(screen.getByRole('button', { name: 'Take Find plain' }));
    expect(onSetStatus).toHaveBeenCalledWith('plain', 'spark');
    await user.click(screen.getByRole('button', { name: 'Dismiss Find bad' }));
    expect(onSetStatus).toHaveBeenCalledWith('bad', 'dismissed');
  });

  it('never renders a non-http link', () => {
    renderFound();
    const links = screen.getAllByRole('link').map((a) => a.getAttribute('href'));
    expect(links.every((h) => h?.startsWith('https://'))).toBe(true);
  });

  it('shows five finds, then all on request', async () => {
    const { user } = renderFound();
    const region = screen.getByRole('region', { name: /Found by the scout/ });
    expect(within(region).getAllByRole('heading', { level: 3 })).toHaveLength(5);
    await user.click(screen.getByRole('button', { name: 'Show all 6' }));
    expect(within(region).getAllByRole('heading', { level: 3 })).toHaveLength(6);
  });
});

describe('cleanDraft', () => {
  it('trims text and turns blank optional fields into null', () => {
    expect(cleanDraft({ title: '  A ', pitch: ' p ', niche: '  ', edge: null, next_step: 'go ' }))
      .toEqual({ title: 'A', pitch: 'p', niche: null, edge: null, next_step: 'go' });
  });
});
