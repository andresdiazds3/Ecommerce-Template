import { Badge, Button, Card, Divider, FileInput } from '@astryxdesign/core';
import { ImagePlus, Star, Trash2, Upload, X } from 'lucide-react';
import { useState } from 'react';
import type {
  AdminProductImage,
  AdminProductItem,
} from '@/features/admin/products/dto/adminProducts.dto';

const MAX_IMAGES_PER_PRODUCT = 10;
const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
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
  onUploadImage: (productId: string, file: File) => Promise<boolean>;
  onSetPrimaryImage: (productId: string, imageId: string) => Promise<void>;
  onDeleteImage: (productId: string, image: AdminProductImage) => Promise<void>;
  onClose: () => void;
}

/**
 * Galería administrativa de imágenes en Cloudflare R2 (HU-09 / RF-17).
 * Permite subir imágenes (JPG/PNG/WebP/AVIF hasta 5 MB), elegir imagen principal y borrar de R2.
 */
export function ProductImagesPanel({
  product,
  isUploading,
  busyImageId,
  onUploadImage,
  onSetPrimaryImage,
  onDeleteImage,
  onClose,
}: ProductImagesPanelProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | undefined>(undefined);

  const reachedLimit = product.images.length >= MAX_IMAGES_PER_PRODUCT;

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
    const ok = await onUploadImage(product.id, selectedFile);
    if (ok) {
      setSelectedFile(null);
      setFileError(undefined);
    }
  }

  return (
    <Card elevation="low" padding={5} width="100%">
      <div className="space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-black text-white">
              <ImagePlus className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-base font-semibold text-zinc-950">
                Galería de imágenes (Cloudflare R2)
              </h2>
              <p className="truncate text-xs text-zinc-500">
                {product.name} · {product.images.length}/{MAX_IMAGES_PER_PRODUCT} fotos
              </p>
            </div>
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

          <div className="flex justify-end">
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
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
            {product.images.map((image) => {
              const isBusy = busyImageId === image.id;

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
                    {image.isPrimary ? (
                      <div className="absolute left-2 top-2">
                        <Badge label="Principal" variant="success" />
                      </div>
                    ) : null}
                  </div>

                  <div className="flex items-center justify-between gap-1.5 border-t border-zinc-200 p-2">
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
              );
            })}
          </div>
        )}
      </div>
    </Card>
  );
}
