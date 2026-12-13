'use client';

import { Check, ChevronDown } from 'lucide-react';
import { Children, isValidElement, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { inputCls } from '@/components/ui';

interface Opt {
  value: string;
  label: string;
  disabled: boolean;
}

const text = (n: ReactNode): string => (Array.isArray(n) ? n.map(text).join('') : typeof n === 'string' || typeof n === 'number' ? String(n) : '');

/**
 * A drop-in for <select> that uses our colours for the list (the browser's own list is always its default blue).
 * Same shape as <select>: give it <option> children and an onChange that reads e.target.value.
 */
export default function Select({
  id,
  value,
  onChange,
  children,
  className,
  disabled,
  'aria-label': ariaLabel,
}: {
  id?: string;
  value: string;
  onChange: (e: { target: { value: string } }) => void;
  children: ReactNode;
  className?: string;
  disabled?: boolean;
  'aria-label'?: string;
}) {
  const options = useMemo<Opt[]>(
    () =>
      Children.toArray(children)
        .filter((c) => isValidElement(c) && c.type === 'option')
        .map((c) => {
          const p = (c as React.ReactElement<{ value?: string; disabled?: boolean; children?: ReactNode }>).props;
          const label = text(p.children);
          return { value: p.value ?? label, label, disabled: !!p.disabled };
        }),
    [children],
  );
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [up, setUp] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const listId = useId();
  const selectedIdx = options.findIndex((o) => o.value === value);
  const selected = selectedIdx >= 0 ? options[selectedIdx] : null;

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', away);
    return () => document.removeEventListener('mousedown', away);
  }, [open]);

  useEffect(() => {
    if (open && active >= 0) (list.current?.children[active] as HTMLElement | undefined)?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);

  function show() {
    if (disabled) return;
    const r = box.current?.getBoundingClientRect();
    setUp(!!r && window.innerHeight - r.bottom < 260 && r.top > window.innerHeight - r.bottom);
    setActive(selectedIdx >= 0 ? selectedIdx : options.findIndex((o) => !o.disabled));
    setOpen(true);
  }
  function pick(i: number) {
    const o = options[i];
    if (!o || o.disabled) return;
    setOpen(false);
    if (o.value !== value) onChange({ target: { value: o.value } });
  }
  function move(dir: 1 | -1) {
    let i = active;
    for (let n = 0; n < options.length; n++) {
      i = (i + dir + options.length) % options.length;
      if (!options[i].disabled) return setActive(i);
    }
  }
  function onKey(e: React.KeyboardEvent) {
    if (e.key === 'Escape') return setOpen(false);
    if (e.key === 'Tab') return setOpen(false);
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
        e.preventDefault();
        show();
      }
      return;
    }
    if (e.key === 'ArrowDown') (e.preventDefault(), move(1));
    else if (e.key === 'ArrowUp') (e.preventDefault(), move(-1));
    else if (e.key === 'Home') (e.preventDefault(), setActive(options.findIndex((o) => !o.disabled)));
    else if (e.key === 'End') (e.preventDefault(), setActive(options.length - 1 - [...options].reverse().findIndex((o) => !o.disabled)));
    else if (e.key === 'Enter' || e.key === ' ') (e.preventDefault(), pick(active));
    else if (e.key.length === 1) {
      const i = options.findIndex((o, n) => n > active && !o.disabled && o.label.toLowerCase().startsWith(e.key.toLowerCase()));
      if (i >= 0) setActive(i);
    }
  }

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        id={id}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={onKey}
        className={`${className ?? inputCls} flex w-full items-center justify-between gap-2 text-left disabled:opacity-50`}
      >
        <span className={`truncate ${selected ? '' : 'text-stone-400'}`}>{selected ? selected.label : 'Choose…'}</span>
        <ChevronDown size={16} className={`shrink-0 text-stone-500 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open ? (
        <ul
          ref={list}
          id={listId}
          role="listbox"
          className={`absolute left-0 z-50 max-h-60 min-w-full overflow-auto rounded-xl border border-stone-200 bg-surface p-1 shadow-xl ${up ? 'bottom-full mb-1.5' : 'top-full mt-1.5'}`}
        >
          {options.map((o, i) => {
            const on = o.value === value;
            return (
              <li
                key={`${o.value}-${i}`}
                role="option"
                aria-selected={on}
                aria-disabled={o.disabled}
                onMouseEnter={() => !o.disabled && setActive(i)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(i)}
                className={`flex cursor-pointer items-center justify-between gap-3 whitespace-nowrap rounded-lg px-3 py-2 text-sm ${o.disabled ? 'cursor-default opacity-40' : ''} ${i === active ? 'bg-brand-50 text-brand-700' : 'text-ink'} ${on ? 'font-semibold' : ''}`}
              >
                <span>{o.label}</span>
                {on ? <Check size={15} className="shrink-0 text-brand-600" /> : null}
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
