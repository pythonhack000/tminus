import { StrictMode, useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'motion/react';
import { GOAL, RATE, STEPS, TZ, configure } from './data.js';
import { Settings } from './Settings.jsx';
import { FlyHost, I, LilitProvider, OverlayCtx, SPRING, Sheet, haptic, useSay } from './ui.jsx';
import { rot } from './lines.js';
import { Goo } from './Goo.jsx';
import { tease } from './creature.js';
import { useLifeSession } from '../life/session';
import { paintFrame } from '../life/telegram';
import { useLive } from './useLive';
import { GoCtx } from './Links.jsx';
import { Now } from './Now.jsx';
import { Opps } from './Opps.jsx';
import { Ideas } from './Ideas.jsx';
import { Money } from './Money.jsx';
import { Content } from './Content.jsx';
import './styles.css';

const TABS = [
  { v: 'now', l: 'Сейчас', bar: 'Сейчас', Icon: I.now },
  { v: 'opps', l: 'Возможности', bar: 'Стопка', Icon: I.deck },
  { v: 'ideas', l: 'Идеи', bar: 'Идеи', Icon: I.ideas },
  { v: 'money', l: 'Деньги', bar: 'Деньги', Icon: I.money },
  { v: 'content', l: 'Контент', bar: 'Контент', Icon: I.content },
];
// Цвет рамки Telegram под фон темы (--bg в styles.css).
const FRAME = { light: '#F3F3F0', dark: '#0A0A0A' };
const CONFIG = { steps: STEPS, rate: RATE, goal: GOAL };
const FAIL = [
  'Сервер послал меня нахуй. Вернула как было, попробуй ещё раз.',
  'Не сохранилось, {бля}. Интернет или база, хуй знает. Вернула как было.',
];
const REVEAL_MS = 520;
const GOAL_NAME = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', timeZone: TZ });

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
      <main style={{ display: 'grid', placeContent: 'center', justifyItems: 'center', gap: 20, height: '100%', padding: 32, textAlign: 'center', color: 'var(--mute)' }}>
        <img src={`${import.meta.env.BASE_URL}ebatoria.png`} alt="Ебатория" width="184" height="184" />
        <p style={{ maxWidth: 320 }}>{children}</p>
      </main>
    </div>
  );
}

function App() {
  const session = useLifeSession();
  if (session.status === 'loading') return <Gate>Открываю…</Gate>;
  if (session.status === 'failed') return <Gate>{session.message}</Gate>;
  if (session.status === 'outside') {
    return <Gate>«Ебатория» открывается из бота в Telegram. В браузере сначала <a href="./">войди на сайте</a>, потом вернись сюда.</Gate>;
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
  // Название цели идёт от её даты: сменил срок в настройках, и «к 1 марта» не висит.
  configure({ rate: live.rate, goal: { ...live.goal, n: `Подушка к ${GOAL_NAME.format(new Date(live.goal.by))}` } });
  return <Screens st={live.st} set={live.set} act={live.acts} sayRef={sayRef} />;
}

function Screens({ st, set, act, sayRef }) {
  const reduced = useReducedMotion();
  const rootRef = useRef(null);
  const [overlay, setOverlay] = useState(null);
  const [tab, setTab] = useState('now');
  const [aim, setAim] = useState(null); // куда его привели: раздел, вкладка внутри него и вещь
  const [trail, setTrail] = useState([]); // откуда он ушёл по связям
  const [settingsOpen, setSettingsOpen] = useState(false);
  const { settings } = st;
  const theme = settings.theme === 'auto' ? systemTheme() : settings.theme;
  useEffect(() => paintFrame(FRAME[theme]), [theme]);
  const prizesUsd = st.incomes.filter(i => i.stream === 'Призы').reduce((a, i) => a + (i.tjs ?? 0), 0) / RATE;

  // Поле с цифрой пишет её на blur, а шторку можно смахнуть, не убрав палец: blur здесь успевает записать.
  const closeSettings = () => { document.activeElement?.blur(); setSettingsOpen(false); };
  const [, repaint] = useState(0);
  useEffect(() => {
    const tg = window.Telegram?.WebApp;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onTheme = () => repaint(n => n + 1);
    tg?.onEvent?.('themeChanged', onTheme);
    media.addEventListener('change', onTheme);
    return () => { tg?.offEvent?.('themeChanged', onTheme); media.removeEventListener('change', onTheme); };
  }, []);
  const change = (patch, e) => {
    const apply = () => flushSync(() => set.settings(patch));
    if (!patch.theme) { apply(); return; }
    const nextTheme = patch.theme === 'auto' ? systemTheme() : patch.theme;
    haptic('select');
    if (nextTheme === theme || !e || !document.startViewTransition || reduced) { apply(); return; }
    const x = e.clientX, y = e.clientY;
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    document.startViewTransition(apply).ready.then(() => {
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
        { duration: REVEAL_MS, easing: 'cubic-bezier(.4,0,.2,1)', pseudoElement: '::view-transition-new(root)' },
      );
    });
  };

  // Приветствие раздела перебило бы её слова о том, что горит.
  const goTo = where => { set.greeted(g => ({ ...g, [where.tab]: true })); setAim(where); setTab(where.tab); };
  const go = (to, from) => { setTrail(ts => [...ts, from ?? { tab }]); goTo(to); };
  const back = useRef(null);
  back.current = () => { haptic('select'); goTo(trail.at(-1)); setTrail(ts => ts.slice(0, -1)); };
  const strayed = trail.length > 0;
  useEffect(() => {
    const button = window.Telegram?.WebApp?.BackButton;
    if (!button || !strayed) return undefined;
    const onBack = () => back.current();
    button.show();
    button.onClick(onBack);
    return () => { button.offClick(onBack); button.hide(); };
  }, [strayed]);

  const idx = TABS.findIndex(t => t.v === tab);
  const view = {
    now: <Now st={st} set={set} />,
    opps: <Opps st={{ ...st, prizesUsd }} set={set} act={act} aim={aim} />,
    ideas: <Ideas st={st} set={set} act={act} aim={aim} />,
    money: <Money st={st} set={set} act={act} aim={aim} />,
    content: <Content st={st} set={set} act={act} aim={aim} />,
  }[tab];

  return (
    <MotionConfig reducedMotion="user">
      <div ref={rootRef} className="app" data-theme={theme} data-accent={settings.accent}>
        <OverlayCtx.Provider value={overlay}>
          <LilitProvider muted={settings.voice === 'mute'} quiet={settings.voice === 'quiet'} scope={tab}>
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
                  <button className="iconbtn" onClick={() => setSettingsOpen(true)} aria-label="Настройки"><I.gear /></button>
                </div>
              </header>
              <GoCtx.Provider value={go}><main className="view" key={tab}>{view}</main></GoCtx.Provider>
              <nav className="tabs" aria-label="Разделы">
                {TABS.map(({ v, bar, l, Icon }) => {
                  const on = tab === v;
                  return (
                    <motion.button key={v} layout data-tab={v} className={on ? 'on' : ''} aria-label={l} aria-current={on ? 'page' : undefined}
                      transition={SPRING} onClick={() => { if (!on) { haptic('select'); tease('tab'); setAim(null); setTrail([]); setTab(v); } }}>
                      {on && <motion.span layoutId="tab-pill" className="tpill" transition={SPRING} />}
                      <Icon />
                      {on && <motion.span initial={{ opacity: 0, x: -4 }} animate={{ opacity: 1, x: 0 }} transition={{ ...SPRING, delay: 0.05 }}>{bar}</motion.span>}
                    </motion.button>
                  );
                })}
              </nav>
              <div className="overlay" ref={setOverlay} />
              <Sheet open={settingsOpen} onClose={closeSettings} label="Настройки">
                <Settings settings={settings} onChange={change} />
              </Sheet>
              <Goo rootRef={rootRef} muted={settings.voice === 'mute'} st={st} onAim={goTo} />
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
