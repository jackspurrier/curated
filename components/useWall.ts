"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Album } from "@/lib/types";
import { PAGES } from "@/lib/wall";

const key = (a: Album) => `${a.artist}|${a.title}`.toLowerCase();

/** The crew's records first, then the classics and the chart, a page at a time, without repeats. */
export function useWall(first: Album[], hide: string[] = []) {
  const [albums, setAlbums] = useState<Album[]>(first);
  const [loading, setLoading] = useState(false);
  const page = useRef(0);
  const busy = useRef(false);
  const hidden = useRef(new Set(hide));
  const more = useCallback(async () => {
    if (busy.current || page.current >= PAGES) return;
    busy.current = true;
    setLoading(true);
    const p = page.current++;
    try {
      const got = ((await (await fetch(`/api/wall?v=3&p=${p}`)).json()).albums ?? []) as Album[];
      setAlbums((cur) => {
        const have = new Set(cur.flatMap((a) => [a.id, key(a)]));
        return [...cur, ...got.filter((a) => !have.has(a.id) && !have.has(key(a)) && !hidden.current.has(a.id))];
      });
    } catch {
      /* the rest of the wall still works */
    }
    busy.current = false;
    setLoading(false);
  }, []);
  useEffect(() => {
    more().then(more);
  }, [more]);
  return { albums, more, loading };
}
