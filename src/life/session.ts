import { useEffect, useState } from 'react';
import { isAuthRetryableFetchError } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { launchData } from './telegram';

export type SessionState =
  | { status: 'loading' }
  | { status: 'ready' }
  | { status: 'outside' }
  /** The network did not answer. It is tried again by itself. */
  | { status: 'offline' }
  | { status: 'failed'; message: string };

type Envelope = { success: boolean; data: { tokenHash: string } | null; error: string | null };

/**
 * A saved session is used as is. Without one, Telegram's signed launch data is traded for a one-time token
 * (miniapp-auth), and the token for a session. The server accepts each launch once, so the trade runs once
 * per page load even when React mounts twice. Throws when there is no network.
 */
async function signIn(): Promise<SessionState> {
  const { data, error: unread } = await supabase.auth.getSession();
  if (data.session) return { status: 'ready' };
  if (isAuthRetryableFetchError(unread)) throw unread;
  await window.telegramReady;
  const initData = launchData();
  if (!initData) return { status: 'outside' };

  const { data: reply, error } = await supabase.functions.invoke<Envelope>('miniapp-auth', { body: { initData } });
  if (error?.name === 'FunctionsFetchError') throw error;
  const tokenHash = reply?.data?.tokenHash;
  if (error || !tokenHash) return { status: 'failed', message: 'Telegram не подтвердил вход. Закрой приложение и открой заново из бота.' };

  const { error: otpError } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: 'email' });
  if (isAuthRetryableFetchError(otpError)) throw otpError;
  if (otpError) return { status: 'failed', message: 'Вход не прошёл. Закрой приложение и открой заново из бота.' };
  return { status: 'ready' };
}

const AGAIN_MS = 15_000;
let pending: Promise<SessionState> | null = null;
let signedIn = false;
/** Rows asked for before signing in come back empty, and would wipe what the screens remember. */
export const isSignedIn = (): boolean => signedIn;

export function useLifeSession(): SessionState {
  const [state, setState] = useState<SessionState>({ status: 'loading' });
  useEffect(() => {
    let live = true, timer = 0;
    const enter = async () => {
      clearTimeout(timer);
      pending ??= signIn().catch((): SessionState => ({ status: 'offline' }));
      const next = await pending;
      signedIn = next.status === 'ready';
      if (!live) return;
      setState(next);
      if (next.status !== 'offline') return;
      pending = null;
      timer = window.setTimeout(enter, AGAIN_MS);
    };
    const back = () => { if (!signedIn && !pending) void enter(); };
    void enter();
    window.addEventListener('online', back);
    return () => { live = false; clearTimeout(timer); window.removeEventListener('online', back); };
  }, []);
  return state;
}

/** Tests only: forget the sign-in of the previous test. */
export function resetSessionForTests(): void {
  pending = null;
  signedIn = false;
}
