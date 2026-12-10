import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {
  DeleteObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { env } from '../src/config/env.js';
import {
  buildBackupObjectKey,
  encryptBackupBuffer,
  selectExpiredBackupKeys,
} from '../src/shared/utils/backupCrypto.js';
import { sanitizeForLog } from '../src/shared/utils/logSanitizer.js';

const BACKUP_PREFIX = 'backups/db/';

function runBinary(command: string, args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let stderr = '';
    child.stderr.on('data', (chunk: Buffer) => {
      stderr += chunk.toString('utf8');
    });
    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`${command} finalizó con código ${code}: ${stderr.trim()}`));
      }
    });
  });
}

function resolveBackupR2Config() {
  const accountId = env.R2_ACCOUNT_ID?.trim();
  const accessKeyId = env.R2_ACCESS_KEY_ID?.trim();
  const secretAccessKey = env.R2_SECRET_ACCESS_KEY?.trim();
  const bucketName = (env.R2_BACKUP_BUCKET_NAME || env.R2_BUCKET_NAME)?.trim();
  const encryptionKey = env.BACKUP_ENCRYPTION_KEY?.trim();

  if (!accountId || !accessKeyId || !secretAccessKey || !bucketName) {
    throw new Error(
      'Faltan credenciales R2 (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BACKUP_BUCKET_NAME/R2_BUCKET_NAME).',
    );
  }
  if (!encryptionKey || encryptionKey.length < 16) {
    throw new Error(
      'BACKUP_ENCRYPTION_KEY es obligatorio y debe tener al menos 16 caracteres.',
    );
  }

  const client = new S3Client({
    region: 'auto',
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey },
  });

  return { client, bucketName, encryptionKey };
}

async function listBackupKeys(client: S3Client, bucketName: string): Promise<string[]> {
  const keys: string[] = [];
  let continuationToken: string | undefined;

  do {
    const response = await client.send(
      new ListObjectsV2Command({
        Bucket: bucketName,
        Prefix: BACKUP_PREFIX,
        ContinuationToken: continuationToken,
      }),
    );

    for (const obj of response.Contents ?? []) {
      if (obj.Key) {
        keys.push(obj.Key);
      }
    }

    continuationToken = response.IsTruncated
      ? response.NextContinuationToken
      : undefined;
  } while (continuationToken);

  return keys;
}

/**
 * Genera un respaldo lógico de PostgreSQL (`pg_dump --format=custom`), lo cifra
 * con AES-256-GCM, lo sube a Cloudflare R2 y aplica la política de retención `7d/4s/3m`.
 * Uso: `npm --prefix backend run db:backup`
 */
async function main() {
  const startedAt = Date.now();
  const { client, bucketName, encryptionKey } = resolveBackupR2Config();
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'horizon-backup-'));
  const tempFile = path.join(tempDir, 'backup.dump');

  try {
    console.info('[BACKUP] Generando dump de PostgreSQL...');
    await runBinary('pg_dump', [
      '--format=custom',
      '--no-owner',
      '--no-acl',
      '--file',
      tempFile,
      env.DATABASE_URL,
    ]);

    const plainDump = await fs.readFile(tempFile);
    const encryptedPayload = encryptBackupBuffer(plainDump, encryptionKey);
    const objectKey = buildBackupObjectKey(new Date());

    console.info(`[BACKUP] Subiendo respaldo cifrado a R2 (${objectKey})...`);
    await client.send(
      new PutObjectCommand({
        Bucket: bucketName,
        Key: objectKey,
        Body: encryptedPayload,
        ContentType: 'application/octet-stream',
      }),
    );

    const existingKeys = await listBackupKeys(client, bucketName);
    const expiredKeys = selectExpiredBackupKeys(existingKeys, new Date());

    for (const expiredKey of expiredKeys) {
      await client.send(
        new DeleteObjectCommand({
          Bucket: bucketName,
          Key: expiredKey,
        }),
      );
    }

    const elapsedSec = ((Date.now() - startedAt) / 1000).toFixed(2);
    console.info(
      `[BACKUP] Completado en ${elapsedSec}s. Tamaño cifrado: ${encryptedPayload.length} bytes. Eliminados por retención (7d/4s/3m): ${expiredKeys.length}.`,
    );
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true }).catch(() => {});
  }
}

main().catch((error: unknown) => {
  console.error('[BACKUP ERROR]', sanitizeForLog(error));
  process.exit(1);
});
