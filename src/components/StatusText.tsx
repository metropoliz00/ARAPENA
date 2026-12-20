import { AlertCircle, CheckCircle2, MinusCircle } from 'lucide-react';

export function StatusText({ status }: { status: string }) {
  const s = (status || '').toLowerCase();
  if (s === 'baik' || s.includes('di atas') || s.includes('mencapai') || s.includes('tinggi')) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        <span>{status || 'Baik'}</span>
      </span>
    );
  }
  if (s === 'sedang' || s.includes('cukup')) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 whitespace-nowrap">
        <MinusCircle className="w-3.5 h-3.5 shrink-0" />
        <span>{status || 'Sedang'}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700 whitespace-nowrap">
      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
      <span>{status || 'Kurang'}</span>
    </span>
  );
}
