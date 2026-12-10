import { useState, type FormEvent } from 'react';
import { useT } from '../i18n';
import { LangSwitch } from '../i18n/LangSwitch';
import { supabase } from '../lib/supabase';

type Step = 'email' | 'code' | 'linkSent';
type ErrorKey = 'signSendFailed' | 'signWrongCode' | 'signLinkFailed';
type Status = { kind: 'idle' } | { kind: 'busy' } | { kind: 'error'; message: ErrorKey };

const CODE_LENGTH = 6;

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
  const t = useT();

  async function askCode(e: FormEvent) {
    e.preventDefault();
    setStatus({ kind: 'busy' });
    const { error } = await supabase.functions.invoke('login-code', { body: { email: email.trim() } });
    if (error) {
      console.error('login code failed', error);
      setStatus({ kind: 'error', message: 'signSendFailed' });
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
      setStatus({ kind: 'error', message: 'signWrongCode' });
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
      setStatus({ kind: 'error', message: 'signLinkFailed' });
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
      <div className="signin__top">
        <p className="signin__mark">T-MINUS</p>
        <LangSwitch />
      </div>
      <h1 className="signin__title">{t.signTitle}</h1>
      {step === 'email' && (
        <>
          <form onSubmit={askCode} className="signin__form">
            <label htmlFor="email" className="sr-only">{t.signEmail}</label>
            <input id="email" type="email" required autoComplete="email" placeholder={t.signEmailPlaceholder} value={email} onChange={(e) => setEmail(e.target.value)} />
            <button type="submit" disabled={busy}>{busy ? t.signSending : t.signCodeButton}</button>
          </form>
          <button type="button" className="signin__alt" disabled={busy || !email.trim()} onClick={sendLink}>{t.signLinkInstead}</button>
        </>
      )}
      {step === 'code' && (
        <>
          <p className="signin__note">{t.signCodeSent}</p>
          <form onSubmit={verify} className="signin__form">
            <label htmlFor="code" className="sr-only">{t.signCode}</label>
            <input
              id="code" required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]*"
              maxLength={CODE_LENGTH} placeholder={t.signCodePlaceholder} value={code} onChange={(e) => setCode(e.target.value)}
            />
            <button type="submit" disabled={busy || code.trim().length !== CODE_LENGTH}>{busy ? t.signChecking : t.signIn}</button>
          </form>
          <button type="button" className="signin__alt" onClick={restart}>{t.signRestart}</button>
        </>
      )}
      {step === 'linkSent' && <p className="signin__note">{t.signLinkSent}</p>}
      {status.kind === 'error' && <p className="signin__error" role="alert">{t[status.message]}</p>}
    </main>
  );
}
