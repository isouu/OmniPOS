import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Calculator, Check, Delete, RotateCcw, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { applyKeypadKey, sanitizeTypedNumericValue } from '../utils/keypad';

export interface NumericKeypadPadProps {
  onKeyPress: (key: string) => void;
  allowDecimal?: boolean;
  onDone?: () => void;
  onStepPlus?: () => void;
  onStepMinus?: () => void;
  canStepQty?: boolean;
  clearLabel?: string;
  doneLabel?: string;
  decimalTitle?: string;
  compact?: boolean;
  layout?: 'grid3' | 'pos4';
}

export const NumericKeypadPad: React.FC<NumericKeypadPadProps> = ({
  onKeyPress,
  allowDecimal = true,
  onDone,
  onStepPlus,
  onStepMinus,
  canStepQty = false,
  clearLabel = 'Clear',
  doneLabel,
  decimalTitle,
  compact = false,
  layout = 'grid3',
}) => {
  const btnHeight = compact ? 'h-10 text-sm' : 'h-11 text-base';

  const digitBtnClass = `${btnHeight} rounded-lg border border-slate-200 bg-white font-mono font-semibold text-slate-900 hover:bg-slate-100 dark:hover:bg-slate-700 active:scale-[0.98] transition-all tabular-nums flex items-center justify-center select-none`;

  if (layout === 'pos4') {
    const posBtnH = 'h-10 text-base';
    const posDigitClass = `${posBtnH} rounded-lg border border-slate-200 bg-slate-50 font-mono font-bold text-slate-900 hover:bg-slate-100 dark:hover:bg-slate-700 active:scale-[0.98] transition-all tabular-nums flex items-center justify-center select-none`;

    return (
      <div dir="ltr" className="grid grid-cols-4 gap-1.5 select-none">
        {/* Row 1: 7 8 9 Backspace */}
        {['7', '8', '9'].map((digit) => (
          <button
            key={digit}
            type="button"
            tabIndex={-1}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onKeyPress(digit)}
            className={posDigitClass}
          >
            {digit}
          </button>
        ))}
        <button
          type="button"
          tabIndex={-1}
          aria-label="Backspace"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onKeyPress('BACKSPACE')}
          className={`${posBtnH} rounded-lg bg-slate-900 text-white hover:bg-slate-800 active:scale-[0.98] transition-all flex items-center justify-center select-none`}
        >
          <Delete className="h-4 w-4" />
        </button>

        {/* Row 2: 4 5 6 Clear (C) */}
        {['4', '5', '6'].map((digit) => (
          <button
            key={digit}
            type="button"
            tabIndex={-1}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onKeyPress(digit)}
            className={posDigitClass}
          >
            {digit}
          </button>
        ))}
        <button
          type="button"
          tabIndex={-1}
          aria-label={clearLabel}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onKeyPress('CLEAR')}
          className={`${posBtnH} rounded-lg border border-red-200 bg-red-50 font-mono font-bold text-red-600 hover:bg-red-100 dark:hover:bg-red-900/50 active:scale-[0.98] transition-all flex items-center justify-center select-none`}
        >
          C
        </button>

        {/* Row 3: 1 2 3 + */}
        {['1', '2', '3'].map((digit) => (
          <button
            key={digit}
            type="button"
            tabIndex={-1}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onKeyPress(digit)}
            className={posDigitClass}
          >
            {digit}
          </button>
        ))}
        <button
          type="button"
          tabIndex={-1}
          disabled={!canStepQty}
          onMouseDown={(e) => e.preventDefault()}
          onClick={onStepPlus}
          className={`${posBtnH} rounded-lg bg-slate-900 font-mono text-lg font-bold text-white hover:bg-slate-800 disabled:opacity-35 disabled:cursor-not-allowed active:scale-[0.98] transition-all flex items-center justify-center select-none`}
        >
          +
        </button>

        {/* Row 4: 0 . - Enter */}
        <button
          type="button"
          tabIndex={-1}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onKeyPress('0')}
          className={posDigitClass}
        >
          0
        </button>
        <button
          type="button"
          tabIndex={-1}
          disabled={!allowDecimal}
          title={!allowDecimal ? decimalTitle : undefined}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onKeyPress('.')}
          className={`${posBtnH} rounded-lg border border-slate-200 font-mono font-bold flex items-center justify-center select-none transition-all ${
            allowDecimal
              ? 'bg-slate-50 text-slate-900 hover:bg-slate-100 dark:hover:bg-slate-700 active:scale-[0.98]'
              : 'bg-slate-100 text-slate-400 cursor-not-allowed opacity-50'
          }`}
        >
          .
        </button>
        <button
          type="button"
          tabIndex={-1}
          disabled={!canStepQty}
          onMouseDown={(e) => e.preventDefault()}
          onClick={onStepMinus}
          className={`${posBtnH} rounded-lg border border-slate-200 bg-slate-50 font-mono text-lg font-bold text-slate-900 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-35 disabled:cursor-not-allowed active:scale-[0.98] transition-all flex items-center justify-center select-none`}
        >
          -
        </button>
        <button
          type="button"
          tabIndex={-1}
          onMouseDown={(e) => e.preventDefault()}
          onClick={onDone}
          className={`${posBtnH} rounded-lg bg-emerald-600 text-xs font-semibold text-white hover:bg-emerald-700 active:scale-[0.98] transition-all inline-flex items-center justify-center gap-1 select-none`}
        >
          <Check className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{doneLabel || 'OK'}</span>
        </button>
      </div>
    );
  }

  return (
    <div dir="ltr" className="space-y-2 select-none">
      <div className="grid grid-cols-3 gap-1.5">
        {['7', '8', '9', '4', '5', '6', '1', '2', '3'].map((digit) => (
          <button
            key={digit}
            type="button"
            tabIndex={-1}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onKeyPress(digit)}
            className={digitBtnClass}
          >
            {digit}
          </button>
        ))}

        <button
          type="button"
          tabIndex={-1}
          disabled={!allowDecimal}
          title={!allowDecimal ? decimalTitle : undefined}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onKeyPress('.')}
          className={`${btnHeight} rounded-lg border border-slate-200 font-mono font-bold flex items-center justify-center select-none transition-all ${
            allowDecimal
              ? 'bg-white text-slate-900 hover:bg-slate-100 dark:hover:bg-slate-700 active:scale-[0.98]'
              : 'bg-slate-100 text-slate-400 cursor-not-allowed opacity-55'
          }`}
        >
          .
        </button>

        <button
          type="button"
          tabIndex={-1}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onKeyPress('0')}
          className={digitBtnClass}
        >
          0
        </button>

        <button
          type="button"
          tabIndex={-1}
          aria-label="Backspace"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onKeyPress('BACKSPACE')}
          className={`${btnHeight} rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700 active:scale-[0.98] transition-all flex items-center justify-center select-none`}
        >
          <Delete className="h-4 w-4" />
        </button>
      </div>

      <div className={`grid gap-1.5 ${onDone ? 'grid-cols-2' : 'grid-cols-1'}`}>
        <button
          type="button"
          tabIndex={-1}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onKeyPress('CLEAR')}
          className="h-10 text-xs rounded-lg border border-red-200 bg-red-50 font-semibold text-red-700 hover:bg-red-100 dark:hover:bg-red-900/50 active:scale-[0.98] transition-all inline-flex items-center justify-center gap-1.5 select-none"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>{clearLabel}</span>
        </button>

        {onDone && (
          <button
            type="button"
            tabIndex={-1}
            onMouseDown={(e) => e.preventDefault()}
            onClick={onDone}
            className="h-10 text-xs rounded-lg bg-emerald-600 font-semibold text-white hover:bg-emerald-700 active:scale-[0.98] transition-all inline-flex items-center justify-center gap-1.5 select-none"
          >
            <Check className="h-3.5 w-3.5" />
            <span>{doneLabel || 'OK'}</span>
          </button>
        )}
      </div>
    </div>
  );
};

export interface NumericKeypadInputProps {
  value: string;
  onChangeValue: (next: string) => void;
  allowDecimal?: boolean;
  allowNegative?: boolean;
  min?: string | number;
  max?: string | number;
  required?: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
  placeholder?: string;
  className?: string;
  wrapperClassName?: string;
  compact?: boolean;
  hideIcon?: boolean;
  title?: string;
  onEnter?: () => void;
}

export const NumericKeypadInput: React.FC<NumericKeypadInputProps> = ({
  value,
  onChangeValue,
  allowDecimal = false,
  allowNegative = false,
  min,
  max,
  required,
  disabled = false,
  autoFocus = false,
  placeholder,
  className = '',
  wrapperClassName = '',
  compact = false,
  hideIcon = false,
  title,
  onEnter,
}) => {
  const { t } = useApp();
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; width: number }>({
    top: 0,
    left: 0,
    width: 248,
  });

  const wrapperRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const updatePosition = useCallback(() => {
    const el = wrapperRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const popWidth = 248;
    const popHeight = 315;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    let top = rect.bottom + 6;
    if (top + popHeight > vh - 8 && rect.top - popHeight - 6 >= 8) {
      top = rect.top - popHeight - 6;
    } else if (top + popHeight > vh - 8) {
      top = Math.max(8, vh - popHeight - 8);
    }

    let left = rect.left;
    if (left + popWidth > vw - 8) {
      left = vw - popWidth - 8;
    }
    if (left < 8) left = 8;

    setCoords({ top, left, width: popWidth });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    const handleReposition = () => updatePosition();
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    return () => {
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (wrapperRef.current?.contains(target)) return;
      if (popoverRef.current?.contains(target)) return;
      setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const handlePadPress = (key: string) => {
    const next = applyKeypadKey(value, key, { allowDecimal, allowNegative });
    onChangeValue(next);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape' || e.key === 'Tab') {
      setOpen(false);
      return;
    }
    if (e.key === 'Enter') {
      setOpen(false);
      if (onEnter) {
        e.preventDefault();
        onEnter();
      }
      return;
    }
    if (!allowDecimal && (e.key === '.' || e.key === ',')) {
      e.preventDefault();
      return;
    }
    if (e.key === 'e' || e.key === 'E' || e.key === '+') {
      e.preventDefault();
    }
  };

  const showBtn = !compact && !hideIcon && !disabled;

  return (
    <div ref={wrapperRef} className={`relative ${wrapperClassName}`}>
      <input
        ref={inputRef}
        type="text"
        inputMode={allowDecimal ? 'decimal' : 'numeric'}
        min={min}
        max={max}
        required={required}
        disabled={disabled}
        autoFocus={autoFocus}
        placeholder={placeholder}
        title={title}
        value={value}
        onFocus={() => {
          if (!disabled) setOpen(true);
        }}
        onClick={() => {
          if (!disabled) setOpen(true);
        }}
        onKeyDown={handleKeyDown}
        onChange={(e) => {
          onChangeValue(sanitizeTypedNumericValue(e.target.value, { allowDecimal, allowNegative }));
        }}
        className={`${className} ${showBtn ? 'pe-9' : ''}`}
      />
      {showBtn && (
        <button
          type="button"
          tabIndex={-1}
          aria-label={t.keypad.title}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            if (disabled) return;
            inputRef.current?.focus();
            setOpen((prev) => !prev);
          }}
          className="absolute end-1.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
        >
          <Calculator className="h-3.5 w-3.5" />
        </button>
      )}

      {open &&
        !disabled &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popoverRef}
            style={{ top: coords.top, left: coords.left, width: coords.width }}
            className="fixed z-[80] rounded-xl border border-slate-200 bg-white p-3 shadow-2xl"
          >
            <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-2">
              <span className="text-[11px] font-semibold text-slate-600">{t.keypad.title}</span>
              <div className="flex items-center gap-2">
                <span className="font-mono text-sm font-bold text-slate-900 tabular-nums max-w-[120px] truncate">
                  {value || '0'}
                </span>
                <button
                  type="button"
                  tabIndex={-1}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => setOpen(false)}
                  className="rounded-md p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <NumericKeypadPad
              allowDecimal={allowDecimal}
              clearLabel={t.keypad.clear}
              doneLabel={t.keypad.done}
              decimalTitle={t.keypad.decimalDisabled}
              compact
              onKeyPress={handlePadPress}
              onDone={() => {
                setOpen(false);
                onEnter?.();
              }}
            />
          </div>,
          document.body
        )}
    </div>
  );
};
