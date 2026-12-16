import type { SVGProps } from 'react';

interface HorizonMarkSvgProps extends SVGProps<SVGSVGElement> {
  /** Renderiza únicamente el contorno para capas animadas tipo wireframe */
  outlineOnly?: boolean;
}

/**
 * Monograma geométrico oficial "H" de Horizon:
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
      <path
        d="M52 28H96V212H52V28Z"
        fill={outlineOnly ? 'none' : 'currentColor'}
        stroke={outlineOnly ? 'currentColor' : undefined}
        strokeWidth={outlineOnly ? 1.5 : undefined}
      />
      <path
        d="M144 28H188V212H144V146H130L104 102H144V28Z"
        fill={outlineOnly ? 'none' : 'currentColor'}
        stroke={outlineOnly ? 'currentColor' : undefined}
        strokeWidth={outlineOnly ? 1.5 : undefined}
      />
    </svg>
  );
}
