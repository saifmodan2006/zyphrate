import { createClient } from '@supabase/supabase-js';
import { apiUrl } from './config';
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const auth = url && key ? createClient(url, key) : null;
let recoveryUserId: string | undefined;

// Subscribe before hydration can consume the recovery redirect.
if (typeof window !== 'undefined' && auth) {
  auth.auth.onAuthStateChange((event, session) => {
    if (event === 'PASSWORD_RECOVERY') recoveryUserId = session?.user.id;
    if (event === 'SIGNED_OUT') clearPasswordRecovery();
  });
}

export function isPasswordRecovery(userId: string | undefined) {
  return !!userId && userId === recoveryUserId;
}

export function clearPasswordRecovery() {
  recoveryUserId = undefined;
}

export async function privateApi(path: string, options: RequestInit = {}) {
  if (!auth)
    throw new Error('Account access requires a configured Supabase project.');
  const { data } = await auth.auth.getSession();
  if (!data.session) throw new Error('Sign in to use cloud storage.');
  const response = await fetch(apiUrl + '/v1/' + path, {
    ...options,
    signal: AbortSignal.timeout(12_000),
    headers: {
      Authorization: 'Bearer ' + data.session.access_token,
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  });
  if (!response.ok)
    throw new Error('Cloud service returned HTTP ' + response.status);
  return response;
}
