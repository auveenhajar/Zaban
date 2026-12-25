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
import { lessons, levels, vocab, readings, type Exercise, type Lesson, type Modality } from './content';
import {
  fresh,
  record,
  complete,
  streak,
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
import { cloudEnabled, supabase, cloudCall, type CloudState, type CloudProfile } from './cloud';
import type { Session } from '@supabase/supabase-js';
import { Setup, Login } from './Onboarding';
import { Runner } from './Runner';
import { label, nav, id, fa, say, Button } from './ui';
export function App() {
  const [account, setAccount] = useState<Account | null>(
    () => active(localStorage.getItem('zaban-session') || '') || null,
  );
  const [setup, setSetup] = useState(!!localStorage.getItem('zaban-setup') || !!account);
  const [s, setS] = useState<State>(() => (account ? loadState(account.id) : fresh()));
  const [tab, setTab] = useState('Home');
  const [runner, setRunner] = useState<PlannedPractice | null>(null);
  const [toast, setToast] = useState('');
  const [readId, setReadId] = useState<string | null>(null);
  const [mode, setMode] = useState('');
  const [adminRefresh, setAdminRefresh] = useState(0);
  const [name, setName] = useState('');
  const [budget, setBudget] = useState(5);
  const [inviteCode, setInviteCode] = useState('');
  const [selected, setSelected] = useState('');
  const [translation, setTranslation] = useState(false);
  const [custom, setCustom] = useState('');
  const [customText, setCustomText] = useState('');
  const [word, setWord] = useState('');
  const [meaning, setMeaning] = useState('');
  const [tutor, setTutor] = useState('');
  const [tutorText, setTutorText] = useState('');
  useEffect(() => {
    if (account) saveState(account.id, s);
  }, [s, account]);
  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToast(''), 3500);
      return () => clearTimeout(t);
    }
  }, [toast]);
  useEffect(() => {
    if ('serviceWorker' in navigator && import.meta.env.PROD)
      navigator.serviceWorker.register('./sw.js').catch(() => {});
  }, []);
  function login(a: Account) {
    setS(loadState(a.id));
    setAccount(a);
    localStorage.setItem('zaban-session', a.id);
    setTab('Home');
  }
  function logout() {
    localStorage.removeItem('zaban-session');
    setAccount(null);
    setRunner(null);
    setS(fresh());
  }
  const notify = (msg: string) => setToast(msg);
  function start(l: Lesson) {
    setRunner({ title: l.title, id: l.id, exercises: l.exercises });
  }
  function openAdaptive(plan: PlannedPractice) {
    const p = plan.sessionId ? plan : beginPlan(plan, id(), dateKey(new Date(), s.prefs.timezone));
    setS((old) => ({ ...old, pendingSession: p }));
    setRunner(p);
  }
  function startToday() {
    openAdaptive(planDaily(s));
  }
  function assessment() {
    if (s.pendingSession) {
      startToday();
      return;
    }
    openAdaptive(placementPlan());
  }
  function review() {
    const ex = reviewExercises(s);
    setRunner({
      title: 'Active recall',
      id: 'review',
      exercises: ex.length
        ? ex
        : lessons
            .flatMap((l) => l.exercises)
            .filter((e) => e.kind === 'type')
            .slice(0, 6),
    });
  }
  function saveWord(f: string, e: string) {
    setS((old) =>
      old.words.some((w) => w.fa === f) ? old : { ...old, words: [...old.words, { fa: f, en: e }] },
    );
    notify('Saved to your vocabulary');
  }
  function prefs(p: Partial<Prefs>) {
    setS((old) => ({ ...old, prefs: { ...old.prefs, ...p } }));
  }
  if (!setup)
    return (
      <Setup
        onDone={() => {
          localStorage.setItem('zaban-setup', '1');
          setSetup(true);
        }}
      />
    );
  if (!account) return <Login onLogin={login} />;
  if (runner)
    return (
      <Runner
        key={runner.sessionId || runner.id}
        data={runner}
        onClose={() => setRunner(null)}
        onAttempt={(e, a, c, h, attemptId, result, elapsed) =>
          setS((old) => {
            let n = result.assessed === false ? old : record(old, e, a, c, h, attemptId);
            if (runner.adaptive && old.pendingSession?.sessionId === runner.sessionId)
              n = { ...n, pendingSession: advancePlan(old.pendingSession!, result, elapsed) };
            return n;
          })
        }
        onFlag={(e) => {
          setS((old) => ({ ...old, flags: [...old.flags, e.id] }));
          notify('Exercise flagged locally');
        }}
        onFinish={(session, mins, results, keepLearning) => {
          let n = complete(s, runner.id, session, mins);
          if (runner.adaptive) n = { ...n, pendingSession: undefined };
          if (runner.assessment) {
            const scores = placementScores(results),
              measured = results.filter((x) => x.assessed !== false && !x.selfRated);
            n = {
              ...n,
              placement: scores.placement,
              selfReported: scores.selfReported,
              onboarded: true,
              assessments: [
                ...n.assessments,
                {
                  at: new Date().toISOString(),
                  score: measured.length
                    ? Math.round((100 * measured.filter((x) => x.correct).length) / measured.length)
                    : 0,
                },
              ],
            };
          }
          const seen = new Set(n.attempts.map((a) => a.exerciseId));
          n = {
            ...n,
            completed: [
              ...new Set([
                ...n.completed,
                ...lessons.filter((l) => l.exercises.every((e) => seen.has(e.id))).map((l) => l.id),
              ]),
            ],
          };
          if (keepLearning) {
            const p = beginPlan(planDaily(n), id(), dateKey(new Date(), n.prefs.timezone));
            setS({ ...n, pendingSession: p });
            setRunner(p);
          } else {
            setS(n);
            setRunner(null);
            setTab('Home');
            notify('Practice saved!');
          }
        }}
      />
    );
  const today = dateKey(new Date(), s.prefs.timezone),
    minutes = s.activity[today] || 0,
    plan = planDaily(s),
    days = streak(s),
    reviewCount = due(s).length;
  const read = readings.find((r) => r.id === readId);
  const readerText = read?.text || customText;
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
          {nav.map(([n, I]) => (
            <button
              className={tab === n ? 'active' : ''}
              key={n}
              onClick={() => {
                setTab(n);
                setMode('');
                setReadId(null);
              }}
            >
              <I size={21} />
              {n}
            </button>
          ))}
        </nav>
        {account.role === 'admin' && (
          <button
            className={'admin-nav ' + (tab === 'Admin' ? 'active' : '')}
            onClick={() => setTab('Admin')}
          >
            <Settings size={20} /> Admin
          </button>
        )}
        <div className="sidebar-bottom">
          <div className="account-row">
            <div className="avatar">{account.name[0]}</div>
            <div>
              <strong>{account.name}</strong>
              <small>Local preview</small>
            </div>
          </div>
          <button className="signout-button" onClick={logout}>
            <LogOut size={18} /> Sign out
          </button>
        </div>
      </aside>
      <main>
        <header>
          <div className="mobile-brand">
            <div className="logo">Z</div>Zaban
          </div>
          <div className="header-title">{tab === 'Home' ? 'Your dashboard' : tab}</div>
          <div className="stats">
            <span title="Streak">
              <Flame fill="#e9a563" color="#c87132" />
              {days}
            </span>
            <span title="Freezes">
              <Snowflake color="#4997b9" />
              {s.freezes}
            </span>
            <span title="Gems">
              <Gem color="#8873b9" />
              {s.gems}
            </span>
          </div>
        </header>
        {tab === 'Home' && (
          <>
            <div className="greeting">
              <div>
                <p className="eyebrow">YOUR PERSIAN JOURNEY</p>
                <h1 dir="rtl" lang="fa">
                  سلام، {s.prefs.faName || account.name}!
                </h1>
                <p>Small steps, lasting fluency.</p>
              </div>
              <div className="date-badge">
                {new Intl.DateTimeFormat('en', { weekday: 'short', month: 'short', day: 'numeric' }).format(
                  new Date(),
                )}
              </div>
            </div>
            <section className="daily">
              <div>
                <div className="eyebrow">DAILY GOAL</div>
                <h2>
                  {minutes}
                  <span> / {s.prefs.goal} min</span>
                </h2>
                <div className="bar">
                  <i style={{ width: Math.min(100, (minutes / s.prefs.goal) * 100) + '%' }} />
                </div>
                <small>
                  {minutes >= s.prefs.goal
                    ? 'Goal complete! Keep learning if you like.'
                    : 'A little practice goes a long way.'}
                </small>
              </div>
              <div className="week">
                {Array.from({ length: 7 }, (_, i) => shiftDay(today, i - 6)).map((d) => (
                  <div key={d}>
                    <small>
                      {new Date(d + 'T12:00:00Z').toLocaleDateString('en', {
                        weekday: 'narrow',
                        timeZone: 'UTC',
                      })}
                    </small>
                    <div
                      className={
                        'day ' +
                        (s.activity[d]
                          ? 'done'
                          : s.frozen.includes(d)
                            ? 'frozen'
                            : d === today
                              ? 'today'
                              : '')
                      }
                    >
                      {s.activity[d] ? (
                        <Check size={17} />
                      ) : s.frozen.includes(d) ? (
                        <Snowflake size={15} />
                      ) : (
                        d.slice(-2)
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
            <div className="hero">
              <div className="hero-content">
                <p className="eyebrow">
                  {!s.onboarded ? 'YOUR STARTING POINT' : 'YOUR PERSONALIZED DAILY PLAN'}
                </p>
                <h2>
                  {!s.onboarded
                    ? 'Find your starting point'
                    : minutes >= s.prefs.goal
                      ? 'Keep your Persian fresh'
                      : "Today's Persian"}
                </h2>
                <p>
                  {!s.onboarded
                    ? 'One short skill check. Zaban uses it to personalize your learning.'
                    : s.pendingSession
                      ? 'Resume where you left off.'
                      : 'Review old words, strengthen weaker skills and learn something new — all in one session.'}
                </p>
                <Button onClick={startToday}>
                  {s.pendingSession
                    ? 'Resume practice'
                    : !s.onboarded
                      ? 'Start placement'
                      : minutes >= s.prefs.goal
                        ? 'Keep learning'
                        : "Start today's practice"}{' '}
                  <ArrowRight size={18} />
                </Button>
                {s.onboarded && (
                  <small className="plan-note">
                    {plan.exercises.length} exercises ·{' '}
                    {
                      Object.values(plan.reasons || {}).filter(
                        (r) => r === 'due' || r === 'weak' || r === 'saved',
                      ).length
                    }{' '}
                    recall items
                  </small>
                )}
              </div>
              <div className="hero-art" lang="fa" dir="rtl">
                <span>زبان</span>
                <i>ب</i>
                <b>آ</b>
                <em>ی</em>
              </div>
            </div>
            <div className="section-heading">
              <h2>Extra practice</h2>
              <span>Optional</span>
            </div>
            <div className="feature-grid">
              {[
                [Brain, 'Active recall', reviewCount + ' reviews due', () => review(), 'purple'],
                [
                  Mic,
                  'Speaking',
                  'Find the right word',
                  () => start(lessons.find((l) => l.title === 'Advanced word recall')!),
                  'orange',
                ],
                [
                  Newspaper,
                  'Daily reader',
                  'Explore Persian texts',
                  () => {
                    setTab('Explore');
                    setMode('reader');
                  },
                  'green',
                ],
                [
                  Headphones,
                  'Listening',
                  'Practice dictation',
                  () => start(lessons.find((l) => l.skill === 'listening')!),
                  'blue',
                ],
              ].map(([Icon, t, d, fn, c]) => {
                const I = Icon as typeof Brain;
                return (
                  <button key={String(t)} className="feature" onClick={fn as () => void}>
                    <div className={'feature-icon ' + c}>
                      <I size={24} />
                    </div>
                    <div>
                      <strong>{String(t)}</strong>
                      <small>{String(d)}</small>
                    </div>
                    <ChevronRight size={18} />
                  </button>
                );
              })}
            </div>
          </>
        )}
        {tab === 'Learn' && (
          <>
            <h1>Your learning path</h1>
            <p className="muted">Preview any lesson. Your oral skills are never gated by literacy.</p>
            <div className="path">
              {levels.map((l, i) => (
                <section key={l}>
                  <div className="level-title">
                    <div className="level-number">{i + 1}</div>
                    <div>
                      <h2>{l}</h2>
                      <small>
                        {lessons.filter((x) => x.level === i + 1 && s.completed.includes(x.id)).length} /{' '}
                        {lessons.filter((x) => x.level === i + 1).length} seed lessons completed
                      </small>
                    </div>
                  </div>
                  {lessons
                    .filter((x) => x.level === i + 1)
                    .map((x) => (
                      <button className="lesson-row" onClick={() => start(x)} key={x.id}>
                        <span className={'lesson-dot ' + (s.completed.includes(x.id) ? 'complete' : '')}>
                          {s.completed.includes(x.id) ? <Check /> : <BookOpen size={19} />}
                        </span>
                        <div>
                          <strong>{x.title}</strong>
                          <small>
                            {x.subtitle} · {x.exercises.length} exercises
                          </small>
                        </div>
                        <ChevronRight />
                      </button>
                    ))}
                  {!lessons.some((x) => x.level === i + 1) && (
                    <p className="muted">
                      Your daily practice automatically continues with recall and maintenance.
                    </p>
                  )}
                </section>
              ))}
            </div>
          </>
        )}
        {tab === 'Review' && (
          <>
            <h1>Make it stick.</h1>
            <p className="muted">Recall before you reveal. Review timing uses FSRS.</p>
            <div className="hero compact">
              <div>
                <p className="eyebrow">SPACED REPETITION</p>
                <h2>{reviewCount} due today</h2>
                <p>Practice weak concepts and prepare for the next lesson.</p>
                <Button onClick={review}>
                  Start review <ArrowRight />
                </Button>
              </div>
              <Brain size={80} />
            </div>
            <h2>My vocabulary</h2>
            <form
              className="inline-form"
              onSubmit={(e) => {
                e.preventDefault();
                if (word.trim() && meaning.trim()) {
                  saveWord(word.trim(), meaning.trim());
                  setWord('');
                  setMeaning('');
                }
              }}
            >
              <input
                dir="rtl"
                placeholder="Persian word"
                value={word}
                onChange={(e) => setWord(e.target.value)}
              />
              <input placeholder="Meaning" value={meaning} onChange={(e) => setMeaning(e.target.value)} />
              <button className="primary" type="submit">
                <Plus /> Add
              </button>
            </form>
            {s.words.length ? (
              s.words.map((w) => (
                <div className="word-row" key={w.fa}>
                  <div>
                    {fa(w.fa)}
                    <small>{w.en}</small>
                  </div>
                  <button
                    aria-label="Play pronunciation"
                    onClick={() => say(w.fa) || notify('No Persian system voice installed')}
                  >
                    <Volume2 />
                  </button>
                  <button
                    onClick={() =>
                      setRunner({
                        title: 'Vocabulary recall',
                        id: 'saved:' + w.fa,
                        exercises: [
                          {
                            id: 'saved:' + w.fa,
                            kind: 'type',
                            skill: 'vocabulary',
                            concept: w.fa,
                            prompt: 'Write in Persian: ' + w.en,
                            answers: [w.fa],
                            explanation: w.fa + ' — ' + w.en,
                          },
                        ],
                      })
                    }
                  >
                    Practice
                  </button>
                </div>
              ))
            ) : (
              <p className="muted">Save words from Explore or add one here.</p>
            )}
            <h2>Recent mistakes</h2>
            {s.attempts
              .filter((a) => !a.correct)
              .slice(-8)
              .reverse()
              .map((a) => (
                <div className="lesson-row" key={a.id}>
                  <Flag size={18} />
                  <div>
                    <strong>{a.concept}</strong>
                    <small>
                      {label[a.skill]} · {a.response || 'No response'}
                    </small>
                  </div>
                </div>
              ))}
          </>
        )}
        {tab === 'Explore' && (
          <>
            <h1>Explore Persian</h1>
            <p className="muted">Stories, formal Persian and the words you want to remember.</p>
            {!readerText ? (
              <>
                <div className="reader-list">
                  {readings.map((r, i) => (
                    <button
                      key={r.id}
                      onClick={() => {
                        setReadId(r.id);
                        setSelected('');
                        setTranslation(false);
                      }}
                    >
                      <div className={'reader-art art' + i}>{fa(['داستان', 'اخبار', 'پژوهش'][i])}</div>
                      <div>
                        <strong>{r.en}</strong>
                        <div className="fa" dir="rtl">
                          {r.title}
                        </div>
                        <small>{r.level}</small>
                      </div>
                      <ChevronRight />
                    </button>
                  ))}
                </div>
                <div className="panel">
                  <h2>Import your own text</h2>
                  <p className="muted">
                    Paste a message or article you have permission to use. Unknown definitions need the live
                    AI integration.
                  </p>
                  <textarea
                    dir="rtl"
                    value={custom}
                    onChange={(e) => setCustom(e.target.value)}
                    placeholder="متن فارسی…"
                  />
                  <Button
                    onClick={() => {
                      setCustomText(custom.trim());
                      setSelected('');
                      setTranslation(false);
                    }}
                    disabled={!custom.trim()}
                  >
                    Open reader
                  </Button>
                </div>
                <div className="panel">
                  <h2>
                    <Sparkles size={20} /> AI tutor
                  </h2>
                  <p>Live AI is not connected. Try the local register guide, or save a question for later.</p>
                  <input
                    value={tutor}
                    onChange={(e) => setTutor(e.target.value)}
                    placeholder="Your Persian question"
                  />
                  <Button
                    secondary
                    onClick={() =>
                      setTutorText(
                        'Local guide: می‌خوام is natural Tehrani Persian; می‌خواهم is standard written Persian. Live personalized tutoring requires a configured OpenAI backend.',
                      )
                    }
                    disabled={!tutor.trim()}
                  >
                    View local guide
                  </Button>
                  {tutorText && <p>{tutorText}</p>}
                </div>
              </>
            ) : (
              <div className="panel">
                <button
                  className="text-button"
                  onClick={() => {
                    setReadId(null);
                    setCustomText('');
                    setSelected('');
                  }}
                >
                  <ArrowLeft /> Back to library
                </button>
                <h2 className="fa" dir="rtl">
                  {read?.title || 'متن شما'}
                </h2>
                <div className="reading-text" dir="rtl" lang="fa">
                  {readerText.split(/\s+/).map((w, i) => (
                    <button
                      className={selected === w ? 'selected-word' : ''}
                      key={i}
                      onClick={() => setSelected(w)}
                    >
                      {w}{' '}
                    </button>
                  ))}
                </div>
                {selected && (
                  <div className="definition">
                    <strong className="fa">{selected}</strong>
                    <p>
                      {vocab.find((v) => v.fa === selected.replace(/[.،؟]/g, ''))?.en ||
                        'Not in the local glossary. Enter a meaning to save it.'}
                    </p>
                    <button onClick={() => say(selected) || notify('No Persian system voice installed')}>
                      <Volume2 /> Hear word
                    </button>
                    <input
                      placeholder="Meaning (optional override)"
                      value={meaning}
                      onChange={(e) => setMeaning(e.target.value)}
                    />
                    <Button
                      onClick={() => {
                        const en = meaning || vocab.find((v) => v.fa === selected.replace(/[.،؟]/g, ''))?.en;
                        if (en) {
                          saveWord(selected.replace(/[.،؟]/g, ''), en);
                          setMeaning('');
                        } else notify('Enter a meaning first');
                      }}
                    >
                      <Plus /> Save word
                    </Button>
                  </div>
                )}
                {read && (
                  <>
                    <Button secondary onClick={() => setTranslation(!translation)}>
                      {translation ? 'Hide' : 'Show'} translation
                    </Button>
                    {translation && <p>{read.translation}</p>}
                  </>
                )}
                <Button
                  secondary
                  onClick={() => say(readerText) || notify('No Persian system voice installed')}
                >
                  {' '}
                  <Volume2 /> Listen (device voice)
                </Button>
              </div>
            )}
          </>
        )}
        {tab === 'Profile' && (
          <>
            <h1>Your profile</h1>
            <div className="panel profile-top">
              <div className="avatar large">{account.name[0]}</div>
              <div>
                <h2>{account.name}</h2>
                <p>
                  {s.xp} XP · {days} day streak · {s.gems} gems
                </p>
              </div>
              <Button secondary onClick={logout}>
                <LogOut /> Sign out
              </Button>
            </div>
            <div className="panel">
              <h2>Achievements &amp; streak protection</h2>
              <p>Earn gems by completing practice. Keep up to three freezes.</p>
              <div className="word-row">
                <Snowflake />
                <div>
                  <strong>{s.freezes}/3 freezes</strong>
                  <small>Automatically protect a missed day after returning.</small>
                </div>
                <Button
                  secondary
                  disabled={s.freezes >= 3 || s.gems < 25}
                  onClick={() => setS((old) => ({ ...old, freezes: old.freezes + 1, gems: old.gems - 25 }))}
                >
                  25 gems
                </Button>
              </div>
              <div className="word-row">
                <Flame />
                <div>
                  <strong>On Fire</strong>
                  <small>{days >= 7 ? 'Unlocked' : 'Reach a 7-day streak'}</small>
                </div>
                {days >= 7 ? <Check /> : <Lock />}
              </div>
              <div className="word-row">
                <BookMarked />
                <div>
                  <strong>First Chapter</strong>
                  <small>
                    {s.completed.includes('L20') ? 'Unlocked' : 'Complete the short story lesson'}
                  </small>
                </div>
                {s.completed.includes('L20') ? <Check /> : <Lock />}
              </div>
            </div>
            <h2>Skill progress</h2>
            <div className="panel">
              {modalities.map((k) => (
                <div className="skill" key={k}>
                  <div>
                    <strong>{label[k]}</strong>
                    <span>
                      {mastery(s, k) === null
                        ? s.selfReported?.[k] !== undefined
                          ? 'Self-rated ' + s.selfReported[k] + '%'
                          : 'Not assessed'
                        : mastery(s, k) + '% unassisted accuracy'}
                    </span>
                  </div>
                  <div className="bar">
                    <i style={{ width: (mastery(s, k) || 0) + '%' }} />
                  </div>
                </div>
              ))}
              <Button secondary onClick={assessment}>
                Take a skill check
              </Button>
            </div>
            <h2>Practice settings</h2>
            <div className="panel settings">
              <label>
                Daily goal (minutes)
                <input
                  type="number"
                  min="5"
                  max="60"
                  value={s.prefs.goal}
                  onChange={(e) => prefs({ goal: Math.max(5, Math.min(60, Number(e.target.value))) })}
                />
              </label>
              <label>
                Time zone
                <input
                  value={s.prefs.timezone}
                  onChange={(e) => {
                    try {
                      dateKey(new Date(), e.target.value);
                      prefs({ timezone: e.target.value });
                    } catch {}
                  }}
                />
              </label>
              <label>
                Persian name
                <input
                  dir="rtl"
                  value={s.prefs.faName || ''}
                  onChange={(e) => prefs({ faName: e.target.value })}
                  placeholder="آوین"
                />
              </label>
              <label className="toggle">
                <input
                  type="checkbox"
                  checked={s.prefs.reminders}
                  onChange={(e) => prefs({ reminders: e.target.checked })}
                />{' '}
                Enable reminder preference
              </label>
              <label>
                First reminder
                <input type="time" value={s.prefs.time} onChange={(e) => prefs({ time: e.target.value })} />
              </label>
              <label>
                First follow-up (minutes later)
                <input
                  type="number"
                  min="15"
                  max="720"
                  value={s.prefs.follow1}
                  onChange={(e) => prefs({ follow1: Number(e.target.value) })}
                />
              </label>
              <label>
                Final follow-up (minutes later)
                <input
                  type="number"
                  min={s.prefs.follow1 + 1}
                  max="1000"
                  value={s.prefs.follow2}
                  onChange={(e) => prefs({ follow2: Number(e.target.value) })}
                />
              </label>
              <label>
                Quiet hours start
                <input
                  type="time"
                  value={s.prefs.quietStart}
                  onChange={(e) => prefs({ quietStart: e.target.value })}
                />
              </label>
              <label>
                Quiet hours end
                <input
                  type="time"
                  value={s.prefs.quietEnd}
                  onChange={(e) => prefs({ quietEnd: e.target.value })}
                />
              </label>
              <div className="notice">
                Reminder preferences are saved locally. Actual push delivery needs a configured HTTPS backend
                and VAPID keys.
              </div>
              <Button
                secondary
                onClick={() => {
                  const blob = new Blob([JSON.stringify(s, null, 2)], { type: 'application/json' });
                  const a = document.createElement('a');
                  a.href = URL.createObjectURL(blob);
                  a.download = 'zaban-progress.json';
                  a.click();
                  URL.revokeObjectURL(a.href);
                }}
              >
                <Download /> Export my progress
              </Button>
            </div>
          </>
        )}
        {tab === 'Admin' && account.role === 'admin' && (
          <>
            <h1>Administration</h1>
            <p className="muted">Manage synthetic preview users and inspect the seed curriculum.</p>
            <div className="notice">
              Local-only management. Production account invitations, security, AI and scheduled jobs are not
              connected.
            </div>
            <div className="admin-stats">
              <div>
                <Users />
                <strong>{accounts().length}</strong>
                <small>Preview accounts</small>
              </div>
              <div>
                <BookOpen />
                <strong>{lessons.length}</strong>
                <small>Seed lessons</small>
              </div>
              <div>
                <Brain />
                <strong>{lessons.flatMap((l) => l.exercises).length}</strong>
                <small>Exercise items</small>
              </div>
            </div>
            <div className="panel">
              <h2>Invite a learner</h2>
              <form
                className="inline-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!name.trim()) return;
                  const a = invite(name.trim(), budget);
                  setInviteCode(a.code);
                  setName('');
                  setAdminRefresh(adminRefresh + 1);
                }}
              >
                <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Learner name" />
                <input
                  type="number"
                  min="0"
                  value={budget}
                  onChange={(e) => setBudget(Number(e.target.value))}
                  aria-label="Monthly budget"
                />
                <button className="primary">Create invitation</button>
              </form>
              {inviteCode && (
                <div className="notice">
                  <strong>Local invite code</strong>
                  <p className="wrap">{inviteCode}</p>
                  <button
                    onClick={() =>
                      navigator.clipboard
                        .writeText(inviteCode)
                        .then(() => notify('Copied'))
                        .catch(() => notify('Copy the code manually'))
                    }
                  >
                    Copy code
                  </button>
                </div>
              )}
              {accounts().map((a) => (
                <div className="word-row" key={a.id}>
                  <div>
                    <strong>{a.name}</strong>
                    <small>
                      {a.role} · {a.status} · budget ${a.budget}
                    </small>
                  </div>
                  {a.role !== 'admin' && (
                    <button
                      onClick={() => {
                        saveAccounts(
                          accounts().map((x) =>
                            x.id === a.id
                              ? { ...x, status: x.status === 'suspended' ? 'active' : 'suspended' }
                              : x,
                          ),
                        );
                        setAdminRefresh(adminRefresh + 1);
                      }}
                    >
                      {a.status === 'suspended' ? 'Reactivate' : 'Suspend'}
                    </button>
                  )}
                </div>
              ))}
            </div>
            <div className="panel">
              <h2>Curriculum library</h2>
              {lessons.map((l) => (
                <div className="word-row" key={l.id}>
                  <div>
                    <strong>{l.title}</strong>
                    <small>
                      Level {l.level} · {l.exercises.length} items · unreviewed seed
                    </small>
                  </div>
                  <button onClick={() => start(l)}>Preview</button>
                </div>
              ))}
            </div>
            <div className="panel">
              <h2>Integration status</h2>
              <p>
                AI, audio cache, secure account service, push delivery and remote analytics require setup. See
                repository documentation.
              </p>
              <p>{s.flags.length} local exercise flags</p>
            </div>
          </>
        )}
        <footer>
          <span>Zaban · زبان</span>
          <span className="preview-label">Local development preview</span>
        </footer>
      </main>
      <div className="bottom-nav">
        {nav.map(([n, I]) => (
          <button
            className={tab === n ? 'active' : ''}
            key={n}
            onClick={() => {
              setTab(n);
              setReadId(null);
              setMode('');
            }}
          >
            <I size={22} />
            {n}
          </button>
        ))}
        {account.role === 'admin' && (
          <button className={tab === 'Admin' ? 'active' : ''} onClick={() => setTab('Admin')}>
            <Settings size={22} />
            Admin
          </button>
        )}
      </div>
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}
