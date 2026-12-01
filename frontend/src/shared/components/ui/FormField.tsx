import { TextInput, type TextInputType } from '@astryxdesign/core';

interface FormFieldProps {
  label: string;
  name: string;
  type?: TextInputType;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  placeholder?: string;
  autoComplete?: string;
  inputMode?: 'none' | 'text' | 'tel' | 'url' | 'email' | 'numeric' | 'decimal' | 'search';
  isOptional?: boolean;
  isDisabled?: boolean;
}

/**
 * Wrapper reutilizable sobre Astryx `TextInput`.
 * Estandariza accesibilidad, estados de error y ancho completo en formularios.
 */
export function FormField({
  label,
  name,
  type = 'text',
  value,
  onChange,
  error,
  placeholder,
  autoComplete,
  inputMode,
  isOptional = false,
  isDisabled = false,
}: FormFieldProps) {
  return (
    <TextInput
      label={label}
      htmlName={name}
      type={type}
      value={value}
      onChange={(nextValue) => onChange(nextValue)}
      placeholder={placeholder}
      autoComplete={autoComplete}
      inputMode={inputMode}
      isOptional={isOptional}
      isDisabled={isDisabled}
      size="lg"
      width="100%"
      status={error ? { type: 'error', message: error } : undefined}
    />
  );
}
