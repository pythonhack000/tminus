import { StrictMode, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig, animate, useReducedMotion } from 'motion/react';
import { GOAL, RATE, STEPS, TZ, ago, configure } from './data.js';
import { Settings } from './Settings.jsx';
import { Drop, FlyHost, GLIDE, I, LilitProvider, Num, OverlayCtx, Sheet, haptic, useSay, answerTouch } from './ui.jsx';
import { rot } from './lines.js';
import { Goo } from './Goo.jsx';
import { tease } from './creature.js';
import { enter, leave } from './turn.js';
import { isSignedIn, useLifeSession } from '../life/session';
import { currentTheme, paintFrame } from '../life/telegram';
import { useLive } from './useLive';
import { LIVE } from './acts';
import { GoCtx } from './Links.jsx';
import { Now } from './Now.jsx';
import { Splash, poseOf } from './Splash.jsx';
import { THEME } from '../life/kept';
import { ForgeNews } from './Study.jsx';
import { keep, recall, rememberedAt } from './remember';
import { answerMac, onMac, studyMac, tellMac } from './mac';
import { onPull, pull, pullSchema, string } from '../life/wire';
import { relay, sayInBot } from './minds';
import { closeMove } from './close';
import { dayPlan } from '../../supabase/functions/_shared/moves';
import { Door } from './Door.jsx';
import { useNow } from '../life/useNow';
import { Opps } from './Opps.jsx';
import { Ideas } from './Ideas.jsx';
import { Money } from './Money.jsx';
import { Content } from './Content.jsx';
import { TellProvider, WriteButton } from './Tell.jsx';
import './styles.css';

const TABS = [
  { v: 'now', l: 'Сегодня', Icon: I.now },
  { v: 'opps', l: 'Подачи', Icon: I.deck },
  { v: 'ideas', l: 'Идеи', Icon: I.ideas },
  { v: 'money', l: 'Деньги', Icon: I.money },
  { v: 'content', l: 'Контент', Icon: I.content },
];
// Цвет рамки Telegram под фон темы (--bg в styles.css).
const FRAME = { light: '#F3F3F0', dark: '#0A0A0A' };
const CONFIG = { steps: STEPS, rate: RATE, goal: GOAL };
const FAIL = [
  'Сервер послал меня нахуй. Вернула как было, попробуй ещё раз.',
  'Не сохранилось, {бля}. Интернет или база, хуй знает. Вернула как было.',
];
const REVEAL_MS = 800;
const LANDED_MS = 1500;

const DATE = new Intl.DateTimeFormat('ru-RU', { weekday: 'long', day: 'numeric', month: 'long', timeZone: TZ });
const SHRINKS = 64, PULLED = -0.4, OPENS_S = 0.5; // за столько прокрутки шапка собирается в таблетку, а если тянуть вниз, слово растёт

// Ошибки записи приходят снаружи провайдера Лилит, поэтому её голос пробрасывается сюда.
function SayInto({ sayRef }) {
  const say = useSay();
  useEffect(() => { sayRef.current = say; }, [say, sayRef]);
  return null;
}

const Gate = ({ loaded, children }) => <div className="app" data-theme={currentTheme()}><Splash loaded={loaded}>{children}</Splash></div>;

const NoNet = () => <><p>Нет связи с сервером. Как появится, зайду сама.</p><button className="btn solid" onClick={() => location.reload()}>Попробовать сейчас</button></>;

function App() {
  const session = useLifeSession();
  // Прошлый экран показываем, не дожидаясь входа: запросы сами ждут, пока он пройдёт.
  if (session.status === 'loading' && !RECALLED) return <Gate />;
  if (session.status === 'offline' && !RECALLED) return <Gate><NoNet /></Gate>;
  if (session.status === 'failed') return <Gate>{session.message}</Gate>;
  if (session.status === 'outside') {
    return <Gate><Door /></Gate>;
  }
  return <Life entry={session.status} />;
}

function Life({ entry }) {
  // Пока входа нет, запросы стоят, а экран живёт тем, что помнит. Вошли: спрашиваем всё разом.
  const asked = useRef(entry === 'ready');
  useEffect(() => {
    if (entry !== 'ready' || asked.current) return;
    asked.current = true;
    queries.invalidateQueries();
  }, [entry]);
  const sayRef = useRef(null);
  const onError = useCallback(e => {
    console.error('lilit write failed', e instanceof Error ? e.message : e);
    sayRef.current?.(rot('fail', FAIL), 3);
  }, []);
  const live = useLive(CONFIG, onError);
  if (!live.ready) return <Gate loaded={live.loaded}>{live.dead && <NoNet />}</Gate>;
  // Курс и цель из его настроек читают все вкладки, поэтому они встают до их отрисовки.
  // Название цели идёт от её даты: сменил срок в настройках, и «к 1 марта» не висит.
  configure({ rate: live.rate, goal: live.goal });
  const trouble = live.trouble ?? (entry === 'offline' ? { since: rememberedAt() } : null);
  return <Screens st={live.st} set={live.set} act={live.acts} sayRef={sayRef} trouble={trouble} onAgain={live.again} />;
}

function Screens({ st, set, act, sayRef, trouble, onAgain }) {
  const reduced = useReducedMotion();
  const rootRef = useRef(null);
  const tellRef = useRef(null);
  const [overlay, setOverlay] = useState(null);
  const [tab, setTab] = useState('now');
  const viewRef = useRef(null), side = useRef(0); // куда листаем; 0: первый экран, его проявляет заставка
  const turn = to => {
    if (to === tab) return;
    side.current = Math.sign(TABS.findIndex(t => t.v === to) - TABS.findIndex(t => t.v === tab));
    leave(viewRef.current, side.current);
    setTab(to);
  };
  useLayoutEffect(() => { if (side.current) enter(viewRef.current, side.current); }, [tab]);
  const [aim, setAim] = useState(null); // куда его привели: раздел, вкладка внутри него и вещь
  const [trail, setTrail] = useState([]); // откуда он ушёл по связям
  const [settingsOpen, setSettingsOpen] = useState(false);
  const { settings } = st;
  const theme = settings.theme === 'auto' ? currentTheme() : settings.theme;
  useEffect(() => {
    document.documentElement.dataset.skin = theme;
    void window.telegramReady.then(() => paintFrame(FRAME[theme]));
  }, [theme]);
  useEffect(() => localStorage.setItem(THEME, settings.theme), [settings.theme]);
  useEffect(() => { window.ebatoriaSplash?.open(() => poseOf(document.querySelector('.movet'))); }, []);
  const now = useNow().getTime();
  useEffect(() => { tellMac(st.board, now); }, [st.board, now]);
  useEffect(() => string(onMac() ? 'mac' : 'phone'), []);
  // На маке она вычёркивает ход и записывает мысль сама, окно для этого открывать не надо.
  useEffect(() => answerMac({
    did: key => {
      const move = dayPlan(st.board, Date.now()).find(t => t.key === key && t.at === null);
      if (!move) return;
      closeMove(set, act, move);
      pull({ kind: 'deed', what: 'tick' });
    },
    idea: text => { void tellRef.current({ text }); },
  }), [st.board, set, act]);
  const prizesUsd = st.incomes.filter(i => i.stream === 'Призы').reduce((a, i) => a + (i.tjs ?? 0), 0) / RATE;

  // Поле с цифрой пишет её на blur, а шторку можно смахнуть, не убрав палец: blur здесь успевает записать.
  const closeSettings = () => { document.activeElement?.blur(); setSettingsOpen(false); };
  const [, repaint] = useState(0);
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onTheme = () => repaint(n => n + 1);
    let tg, left = false;
    void window.telegramReady.then(() => { if (left) return; tg = window.Telegram?.WebApp; tg?.onEvent?.('themeChanged', onTheme); });
    media.addEventListener('change', onTheme);
    return () => { left = true; tg?.offEvent?.('themeChanged', onTheme); media.removeEventListener('change', onTheme); };
  }, []);
  const change = (patch, e) => {
    const apply = () => flushSync(() => set.settings(patch));
    if (!patch.theme) { apply(); return; }
    const nextTheme = patch.theme === 'auto' ? currentTheme() : patch.theme;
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
  const goTo = where => { set.greeted(g => ({ ...g, [where.tab]: true })); setAim(where); turn(where.tab); };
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

  const head = useRef(null);
  useEffect(() => {
    const root = rootRef.current, shrink = top => head.current?.style.setProperty('--s', Math.max(PULLED, Math.min(top / SHRINKS, 1)));
    const roll = e => { if (e.target.matches?.('.view:not(.leaving)>.scroll')) { opens.stop(); shrink(e.target.scrollTop); } };
    const opens = animate(Number(head.current.style.getPropertyValue('--s')) || 0, 0, { duration: OPENS_S, ease: GLIDE, onUpdate: s => head.current?.style.setProperty('--s', s) });
    root.addEventListener('scroll', roll, { capture: true, passive: true });
    return () => { opens.stop(); root.removeEventListener('scroll', roll, { capture: true }); };
  }, [tab, rootRef]);

  const idx = TABS.findIndex(t => t.v === tab);
  const view = {
    now: <Now st={st} set={set} act={act} />,
    opps: <Opps st={{ ...st, prizesUsd }} set={set} act={act} aim={aim} />,
    ideas: <Ideas st={st} set={set} act={act} aim={aim} />,
    money: <Money st={st} set={set} act={act} aim={aim} />,
    content: <Content st={st} set={set} act={act} aim={aim} />,
  }[tab];

  return (
    <MotionConfig reducedMotion="user">
      <div ref={rootRef} className="app" onClick={answerTouch} data-theme={theme} data-accent={settings.accent}>
        <OverlayCtx.Provider value={overlay}>
          <LilitProvider muted={settings.voice === 'mute'} quiet={settings.voice === 'quiet'} scope={tab}>
            <SayInto sayRef={sayRef} />
            <ForgeNews studies={st.studies} />
            <FlyHost rootRef={rootRef}>
              <GoCtx.Provider value={go}>
                <TellProvider st={st} act={act} tellRef={tellRef}>
                  <header ref={head} className="head">
                    {trouble
                      ? <button className="date trouble" onClick={onAgain}>{trouble.lost ? `Не загрузилось: ${trouble.lost.join(', ')}` : `Сети нет, обновлялось ${ago(trouble.since, now)}`}<u>ещё раз</u></button>
                      : <div className="date">{DATE.format(now)}</div>}
                    <div className="row">
                      <h1><Num value={TABS[idx].l} wght={800} wdth={72} /></h1>
                      <WriteButton />
                      <button className="iconbtn" onClick={() => setSettingsOpen(true)} aria-label="Настройки"><I.gear /></button>
                    </div>
                  </header>
                  <main ref={viewRef} className="view" key={tab}>{view}</main>
                </TellProvider>
              </GoCtx.Provider>
              <nav className="tabs" aria-label="Разделы">
                <Drop at={tab} className="tpill" />
                {TABS.map(({ v, l, Icon }) => {
                  const on = tab === v;
                  return (
                    <button key={v} data-tab={v} className={on ? 'on' : ''} aria-current={on ? 'page' : undefined}
                      onClick={() => { if (!on) { haptic('select'); tease('tab'); setAim(null); setTrail([]); turn(v); } }}>
                      <Icon />
                      <span>{l}</span>
                    </button>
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

const queries = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 2, enabled: isSignedIn } } });
const RECALLED = recall(queries);
keep(queries);
// Окно на маке и телега живут днями. Вернулся к ним или давно не трогал: берём свежую сборку, если он ничего не пишет и не держит открытым.
const BACK_MS = 6e4, IDLE_MS = 5 * 6e4;
let leftAt = Date.now(), touchedAt = Date.now();
const freshen = () => {
  const busy = document.querySelector('.sheet,.detail') || document.activeElement?.matches('input,textarea');
  if (!busy) void window.lifeFresh(true);
};
document.addEventListener('visibilitychange', () => {
  if (document.hidden) leftAt = Date.now();
  else if (Date.now() - leftAt > BACK_MS) freshen();
});
document.addEventListener('pointerdown', () => { touchedAt = Date.now(); }, true);
setInterval(() => { if (!document.hidden && Date.now() - touchedAt > IDLE_MS) freshen(); }, IDLE_MS);
answerMac({
  refresh: all => { if (all) freshen(); queries.invalidateQueries(all ? undefined : { queryKey: LIVE.board }); },
  pull: what => { const said = pullSchema.safeParse(what); if (said.success) relay(said.data); },
  say: said => { void sayInBot(said); },
});
onPull(felt => { if (felt.kind === 'study') studyMac(); });
// На другом экране что-то сделано: когда оно доедет до базы, показываем и тут.
onPull(felt => { if (felt.kind === 'deed') setTimeout(() => queries.invalidateQueries(), LANDED_MS); });
if (onMac()) document.documentElement.dataset.mac = '';
const met = window.telegramReady.then(() => {
  const tg = window.Telegram?.WebApp;
  tg?.ready();
  tg?.expand();
  // Карту тянут вниз, чтобы отложить: без этого Telegram примет жест за закрытие приложения.
  if (tg?.isVersionAtLeast?.('7.7')) tg.disableVerticalSwipes();
});
// Прошлый экран встаёт сразу: telegram.org отвечает секундами, а нужен он только новому входу.
if (!RECALLED) await met;
createRoot(document.getElementById('root')).render(
  <StrictMode><QueryClientProvider client={queries}><App /></QueryClientProvider></StrictMode>,
);
