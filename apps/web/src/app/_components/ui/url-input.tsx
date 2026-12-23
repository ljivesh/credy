import { ChevronDown } from 'lucide-react';
import type * as React from 'react';
import { cn } from '@/lib/utils';
import { Input } from './input';

interface UrlInputProps {
  value: string;
  onChange: (value: string) => void;
  protocol: string;
  onProtocolChange: (protocol: string) => void;
  placeholder?: string;
  disabled?: boolean;
  error?: string;
  className?: string;
  inputClassName?: string;
  selectClassName?: string;
}

export const UrlInput: React.FC<UrlInputProps> = ({
  value,
  onChange,
  protocol,
  onProtocolChange,
  placeholder = 'example.com',
  disabled = false,
  error,
  className,
  inputClassName,
  selectClassName,
}) => {
  return (
    <div
      className={cn(
        'flex w-full rounded-lg shadow-black/5 shadow-sm',
        className
      )}
    >
      <div className={cn('relative', selectClassName)}>
        <select
          className={cn(
            'peer inline-flex h-full appearance-none items-center rounded-none rounded-s-lg border border-input bg-background ps-3 pe-8 text-muted-foreground text-sm transition-shadow hover:bg-accent hover:text-accent-foreground focus:z-10 focus-visible:border-ring focus-visible:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/20 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50',
            selectClassName
          )}
          aria-label="Protocol"
          value={protocol}
          onChange={(e) => onProtocolChange(e.target.value)}
          disabled={disabled}
        >
          <option value="https://">https://</option>
          <option value="http://">http://</option>
        </select>
        <span className="pointer-events-none absolute inset-y-0 end-0 z-10 flex h-full w-9 items-center justify-center text-muted-foreground/80 peer-disabled:opacity-50">
          <ChevronDown
            size={16}
            strokeWidth={2}
            aria-hidden="true"
            role="img"
          />
        </span>
      </div>
      <Input
        placeholder={placeholder}
        type="text"
        className={cn(
          'flex-1 rounded-s-none shadow-none focus-visible:z-10',
          inputClassName
        )}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        autoComplete="off"
      />
      {/* Error display below input */}
      {error && (
        <div className="absolute top-full left-0 mt-1 text-red-500 text-xs">
          {error}
        </div>
      )}
    </div>
  );
};
