import { useEffect, useState, type ReactNode } from 'react';
import { useMyOpportunities, useSetTrackStatus } from '../lib/queries';
import { Feed } from './Feed';
import { Ideas } from './Ideas';
import { Money } from './Money';
import { useAddIncome, useDeleteIncome, useIncomes, useLifeScore, useNotes, useRefreshAfterDecision, useUndoDecision, useWeek } from './queries';
import { useLifeSession } from './session';
import { Stack } from './Stack';
import { currentTheme, onThemeChange, paintFrame, type Theme } from './telegram';

const TABS = [
  { id: 'stack', label: 'Возможности' },
  { id: 'ideas', label: 'Идеи' },
  { id: 'money', label: 'Деньги' },
  { id: 'feed', label: 'Контент' },
] as const;
type TabId = (typeof TABS)[number]['id'];
const TAB_KEY = 'life.tab';
// The page's desk colour; Telegram's header and bottom bar get it too, so the frame and the page are one surface.
export const DESK: Record<Theme, string> = { light: '#e7eaed', dark: '#0f1114' };

const savedTab = (): TabId => {
  const saved = localStorage.getItem(TAB_KEY);
  return TABS.some((t) => t.id === saved) ? (saved as TabId) : 'stack';
};

function useTheme(): void {
  const [theme, setTheme] = useState<Theme>(currentTheme);
  useEffect(() => onThemeChange(() => setTheme(currentTheme())), []);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    paintFrame(DESK[theme]);
  }, [theme]);
}

export function LifeApp() {
  useTheme();
  const session = useLifeSession();
  if (session.status === 'loading') return <Gate>Открываю…</Gate>;
  if (session.status === 'failed') return <Gate>{session.message}</Gate>;
  if (session.status === 'outside') {
    return (
      <Gate>
        Это приложение открывается из бота T-minus в Telegram. В браузере сначала <a href="./">войди в T-minus</a>,
        потом вернись сюда.
      </Gate>
    );
  }
  return <Tabs />;
}

function Gate({ children }: { children: ReactNode }) {
  return <main className="gate"><p>{children}</p></main>;
}

function Tabs() {
  const [tab, setTab] = useState<TabId>(savedTab);
  const [now] = useState(() => new Date());
  const choose = (id: TabId) => {
    setTab(id);
    localStorage.setItem(TAB_KEY, id);
    window.scrollTo(0, 0);
  };

  return (
    <>
      <main>
        {tab === 'stack' && <StackTab now={now} />}
        {tab === 'ideas' && <IdeasTab />}
        {tab === 'money' && <MoneyTab now={now} />}
        {tab === 'feed' && <FeedTab now={now} />}
      </main>
      <nav className="tabs" aria-label="Разделы">
        {TABS.map((t) => (
          <button key={t.id} type="button" aria-current={tab === t.id ? 'page' : undefined} onClick={() => choose(t.id)}>
            <b>{t.label}</b>
          </button>
        ))}
      </nav>
    </>
  );
}

function Loading({ isError, retry }: { isError: boolean; retry: () => void }) {
  if (!isError) return <p className="empty">Загружаю…</p>;
  return (
    <p className="empty">
      Не загрузилось. <button type="button" className="link" onClick={retry}>Ещё раз</button>
    </p>
  );
}

function StackTab({ now }: { now: Date }) {
  const opportunities = useMyOpportunities();
  const score = useLifeScore();
  const setStatus = useSetTrackStatus();
  const undo = useUndoDecision();
  const refresh = useRefreshAfterDecision();
  if (!opportunities.data) return <Loading isError={opportunities.isError} retry={() => opportunities.refetch()} />;
  return (
    <>
      <Stack
        items={opportunities.data}
        now={now}
        score={score.data}
        onDecide={(item, verdict) => setStatus.mutate({ opportunityId: item.id, status: verdict }, { onSettled: refresh })}
        onUndo={(item) => undo.mutate({ opportunityId: item.id, previousTrackId: item.track_id })}
      />
      {(setStatus.isError || undo.isError) && (
        <p className="error" role="alert">Последнее решение не сохранилось, карточка вернулась в стопку.</p>
      )}
    </>
  );
}

function IdeasTab() {
  const notes = useNotes();
  if (!notes.data) return <Loading isError={notes.isError} retry={() => notes.refetch()} />;
  return <Ideas notes={notes.data} />;
}

function MoneyTab({ now }: { now: Date }) {
  const incomes = useIncomes();
  const add = useAddIncome();
  const remove = useDeleteIncome();
  if (!incomes.data) return <Loading isError={incomes.isError} retry={() => incomes.refetch()} />;
  return <Money incomes={incomes.data} now={now} onAdd={add.mutateAsync} onDelete={(id) => remove.mutate(id)} />;
}

function FeedTab({ now }: { now: Date }) {
  const week = useWeek(now);
  if (!week.data) return <Loading isError={week.isError} retry={() => week.refetch()} />;
  return <Feed events={week.data.events} voiceNotes={week.data.voiceNotes} />;
}
