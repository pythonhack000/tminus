import { render, screen } from '@testing-library/react';

const sb = vi.hoisted(() => ({ getSession: vi.fn(), invoke: vi.fn(), verifyOtp: vi.fn() }));

vi.mock('../lib/supabase', () => ({
  supabase: {
    functions: { invoke: sb.invoke },
    auth: { getSession: sb.getSession, verifyOtp: sb.verifyOtp },
  },
}));

import { AuthRetryableFetchError } from '@supabase/supabase-js';
import { isSignedIn, resetSessionForTests, useLifeSession } from './session';

function Probe() {
  const state = useLifeSession();
  return <p>{state.status}{state.status === 'failed' && `: ${state.message}`}</p>;
}

const launchFromTelegram = (initData: string) => {
  window.Telegram = { WebApp: { initData } as NonNullable<Window['Telegram']>['WebApp'] };
};

describe('useLifeSession', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetSessionForTests();
    delete window.Telegram;
    sb.getSession.mockResolvedValue({ data: { session: null } });
  });

  it('keeps a saved session without asking the server', async () => {
    sb.getSession.mockResolvedValue({ data: { session: { access_token: 'x' } } });
    render(<Probe />);
    expect(await screen.findByText('ready')).toBeInTheDocument();
    expect(sb.invoke).not.toHaveBeenCalled();
  });

  it('trades Telegram launch data for a session once, even when React mounts twice', async () => {
    launchFromTelegram('query_id=1&hash=abc');
    sb.invoke.mockResolvedValue({ data: { success: true, data: { tokenHash: 'th' }, error: null }, error: null });
    sb.verifyOtp.mockResolvedValue({ data: {}, error: null });
    render(<><Probe /><Probe /></>);
    expect(await screen.findAllByText('ready')).toHaveLength(2);
    expect(sb.invoke).toHaveBeenCalledTimes(1);
    expect(sb.invoke).toHaveBeenCalledWith('miniapp-auth', { body: { initData: 'query_id=1&hash=abc' } });
    expect(sb.verifyOtp).toHaveBeenCalledWith({ token_hash: 'th', type: 'email' });
  });

  it('says where to open it when it is not inside Telegram', async () => {
    render(<Probe />);
    expect(await screen.findByText('outside')).toBeInTheDocument();
  });

  it('tells him to reopen when Telegram is not trusted', async () => {
    launchFromTelegram('query_id=1&hash=forged');
    sb.invoke.mockResolvedValue({ data: null, error: new Error('403') });
    render(<Probe />);
    expect(await screen.findByText(/failed: .*открой заново из бота/)).toBeInTheDocument();
    expect(sb.verifyOtp).not.toHaveBeenCalled();
  });

  it('waits for the network and comes in by itself when it is back', async () => {
    sb.getSession.mockResolvedValueOnce({ data: { session: null }, error: new AuthRetryableFetchError('Failed to fetch', 0) });
    render(<Probe />);
    expect(await screen.findByText('offline')).toBeInTheDocument();
    expect(isSignedIn()).toBe(false);
    sb.getSession.mockResolvedValue({ data: { session: { access_token: 'x' } } });
    window.dispatchEvent(new Event('online'));
    expect(await screen.findByText('ready')).toBeInTheDocument();
    expect(isSignedIn()).toBe(true);
  });

  it('does not blame Telegram for a dead network', async () => {
    launchFromTelegram('query_id=1&hash=abc');
    sb.invoke.mockResolvedValue({ data: null, error: Object.assign(new Error('Failed to send a request'), { name: 'FunctionsFetchError' }) });
    render(<Probe />);
    expect(await screen.findByText('offline')).toBeInTheDocument();
  });
});
