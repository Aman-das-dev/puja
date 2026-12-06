"use client";

import { forwardRef, type InputHTMLAttributes } from "react";

export interface TextInputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  helperText?: string;
}

export const TextInput = forwardRef<HTMLInputElement, TextInputProps>(
  ({ label, id, error, helperText, required, ...props }, ref) => {
    const inputId = id || props.name;

    return (
      <div className="space-y-1">
        <label
          htmlFor={inputId}
          className="block text-sm font-semibold text-maroon-900"
        >
          {label} {required && <span className="text-maroon-600">*</span>}
        </label>
        <input
          {...props}
          ref={ref}
          id={inputId}
          required={required}
          aria-invalid={!!error}
          aria-describedby={
            error
              ? `${inputId}-error`
              : helperText
              ? `${inputId}-helper`
              : undefined
          }
          className={`w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-maroon-950 placeholder-maroon-300 transition-colors focus:border-maroon-700 focus:outline-none focus:ring-2 focus:ring-maroon-700/20 disabled:bg-maroon-50/50 ${
            error ? "border-red-500 ring-1 ring-red-500" : "border-gold-300 hover:border-gold-400"
          }`}
        />
        {helperText && !error && (
          <p id={`${inputId}-helper`} className="text-xs text-maroon-500">
            {helperText}
          </p>
        )}
        {error && (
          <p id={`${inputId}-error`} className="text-xs font-medium text-red-600">
            {error}
          </p>
        )}
      </div>
    );
  }
);

TextInput.displayName = "TextInput";
