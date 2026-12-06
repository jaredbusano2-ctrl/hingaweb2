import { Card } from './Card.jsx';

/**
 * A count in a card (Phase 15, panel: numbers right-aligned, text left-aligned). The label and the
 * note are text, on the left; the number is on the right, in tabular figures so counts line up.
 */
export function CountCard({ label, value, note = null }) {
  return (
    <Card className="flex flex-col gap-1">
      <div className="flex items-baseline justify-between gap-4">
        <p className="text-[13px] font-semibold uppercase tracking-wide text-ink-muted">{label}</p>
        <p className="text-right text-[32px] font-semibold leading-10 tabular-nums text-ink">
          {value}
        </p>
      </div>
      {note && <p className="text-[13px] text-ink-muted">{note}</p>}
    </Card>
  );
}
