import React, { useState } from 'react';
import { ArrowLeft, ChevronRight, Monitor, Smartphone } from 'lucide-react';
import { accounts, redeem, type Account } from './local';
import { cloudEnabled } from './cloud';
const installGuides: Record<string, string[]> = {
  iPhone: [
    'Open this page in Safari.',
    'Tap the Share icon (the square with an arrow pointing up).',
    'Scroll down and tap "Add to Home Screen".',
    'Tap "Add".',
    'Open Zaban from your Home Screen — the sign-in page appears.',
  ],
  Android: [
    'Open this page in Chrome.',
    'Tap the three-dot menu at the top right.',
    'Tap "Install app" (or "Add to Home screen").',
    'Tap "Install".',
    'Open Zaban from your Home Screen — the sign-in page appears.',
  ],
  Desktop: [
    'Use a current browser (Chrome, Edge, or Safari).',
    'Look for the install icon in the address bar and click it.',
    'Click "Install".',
    'Open Zaban from your applications — the sign-in page appears.',
  ],
};
export function Setup({ storageKey }: { storageKey: string }) {
  const [device, setDevice] = useState('');
  return (
    <div className="setup">
      <div className="brand">
        <div className="logo">Z</div>
        <div>
          Zaban <small lang="fa">زبان</small>
        </div>
      </div>
      <div className="setup-main">
        <h1>Make Persian part of your day.</h1>
        <p>Build confidence in the language you know — one word, one conversation, one day at a time.</p>
        {!device ? (
          <>
            <h3>Which device are you using?</h3>
            <div className="device-grid">
              {['iPhone', 'Android', 'Desktop'].map((x) => (
                <button
                  key={x}
                  onClick={() => {
                    setDevice(x);
                    try {
                      localStorage.setItem(storageKey, '1');
                    } catch {}
                  }}
                >
                  {x === 'Desktop' ? <Monitor /> : <Smartphone />}
                  {x}
                  <ChevronRight size={17} />
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <h3>{device === 'Desktop' ? 'Add Zaban to your computer' : 'Add Zaban to your Home Screen'}</h3>
            <ol className="steps">
              {installGuides[device].map((s, i) => (
                <li key={i}>
                  <span>{i + 1}</span>
                  {s}
                </li>
              ))}
            </ol>
            <button className="text-button" onClick={() => setDevice('')}>
              <ArrowLeft size={16} /> Choose a different device
            </button>
          </>
        )}
      </div>
      <small>
        {cloudEnabled ? 'Invitation-only' : 'Local development preview'} · Installation depends on your
        browser.
      </small>
    </div>
  );
}
export function Login({ onLogin }: { onLogin: (a: Account) => void }) {
  const [code, setCode] = useState(new URLSearchParams(location.search).get('invite') || '');
  const [err, setErr] = useState('');
  return (
    <div className="setup">
      <div className="brand">
        <div className="logo">Z</div>
        <div>
          Zaban <small lang="fa">زبان</small>
        </div>
      </div>
      <div className="setup-main">
        <h1>Welcome back.</h1>
        <p>Choose a synthetic account to explore the app, or redeem a locally created invitation.</p>
        <div className="notice">
          Local preview only. These accounts are not secure authentication and progress lives in this browser.
        </div>
        {accounts()
          .filter((a) => a.status === 'active')
          .map((a) => (
            <button className="account-choice" key={a.id} onClick={() => onLogin(a)}>
              <div className="avatar">{a.name[0]}</div>
              <div>
                <strong>{a.name}</strong>
                <small>{a.role === 'admin' ? 'Owner preview' : 'Learner preview'}</small>
              </div>
              <ChevronRight />
            </button>
          ))}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const a = redeem(code.trim());
            a ? onLogin(a) : setErr('Invalid, suspended or already used invitation.');
          }}
        >
          <label>
            Invitation code
            <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Paste code" />
          </label>
          <button className="primary" disabled={!code}>
            Redeem invitation
          </button>
        </form>
        {err && <p className="error">{err}</p>}
      </div>
    </div>
  );
}
