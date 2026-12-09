import { Input } from "@/components/ui/input";
import { forwardRef, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { parseInteger, formatInteger } from "@/lib/input-utils";

interface IntegerInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value' | 'type'> {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
}

export const IntegerInput = forwardRef<HTMLInputElement, IntegerInputProps>(
  ({ value, onChange, min = 0, max = Number.MAX_SAFE_INTEGER, className, ...props }, ref) => {
    const [displayValue, setDisplayValue] = useState<string>("");
    const [isFocused, setIsFocused] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);

    // Atualizar displayValue quando value mudar externamente e não estiver focado
    useEffect(() => {
      if (!isFocused) {
        setDisplayValue(formatInteger(value));
      }
    }, [value, isFocused]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const input = e.target.value;
      
      // Permite apenas números
      const filtered = input.replace(/\D/g, "");
      
      // Remove zeros à esquerda, exceto se for apenas "0"
      let formatted = filtered;
      if (filtered.length > 1 && filtered.startsWith("0")) {
        formatted = filtered.replace(/^0+/, "");
      }
      
      setDisplayValue(formatted);
      
      // Atualiza o valor numérico
      const numValue = parseInteger(formatted);
      const clampedValue = Math.max(min, Math.min(max, numValue));
      onChange(clampedValue);
    };

    const handleBlur = () => {
      setIsFocused(false);
      
      // Formata o valor final
      const numValue = parseInteger(displayValue);
      const clampedValue = Math.max(min, Math.min(max, numValue));
      onChange(clampedValue);
      setDisplayValue(formatInteger(clampedValue));
    };

    const handleFocus = () => {
      setIsFocused(true);
      
      // Mostra o valor atual
      if (value === 0) {
        setDisplayValue("");
      } else {
        setDisplayValue(formatInteger(value));
      }
    };

    return (
      <Input
        ref={inputRef}
        type="text"
        inputMode="numeric"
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

IntegerInput.displayName = "IntegerInput";
