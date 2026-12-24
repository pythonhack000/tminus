import { useQuery } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';

const LIVES_S = 3600;

/** Ссылка на его фото из закрытой папки. Живёт час, потом берётся новая. */
export function useSigned(path) {
  const { data } = useQuery({
    queryKey: ['photo', path], staleTime: (LIVES_S - 300) * 1000,
    queryFn: async () => {
      const { data: signed, error } = await supabase.storage.from('photos').createSignedUrl(path, LIVES_S);
      if (error) throw error;
      return signed.signedUrl;
    },
  });
  return data;
}
