import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { cx } from '../ui/cx.js';
import { t } from '../../copy/index.js';
import { Logo } from './Logo.jsx';
import { NavItems } from './NavItems.jsx';

/**
 * Shared header. Desktop: logo, nav, extras on the right. Below lg (1024 px): logo + "Menu" sheet.
 * mobileAction (below lg, next to Menu): one always-visible link. When it is set, the header is a
 * little tighter below sm (12 px sides, 8 px gaps) and the logo drops its caption below 360 px, so
 * the logo, the link and Menu fit at 320 px. "Menu" never wraps. Phone values are the base styles
 * (larger screens add theirs), so iPhones that ignore newer media queries still get them.
 * @param {{ logoTo: string, navLabel: string, items: object[], chip?: node, right?: node, mobileExtras?: node, mobileAction?: node }} props
 */
export function AppHeader({
  logoTo,
  navLabel,
  items,
  chip = null,
  right = null,
  mobileExtras = null,
  mobileAction = null,
}) {
  const [open, setOpen] = useState(false);
  return (
    <header className="border-b border-line bg-surface">
      <div
        className={cx(
          'mx-auto flex max-w-[1200px] items-center justify-between py-2 md:px-6',
          mobileAction ? 'gap-2 px-3 sm:gap-4 sm:px-4' : 'gap-4 px-4',
        )}
      >
        <div className="flex min-w-0 items-center gap-3">
          <Logo to={logoTo} compact={Boolean(mobileAction)} />
          {chip}
        </div>
        <nav aria-label={navLabel} className="hidden lg:block">
          <NavItems items={items} />
        </nav>
        <div className="hidden items-center gap-2 lg:flex">{right}</div>
        <div className="flex shrink-0 items-center gap-1 lg:hidden">
          {mobileAction}
          <button
            type="button"
            className={cx(
              'flex min-h-11 items-center gap-2 rounded-control whitespace-nowrap',
              mobileAction ? 'px-2 sm:px-3' : 'px-3',
            )}
            aria-expanded={open}
            aria-controls="mobile-menu"
            onClick={() => setOpen((o) => !o)}
          >
            {open ? (
              <X aria-hidden="true" className="size-5" />
            ) : (
              <Menu aria-hidden="true" className="size-5" />
            )}
            <span>{t('common.menu')}</span>
          </button>
        </div>
      </div>
      {open && (
        <div id="mobile-menu" className="border-t border-line px-4 pb-4 lg:hidden">
          <nav aria-label={navLabel} className="pt-2">
            <NavItems items={items} vertical onNavigate={() => setOpen(false)} />
          </nav>
          {mobileExtras && <div className="mt-3 flex flex-col gap-2">{mobileExtras}</div>}
        </div>
      )}
    </header>
  );
}
