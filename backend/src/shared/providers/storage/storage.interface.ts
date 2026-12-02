export interface UploadFileInput {
  key: string;
  body: Buffer;
  contentType: string;
}

export interface UploadFileResult {
  key: string;
  url: string;
}

/**
 * Contrato agnóstico para almacenamiento de objetos multimedia (AGENTS.md / HU-09).
 * Permite sustituir Cloudflare R2 por S3/MinIO o mocks en pruebas sin tocar la lógica de negocio.
 */
export interface IStorageProvider {
  upload(input: UploadFileInput): Promise<UploadFileResult>;
  delete(key: string): Promise<void>;
}
