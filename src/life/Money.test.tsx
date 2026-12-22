import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Income } from './model';
import { Money, parseAmount } from './Money';

const NOW = new Date('2026-12-21T12:00:00Z');
const incomes: Income[] = [
  { id: 'p1', kind: 'prize', title: 'Agent Harness', amount: 500, currency: 'USD', received_on: '2026-12-20', track_id: 't1', arrived: true, paid: 0, due_on: null },
  { id: 'm1', kind: 'swarm', title: 'Сайт для кофейни', amount: 1500, currency: 'TJS', received_on: '2026-12-18', track_id: null, arrived: true, paid: 0, due_on: null },
];

function setup(list = incomes) {
  const onAdd = vi.fn().mockResolvedValue(null);
  const onDelete = vi.fn();
  render(<Money incomes={list} now={NOW} onAdd={onAdd} onDelete={onDelete} />);
  return { onAdd, onDelete, user: userEvent.setup() };
}

describe('parseAmount', () => {
  it('reads the ways a phone keyboard writes money', () => {
    expect(parseAmount('1 250,50')).toBe(1250.5);
    expect(parseAmount('1250.5')).toBe(1250.5);
    expect(parseAmount('0')).toBeNull();
    expect(parseAmount('-5')).toBeNull();
    expect(parseAmount('12,345')).toBeNull();
    expect(parseAmount('сто')).toBeNull();
  });
});

describe('Money', () => {
  it('shows a total per currency and every income', () => {
    setup();
    const totals = screen.getByRole('list', { name: 'Всего по валютам' });
    expect(totals.textContent?.replace(/\s/g, ' ')).toBe('1 500 смн500 $');
    expect(screen.getByText('Сайт для кофейни')).toBeInTheDocument();
  });

  it('records an income typed with a comma', async () => {
    const { user, onAdd } = setup();
    await user.click(screen.getByRole('button', { name: 'Записать доход' }));
    await user.type(screen.getByLabelText('Сумма'), '2 000,50');
    await user.type(screen.getByLabelText('За что'), ' Бот для барбершопа ');
    await user.click(screen.getByRole('button', { name: 'Записать' }));
    expect(onAdd).toHaveBeenCalledWith({
      amount: 2000.5, title: 'Бот для барбершопа', currency: 'TJS', kind: 'swarm', received_on: '2026-12-21',
    });
    expect(screen.queryByLabelText('Сумма')).not.toBeInTheDocument();
  });

  it('explains a wrong amount instead of saving it', async () => {
    const { user, onAdd } = setup();
    await user.click(screen.getByRole('button', { name: 'Записать доход' }));
    await user.type(screen.getByLabelText('Сумма'), 'много');
    await user.click(screen.getByRole('button', { name: 'Записать' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Сумма');
    expect(onAdd).not.toHaveBeenCalled();
  });

  it('keeps the form and says so when saving fails', async () => {
    const { user, onAdd } = setup();
    onAdd.mockRejectedValueOnce(new Error('offline'));
    await user.click(screen.getByRole('button', { name: 'Записать доход' }));
    await user.type(screen.getByLabelText('Сумма'), '10');
    await user.type(screen.getByLabelText('За что'), 'чай');
    await user.click(screen.getByRole('button', { name: 'Записать' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Не сохранилось');
    expect(screen.getByLabelText('Сумма')).toHaveValue('10');
  });

  it('removes a hand-made entry after asking, and never a prize that belongs to a track', async () => {
    const { user, onDelete } = setup();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    expect(screen.queryByRole('button', { name: 'Убрать Agent Harness' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Убрать Сайт для кофейни' }));
    expect(onDelete).toHaveBeenCalledWith('m1');
  });

  it('tells where prizes come from when there is nothing yet', () => {
    setup([]);
    expect(screen.getByText(/Призы хакатонов лягут сюда сами/)).toBeInTheDocument();
  });
});
