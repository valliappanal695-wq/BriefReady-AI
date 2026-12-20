import { useState, useEffect } from 'react';
import { Check, Copy } from 'lucide-react';
import { copyToClipboard } from '../utils/formatting';

interface CopyButtonProps {
  text: string;
  label: string;
  copiedLabel?: string;
  variant?: 'primary' | 'secondary' | 'subtle';
  theme?: 'dark' | 'light';
  size?: 'sm' | 'md';
  onCopied?: (label: string) => void;
  onCopyError?: () => void;
  className?: string;
}

export function CopyButton({
  text,
  label,
  copiedLabel = 'Copied',
  variant = 'secondary',
  theme = 'dark',
  size = 'sm',
  onCopied,
  onCopyError,
  className = '',
}: CopyButtonProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  async function handleCopy() {
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopied(true);
      onCopied?.(label);
    } else {
      onCopyError?.();
    }
  }

  const baseStyles =
    'inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.98] disabled:opacity-50';

  const sizeStyles =
    size === 'md' ? 'px-4 py-2 text-sm min-h-[40px]' : 'px-3 py-1.5 text-xs min-h-[34px]';

  let variantStyles = '';
  if (copied) {
    variantStyles =
      theme === 'light'
        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
        : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/35';
  } else if (variant === 'primary') {
    variantStyles =
      'bg-gradient-to-r from-violet-600 via-indigo-600 to-blue-600 text-white hover:from-violet-500 hover:via-indigo-500 hover:to-blue-500 border border-white/10 shadow-sm';
  } else if (variant === 'subtle') {
    variantStyles =
      theme === 'light'
        ? 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-transparent'
        : 'text-slate-400 hover:text-white hover:bg-slate-800 border border-transparent';
  } else {
    variantStyles =
      theme === 'light'
        ? 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-50 hover:text-slate-900'
        : 'bg-slate-800/80 text-slate-200 border border-slate-700/80 hover:bg-slate-700/80 hover:text-white hover:border-slate-600';
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={copied ? `${label} copied to clipboard` : label}
      className={`${baseStyles} ${sizeStyles} ${variantStyles} ${className}`}
    >
      {copied ? (
        <Check
          className={`h-3.5 w-3.5 shrink-0 ${theme === 'light' ? 'text-emerald-700' : 'text-emerald-300'}`}
          aria-hidden="true"
        />
      ) : (
        <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      )}
      <span>{copied ? copiedLabel : label}</span>
    </button>
  );
}
