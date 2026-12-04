import { PasswordField } from './PasswordField';

export function AuthField({
  label,
  name,
  type = 'text',
  autoComplete,
  placeholder,
  required = false,
  minLength,
  maxLength,
  inputMode,
  pattern,
  defaultValue,
}: {
  label: string;
  name: string;
  type?: 'text' | 'email' | 'password';
  autoComplete?: string;
  placeholder?: string;
  required?: boolean;
  minLength?: number;
  maxLength?: number;
  inputMode?: 'text' | 'numeric';
  pattern?: string;
  defaultValue?: string;
}) {
  return (
    <div>
      <label
        htmlFor={name}
        className="mb-1.5 block text-[13px] font-medium text-muted"
      >
        {label}
      </label>
      {type === 'password' ? (
        <PasswordField
          name={name}
          autoComplete={autoComplete}
          placeholder={placeholder}
          required={required}
          minLength={minLength}
          maxLength={maxLength}
        />
      ) : (
        <input
          id={name}
          name={name}
          type={type}
          autoComplete={autoComplete}
          placeholder={placeholder}
          required={required}
          minLength={minLength}
          maxLength={maxLength}
          inputMode={inputMode}
          pattern={pattern}
          defaultValue={defaultValue}
          className="w-full border border-rule bg-paper px-3 py-2.5 text-[14px] placeholder:text-muted/60 focus:border-ink"
        />
      )}
    </div>
  );
}
