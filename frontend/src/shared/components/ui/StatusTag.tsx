import type { ReactNode } from 'react';

export type StatusTagTone =
  | 'solid'
  | 'neutral'
  | 'subtle'
  | 'emphasis'
  | 'danger';

interface StatusTagProps {
  label: string;
  tone?: StatusTagTone;
  icon?: ReactNode;
  showIndicator?: boolean;
}

const TONE_CLASSES: Record<StatusTagTone, string> = {
  solid: 'border-zinc-950 bg-zinc-950 text-white',
  emphasis: 'border-zinc-900 bg-zinc-100 text-zinc-950',
  neutral: 'border-zinc-200 bg-white text-zinc-700',
  subtle: 'border-zinc-200/80 bg-zinc-50 text-zinc-500',
  danger: 'border-zinc-400 bg-zinc-100 text-zinc-900',
};

const INDICATOR_CLASSES: Record<StatusTagTone, string> = {
  solid: 'bg-white',
  emphasis: 'bg-zinc-950',
  neutral: 'bg-zinc-400',
  subtle: 'border border-zinc-400 bg-transparent',
  danger: 'bg-zinc-950 ring-1 ring-zinc-400',
};

/**
 * Etiqueta editorial monocromática de bordes definidos (sin círculos ni colores chillones).
 * Sustituye badges pastel/redondeados en escaparate y panel administrativo.
 */
export function StatusTag({
  label,
  tone = 'neutral',
  icon,
  showIndicator = false,
}: StatusTagProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-[3px] border px-2 py-0.5 text-[11px] font-medium tracking-[0.04em] leading-tight whitespace-nowrap ${TONE_CLASSES[tone]}`}
    >
      {showIndicator ? (
        <span
          aria-hidden="true"
          className={`h-1.5 w-1.5 shrink-0 rounded-[1px] ${INDICATOR_CLASSES[tone]}`}
        />
      ) : null}
      {icon ? <span className="shrink-0">{icon}</span> : null}
      <span>{label}</span>
    </span>
  );
}
