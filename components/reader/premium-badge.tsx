export function PremiumBadge({ className = "" }: { className?: string }) {
  return <span className={`text-xs uppercase tracking-widest text-accent ${className}`}>◆ Premium</span>;
}
