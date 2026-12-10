/**
 * Compressão rápida de capas no navegador.
 *
 * Imagens pequenas ou já leves são devolvidas sem alteração. As demais são
 * redimensionadas (no máximo 1600 px no maior lado) e convertidas para WebP,
 * o que costuma reduzir bastante o arquivo sem perda visível no catálogo.
 */

const MAX_DIMENSION = 1600;
const COMPRESSION_THRESHOLD = 500 * 1024;
const MAX_OUTPUT_SIZE = 1.2 * 1024 * 1024;
const INITIAL_QUALITY = 0.82;
const FALLBACK_QUALITY = 0.7;

export interface CoverCompressionResult {
  file: File;
  compressed: boolean;
}

export interface ImageCompressionOptions {
  /**
   * Converte para WebP mesmo quando o arquivo já está leve. Usado pela
   * imagem de perfil, que precisa de um formato fixo no bucket
   * (`profiles/profile.webp`).
   */
  forceWebp?: boolean;
}

export async function compressCoverImage(
  file: File,
  options: ImageCompressionOptions = {},
): Promise<CoverCompressionResult> {
  if (!file.type.startsWith('image/') || file.type === 'image/gif') {
    return { file, compressed: false };
  }

  let bitmap: ImageBitmap;

  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    // Navegadores antigos ou formatos exóticos: mantém o arquivo original.
    return { file, compressed: false };
  }

  try {
    const largestSide = Math.max(bitmap.width, bitmap.height);
    const scale = Math.min(1, MAX_DIMENSION / largestSide);
    const needsResize = scale < 1;
    const needsCompression =
      file.size > COMPRESSION_THRESHOLD ||
      (options.forceWebp === true && file.type !== 'image/webp');

    if (!needsResize && !needsCompression) {
      return { file, compressed: false };
    }

    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext('2d');

    if (!context) {
      return { file, compressed: false };
    }

    context.drawImage(bitmap, 0, 0, width, height);

    let blob = await canvasToBlob(canvas, 'image/webp', INITIAL_QUALITY);

    if (blob && blob.size > MAX_OUTPUT_SIZE) {
      blob = await canvasToBlob(canvas, 'image/webp', FALLBACK_QUALITY);
    }

    if (!blob || blob.type !== 'image/webp') {
      // Fallback para navegadores sem suporte a WebP.
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, width, height);
      context.drawImage(bitmap, 0, 0, width, height);
      blob = await canvasToBlob(canvas, 'image/jpeg', INITIAL_QUALITY);
    }

    // Com forceWebp o WebP é aceito mesmo que fique maior que o original,
    // para garantir o formato único esperado pelo fluxo de perfil.
    if (!blob || (blob.size >= file.size && options.forceWebp !== true)) {
      return { file, compressed: false };
    }

    const baseName = file.name.replace(/\.[^.]+$/, '') || 'capa';
    const extension = blob.type === 'image/webp' ? 'webp' : 'jpg';
    const compressedFile = new File([blob], `${baseName}.${extension}`, {
      type: blob.type,
      lastModified: Date.now(),
    });

    return { file: compressedFile, compressed: true };
  } catch {
    return { file, compressed: false };
  } finally {
    bitmap.close();
  }
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: string,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), type, quality);
  });
}
