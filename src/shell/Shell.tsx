import { useMemo, useSyncExternalStore, type ReactNode } from 'react';
import { MissionBoard } from '../board/MissionBoard';
import { IdeasScreen } from '../ideas/IdeasScreen';
import { radarCount } from '../lib/opportunities';
import { useMilestones, useMyOpportunities, useSaveOverride, useSetTrackStatus, useToggleMilestone } from '../lib/queries';
import { supabase } from '../lib/supabase';
import { OpportunityView } from '../opportunity/OpportunityView';
import { Radar } from '../radar/Radar';
import { useTriageKeys } from '../radar/useTriageKeys';
import { Timeline } from '../timeline/Timeline';
import { useT } from '../i18n';
import { LangSwitch } from '../i18n/LangSwitch';

const NAV = [
  { hash: '#/', label: 'navBoard', key: '1' },
  { hash: '#/radar', label: 'navRadar', key: '2' },
  { hash: '#/timeline', label: 'navTimeline', key: '3' },
  { hash: '#/ideas', label: 'navAtlas', key: '4' },
] as const;

const subscribeHash = (cb: () => void) => {
  window.addEventListener('hashchange', cb);
  return () => window.removeEventListener('hashchange', cb);
};
const useHash = () => useSyncExternalStore(subscribeHash, () => window.location.hash || '#/');

function State({ children }: { children: ReactNode }) {
  return <p className="empty" role="status">{children}</p>;
}

function Screen({ hash }: { hash: string }) {
  if (hash === '#/ideas' || hash.startsWith('#/ideas/')) return <IdeasScreen />;
  return <MissionScreen hash={hash} />;
}

function MissionScreen({ hash }: { hash: string }) {
  const opps = useMyOpportunities({ showIneligible: true });
  const milestones = useMilestones();
  const setStatus = useSetTrackStatus();
  const toggle = useToggleMilestone();
  const saveOverride = useSaveOverride();
  const t = useT();

  if (opps.isPending || milestones.isPending) return <State>{t.loadingPad}</State>;
  if (opps.isError || milestones.isError) {
    return <State>{t.loadFailed((opps.error ?? milestones.error)?.message ?? '')}</State>;
  }

  const items = opps.data;
  const allMilestones = milestones.data;
  const onToggle = (id: string, done: boolean) => toggle.mutate({ id, done });

  if (hash.startsWith('#/o/')) {
    const item = items.find((o) => o.id === hash.slice(4));
    if (!item) return <State>{t.oppGone} <a href="#/">{t.backToBoard}.</a></State>;
    return (
      <OpportunityView
        key={item.id}
        item={item}
        milestones={allMilestones.filter((m) => m.track_id === item.track_id)}
        onSaveOverride={(v) => saveOverride.mutate(v)}
        onToggleMilestone={onToggle}
        onSetStatus={(opportunityId, status) => setStatus.mutate({ opportunityId, status })}
      />
    );
  }
  if (hash === '#/radar') return <Radar items={items} onSetStatus={(v) => setStatus.mutate(v)} />;
  if (hash === '#/timeline') return <Timeline items={items} milestones={allMilestones} />;
  return (
    <MissionBoard
      items={items}
      milestones={allMilestones}
      onToggleMilestone={onToggle}
      onSetStatus={(opportunityId, status) => setStatus.mutate({ opportunityId, status })}
    />
  );
}

export function Shell() {
  const hash = useHash();
  const opps = useMyOpportunities({ showIneligible: true });
  const waiting = opps.data ? radarCount(opps.data, new Date()) : 0;
  const t = useT();
  const keys = useMemo(
    () => Object.fromEntries(NAV.map((n) => [n.key, () => { window.location.hash = n.hash; }])),
    [],
  );
  useTriageKeys(keys);

  return (
    <div className="shell">
      <header className="shell__bar">
        <a className="shell__mark" href="#/">T-minus</a>
        <nav aria-label={t.mainNav}>
          {NAV.map((n) => (
            <a key={n.hash} href={n.hash} aria-current={hash === n.hash || (n.hash === '#/ideas' && hash.startsWith('#/ideas/')) ? 'page' : undefined}>
              {t[n.label]}
              {n.hash === '#/radar' && waiting > 0 && <span className="nav__count" aria-label={t.navNew(waiting)}>{waiting}</span>}
            </a>
          ))}
        </nav>
        <div className="shell__end">
          <LangSwitch />
          <button type="button" className="shell__out" onClick={() => supabase.auth.signOut()}>{t.signOut}</button>
        </div>
      </header>
      <main>
        <Screen hash={hash} />
      </main>
    </div>
  );
}
