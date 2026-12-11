import { Card } from '../../components/ui/Card.jsx';

/** Centered card used by every sign-in screen. Card padding, like every card (00 Section 8.3). */
export function AuthCard({ children, above = null, below = null }) {
  return (
    <div className="mx-auto flex w-full max-w-[480px] flex-col gap-4">
      {above}
      <Card>{children}</Card>
      {below}
    </div>
  );
}

/** Full HingaWeb logo at the top of the log in and sign-up cards (decorative: alt=""). */
export function AuthLogo() {
  return (
    <img
      src="/hingaweb-logo.svg"
      alt=""
      width="80"
      height="80"
      className="mx-auto mb-3 block size-20"
    />
  );
}

export function FormMessage({ children }) {
  if (!children) return null;
  return (
    <div
      role="alert"
      className="rounded-control border-2 border-ink bg-surface px-4 py-3 text-[14px] text-ink"
    >
      {children}
    </div>
  );
}
