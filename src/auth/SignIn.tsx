import { useState, type FormEvent } from 'react';
import { supabase } from '../lib/supabase';

type Step = 'email' | 'code' | 'linkSent';
type Status = { kind: 'idle' } | { kind: 'busy' } | { kind: 'error'; message: string };

const CODE_LENGTH = 6;
const SEND_FAILED = 'Could not send the code. Try again in a minute.';
const WRONG_CODE = 'That code did not work. Check it or ask for a new one.';
const LINK_FAILED = 'Could not send the link. Check the address and try again.';

/**
 * Sign-in by a code the bot sends to Telegram. A code works inside the app on the
 * home screen, where an email link would open in the browser instead.
 */
export function SignIn() {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<Step>('email');
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const busy = status.kind === 'busy';

  async function askCode(e: FormEvent) {
    e.preventDefault();
    setStatus({ kind: 'busy' });
    const { error } = await supabase.functions.invoke('login-code', { body: { email: email.trim() } });
    if (error) {
      console.error('login code failed', error);
      setStatus({ kind: 'error', message: SEND_FAILED });
      return;
    }
    setStatus({ kind: 'idle' });
    setStep('code');
  }

  async function verify(e: FormEvent) {
    e.preventDefault();
    setStatus({ kind: 'busy' });
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' });
    if (error) {
      console.error('code check failed', error);
      setStatus({ kind: 'error', message: WRONG_CODE });
      return;
    }
    setStatus({ kind: 'idle' });
  }

  async function sendLink() {
    setStatus({ kind: 'busy' });
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: window.location.origin + import.meta.env.BASE_URL, shouldCreateUser: false },
    });
    if (error) {
      console.error('sign-in link failed', error);
      setStatus({ kind: 'error', message: LINK_FAILED });
      return;
    }
    setStatus({ kind: 'idle' });
    setStep('linkSent');
  }

  function restart() {
    setCode('');
    setStatus({ kind: 'idle' });
    setStep('email');
  }

  return (
    <main className="signin">
      <p className="signin__mark">T-MINUS</p>
      <h1 className="signin__title">Launch control.</h1>
      {step === 'email' && (
        <>
          <form onSubmit={askCode} className="signin__form">
            <label htmlFor="email" className="sr-only">Email</label>
            <input id="email" type="email" required autoComplete="email" placeholder="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            <button type="submit" disabled={busy}>{busy ? 'Sending' : 'Code in Telegram'}</button>
          </form>
          <button type="button" className="signin__alt" disabled={busy || !email.trim()} onClick={sendLink}>Email me a link instead</button>
        </>
      )}
      {step === 'code' && (
        <>
          <p className="signin__note">The bot sent a code to Telegram.</p>
          <form onSubmit={verify} className="signin__form">
            <label htmlFor="code" className="sr-only">Code</label>
            <input
              id="code" required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]*"
              maxLength={CODE_LENGTH} placeholder="code" value={code} onChange={(e) => setCode(e.target.value)}
            />
            <button type="submit" disabled={busy || code.trim().length !== CODE_LENGTH}>{busy ? 'Checking' : 'Sign in'}</button>
          </form>
          <button type="button" className="signin__alt" onClick={restart}>No code? Start over</button>
        </>
      )}
      {step === 'linkSent' && <p className="signin__note">Link sent. Open it on this device.</p>}
      {status.kind === 'error' && <p className="signin__error" role="alert">{status.message}</p>}
    </main>
  );
}
