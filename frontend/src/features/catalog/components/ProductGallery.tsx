import { ChevronLeft, ChevronRight, Image as ImageIcon } from 'lucide-react';
import { useState } from 'react';
import type { PublicProductImage } from '@/features/catalog/dto/catalog.dto';

interface ProductGalleryProps {
  productName: string;
  images: PublicProductImage[];
  selectedColor: string | null;
  discountPercent?: number;
}

/**
 * Galería editorial de producto (HU-11):
 * - Foto principal vertical 3:4 con navegación anterior/siguiente y miniaturas.
 * - Salta automáticamente a la foto asociada cuando el comprador cambia de color.
 */
export function ProductGallery({
  productName,
  images,
  selectedColor,
  discountPercent,
}: ProductGalleryProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [prevColor, setPrevColor] = useState<string | null>(selectedColor);

  // Sincronización derivada sin useEffect: si el usuario elige otro color, salta a su foto
  if (prevColor !== selectedColor) {
    setPrevColor(selectedColor);
    if (selectedColor) {
      const target = selectedColor.trim().toLowerCase();
      const matchedIdx = images.findIndex(
        (img) => img.color?.trim().toLowerCase() === target,
      );
      if (matchedIdx !== -1) {
        setActiveIndex(matchedIdx);
      }
    }
  }

  const safeIndex =
    images.length > 0 ? Math.min(activeIndex, images.length - 1) : 0;
  const activeImage = images[safeIndex] ?? null;

  function goPrev() {
    if (images.length <= 1) return;
    setActiveIndex((idx) => (idx === 0 ? images.length - 1 : idx - 1));
  }

  function goNext() {
    if (images.length <= 1) return;
    setActiveIndex((idx) => (idx === images.length - 1 ? 0 : idx + 1));
  }

  return (
    <div className="space-y-3">
      {/* Imagen principal */}
      <div className="relative aspect-[3/4] w-full overflow-hidden rounded-xl bg-[#f4f4f2]">
        {activeImage ? (
          <img
            src={activeImage.url}
            alt={
              activeImage.color
                ? `${productName} — ${activeImage.color}`
                : productName
            }
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-zinc-400">
            <ImageIcon className="h-10 w-10 stroke-[1.4]" />
            <span className="text-xs tracking-wide uppercase">
              Sin imágenes disponibles
            </span>
          </div>
        )}

        {discountPercent && discountPercent > 0 ? (
          <span className="pointer-events-none absolute left-3 top-3 rounded-sm bg-zinc-950 px-2.5 py-1 text-xs font-medium tracking-wide text-white">
            -{discountPercent}%
          </span>
        ) : null}

        {images.length > 1 ? (
          <>
            <button
              type="button"
              aria-label="Imagen anterior"
              onClick={goPrev}
              className="absolute left-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-zinc-900 shadow-sm backdrop-blur-sm transition hover:bg-white"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Imagen siguiente"
              onClick={goNext}
              className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-zinc-900 shadow-sm backdrop-blur-sm transition hover:bg-white"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </>
        ) : null}
      </div>

      {/* Tira de miniaturas */}
      {images.length > 1 ? (
        <div className="flex gap-2.5 overflow-x-auto pb-1">
          {images.map((img, index) => {
            const isSelected = index === safeIndex;
            return (
              <button
                key={img.id}
                type="button"
                aria-label={`Ver imagen ${index + 1}`}
                onClick={() => setActiveIndex(index)}
                className={`relative h-20 w-16 shrink-0 overflow-hidden rounded-lg bg-[#f4f4f2] transition ${
                  isSelected
                    ? 'ring-2 ring-zinc-950 ring-offset-2'
                    : 'opacity-70 hover:opacity-100'
                }`}
              >
                <img
                  src={img.url}
                  alt={img.color ? `${productName} ${img.color}` : productName}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
