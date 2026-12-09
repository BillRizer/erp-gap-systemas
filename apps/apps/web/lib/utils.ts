import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function truncateAndAddEllipsis(text: string | undefined, maxLength: number) {
  if (!text) return undefined;
  return text.length > maxLength ? text.slice(0, maxLength) + '...' : text;
}