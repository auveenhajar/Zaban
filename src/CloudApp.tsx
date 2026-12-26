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
  streakFreezeCost,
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
import { initialAuthLink, supabase, cloudCall, type CloudState } from './cloud';
import type { Session } from '@supabase/supabase-js';
import { Setup, Login } from './Onboarding';
import { Runner } from './Runner';
import {
  label,
  nav,
  id,
  fa,
  say,
  Button,
  urlBase64ToUint8Array,
  isInstalled,
  formatTime12,
  formatPracticeMinutes,
} from './ui';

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

type Usage = {
  purpose:
    | 'legacy'
    | 'word_lookup'
    | 'daily_readings'
    | 'persian_name'
    | 'practice_grade'
    | 'practice_transcription'
    | 'practice_audio';
  model: string | null;
  requests: number;
  metered_requests: number;
  input_tokens: number | null;
  cached_input_tokens: number | null;
  output_tokens: number | null;
  reserved_cents: number;
  actual_cents: number | null;
  held_cents?: number;
};
type LearnerReport = {
  month: string;
  accounts: Array<{
    id: string;
    name: string;
    status: 'active' | 'suspended';
    streak: number;
    monthly_limit_cents: number;
    usage: Usage[];
  }>;
};
const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const usageUsd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 6,
});
const usageLabels = {
  word_lookup: 'Vocabulary lookups',
  daily_readings: 'Shared daily readings (app-wide)',
  persian_name: 'Persian name setup (app-wide)',
  practice_grade: 'Practice feedback',
  practice_transcription: 'Speaking transcription',
  practice_audio: 'Listening audio',
  legacy: 'Historical usage (unclassified)',
};

function LearnerAiLimit({
  learner,
  disabled,
  onSave,
}: {
  learner: LearnerReport['accounts'][number];
  disabled: boolean;
  onSave: (cents: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const value = draft ?? (learner.monthly_limit_cents / 100).toFixed(2);
  const cents = /^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(value) ? Math.round(Number(value) * 100) : NaN;
  const unchanged = !Number.isFinite(cents) || cents > 10000 || cents === learner.monthly_limit_cents;
  return (
    <form
      className="learner-limit"
      onSubmit={(e) => {
        e.preventDefault();
        if (!disabled && !unchanged) onSave(cents);
      }}
    >
      <label>
        Monthly AI limit (USD)
        <input
          type="number"
          inputMode="decimal"
          min="0"
          max="100"
          step="0.01"
          required
          value={value}
          disabled={disabled}
          onChange={(e) => setDraft(e.target.value)}
        />
      </label>
      <button className="primary" disabled={disabled || unchanged}>
        Save Limit
      </button>
    </form>
  );
}

function ManageLearners({ ownerId }: { ownerId: string }) {
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [report, setReport] = useState<LearnerReport | null>(null);
  const [refreshCount, setRefreshCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [invitation, setInvitation] = useState<{ name: string; email: string; link: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [setupLink, setSetupLink] = useState<{
    id: string;
    kind: 'invite' | 'app';
    link: string;
    copied: boolean;
  } | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError('');
    void cloudCall<LearnerReport>({ action: 'accounts', month })
      .then((result) => {
        if (active) setReport(result);
      })
      .catch((e) => {
        if (active) setLoadError(String(e));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [month, refreshCount]);

  async function createInvitation(form: HTMLFormElement) {
    const fields = new FormData(form);
    const name = String(fields.get('name') ?? '').trim();
    const email = String(fields.get('email') ?? '').trim();
    setBusy(true);
    setActionError('');
    setCopied(false);
    try {
      const result = await cloudCall<{ invite_url: string }>({
        action: 'invite',
        name,
        email,
        budget_cents: Number(fields.get('budget_cents')),
      });
      setInvitation({ name, email, link: result.invite_url });
      setRefreshCount((count) => count + 1);
    } catch (e) {
      setActionError(String(e));
    } finally {
      setBusy(false);
    }
  }

  async function changeStatus(id: string, status: 'active' | 'suspended') {
    setBusy(true);
    setActionError('');
    try {
      await cloudCall({ action: 'account_status', user_id: id, status });
      if (status === 'suspended') setSetupLink((current) => (current?.id === id ? null : current));
      setReport(
        (current) =>
          current && {
            ...current,
            accounts: current.accounts.map((learner) =>
              learner.id === id ? { ...learner, status } : learner,
            ),
          },
      );
      setRefreshCount((count) => count + 1);
    } catch (e) {
      setActionError(String(e));
    } finally {
      setBusy(false);
    }
  }

  async function saveAiLimit(id: string, cents: number) {
    setBusy(true);
    setActionError('');
    try {
      const result = await cloudCall<{ monthly_limit_cents: number }>({
        action: 'account_ai_limit',
        user_id: id,
        monthly_limit_cents: cents,
      });
      setReport(
        (current) =>
          current && {
            ...current,
            accounts: current.accounts.map((learner) =>
              learner.id === id ? { ...learner, ...result } : learner,
            ),
          },
      );
      setRefreshCount((count) => count + 1);
    } catch (e) {
      setActionError(String(e));
    } finally {
      setBusy(false);
    }
  }

  async function getSetupLink(id: string) {
    setBusy(true);
    setActionError('');
    try {
      const result = await cloudCall<{ kind: 'invite' | 'app'; link: string }>({
        action: 'account_setup_link',
        user_id: id,
      });
      setSetupLink({ id, ...result, copied: false });
    } catch (e) {
      setActionError(String(e));
    } finally {
      setBusy(false);
    }
  }

  const learners = report?.month === month ? report.accounts : [];
  const groups = [
    { title: 'Active', accounts: learners.filter((learner) => learner.status === 'active') },
    { title: 'Disabled', accounts: learners.filter((learner) => learner.status === 'suspended') },
  ];
  return (
    <>
      <h1>Manage Learners</h1>
      <ProfileSection title="Add Learners">
        {invitation ? (
          <>
            <div className="invitation-confirmation" role="status">
              <h3>Invitation link ready for {invitation.name}</h3>
              <p className="profile-help">{invitation.email}</p>
            </div>
            <p className="profile-help">
              No email was sent. Send this private, single-use link to the learner by email or text so they
              can set their password.
            </p>
            <Button
              onClick={() =>
                void navigator.clipboard
                  .writeText(invitation.link)
                  .then(() => setCopied(true))
                  .catch(() => setActionError('Could not copy the invitation link.'))
              }
            >
              {copied ? 'Invitation link copied' : 'Copy invitation link'}
            </Button>
            <Button
              secondary
              onClick={() => {
                setInvitation(null);
                setActionError('');
              }}
            >
              Invite another learner
            </Button>
          </>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!busy) void createInvitation(e.currentTarget);
            }}
          >
            <p className="profile-help">Create a private invitation link to share with the learner.</p>
            <label>
              Name
              <input name="name" maxLength={80} required />
            </label>
            <label>
              Invitation Email
              <input name="email" type="email" maxLength={254} required />
            </label>
            <label>
              Monthly AI limit (US cents)
              <input name="budget_cents" type="number" min={0} max={10000} defaultValue={0} required />
            </label>
            <p className="profile-help">Leave at 0 to keep paid AI requests disabled for this learner.</p>
            <button className="primary" disabled={busy}>
              {busy ? 'Creating invitation…' : 'Create invitation link'}
            </button>
          </form>
        )}
      </ProfileSection>
      {actionError && (
        <p className="error" role="alert">
          {actionError}
        </p>
      )}
      <section className="panel learner-report">
        <h2>Learners</h2>
        <label className="usage-month">
          OpenAI usage month (UTC)
          <input
            type="month"
            defaultValue={month}
            placeholder="YYYY-MM"
            max={new Date().toISOString().slice(0, 7)}
            onChange={(e) => {
              if (/^[2-9]\d{3}-(0[1-9]|1[0-2])$/.test(e.target.value)) setMonth(e.target.value);
            }}
            onBlur={(e) => {
              e.currentTarget.value = month;
            }}
          />
        </label>
        <p className="profile-help">
          Tokens are reported by model when available. Reservations are budget estimates, not charges. Shared
          readings are app-wide usage.
        </p>
        {loadError && (
          <p className="error" role="alert">
            {loadError}
          </p>
        )}
        {loading && !learners.length && <p role="status">Loading learners…</p>}
        {!loading && !loadError && !learners.length && <p>No learners yet.</p>}
        {learners.length > 0 &&
          groups.map(({ title, accounts }) => (
            <details className="learner-group" key={title} open={title === 'Active' ? true : undefined}>
              <summary>
                <span>
                  {title} ({accounts.length})
                </span>
                <ChevronDown size={18} aria-hidden="true" />
              </summary>
              {accounts.length === 0 && <p className="profile-help">No {title.toLowerCase()} accounts.</p>}
              {accounts.map((learner) => (
                <article className="learner-row" key={learner.id}>
                  <div className="learner-heading">
                    <div>
                      <h3>{learner.name}</h3>
                      <p className="profile-help">
                        {learner.id === ownerId && 'Owner · '}
                        {learner.streak} {learner.streak === 1 ? 'day' : 'days'} in a row
                      </p>
                    </div>
                  </div>
                  {learner.id !== ownerId && (
                    <div className="learner-actions">
                      {learner.status === 'active' && (
                        <Button disabled={busy} onClick={() => void getSetupLink(learner.id)}>
                          Get Setup Link
                        </Button>
                      )}
                      <Button
                        disabled={busy || loading}
                        onClick={() =>
                          void changeStatus(learner.id, learner.status === 'active' ? 'suspended' : 'active')
                        }
                      >
                        {learner.status === 'active' ? 'Disable Account' : 'Reactivate Account'}
                      </Button>
                    </div>
                  )}
                  {learner.status === 'active' && setupLink?.id === learner.id && (
                    <>
                      <p className="profile-help" role="status">
                        {setupLink.kind === 'invite'
                          ? 'Send this new, single-use invitation link to the learner so they can set a password.'
                          : 'Send this app link to the learner so they can open Zaban and sign in.'}
                      </p>
                      <div className="button-row">
                        {typeof navigator.share === 'function' && (
                          <Button
                            secondary
                            onClick={() => {
                              void navigator
                                .share({ title: 'Set up Zaban', url: setupLink.link })
                                .catch((e) => {
                                  if (e.name !== 'AbortError')
                                    setActionError('Could not share the setup link.');
                                });
                            }}
                          >
                            Share Link
                          </Button>
                        )}
                        <Button
                          secondary
                          onClick={() => {
                            void navigator.clipboard
                              .writeText(setupLink.link)
                              .then(() =>
                                setSetupLink((current) =>
                                  current === setupLink ? { ...current, copied: true } : current,
                                ),
                              )
                              .catch(() => setActionError('Could not copy the setup link.'));
                          }}
                        >
                          {setupLink.copied ? 'Link copied' : 'Copy Link'}
                        </Button>
                      </div>
                    </>
                  )}
                  <LearnerAiLimit
                    key={learner.monthly_limit_cents}
                    learner={learner}
                    disabled={busy || loading}
                    onSave={(cents) => void saveAiLimit(learner.id, cents)}
                  />
                  {learner.usage.length === 0 && (
                    <p className="profile-help">No usage recorded this month.</p>
                  )}
                  {learner.usage.map((usage) => (
                    <div className="learner-usage" key={`${usage.purpose}:${usage.model ?? ''}`}>
                      <strong>{usageLabels[usage.purpose]}</strong>
                      {usage.model && <p>{usage.model}</p>}
                      <p>
                        {usage.requests} {usage.requests === 1 ? 'request' : 'requests'} recorded
                      </p>
                      {usage.metered_requests > 0 && (
                        <p>
                          Input: {usage.input_tokens?.toLocaleString()} (
                          {usage.cached_input_tokens?.toLocaleString() ?? '0'} cached)
                          {' · '}Output: {usage.output_tokens?.toLocaleString()} tokens
                        </p>
                      )}
                      {usage.metered_requests < usage.requests && <p>Some requests have no token data.</p>}
                      <p>
                        {usage.held_cents === undefined ? 'Initially reserved' : 'Still held'}:{' '}
                        {usageUsd.format((usage.held_cents ?? usage.reserved_cents) / 100)} · Metered cost:{' '}
                        {usage.actual_cents === null
                          ? 'unavailable'
                          : usageUsd.format(usage.actual_cents / 100)}
                      </p>
                    </div>
                  ))}
                </article>
              ))}
            </details>
          ))}
      </section>
    </>
  );
}

function StartupLogo() {
  return (
    <div className="startup-logo" role="status" aria-label="Opening Zaban">
      <img src={`${import.meta.env.BASE_URL}icon.svg`} alt="" width="96" height="96" />
    </div>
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
    [nameDraft, setNameDraft] = useState<string | null>(null),
    [forgotPassword, setForgotPassword] = useState(() => location.hash === forgotPasswordHash),
    [invalidAuthLink, setInvalidAuthLink] = useState(false);
  const userId = useRef<string | null>(null);
  const [passwordSetup, setPasswordSetup] = useState<'invite' | 'recovery' | null>(null);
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
  async function command(body: Record<string, unknown> | FormData) {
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
      if (body.action === 'name') setNameDraft(null);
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
      const next = await command({ action: 'start', session_id: id() });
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
  // Legacy times at or after the cutoff need a new selection.
  useEffect(() => {
    if (!cloud) return;
    setTimeDraft(isReminderTime(cloud.state.prefs.time) ? cloud.state.prefs.time : '');
  }, [cloud?.profile.id]);
  const accountId = cloud?.profile.id;
  const savedName = cloud?.state.prefs.faName;
  useEffect(() => {
    setNameDraft(null);
  }, [accountId]);
  useEffect(() => {
    if (!accountId || !setup || passwordSetup || savedName !== undefined) return;
    let active = true;
    void cloudCall<{ faName: string | null }>({ action: 'persian_name' })
      .then(({ faName }) => {
        if (!active || !faName) return;
        setCloud((current) =>
          current?.profile.id === accountId && current.state.prefs.faName === undefined
            ? { ...current, state: { ...current.state, prefs: { ...current.state.prefs, faName } } }
            : current,
        );
      })
      .catch(() => {
        // Keep the greeting and profile usable without automatic spelling.
      });
    return () => {
      active = false;
    };
  }, [accountId, setup, passwordSetup, savedName]);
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
  if (!ready) return <StartupLogo />;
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
    return error ? (
      <div className="setup">
        <h1>Account access</h1>
        <p className="error">{error}</p>
        <Button disabled={busy} onClick={refresh}>
          Retry
        </Button>
        <Button secondary onClick={signOut}>
          Sign Out
        </Button>
      </div>
    ) : (
      <StartupLogo />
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
          onClose={async (sessionId, cursor, totalElapsedMs) => {
            await command({
              action: 'pause',
              session_id: sessionId,
              cursor,
              total_elapsed_ms: totalElapsedMs,
            });
            setRunner(null);
          }}
          onMiniLesson={async (sessionId, lessonId, totalElapsedMs) => {
            const next = await command({
              action: 'mini_lesson',
              session_id: sessionId,
              lesson_id: lessonId,
              total_elapsed_ms: totalElapsedMs,
            });
            return next.state.pendingSession?.elapsedMs ?? totalElapsedMs;
          }}
          loadAudio={async (e, attemptId) => {
            const blob = await cloudCall<Blob>(
              {
                action: 'audio',
                session_id: runner.sessionId,
                exercise_id: e.id,
                attempt_id: attemptId,
              },
              25000,
            );
            return blob.slice(0, blob.size, 'audio/wav');
          }}
          onAttempt={async (e, a, _c, _h, attemptId, _result, elapsed, meta) => {
            const answer = {
              action: 'answer',
              session_id: runner.sessionId,
              exercise_id: e.id,
              attempt_id: attemptId,
              response: a,
              skip: meta.skip,
              unknown: meta.unknown,
              revealed: meta.revealed,
              played: meta.played,
              elapsed_ms: elapsed,
              total_elapsed_ms: meta.totalElapsedMs,
            };
            let body: typeof answer | FormData = answer;
            if (meta.recording) {
              body = new FormData();
              body.set('answer', JSON.stringify(answer));
              body.set('recording', meta.recording);
            }
            const next = await command(body);
            const pending = next.state.pendingSession;
            const saved = pending?.results?.find((result) => result.attemptId === attemptId);
            if (!saved) throw new Error('Progress changed on another device. Close and resume this session.');
            return { result: saved, elapsedMs: pending?.elapsedMs ?? meta.totalElapsedMs };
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
        {profile.can_manage_learners && (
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
                  {s.prefs.faName ? `سلام، ${s.prefs.faName}!` : 'سلام!'}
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
                  {formatPracticeMinutes(minutes)} / {s.prefs.goal} min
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
                          <p className="translation" dir="ltr" lang="en">
                            {r.translation}
                          </p>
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
                  if (!busy && nameDraft !== null && nameDraft.trim() !== s.prefs.faName)
                    void saveProfilePreference({ action: 'name', faName: nameDraft.trim() });
                }}
              >
                <label>
                  Your name in Persian
                  <input
                    className="persian-name-input"
                    lang="fa"
                    dir="rtl"
                    maxLength={40}
                    value={nameDraft ?? s.prefs.faName ?? ''}
                    onChange={(e) => setNameDraft(e.target.value)}
                    disabled={busy}
                  />
                </label>
                <button
                  className="primary save-persian-name"
                  disabled={busy || nameDraft === null || nameDraft.trim() === s.prefs.faName}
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
                  disabled={busy || s.freezes >= 3 || s.gems < streakFreezeCost}
                  onClick={() => {
                    setBusy(true);
                    setError('');
                    void command({ action: 'freeze' })
                      .catch((x) => setError(String(x)))
                      .finally(() => setBusy(false));
                  }}
                >
                  {streakFreezeCost} gems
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
              <a className="primary reset-password-link" href={forgotPasswordHash}>
                Reset Password
              </a>
            </ProfileSection>
            <button className="signout-button profile-signout" onClick={signOut}>
              <LogOut size={18} /> Sign Out
            </button>
          </>
        )}
        {tab === 'Admin' && profile.can_manage_learners && (
          <ManageLearners key={profile.id} ownerId={profile.id} />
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
        {profile.can_manage_learners && (
          <button onClick={() => setTab('Admin')}>
            <Settings size={22} />
            Admin
          </button>
        )}
      </div>
    </div>
  );
}
