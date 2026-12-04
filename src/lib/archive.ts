/**
 * Utilitários para os arquivos compactados dos EPs.
 */

export const ARCHIVE_EXTENSIONS = [
  'zip',
  'rar',
  '7z',
  'tar',
  'gz',
  'tgz',
  'bz2',
] as const;

export type ArchiveExtension = (typeof ARCHIVE_EXTENSIONS)[number];

/** Limite de 2 GB por arquivo de EP. */
export const MAX_ARCHIVE_SIZE = 2 * 1024 * 1024 * 1024;

const ARCHIVE_CONTENT_TYPES: Record<ArchiveExtension, string> = {
  zip: 'application/zip',
  rar: 'application/vnd.rar',
  '7z': 'application/x-7z-compressed',
  tar: 'application/x-tar',
  gz: 'application/gzip',
  tgz: 'application/gzip',
  bz2: 'application/x-bzip2',
};

export function getFileExtension(fileName: string): string {
  const cleanName = fileName.split(/[?#]/)[0];
  const dotIndex = cleanName.lastIndexOf('.');

  return dotIndex === -1 ? '' : cleanName.slice(dotIndex + 1).toLowerCase();
}

export function isArchiveExtension(
  extension: string,
): extension is ArchiveExtension {
  return (ARCHIVE_EXTENSIONS as readonly string[]).includes(extension);
}

export function getArchiveContentType(
  fileName: string,
  providedType?: string,
): string {
  if (providedType && providedType !== 'application/octet-stream') {
    return providedType;
  }

  const extension = getFileExtension(fileName);

  return isArchiveExtension(extension)
    ? ARCHIVE_CONTENT_TYPES[extension]
    : 'application/octet-stream';
}

/**
 * Remove acentos e caracteres especiais para gerar uma chave segura no bucket.
 * A extensão original é preservada.
 */
export function sanitizeFileName(fileName: string): string {
  const sanitized = fileName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(-120);

  return sanitized || 'ep';
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return 'Tamanho não informado';

  const units = ['B', 'KB', 'MB', 'GB'];
  const index = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1,
  );

  const value = bytes / 1024 ** index;

  return `${value.toFixed(value >= 10 || index === 0 ? 0 : 1)} ${units[index]}`;
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '--:--';

  const total = Math.round(seconds);
  const minutes = Math.floor(total / 60);
  const remaining = total % 60;

  return `${String(minutes).padStart(2, '0')}:${String(remaining).padStart(2, '0')}`;
}
