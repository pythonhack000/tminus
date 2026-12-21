import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { launchData } from './telegram';

export type SessionState =
  | { status: 'loading' }
  | { status: 'ready' }
  | { status: 'outside' }
  | { status: 'failed'; message: string };

type Envelope = { success: boolean; data: { tokenHash: string } | null; error: string | null };

/**
 * A saved session is used as is. Without one, Telegram's signed launch data is traded for a one-time token
 * (miniapp-auth), and the token for a session. The server accepts each launch once, so the trade runs once
 * per page load even when React mounts twice.
 */
async function signIn(): Promise<SessionState> {
  const { data } = await supabase.auth.getSession();
  if (data.session) return { status: 'ready' };
  const initData = launchData();
  if (!initData) return { status: 'outside' };

  const { data: reply, error } = await supabase.functions.invoke<Envelope>('miniapp-auth', { body: { initData } });
  const tokenHash = reply?.data?.tokenHash;
  if (error || !tokenHash) return { status: 'failed', message: 'Telegram не подтвердил вход. Закрой приложение и открой заново из бота.' };

  const { error: otpError } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: 'email' });
  if (otpError) return { status: 'failed', message: 'Вход не прошёл. Закрой приложение и открой заново из бота.' };
  return { status: 'ready' };
}

let pending: Promise<SessionState> | null = null;

export function useLifeSession(): SessionState {
  const [state, setState] = useState<SessionState>({ status: 'loading' });
  useEffect(() => {
    let live = true;
    pending ??= signIn().catch((): SessionState => ({ status: 'failed', message: 'Нет связи с сервером. Проверь интернет и открой заново.' }));
    pending.then((next) => { if (live) setState(next); });
    return () => { live = false; };
  }, []);
  return state;
}

/** Tests only: forget the sign-in of the previous test. */
export function resetSessionForTests(): void {
  pending = null;
}
