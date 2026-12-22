import { AlertCircle } from 'lucide-react';

export function FormAlert({ message, className = 'mt-5' }: { message: string; className?: string }) {
  return (
    <div
      role="alert"
      className={`${className} flex items-start gap-2.5 rounded-[var(--radius-md)] border border-[#FECACA] bg-[#FFF1F2] p-3 text-sm text-[#7F1D1D]`}
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}
