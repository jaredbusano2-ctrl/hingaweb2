import { forwardRef, useEffect, useRef, useState } from 'react';
import { FIELD_MAX } from '../../config/field-sizes.js';
import { t, tCount } from '../../copy/index.js';
import { cx } from './cx.js';

/** How long typing must pause before screen readers hear how many characters are left. */
const ANNOUNCE_AFTER_MS = 1000;

// Free text is stored, never analyzed (2.1.6.2.7). This component does nothing with the text
// except show it and report its length.
// Dec 2026 (panel): the count of characters used sits under the field, against the limit from the
// data dictionary (FIELD_MAX.note). It is part of the field's description, and once typing pauses a
// status line tells screen-reader users how many characters are left.
export const Textarea = forwardRef(function Textarea(
  {
    invalid = false,
    rows = 5,
    maxLength = FIELD_MAX.note,
    className = '',
    id,
    value,
    onChange,
    'aria-describedby': describedBy,
    ...rest
  },
  ref,
) {
  const own = useRef(null);
  const timer = useRef(0);
  const [typed, setTyped] = useState(0);
  const [left, setLeft] = useState('');
  // A controlled field counts its value; an uncontrolled one counts what is in the box.
  const length = value != null ? String(value).length : typed;

  useEffect(() => {
    if (value == null && own.current) setTyped(own.current.value.length);
  }, [value]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const setRefs = (node) => {
    own.current = node;
    if (typeof ref === 'function') ref(node);
    else if (ref) ref.current = node;
  };
  const handleChange = (e) => {
    const n = e.target.value.length;
    setTyped(n);
    clearTimeout(timer.current);
    timer.current = setTimeout(
      () => setLeft(tCount('common.characters.left', maxLength - n)),
      ANNOUNCE_AFTER_MS,
    );
    onChange?.(e);
  };

  const countId = id ? `${id}-count` : undefined;
  return (
    <div className="flex flex-col gap-1">
      <textarea
        ref={setRefs}
        id={id}
        rows={rows}
        maxLength={maxLength}
        value={value}
        onChange={handleChange}
        aria-describedby={[describedBy, countId].filter(Boolean).join(' ') || undefined}
        className={cx(
          'w-full rounded-control border bg-surface px-4 py-3 text-base text-ink placeholder:text-ink-muted',
          invalid ? 'border-2 border-ink' : 'border-line',
          className,
        )}
        {...rest}
      />
      <p id={countId} className="self-end text-[13px] tabular-nums text-ink-muted">
        {t('common.characters.count', { n: length, max: maxLength })}
      </p>
      <span role="status" className="sr-only">
        {left}
      </span>
    </div>
  );
});
