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

/** Звук голосовой записи: из его папки или из Телеграма, это решает сервер. */
export async function soundOf(id) {
  const { data: got, error } = await supabase.functions.invoke('life-note', { body: { hear: id } });
  if (error) throw error;
  if (!got?.data) throw new Error(got?.error ?? 'no sound');
  return (await fetch(`data:${got.data.mime};base64,${got.data.data}`)).blob();
}
