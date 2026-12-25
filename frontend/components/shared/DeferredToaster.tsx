"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

const LazyToaster = dynamic(
  () => import("sonner").then((m) => m.Toaster),
  { ssr: false }
);

export function DeferredToaster() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    if (typeof win.requestIdleCallback === "function") {
      const id = win.requestIdleCallback(() => setReady(true), { timeout: 1500 });
      return () => {
        if (typeof win.cancelIdleCallback === "function") {
          win.cancelIdleCallback(id);
        }
      };
    }

    const timer = window.setTimeout(() => setReady(true), 1);
    return () => window.clearTimeout(timer);
  }, []);

  if (!ready) return null;

  return (
    <LazyToaster
      position="top-right"
      richColors
      closeButton
      toastOptions={{
        style: {
          borderRadius: "8px",
          border: "1px solid #E5E2D9",
        },
      }}
    />
  );
}
