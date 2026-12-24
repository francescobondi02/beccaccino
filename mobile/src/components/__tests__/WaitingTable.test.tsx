import { render, screen } from '@testing-library/react-native';
import WaitingTable from '../WaitingTable';
import type { RoomPlayer } from '@contract/rooms';

const player = (userId: number, team: 0 | 1): RoomPlayer => ({ id: userId, userId, seat: null, team, isReady: false, botModel: null,
  abandonedAt: null, user: { id: userId, username: `p${userId}` } });

it('keeps every team on the same side of the table whoever is looking', async () => {
  const players = [player(1, 0), player(2, 0), player(3, 1), player(4, 1)];
  const order = async (viewer: number) => {
    const view = await render(<WaitingTable players={players} userId={viewer} botTier={null} canSit={() => false} onSit={() => {}} height={240} />);
    const names = screen.getAllByLabelText(/non ancora pronto/).map((seat) => String(seat.props.accessibilityLabel).split(',')[0].replace(' (tu)', ''));
    await view.unmount();
    return names;
  };
  // top, left, right, bottom: team 1 top and bottom, team 2 on the sides
  expect(await order(1)).toEqual(['p2', 'p3', 'p4', 'p1']);
  expect(await order(3)).toEqual(['p2', 'p3', 'p4', 'p1']);
});
