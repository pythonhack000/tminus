import { useState, type FormEvent } from 'react';
import { supabase } from '../lib/supabase';

type State = { kind: 'idle' } | { kind: 'sending' } | { kind: 'sent' } | { kind: 'error'; message: string };

export function SignIn() {
  const [email, setEmail] = useState('');
  const [state, setState] = useState<State>({ kind: 'idle' });

  async function submit(e: FormEvent) {
    e.preventDefault();
    setState({ kind: 'sending' });
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: window.location.origin + import.meta.env.BASE_URL, shouldCreateUser: false },
    });
    setState(error ? { kind: 'error', message: 'Could not send the link. Check the address and try again.' } : { kind: 'sent' });
    if (error) console.error('sign-in failed', error);
  }

  return (
    <main className="signin">
      <p className="signin__mark">T-MINUS</p>
      <h1 className="signin__title">Launch control.</h1>
      {state.kind === 'sent' ? (
        <p className="signin__note">Link sent. Open it on this device.</p>
      ) : (
        <form onSubmit={submit} className="signin__form">
          <label htmlFor="email" className="sr-only">Email</label>
          <input id="email" type="email" required autoComplete="email" placeholder="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <button type="submit" disabled={state.kind === 'sending'}>{state.kind === 'sending' ? 'Sending' : 'Send link'}</button>
        </form>
      )}
      {state.kind === 'error' && <p className="signin__error" role="alert">{state.message}</p>}
    </main>
  );
}
