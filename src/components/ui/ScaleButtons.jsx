import { useRef } from 'react';
import { Check, CircleCheck } from 'lucide-react';
import { cx } from './cx.js';

/**
 * A row of answer buttons that behaves as a radio group (arrow keys move the choice).
 * options: { value, label }[]; value: selected value or null.
 * icon (optional): a lucide icon shown beside the question as a visual anchor (aria-hidden).
 * markAnswered: show a small check (aria-hidden) once a value is chosen.
 * legendRef (optional): makes the question text a focus target (tabindex -1, no outline), so a
 * step-by-step form can move focus to it.
 * The chosen answer is highlighted at once: blush-strong background, ink border, and a small check
 * badge centred above it (aria-checked carries the state for screen readers).
 */
export function ScaleButtons({
  name,
  legend,
  hint = '',
  options,
  value,
  onChange,
  icon: Icon = null,
  markAnswered = false,
  legendRef = null,
}) {
  const refs = useRef([]);
  const index = options.findIndex((o) => o.value === value);
  const focusable = index === -1 ? 0 : index;
  // Every check-in scale has five answers; on narrow phones they take two rows (see below).
  const twoRows = options.length === 5;

  const move = (to) => {
    const i = (to + options.length) % options.length;
    onChange(options[i].value);
    refs.current[i]?.focus();
  };

  const onKeyDown = (e, i) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      move(i + 1);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      move(i - 1);
    }
  };

  return (
    <div
      role="radiogroup"
      aria-labelledby={`${name}-legend`}
      aria-describedby={hint ? `${name}-hint` : undefined}
    >
      <div className="flex items-start gap-3">
        {Icon && (
          <span
            aria-hidden="true"
            className="flex size-8 shrink-0 items-center justify-center rounded-control bg-blush"
          >
            <Icon className="size-[18px] text-ink" />
          </span>
        )}
        <p
          id={`${name}-legend`}
          ref={legendRef}
          tabIndex={legendRef ? -1 : undefined}
          data-route-focus={legendRef ? '' : undefined}
          className="flex-1 text-[16px] font-semibold text-ink"
        >
          {legend}
        </p>
        {markAnswered && value != null && (
          <CircleCheck aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-ink" />
        )}
      </div>
      {hint && (
        <p id={`${name}-hint`} className="mt-1 text-[13px] text-ink-muted">
          {hint}
        </p>
      )}
      {/* Mobile pass (2026-12-13): below 420 px a five-answer scale takes two rows at 13 px: three
          answers, then two that share the whole row. Every answer ("Somewhat", "Overwhelmed")
          then fits whole on one line down to 320 px, with no hyphen, also when chosen (bold).
          From 420 px it is one row of five, 12 px below sm. Words never break mid-word; the
          hyphen stays only as a last resort. */}
      <div
        className={cx(
          'mt-3 grid sm:gap-2',
          twoRows
            ? 'grid-cols-6 gap-1.5 min-[420px]:grid-cols-5 min-[420px]:gap-[3px]'
            : 'grid-cols-5 gap-[3px]',
        )}
      >
        {options.map((o, i) => {
          const selected = o.value === value;
          return (
            <button
              key={o.value}
              ref={(el) => (refs.current[i] = el)}
              type="button"
              role="radio"
              aria-checked={selected}
              tabIndex={i === focusable ? 0 : -1}
              onClick={() => onChange(o.value)}
              onKeyDown={(e) => onKeyDown(e, i)}
              className={cx(
                'relative min-h-11 rounded-control border py-1 leading-tight hyphens-auto transition-colors duration-150 ease-out [overflow-wrap:normal] [word-break:normal] sm:px-2 sm:text-[14px]',
                twoRows
                  ? cx(
                      i < 3 ? 'col-span-2' : 'col-span-3',
                      'px-1 text-[13px] min-[420px]:col-span-1 min-[420px]:px-0 min-[420px]:text-[12px]',
                    )
                  : 'px-0 text-[12px]',
                selected
                  ? 'border-ink bg-blush-strong font-semibold text-ink'
                  : 'border-line bg-blush text-ink',
              )}
            >
              {selected && (
                <span
                  aria-hidden="true"
                  className="absolute -top-2 left-1/2 flex size-4 -translate-x-1/2 items-center justify-center rounded-full bg-action text-action-ink"
                >
                  <Check className="size-3" strokeWidth={3} />
                </span>
              )}
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
