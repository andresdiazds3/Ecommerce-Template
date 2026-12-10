import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {
  GetObjectCommand,
  ListObjectsV2Command,
  S3Client,
} from '@aws-sdk/client-s3';
import { env } from '../src/config/env.js';
import {
  decryptBackupBuffer,
  parseBackupDateFromKey,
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

function resolveRestoreConfig() {
  const accountId = env.R2_ACCOUNT_ID?.trim();
  const accessKeyId = env.R2_ACCESS_KEY_ID?.trim();
  const secretAccessKey = env.R2_SECRET_ACCESS_KEY?.trim();
  const bucketName = (env.R2_BACKUP_BUCKET_NAME || env.R2_BUCKET_NAME)?.trim();
  const encryptionKey = env.BACKUP_ENCRYPTION_KEY?.trim();

  if (!accountId || !accessKeyId || !secretAccessKey || !bucketName) {
    throw new Error(
      'Faltan credenciales R2 para restaurar el respaldo.',
    );
  }
  if (!encryptionKey || encryptionKey.length < 16) {
    throw new Error(
      'BACKUP_ENCRYPTION_KEY es obligatorio para descifrar el respaldo.',
    );
  }

  const client = new S3Client({
    region: 'auto',
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey },
  });

  return { client, bucketName, encryptionKey };
}

async function resolveLatestBackupKey(
  client: S3Client,
  bucketName: string,
): Promise<string> {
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
      if (obj.Key && parseBackupDateFromKey(obj.Key)) {
        keys.push(obj.Key);
      }
    }

    continuationToken = response.IsTruncated
      ? response.NextContinuationToken
      : undefined;
  } while (continuationToken);

  keys.sort((a, b) => {
    const da = parseBackupDateFromKey(a)?.getTime() ?? 0;
    const db = parseBackupDateFromKey(b)?.getTime() ?? 0;
    return db - da;
  });

  const latest = keys[0];
  if (!latest) {
    throw new Error('No se encontraron respaldos disponibles en R2.');
  }
  return latest;
}

/**
 * Descarga un respaldo cifrado de R2, lo descifra y ejecuta `pg_restore` sobre la base destino.
 * Uso:
 *   npm --prefix backend run db:restore -- --latest --confirm
 *   npm --prefix backend run db:restore -- --key=backups/db/horizon-....dump.enc --confirm
 */
async function main() {
  const args = process.argv.slice(2);
  const confirmed = args.includes('--confirm');
  const useLatest = args.includes('--latest');
  const keyArg = args.find((arg) => arg.startsWith('--key='))?.slice('--key='.length);
  const targetDbUrl =
    args.find((arg) => arg.startsWith('--target-db='))?.slice('--target-db='.length) ||
    env.DATABASE_URL;

  if (!confirmed) {
    console.error(
      'Por seguridad, debes pasar --confirm para ejecutar pg_restore sobre la base destino.',
    );
    process.exit(1);
  }

  if (!useLatest && !keyArg) {
    console.error(
      'Indica --latest o --key=<ruta-en-r2> para seleccionar el respaldo.',
    );
    process.exit(1);
  }

  const startedAt = Date.now();
  const { client, bucketName, encryptionKey } = resolveRestoreConfig();
  const objectKey = keyArg ?? (await resolveLatestBackupKey(client, bucketName));
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'horizon-restore-'));
  const tempFile = path.join(tempDir, 'backup.dump');

  try {
    console.info(`[RESTORE] Descargando respaldo ${objectKey}...`);
    const response = await client.send(
      new GetObjectCommand({
        Bucket: bucketName,
        Key: objectKey,
      }),
    );

    if (!response.Body) {
      throw new Error('El objeto descargado desde R2 está vacío.');
    }

    const encryptedBytes = Buffer.from(await response.Body.transformToByteArray());
    const plainDump = decryptBackupBuffer(encryptedBytes, encryptionKey);
    await fs.writeFile(tempFile, plainDump, { mode: 0o600, flag: 'wx' });

    console.info('[RESTORE] Ejecutando pg_restore...');
    await runBinary('pg_restore', [
      '--clean',
      '--if-exists',
      '--no-owner',
      '--no-acl',
      '--dbname',
      targetDbUrl,
      tempFile,
    ]);

    const elapsedSec = ((Date.now() - startedAt) / 1000).toFixed(2);
    console.info(`[RESTORE] Base restaurada exitosamente en ${elapsedSec}s.`);
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true }).catch(() => {});
  }
}

main().catch((error: unknown) => {
  console.error('[RESTORE ERROR]', sanitizeForLog(error));
  process.exit(1);
});
