import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowRight, Check, CheckCircle2, Ear, Flag, Mic, Square, X } from 'lucide-react';
import { exercisePrompt, type Exercise } from './content';
import { matches } from './engine';
import { feedbackLines, practiceFeedback } from './feedback';
import { miniLessons, type MiniLesson, type MiniLessonId } from './mini-lessons';
import { practiceChoices, type PlannedPractice, type Result } from './planner';
import { recordingSampleRate, recordingSeconds, recordingWave } from './practice-audio';
import { answerPronunciation, isPersianExample, pronunciationAnswer } from './pronunciation';
import { Button, fa, id, say } from './ui';

function FeedbackText({ text, example = false }: { text: string; example?: boolean }) {
  return feedbackLines(text).map((line, index) => (
    <p
      key={index}
      className={example ? 'feedback-example' : line.persian ? 'feedback-centered' : undefined}
      dir={line.persian ? 'rtl' : 'ltr'}
      lang={line.persian ? 'fa' : 'en'}
    >
      {line.text}
    </p>
  ));
}

function AnswerKey({ exercise, shownExample }: { exercise: Exercise; shownExample?: string }) {
  const key = (value: string) => value.toLowerCase().replace(/[.!?؟]+$/, '');
  const alreadyShown = new Set(feedbackLines(shownExample ?? '').map((line) => key(line.text)));
  const notes = feedbackLines(exercise.explanation).filter((line) => !alreadyShown.has(key(line.text)));
  const examples = exercise.answers
    .flatMap(feedbackLines)
    .filter((line) => !alreadyShown.has(key(line.text)));
  const exampleKeys = new Set(examples.map((line) => key(line.text)));
  const shown = new Set(notes.map((line) => key(line.text)));
  const bilingual = notes.some((line) => line.persian) && notes.some((line) => !line.persian);
  return [...notes, ...examples.filter((line) => !shown.has(key(line.text)))].map((line, index) => (
    <p
      key={index}
      dir={line.persian ? 'rtl' : 'ltr'}
      lang={line.persian ? 'fa' : 'en'}
      className={
        exampleKeys.has(key(line.text))
          ? 'feedback-example'
          : bilingual || line.persian || !!exercise.audio
            ? 'feedback-centered'
            : undefined
      }
    >
      {line.text}
    </p>
  ));
}

type AudioKind = 'prompt' | 'answer';
type Playback = { kind: AudioKind; status: 'loading' | 'playing' | 'retry' };

function EarButton({
  label,
  status,
  small = false,
  disabled,
  play,
}: {
  label: string;
  status?: Playback['status'];
  small?: boolean;
  disabled?: boolean;
  play: () => void;
}) {
  return (
    <>
      <button
        className={`record ear${small ? ' ear-small' : ''}`}
        data-playback={status}
        aria-label={label}
        aria-busy={status === 'loading'}
        disabled={disabled || status === 'loading' || status === 'playing'}
        onClick={play}
        type="button"
      >
        <Ear size={small ? 24 : 34} aria-hidden="true" />
      </button>
      <span className="sr-only" role="status">
        {status === 'retry' ? 'Audio did not play. Tap to retry.' : ''}
      </span>
    </>
  );
}

export function Runner({
  data,
  onClose,
  onAttempt,
  onMiniLesson,
  onFlag,
  onFinish,
  loadAudio,
}: {
  data: PlannedPractice;
  onClose: (sessionId: string, cursor: number, totalElapsedMs: number) => void | Promise<void>;
  onMiniLesson: (sessionId: string, lessonId: MiniLessonId, totalElapsedMs: number) => void | Promise<number>;
  onAttempt: (
    e: Exercise,
    a: string,
    c: boolean,
    h: boolean,
    id: string,
    result: Result,
    elapsedMs: number,
    meta: {
      skip: boolean;
      unknown?: boolean;
      revealed: boolean;
      played: boolean;
      recording?: Blob;
      totalElapsedMs: number;
    },
  ) => void | Promise<{ result: Result; elapsedMs: number } | void>;
  onFlag: (e: Exercise) => void;
  onFinish: (session: string, min: number, results: Result[], keepLearning: boolean) => void;
  loadAudio?: (e: Exercise, attemptId?: string) => Promise<Blob>;
}) {
  const [i, setI] = useState(data.cursor || 0);
  const [lessonDone, setLessonDone] = useState(!!data.miniLesson?.dismissed);
  const [answer, setAnswer] = useState('');
  const [grade, setGrade] = useState<Result>();
  const [revealed, setRevealed] = useState(false);
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [playback, setPlayback] = useState<Playback>();
  const [triedListening, setTriedListening] = useState(false);
  const [heard, setHeard] = useState(false);
  const [mic, setMic] = useState<'opening' | 'recording' | 'finalizing' | 'idle'>('idle');
  const [recording, setRecording] = useState<Blob>();
  const [replay, setReplay] = useState<string>();
  const session = useRef(data.sessionId || id());
  const attempt = useRef(id());
  const results = useRef<Result[]>([...(data.results || [])]);
  const elapsed = useRef(data.elapsedMs || 0);
  const foregroundStart = useRef<number | null>(document.hidden ? null : performance.now());
  const foregroundMs = useRef(0);
  const inFlight = useRef(false);
  const active = useRef(false);
  const audioPlayer = useRef<HTMLAudioElement | null>(null);
  const audioCache = useRef<Partial<Record<AudioKind, string>>>({});
  const primingClip = useRef<string | undefined>(undefined);
  const speechTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const audioRequest = useRef(0);
  const recorder = useRef<MediaRecorder | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const e = data.exercises[i];
  const online = !!loadAudio;
  const finished = i >= data.exercises.length;
  const choices = e && practiceChoices(data, i);
  const lessonId = !lessonDone && data.miniLesson?.before === i ? data.miniLesson.id : undefined;
  const miniLesson: MiniLesson | undefined = lessonId ? miniLessons[lessonId] : undefined;
  const audioLoading = playback?.status === 'loading';
  const gradeExample = grade?.example && isPersianExample(grade.example) ? grade.example : undefined;
  const modelAnswer = e && pronunciationAnswer(e, gradeExample);
  const phonetics = modelAnswer && answerPronunciation(modelAnswer, e.pronunciation || grade?.pronunciation);
  const answerBlock = modelAnswer && (
    <div className="speak">
      <p className="feedback-example" lang="fa" dir="rtl">
        {modelAnswer}
      </p>
      {phonetics && (
        <p lang="fa-Latn" dir="ltr">
          {phonetics}
        </p>
      )}
      <EarButton
        small
        label="Hear the Persian answer"
        status={playback?.kind === 'answer' ? playback.status : undefined}
        disabled={audioLoading || saving}
        play={() => play('answer', modelAnswer)}
      />
    </div>
  );

  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [i, lessonDone]);
  useEffect(() => {
    active.current = true;
    const visibility = () => {
      if (foregroundStart.current !== null)
        foregroundMs.current += performance.now() - foregroundStart.current;
      foregroundStart.current = document.hidden ? null : performance.now();
    };
    document.addEventListener('visibilitychange', visibility);
    return () => {
      active.current = false;
      document.removeEventListener('visibilitychange', visibility);
      clearTimeout(timer.current);
      recorder.current?.stream.getTracks().forEach((track) => track.stop());
      stopAudio();
      if (primingClip.current) URL.revokeObjectURL(primingClip.current);
      primingClip.current = undefined;
      audioPlayer.current = null;
    };
  }, []);
  useEffect(
    () => () => {
      if (replay) URL.revokeObjectURL(replay);
    },
    [replay],
  );

  function itemDuration() {
    const visible = foregroundStart.current === null ? 0 : performance.now() - foregroundStart.current;
    return Math.round(Math.max(0, Math.min(120000, foregroundMs.current + visible)));
  }

  function restartClock() {
    foregroundMs.current = 0;
    foregroundStart.current = document.hidden ? null : performance.now();
  }

  async function continueFromLesson() {
    if (!lessonId || inFlight.current) return;
    inFlight.current = true;
    setSaving(true);
    setMessage('');
    const total = elapsed.current + itemDuration();
    try {
      elapsed.current = (await onMiniLesson(session.current, lessonId, total)) ?? total;
      restartClock();
      setLessonDone(true);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not save the mini-lesson. Try again.');
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  async function close() {
    if (inFlight.current) return;
    inFlight.current = true;
    setSaving(true);
    setMessage('');
    try {
      await onClose(session.current, i + (grade ? 1 : 0), elapsed.current + (grade ? 0 : itemDuration()));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not save your time. Tap X to try again.');
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  async function submit({
    skip = false,
    unknown = false,
    self,
  }: { skip?: boolean; unknown?: boolean; self?: boolean } = {}) {
    if (inFlight.current || grade || (e.kind === 'speak' && mic !== 'idle')) return;
    if (document.activeElement instanceof HTMLTextAreaElement) document.activeElement.blur();
    const assessed = !skip && (!e.audio || heard) && (!revealed || self !== undefined);
    const correct = !skip && !unknown && (self ?? matches(e, answer));
    const local = {
      exerciseId: e.id,
      skill: e.skill,
      correct,
      assessed,
      selfRated: self !== undefined,
      unknown,
    };
    const duration = itemDuration();
    inFlight.current = true;
    setSaving(true);
    setMessage('');
    try {
      const saved = await onAttempt(
        e,
        unknown ? '' : answer,
        correct,
        revealed || self !== undefined,
        attempt.current,
        local,
        duration,
        {
          skip,
          unknown,
          revealed,
          played: heard,
          recording: online && !skip && !unknown ? recording : undefined,
          totalElapsedMs: elapsed.current + duration,
        },
      );
      const result = saved?.result ?? local;
      elapsed.current = saved?.elapsedMs ?? elapsed.current + duration;
      results.current.push(result);
      setGrade(result);
      setRecording(undefined);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Could not check your answer. Try again.');
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  async function play(kind: AudioKind, text: string) {
    if (kind === 'prompt') setTriedListening(true);
    const request = ++audioRequest.current;
    clearTimeout(speechTimer.current);
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    const current = () => active.current && request === audioRequest.current;
    const started = () => {
      if (!current()) return;
      clearTimeout(speechTimer.current);
      setPlayback({ kind, status: 'playing' });
      if (kind === 'prompt') setHeard(true);
    };
    const ended = () => {
      if (!current()) return;
      clearTimeout(speechTimer.current);
      setPlayback(undefined);
    };
    const failed = () => {
      if (!current()) return;
      clearTimeout(speechTimer.current);
      setPlayback({ kind, status: 'retry' });
    };
    setPlayback({ kind, status: 'loading' });
    if (loadAudio) {
      const player = (audioPlayer.current ??= new Audio());
      player.onended = null;
      player.onerror = null;
      player.onpause = null;
      player.pause();
      let playDeadline: ReturnType<typeof setTimeout> | undefined;
      try {
        let url = audioCache.current[kind];
        if (!url) {
          // iOS grants playback to the media element used in the tap handler. Native media also
          // uses the phone's media volume, unlike Web Audio in the iOS silent-mode audio category.
          primingClip.current ??= URL.createObjectURL(
            new Blob([recordingWave(new Float32Array(800))], { type: 'audio/wav' }),
          );
          player.src = primingClip.current;
          void player.play().catch(() => {});
          const blob = await loadAudio(e, kind === 'answer' ? grade?.attemptId : undefined);
          if (!current()) return;
          if (!blob.size) throw new Error('Empty clip');
          url = audioCache.current[kind] = URL.createObjectURL(blob);
        }
        if (player.src !== url) player.src = url;
        else player.currentTime = 0;
        player.onended = ended;
        player.onerror = () => {
          URL.revokeObjectURL(url);
          delete audioCache.current[kind];
          failed();
        };
        await Promise.race([
          player.play(),
          new Promise<never>((_, reject) => {
            playDeadline = setTimeout(() => reject(new Error('Audio did not start')), 4500);
          }),
        ]);
        if (!current()) return;
        if (player.ended) {
          if (kind === 'prompt') setHeard(true);
          ended();
        } else {
          player.onpause = ended;
          started();
        }
        return;
      } catch {
        if (!current()) return;
        player.onended = null;
        player.onerror = null;
        player.onpause = null;
        player.pause();
      } finally {
        clearTimeout(playDeadline);
      }
    }
    try {
      speechTimer.current = setTimeout(failed, 3500);
      if (!say(text, { start: started, end: ended, error: failed })) failed();
    } catch {
      failed();
    }
  }

  function stopAudio() {
    audioRequest.current++;
    clearTimeout(speechTimer.current);
    const player = audioPlayer.current;
    if (player) {
      player.onended = null;
      player.onerror = null;
      player.onpause = null;
      player.pause();
      player.removeAttribute('src');
      player.load();
    }
    Object.values(audioCache.current).forEach((url) => URL.revokeObjectURL(url));
    audioCache.current = {};
    if ('speechSynthesis' in window) speechSynthesis.cancel();
  }

  async function capture() {
    if (mic === 'recording' && recorder.current?.state === 'recording') {
      setMic('finalizing');
      recorder.current.stop();
      return;
    }
    if (mic !== 'idle') return;
    let stream: MediaStream | undefined;
    setMic('opening');
    setMessage('');
    setReplay(undefined);
    setRecording(undefined);
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1 } });
      if (!active.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      const r = new MediaRecorder(stream, { audioBitsPerSecond: 32000 });
      recorder.current = r;
      const chunks: Blob[] = [];
      r.ondataavailable = (event) => chunks.push(event.data);
      r.onstop = async () => {
        clearTimeout(timer.current);
        r.stream.getTracks().forEach((track) => track.stop());
        recorder.current = null;
        if (!active.current) return;
        const clip = new Blob(chunks, { type: r.mimeType || chunks[0]?.type });
        try {
          if (!clip.size) setMessage('Nothing was recorded. Try again.');
          else if (online) {
            const decoder = new OfflineAudioContext(1, 1, recordingSampleRate);
            const audio = await decoder.decodeAudioData(await clip.arrayBuffer());
            if (active.current)
              setRecording(new Blob([recordingWave(audio.getChannelData(0))], { type: 'audio/wav' }));
          } else setReplay(URL.createObjectURL(clip));
        } catch {
          if (active.current) setMessage('Could not prepare your recording. Try recording again or skip.');
        } finally {
          if (active.current) setMic('idle');
        }
      };
      r.onerror = () => {
        if (active.current) setMessage('Recording was interrupted. Try again.');
      };
      r.start();
      setMic('recording');
      timer.current = setTimeout(() => {
        if (r.state !== 'recording') return;
        setMic('finalizing');
        r.stop();
      }, recordingSeconds * 1000);
    } catch {
      stream?.getTracks().forEach((track) => track.stop());
      setMic('idle');
      setMessage(
        online
          ? 'Microphone access is unavailable. Check your permissions or skip without a score.'
          : 'Microphone access is unavailable. You can still practice aloud.',
      );
    }
  }

  function next() {
    stopAudio();
    setPlayback(undefined);
    setTriedListening(false);
    setI(i + 1);
    setAnswer('');
    setGrade(undefined);
    setRevealed(false);
    setMessage('');
    setReplay(undefined);
    setHeard(false);
    restartClock();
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
          <h1 dir="rtl" lang="fa">
            آفرین!
          </h1>
          <h2>{data.assessment ? 'Starting point saved' : 'Practice complete'}</h2>
          <p>
            {data.assessment
              ? 'Your next exercises will adapt to each skill.'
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
  const busy = saving || audioLoading || mic !== 'idle';
  const progressHeader = (
    <div className="runner-top">
      <button aria-label="Close lesson" disabled={saving} onClick={close}>
        <X />
      </button>
      <div
        className="bar"
        role="progressbar"
        aria-label="Practice progress"
        aria-valuemin={0}
        aria-valuenow={i}
        aria-valuemax={data.exercises.length}
      >
        <i style={{ width: (100 * i) / data.exercises.length + '%' }} />
      </div>
      <span>
        {i + 1}/{data.exercises.length}
      </span>
    </div>
  );
  if (miniLesson)
    return (
      <div className="runner" dir="ltr">
        {progressHeader}
        <article className="exercise-card mini-lesson" aria-labelledby="mini-lesson-title">
          <p className="eyebrow">Mini-lesson</p>
          <h1 id="mini-lesson-title">{miniLesson.title}</h1>
          <p>{miniLesson.rule}</p>
          <div className="mini-lesson-examples">
            {miniLesson.examples.map((example) => (
              <div key={example.fa}>
                <p className="mini-lesson-persian" lang="fa" dir="rtl">
                  {example.fa}
                </p>
                <p lang="en" dir="ltr">
                  {example.en}
                </p>
                {example.note && <small>{example.note}</small>}
              </div>
            ))}
          </div>
          <p className="mini-lesson-tip">
            <strong>What to look for:</strong> {miniLesson.tip}
          </p>
          {message && (
            <div className="notice" role="status">
              {message}
            </div>
          )}
          <div className="runner-actions">
            <Button disabled={saving} onClick={continueFromLesson}>
              Practice this <ArrowRight />
            </Button>
            <button className="text-button" disabled={saving} onClick={continueFromLesson}>
              Skip mini-lesson
            </button>
          </div>
        </article>
      </div>
    );
  return (
    <div className="runner" dir="ltr">
      {progressHeader}
      <div className="exercise-card" key={i}>
        <h1 dir="auto">{exercisePrompt(e)}</h1>
        {e.persian && (
          <div className="prompt-persian" lang="fa" dir="auto">
            {e.persian}
          </div>
        )}
        {e.audio && (
          <div className="speak">
            <EarButton
              label="Tap to hear the audio"
              status={playback?.kind === 'prompt' ? playback.status : undefined}
              disabled={audioLoading || saving}
              play={() => play('prompt', e.audio!)}
            />
            <p aria-hidden="true">Tap to hear the audio</p>
            {triedListening && !revealed && !grade && (
              <button className="text-button" disabled={saving} onClick={() => setRevealed(true)}>
                Reveal transcript
              </button>
            )}
            {revealed && <div className="prompt-persian">{fa(e.audio)}</div>}
          </div>
        )}
        {choices?.length ? (
          <div className="choices">
            {choices.map((c) => (
              <button
                className={answer === c ? 'chosen' : ''}
                key={c}
                onClick={() => setAnswer(c)}
                aria-pressed={answer === c}
                disabled={saving || !!grade}
                dir="auto"
              >
                {c}
              </button>
            ))}
          </div>
        ) : e.kind === 'speak' ? (
          <div className="speak">
            <button
              className={'record ' + (mic === 'recording' ? 'recording' : '')}
              onClick={capture}
              aria-label={
                mic === 'recording' ? 'Stop recording' : recording ? 'Record again' : 'Record answer'
              }
              disabled={saving || !!grade || mic === 'opening' || mic === 'finalizing'}
            >
              {mic === 'recording' ? <Square size={30} /> : <Mic size={34} />}
            </button>
            <p>
              {mic === 'recording'
                ? 'Recording… tap to stop'
                : mic === 'opening'
                  ? 'Opening microphone…'
                  : recording
                    ? 'Recording ready to check'
                    : online
                      ? 'Tap to record your answer'
                      : 'Tap to record or say it aloud'}
            </p>
            {!online && (
              <>
                {replay && <audio controls src={replay} />}
                <p className="muted">Preview recording stays on this device.</p>
                <Button secondary onClick={() => setRevealed(true)} disabled={busy || !!grade}>
                  Reveal model response
                </Button>
                {revealed && !grade && (
                  <div className="feedback">
                    {answerBlock || <AnswerKey exercise={e} />}
                    <div className="inline-form">
                      <Button onClick={() => submit({ self: true })} disabled={busy}>
                        I recalled it
                      </Button>
                      <Button secondary onClick={() => submit({ self: false })} disabled={busy}>
                        Needs work
                      </Button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        ) : (
          <textarea
            dir={answer ? 'auto' : 'rtl'}
            placeholder="پاسخ شما…"
            value={answer}
            maxLength={2000}
            disabled={saving || !!grade}
            onChange={(event) => setAnswer(event.target.value)}
          />
        )}
        {message && (
          <div className="notice" role="status">
            {message}
          </div>
        )}
        {grade && (
          <div className={'feedback ' + (grade.correct ? 'good' : 'bad')} aria-live="polite">
            <strong>
              {grade.assessed === false
                ? 'Not scored'
                : grade.unknown
                  ? 'Let’s review the answer'
                  : grade.correct
                    ? 'Well done!'
                    : 'Keep practicing'}
            </strong>
            {answerBlock}
            {grade.transcript && (
              <>
                <p>Heard:</p>
                <FeedbackText text={grade.transcript} example />
              </>
            )}
            {grade.feedback && (
              <p dir="ltr" lang="en">
                {practiceFeedback(grade.feedback, grade.correct)}
              </p>
            )}
            {!answerBlock && (
              <>
                {gradeExample && <FeedbackText text={gradeExample} example />}
                <AnswerKey exercise={e} shownExample={gradeExample} />
              </>
            )}
            {!grade.correct && !grade.unknown && e.kind === 'type' && !online && (
              <small>Preview checks known answers only.</small>
            )}
          </div>
        )}
        <div className="runner-actions">
          {grade ? (
            <Button onClick={next}>
              Continue <ArrowRight />
            </Button>
          ) : (
            (e.kind !== 'speak' || online) && (
              <Button
                onClick={() => submit()}
                disabled={
                  busy ||
                  (e.kind === 'speak' ? !recording : !answer.trim() || (!!e.audio && !heard && !revealed))
                }
              >
                {saving ? 'Checking…' : 'Check answer'}
              </Button>
            )
          )}
          {!grade && (
            <>
              <Button secondary disabled={busy} onClick={() => submit({ unknown: true })}>
                I don't know
              </Button>
              <button className="text-button" disabled={busy} onClick={() => submit({ skip: true })}>
                Skip this exercise
              </button>
            </>
          )}
          <button
            className="text-button"
            disabled={saving}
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
