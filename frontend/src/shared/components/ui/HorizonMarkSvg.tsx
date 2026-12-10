import type { SVGProps } from 'react';

interface HorizonMarkSvgProps extends SVGProps<SVGSVGElement> {
  /** Renderiza la versión de trazado wireframe (solo contorno) para capas animadas */
  outlineOnly?: boolean;
}

/**
 * Monograma geométrico oficial "H" de Horizon, fiel a `/horizon-logo.jpg`:
 * dos monolitos verticales y la cuña diagonal característica en el pilar derecho.
 */
export function HorizonMarkSvg({
  outlineOnly = false,
  ...props
}: HorizonMarkSvgProps) {
  return (
    <svg
      viewBox="0 0 240 240"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      {...props}
    >
      {/* Pilar izquierdo */}
      <path
        d="M52 28H96V212H52V28Z"
        fill={outlineOnly ? 'none' : 'currentColor'}
        stroke={outlineOnly ? 'currentColor' : undefined}
        strokeWidth={outlineOnly ? 1.5 : undefined}
      />
      {/* Pilar derecho + cuña diagonal central */}
      <path
        d="M144 28H188V212H144V146H130L104 102H144V28Z"
        fill={outlineOnly ? 'none' : 'currentColor'}
        stroke={outlineOnly ? 'currentColor' : undefined}
        strokeWidth={outlineOnly ? 1.5 : undefined}
      />
    </svg>
  );
}
