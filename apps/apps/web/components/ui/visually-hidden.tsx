import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Visually hides content while keeping it available to screen readers.
 * Equivalent to @radix-ui/react-visually-hidden / Tailwind sr-only.
 */
export const VisuallyHidden = React.forwardRef<
  HTMLSpanElement,
  React.ComponentPropsWithoutRef<"span">
>(function VisuallyHidden({ className, ...props }, ref) {
  return (
    <span
      ref={ref}
      className={cn(
        "absolute size-px p-0 -m-px overflow-hidden whitespace-nowrap border-0 [clip:rect(0,0,0,0)]",
        className
      )}
      {...props}
    />
  );
});
