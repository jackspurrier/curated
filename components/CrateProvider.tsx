"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, useTransition } from "react";
import { toggleListen } from "@/app/actions";

export type Crate = "listen" | "vinyl" | "live" | "own";
type Saved = Record<string, Crate[]>;

const Ctx = createContext<{ saved: Saved; toggle: (albumId: string, k: Crate) => void }>({ saved: {}, toggle: () => {} });

/** What's in your crate, shared by every crate button so they always agree. */
export function CrateProvider({ initial, children }: { initial: { album_id: string; kind: Crate }[]; children: React.ReactNode }) {
  const build = (rows: { album_id: string; kind: Crate }[]) => {
    const s: Saved = {};
    for (const r of rows) (s[r.album_id] ??= []).push(r.kind);
    return s;
  };
  const key = initial.map((r) => r.album_id + r.kind).sort().join();
  const [saved, setSaved] = useState<Saved>(() => build(initial));
  const [, start] = useTransition();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => setSaved(build(initial)), [key]);

  const toggle = useCallback(
    (albumId: string, k: Crate) => {
      const cur = saved[albumId] ?? [];
      const was = cur.includes(k);
      // Owning a record takes it off the to-buy list.
      const next = was ? cur.filter((x) => x !== k) : [...cur.filter((x) => !(k === "own" && x === "vinyl")), k];
      setSaved({ ...saved, [albumId]: next });
      if (!was) navigator.vibrate?.(6);
      start(() => toggleListen(albumId, was, k));
    },
    [saved]
  );
  const value = useMemo(() => ({ saved, toggle }), [saved, toggle]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCrate(albumId: string) {
  const { saved, toggle } = useContext(Ctx);
  return { on: saved[albumId] ?? [], toggle: (k: Crate) => toggle(albumId, k) };
}
