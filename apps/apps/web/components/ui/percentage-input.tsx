import { Input } from "@/components/ui/input";
import { forwardRef, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

interface PercentageInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value' | 'type'> {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  decimals?: number;
}

export const PercentageInput = forwardRef<HTMLInputElement, PercentageInputProps>(
  ({ value, onChange, min = 0, max = 100, decimals = 2, className, ...props }, ref) => {
    const [displayValue, setDisplayValue] = useState<string>("");
    const [isFocused, setIsFocused] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);

    // Atualizar displayValue quando value mudar externamente
    useEffect(() => {
      if (!isFocused) {
        setDisplayValue(formatDisplayValue(value));
      }
    }, [value, isFocused]);

    const formatDisplayValue = (num: number): string => {
      if (num === 0) return "";
      return num.toFixed(decimals).replace(".", ",").replace(/,?0+$/, "").replace(/,$/, "");
    };

    const parseInputValue = (input: string): number => {
      if (!input || input === "" || input === ",") return 0;
      
      // Remove tudo exceto números e vírgula
      const cleaned = input.replace(/[^\d,]/g, "");
      
      // Substitui vírgula por ponto e converte
      const normalized = cleaned.replace(",", ".");
      const parsed = parseFloat(normalized);
      
      if (isNaN(parsed)) return 0;
      
      // Aplica limites
      if (parsed < min) return min;
      if (parsed > max) return max;
      
      return parsed;
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const input = e.target.value;
      
      // Permite apenas números e uma vírgula
      const filtered = input.replace(/[^\d,]/g, "");
      
      // Permite apenas uma vírgula
      const parts = filtered.split(",");
      let formatted = parts[0];
      if (parts.length > 1) {
        formatted = parts[0] + "," + parts.slice(1).join("").slice(0, decimals);
      }
      
      setDisplayValue(formatted);
      
      // Atualiza o valor numérico
      const numValue = parseInputValue(formatted);
      onChange(numValue);
    };

    const handleBlur = () => {
      setIsFocused(false);
      
      // Formata o valor final
      const numValue = parseInputValue(displayValue);
      onChange(numValue);
      setDisplayValue(formatDisplayValue(numValue));
    };

    const handleFocus = () => {
      setIsFocused(true);
      
      // Mostra o valor atual sem formatação extra
      if (value === 0) {
        setDisplayValue("");
      } else {
        setDisplayValue(formatDisplayValue(value));
      }
    };

    return (
      <div className="relative">
        <Input
          ref={inputRef}
          type="text"
          inputMode="decimal"
          value={displayValue}
          onChange={handleChange}
          onFocus={handleFocus}
          onBlur={handleBlur}
          className={cn("pr-8", className)}
          {...props}
        />
        <span className="absolute right-3 top-2.5 text-muted-foreground pointer-events-none">
          %
        </span>
      </div>
    );
  }
);

PercentageInput.displayName = "PercentageInput";
