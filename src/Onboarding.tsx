import React, { useState } from 'react';
import { ArrowRight, ChevronRight, Download, Menu, Monitor, Share, Smartphone } from 'lucide-react';
import { accounts, redeem, type Account } from './local';
import { cloudEnabled } from './cloud';
import { Button } from './ui';
export function Setup({ onDone }: { onDone: () => void }) {
  const [device, setDevice] = useState('');
  const [step, setStep] = useState(0);
  const steps =
    device === 'iPhone'
      ? [
          ['Open in Safari', 'If the link opened in another app, open it in Safari.'],
          ['Tap Share', 'Find the share icon in the browser.'],
          ['Add to Home Screen', 'Scroll to Add to Home Screen and tap Add.'],
        ]
      : device === 'Android'
        ? [
            ['Open in Chrome', 'Use Chrome to open the invitation.'],
            ['Open the menu', 'Tap the three-dot menu at the top right.'],
            ['Install Zaban', 'Choose Install app or Add to Home screen.'],
          ]
        : [
            ['Open your browser', 'Use a current browser.'],
            ['Install if available', 'Look for the install icon in the address bar.'],
            ['Launch Zaban', 'Open from your applications or bookmark the page.'],
          ];
  return (
    <div className="setup">
      <div className="brand">
        <div className="logo">Z</div>
        <div>
          Zaban <small lang="fa">زبان</small>
        </div>
      </div>
      <div className="setup-main">
        <p className="eyebrow">WELCOME TO ZABAN</p>
        <h1>
          Make Persian
          <br />
          part of your day.
        </h1>
        <p>Build confidence in the language you know — one word, one conversation, one day at a time.</p>
        {!device ? (
          <>
            <h3>Which device are you using?</h3>
            <div className="device-grid">
              {['iPhone', 'Android', 'Desktop'].map((x) => (
                <button
                  onClick={() => {
                    setDevice(x);
                    setStep(0);
                  }}
                  key={x}
                >
                  {x === 'Desktop' ? <Monitor /> : <Smartphone />}
                  {x}
                  <ChevronRight size={17} />
                </button>
              ))}
            </div>
            <Button secondary onClick={onDone}>
              Skip setup and continue <ArrowRight size={17} />
            </Button>
          </>
        ) : (
          <>
            <div className="phone-demo">
              <div className="phone-bar" />
              <div className="animated-control">
                {step === 0 ? (
                  <Smartphone size={50} />
                ) : step === 1 ? (
                  device === 'iPhone' ? (
                    <Share size={50} />
                  ) : (
                    <Menu size={50} />
                  )
                ) : (
                  <Download size={50} />
                )}
              </div>
              <strong>{steps[step][0]}</strong>
              <p>{steps[step][1]}</p>
              <div className="dots">
                {steps.map((_, i) => (
                  <i key={i} className={i === step ? 'selected' : ''} />
                ))}
              </div>
            </div>
            <Button onClick={() => (step === 2 ? onDone() : setStep(step + 1))}>
              {step === 2 ? 'Continue to sign in' : 'Next'} <ArrowRight size={17} />
            </Button>
            <Button
              secondary
              onClick={() => {
                if (step) setStep(step - 1);
                else setDevice('');
              }}
            >
              Back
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
