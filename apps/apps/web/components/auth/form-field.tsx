"use client";

import type { AnyFieldApi } from "@tanstack/react-form";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

type FormFieldProps = {
  field: AnyFieldApi;
  label: string;
  children: React.ReactNode;
  className?: string;
};

export function FormField({ field, label, children, className }: FormFieldProps) {
  const hasError = field.state.meta.errors.length > 0;
  const errorMessage = field.state.meta.errors.join(", ");

  return (
    <div className={cn("space-y-2", className)}>
      <Label htmlFor={field.name}>{label}</Label>
      {children}
      {hasError ? (
        <p className="text-sm text-destructive" role="alert">
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}
