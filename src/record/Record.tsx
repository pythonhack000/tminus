import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { recordEntry } from './recordData';
import { RecordView } from './RecordView';
import './record.css';

/** Public, no sign-in: reads only public_record(), which returns sent and won hackathon entries. */
export function Record() {
  useEffect(() => {
    const previous = document.title;
    document.title = 'Hackathon record';
    return () => { document.title = previous; };
  }, []);
  const query = useQuery({
    queryKey: ['public-record'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('public_record');
      if (error) throw new Error(error.message);
      return recordEntry.array().parse(data ?? []);
    },
  });
  if (query.isPending) return <main className="record"><p className="record__foot" role="status">Loading the record.</p></main>;
  if (query.isError) return <main className="record"><p className="record__foot" role="alert">The record did not load. Reload the page to try again.</p></main>;
  return <RecordView entries={query.data} />;
}
