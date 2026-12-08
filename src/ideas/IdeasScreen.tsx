import { useDeleteIdea, useIdeas, useSaveIdea, useSetDemand, useSetIdeaStatus, useStartBuilding } from '../lib/ideas';
import { IdeasView } from './IdeasView';

/** Wires the idea atlas to the database. */
export function IdeasScreen() {
  const ideas = useIdeas();
  const save = useSaveIdea();
  const setStatus = useSetIdeaStatus();
  const remove = useDeleteIdea();
  const demand = useSetDemand();
  const startBuilding = useStartBuilding();

  if (ideas.isPending) return <p className="empty" role="status">Loading the atlas.</p>;
  if (ideas.isError) {
    return <p className="empty" role="status">Could not load the atlas: {ideas.error.message}. Reload to try again.</p>;
  }

  const failed = save.error ?? setStatus.error ?? remove.error ?? demand.error ?? startBuilding.error;
  return (
    <IdeasView
      ideas={ideas.data}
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
