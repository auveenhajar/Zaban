import React, { useEffect, useState } from 'react';
import { ArrowLeft, ChevronRight, Download, Menu, Plus, Share, Smartphone } from 'lucide-react';
import { accounts, redeem, type Account } from './local';
import { cloudEnabled } from './cloud';
import { Button } from './ui';

type Device = 'iPhone' | 'Android';
type InstallPrompt = { prompt: () => Promise<void>; userChoice: Promise<unknown> };

const homeScreenArt = (
  <div className="mock-app">
    <span className="logo">Z</span>
  </div>
);

const guides: Record<Device, { text: string; art: React.ReactNode }[]> = {
  iPhone: [
    { text: 'Tap Share.', art: <Share size={40} /> },
    { text: 'Tap "Add to Home Screen".', art: <Plus size={40} /> },
    {
      text: 'Tap "Add" in the top right.',
      art: (
        <div className="mock-bar">
          <span>Add</span>
        </div>
      ),
    },
    { text: 'Open Zaban from your Home Screen.', art: homeScreenArt },
  ],
  Android: [
    { text: 'Tap the menu (three dots, top right).', art: <Menu size={40} /> },
    { text: 'Tap "Install app".', art: <Download size={40} /> },
    { text: 'Open Zaban from your Home Screen.', art: homeScreenArt },
  ],
};

export function Setup({ storageKey }: { storageKey: string }) {
  const [device, setDevice] = useState<Device | ''>('');
  const [installPrompt, setInstallPrompt] = useState<InstallPrompt | null>(null);
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as unknown as InstallPrompt);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);
  async function installNow() {
    if (!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice.catch(() => {});
    setInstallPrompt(null);
  }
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
              {(['iPhone', 'Android'] as Device[]).map((x) => (
                <button
                  key={x}
                  onClick={() => {
                    setDevice(x);
                    try {
                      localStorage.setItem(storageKey, '1');
                    } catch {}
                  }}
                >
                  <Smartphone />
                  {x}
                  <ChevronRight size={17} />
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <h3>Add Zaban to your Home Screen</h3>
            {device === 'Android' && installPrompt ? (
              <Button onClick={() => void installNow()}>Install Zaban now</Button>
            ) : (
              <ol className="steps">
                {guides[device].map((s, i) => (
                  <li key={i}>
                    <div className="step-head">
                      <span className="step-num">{i + 1}</span>
                      <strong>{s.text}</strong>
                    </div>
                    <div className="step-art">{s.art}</div>
                  </li>
                ))}
              </ol>
            )}
            <Button onClick={() => setDevice('')}>
              <ArrowLeft size={16} /> Choose a different device
            </Button>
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
