import { createClient } from '@supabase/supabase-js';
import type { State } from './engine';
const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY;
export const cloudEnabled = import.meta.env.VITE_ZABAN_MODE === 'cloud';

// Supabase clears a successful callback fragment before React may render.
export const initialAuthLink = (() => {
  const callback = new URLSearchParams(location.search);
  for (const [name, value] of new URLSearchParams(location.hash.slice(1))) callback.set(name, value);
  return {
    type: callback.get('type'),
    hasToken: callback.has('access_token') || callback.has('code'),
    failed: callback.has('error') || callback.has('error_code'),
  };
})();

export const supabase =
  cloudEnabled && url && key
    ? createClient(url, key, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
      })
    : null;
export type CloudProfile = {
  id: string;
  name: string;
  role: 'learner' | 'admin';
  status: 'active' | 'suspended';
  monthly_limit_cents: number;
};
export type CloudState = {
  profile: CloudProfile;
  state: State;
  revision: number;
  ai?: { configured: boolean; budget_cents: number };
  push?: { publicKey: string | null };
};
export async function cloudCall<T>(body: Record<string, unknown>): Promise<T> {
  if (!supabase) throw new Error('Cloud configuration is incomplete');
  const { data, error } = await supabase.functions.invoke('zaban-api', { body });
  if (error) {
    try {
      const response = error.context as Response;
      const b = await response.json();
      if (b.error) throw new Error(String(b.error));
    } catch (e) {
      if (e instanceof Error && e.message !== 'Unexpected end of JSON input') throw e;
    }
    throw new Error(error.message);
  }
  return data as T;
}
