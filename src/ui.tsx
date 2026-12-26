import type { ReactNode } from 'react';
import { BookOpen, Brain, ChevronDown, Home, Route, User } from 'lucide-react';
import type { Modality } from './content';
export const label: Record<Modality, string> = {
  script: 'Alphabet',
  reading: 'Reading',
  spelling: 'Spelling',
  writing: 'Writing',
  listening: 'Listening',
  speaking: 'Speaking',
  vocabulary: 'Vocabulary',
  register: 'Register',
};
export const nav = [
  ['Home', Home],
  ['Learn', Route],
  ['Review', Brain],
  ['Explore', BookOpen],
  ['Profile', User],
] as const;
export const id = () => crypto.randomUUID();
export function formatPracticeMinutes(minutes: number) {
  return minutes > 0 && minutes < 0.1 ? '<0.1' : String(Math.floor(minutes * 10) / 10);
}
export function formatTime12(t: string): string {
  const [h, m] = t.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return t;
  const ampm = h >= 12 ? 'PM' : 'AM';
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, '0')} ${ampm}`;
}
export const isInstalled = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true);
export function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const normalized = (base64 + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(normalized);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}
export function ZabanLogo({ size = 42 }: { size?: number }) {
  return (
    <img
      className="logo"
      src={`${import.meta.env.BASE_URL}zaban-icon.svg`}
      alt=""
      width={size}
      height={size}
    />
  );
}

export const fa = (s: string) => (
  <span className="fa" lang="fa" dir="rtl">
    {s}
  </span>
);
export function say(text: string, events?: { start: () => void; end: () => void; error: () => void }) {
  if (!('speechSynthesis' in window)) return false;
  const voice = speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith('fa'));
  if (!voice) return false;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'fa-IR';
  u.voice = voice;
  u.rate = 0.85;
  if (events) {
    u.onstart = events.start;
    u.onend = events.end;
    u.onerror = events.error;
  }
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
  return true;
}
export function Button({
  children,
  onClick,
  disabled = false,
  secondary = false,
}: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  secondary?: boolean;
}) {
  return (
    <button className={secondary ? 'secondary' : 'primary'} onClick={onClick} disabled={disabled}>
      {children}
    </button>
  );
}

export function ProfileSection({ title, children }: { title: string; children: ReactNode }) {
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
