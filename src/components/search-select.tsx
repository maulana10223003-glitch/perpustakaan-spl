'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { CariIcon, ChevronDownIcon } from './icons';

export type SearchOption = {
  value: string;
  label: string;
  sublabel?: string;
  disabled?: boolean;
};

export function SearchSelect({
  options,
  value,
  onChange,
  placeholder,
  emptyText = 'Data tidak ditemukan.',
  disabled = false,
  id,
}: {
  options: SearchOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  emptyText?: string;
  disabled?: boolean;
  id?: string;
}) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const selected = useMemo(
    () => options.find((o) => o.value === value) ?? null,
    [options, value],
  );

  useEffect(() => {
    function onDocMouseDown(e: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery('');
      }
    }
    document.addEventListener('mousedown', onDocMouseDown);
    return () => document.removeEventListener('mousedown', onDocMouseDown);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        (o.sublabel ? o.sublabel.toLowerCase().includes(q) : false),
    );
  }, [options, query]);

  return (
    <div ref={wrapperRef} className="relative">
      <div className="relative">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
          <CariIcon className="h-4 w-4" />
        </span>
        <input
          id={inputId}
          type="text"
          disabled={disabled}
          autoComplete="off"
          className="input pl-9 pr-9"
          placeholder={selected && !open ? selected.label : placeholder}
          value={open ? query : selected ? selected.label : query}
          onFocus={() => {
            if (disabled) return;
            setOpen(true);
            setQuery('');
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!open) setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setOpen(false);
              setQuery('');
            } else if (e.key === 'Enter' && open) {
              e.preventDefault();
              const first = filtered.find((o) => !o.disabled);
              if (first) {
                onChange(first.value);
                setOpen(false);
                setQuery('');
              }
            }
          }}
        />
        <button
          type="button"
          disabled={disabled}
          aria-label="Buka daftar pilihan"
          onClick={() => {
            setOpen((prev) => !prev);
            setQuery('');
          }}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-600 disabled:opacity-40"
        >
          <ChevronDownIcon className="h-4 w-4" />
        </button>
      </div>

      {open ? (
        <div className="absolute z-30 mt-1.5 max-h-60 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-lg shadow-slate-900/8">
          {filtered.length === 0 ? (
            <p className="px-3.5 py-3 text-xs text-slate-500">{emptyText}</p>
          ) : (
            filtered.slice(0, 80).map((o) => (
              <button
                key={o.value}
                type="button"
                disabled={o.disabled}
                onClick={() => {
                  onChange(o.value);
                  setOpen(false);
                  setQuery('');
                }}
                className={`block w-full px-3.5 py-2.5 text-left transition hover:bg-sky-50 disabled:cursor-not-allowed disabled:opacity-50 ${
                  o.value === value ? 'bg-sky-50/80' : ''
                }`}
              >
                <span className="block text-sm font-medium text-slate-800">{o.label}</span>
                {o.sublabel ? (
                  <span className="mt-0.5 block text-xs text-slate-500">{o.sublabel}</span>
                ) : null}
              </button>
            ))
          )}
        </div>
      ) : null}
    </div>
  );
}
