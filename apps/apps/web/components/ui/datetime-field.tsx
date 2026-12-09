"use client";

import { useRef } from "react";
import { isValid } from "date-fns";
import { ptBR } from "date-fns/locale";
import DatePicker from "rsuite/DatePicker";
import "rsuite/DatePicker/styles/index.css";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/** Formato `datetime-local`: YYYY-MM-DDTHH:mm */
export function toDatetimeLocalValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function parseDatetimeLocalValue(value: string): Date | undefined {
  if (!value) return undefined;
  const parsed = new Date(value);
  return isValid(parsed) ? parsed : undefined;
}

/** Converte ISO da API para valor do campo local. */
export function isoToDatetimeLocal(iso: string): string {
  const parsed = new Date(iso);
  return isValid(parsed) ? toDatetimeLocalValue(parsed) : "";
}

const PT_BR_LOCALE = {
  sunday: "Dom",
  monday: "Seg",
  tuesday: "Ter",
  wednesday: "Qua",
  thursday: "Qui",
  friday: "Sex",
  saturday: "Sáb",
  ok: "OK",
  today: "Hoje",
  yesterday: "Ontem",
  now: "Agora",
  hours: "Horas",
  minutes: "Minutos",
  seconds: "Segundos",
  formattedMonthPattern: "MMMM yyyy",
  formattedDayPattern: "dd MMMM yyyy",
  shortDateFormat: "dd/MM/yyyy",
  shortTimeFormat: "HH:mm",
  dateLocale: ptBR as unknown as Record<string, unknown>,
};

export interface DatetimeFieldProps {
  id?: string;
  label?: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  disabled?: boolean;
  className?: string;
}

export function DatetimeField({
  id,
  label = "Data e hora",
  value,
  onChange,
  required,
  disabled,
  className,
}: DatetimeFieldProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const selected = parseDatetimeLocalValue(value) ?? null;

  const handleChange = (date: Date | null) => {
    if (!date) {
      onChange("");
      return;
    }
    onChange(toDatetimeLocalValue(date));
  };

  return (
    <div ref={containerRef} className={cn("relative space-y-1", className)}>
      {label ? <Label htmlFor={id}>{label}</Label> : null}
      <DatePicker
        id={id}
        value={selected}
        onChange={handleChange}
        format="dd/MM/yyyy HH:mm"
        locale={PT_BR_LOCALE}
        disabled={disabled}
        block
        cleanable={!required}
        placeholder="Selecione data e hora"
        container={() => containerRef.current ?? document.body}
        placement="bottomStart"
      />
      {required && <input type="hidden" value={value} required />}
    </div>
  );
}
