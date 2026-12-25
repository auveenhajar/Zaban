import { fresh, type State } from './engine';
export type Account = {
  id: string;
  name: string;
  role: 'learner' | 'admin';
  status: 'active' | 'invited' | 'suspended';
  code: string;
  budget: number;
};
const KEY = 'zaban-preview-accounts-v1';
const initial: Account[] = [
  { id: 'preview-owner', name: 'Auveen', role: 'admin', status: 'active', code: '', budget: 5 },
  { id: 'preview-learner', name: 'Test learner', role: 'learner', status: 'active', code: '', budget: 5 },
];
function read<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null') ?? fallback;
  } catch {
    return fallback;
  }
}
export function accounts() {
  return read(KEY, initial);
}
export function saveAccounts(a: Account[]) {
  localStorage.setItem(KEY, JSON.stringify(a));
}
export function loadState(id: string) {
  return read('zaban-progress-v1:' + id, fresh());
}
export function saveState(id: string, s: State) {
  localStorage.setItem('zaban-progress-v1:' + id, JSON.stringify(s));
}
export function redeem(code: string) {
  const a = accounts(),
    i = a.findIndex((x) => x.status === 'invited' && x.code === code);
  if (i < 0) return null;
  a[i] = { ...a[i], status: 'active', code: '' };
  saveAccounts(a);
  return a[i];
}
export function invite(name: string, budget: number) {
  const a = {
    id: crypto.randomUUID(),
    name,
    role: 'learner' as const,
    status: 'invited' as const,
    code: crypto.randomUUID(),
    budget,
  };
  saveAccounts([...accounts(), a]);
  return a;
}
export function active(id: string) {
  return accounts().find((x) => x.id === id && x.status === 'active');
}
