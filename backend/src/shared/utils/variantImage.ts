export interface VariantImageCandidate {
  url: string;
  color: string | null;
  isPrimary: boolean;
}

export interface VariantImageIdentity {
  label?: string | null;
  color?: string | null;
  size?: string | null;
  attributes?: unknown;
}

/**
 * Extrae las claves normalizadas de coincidencia de imagen para una variante en orden de prioridad:
 * 1. Etiqueta completa de la variante (`label`, ej. "500 gr / Grano")
 * 2. Valores de atributos dinámicos (`attributes`, ej. "500 gr", "Negro")
 * 3. Campos clásicos (`color`, `size`)
 */
export function extractVariantImageKeys(
  variant: VariantImageIdentity,
): string[] {
  const seen = new Set<string>();
  const keys: string[] = [];

  const push = (raw: unknown) => {
    if (typeof raw !== 'string') return;
    const cleaned = raw.trim().toLowerCase();
    if (!cleaned || seen.has(cleaned)) return;
    seen.add(cleaned);
    keys.push(cleaned);
  };

  push(variant.label);

  if (
    variant.attributes &&
    typeof variant.attributes === 'object' &&
    !Array.isArray(variant.attributes)
  ) {
    for (const val of Object.values(
      variant.attributes as Record<string, unknown>,
    )) {
      push(val);
    }
  }

  push(variant.color);
  push(variant.size);

  return keys;
}

/**
 * Selecciona la URL de imagen más representativa para una variante en checkout/órdenes:
 * prioriza coincidencia por variante exacta o atributo asociado y hace fallback a la primera imagen del producto.
 */
export function pickVariantImageUrl(
  images: readonly VariantImageCandidate[],
  variant: VariantImageIdentity,
): string | null {
  if (images.length === 0) return null;

  const keys = extractVariantImageKeys(variant);
  for (const key of keys) {
    const matched = images.find(
      (img) => img.color?.trim().toLowerCase() === key,
    );
    if (matched) return matched.url;
  }

  return images[0]?.url ?? null;
}
