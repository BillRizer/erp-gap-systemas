import { Input } from "@/components/ui/input";
import { forwardRef, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { parseBRCurrency, formatBRCurrency } from "@/lib/input-utils";

interface NumberInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value' | 'type'> {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  showDecimals?: boolean;
}

export const NumberInput = forwardRef<HTMLInputElement, NumberInputProps>(
  ({ value, onChange, min = 0, max = Number.MAX_SAFE_INTEGER, showDecimals = true, className, ...props }, ref) => {
    const [displayValue, setDisplayValue] = useState<string>("");
    const [isFocused, setIsFocused] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);

    // Atualizar displayValue quando value mudar externamente e não estiver focado
    useEffect(() => {
      if (!isFocused) {
        setDisplayValue(formatBRCurrency(value, showDecimals));
      }
    }, [value, isFocused, showDecimals]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const input = e.target.value;
      
      // Permite apenas números, vírgula e ponto
      const filtered = input.replace(/[^\d,.]/g, "");
      
      // Remove pontos de milhar duplicados e garante apenas uma vírgula
      let formatted = filtered.replace(/\.+/g, ".");
      const parts = formatted.split(",");
      if (parts.length > 2) {
        formatted = parts[0] + "," + parts.slice(1).join("");
      }
      
      setDisplayValue(formatted);
      
      // Atualiza o valor numérico
      const numValue = parseBRCurrency(formatted);
      const clampedValue = Math.max(min, Math.min(max, numValue));
      onChange(clampedValue);
    };

    const handleBlur = () => {
      setIsFocused(false);
      
      // Formata o valor final
      const numValue = parseBRCurrency(displayValue);
      const clampedValue = Math.max(min, Math.min(max, numValue));
      onChange(clampedValue);
      setDisplayValue(formatBRCurrency(clampedValue, showDecimals));
    };

    const handleFocus = () => {
      setIsFocused(true);
      
      // Mostra o valor atual sem formatação quando vazio
      if (value === 0) {
        setDisplayValue("");
      } else {
        // Mantém formatação mas permite edição fácil
        setDisplayValue(formatBRCurrency(value, showDecimals));
      }
    };

    return (
      <Input
        ref={inputRef}
        type="text"
        inputMode="decimal"
        value={displayValue}
        onChange={handleChange}
        onFocus={handleFocus}
        onBlur={handleBlur}
        className={cn(className)}
        {...props}
      />
    );
  }
);

NumberInput.displayName = "NumberInput";
