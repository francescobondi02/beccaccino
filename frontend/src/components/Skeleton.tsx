export default function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`arcade-skeleton ${className}`} aria-hidden="true" />;
}
