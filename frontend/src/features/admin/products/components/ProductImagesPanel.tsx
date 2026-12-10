import {
  Button,
  Divider,
  FileInput,
  Selector,
} from '@astryxdesign/core';
import { Star, Trash2, Upload, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import type {
  AdminProductImage,
  AdminProductItem,
} from '@/features/admin/products/dto/adminProducts.dto';
import { StatusTag } from '@/shared/components/ui/StatusTag';
import { getImageAssociationOptions } from '@/shared/utils/variantAttributes';

const MAX_IMAGES_PER_PRODUCT = 10;
const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const NO_COLOR = '__GENERAL__';
const ACCEPTED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
];

interface ProductImagesPanelProps {
  product: AdminProductItem;
  isUploading: boolean;
  busyImageId: string | null;
  onUploadImage: (
    productId: string,
    file: File,
    color?: string | null,
  ) => Promise<boolean>;
  onUpdateImageColor: (
    productId: string,
    imageId: string,
    color: string | null,
  ) => Promise<void>;
  onSetPrimaryImage: (productId: string, imageId: string) => Promise<void>;
  onDeleteImage: (productId: string, image: AdminProductImage) => Promise<void>;
  onClose: () => void;
}

/**
 * Galería administrativa de imágenes en Cloudflare R2 (HU-09).
 * Permite subir fotos (optimizadas a WebP), asociarlas a un color/opción para el selector
 * en tienda, elegir portada y eliminarlas de R2.
 */
export function ProductImagesPanel({
  product,
  isUploading,
  busyImageId,
  onUploadImage,
  onUpdateImageColor,
  onSetPrimaryImage,
  onDeleteImage,
  onClose,
}: ProductImagesPanelProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedColor, setSelectedColor] = useState<string>(NO_COLOR);
  const [fileError, setFileError] = useState<string | undefined>(undefined);

  const reachedLimit = product.images.length >= MAX_IMAGES_PER_PRODUCT;
  const associationOptions = useMemo(
    () => getImageAssociationOptions(product.variantAxes, product.variants),
    [product.variantAxes, product.variants],
  );
  const canonicalOptionByLower = useMemo(
    () =>
      new Map(
        associationOptions.map((opt) => [opt.value.toLowerCase(), opt.value]),
      ),
    [associationOptions],
  );

  const colorOptions = useMemo(
    () => [
      { value: NO_COLOR, label: 'Foto general (todas las variantes)' },
      ...associationOptions,
    ],
    [associationOptions],
  );

  function handleFileChange(next: File | File[] | null) {
    setFileError(undefined);
    const file = Array.isArray(next) ? (next[0] ?? null) : next;

    if (!file) {
      setSelectedFile(null);
      return;
    }

    if (!ACCEPTED_MIME_TYPES.includes(file.type)) {
      setSelectedFile(null);
      setFileError('Formato no permitido. Usa JPG, PNG, WebP o AVIF.');
      return;
    }

    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      setSelectedFile(null);
      setFileError('La imagen supera el límite máximo de 5 MB.');
      return;
    }

    setSelectedFile(file);
  }

  async function handleUploadClick() {
    if (!selectedFile) {
      setFileError('Selecciona una imagen antes de subirla.');
      return;
    }
    const colorToSend = selectedColor === NO_COLOR ? null : selectedColor;
    const ok = await onUploadImage(product.id, selectedFile, colorToSend);
    if (ok) {
      setSelectedFile(null);
      setSelectedColor(NO_COLOR);
      setFileError(undefined);
    }
  }

  return (
    <div className="max-h-[calc(88dvh-2.5rem)] space-y-5 overflow-y-auto pr-1">
      <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-mono text-[10px] tracking-[0.18em] text-zinc-400 uppercase">
              Multimedia · R2
            </p>
            <h2 className="mt-0.5 truncate text-base font-semibold text-zinc-950">
              Galería de imágenes
            </h2>
            <p className="truncate text-xs text-zinc-500">
              {product.name} · {product.images.length}/{MAX_IMAGES_PER_PRODUCT} fotos
            </p>
          </div>

          <Button
            label="Cerrar galería"
            variant="ghost"
            size="sm"
            icon={<X className="h-4 w-4" />}
            isIconOnly
            onClick={onClose}
          />
        </div>

        <Divider />

        {/* Selector y subida a R2 */}
        <div className="space-y-3">
          <FileInput
            label="Subir nueva imagen"
            description="JPG, PNG, WebP o AVIF (máx. 5 MB) · Se optimiza automáticamente a WebP"
            mode="dropzone"
            accept={ACCEPTED_MIME_TYPES.join(',')}
            maxSize={MAX_IMAGE_SIZE_BYTES}
            width="100%"
            value={selectedFile}
            onChange={handleFileChange}
            isLoading={isUploading}
            isDisabled={reachedLimit}
            disabledMessage={`Ya alcanzaste el límite de ${MAX_IMAGES_PER_PRODUCT} imágenes para este producto.`}
            placeholder="Arrastra una imagen aquí o haz clic para seleccionar"
            status={
              fileError ? { type: 'error', message: fileError } : undefined
            }
          />

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="w-full sm:max-w-xs">
              <Selector
                label="Asociar a una opción o variante"
                description={
                  associationOptions.length === 0
                    ? 'Agrega variantes primero para asociar una o varias fotos a cada opción (ej. gramaje, color o variante)'
                    : 'Puedes subir varias fotos para la misma opción o variante; la galería las agrupará automáticamente'
                }
                size="md"
                width="100%"
                options={colorOptions}
                value={selectedColor}
                onChange={(val) => setSelectedColor(val)}
                isDisabled={associationOptions.length === 0 || reachedLimit}
              />
            </div>

            <Button
              type="button"
              label="Subir a Cloudflare R2"
              variant="primary"
              size="md"
              icon={<Upload className="h-4 w-4" />}
              isLoading={isUploading}
              isDisabled={!selectedFile || reachedLimit}
              onClick={handleUploadClick}
            />
          </div>
        </div>

        <Divider />

        {/* Grilla de imágenes actuales */}
        {product.images.length === 0 ? (
          <p className="py-4 text-center text-sm text-zinc-500">
            Este producto aún no tiene fotos. La primera que subas se marcará automáticamente como portada.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {product.images.map((image) => {
              const isBusy = busyImageId === image.id;
              const trimmedImageOption = image.color?.trim() ?? null;
              const matchedCanonical = trimmedImageOption
                ? canonicalOptionByLower.get(trimmedImageOption.toLowerCase())
                : undefined;
              const currentColorValue = trimmedImageOption
                ? (matchedCanonical ?? trimmedImageOption)
                : NO_COLOR;
              const rowOptions =
                trimmedImageOption && !matchedCanonical
                  ? [
                      ...colorOptions,
                      {
                        value: trimmedImageOption,
                        label: `Actual: ${trimmedImageOption}`,
                      },
                    ]
                  : colorOptions;

              return (
                <div
                  key={image.id}
                  className="overflow-hidden rounded-xl border border-zinc-200 bg-white"
                >
                  <div className="relative aspect-square bg-zinc-100">
                    <img
                      src={image.url}
                      alt={product.name}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute left-2 top-2 flex flex-wrap gap-1">
                      {image.isPrimary ? (
                        <StatusTag label="Principal" tone="solid" />
                      ) : null}
                      {image.color ? (
                        <StatusTag label={image.color} tone="neutral" />
                      ) : null}
                    </div>
                  </div>

                  <div className="space-y-2 border-t border-zinc-200 p-2.5">
                    {associationOptions.length > 0 ? (
                      <Selector
                        label="Opción o variante asociada"
                        isLabelHidden
                        size="sm"
                        width="100%"
                        options={rowOptions}
                        value={currentColorValue}
                        isDisabled={isBusy}
                        onChange={(val) =>
                          onUpdateImageColor(
                            product.id,
                            image.id,
                            val === NO_COLOR ? null : val,
                          )
                        }
                      />
                    ) : null}

                    <div className="flex items-center justify-between gap-1.5">
                      {image.isPrimary ? (
                        <span className="text-xs font-medium text-zinc-500">
                          Portada activa
                        </span>
                      ) : (
                        <Button
                          label="Portada"
                          variant="secondary"
                          size="sm"
                          icon={<Star className="h-3.5 w-3.5" />}
                          isLoading={isBusy}
                          onClick={() => onSetPrimaryImage(product.id, image.id)}
                        />
                      )}

                      <Button
                        label="Eliminar imagen"
                        variant="destructive"
                        size="sm"
                        icon={<Trash2 className="h-3.5 w-3.5" />}
                        isIconOnly
                        tooltip="Eliminar de Cloudflare R2"
                        isDisabled={isBusy}
                        onClick={() => onDeleteImage(product.id, image)}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
    </div>
  );
}
