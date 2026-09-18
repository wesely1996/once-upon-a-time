export function PremiumBadge({ className = "" }: { className?: string }) {
  return (
    <span className={`text-accent ${className}`}>
      <span aria-hidden>◆ </span>Premium
    </span>
  );
}
