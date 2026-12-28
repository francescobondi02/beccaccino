import * as SecureStore from 'expo-secure-store';

import { backendOrigin } from '@/lib/backend';

export type SessionUser = { id: number; username: string };
const storageKey = 'becca.session';

export class SessionHttpError extends Error {
  // Set when the server refuses because the player already sits in a multiplayer room.
  readonly activeRoomCode?: string;
  constructor(readonly status: number, body?: unknown) {
    const active = isRecord(body) && typeof body.activeRoomCode === 'string' ? body.activeRoomCode : undefined;
    super(active ? 'Sei già in una stanza: rientra da lì prima di iniziare un’altra partita.'
      : status === 401 ? 'Accesso non valido.'
      : status === 429 ? 'Troppi tentativi. Attendi prima di riprovare.'
        : status === 403 ? 'Non hai accesso a questa operazione.'
          : status === 404 ? 'Questo account o tavolo non è più disponibile.'
            : status === 409 ? 'Il tavolo è cambiato oppure hai già una partita attiva. Aggiorna e riprova.'
        : status >= 500 ? 'Il server non è disponibile. Riprova tra poco.'
          : `Richiesta non riuscita (HTTP ${status}).`);
    this.activeRoomCode = active;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

const validToken = (token: unknown): token is string => typeof token === 'string' && /^\S+$/.test(token);

export function readUser(value: unknown): SessionUser {
  if (!isRecord(value) || !Number.isInteger(value.id) || typeof value.id !== 'number' || value.id < 1 ||
    typeof value.username !== 'string' || !value.username.trim()) {
    throw new Error('Il server ha restituito un account non valido.');
  }
  return { id: value.id, username: value.username };
}

async function request(origin: string, path: string, signal: AbortSignal, options: RequestInit, timeoutMs = 8_000): Promise<unknown> {
  const url = new URL(path, origin);
  if (url.origin !== origin) throw new Error('La richiesta deve usare il backend della sessione.');
  const controller = new AbortController();
  const cancel = () => controller.abort();
  signal.addEventListener('abort', cancel);
  if (signal.aborted) cancel();
  const timeout = setTimeout(cancel, timeoutMs);
  try {
    const response = await fetch(url.toString(), {
      ...options, credentials: 'omit', cache: 'no-store', signal: controller.signal,
    });
    if (!response.ok) {
      const body: unknown = await (async () => response.json())().catch(() => undefined);
      throw new SessionHttpError(response.status, body);
    }
    try {
      return await response.json();
    } catch (cause) {
      throw new Error('Il server ha restituito una risposta non leggibile.', { cause });
    }
  } catch (error) {
    if (signal.aborted) throw new Error('Richiesta interrotta.');
    if (controller.signal.aborted) throw new Error(`Il server non ha risposto entro ${timeoutMs / 1000} secondi.`);
    if (error instanceof TypeError) throw new Error('Non riesco a raggiungere il server. Controlla la connessione e riprova.');
    throw error;
  } finally {
    clearTimeout(timeout);
    signal.removeEventListener('abort', cancel);
  }
}

export async function clearSession(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(storageKey);
  } catch (cause) {
    throw new Error('Non riesco a rimuovere la sessione dal dispositivo. Riprova.', { cause });
  }
}

async function startSession(
  path: string, statusMessages: Record<number, string>,
  backendUrl: string | undefined, username: string, password: string, signal: AbortSignal,
): Promise<SessionUser> {
  const origin = backendOrigin(backendUrl).origin;
  let body: unknown;
  try {
    body = await request(origin, path, signal, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ username: username.trim(), password }),
    });
  } catch (error) {
    const message = error instanceof SessionHttpError ? statusMessages[error.status] : undefined;
    if (message) throw new Error(message);
    throw error;
  }
  if (!isRecord(body) || !validToken(body.token)) {
    throw new Error('Il server non ha restituito una sessione valida.');
  }
  const user = readUser(body.user);
  if (signal.aborted) throw new Error('Accesso interrotto.');
  try {
    await SecureStore.setItemAsync(storageKey, JSON.stringify({ origin, token: body.token }), {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
  } catch (cause) {
    throw new Error('Non riesco a salvare la sessione in modo sicuro. Riprova.', { cause });
  }
  return user;
}

export const signIn = startSession.bind(null, '/api/users/native/login', {
  401: 'Nome utente o password non corretti.',
});

export const register = startSession.bind(null, '/api/users/native/register', {
  400: 'Il nome utente deve avere da 3 a 20 caratteri e la password almeno 6.',
  409: 'Questo nome utente è già in uso. Scegline un altro.',
});

export async function readSessionCredentials(backendUrl: string | undefined): Promise<{ origin: string; token: string } | null> {
  const origin = backendOrigin(backendUrl).origin;
  let value: string | null;
  try {
    value = await SecureStore.getItemAsync(storageKey);
  } catch (cause) {
    throw new Error('Non riesco a leggere la sessione salvata. Riprova o rimuovila dal dispositivo.', { cause });
  }
  if (value === null) return null;
  let saved: unknown;
  try {
    saved = JSON.parse(value);
  } catch (cause) {
    throw new Error('La sessione salvata non è leggibile. Rimuovila e accedi di nuovo.', { cause });
  }
  if (!isRecord(saved) || typeof saved.origin !== 'string' || !validToken(saved.token)) {
    throw new Error('La sessione salvata non è valida. Rimuovila e accedi di nuovo.');
  }
  if (saved.origin !== origin) return null;
  return { origin, token: saved.token };
}

export async function sessionRequest(
  path: string, signal: AbortSignal, body?: unknown, timeoutMs?: number, method?: 'PATCH' | 'DELETE',
): Promise<unknown> {
  const credentials = await readSessionCredentials(process.env.EXPO_PUBLIC_BACKEND_URL);
  if (!credentials) throw new SessionHttpError(401);
  if (signal.aborted) throw new Error('Richiesta interrotta.');
  return request(credentials.origin, path, signal, {
    method: method ?? (body === undefined ? 'GET' : 'POST'),
    headers: { Authorization: `Bearer ${credentials.token}`, Accept: 'application/json', 'Content-Type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  }, timeoutMs);
}

export async function restoreSession(backendUrl: string | undefined, signal: AbortSignal): Promise<SessionUser | null> {
  const saved = await readSessionCredentials(backendUrl);
  if (!saved) return null;
  const origin = saved.origin;
  try {
    return readUser(await request(origin, '/api/users/me', signal, {
      headers: { Authorization: `Bearer ${saved.token}`, Accept: 'application/json' },
    }));
  } catch (error) {
    if (error instanceof SessionHttpError && error.status === 401) await clearSession();
    throw error;
  }
}
