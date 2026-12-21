import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { makeOpp, NOW } from '../test/fixtures';
import { Stack } from './Stack';

const items = [
  makeOpp('a', { apply_deadline: '2026-12-10T00:00:00Z', track_id: null }),
  makeOpp('b', { apply_deadline: '2026-12-20T00:00:00Z', track_id: 'kept' }),
  makeOpp('taken', { track_status: 'want' }),
];

function setup(list = items) {
  const onDecide = vi.fn();
  const onUndo = vi.fn();
  render(<Stack items={list} now={NOW} score={{ submitted: 8, replied: 1, won: 0 }} onDecide={onDecide} onUndo={onUndo} />);
  return { onDecide, onUndo, user: userEvent.setup() };
}

/** Text split across spans, read as one line the way it shows. */
const line = (text: string) => (_: string, el: Element | null) => el?.tagName === 'SPAN' && el.textContent === text;
const topTitle = () => screen.getAllByRole('heading', { level: 2 }).at(-1)?.textContent;

describe('Stack', () => {
  it('shows the score as one line and the best untriaged card on top', () => {
    setup();
    expect(screen.getByText(/подал/).textContent).toBe('подал 8 · ответили 1 · побед 0');
    expect(topTitle()).toBe('Launch a');
    expect(screen.getByText(line('2 в стопке'))).toBeInTheDocument();
  });

  it('stamps the page, moves to the next card and offers to take it back', async () => {
    const { user, onDecide } = setup();
    await user.click(screen.getByRole('button', { name: 'Беру' }));
    expect(onDecide).toHaveBeenCalledWith(expect.objectContaining({ id: 'a' }), 'want');
    expect(screen.getByText('БЕРУ')).toBeInTheDocument();
    expect(await screen.findByText(line('1 в стопке'))).toBeInTheDocument();
    expect(topTitle()).toBe('Launch b');
    expect(screen.getByRole('status')).toHaveTextContent('Беру: Launch a');
  });

  it('puts an undone card back on top with the track it had before', async () => {
    const { user, onUndo } = setup();
    await user.click(screen.getByRole('button', { name: 'Мимо' }));
    await user.click(screen.getByRole('button', { name: 'Вернуть' }));
    expect(onUndo).toHaveBeenCalledWith(expect.objectContaining({ id: 'a', track_id: null }), 'skip');
    expect(topTitle()).toBe('Launch a');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('decides with the arrow keys on a desktop', async () => {
    const { user, onDecide } = setup();
    await user.keyboard('{ArrowLeft}');
    expect(onDecide).toHaveBeenCalledWith(expect.objectContaining({ id: 'a' }), 'skip');
  });

  it('takes a card on a long drag to the right and ignores a short one', () => {
    const { onDecide } = setup();
    const page = screen.getByRole('heading', { name: 'Launch a' }).closest('article')!;
    fireEvent.pointerDown(page, { clientX: 100, pointerId: 1 });
    fireEvent.pointerMove(page, { clientX: 140, pointerId: 1 });
    fireEvent.pointerUp(page, { clientX: 140, pointerId: 1 });
    expect(onDecide).not.toHaveBeenCalled();
    fireEvent.pointerDown(page, { clientX: 100, pointerId: 1 });
    fireEvent.pointerMove(page, { clientX: 220, pointerId: 1 });
    fireEvent.pointerUp(page, { clientX: 220, pointerId: 1 });
    expect(onDecide).toHaveBeenCalledWith(expect.objectContaining({ id: 'a' }), 'want');
  });

  it('says so when everything is decided', () => {
    setup([makeOpp('taken', { track_status: 'want' })]);
    expect(screen.getByText(/Всё разобрано/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Беру' })).not.toBeInTheDocument();
  });

  it('does not open a link that is not a web link', () => {
    setup([makeOpp('bad', { url: 'javascript:alert(1)' })]);
    expect(screen.getByRole('heading', { name: 'Launch bad' }).querySelector('a')).not.toHaveAttribute('href');
  });
});
