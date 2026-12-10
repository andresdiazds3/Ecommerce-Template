import { ChevronLeft, ChevronRight, Image as ImageIcon } from 'lucide-react';
import { useMemo, useState } from 'react';
import type {
  PublicProductImage,
  PublicProductVariant,
} from '@/features/catalog/dto/catalog.dto';
import {
  findFirstImageIndexForVariant,
  imageMatchesVariant,
} from '@/shared/utils/variantAttributes';

interface ProductGalleryProps {
  productName: string;
  images: PublicProductImage[];
  selectedVariant: PublicProductVariant | null;
  /** Se incrementa cada vez que el usuario elige una variante desde el selector para forzar salto inmediato. */
  variantSelectionSeq: number;
  onSelectImage?: (image: PublicProductImage) => void;
  discountPercent?: number;
}

/**
 * Galería editorial con sincronización determinista (Selector ⇄ Galería):
 * - Al cambiar de variante/gramaje/color en el selector, salta siempre a su foto asociada.
 * - Las flechas ‹ / › navegan únicamente entre las fotos de la variante seleccionada + fotos generales.
 * - La tira inferior muestra todas las miniaturas; tocar una miniatura de otra variante cambia foto y selector a la vez.
 */
export function ProductGallery({
  productName,
  images,
  selectedVariant,
  variantSelectionSeq,
  onSelectImage,
  discountPercent,
}: ProductGalleryProps) {
  const resolveImageIdForVariant = (
    variant: PublicProductVariant | null,
  ): string | null => {
    if (images.length === 0) return null;
    if (variant) {
      const idx = findFirstImageIndexForVariant(images, variant);
      if (idx !== -1) return images[idx]?.id ?? null;
    }
    return (
      images.find((img) => img.isPrimary)?.id ?? images[0]?.id ?? null
    );
  };

  const [activeImageId, setActiveImageId] = useState<string | null>(() =>
    resolveImageIdForVariant(selectedVariant),
  );
  const [prevSeq, setPrevSeq] = useState(variantSelectionSeq);

  // Sincronización Selector → Galería: cada selección desde el selector salta de inmediato a la foto de esa variante
  if (prevSeq !== variantSelectionSeq) {
    setPrevSeq(variantSelectionSeq);
    const nextId = resolveImageIdForVariant(selectedVariant);
    if (nextId !== activeImageId) {
      setActiveImageId(nextId);
    }
  }

  // Fotos que recorren las flechas ‹ / ›: solo fotos de la variante activa + fotos generales (nunca fotos de otras variantes)
  const scopedImages = useMemo(() => {
    if (!selectedVariant || images.length === 0) return images;
    const matched = images.filter((img) =>
      imageMatchesVariant(img, selectedVariant),
    );
    const general = images.filter((img) => !img.color?.trim());
    const combined = [...matched, ...general];
    return combined.length > 0 ? combined : images;
  }, [images, selectedVariant]);

  const activeImage =
    images.find((img) => img.id === activeImageId) ??
    scopedImages[0] ??
    images[0] ??
    null;

  function goPrev() {
    if (scopedImages.length <= 1) return;
    const currentIdx = activeImage
      ? scopedImages.findIndex((img) => img.id === activeImage.id)
      : -1;
    const nextIdx =
      currentIdx <= 0 ? scopedImages.length - 1 : currentIdx - 1;
    const nextImg = scopedImages[nextIdx];
    if (nextImg) {
      setActiveImageId(nextImg.id);
    }
  }

  function goNext() {
    if (scopedImages.length <= 1) return;
    const currentIdx = activeImage
      ? scopedImages.findIndex((img) => img.id === activeImage.id)
      : -1;
    const nextIdx =
      currentIdx === -1 || currentIdx >= scopedImages.length - 1
        ? 0
        : currentIdx + 1;
    const nextImg = scopedImages[nextIdx];
    if (nextImg) {
      setActiveImageId(nextImg.id);
    }
  }

  function handleThumbnailClick(img: PublicProductImage) {
    setActiveImageId(img.id);
    if (onSelectImage) {
      onSelectImage(img);
    }
  }

  return (
    <div className="space-y-3">
      {/* Imagen principal */}
      <div className="relative aspect-[3/4] w-full overflow-hidden rounded-[6px] bg-[#f4f4f2]">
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
          <span className="pointer-events-none absolute left-3 top-3 rounded-[2px] bg-black px-2.5 py-1 font-mono text-xs font-medium tracking-wide text-white">
            -{discountPercent}%
          </span>
        ) : null}

        {scopedImages.length > 1 ? (
          <>
            <button
              type="button"
              aria-label="Imagen anterior de esta opción"
              onClick={goPrev}
              className="absolute left-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-[4px] border border-zinc-200 bg-white/95 text-zinc-950 transition hover:border-zinc-950 hover:bg-white"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Imagen siguiente de esta opción"
              onClick={goNext}
              className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-[4px] border border-zinc-200 bg-white/95 text-zinc-950 transition hover:border-zinc-950 hover:bg-white"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </>
        ) : null}
      </div>

      {/* Tira de miniaturas (todas las fotos; clic sincroniza foto + selector) */}
      {images.length > 1 ? (
        <div className="flex gap-2.5 overflow-x-auto pb-1">
          {images.map((img, index) => {
            const isSelected = activeImage?.id === img.id;
            return (
              <button
                key={img.id}
                type="button"
                aria-label={
                  img.color
                    ? `Ver imagen ${index + 1} (${img.color})`
                    : `Ver imagen ${index + 1}`
                }
                title={img.color ?? undefined}
                onClick={() => handleThumbnailClick(img)}
                className={`relative h-20 w-16 shrink-0 overflow-hidden rounded-[4px] bg-[#f4f4f2] transition ${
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
