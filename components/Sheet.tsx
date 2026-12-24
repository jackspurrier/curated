"use client";

import { useEffect } from "react";
import { Portal } from "./Portal";

/** A panel that rises from the bottom of the screen. */
export function Sheet({ label, onClose, children }: { label: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", esc);
    };
  }, [onClose]);
  return (
    <Portal>
      <div className="fixed inset-0 z-50 flex items-end justify-center" role="dialog" aria-modal="true" aria-label={label}>
        <button aria-label="Close" className="absolute inset-0 animate-fade bg-paper/30 backdrop-blur-sm" onClick={onClose} />
        <div className="safe-bottom relative max-h-[92dvh] w-full max-w-xl animate-rise overflow-y-auto rounded-t-[20px] bg-panel px-5 pt-3">
          <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-line" />
          {children}
          <div className="h-3" />
        </div>
      </div>
    </Portal>
  );
}
