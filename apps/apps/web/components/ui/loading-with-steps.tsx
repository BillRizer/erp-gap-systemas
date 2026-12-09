'use client';

import { useState, useEffect } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export interface LoadingWithStepsProps {
  messages?: string[];
  intervalMs?: number;
  loop?: boolean;
  className?: string;
  iconSize?: "sm" | "default" | "lg";
}

const DEFAULT_MESSAGES = [
  "Carregando dados",
  "Processando solicitação",
  "Preparando resultado",
  "Finalizando",
  "Quase pronto...",
];

export function LoadingWithSteps({
  messages = DEFAULT_MESSAGES,
  intervalMs = 3000,
  loop = true,
  className,
  iconSize = "default",
}: LoadingWithStepsProps) {
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (messages.length <= 1) return;
    const id = setInterval(() => {
      setStep((prev) => {
        const next = prev + 1;
        if (next >= messages.length) return loop ? 0 : prev;
        return next;
      });
    }, intervalMs);
    return () => clearInterval(id);
  }, [messages.length, intervalMs, loop]);

  const iconClass = {
    sm: "h-4 w-4",
    default: "h-5 w-5",
    lg: "h-6 w-6",
  }[iconSize];

  return (
    <div
      className={cn(
        "flex items-center justify-center gap-3 text-muted-foreground",
        className
      )}
      role="status"
      aria-live="polite"
      aria-label={messages[step]}
    >
      <Loader2 className={cn(iconClass, "animate-spin shrink-0")} />
      <span className="text-sm font-medium">{messages[step]}</span>
    </div>
  );
}
