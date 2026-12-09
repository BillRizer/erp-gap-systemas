import { Input } from "@/components/ui/input";
import { applyMask } from "@/lib/input-utils";
import { cn } from "@/lib/utils";
import { forwardRef, useCallback, useRef } from "react";

export interface MaskedInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange"> {
  mask: string;
  onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

export const MaskedInput = forwardRef<HTMLInputElement, MaskedInputProps>(
  ({ mask, value, defaultValue, onChange, onBlur, ...props }, ref) => {
    const innerRef = useRef<HTMLInputElement | null>(null);
    const setRefs = useCallback(
      (el: HTMLInputElement | null) => {
        innerRef.current = el;
        if (typeof ref === "function") ref(el);
        else if (ref) ref.current = el;
      },
      [ref]
    );

    const initial = typeof value === "string" ? value : (defaultValue as string) ?? "";
    const defaultDisplay = applyMask(initial, mask);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const masked = applyMask(e.target.value, mask);
      if (innerRef.current) {
        innerRef.current.value = masked;
      }
      const synthetic = {
        ...e,
        target: { ...e.target, value: masked, name: e.target.name },
      };
      onChange?.(synthetic);
    };

    return (
      <Input
        ref={setRefs}
        type="text"
        inputMode="tel"
        defaultValue={defaultDisplay}
        onChange={handleChange}
        onBlur={onBlur}
        className={cn(props.className)}
        {...props}
      />
    );
  }
);

MaskedInput.displayName = "MaskedInput";
