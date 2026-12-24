/**
 * The signal the trick leader declared, pinned to their portrait until the trick ends.
 * Screen readers get the announcement from the live region.
 */
const SignalBadge = ({ signal, username }: { signal: string; username?: string }) => (
  <span className="signal-badge" data-signal={signal} data-testid="signal-badge" role="status">
    {username && <span className="sr-only">{username} dichiara </span>}
    {signal}
  </span>
);

export default SignalBadge;
