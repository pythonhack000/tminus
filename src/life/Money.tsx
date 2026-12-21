import { useState, type FormEvent } from 'react';
import {
  CURRENCIES, CURRENCY_SIGN, formatDay, formatMoney, INCOME_KINDS, INCOME_LABEL, todayInDushanbe, totalsByCurrency,
  type Currency, type Income, type IncomeKind,
} from './model';
import type { NewIncome } from './queries';
import { confirmAction } from './telegram';

const TITLE_MAX = 120;
const AMOUNT_MAX = 1e12;

type Props = {
  incomes: Income[];
  now: Date;
  onAdd: (income: NewIncome) => Promise<unknown>;
  onDelete: (id: string) => void;
};

/** "1 250,50" and "1250.5" both mean the same amount; anything else is not a number he meant. */
export function parseAmount(raw: string): number | null {
  const cleaned = raw.replace(/[\s\u00a0]/g, '').replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const n = Number(cleaned);
  return n > 0 && n < AMOUNT_MAX ? n : null;
}

export function Money({ incomes, now, onAdd, onDelete }: Props) {
  const [isAdding, setIsAdding] = useState(false);
  const totals = totalsByCurrency(incomes);

  const remove = async (income: Income) => {
    if (await confirmAction(`Убрать «${income.title}», ${formatMoney(income.amount, income.currency)}?`)) onDelete(income.id);
  };

  return (
    <section className="tab" aria-labelledby="money-title">
      <header className="tab__head">
        <h1 id="money-title">Деньги</h1>
        {!isAdding && <button type="button" className="link" onClick={() => setIsAdding(true)}>Записать доход</button>}
      </header>

      {totals.length > 0 && (
        <ul className="totals" aria-label="Всего по валютам">
          {totals.map((t) => <li key={t.currency} className="mono">{formatMoney(t.total, t.currency)}</li>)}
        </ul>
      )}

      {isAdding && <IncomeForm now={now} onAdd={onAdd} onClose={() => setIsAdding(false)} />}

      {incomes.length === 0 ? (
        !isAdding && <p className="empty">Пока пусто. Призы хакатонов лягут сюда сами, остальное записывай руками.</p>
      ) : (
        <table className="sheet ledger">
          <thead>
            <tr><th scope="col">Дата</th><th scope="col">За что</th><th scope="col" className="num">Сумма</th><th><span className="sr-only">Убрать</span></th></tr>
          </thead>
          <tbody>
            {incomes.map((i) => (
              <tr key={i.id}>
                <td className="mono faded">{formatDay(`${i.received_on}T12:00:00Z`)}</td>
                <td>{i.title}<small>{INCOME_LABEL[i.kind]}</small></td>
                <td className="mono num">{formatMoney(i.amount, i.currency)}</td>
                <td>
                  {/* A prize belongs to its track: it changes when the track's result changes. */}
                  {!i.track_id && (
                    <button type="button" className="x" aria-label={`Убрать ${i.title}`} onClick={() => remove(i)}>×</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

function IncomeForm({ now, onAdd, onClose }: { now: Date; onAdd: Props['onAdd']; onClose: () => void }) {
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const amount = parseAmount(String(form.get('amount') ?? ''));
    const title = String(form.get('title') ?? '').trim();
    if (amount === null) return setError('Сумма: число больше нуля, копейки через запятую.');
    if (!title) return setError('Напиши, за что деньги.');
    setError('');
    setIsSaving(true);
    try {
      await onAdd({
        amount, title: title.slice(0, TITLE_MAX),
        currency: String(form.get('currency')) as Currency,
        kind: String(form.get('kind')) as IncomeKind,
        received_on: String(form.get('received_on')) || todayInDushanbe(now),
      });
      onClose();
    } catch {
      setError('Не сохранилось. Проверь интернет и нажми ещё раз.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form className="sheet income" onSubmit={submit} noValidate>
      <div className="income__amount">
        <label>
          <span>Сумма</span>
          <input name="amount" inputMode="decimal" autoComplete="off" placeholder="1 500" required autoFocus />
        </label>
        <label>
          <span>Валюта</span>
          <select name="currency" defaultValue="TJS">
            {CURRENCIES.map((c) => <option key={c} value={c}>{CURRENCY_SIGN[c]}</option>)}
          </select>
        </label>
      </div>
      <label>
        <span>За что</span>
        <input name="title" maxLength={TITLE_MAX} placeholder="Сайт для кофейни" required />
      </label>
      <div className="income__amount">
        <label>
          <span>Откуда</span>
          <select name="kind" defaultValue="business">
            {INCOME_KINDS.map((k) => <option key={k} value={k}>{INCOME_LABEL[k]}</option>)}
          </select>
        </label>
        <label>
          <span>Когда</span>
          <input name="received_on" type="date" defaultValue={todayInDushanbe(now)} max={todayInDushanbe(now)} />
        </label>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="income__actions">
        <button type="button" onClick={onClose}>Отмена</button>
        <button type="submit" className="primary" disabled={isSaving}>{isSaving ? 'Сохраняю…' : 'Записать'}</button>
      </div>
    </form>
  );
}
