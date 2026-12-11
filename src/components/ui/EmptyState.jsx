/** icon (optional): a lucide icon shown in a blush circle above the title (decorative). */
export function EmptyState({ title, body = '', action = null, icon: Icon = null }) {
  return (
    <div className="flex flex-col items-start gap-2 rounded-card border border-dashed border-line bg-surface p-4">
      {Icon && (
        <span
          aria-hidden="true"
          className="mb-1 flex size-10 items-center justify-center rounded-full bg-blush"
        >
          <Icon className="size-5 text-ink" />
        </span>
      )}
      <p className="text-[17px] font-semibold text-ink">{title}</p>
      {body && <p className="text-[15px] text-ink-muted">{body}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
