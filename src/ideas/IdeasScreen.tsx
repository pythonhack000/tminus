import { useDeleteIdea, useIdeas, useSaveIdea, useSetDemand, useSetIdeaStatus, useStartBuilding, useTakeStarter } from '../lib/ideas';
import { useT } from '../i18n';
import { IdeasView } from './IdeasView';

/** Wires the idea atlas to the database. */
export function IdeasScreen() {
  const ideas = useIdeas();
  const save = useSaveIdea();
  const setStatus = useSetIdeaStatus();
  const remove = useDeleteIdea();
  const demand = useSetDemand();
  const startBuilding = useStartBuilding();
  const takeStarter = useTakeStarter();
  const t = useT();

  if (ideas.isPending) return <p className="empty" role="status">{t.loadingAtlas}</p>;
  if (ideas.isError) {
    return <p className="empty" role="status">{t.atlasFailed(ideas.error.message)}</p>;
  }

  const failed = save.error ?? setStatus.error ?? remove.error ?? demand.error ?? startBuilding.error ?? takeStarter.error;
  return (
    <IdeasView
      ideas={ideas.data}
      error={failed?.message}
      onCreate={(draft) => save.mutate({ draft })}
      onTakeStarter={(id) => takeStarter.mutate(id)}
      onSave={(id, draft) => save.mutate({ id, draft })}
      onSetStatus={(id, status) => setStatus.mutate({ id, status })}
      onDelete={(id) => remove.mutate(id)}
      onDemand={(id, asked, yes, prices) => demand.mutate({ id, asked, yes, prices })}
      onStart={(id, launch) => startBuilding.mutate({ id, launch })}
    />
  );
}
