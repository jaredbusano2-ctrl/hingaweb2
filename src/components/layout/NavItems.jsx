import { Link, NavLink } from 'react-router';
import { cx } from '../ui/cx.js';

/**
 * items: { to, label, badge?, hash? }[]. NavLink sets aria-current="page" on the active item.
 * hash items (e.g. '/#how') are plain links: they jump to a section, so they are never "current".
 */
export function NavItems({ items, onNavigate, vertical = false }) {
  // Desktop row (2026-12-24): a label never wraps, and below xl (1280 px) the items sit closer, so
  // the seven student items and the administrator's items fit whole from lg (1024 px) up.
  const shape = vertical
    ? 'px-4'
    : 'shrink-0 whitespace-nowrap px-2.5 min-[1100px]:px-3 xl:px-4';
  return (
    <ul className={cx('flex', vertical ? 'flex-col gap-1' : 'flex-row items-center xl:gap-1')}>
      {items.map((item) => (
        <li key={item.to}>
          {item.hash ? (
            <Link
              to={item.to}
              onClick={onNavigate}
              className={cx(
                'inline-flex min-h-11 items-center gap-2 rounded-full text-[15px] text-ink hover:bg-blush',
                shape,
              )}
            >
              <span className="link-grow">{item.label}</span>
            </Link>
          ) : (
            <NavLink
              to={item.to}
              end={item.end ?? false}
              onClick={onNavigate}
              className={({ isActive }) =>
                cx(
                  'inline-flex min-h-11 items-center gap-2 rounded-full text-[15px]',
                  shape,
                  isActive ? 'bg-action font-semibold text-action-ink' : 'text-ink hover:bg-blush',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span className={isActive ? undefined : 'link-grow'}>{item.label}</span>
                  {item.badge ? (
                    <span
                      className="rounded-full bg-blush-strong px-2 text-[12px] font-semibold text-ink"
                      aria-label={item.badgeLabel}
                    >
                      {item.badge}
                    </span>
                  ) : null}
                </>
              )}
            </NavLink>
          )}
        </li>
      ))}
    </ul>
  );
}
