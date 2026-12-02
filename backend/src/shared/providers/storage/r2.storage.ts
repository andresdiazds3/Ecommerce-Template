import {
  DeleteObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { env } from '../../../config/env.js';
import { AppError } from '../../errors/AppError.js';
import type {
  IStorageProvider,
  UploadFileInput,
  UploadFileResult,
} from './storage.interface.js';

export interface R2StorageConfig {
  accountId?: string;
  accessKeyId?: string;
  secretAccessKey?: string;
  bucketName?: string;
  publicUrl?: string;
}

/**
 * Implementación de `IStorageProvider` sobre Cloudflare R2 usando el SDK oficial S3.
 * Inicializa el cliente de forma perezosa para no romper entornos de prueba sin credenciales.
 */
export class R2StorageProvider implements IStorageProvider {
  private client: S3Client | null = null;
  private readonly config: R2StorageConfig;

  constructor(config?: R2StorageConfig) {
    this.config = config ?? {
      accountId: env.R2_ACCOUNT_ID,
      accessKeyId: env.R2_ACCESS_KEY_ID,
      secretAccessKey: env.R2_SECRET_ACCESS_KEY,
      bucketName: env.R2_BUCKET_NAME,
      publicUrl: env.R2_PUBLIC_URL,
    };
  }

  private resolveConfigured() {
    const accountId = this.config.accountId?.trim();
    const accessKeyId = this.config.accessKeyId?.trim();
    const secretAccessKey = this.config.secretAccessKey?.trim();
    const bucketName = this.config.bucketName?.trim();
    const publicUrl = this.config.publicUrl?.trim().replace(/\/+$/, '');

    if (
      !accountId ||
      !accessKeyId ||
      !secretAccessKey ||
      !bucketName ||
      !publicUrl
    ) {
      throw new AppError(
        'El almacenamiento de imágenes en Cloudflare R2 no está configurado en el servidor.',
        503,
        'STORAGE_NOT_CONFIGURED',
      );
    }

    if (!this.client) {
      this.client = new S3Client({
        region: 'auto',
        endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
        credentials: {
          accessKeyId,
          secretAccessKey,
        },
      });
    }

    return {
      client: this.client,
      bucketName,
      publicUrl,
    };
  }

  async upload(input: UploadFileInput): Promise<UploadFileResult> {
    const { client, bucketName, publicUrl } = this.resolveConfigured();
    const cleanKey = input.key.replace(/^\/+/, '');

    await client.send(
      new PutObjectCommand({
        Bucket: bucketName,
        Key: cleanKey,
        Body: input.body,
        ContentType: input.contentType,
        // Las claves incluyen UUID inmutable: cacheable 1 año en CDN (RNF-01)
        CacheControl: 'public, max-age=31536000, immutable',
      }),
    );

    return {
      key: cleanKey,
      url: `${publicUrl}/${cleanKey}`,
    };
  }

  async delete(key: string): Promise<void> {
    const { client, bucketName } = this.resolveConfigured();
    const cleanKey = key.replace(/^\/+/, '');

    await client.send(
      new DeleteObjectCommand({
        Bucket: bucketName,
        Key: cleanKey,
      }),
    );
  }
}
