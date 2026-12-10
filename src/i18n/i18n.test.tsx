import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { MissionBoard } from '../board/MissionBoard';
import { makeOpp } from '../test/fixtures';
import { IdeasView } from '../ideas/IdeasView';
import { Timeline } from '../timeline/Timeline';
import { en } from './en';
import { setLang } from './index';
import { LangSwitch } from './LangSwitch';
import { ru } from './ru';

const now = new Date('2026-11-29T12:00:00Z');
const mine = makeOpp('a', { track_id: 't-a', track_status: 'want', kind: 'internship' });
const lateStep = { id: 's', track_id: 't-a', title: 'Join', due_at: '2026-11-26T06:00:00Z', done_at: null, sort: 0 };

afterEach(() => act(() => setLang('en')));

describe('Russian interface', () => {
  it('has every English key', () => {
    expect(Object.keys(ru).sort()).toEqual(Object.keys(en).sort());
  });

  it('renders the board in Russian with declined days', () => {
    act(() => setLang('ru'));
    render(<MissionBoard items={[mine]} milestones={[lateStep]} now={now} onToggleMilestone={() => {}} />);
    expect(screen.getByRole('region', { name: 'Горит' })).toBeInTheDocument();
    expect(screen.getByText(/Дальше: Join/)).toHaveTextContent('Дальше: Join, просрочено на 3 дня');
    expect(screen.getByText(/Стажировка, Выбрано/)).toBeInTheDocument();
    expect(screen.getByRole('timer')).toHaveTextContent('д');
  });

  it('names timeline groups and months in Russian', () => {
    act(() => setLang('ru'));
    render(<Timeline items={[makeOpp('b', { track_id: 't-b', track_status: 'want', apply_deadline: '2027-01-20T06:00:00Z' })]} now={now} />);
    expect(screen.getByRole('region', { name: 'Январь 2027' })).toBeInTheDocument();
    expect(screen.getByText('Дедлайн: Launch b')).toBeInTheDocument();
  });

  it('switches with EN and RU and remembers the choice', () => {
    render(<LangSwitch />);
    fireEvent.click(screen.getByRole('button', { name: 'RU' }));
    expect(screen.getByRole('button', { name: 'RU' })).toHaveAttribute('aria-pressed', 'true');
    expect(window.localStorage.getItem('tminus.lang')).toBe('ru');
    expect(document.documentElement.lang).toBe('ru');
  });
});

describe('Russian atlas cards', () => {
  const handlers = { onCreate: () => {}, onSave: () => {}, onSetStatus: () => {}, onDelete: () => {}, onDemand: () => {}, onStart: () => {}, onTakeStarter: () => {} };
  const starter = {
    id: 'bag', user_id: null, title: 'Lost bag tracker', pitch: 'Find a bag', niche: 'booking', edge: 'Airlines answer by phone only.',
    next_step: 'Improvement: a live status page', status: 'spark', from_starter: null, sort: 0, updated_at: '2026-12-01T00:00:00Z',
    origin: 'starter', source_name: null, source_url: null, signal: 'Medium: one person, 2 to 3 months', score: null, fit: null,
    adaptation: null, donor_url: null, design_url: null, reviewed_at: null, owners_asked: 0, owners_yes: 0, yes_prices: [],
    opportunity_id: null, ru: { title: 'Поиск потерянного багажа', niche: 'запись', next_step: 'Страница со статусом в реальном времени' },
  } as const;

  it('shows the Russian text and keeps the shelf from the English niche', () => {
    act(() => setLang('ru'));
    render(<IdeasView ideas={[{ ...starter, yes_prices: [] }]} {...handlers} />);
    expect(screen.getByRole('heading', { name: 'Поиск потерянного багажа' })).toBeInTheDocument();
    expect(screen.getByText('запись · Средний: один человек, 2–3 месяца')).toBeInTheDocument();
    expect(screen.getByText('Страница со статусом в реальном времени')).toBeInTheDocument();
    expect(screen.getByText('Find a bag')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Запись и местный бизнес/ })).toBeInTheDocument();
  });
});
