import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { byYear, headline, type RecordEntry } from './recordData';
import { RecordView } from './RecordView';

const entry = (title: string, year: number, extra: Partial<RecordEntry> = {}): RecordEntry => ({
  title, url: `https://${title.toLowerCase()}.devpost.com`, kind: 'hackathon', year, outcome: 'submitted', award: null, prize_usd: null, projects: [],
  ...extra,
});

const entries = [
  entry('Codegeist', 2026, { outcome: 'won', award: '2nd place', prize_usd: 1500, projects: [{ name: 'Ripple', url: 'https://devpost.com/software/ripple' }] }),
  entry('Reddit', 2026, { projects: [{ name: 'Crumple', url: 'https://devpost.com/software/crumple' }, { name: 'Feudlands', url: 'https://devpost.com/software/feudlands' }] }),
  entry('Older', 2025, { projects: [{ name: 'Notes', url: null, summary: 'A plain project with no public page' }] }),
];

describe('headline', () => {
  it('counts entries, wins and prize money', () => {
    expect(headline(entries)).toEqual({ entered: 3, won: 1, prize: '$1,500' });
  });
});

describe('byYear', () => {
  it('groups entries by year, newest year first, keeping order inside a year', () => {
    expect(byYear(entries).map(([y, list]) => [y, list.map((e) => e.title)])).toEqual([[2026, ['Codegeist', 'Reddit']], [2025, ['Older']]]);
  });
});

describe('RecordView', () => {
  it('states the record in one sentence', () => {
    render(<RecordView entries={entries} />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Entered 3 hackathons. Won 1, $1,500 in prizes.');
  });

  it('links every hackathon and every project', () => {
    render(<RecordView entries={entries} />);
    expect(screen.getByRole('link', { name: 'Codegeist' }).getAttribute('href')).toBe('https://codegeist.devpost.com');
    expect(screen.getByRole('link', { name: 'Feudlands' }).getAttribute('href')).toBe('https://devpost.com/software/feudlands');
  });

  it('marks a win with its award and prize, and a submission plainly', () => {
    render(<RecordView entries={entries} />);
    expect(screen.getByText('Won 2nd place, $1,500')).toBeTruthy();
    expect(screen.getAllByText('Submitted')).toHaveLength(2);
  });

  it('shows what each project does, and a project without a page as plain text', () => {
    render(<RecordView entries={entries} />);
    expect(screen.getByText('A plain project with no public page')).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Notes' })).toBeNull();
    expect(screen.getByText('Notes')).toBeTruthy();
  });

  it('names the owner and links their profiles when set', () => {
    render(<RecordView entries={entries} owner={{ name: 'Test Person', links: [{ label: 'GitHub', url: 'https://github.com/test' }] }} />);
    expect(screen.getByText('Test Person')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'GitHub' }).getAttribute('href')).toBe('https://github.com/test');
  });

  it('says plainly when there is nothing yet', () => {
    render(<RecordView entries={[]} />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('No hackathon entries yet.');
  });

  it('leaves out prize talk before the first win', () => {
    render(<RecordView entries={[entry('Reddit', 2026)]} />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Entered 1 hackathon.');
  });
});
