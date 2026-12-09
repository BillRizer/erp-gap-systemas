'use client';

import { useCallback, useEffect, useState } from 'react';

const devDarkPreviewStorageKey = 'devTailwindDarkPreview';

export function BreakpointIndicator() {
  const [isDark, setIsDark] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const saved = localStorage.getItem(devDarkPreviewStorageKey);
    const next = saved === 'true';
    setIsDark(next);
    document.documentElement.classList.toggle('dark', next);
  }, []);

  const toggleDarkPreview = useCallback(() => {
    setIsDark((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle('dark', next);
      localStorage.setItem(devDarkPreviewStorageKey, String(next));
      return next;
    });
  }, []);

  return (
    <div className="fixed bottom-2 right-20 z-9999 flex items-center gap-2 rounded-full border border-border/60 bg-background/90 px-2.5 py-1 shadow-md backdrop-blur-sm text-[11px] font-mono font-semibold select-none">
      <button
        type="button"
        onClick={toggleDarkPreview}
        className="pointer-events-auto rounded-full px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        aria-pressed={isDark}
        aria-label="Toggle light and dark theme preview"
        title="Preview Tailwind dark mode (class on html)"
      >
        {mounted ? (isDark ? 'dark' : 'light') : '…'}
      </button>
      <span className="h-4 w-px shrink-0 bg-border/80" aria-hidden />
      <div className="pointer-events-none flex items-center gap-1.5">
        <span className="inline-flex sm:hidden text-rose-500">xs</span>
        <span className="hidden sm:inline-flex md:hidden text-amber-500">sm</span>
        <span className="hidden md:inline-flex lg:hidden text-yellow-500">md</span>
        <span className="hidden lg:inline-flex xl:hidden text-emerald-500">lg</span>
        <span className="hidden xl:inline-flex 2xl:hidden text-sky-500">xl</span>
        <span className="hidden 2xl:inline-flex text-violet-500">2xl</span>
        <span className="hidden 3xl:inline-flex text-purple-500">3xl</span>
        <span className="hidden 4xl:inline-flex text-pink-500">4xl</span>
      </div>
    </div>
  );
}
