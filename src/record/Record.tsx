import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { owner, recordEntry } from './recordData';
import { RecordView } from './RecordView';
import './record.css';

/** Public, no sign-in: reads only public_record() (sent and won hackathon entries) and public_owner(). */
export function Record() {
  useEffect(() => {
    const previous = document.title;
    document.title = 'Hackathon record';
    return () => { document.title = previous; };
  }, []);
  const query = useQuery({
    queryKey: ['public-record'],
    queryFn: async () => {
      const [record, who] = await Promise.all([supabase.rpc('public_record'), supabase.rpc('public_owner')]);
      if (record.error) throw new Error(record.error.message);
      // The owner line is optional; a bad or missing value hides it instead of breaking the page.
      const parsedOwner = owner.safeParse(who.data);
      return { entries: recordEntry.array().parse(record.data ?? []), owner: parsedOwner.success ? parsedOwner.data : null };
    },
  });
  if (query.isPending) return <main className="record"><p className="record__foot" role="status">Loading the record.</p></main>;
  if (query.isError) return <main className="record"><p className="record__foot" role="alert">The record did not load. Reload the page to try again.</p></main>;
  return <RecordView entries={query.data.entries} owner={query.data.owner} />;
}
