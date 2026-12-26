import { useState } from 'react';
import { supabase } from './cloud';
import { ZabanLogo } from './ui';

export function PasswordResetRequest({ signedIn, onBack }: { signedIn: boolean; onBack: () => void }) {
  const [email, setEmail] = useState('');
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  async function sendResetLink() {
    setSending(true);
    setMessage('');
    setError('');
    try {
      const redirectTo = new URL(import.meta.env.BASE_URL, window.location.href).href;
      const { error } = await supabase!.auth.resetPasswordForEmail(email.trim(), { redirectTo });
      if (error) throw error;
      setMessage('If that email belongs to a Zaban account, you’ll receive a link to reset your password.');
    } catch {
      setError('We couldn’t send a reset link right now. Please try again in a minute.');
    } finally {
      setSending(false);
    }
  }
  return (
    <div className="setup">
      <div className="brand">
        <ZabanLogo />
        <div>
          Zaban <small lang="fa">زبان</small>
        </div>
      </div>
      <div className="setup-main">
        <h1>Reset Your Password</h1>
        <p>Enter the email address you use for Zaban.</p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!sending) void sendResetLink();
          }}
        >
          <label>
            Email
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>
          <button className="primary" disabled={sending}>
            {sending ? 'Sending…' : 'Send Reset Link'}
          </button>
        </form>
        {message && <p role="status">{message}</p>}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <a className="account-link" href="#" onClick={onBack}>
          {signedIn ? 'Back to Profile' : 'Back to Sign In'}
        </a>
      </div>
    </div>
  );
}
