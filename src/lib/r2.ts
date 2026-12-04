import { S3Client } from '@aws-sdk/client-s3';

/**
 * Cliente compartilhado do Cloudflare R2.
 */
export const r2 = new S3Client({
  region: 'auto',
  endpoint: `https://${import.meta.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: import.meta.env.R2_ACCESS_KEY_ID,
    secretAccessKey: import.meta.env.R2_SECRET_ACCESS_KEY,
  },
  // Evita que o SDK inclua checksums de corpo vazio nas URLs pré-assinadas,
  // o que faria o upload real do arquivo falhar.
  requestChecksumCalculation: 'WHEN_REQUIRED',
  responseChecksumValidation: 'WHEN_REQUIRED',
});

/**
 * Monta a URL pública de um objeto salvo no bucket.
 */
export function getPublicFileUrl(key: string): string {
  const baseUrl = import.meta.env.BUCKET_PUBLIC_URL;

  if (!baseUrl) return '';

  return `${baseUrl.replace(/\/+$/, '')}/${key.replace(/^\/+/, '')}`;
}
