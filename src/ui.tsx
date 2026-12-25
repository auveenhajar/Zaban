import React from 'react';
import { BookOpen, Brain, Home, Route, User } from 'lucide-react';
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
export const fa = (s: string) => (
  <span className="fa" lang="fa" dir="rtl">
    {s}
  </span>
);
export function say(text: string) {
  if (!('speechSynthesis' in window)) return false;
  const voice = speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith('fa'));
  if (!voice) return false;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'fa-IR';
  u.voice = voice;
  u.rate = 0.85;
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
  children: React.ReactNode;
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
