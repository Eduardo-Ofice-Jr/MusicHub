/**
 * Utilitários para os arquivos de áudio enviados como faixas.
 */

export const AUDIO_EXTENSIONS = [
  'mp3',
  'wav',
  'm4a',
  'flac',
  'ogg',
  'aac',
  'opus',
] as const;

export type AudioExtension = (typeof AUDIO_EXTENSIONS)[number];

/** Limite de 1 GB por faixa de áudio. */
export const MAX_AUDIO_SIZE = 1024 * 1024 * 1024;

const AUDIO_CONTENT_TYPES: Record<AudioExtension, string> = {
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  m4a: 'audio/mp4',
  flac: 'audio/flac',
  ogg: 'audio/ogg',
  aac: 'audio/aac',
  opus: 'audio/opus',
};

export function isAudioExtension(
  extension: string,
): extension is AudioExtension {
  return (AUDIO_EXTENSIONS as readonly string[]).includes(extension);
}

export function getAudioContentType(
  fileName: string,
  providedType?: string,
): string {
  if (providedType && providedType.startsWith('audio/')) {
    return providedType;
  }

  const extension = fileName.split('.').pop()?.toLowerCase() ?? '';

  return isAudioExtension(extension)
    ? AUDIO_CONTENT_TYPES[extension]
    : 'audio/mpeg';
}
