import { fireEvent, render, screen } from '@testing-library/react-native';
import * as SecureStore from 'expo-secure-store';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import ProfileScreen from '@/app/profile';
import { SessionProvider } from '@/context/SessionContext';

const mockNavigate = jest.fn();
const mockDismissTo = jest.fn();
jest.mock('expo-router', () => {
  const { Text } = jest.requireActual('react-native');
  return {
    useRouter: () => ({ canGoBack: () => false, navigate: mockNavigate, dismissTo: mockDismissTo, replace: jest.fn() }),
    Redirect: ({ href }: { href: string }) => <Text>{`Redirect ${href}`}</Text>,
  };
});
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(), setItemAsync: jest.fn(), deleteItemAsync: jest.fn(),
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'device-only',
}));

const originalBackendUrl = process.env.EXPO_PUBLIC_BACKEND_URL;
const user = { id: 7, username: 'Socio' };
const stats = {
  totalGames: 4, wins: 3, winRate: 75, totalPoints: 120,
  recentGames: [{ id: 1, code: 'ABC123', date: '2026-12-22T10:00:00Z', result: 'Vittoria', myTeamPoints: 42, opponentTeamPoints: 35,
    teammates: ['Anna'], opponents: ['Bruno', 'Carla'] }],
};
const fetchMock = jest.fn();
const renderProfile = () => render(
  <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 844, height: 390 }, insets: { top: 0, bottom: 21, left: 44, right: 44 } }}>
    <SessionProvider><ProfileScreen /></SessionProvider>
  </SafeAreaProvider>,
);

beforeEach(() => {
  jest.clearAllMocks();
  process.env.EXPO_PUBLIC_BACKEND_URL = 'https://becca.example';
  jest.spyOn(globalThis, 'fetch').mockImplementation(fetchMock);
  jest.mocked(SecureStore.getItemAsync).mockReset().mockResolvedValue(JSON.stringify({ origin: 'https://becca.example', token: 'test-token' }));
  jest.mocked(SecureStore.deleteItemAsync).mockReset().mockResolvedValue();
  fetchMock.mockReset().mockImplementation(async (url: string, init?: { method?: string; body?: string }) => ({
    ok: true,
    json: async () => (url.endsWith('/stats') ? stats : init?.method === 'PATCH' ? { id: 7, username: JSON.parse(init.body ?? '{}').username } : user),
  }));
});

afterEach(() => {
  if (originalBackendUrl === undefined) delete process.env.EXPO_PUBLIC_BACKEND_URL;
  else process.env.EXPO_PUBLIC_BACKEND_URL = originalBackendUrl;
  jest.restoreAllMocks();
});

it('shows the player statistics and recent games, and leads to the tables', async () => {
  await renderProfile();
  expect(await screen.findByLabelText('Vittorie: 3')).toBeOnTheScreen();
  expect(screen.getByLabelText('% vittorie: 75%')).toBeOnTheScreen();
  expect(screen.getByLabelText(/Vittoria contro Bruno, Carla, 42 a 35/)).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Fammi giocare' }));
  expect(mockNavigate).toHaveBeenCalledWith('/play');
});

it('deletes the account only after confirmation, then returns home signed out', async () => {
  await renderProfile();
  await fireEvent.press(await screen.findByRole('button', { name: 'Elimina account' }));
  expect(fetchMock).not.toHaveBeenCalledWith(expect.stringContaining('/api/users/me'), expect.objectContaining({ method: 'DELETE' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Elimina' }));
  expect(fetchMock).toHaveBeenCalledWith('https://becca.example/api/users/me', expect.objectContaining({ method: 'DELETE' }));
  expect(mockDismissTo).toHaveBeenCalledWith('/');
  expect(SecureStore.deleteItemAsync).toHaveBeenCalled();
});

it('renames the player after validating the new name', async () => {
  await renderProfile();
  await fireEvent.press(await screen.findByRole('button', { name: 'Cambia nome' }));
  await fireEvent.changeText(screen.getByLabelText('Nome utente'), 'ab');
  await fireEvent.press(screen.getByRole('button', { name: 'Salva' }));
  expect(screen.getByText('Da 3 a 20 caratteri.')).toBeOnTheScreen();
  await fireEvent.changeText(screen.getByLabelText('Nome utente'), 'Nuovo Nome');
  await fireEvent.press(screen.getByRole('button', { name: 'Salva' }));
  expect(fetchMock).toHaveBeenCalledWith('https://becca.example/api/users/me',
    expect.objectContaining({ method: 'PATCH', body: JSON.stringify({ username: 'Nuovo Nome' }) }));
  expect(await screen.findByRole('header', { name: 'Nuovo Nome' })).toBeOnTheScreen();
});
