/**
 * Convierte un texto libre (con acentos o ñ) en un slug URL-safe en minúsculas.
 * Ejemplo: "Camisetas Básicas & Niños" -> "camisetas-basicas-ninos"
 */
export function slugify(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
