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
import { label, nav, id, fa, say, Button } from './ui';
export function Runner({
  data,
  onClose,
  onAttempt,
  onFlag,
  onFinish,
}: {
  data: PlannedPractice;
  onClose: () => void;
  onAttempt: (
    e: Exercise,
    a: string,
    c: boolean,
    h: boolean,
    id: string,
    result: Result,
    elapsedMs: number,
    meta: { skip: boolean; revealed: boolean; played: boolean; self?: boolean },
  ) => void | Promise<void>;
  onFlag: (e: Exercise) => void;
  onFinish: (session: string, min: number, results: Result[], keepLearning: boolean) => void;
}) {
  const [i, setI] = useState(data.cursor || 0),
    [answer, setAnswer] = useState(''),
    [checked, setChecked] = useState(false),
    [correct, setCorrect] = useState(false),
    [revealed, setRevealed] = useState(false),
    [message, setMessage] = useState(''),
    [recording, setRecording] = useState(false),
    [clip, setClip] = useState(''),
    [finished, setFinished] = useState((data.cursor || 0) >= data.exercises.length),
    [syncing, setSyncing] = useState(false),
    [syncFailed, setSyncFailed] = useState(false);
  const session = useRef(data.sessionId || id()),
    attempt = useRef(id()),
    results = useRef<Result[]>([...(data.results || [])]),
    rec = useRef<MediaRecorder | null>(null),
    stream = useRef<MediaStream | null>(null),
    itemStart = useRef(Date.now()),
    elapsed = useRef(data.elapsedMs || 0),
    graded = useRef(false),
    played = useRef(false),
    retry = useRef<(() => void) | null>(null);
  const e = data.exercises[i];
  useEffect(
    () => () => {
      stream.current?.getTracks().forEach((t) => t.stop());
    },
    [],
  );
  useEffect(
    () => () => {
      if (clip) URL.revokeObjectURL(clip);
    },
    [clip],
  );
  function grade(self?: boolean, skip = false) {
    if (graded.current) return;
    graded.current = true;
    const c = skip ? false : (self ?? matches(e, answer)),
      assessed = !skip && (!e.audio || played.current) && (!revealed || self !== undefined),
      result: Result = {
        exerciseId: e.id,
        skill: e.skill,
        correct: c,
        assessed,
        selfRated: self !== undefined,
      };
    const dur = Math.max(0, Math.min(120000, Date.now() - itemStart.current));
    elapsed.current += dur;
    setCorrect(c);
    setChecked(true);
    results.current.push(result);
    const send = () => {
      try {
        const pending = onAttempt(
          e,
          answer,
          c,
          revealed || self !== undefined,
          attempt.current,
          result,
          dur,
          { skip, revealed, played: played.current, self },
        );
        if (pending instanceof Promise) {
          setSyncing(true);
          setSyncFailed(false);
          pending
            .then(() => {
              setSyncing(false);
              retry.current = null;
            })
            .catch((err) => {
              setSyncing(false);
              setSyncFailed(true);
              setMessage(err instanceof Error ? err.message : 'Progress was not saved. Retry.');
            });
        }
      } catch (err) {
        setSyncFailed(true);
        setMessage('Progress was not saved. Retry.');
      }
    };
    retry.current = send;
    send();
  }
  async function capture() {
    if (recording) {
      rec.current?.stop();
      setRecording(false);
      return;
    }
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ audio: true });
      const r = new MediaRecorder(stream.current);
      rec.current = r;
      const chunks: Blob[] = [];
      r.ondataavailable = (x) => chunks.push(x.data);
      r.onstop = () => {
        setClip(URL.createObjectURL(new Blob(chunks, { type: r.mimeType })));
        stream.current?.getTracks().forEach((t) => t.stop());
      };
      r.start();
      setRecording(true);
    } catch {
      setMessage('Microphone permission unavailable. You may self-practice aloud.');
    }
  }
  function next() {
    if (syncing || syncFailed) return;
    if (i === data.exercises.length - 1) {
      setFinished(true);
      return;
    }
    setI(i + 1);
    setAnswer('');
    setChecked(false);
    setCorrect(false);
    setRevealed(false);
    setMessage('');
    setClip('');
    graded.current = false;
    played.current = false;
    itemStart.current = Date.now();
    attempt.current = id();
  }
  function finish(keep: boolean) {
    onFinish(session.current, elapsed.current / 60000, results.current, keep);
  }
  if (finished)
    return (
      <div className="runner">
        <div className="exercise-card finish">
          <div className="finish-icon">
            <CheckCircle2 size={60} />
          </div>
          <h1>آفرین!</h1>
          <h2>{data.assessment ? 'Starting point saved' : 'Practice complete'}</h2>
          <p>
            {data.assessment
              ? 'Your next exercises will adapt to each skill. Speaking is self-rated until transcription is connected.'
              : results.current.filter((r) => r.correct && r.assessed !== false && !r.selfRated).length +
                ' unassisted correct · ' +
                results.current.length +
                ' exercises'}
          </p>
          {data.adaptive && (
            <Button onClick={() => finish(true)}>
              {data.assessment ? 'Start my personalized practice' : 'Keep practicing'} <ArrowRight />
            </Button>
          )}
          <Button secondary={!!data.adaptive} onClick={() => finish(false)}>
            Done <Check />
          </Button>
        </div>
      </div>
    );
  if (!e)
    return (
      <div className="runner">
        <Button onClick={onClose}>Return home</Button>
      </div>
    );
  const reason = data.reasons?.[e.id];
  const choice = !!e.choices?.length;
  return (
    <div className="runner">
      <div className="runner-top">
        <button aria-label="Close lesson" disabled={syncing} onClick={onClose}>
          <X />
        </button>
        <div className="bar">
          <i style={{ width: (100 * i) / data.exercises.length + '%' }} />
        </div>
        <span>
          {i + 1}/{data.exercises.length}
        </span>
      </div>
      <div className="exercise-card">
        <p className="eyebrow">
          {data.title} · {label[e.skill]}
          {reason === 'due' || reason === 'weak' || reason === 'saved' ? ' · RECALL' : ''}
        </p>
        <h1>{e.prompt}</h1>
        {e.persian && (
          <div className="prompt-persian" lang="fa" dir="auto">
            {e.persian}
          </div>
        )}
        {e.audio && (
          <div>
            <Button
              secondary
              onClick={() => {
                if (say(e.audio!)) {
                  played.current = true;
                  setMessage('');
                } else
                  setMessage(
                    'No Persian system voice available. You can skip or reveal the text, without a listening score.',
                  );
              }}
            >
              <Volume2 /> Play audio
            </Button>
            <button className="text-button" onClick={() => setRevealed(true)}>
              Reveal transcript
            </button>
            {revealed && <div className="prompt-persian">{fa(e.audio)}</div>}
          </div>
        )}
        {choice ? (
          <div className="choices">
            {e.choices?.map((c) => (
              <button
                className={answer === c ? 'chosen' : ''}
                key={c}
                onClick={() => setAnswer(c)}
                disabled={checked}
              >
                {c}
              </button>
            ))}
          </div>
        ) : e.kind === 'speak' ? (
          <div className="speak">
            <button
              className={'record ' + (recording ? 'recording' : '')}
              onClick={capture}
              disabled={checked}
            >
              <Mic size={34} />
            </button>
            <p>{recording ? 'Recording… tap to stop' : 'Tap to record or say it aloud'}</p>
            {clip && <audio controls src={clip} />}
            <p className="muted">Local recording only; evaluate your own speaking honestly.</p>
            <Button secondary onClick={() => setRevealed(true)}>
              Reveal model response
            </Button>
            {revealed && (
              <div className="feedback">
                {fa(e.answers.join(' / ') || e.explanation)}
                <div className="inline-form">
                  <Button onClick={() => grade(true)} disabled={checked}>
                    I recalled it
                  </Button>
                  <Button secondary onClick={() => grade(false)} disabled={checked}>
                    Needs work
                  </Button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <textarea
            dir="rtl"
            lang="fa"
            placeholder="پاسخ شما…"
            value={answer}
            disabled={checked}
            onChange={(x) => setAnswer(x.target.value)}
          />
        )}
        {message && <div className="notice">{message}</div>}
        {checked && (
          <div className={'feedback ' + (correct ? 'good' : 'bad')}>
            <strong>
              {results.current.at(-1)?.assessed === false
                ? 'Not scored'
                : correct
                  ? 'Well done!'
                  : 'Keep practicing'}
            </strong>
            <p>{e.explanation}</p>
            <div className="fa" dir="rtl">
              {e.answers.join(' / ')}
            </div>
            {!correct && e.kind === 'type' && (
              <small>Local grading checks known alternatives only. AI validation is not connected.</small>
            )}
          </div>
        )}
        <div className="runner-actions">
          {checked ? (
            syncFailed ? (
              <Button onClick={() => retry.current?.()}>Retry saving</Button>
            ) : (
              <Button disabled={syncing} onClick={next}>
                {syncing ? 'Saving…' : 'Continue'} <ArrowRight />
              </Button>
            )
          ) : e.kind !== 'speak' ? (
            <Button onClick={() => grade()} disabled={!answer.trim()}>
              Check answer
            </Button>
          ) : null}
          {!checked && (
            <button className="text-button" onClick={() => grade(undefined, true)}>
              Skip this exercise
            </button>
          )}
          <button
            className="text-button"
            onClick={() => {
              onFlag(e);
              setMessage('Flagged for review.');
            }}
          >
            <Flag size={16} /> Report exercise
          </button>
        </div>
      </div>
    </div>
  );
}
