import { useDeleteIdea, useIdeas, useIdeaSources, useSaveIdea, useSetDemand, useSetIdeaStatus, useStartBuilding } from '../lib/ideas';
import { IdeasView } from './IdeasView';

/** Wires the idea atlas to the database. */
export function IdeasScreen() {
  const ideas = useIdeas();
  const sources = useIdeaSources();
  const save = useSaveIdea();
  const setStatus = useSetIdeaStatus();
  const remove = useDeleteIdea();
  const demand = useSetDemand();
  const startBuilding = useStartBuilding();

  if (ideas.isPending || sources.isPending) return <p className="empty" role="status">Loading ideas.</p>;
  if (ideas.isError || sources.isError) {
    return <p className="empty" role="status">Could not load ideas: {(ideas.error ?? sources.error)?.message}. Reload to try again.</p>;
  }

  const failed = save.error ?? setStatus.error ?? remove.error ?? demand.error ?? startBuilding.error;
  return (
    <IdeasView
      ideas={ideas.data}
      sources={sources.data}
      error={failed?.message}
      onCreate={(draft, fromStarter) => save.mutate({ draft, fromStarter })}
      onSave={(id, draft) => save.mutate({ id, draft })}
      onSetStatus={(id, status) => setStatus.mutate({ id, status })}
      onDelete={(id) => remove.mutate(id)}
      onDemand={(id, asked, yes, prices) => demand.mutate({ id, asked, yes, prices })}
      onStart={(id, launch) => startBuilding.mutate({ id, launch })}
    />
  );
}
