import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { cleanDraft, ideaCategory, ideaLevel, improvement, parsePrices, priceLine, priceSummary, type Idea } from '../lib/ideaModel';
import { IdeasView } from './IdeasView';

const idea = (id: string, over: Partial<Idea> = {}): Idea => ({
  id, user_id: 'me', title: `Idea ${id}`, pitch: '', niche: null, edge: null, next_step: null,
  status: 'spark', from_starter: null, sort: 0, updated_at: '2026-12-07T00:00:00Z',
  origin: over.user_id === null ? 'starter' : 'owner', source_name: null, source_url: null, signal: null, score: null, fit: null,
  adaptation: null, donor_url: null, design_url: null, reviewed_at: null, owners_asked: 0, owners_yes: 0, yes_prices: [], opportunity_id: null, ...over,
});

const ideas = [
  idea('wash', { niche: 'car wash', next_step: 'Call two owners' }),
  idea('pitch', { status: 'building' }),
  idea('core', { user_id: null, title: 'One booking core' }),
  idea('garage', { user_id: null, title: 'Garage by plate' }),
  idea('taken', { from_starter: 'garage', title: 'My garage' }),
];
const openTab = (name: 'Startups' | 'Scout' | 'Yours') => fireEvent.click(screen.getByRole('tab', { name: new RegExp(name) }));
const setup = (tab: 'Startups' | 'Yours' = 'Yours') => {
  const handlers = { onCreate: vi.fn(), onSave: vi.fn(), onSetStatus: vi.fn(), onDelete: vi.fn(), onDemand: vi.fn(), onStart: vi.fn(), onTakeStarter: vi.fn() };
  render(<IdeasView ideas={ideas} {...handlers} />);
  openTab(tab);
  return { ...handlers, user: userEvent.setup() };
};

describe('IdeasView', () => {
  it('opens on the startups tab, with a count on every tab', () => {
    const handlers = { onCreate: vi.fn(), onSave: vi.fn(), onSetStatus: vi.fn(), onDelete: vi.fn(), onDemand: vi.fn(), onStart: vi.fn(), onTakeStarter: vi.fn() };
    render(<IdeasView ideas={ideas} {...handlers} />);
    expect(screen.getByRole('tab', { name: /Startups/ })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: '2 Startups' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: '3 Yours' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: /Startups/ })).toBeInTheDocument();
  });

  it('splits own ideas from read-only starters', () => {
    setup();
    const mine = screen.getByRole('region', { name: /Yours/ });
    expect(within(mine).getByRole('heading', { name: 'Idea wash' })).toBeInTheDocument();
    expect(within(mine).queryByText('One booking core')).not.toBeInTheDocument();
    openTab('Startups');
    const starters = screen.getByRole('region', { name: /Startups/ });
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

  it('shows how big a starter is and why nobody built it', () => {
    const handlers = { onCreate: vi.fn(), onSave: vi.fn(), onSetStatus: vi.fn(), onDelete: vi.fn(), onDemand: vi.fn(), onStart: vi.fn(), onTakeStarter: vi.fn() };
    const starter = idea('bag', { user_id: null, title: 'Lost bag tracker', niche: 'travel', signal: 'Medium: one person, 2 to 3 months', edge: 'Airlines answer by phone only.' });
    render(<IdeasView ideas={[starter]} {...handlers} />);
    const starters = screen.getByRole('region', { name: /Startups/ });
    expect(within(starters).getByText('travel · Medium: one person, 2 to 3 months')).toBeInTheDocument();
    expect(within(starters).getByText('Complaints')).toBeInTheDocument();
  });

  it('takes a starter once, by its id', async () => {
    const { user, onTakeStarter, onCreate } = setup('Startups');
    await user.click(screen.getByRole('button', { name: 'Take One booking core' }));
    expect(onTakeStarter).toHaveBeenCalledWith('core');
    expect(onCreate).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Garage by plate is in your ideas' })).toBeDisabled();
  });

  it('filters by status', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: /Building/ }));
    expect(screen.queryByRole('heading', { name: 'Idea wash' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Idea pitch' })).toBeInTheDocument();
  });

  it('is titled Atlas and no longer lists where clones come from', () => {
    setup();
    expect(screen.getByRole('heading', { level: 1, name: 'Atlas' })).toBeInTheDocument();
    expect(screen.queryByText('Where the clones come from')).not.toBeInTheDocument();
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
    const handlers = { onCreate: vi.fn(), onSave: vi.fn(), onSetStatus: vi.fn(), onDelete: vi.fn(), onDemand: vi.fn(), onStart: vi.fn(), onTakeStarter: vi.fn() };
    render(<IdeasView ideas={[idea('mine'), ...finds]} {...handlers} />);
    openTab('Scout');
    return { ...handlers, user: userEvent.setup() };
  };

  it('keeps finds out of his own list and hides dismissed ones', () => {
    renderFound();
    expect(screen.queryByText('Find gone')).not.toBeInTheDocument();
    openTab('Yours');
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

describe('demand check', () => {
  const renderOne = (over: Partial<Idea>) => {
    const handlers = { onCreate: vi.fn(), onSave: vi.fn(), onSetStatus: vi.fn(), onDelete: vi.fn(), onDemand: vi.fn(), onStart: vi.fn(), onTakeStarter: vi.fn() };
    render(<IdeasView ideas={[idea('wash', over)]} {...handlers} />);
    openTab('Yours');
    return { ...handlers, user: userEvent.setup() };
  };

  it('logs each owner conversation', async () => {
    const { user, onDemand } = renderOne({ owners_asked: 2, owners_yes: 1 });
    expect(screen.getByText(/said yes, 2 asked/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Owner said yes' }));
    await user.click(screen.getByRole('button', { name: 'Save yes' }));
    expect(onDemand).toHaveBeenLastCalledWith('wash', 3, 2, []);
    await user.click(screen.getByRole('button', { name: 'Said no' }));
    expect(onDemand).toHaveBeenLastCalledWith('wash', 3, 1, []);
  });

  it('records what an owner who said yes would pay', async () => {
    const { user, onDemand } = renderOne({ owners_asked: 2, owners_yes: 1, yes_prices: [120] });
    await user.click(screen.getByRole('button', { name: 'Owner said yes' }));
    await user.type(screen.getByLabelText(/Would pay per month/), '200');
    await user.click(screen.getByRole('button', { name: 'Save yes' }));
    expect(onDemand).toHaveBeenLastCalledWith('wash', 3, 2, [120, 200]);
  });

  it('refuses a price that is not a number', async () => {
    const { user, onDemand } = renderOne({ owners_asked: 2, owners_yes: 1 });
    await user.click(screen.getByRole('button', { name: 'Owner said yes' }));
    await user.type(screen.getByLabelText(/Would pay per month/), '-5');
    expect(screen.getByRole('button', { name: 'Save yes' })).toBeDisabled();
    expect(screen.getByRole('alert')).toHaveTextContent('A price is a number from 0 to 1000000.');
    expect(onDemand).not.toHaveBeenCalled();
  });

  it('shows the median and range next to the yes count', () => {
    renderOne({ owners_asked: 5, owners_yes: 3, yes_prices: [200, 100, 150] });
    expect(screen.getByText(/said yes, 5 asked/)).toHaveTextContent('3 of 3 said yes, 5 asked, pays 100-200 somoni a month, median 150');
  });

  it('keeps the gate at three yes whatever the prices', () => {
    renderOne({ owners_asked: 4, owners_yes: 2, yes_prices: [900, 1000] });
    expect(screen.getByRole('button', { name: 'Start building' })).toBeDisabled();
    expect(screen.getByText('Talk to at least 3 owners first: 2 of 3 said yes')).toBeInTheDocument();
  });

  it('edits the prices with the rest of the idea', async () => {
    const { user, onSave } = renderOne({ owners_asked: 4, owners_yes: 2, yes_prices: [120] });
    await user.click(screen.getByRole('button', { name: 'Edit Idea wash' }));
    const field = screen.getByLabelText(/one per yes/);
    expect(field).toHaveValue('120');
    await user.clear(field);
    await user.type(field, '120, 150, 180');
    expect(screen.getByRole('alert')).toHaveTextContent('More prices than owners who said yes.');
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    await user.clear(field);
    await user.type(field, '120, 150');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSave).toHaveBeenCalledWith('wash', expect.objectContaining({ yes_prices: [120, 150] }));
  });

  it('keeps Building and Start building shut below three yes, and says why', async () => {
    const { user, onSetStatus } = renderOne({ owners_asked: 4, owners_yes: 1 });
    expect(screen.getByRole('button', { name: 'Start building' })).toBeDisabled();
    expect(screen.getByText('Talk to at least 3 owners first: 1 of 3 said yes')).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'Building' }));
    expect(onSetStatus).not.toHaveBeenCalled();
    expect(screen.getByRole('status')).toHaveTextContent('Talk to at least 3 owners first: 1 of 3 said yes');
  });

  it('starts building with a launch date once three said yes', async () => {
    const { user, onStart } = renderOne({ owners_asked: 5, owners_yes: 3 });
    await user.click(screen.getByRole('button', { name: 'Start building' }));
    const date = screen.getByLabelText('Launch by');
    await user.clear(date);
    await user.type(date, '2027-01-10');
    await user.click(screen.getByRole('button', { name: 'Start' }));
    expect(onStart).toHaveBeenCalledWith('wash', '2027-01-10T18:00:00+05:00');
  });

  it('links a started idea to its track on the board', () => {
    renderOne({ owners_asked: 5, owners_yes: 3, status: 'building', opportunity_id: 'opp-1' });
    expect(screen.getByRole('link', { name: /On the board/ })).toHaveAttribute('href', '#/o/opp-1');
    expect(screen.queryByRole('button', { name: 'Start building' })).not.toBeInTheDocument();
  });
});

describe('no emoji in the atlas', () => {
  const PICTO = /\p{Extended_Pictographic}/u;
  const migrations = import.meta.glob('../../supabase/migrations/*idea*.sql', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

  it('finds the atlas migrations to check', () => {
    expect(Object.keys(migrations).length).toBeGreaterThanOrEqual(3);
  });

  it.each(Object.entries(migrations))('seed data in %s holds no emoji', (_file, sql) => {
    expect(sql.match(new RegExp(PICTO.source, 'gu')) ?? []).toEqual([]);
  });

  it('renders no emoji in labels, buttons, statuses or empty states', () => {
    const handlers = { onCreate: vi.fn(), onSave: vi.fn(), onSetStatus: vi.fn(), onDelete: vi.fn(), onDemand: vi.fn(), onStart: vi.fn(), onTakeStarter: vi.fn() };
    const all = [idea('a'), idea('b', { status: 'new', origin: 'auto', source_url: 'https://x.dev', score: 60 }), idea('c', { user_id: null })];
    const { container, unmount } = render(<IdeasView ideas={all} {...handlers} />);
    for (const tab of ['Startups', 'Scout', 'Yours'] as const) {
      openTab(tab);
      expect(container.textContent).not.toMatch(PICTO);
    }
    unmount();
    const empty = render(<IdeasView ideas={[]} {...handlers} />);
    expect(empty.container.textContent).not.toMatch(PICTO);
  });
});

describe('startup shelves', () => {
  const s = (id: string, niche: string, signal: string, over: Partial<Idea> = {}) =>
    idea(id, { user_id: null, title: `Startup ${id}`, niche, signal, ...over });
  const shelf = [
    s('salon', 'Beauty and service booking', 'Medium: one person, 2 to 3 months', { next_step: 'Improvement: flat price, no commission' }),
    s('epr', 'EU packaging compliance (PPWR / EPR)', 'Medium: one person, 2 to 3 months'),
    s('sleep', 'Sleep and wellness', 'Simple: one person, 2 to 4 weeks'),
    s('box', 'Combat sports fitness', 'Hard: a team, 6 months'),
  ];
  const renderShelf = () => {
    const handlers = { onCreate: vi.fn(), onSave: vi.fn(), onSetStatus: vi.fn(), onDelete: vi.fn(), onDemand: vi.fn(), onStart: vi.fn(), onTakeStarter: vi.fn() };
    render(<IdeasView ideas={shelf} {...handlers} />);
    return userEvent.setup();
  };
  const shelfNames = () => screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent);

  it('groups startups under their category', () => {
    renderShelf();
    expect(shelfNames()).toEqual(['Booking & local 1', 'Compliance 1', 'Health & fitness 2']);
  });

  it('narrows to one category, and back to all on a second click', async () => {
    const user = renderShelf();
    await user.click(screen.getByRole('button', { name: 'Health & fitness 2' }));
    expect(shelfNames()).toEqual(['Health & fitness 2']);
    expect(screen.queryByRole('heading', { name: 'Startup salon' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Health & fitness 2' }));
    expect(shelfNames()).toHaveLength(3);
  });

  it('narrows by difficulty and recounts the categories', async () => {
    const user = renderShelf();
    await user.click(screen.getByRole('button', { name: 'Simple' }));
    expect(shelfNames()).toEqual(['Health & fitness 1']);
    expect(screen.getByRole('button', { name: 'All 1' })).toBeInTheDocument();
  });

  it('labels the proposed improvement as the fix', () => {
    renderShelf();
    expect(screen.getByText('Do better')).toBeInTheDocument();
    expect(screen.getByText('flat price, no commission')).toBeInTheDocument();
    expect(screen.queryByText(/Improvement:/)).not.toBeInTheDocument();
  });

  it('reads category, level and improvement from the stored text', () => {
    expect(ideaCategory({ niche: 'dentist', title: 'Recall bot' })).toBe('Health & fitness');
    expect(ideaCategory({ niche: 'wedding hall', title: 'Date book' })).toBe('Events');
    expect(ideaCategory({ niche: 'HR compliance for EU SMEs', title: 'Pay bands' })).toBe('Compliance');
    expect(ideaCategory({ niche: null, title: 'Something new' })).toBe('Other');
    expect(ideaLevel('Medium: one person')).toBe('Medium');
    expect(ideaLevel('Remix: x, 85 stars')).toBeNull();
    expect(improvement('Improvement: no credits')).toBe('no credits');
    expect(improvement('Call two owners')).toBeNull();
  });
});

describe('cleanDraft', () => {
  it('trims text and turns blank optional fields into null', () => {
    expect(cleanDraft({ title: '  A ', pitch: ' p ', niche: '  ', edge: null, next_step: 'go ', owners_asked: 2, owners_yes: 1, yes_prices: [] }))
      .toEqual({ title: 'A', pitch: 'p', niche: null, edge: null, next_step: 'go', owners_asked: 2, owners_yes: 1, yes_prices: [] });
  });

  it('keeps one valid price per yes at most', () => {
    expect(cleanDraft({ title: 'A', pitch: '', niche: null, edge: null, next_step: null, owners_asked: 5, owners_yes: 2, yes_prices: [-1, 100, Number.NaN, 200, 300] }).yes_prices)
      .toEqual([100, 200]);
  });

  it('strips emoji and keeps yes within asked', () => {
    expect(cleanDraft({ title: 'Car wash \u{1F697}', pitch: '\u2728 fast', niche: '\u{1F525}', edge: null, next_step: null, owners_asked: 2, owners_yes: 5, yes_prices: [] }))
      .toEqual({ title: 'Car wash', pitch: 'fast', niche: null, edge: null, next_step: null, owners_asked: 2, owners_yes: 2, yes_prices: [] });
  });
});

describe('prices', () => {
  it('takes the middle price, or the mean of the two middle ones', () => {
    expect(priceSummary([300, 100, 200])).toEqual({ min: 100, max: 300, median: 200, count: 3 });
    expect(priceSummary([100, 300])).toEqual({ min: 100, max: 300, median: 200, count: 2 });
    expect(priceSummary([])).toBeNull();
  });

  it('says one price without a range', () => {
    expect(priceLine([80])).toBe('pays 80 somoni a month, median 80');
    expect(priceLine([])).toBeNull();
  });

  it('reads prices typed with commas or spaces and drops the rest', () => {
    expect(parsePrices('120, 150 200;abc -4 99.5')).toEqual([120, 150, 200, 99.5]);
    expect(parsePrices('')).toEqual([]);
  });
});
