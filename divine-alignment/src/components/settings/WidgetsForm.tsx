"use client";

import { useState } from "react";
import { saveWidgetsAction } from "@/app/actions";
import { WIDGETS, type WidgetConfig } from "@/lib/repo/settings";
import { Submit } from "@/components/form";

export function WidgetsForm({ initial }: { initial: WidgetConfig }) {
  const [items, setItems] = useState(initial);
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    [next[i], next[j]] = [next[j], next[i]];
    setItems(next);
  };
  const label = (id: string) => WIDGETS.find((w) => w.id === id)?.label ?? id;
  return (
    <form action={saveWidgetsAction} className="form">
      <input type="hidden" name="order" value={items.map((w) => w.id).join(",")} />
      <ul className="list">
        {items.map((w, i) => (
          <li key={w.id} className="row">
            <label className="checkbox">
              <input
                type="checkbox"
                name={`visible_${w.id}`}
                checked={w.visible}
                onChange={(e) => setItems(items.map((x) => (x.id === w.id ? { ...x, visible: e.target.checked } : x)))}
              />
              {label(w.id)}
            </label>
            <div className="btn-row">
              <button type="button" className="btn btn-ghost btn-small" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move ${label(w.id)} up`}>Up</button>
              <button type="button" className="btn btn-ghost btn-small" onClick={() => move(i, 1)} disabled={i === items.length - 1} aria-label={`Move ${label(w.id)} down`}>Down</button>
            </div>
          </li>
        ))}
      </ul>
      <div><Submit>Save dashboard</Submit></div>
    </form>
  );
}
