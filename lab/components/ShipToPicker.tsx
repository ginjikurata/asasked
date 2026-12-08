"use client";

import { useEffect, useRef, useState } from "react";
import { COUNTRIES, DEFAULT_SHIP_TO, SHIP_OPTIONS, flag, getShipTo, onShipToChange, setShipTo } from "@/lib/shipTo";

// The ship-to country in the header. Store results show only shops that ship there.
export function ShipToPicker() {
  const [code, setCode] = useState(DEFAULT_SHIP_TO);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setCode(getShipTo());
    return onShipToChange(setCode);
  }, []);

  useEffect(() => {
    if (!open) return;
    // Start on the picked country.
    list.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus();
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent) {
        if (e.key === "Escape") {
          setOpen(false);
          button.current?.focus();
        }
      } else if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    addEventListener("pointerdown", close);
    addEventListener("keydown", close);
    return () => {
      removeEventListener("pointerdown", close);
      removeEventListener("keydown", close);
    };
  }, [open]);

  function pick(c: string) {
    setShipTo(c);
    setCode(c);
    setOpen(false);
    button.current?.focus();
  }

  // Arrows move, Home/End jump, a letter goes to the next country starting with it.
  function onListKey(e: React.KeyboardEvent<HTMLUListElement>) {
    const items = [...(list.current?.querySelectorAll<HTMLElement>("[role=option]") ?? [])];
    const i = items.indexOf(document.activeElement as HTMLElement);
    let next = -1;
    if (e.key === "ArrowDown") next = Math.min(items.length - 1, i + 1);
    else if (e.key === "ArrowUp") next = Math.max(0, i - 1);
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = items.length - 1;
    else if (e.key === "Tab") setOpen(false);
    else if (/^[a-z]$/i.test(e.key)) {
      const k = e.key.toLowerCase();
      const order = [...items.slice(i + 1), ...items.slice(0, i + 1)];
      const hit = order.find((el) => el.dataset.name?.toLowerCase().startsWith(k));
      if (hit) next = items.indexOf(hit);
    }
    if (next >= 0) {
      e.preventDefault();
      items[next].focus();
    }
  }

  return (
    <div ref={box} className="relative">
      <button
        ref={button}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={`Ship to ${COUNTRIES[code]}`}
        title="Store results show only shops that ship to this country"
        className={`flex h-10 items-center gap-1.5 rounded-full border px-2.5 text-sm hover:border-ink sm:px-3 ${
          open ? "border-ink" : "border-line"
        }`}
      >
        <span aria-hidden className="text-[17px] leading-none">
          {flag(code)}
        </span>
        <span className="hidden font-mono text-[12px] tracking-wide sm:inline">{code}</span>
        <svg viewBox="0 0 12 12" aria-hidden className={`size-3 text-muted transition-transform ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="1.6">
          <path d="M3 4.5 6 7.5 9 4.5" />
        </svg>
      </button>

      {open && (
        <div className="absolute right-0 top-12 z-30 w-[min(17rem,calc(100vw-2*var(--gutter)))] rounded-2xl border border-line bg-paper p-2 text-sm shadow-[0_12px_40px_-12px_rgba(0,0,0,0.25)]">
          <p className="px-2.5 pb-2 pt-1.5">
            <span className="meta block">Ship to</span>
            <span className="block text-[12px] leading-snug text-muted">We show only stores that deliver there.</span>
          </p>
          <ul
            ref={list}
            role="listbox"
            aria-label="Ship to"
            onKeyDown={onListKey}
            className="max-h-[min(22rem,60vh)] overflow-y-auto overscroll-contain border-t border-line pt-1"
          >
            {SHIP_OPTIONS.map((c) => {
              const on = c === code;
              return (
                <li
                  key={c}
                  role="option"
                  aria-selected={on}
                  tabIndex={-1}
                  data-name={COUNTRIES[c]}
                  onClick={() => pick(c)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      pick(c);
                    }
                  }}
                  className={`flex cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 outline-none hover:bg-wash focus-visible:bg-wash ${
                    on ? "font-medium text-ink" : "text-ink/85"
                  }`}
                >
                  <span aria-hidden className="text-[17px] leading-none">
                    {flag(c)}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{COUNTRIES[c]}</span>
                  {on ? (
                    <svg viewBox="0 0 16 16" aria-hidden className="size-4 text-signal" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="m3.5 8.5 3 3 6-7" />
                    </svg>
                  ) : (
                    <span className="font-mono text-[11px] text-faint">{c}</span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
