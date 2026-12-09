"use client";

import { useCallback, useEffect, useState } from "react";

const KEY = "erp:pins";
const EVT = "erp:pins-changed";
const read = (): string[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? "[]"); } catch { return []; } };

/** Atalhos fixados (href das telas) guardados no navegador e sincronizados entre componentes. */
export function usePins() {
  const [pins, setPins] = useState<string[]>([]);
  useEffect(() => {
    const sync = () => setPins(read());
    sync();
    window.addEventListener(EVT, sync);
    window.addEventListener("storage", sync);
    return () => { window.removeEventListener(EVT, sync); window.removeEventListener("storage", sync); };
  }, []);
  const toggle = useCallback((href: string) => {
    const cur = read();
    localStorage.setItem(KEY, JSON.stringify(cur.includes(href) ? cur.filter((x) => x !== href) : [...cur, href]));
    window.dispatchEvent(new Event(EVT));
  }, []);
  return { pins, toggle };
}
