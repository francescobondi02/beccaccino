import { fireEvent, render, screen } from '@testing-library/react-native';
import WaitingTable from '../WaitingTable';
import type { RoomPlayer } from '@contract/rooms';

const player = (userId: number, team: 0 | 1 | null, seat: number | null): RoomPlayer => ({ id: userId, userId, seat, team, isReady: false,
  botModel: null, abandonedAt: null, user: { id: userId, username: `p${userId}` } });
const table = (players: RoomPlayer[], viewer: number, onSit = jest.fn()) =>
  render(<WaitingTable players={players} userId={viewer} botTier={null} canSit={() => true} onSit={onSit} height={240} />);

it('places everyone by their seat, the same for every viewer', async () => {
  const players = [player(1, 0, 0), player(2, 0, 2), player(3, 1, 1), player(4, 1, 3)];
  const order = async (viewer: number) => {
    const view = await table(players, viewer);
    const names = screen.getAllByLabelText(/non ancora pronto/).map((seat) => String(seat.props.accessibilityLabel).split(',')[0].replace(' (tu)', ''));
    await view.unmount();
    return names;
  };
  // top, left, right, bottom
  expect(await order(1)).toEqual(['p2', 'p3', 'p4', 'p1']);
  expect(await order(3)).toEqual(['p2', 'p3', 'p4', 'p1']);
});

it('keeps a player on the seat they chose even when the seat before it is empty', async () => {
  await table([player(1, 0, 2)], 1);
  // The only player sits on top: the bottom seat of their team stays open.
  expect(screen.getByLabelText(/^p1/)).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Siediti nella squadra 1, in basso' })).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Siediti nella squadra 1, in alto' })).toBeNull();
});

it('asks for the exact seat that was tapped', async () => {
  const onSit = jest.fn();
  await table([player(1, 0, 0)], 1, onSit);
  await fireEvent.press(screen.getByRole('button', { name: 'Siediti nella squadra 2, a destra' }));
  expect(onSit).toHaveBeenCalledWith(3);
});
