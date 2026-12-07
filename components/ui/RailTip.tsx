"use client";

import { useCallback, useState, type FocusEvent, type MouseEvent } from "react";

/**
 * The label beside a collapsed menu icon. It is drawn with fixed positioning, outside the scrolling menu, so the menu's own
 * overflow can never clip it or add a sideways scroll. Shown on hover and on keyboard focus; hidden when the menu scrolls.
 */
export function useRailTip(enabled: boolean) {
  const [tip, setTip] = useState<{ text: string; top: number } | null>(null);
  const hide = useCallback(() => setTip(null), []);

  const bind = (text: string) => {
    if (!enabled) return {};
    const show = (e: MouseEvent<HTMLElement> | FocusEvent<HTMLElement>) => {
      const r = e.currentTarget.getBoundingClientRect();
      setTip({ text, top: r.top + r.height / 2 });
    };
    return { onMouseEnter: show, onFocus: show, onMouseLeave: hide, onBlur: hide };
  };

  const node =
    enabled && tip ? (
      <span
        role="presentation"
        style={{ top: tip.top }}
        className="pointer-events-none fixed left-16 z-50 ml-3 hidden -translate-y-1/2 whitespace-nowrap rounded-lg bg-primary-700 px-3 py-2 text-sm font-semibold text-primary-50 shadow-menu md:block"
      >
        {tip.text}
      </span>
    ) : null;

  return { bind, node, hide };
}
