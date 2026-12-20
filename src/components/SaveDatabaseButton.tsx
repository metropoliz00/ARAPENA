import { Loader2, Save } from 'lucide-react';

interface SaveDatabaseButtonProps {
  onClick: () => void;
  saving?: boolean;
  label?: string;
  variant?: 'primary' | 'outline' | 'banner';
  className?: string;
  type?: 'button' | 'submit';
}

export function SaveDatabaseButton({
  onClick,
  saving = false,
  label = 'Simpan',
  variant = 'primary',
  className = '',
  type = 'button',
}: SaveDatabaseButtonProps) {
  const variantClasses =
    variant === 'banner'
      ? 'bg-white/15 hover:bg-white/25 text-white border border-white/25'
      : variant === 'outline'
        ? 'border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700'
        : 'bg-emerald-700 hover:bg-emerald-800 text-white';

  return (
    <button
      type={type}
      disabled={saving}
      onClick={type === 'button' ? onClick : undefined}
      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60 ${variantClasses} ${className}`}
    >
      {saving ? (
        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
      ) : (
        <Save className="w-3.5 h-3.5 shrink-0" />
      )}
      <span>{saving ? 'Menyimpan...' : label}</span>
    </button>
  );
}
