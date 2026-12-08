import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const auth = vi.hoisted(() => ({
  invoke: vi.fn(),
  verifyOtp: vi.fn(),
  signInWithOtp: vi.fn(),
}));

vi.mock('../lib/supabase', () => ({
  supabase: {
    functions: { invoke: auth.invoke },
    auth: { verifyOtp: auth.verifyOtp, signInWithOtp: auth.signInWithOtp },
  },
}));

import { SignIn } from './SignIn';

const typeEmail = () => fireEvent.change(screen.getByPlaceholderText('email'), { target: { value: ' me@example.com ' } });

describe('SignIn', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('asks the bot for a code, then signs in with it', async () => {
    auth.invoke.mockResolvedValue({ data: { ok: true }, error: null });
    auth.verifyOtp.mockResolvedValue({ data: {}, error: null });
    render(<SignIn />);

    typeEmail();
    fireEvent.click(screen.getByRole('button', { name: 'Code in Telegram' }));
    expect(await screen.findByText('The bot sent a code to Telegram.')).toBeInTheDocument();
    expect(auth.invoke).toHaveBeenCalledWith('login-code', { body: { email: 'me@example.com' } });

    fireEvent.change(screen.getByPlaceholderText('code'), { target: { value: '482913' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    await vi.waitFor(() =>
      expect(auth.verifyOtp).toHaveBeenCalledWith({ email: 'me@example.com', token: '482913', type: 'email' }),
    );
  });

  it('keeps Sign in disabled until the code has six digits', async () => {
    auth.invoke.mockResolvedValue({ data: { ok: true }, error: null });
    render(<SignIn />);
    typeEmail();
    fireEvent.click(screen.getByRole('button', { name: 'Code in Telegram' }));
    await screen.findByPlaceholderText('code');

    fireEvent.change(screen.getByPlaceholderText('code'), { target: { value: '4829' } });
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeDisabled();
  });

  it('says so when the code is wrong', async () => {
    auth.invoke.mockResolvedValue({ data: { ok: true }, error: null });
    auth.verifyOtp.mockResolvedValue({ data: {}, error: new Error('Token has expired or is invalid') });
    render(<SignIn />);
    typeEmail();
    fireEvent.click(screen.getByRole('button', { name: 'Code in Telegram' }));
    fireEvent.change(await screen.findByPlaceholderText('code'), { target: { value: '000000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('That code did not work');
  });

  it('stays on the email step when the code cannot be sent', async () => {
    auth.invoke.mockResolvedValue({ data: null, error: new Error('502') });
    render(<SignIn />);
    typeEmail();
    fireEvent.click(screen.getByRole('button', { name: 'Code in Telegram' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not send the code');
    expect(screen.getByPlaceholderText('email')).toBeInTheDocument();
  });

  it('still sends an email link when asked', async () => {
    auth.signInWithOtp.mockResolvedValue({ error: null });
    render(<SignIn />);
    typeEmail();
    fireEvent.click(screen.getByRole('button', { name: 'Email me a link instead' }));

    expect(await screen.findByText('Link sent. Open it on this device.')).toBeInTheDocument();
    expect(auth.signInWithOtp).toHaveBeenCalledWith(expect.objectContaining({ email: 'me@example.com' }));
  });
});
