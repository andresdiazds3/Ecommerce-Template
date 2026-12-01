/**
 * Convierte un texto libre (con acentos o ñ) en un slug URL-safe en minúsculas.
 * Implementación estrictamente lineal O(n) libre de backtracking (anti-ReDoS).
 * Ejemplo: "Camisetas Básicas & Niños" -> "camisetas-basicas-ninos"
 */
export function slugify(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .join('-');
}
