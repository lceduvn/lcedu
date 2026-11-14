import React, { useState, useEffect, useRef } from 'react';

export interface DebouncedInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange'> {
  value: string;
  onValueChange: (val: string) => void;
  debounceMs?: number;
}

/**
 * Component ô nhập chữ tối ưu hóa triệt để chống hiện tượng nhảy phím / loạn chữ (IME Glitch).
 * - Sử dụng bộ đệm trạng thái nội bộ độc lập.
 * - Giám sát cờ gõ tiếng Việt (Composition Event) để không làm gián đoạn Unikey / EVKey / Windows Telex.
 * - Chỉ đồng bộ từ props khi người dùng không focus hoặc khi kết thúc gõ.
 */
export const DebouncedInput: React.FC<DebouncedInputProps> = ({
  value: externalValue,
  onValueChange,
  debounceMs = 350,
  ...props
}) => {
  const [internalValue, setInternalValue] = useState(externalValue || '');
  const timerRef = useRef<any>(null);
  const isComposingRef = useRef(false);
  const isFocusedRef = useRef(false);

  useEffect(() => {
    // Chỉ cập nhật từ ngoài vào nếu người dùng KHÔNG đang focus gõ phím
    if (!isFocusedRef.current) {
      setInternalValue(externalValue || '');
    }
  }, [externalValue]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setInternalValue(val);

    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      if (!isComposingRef.current) {
        onValueChange(val);
      }
    }, debounceMs);
  };

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    isFocusedRef.current = false;
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    onValueChange(internalValue);
    props.onBlur?.(e);
  };

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    isFocusedRef.current = true;
    props.onFocus?.(e);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      onValueChange(internalValue);
      (e.target as HTMLInputElement).blur();
    }
    props.onKeyDown?.(e);
  };

  return (
    <input
      {...props}
      value={internalValue}
      onFocus={handleFocus}
      onChange={handleChange}
      onKeyDown={handleKeyDown}
      onCompositionStart={() => {
        isComposingRef.current = true;
      }}
      onCompositionEnd={(e) => {
        isComposingRef.current = false;
        const val = (e.target as HTMLInputElement).value;
        setInternalValue(val);
        if (timerRef.current) clearTimeout(timerRef.current);
        timerRef.current = setTimeout(() => {
          onValueChange(val);
        }, debounceMs);
      }}
      onBlur={handleBlur}
    />
  );
};
