import type { APIRoute } from 'astro';
import { PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { r2, getPublicFileUrl } from '@/lib/r2';
import { getFileExtension, sanitizeFileName } from '@/lib/archive';

const COVER_CONTENT_TYPES: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

const MAX_COVER_SIZE = 15 * 1024 * 1024;

export const POST: APIRoute = async ({ request, locals }) => {
  if (!locals.user) {
    return new Response(JSON.stringify({ message: 'Não autorizado' }), {
      status: 401,
    });
  }

  let body: Record<string, unknown>;

  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ message: 'Corpo inválido' }), {
      status: 400,
    });
  }

  const fileName =
    typeof body.fileName === 'string' ? body.fileName.trim() : '';
  const fileType = typeof body.fileType === 'string' ? body.fileType : '';
  const fileSize = Number(body.fileSize) || 0;

  if (!fileName) {
    return new Response(
      JSON.stringify({ message: 'O nome da imagem é obrigatório' }),
      { status: 400 },
    );
  }

  const extension = getFileExtension(fileName);
  const contentType = COVER_CONTENT_TYPES[extension];

  if (!contentType) {
    return new Response(
      JSON.stringify({
        message: 'Formato de capa não suportado. Envie JPG, PNG ou WebP.',
      }),
      { status: 400 },
    );
  }

  if (fileSize > MAX_COVER_SIZE) {
    return new Response(
      JSON.stringify({ message: 'A capa deve ter no máximo 15 MB.' }),
      { status: 413 },
    );
  }

  // Prefixo separado no bucket para manter faixas, EPs e capas organizados.
  const key = `covers/${crypto.randomUUID()}/${sanitizeFileName(fileName)}`;
  const resolvedType =
    fileType.startsWith('image/') && fileType !== 'image/svg+xml'
      ? fileType
      : contentType;

  const command = new PutObjectCommand({
    Bucket: import.meta.env.R2_BUCKET_NAME,
    Key: key,
    ContentType: resolvedType,
    ...(fileSize > 0 ? { ContentLength: fileSize } : {}),
  });

  try {
    const signedUrl = await getSignedUrl(r2, command, { expiresIn: 60 * 5 });

    return new Response(
      JSON.stringify({
        signedUrl,
        key,
        contentType: resolvedType,
        publicUrl: getPublicFileUrl(key),
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  } catch (error) {
    console.error('Erro ao gerar URL de upload da capa:', error);

    return new Response(
      JSON.stringify({ message: 'Erro ao preparar o upload da capa' }),
      { status: 500 },
    );
  }
};
