'use client';
import { Icon } from './icon-button';

import { useEffect, useId, useRef, useState, type ComponentProps } from 'react';

type Choice = { value: string; label: string; group: string; disabled: boolean; selected: boolean };
type Snapshot = { choices: Choice[]; value: string; label: string };

/** Native form values/events remain authoritative; search never submits or changes a selection. */
export function SearchSelect({
  searchable,
  className,
  ref,
  onChange,
  ...props
}: ComponentProps<'select'> & { searchable?: boolean }) {
  const id = useId();
  const native = useRef<HTMLSelectElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [snapshot, setSnapshot] = useState<Snapshot>({ choices: [], value: '', label: '' });
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const hint = `${props.name ?? ''} ${props['aria-label'] ?? ''} ${props.id ?? ''}`;
  const enhanced =
    searchable ??
    (snapshot.choices.length > 6 ||
      /(?:Id\b|Ids\b|user|member|person|assignee|client|customer|organisation|project|space|folder|team|employee|contact|owner|sender|template|product|queue|country|currency)/i.test(
        hint,
      ));
  const enabled = enhanced && snapshot.choices.length > 0;
  const matches = snapshot.choices.filter((option) =>
    `${option.label} ${option.group}`
      .toLocaleLowerCase()
      .includes(query.trim().toLocaleLowerCase()),
  );
  const current = snapshot.choices.find((option) => option.value === snapshot.value);
  const label = props['aria-label'] ?? (snapshot.label || undefined);
  function read() {
    const select = native.current;
    if (!select) return;
    const labels = input.current?.labels?.length ? input.current.labels : select.labels;
    const fieldLabel = Array.from(labels ?? [])
      .map((label) => {
        const copy = label.cloneNode(true) as HTMLElement;
        copy
          .querySelectorAll('input, select, textarea, button, [popover], [aria-hidden="true"]')
          .forEach((node) => node.remove());
        return copy.textContent?.replace(/\s+/g, ' ').trim() ?? '';
      })
      .join(' ');
    setSnapshot({
      label: fieldLabel,
      value: select.value,
      choices: Array.from(select.options)
        .filter((option) => !option.hidden || option.dataset.searchFiltered === 'true')
        .map((option) => ({
          value: option.value,
          label: option.label,
          group:
            option.parentElement instanceof HTMLOptGroupElement ? option.parentElement.label : '',
          disabled:
            option.disabled ||
            (option.parentElement instanceof HTMLOptGroupElement && option.parentElement.disabled),
          selected: option.selected,
        })),
    });
  }
  useEffect(() => {
    const select = native.current;
    if (!select || props.value === undefined) return;
    const values = new Set((Array.isArray(props.value) ? props.value : [props.value]).map(String));
    for (const option of select.options)
      option.toggleAttribute('selected', values.has(option.value));
  }, [props.value, props.children]);
  useEffect(() => {
    read();
  }, [props.children, props.value, props.defaultValue, props.multiple]);
  useEffect(() => {
    const form = native.current?.form;
    let frame = 0;
    const reset = () => {
      frame = requestAnimationFrame(() => {
        const select = native.current;
        // Reset uncontrolled fields to defaults, and retain the owner's controlled value.
        if (select && props.value !== undefined) {
          const values = new Set(
            (Array.isArray(props.value) ? props.value : [props.value]).map(String),
          );
          for (const option of select.options) option.selected = values.has(option.value);
        }
        setQuery('');
        setOpen(false);
        input.current?.setCustomValidity('');
        read();
      });
    };
    form?.addEventListener('reset', reset);
    return () => {
      cancelAnimationFrame(frame);
      form?.removeEventListener('reset', reset);
    };
  }, [props.form, props.value]);
  useEffect(() => {
    if (!props.multiple || !native.current) return;
    for (const option of native.current.options) {
      const original = snapshot.choices.find((choice) => choice.value === option.value);
      if (original) {
        option.setAttribute('data-search-filtered', 'true');
        option.toggleAttribute(
          'hidden',
          !option.selected &&
            !`${original.label} ${original.group}`
              .toLocaleLowerCase()
              .includes(query.trim().toLocaleLowerCase()),
        );
      }
    }
  }, [props.multiple, query, snapshot]);
  useEffect(() => {
    const popup = panel.current;
    if (!open || !popup || props.multiple || props.disabled) return;
    const place = () => {
      const box = input.current?.getBoundingClientRect();
      if (!box) return;
      const below = window.innerHeight - box.bottom - 12;
      const above = box.top - 12;
      const height = Math.min(256, Math.max(below, above));
      const width = Math.min(Math.max(box.width, 220), window.innerWidth - 16);
      Object.assign(popup.style, {
        width: `${width}px`,
        maxHeight: `${Math.max(80, height)}px`,
        left: `${Math.max(8, Math.min(box.left, window.innerWidth - width - 8))}px`,
        top: below >= Math.min(256, above) ? `${box.bottom + 4}px` : 'auto',
        bottom: below >= Math.min(256, above) ? 'auto' : `${window.innerHeight - box.top + 4}px`,
      });
    };
    place();
    popup.showPopover();
    const outside = (event: PointerEvent) => {
      if (!popup.contains(event.target as Node) && !input.current?.contains(event.target as Node)) {
        setOpen(false);
        setQuery('');
      }
    };
    document.addEventListener('pointerdown', outside);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      if (popup.matches(':popover-open')) popup.hidePopover();
      document.removeEventListener('pointerdown', outside);
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open, props.multiple, props.disabled]);
  useEffect(() => {
    panel.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [active, query]);
  function choose(option: Choice) {
    if (!native.current || option.disabled) return;
    native.current.value = option.value;
    native.current.dispatchEvent(new Event('change', { bubbles: true }));
    setOpen(false);
    setQuery('');
  }
  const select = (
    <select
      {...props}
      id={enabled && !props.multiple ? undefined : props.id}
      ref={(node) => {
        native.current = node;
        if (typeof ref === 'function') ref(node);
        else if (ref) ref.current = node;
      }}
      aria-hidden={enabled && !props.multiple ? true : props['aria-hidden']}
      tabIndex={enabled && !props.multiple ? -1 : props.tabIndex}
      className={enabled && !props.multiple ? 'sr-only' : className}
      onInvalid={(event) => {
        if (enabled && !props.multiple) {
          event.preventDefault();
          input.current?.focus();
          input.current?.setCustomValidity('Choose an option from the list.');
          input.current?.reportValidity();
        }
        props.onInvalid?.(event);
      }}
      onChange={(event) => {
        input.current?.setCustomValidity('');
        read();
        onChange?.(event);
      }}
    />
  );
  if (!enabled) return select;
  return (
    <span
      className={`relative inline-block min-w-0 max-w-full align-middle ${className?.includes('w-full') ? 'w-full' : ''}`}
    >
      <input
        ref={input}
        id={props.multiple ? undefined : props.id}
        form={props.form}
        type="text"
        role={props.multiple ? undefined : 'combobox'}
        aria-label={props.multiple ? `Search ${label ?? props.name ?? 'options'}` : label}
        aria-labelledby={props.multiple ? undefined : props['aria-labelledby']}
        aria-describedby={props['aria-describedby']}
        aria-required={props.multiple ? undefined : props.required}
        aria-invalid={props['aria-invalid']}
        aria-expanded={props.multiple ? undefined : open}
        aria-autocomplete={props.multiple ? undefined : 'list'}
        aria-controls={props.multiple ? undefined : `${id}-list`}
        aria-activedescendant={
          !props.multiple && open && matches[active] ? `${id}-${active}` : undefined
        }
        disabled={props.disabled}
        autoComplete="off"
        placeholder={open || props.multiple ? 'Type to search…' : current?.label || 'Search…'}
        value={open || props.multiple ? query : (current?.label ?? '')}
        className={`${className ?? 'rounded border border-[var(--color-line)] px-2 py-1 text-sm'} ${props.multiple ? 'mb-1 w-full' : 'w-full pr-7'} min-w-0`}
        onFocus={() => {
          setOpen(true);
          setQuery('');
          setActive(0);
        }}
        onClick={() => setOpen(true)}
        onBlur={(event) => {
          if (!panel.current?.contains(event.relatedTarget)) {
            setOpen(false);
            if (!props.multiple) setQuery('');
          }
        }}
        onChange={(event) => {
          setQuery(event.target.value);
          setActive(0);
          setOpen(true);
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            setOpen(false);
            setQuery('');
          }
          if (event.key === 'Enter') {
            event.preventDefault();
            if (!props.multiple && open && matches[active]) choose(matches[active]);
          }
          if (!props.multiple && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
            event.preventDefault();
            setOpen(true);
            setActive((n) =>
              Math.max(0, Math.min(matches.length - 1, n + (event.key === 'ArrowDown' ? 1 : -1))),
            );
          }
        }}
      />
      {!props.multiple ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-xs text-[var(--color-ink-muted)]"
        >
          <Icon name="search" size={14} />
        </span>
      ) : null}
      {select}
      {!props.multiple ? (
        <div
          ref={panel}
          popover="manual"
          className="m-0 overflow-y-auto rounded-[var(--radius-control)] border border-[var(--color-line)] bg-[var(--color-surface)] p-1 text-[var(--color-ink)] shadow-lg"
          style={{ position: 'fixed', inset: 'auto' }}
        >
          <ul role="listbox" id={`${id}-list`} aria-label={label ?? 'Options'}>
            {(open ? matches : []).map((option, index) => (
              <li key={`${option.value}-${index}`}>
                <button
                  id={`${id}-${index}`}
                  type="button"
                  role="option"
                  aria-selected={index === active}
                  disabled={option.disabled}
                  tabIndex={-1}
                  className={`block min-h-11 w-full break-words rounded px-2 py-2 text-left text-sm disabled:opacity-40 ${index === active ? 'bg-[var(--color-surface-muted)]' : 'hover:bg-[var(--color-surface-muted)]'}`}
                  onPointerDown={(event) => event.preventDefault()}
                  onClick={() => choose(option)}
                >
                  {option.label}
                  {option.group ? (
                    <span className="ml-2 text-xs text-[var(--color-ink-muted)]">
                      {option.group}
                    </span>
                  ) : null}
                </button>
              </li>
            ))}
          </ul>
          {open && !matches.length ? (
            <p role="status" className="px-2 py-3 text-sm text-[var(--color-ink-muted)]">
              No matching options.
            </p>
          ) : null}
        </div>
      ) : !matches.length ? (
        <span role="status" className="block text-xs text-[var(--color-ink-muted)]">
          No matching options.
        </span>
      ) : null}
    </span>
  );
}
