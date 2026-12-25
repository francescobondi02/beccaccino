import { createContext, useCallback, useContext, useEffect, useRef, useState, type PropsWithChildren } from 'react';
import { AppState } from 'react-native';

import { clearSession, register, restoreSession, SessionHttpError, signIn, type SessionUser } from '@/lib/session';

type SessionState =
  | { status: 'loading' }
  | { status: 'signedOut'; message?: string }
  | { status: 'signedIn'; user: SessionUser; message?: string }
  | { status: 'error'; message: string };

type SessionContextValue = {
  state: SessionState;
  login: (username: string, password: string) => Promise<boolean>;
  register: (username: string, password: string) => Promise<boolean>;
  logout: () => Promise<boolean>;
  retry: () => void;
  // The server renamed the signed-in user: keep the session in step without a reload.
  updateUser: (user: SessionUser) => void;
};
const SessionContext = createContext<SessionContextValue | null>(null);

function restoreFailure(error: unknown): SessionState {
  return error instanceof SessionHttpError && error.status === 401
    ? { status: 'signedOut', message: 'La sessione è scaduta. Accedi di nuovo.' }
    : { status: 'error', message: error instanceof Error ? error.message : 'Impossibile ripristinare la sessione.' };
}

export function SessionProvider({ children }: PropsWithChildren) {
  const [state, setState] = useState<SessionState>({ status: 'loading' });
  const pending = useRef<AbortController | null>(null);
  const perform = useCallback((
    action: (signal: AbortSignal) => Promise<SessionState>,
    failure: (error: unknown) => SessionState | null,
  ): Promise<boolean> => {
    if (pending.current) return Promise.resolve(false);
    const controller = new AbortController();
    pending.current = controller;
    return action(controller.signal).then((next) => {
      if (pending.current !== controller) return false;
      setState(next);
      return true;
    }, (error: unknown) => {
      const next = pending.current === controller ? failure(error) : null;
      if (next) setState(next);
      return false;
    }).finally(() => {
      if (pending.current === controller) pending.current = null;
    });
  }, []);

  const restore = useCallback(async (signal: AbortSignal): Promise<SessionState> => {
    const user = await restoreSession(process.env.EXPO_PUBLIC_BACKEND_URL, signal);
    return user ? { status: 'signedIn', user } : { status: 'signedOut' };
  }, []);
  const retry = useCallback(() => {
    if (pending.current) return;
    setState({ status: 'loading' });
    void perform(restore, restoreFailure);
  }, [perform, restore]);

  useEffect(() => {
    void perform(restore, restoreFailure);
    return () => {
      const controller = pending.current;
      pending.current = null;
      controller?.abort();
    };
  }, [perform, restore]);

  // Foreground check stays silent so open tables keep their sockets: only an expired token signs out.
  useEffect(() => {
    if (state.status !== 'signedIn') return;
    const subscription = AppState.addEventListener('change', (value) => {
      if (value === 'active') void perform(restore, (error) =>
        error instanceof SessionHttpError && error.status === 401 ? restoreFailure(error) : null);
    });
    return () => subscription.remove();
  }, [perform, restore, state.status]);

  const authenticate = async (start: typeof signIn, username: string, password: string) => {
    if (pending.current) return false;
    setState({ status: 'loading' });
    return perform(async (signal) => ({
      status: 'signedIn', user: await start(process.env.EXPO_PUBLIC_BACKEND_URL, username, password, signal),
    }), (error) => ({
      status: 'signedOut', message: error instanceof Error ? error.message : 'Impossibile accedere.',
    }));
  };
  const logout = async () => {
    // While signed in, the only pending work is a silent revalidation: logging out supersedes it.
    if (pending.current && state.status !== 'signedIn') return false;
    pending.current?.abort();
    pending.current = null;
    const previous = state;
    setState({ status: 'loading' });
    return perform(async () => {
      await clearSession();
      return { status: 'signedOut' };
    }, (error) => {
      const message = error instanceof Error ? error.message : 'Impossibile uscire.';
      return previous.status === 'signedIn' ? { ...previous, message } : { status: 'error', message };
    });
  };

  return <SessionContext value={{
    state, logout, retry,
    updateUser: (user) => setState((current) => current.status === 'signedIn' ? { status: 'signedIn', user } : current),
    login: (username, password) => authenticate(signIn, username, password),
    register: (username, password) => authenticate(register, username, password),
  }}>{children}</SessionContext>;
}

export function useSession() {
  const session = useContext(SessionContext);
  if (!session) throw new Error('useSession requires SessionProvider.');
  return session;
}
