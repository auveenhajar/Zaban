import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Brain,
  Mic,
  Headphones,
  Home,
  Route,
  User,
  Settings,
  Flame,
  Snowflake,
  Gem,
  ArrowRight,
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronRight,
  Plus,
  Volume2,
  Menu,
  Smartphone,
  Monitor,
  Share,
  Download,
  Bell,
  Flag,
  LogOut,
  Newspaper,
  Lock,
  Search,
  CheckCircle2,
  Sparkles,
  Target,
  BookMarked,
  BarChart3,
  Users,
  X,
  Play,
} from 'lucide-react';
import { readingForDay, readingLevels, type DailyReadings } from './content';
import {
  fresh,
  record,
  complete,
  streak,
  isReminderTime,
  LATEST_REMINDER_TIME,
  due,
  mastery,
  nextLesson,
  reviewExercises,
  matches,
  modalities,
  dateKey,
  shiftDay,
  type State,
  type Prefs,
} from './engine';
import { accounts, active, loadState, saveState, saveAccounts, redeem, invite, type Account } from './local';
import {
  planDaily,
  placementPlan,
  placementScores,
  beginPlan,
  advancePlan,
  type PlannedPractice,
  type Result,
} from './planner';
import { initialAuthLink, supabase, cloudCall, type CloudState, type CloudProfile } from './cloud';
import type { Session } from '@supabase/supabase-js';
import { Setup, Login } from './Onboarding';
import { Runner } from './Runner';
import { label, nav, id, fa, say, Button, urlBase64ToUint8Array, isInstalled, formatTime12 } from './ui';

const forgotPasswordHash = '#forgot-password';
const forgotPasswordLink = (
  <a className="account-link" href={forgotPasswordHash}>
    Forgot Password?
  </a>
);

function PasswordResetRequest({ signedIn, onBack }: { signedIn: boolean; onBack: () => void }) {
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
        <div className="logo">Z</div>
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

function ProfileSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details className="profile-section">
      <summary>
        {title}
        <ChevronDown size={18} aria-hidden="true" />
      </summary>
      <div className="profile-section-body">{children}</div>
    </details>
  );
}

export function CloudApp() {
  const [auth, setAuth] = useState<Session | null>(null),
    [ready, setReady] = useState(false),
    [cloud, setCloud] = useState<CloudState | null>(null),
    [error, setError] = useState(''),
    [email, setEmail] = useState(''),
    [password, setPassword] = useState(''),
    [newPassword, setNewPassword] = useState(''),
    [setup, setSetup] = useState(isInstalled() || !!localStorage.getItem('zaban-cloud-install-v1')),
    [busy, setBusy] = useState(false),
    [runner, setRunner] = useState<PlannedPractice | null>(null),
    [tab, setTab] = useState('Home'),
    [word, setWord] = useState(''),
    [meaning, setMeaning] = useState(''),
    [inviteName, setInviteName] = useState(''),
    [inviteEmail, setInviteEmail] = useState(''),
    [inviteLink, setInviteLink] = useState(''),
    [people, setPeople] = useState<CloudProfile[]>([]),
    [openLevel, setOpenLevel] = useState(''),
    [revealedByLevel, setRevealedByLevel] = useState<Record<string, string>>({}),
    [readerNow, setReaderNow] = useState(() => new Date()),
    [dailyReadings, setDailyReadings] = useState<{ day: string; readings: DailyReadings | null } | null>(
      null,
    ),
    [readLog, setReadLog] = useState<{ day: string; levels: string[] }>(() => {
      try {
        const v = JSON.parse(localStorage.getItem('zaban-read') || '');
        if (v && typeof v.day === 'string' && Array.isArray(v.levels)) return v;
      } catch {}
      return { day: '', levels: [] };
    }),
    [adding, setAdding] = useState(false),
    [removing, setRemoving] = useState(''),
    [pushSubscribed, setPushSubscribed] = useState<boolean | null>(null),
    [reminderOpen, setReminderOpen] = useState(false),
    [timeDraft, setTimeDraft] = useState(''),
    [nameDraft, setNameDraft] = useState(''),
    [forgotPassword, setForgotPassword] = useState(() => location.hash === forgotPasswordHash),
    [invalidAuthLink, setInvalidAuthLink] = useState(false);
  const userId = useRef<string | null>(null);
  const [passwordSetup, setPasswordSetup] = useState<'invite' | 'recovery' | null>(null);
  useEffect(() => {
    if ('serviceWorker' in navigator && import.meta.env.PROD)
      navigator.serviceWorker.register('./sw.js').catch(() => {});
  }, []);
  useEffect(() => {
    function syncPasswordPage() {
      setForgotPassword(location.hash === forgotPasswordHash);
    }
    window.addEventListener('hashchange', syncPasswordPage);
    return () => window.removeEventListener('hashchange', syncPasswordPage);
  }, []);
  useEffect(() => {
    if (!supabase) {
      setReady(true);
      return;
    }
    let cancelled = false;
    const client = supabase;
    const sub = client.auth.onAuthStateChange((event, session) => {
      if (!cancelled) {
        if (event === 'PASSWORD_RECOVERY') setPasswordSetup('recovery');
        setAuth(session);
      }
    });
    void (async () => {
      const { error: linkError } = await client.auth.initialize();
      const { data } = await client.auth.getSession();
      if (!cancelled) {
        setAuth(data.session);
        const { type, hasToken, failed } = initialAuthLink;
        if (failed || (type && (!hasToken || !data.session || linkError))) {
          setInvalidAuthLink(true);
        } else if (type === 'invite' || type === 'recovery') {
          setPasswordSetup(type);
        }
        setReady(true);
      }
    })();
    return () => {
      cancelled = true;
      sub.data.subscription.unsubscribe();
    };
  }, []);
  useEffect(() => {
    if (!auth) {
      userId.current = null;
      setCloud(null);
      setRunner(null);
      return;
    }
    if (userId.current === auth.user.id) return;
    userId.current = auth.user.id;
    setCloud(null);
    setRunner(null);
    setTab('Home');
    let cancelled = false;
    cloudCall<CloudState>({ action: 'me', timezone: Intl.DateTimeFormat().resolvedOptions().timeZone })
      .then((v) => {
        if (!cancelled) setCloud(v);
      })
      .catch((e) => {
        if (!cancelled) setError(e.message);
      });
    return () => {
      cancelled = true;
    };
  }, [auth?.user.id]);
  async function command(body: Record<string, unknown>) {
    const next = await cloudCall<CloudState>(body);
    if (next.profile.id !== userId.current) throw new Error('Session changed. Sign in again.');
    setCloud(next);
    return next;
  }
  async function saveProfilePreference(
    body: { action: 'goal'; minutes: number } | { action: 'name'; faName: string },
  ) {
    setBusy(true);
    setError('');
    try {
      await command(body);
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  }
  async function refresh() {
    setBusy(true);
    setError('');
    try {
      await command({ action: 'me', timezone: Intl.DateTimeFormat().resolvedOptions().timeZone });
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  }
  async function startPractice() {
    setBusy(true);
    setError('');
    try {
      let next = await command({ action: 'start', session_id: id() });
      if (
        next.state.pendingSession?.generationNeeded &&
        next.ai?.configured &&
        (next.ai.budget_cents ?? 0) > 0
      ) {
        try {
          next = await command({ action: 'generate' });
        } catch {
          /* generation is optional and must never block practice */
        }
      }
      if (!next.state.pendingSession) throw new Error('No practice available');
      setRunner(next.state.pendingSession);
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  }
  async function finishPractice(sessionId: string, keep: boolean) {
    setError('');
    setBusy(true);
    try {
      await command({ action: 'finish', session_id: sessionId });
      setRunner(null);
      if (keep) {
        const n = await command({ action: 'start', session_id: id() });
        if (n.state.pendingSession) setRunner(n.state.pendingSession);
      }
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  }
  async function signOut() {
    if (supabase) await supabase.auth.signOut();
    setCloud(null);
    setRunner(null);
    setError('');
    setPassword('');
    setNewPassword('');
    setPasswordSetup(null);
  }
  async function signIn() {
    if (!supabase) return;
    setError('');
    setBusy(true);
    try {
      const { error: e } = await supabase.auth.signInWithPassword({ email, password });
      if (e) throw e;
      setPassword('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not sign in');
    } finally {
      setBusy(false);
    }
  }
  async function loadPeople() {
    try {
      const r = await cloudCall<{ accounts: CloudProfile[] }>({ action: 'accounts' });
      setPeople(r.accounts);
    } catch (e) {
      setError(String(e));
    }
  }
  // Legacy times at or after the cutoff need a new selection.
  useEffect(() => {
    if (!cloud) return;
    setTimeDraft(isReminderTime(cloud.state.prefs.time) ? cloud.state.prefs.time : '');
  }, [cloud?.profile.id]);
  useEffect(() => {
    setNameDraft(cloud?.state.prefs.faName || '');
  }, [cloud?.profile.id, cloud?.state.prefs.faName]);
  // Detect whether this device already has a push subscription.
  useEffect(() => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      setPushSubscribed(false);
      return;
    }
    navigator.serviceWorker.ready
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => setPushSubscribed(!!sub))
      .catch(() => setPushSubscribed(false));
  }, []);
  async function enablePush() {
    setError('');
    setBusy(true);
    try {
      if (!('serviceWorker' in navigator) || !('PushManager' in window))
        throw new Error('This browser does not support notifications.');
      if (!cloud?.push?.publicKey) throw new Error('Notifications are not configured yet.');
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') throw new Error('Notification permission was not granted.');
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(cloud.push.publicKey),
      });
      await cloudCall({ action: 'push_subscribe', subscription: subscription.toJSON() });
      setPushSubscribed(true);
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function disablePush() {
    setError('');
    setBusy(true);
    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        await cloudCall({ action: 'push_unsubscribe', endpoint: subscription.endpoint }).catch(() => {});
        await subscription.unsubscribe();
      }
      setPushSubscribed(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }
  async function saveReminders() {
    setBusy(true);
    setError('');
    try {
      await command({ action: 'reminders', time: timeDraft });
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    if (tab === 'Admin' && cloud?.profile.role === 'admin') void loadPeople();
  }, [tab, cloud?.profile.id]);
  const readingDay = cloud ? dateKey(readerNow, cloud.state.prefs.timezone) : '';
  useEffect(() => {
    if (tab !== 'Explore') return;
    const updateDay = () => setReaderNow(new Date());
    updateDay();
    const interval = window.setInterval(updateDay, 30_000);
    document.addEventListener('visibilitychange', updateDay);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', updateDay);
    };
  }, [tab]);
  useEffect(() => {
    if (tab !== 'Explore' || !readingDay) return;
    let active = true;
    void cloudCall<{ day: string; readings: DailyReadings | null }>({ action: 'daily_readings' })
      .then((result) => {
        if (active && result.day === readingDay) setDailyReadings(result);
      })
      .catch(() => {
        // Built-in readings stay available if the network or generation is unavailable.
      });
    return () => {
      active = false;
    };
  }, [tab, readingDay, cloud?.profile.id]);
  if (!supabase)
    return (
      <div className="setup">
        <h1>Zaban</h1>
        <p>Cloud configuration missing. No local account fallback is permitted.</p>
      </div>
    );
  if (!ready)
    return (
      <div className="setup">
        <h1>Opening Zaban…</h1>
      </div>
    );
  if (forgotPassword)
    return (
      <PasswordResetRequest
        signedIn={!!auth}
        onBack={() => {
          setInvalidAuthLink(false);
          setSetup(true);
          if (auth) setTab('Profile');
        }}
      />
    );
  if (invalidAuthLink)
    return (
      <div className="setup">
        <h1>This link is no longer valid.</h1>
        <p>Request a new password reset link to continue.</p>
        {forgotPasswordLink}
      </div>
    );
  if (auth && passwordSetup)
    return (
      <div className="setup">
        <div className="brand">
          <div className="logo">Z</div>
          <div>
            Zaban <small lang="fa">زبان</small>
          </div>
        </div>
        <div className="setup-main">
          <h1>{passwordSetup === 'recovery' ? 'Choose a New Password' : 'Choose your password.'}</h1>
          <p>
            {passwordSetup === 'recovery'
              ? 'Enter a new password for your Zaban account.'
              : 'Set a password before installing Zaban or signing in on another device.'}
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setBusy(true);
              setError('');
              void supabase!.auth
                .updateUser({ password: newPassword })
                .then(({ error: e }) => {
                  if (e) setError(e.message);
                  else {
                    setNewPassword('');
                    if (passwordSetup === 'recovery') setSetup(true);
                    setPasswordSetup(null);
                  }
                })
                .finally(() => setBusy(false));
            }}
          >
            <label>
              New password
              <input
                type="password"
                autoComplete="new-password"
                minLength={10}
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </label>
            <button className="primary" disabled={busy}>
              Save password and continue
            </button>
          </form>
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <Button secondary onClick={signOut}>
            Sign Out
          </Button>
        </div>
      </div>
    );
  if (!setup) return <Setup storageKey="zaban-cloud-install-v1" />;
  if (!auth)
    return (
      <div className="setup">
        <div className="brand">
          <div className="logo">Z</div>
          <div>
            Zaban <small lang="fa">زبان</small>
          </div>
        </div>
        <div className="setup-main">
          <h1>Welcome to Zaban.</h1>
          <p>Sign in with your invited account.</p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void signIn();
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
            <label>
              Password
              <input
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </label>
            <button className="primary" disabled={busy}>
              {busy ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
          {forgotPasswordLink}
          {error && <p className="error">{error}</p>}
        </div>
      </div>
    );
  if (!cloud)
    return (
      <div className="setup">
        <h1>{error ? 'Account access' : 'Loading your progress…'}</h1>
        {error && (
          <>
            <p className="error">{error}</p>
            <Button disabled={busy} onClick={refresh}>
              Retry
            </Button>
            <Button secondary onClick={signOut}>
              Sign Out
            </Button>
          </>
        )}
      </div>
    );
  const s = cloud.state,
    profile = cloud.profile,
    today = dateKey(new Date(), s.prefs.timezone),
    minutes = s.activity[today] || 0;
  const readToday = readLog.day === readingDay ? readLog.levels : [];
  const markRead = (level: string) => {
    const next = { day: readingDay, levels: [...new Set([...readToday, level])] };
    setReadLog(next);
    try {
      localStorage.setItem('zaban-read', JSON.stringify(next));
    } catch {}
  };
  const validReminderTime = isReminderTime(timeDraft);
  if (runner)
    return (
      <>
        <Runner
          key={runner.sessionId}
          data={runner}
          onClose={() => {
            setRunner(null);
            void refresh();
          }}
          onAttempt={async (e, a, c, h, attemptId, result, elapsed, meta) => {
            await command({
              action: 'answer',
              session_id: runner.sessionId,
              exercise_id: e.id,
              attempt_id: attemptId,
              response: a,
              skip: meta.skip,
              revealed: meta.revealed,
              played: meta.played,
              self_correct: meta.self,
              elapsed_ms: elapsed,
            });
          }}
          onFlag={(e) => {
            void command({ action: 'flag', exercise_id: e.id }).catch((err) => setError(String(err)));
          }}
          onFinish={(sid, _m, _r, k) => {
            if (!busy) void finishPractice(sid, k);
          }}
        />
        {error && (
          <div className="toast" role="alert">
            {error}
          </div>
        )}
      </>
    );
  return (
    <div className="app">
      <aside>
        <div className="brand">
          <div className="logo">Z</div>
          <div>
            Zaban <small lang="fa">زبان</small>
          </div>
        </div>
        <nav>
          {nav
            .filter(([n]) => n !== 'Learn')
            .map(([n, I]) => (
              <button key={n} className={tab === n ? 'active' : ''} onClick={() => setTab(n)}>
                <I />
                {n}
              </button>
            ))}
        </nav>
        {profile.role === 'admin' && (
          <button className="admin-nav" onClick={() => setTab('Admin')}>
            <Settings />
            Admin
          </button>
        )}
        <div className="sidebar-bottom">
          <div className="account-row">
            <div className="avatar">{profile.name[0]}</div>
            <div>
              <strong>{profile.name}</strong>
            </div>
          </div>
          <button className="signout-button" onClick={signOut}>
            <LogOut size={18} /> Sign Out
          </button>
        </div>
      </aside>
      <main>
        <header>
          <div className="mobile-brand">
            <div className="logo">Z</div>Zaban
          </div>
          <div className="header-title">{tab}</div>
          <div className="stats">
            <span>
              <Flame color="#c87132" />
              {streak(s)}
            </span>
            <span>
              <Snowflake color="#4997b9" />
              {s.freezes}
            </span>
            <span>
              <Gem color="#8873b9" />
              {s.gems}
            </span>
          </div>
        </header>
        {error && (
          <div className="notice" role="alert">
            {error} <button onClick={refresh}>Refresh</button>
          </div>
        )}
        {tab === 'Home' && (
          <>
            <div className="greeting">
              <div className="greeting-text">
                <h1 dir="rtl" lang="fa">
                  سلام، {s.prefs.faName || profile.name}!
                </h1>
              </div>
            </div>
            <div className="streak-bar">
              <Flame color="#c87132" />
              <strong>
                {streak(s)} day{streak(s) === 1 ? '' : 's'} in a row
              </strong>
              <span>
                {s.freezes} freezes · {s.gems} gems
              </span>
            </div>
            <section className="daily">
              <div>
                <p className="eyebrow">DAILY GOAL</p>
                <h2>
                  {minutes} / {s.prefs.goal} min
                </h2>
                <div className="bar">
                  <i style={{ width: Math.min(100, (minutes / s.prefs.goal) * 100) + '%' }} />
                </div>
              </div>
            </section>
            <div className="hero">
              <div className="hero-content">
                <p className="eyebrow">{s.onboarded ? 'DAILY PLAN' : 'PLACEMENT CHECK'}</p>
                <h2>{s.onboarded ? "Today's Persian" : 'Find your starting point'}</h2>
                <p>One session, selected from your own skills, memory and history.</p>
                <Button disabled={busy} onClick={startPractice}>
                  {s.pendingSession
                    ? 'Resume practice'
                    : !s.onboarded
                      ? 'Start placement'
                      : "Start today's practice"}{' '}
                  <ArrowRight />
                </Button>
              </div>
              <div className="hero-art" lang="fa" dir="rtl">
                <span>زبان</span>
                <i>ب</i>
                <b>آ</b>
                <em>ی</em>
              </div>
            </div>
          </>
        )}
        {tab === 'Review' && (
          <>
            <h1>Your Words</h1>
            <p>
              Forgot a word in conversation recently? Type it in English and Zaban creates the Persian
              flashcard for you. It joins today's practice and comes back through spaced repetition until it
              sticks.
            </p>
            <form
              className="inline-form stack"
              onSubmit={(e) => {
                e.preventDefault();
                const en = meaning.trim();
                if (!en) return;
                setAdding(true);
                setError('');
                void command({ action: 'lookup', en })
                  .then(() => setMeaning(''))
                  .catch((x) => setError(String(x)))
                  .finally(() => setAdding(false));
              }}
            >
              <input
                placeholder="English word"
                value={meaning}
                onChange={(e) => setMeaning(e.target.value)}
              />
              <button className="primary" disabled={adding || !meaning.trim()}>
                {adding ? 'Adding…' : 'Add with AI'}
              </button>
            </form>
            <h2>Your Library</h2>
            {s.words.length ? (
              s.words.map((w) => (
                <div className="word-row" key={w.fa}>
                  <span className="word-en">{w.en}</span>
                  {fa(w.fa)}
                  <button
                    className="icon-button"
                    aria-label={'Remove ' + w.en}
                    disabled={removing === w.fa}
                    onClick={() => {
                      setRemoving(w.fa);
                      setError('');
                      void command({ action: 'word_remove', fa: w.fa })
                        .catch((x) => setError(String(x)))
                        .finally(() => setRemoving(''));
                    }}
                  >
                    −
                  </button>
                </div>
              ))
            ) : (
              <p className="muted">No words yet. Add one above.</p>
            )}
          </>
        )}
        {tab === 'Explore' && (
          <>
            <h1>Read Persian</h1>
            <p className="muted">A short text for each level, refreshed every day.</p>
            <div className="daily-reader">
              {readingLevels.map((lvl) => {
                const r =
                  (dailyReadings?.day === readingDay && dailyReadings.readings?.[lvl]) ||
                  readingForDay(lvl, readingDay);
                const passageKey = `${readingDay}:${r.text}`;
                const open = openLevel === lvl;
                const done = readToday.includes(lvl);
                return (
                  <div className={`reader-item ${open ? 'open' : ''}`} key={lvl}>
                    <button
                      className="reader-head"
                      aria-expanded={open}
                      aria-controls={`reading-${lvl}`}
                      onClick={() => setOpenLevel(open ? '' : lvl)}
                    >
                      <span>{lvl}</span>
                      {done && <Check size={18} className="reader-done" />}
                      <ChevronRight size={18} className={open ? 'rot' : ''} />
                    </button>
                    {open && (
                      <div className="reader-body" id={`reading-${lvl}`}>
                        <p className="reading-text" dir="rtl" lang="fa">
                          {r.text}
                        </p>
                        {revealedByLevel[lvl] === passageKey ? (
                          <p className="translation">{r.translation}</p>
                        ) : (
                          <Button
                            onClick={() => {
                              setRevealedByLevel((x) => ({ ...x, [lvl]: passageKey }));
                              markRead(lvl);
                            }}
                          >
                            Show English
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
        {tab === 'Profile' && (
          <>
            <h1>Your Profile</h1>
            <div className="panel profile-identity">
              <h2>{profile.name}</h2>
              <p>{s.xp.toLocaleString()} XP</p>
            </div>
            <ProfileSection title="Your Progress">
              <div className="profile-skills">
                {modalities.map((skill) => {
                  const score = mastery(s, skill);
                  const selfRated = s.selfReported?.[skill];
                  return (
                    <div key={skill} className="skill">
                      <div>
                        {label[skill]}
                        <span>
                          {score !== null
                            ? `${score}%`
                            : selfRated === undefined
                              ? 'Not assessed'
                              : `Self-rated ${selfRated}%`}
                        </span>
                      </div>
                      <div className="bar">
                        <i style={{ width: `${score ?? 0}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </ProfileSection>
            <ProfileSection title="Daily Goal">
              <label>
                Practice time
                <select
                  value={s.prefs.goal}
                  disabled={busy}
                  onChange={(e) =>
                    void saveProfilePreference({ action: 'goal', minutes: Number(e.target.value) })
                  }
                >
                  {Array.from({ length: 56 }, (_, i) => i + 5).map((minutes) => (
                    <option key={minutes} value={minutes}>
                      {minutes} minutes
                    </option>
                  ))}
                </select>
              </label>
              <p className="profile-help">Meet your daily goal each day to keep your streak going.</p>
            </ProfileSection>
            <ProfileSection title="Persian Name">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!busy && nameDraft.trim() !== (s.prefs.faName || ''))
                    void saveProfilePreference({ action: 'name', faName: nameDraft.trim() });
                }}
              >
                <label>
                  Your name in Persian
                  <input
                    lang="fa"
                    dir="rtl"
                    maxLength={40}
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                    placeholder="آوین"
                    disabled={busy}
                  />
                </label>
                <button
                  className="primary save-persian-name"
                  disabled={busy || nameDraft.trim() === (s.prefs.faName || '')}
                >
                  Save Name
                </button>
              </form>
            </ProfileSection>
            <ProfileSection title="Shop">
              <p className="profile-help">Spend gems on a streak freeze. You have {s.gems} gems.</p>
              <div className="freeze-offer">
                <div>
                  <Snowflake size={20} aria-hidden="true" />
                  <strong>+1 Streak Freeze</strong>
                </div>
                <Button
                  disabled={busy || s.freezes >= 3 || s.gems < 25}
                  onClick={() => {
                    setBusy(true);
                    setError('');
                    void command({ action: 'freeze' })
                      .catch((x) => setError(String(x)))
                      .finally(() => setBusy(false));
                  }}
                >
                  25 gems
                </Button>
              </div>
              <p className="freeze-inventory" role="status">
                <span key={s.freezes}>
                  You have <strong>{s.freezes}/3</strong> Streak Freezes.
                </span>
              </p>
            </ProfileSection>
            <ProfileSection title="Daily Reminders">
              <div className="daily-reminders">
                {pushSubscribed && (
                  <p className="reminder-status">
                    Notifications are on for this device.
                    {isReminderTime(s.prefs.time)
                      ? ` Reminder at ${formatTime12(s.prefs.time)}.`
                      : ' Choose a new reminder time.'}
                  </p>
                )}
                {!pushSubscribed && !reminderOpen ? (
                  <>
                    <p className="reminder-intro">Get a reminder at a time you choose.</p>
                    <Button onClick={() => setReminderOpen(true)}>Enable notifications</Button>
                  </>
                ) : (
                  <div className="reminder-fields">
                    <label>
                      Reminder time
                      <input
                        type="time"
                        max={LATEST_REMINDER_TIME}
                        value={timeDraft}
                        aria-invalid={!!timeDraft && !validReminderTime}
                        onChange={(e) => setTimeDraft(e.target.value)}
                      />
                    </label>
                    {timeDraft && !validReminderTime && <p className="error">Choose 11:29 PM or earlier.</p>}
                    {pushSubscribed ? (
                      <div className="button-row">
                        <Button
                          disabled={busy || !validReminderTime || timeDraft === s.prefs.time}
                          onClick={() => void saveReminders()}
                        >
                          Save
                        </Button>
                        <Button secondary disabled={busy} onClick={() => void disablePush()}>
                          Disable notifications
                        </Button>
                      </div>
                    ) : (
                      <Button
                        disabled={busy || !validReminderTime}
                        onClick={() => {
                          void (async () => {
                            const ok = await enablePush();
                            if (ok) {
                              await saveReminders();
                              setReminderOpen(false);
                            }
                          })();
                        }}
                      >
                        Save and Enable Notifications
                      </Button>
                    )}
                  </div>
                )}
              </div>
            </ProfileSection>
            <ProfileSection title="Account Settings">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void supabase!.auth.updateUser({ password: newPassword }).then(({ error: e }) => {
                    if (e) setError(e.message);
                    else {
                      setNewPassword('');
                      setError('Password updated.');
                    }
                  });
                }}
              >
                <label>
                  Set or change password
                  <input
                    type="password"
                    autoComplete="new-password"
                    minLength={10}
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                </label>
                <button className="secondary">Save password</button>
              </form>
              {forgotPasswordLink}
            </ProfileSection>
            <button className="signout-button profile-signout" onClick={signOut}>
              <LogOut size={18} /> Sign Out
            </button>
          </>
        )}
        {tab === 'Admin' && profile.role === 'admin' && (
          <>
            <h1>Manage learners</h1>
            <div className="panel">
              <h2>Content generation</h2>
              <p className="muted">
                Generate a batch of AI exercises for your weakest skill. Uses AI budget; items are marked
                unreviewed and appear in your next session.
              </p>
              <Button
                disabled={busy}
                onClick={() => {
                  setBusy(true);
                  setError('');
                  void command({ action: 'generate' })
                    .then((r) => {
                      const g = (r as CloudState & { generated?: number }).generated ?? 0;
                      setError(
                        g
                          ? 'Generated ' + g + ' new exercises. They will appear in your next session.'
                          : 'No new exercises were generated.',
                      );
                    })
                    .catch((e) => setError(String(e)))
                    .finally(() => setBusy(false));
                }}
              >
                Generate sample content
              </Button>
            </div>
            <form
              className="panel"
              onSubmit={(e) => {
                e.preventDefault();
                setBusy(true);
                setError('');
                void cloudCall<{ invite_url: string }>({
                  action: 'invite',
                  email: inviteEmail,
                  name: inviteName,
                  budget_cents: 0,
                })
                  .then((r) => {
                    setInviteLink(r.invite_url);
                    setInviteEmail('');
                    setInviteName('');
                    void loadPeople();
                  })
                  .catch((x) => setError(String(x)))
                  .finally(() => setBusy(false));
              }}
            >
              <label>
                Name
                <input value={inviteName} onChange={(e) => setInviteName(e.target.value)} required />
              </label>
              <label>
                Invitation email
                <input
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  required
                />
              </label>
              <button className="primary" disabled={busy}>
                Create invitation
              </button>
            </form>
            {inviteLink && (
              <div className="panel">
                <p>Private single-use invitation link. Share only with the intended learner.</p>
                <Button secondary onClick={() => void navigator.clipboard.writeText(inviteLink)}>
                  Copy invitation link
                </Button>
              </div>
            )}
            {people.map((p) => (
              <div className="word-row" key={p.id}>
                <div>
                  <strong>{p.name}</strong>
                  <small>
                    {p.role} · {p.status}
                  </small>
                </div>
                {p.role !== 'admin' && (
                  <Button
                    secondary
                    onClick={() =>
                      void cloudCall({
                        action: 'account_status',
                        user_id: p.id,
                        status: p.status === 'active' ? 'suspended' : 'active',
                      })
                        .then(loadPeople)
                        .catch((x) => setError(String(x)))
                    }
                  >
                    {p.status === 'active' ? 'Suspend' : 'Reactivate'}
                  </Button>
                )}
              </div>
            ))}
          </>
        )}
      </main>
      <div className="bottom-nav">
        {nav
          .filter(([n]) => n !== 'Learn')
          .map(([n, I]) => (
            <button key={n} className={tab === n ? 'active' : ''} onClick={() => setTab(n)}>
              <I size={22} />
              {n}
            </button>
          ))}
        {profile.role === 'admin' && (
          <button onClick={() => setTab('Admin')}>
            <Settings size={22} />
            Admin
          </button>
        )}
      </div>
    </div>
  );
}
