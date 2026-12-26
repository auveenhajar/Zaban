import { useEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { cloudCall } from './cloud';
import { Button, ProfileSection } from './ui';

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

export function ManageLearners({ ownerId }: { ownerId: string }) {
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
