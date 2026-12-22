import { StrictMode, useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'motion/react';
import { GOAL, RATE, STEPS, TZ, configure } from './data.js';
import { FlyHost, I, LilitProvider, OverlayCtx, SPRING, Sheet, haptic, useSay } from './ui.jsx';
import { rot } from './lines.js';
import { useLifeSession } from '../life/session';
import { paintFrame } from '../life/telegram';
import { useLive } from './useLive';
import { Opps } from './Opps.jsx';
import { Ideas } from './Ideas.jsx';
import { Money } from './Money.jsx';
import { Content } from './Content.jsx';
import './styles.css';

const TABS = [
  { v: 'opps', l: 'Возможности', bar: 'Стопка', Icon: I.deck },
  { v: 'ideas', l: 'Идеи', bar: 'Идеи', Icon: I.ideas },
  { v: 'money', l: 'Деньги', bar: 'Деньги', Icon: I.money },
  { v: 'content', l: 'Контент', bar: 'Контент', Icon: I.content },
];
const ACCENTS = [
  { v: 'none', l: 'Без цвета', c: 'var(--text)' },
  { v: 'nude', l: 'Нюд', c: '#E2AD94' },
];
// Цвет рамки Telegram под фон темы (--bg в styles.css).
const FRAME = { light: '#F3F3F0', dark: '#0A0A0A' };
const CONFIG = { steps: STEPS, rate: RATE, goal: GOAL };
const FAIL = [
  'Сервер послал меня нахуй. Вернула как было, попробуй ещё раз.',
  'Не сохранилось, блядь. Интернет или база, хуй знает. Вернула как было.',
];
const REVEAL_MS = 520;

const today = new Intl.DateTimeFormat('ru-RU', { weekday: 'long', day: 'numeric', month: 'long', timeZone: TZ }).format(new Date());
const systemTheme = () => window.Telegram?.WebApp?.colorScheme
  ?? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');

// Ошибки записи приходят снаружи провайдера Лилит, поэтому её голос пробрасывается сюда.
function SayInto({ sayRef }) {
  const say = useSay();
  useEffect(() => { sayRef.current = say; }, [say, sayRef]);
  return null;
}

function Gate({ children }) {
  return (
    <div className="app" data-theme={systemTheme()}>
      <main style={{ display: 'grid', placeItems: 'center', height: '100%', padding: 32, textAlign: 'center', color: 'var(--mute)' }}>
        <p>{children}</p>
      </main>
    </div>
  );
}

function Settings({ theme, onTheme, accent, onAccent, loud, onLoud }) {
  return (
    <>
      <h2>Настройки</h2>
      <div className="sec">Тема</div>
      <div className="opt">
        <button className={theme === 'light' ? 'on' : ''} onClick={e => onTheme('light', e)}>Светлая</button>
        <button className={theme === 'dark' ? 'on' : ''} onClick={e => onTheme('dark', e)}>Тёмная</button>
      </div>
      <div className="sec">Цвет акцента</div>
      <div className="opt">
        {ACCENTS.map(a => (
          <button key={a.v} className={accent === a.v ? 'on' : ''} onClick={() => { haptic('select'); onAccent(a.v); }}>
            <span className="dot" style={{ background: a.c }} />{a.l}
          </button>
        ))}
      </div>
      <div className="sec">Лилит перебивает</div>
      <div className="opt">
        <button className={loud ? 'on' : ''} onClick={() => onLoud(true)}>Да, пусть орёт</button>
        <button className={!loud ? 'on' : ''} onClick={() => onLoud(false)}>Заткнуть</button>
      </div>
    </>
  );
}

function App() {
  const session = useLifeSession();
  if (session.status === 'loading') return <Gate>Открываю…</Gate>;
  if (session.status === 'failed') return <Gate>{session.message}</Gate>;
  if (session.status === 'outside') {
    return <Gate>Это приложение открывается из бота T-minus в Telegram. В браузере сначала <a href="./">войди в T-minus</a>, потом вернись сюда.</Gate>;
  }
  return <Life />;
}

function Life() {
  const sayRef = useRef(null);
  const onError = useCallback(e => {
    console.error('lilit write failed', e instanceof Error ? e.message : e);
    sayRef.current?.(rot('fail', FAIL), 3);
  }, []);
  const live = useLive(CONFIG, onError);
  if (!live.ready) return <Gate>{live.error ? 'Нет связи с сервером. Проверь интернет и открой заново.' : 'Открываю…'}</Gate>;
  // Курс и цель из его настроек читают все вкладки, поэтому они встают до их отрисовки.
  configure({ rate: live.rate, goal: live.goal });
  return <Screens st={live.st} set={live.set} act={live.acts} sayRef={sayRef} />;
}

function Screens({ st, set, act, sayRef }) {
  const reduced = useReducedMotion();
  const rootRef = useRef(null);
  const [overlay, setOverlay] = useState(null);
  const [tab, setTab] = useState('opps');
  const [theme, setTheme] = useState(systemTheme);
  const [accent, setAccent] = useState('none');
  const [loud, setLoud] = useState(true);
  const [settings, setSettings] = useState(false);
  useEffect(() => paintFrame(FRAME[theme]), [theme]);
  const prizesUsd = st.incomes.filter(i => i.stream === 'Призы').reduce((a, i) => a + (i.tjs ?? 0), 0) / RATE;

  const switchTheme = (next, e) => {
    if (next === theme) return;
    haptic('select');
    const apply = () => flushSync(() => setTheme(next));
    if (!document.startViewTransition || reduced) { apply(); return; }
    const x = e.clientX, y = e.clientY;
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    document.startViewTransition(apply).ready.then(() => {
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
        { duration: REVEAL_MS, easing: 'cubic-bezier(.4,0,.2,1)', pseudoElement: '::view-transition-new(root)' },
      );
    });
  };

  const idx = TABS.findIndex(t => t.v === tab);
  const view = {
    opps: <Opps st={{ ...st, prizesUsd }} set={set} act={act} />,
    ideas: <Ideas st={st} set={set} act={act} />,
    money: <Money st={st} set={set} act={act} />,
    content: <Content st={st} set={set} act={act} />,
  }[tab];

  return (
    <MotionConfig reducedMotion="user">
      <div ref={rootRef} className="app" data-theme={theme} data-accent={accent}>
        <OverlayCtx.Provider value={overlay}>
          <LilitProvider muted={!loud} scope={tab}>
            <SayInto sayRef={sayRef} />
            <FlyHost rootRef={rootRef}>
              <header className="head">
                <div className="date">{today}</div>
                <div className="row">
                  <AnimatePresence mode="popLayout" initial={false}>
                    <motion.h1 key={tab} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={SPRING}>
                      {TABS[idx].l}
                    </motion.h1>
                  </AnimatePresence>
                  <button className="iconbtn" onClick={() => setSettings(true)} aria-label="Настройки"><I.gear /></button>
                </div>
              </header>
              <main className="view" key={tab}>{view}</main>
              <nav className="tabs" aria-label="Разделы">
                {TABS.map(({ v, bar, l, Icon }) => {
                  const on = tab === v;
                  return (
                    <motion.button key={v} layout data-tab={v} className={on ? 'on' : ''} aria-label={l} aria-current={on ? 'page' : undefined}
                      transition={SPRING} onClick={() => { if (!on) { haptic('select'); setTab(v); } }}>
                      {on && <motion.span layoutId="tab-pill" className="tpill" transition={SPRING} />}
                      <Icon />
                      {on && <motion.span initial={{ opacity: 0, x: -4 }} animate={{ opacity: 1, x: 0 }} transition={{ ...SPRING, delay: 0.05 }}>{bar}</motion.span>}
                    </motion.button>
                  );
                })}
              </nav>
              <div className="overlay" ref={setOverlay} />
              <Sheet open={settings} onClose={() => setSettings(false)} label="Настройки">
                <Settings theme={theme} onTheme={switchTheme} accent={accent} onAccent={setAccent} loud={loud} onLoud={setLoud} />
              </Sheet>
            </FlyHost>
          </LilitProvider>
        </OverlayCtx.Provider>
      </div>
    </MotionConfig>
  );
}

const queries = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 2 } } });
const tg = window.Telegram?.WebApp;
tg?.ready();
tg?.expand();
// Карту тянут вниз, чтобы отложить: без этого Telegram примет жест за закрытие приложения.
if (tg?.isVersionAtLeast?.('7.7')) tg.disableVerticalSwipes();
createRoot(document.getElementById('root')).render(
  <StrictMode><QueryClientProvider client={queries}><App /></QueryClientProvider></StrictMode>,
);
