import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { MissionBoard } from '../board/MissionBoard';
import { makeOpp } from '../test/fixtures';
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
