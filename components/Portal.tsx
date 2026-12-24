"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

/** Draws pop-ups at the top of the page, so blurred or clipped containers can't trap or cover them. */
export function Portal({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return ready ? createPortal(children, document.body) : null;
}
