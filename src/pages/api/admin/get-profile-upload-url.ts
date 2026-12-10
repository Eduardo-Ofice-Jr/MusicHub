import type { APIRoute } from 'astro';
import { PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { r2, getPublicFileUrl } from '@/lib/r2';
import { getFileExtension } from '@/lib/archive';

const PROFILE_CONTENT_TYPES: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

/** Extensão canônica de cada Content-Type de imagem aceito. */
const PROFILE_EXTENSIONS_BY_TYPE: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const MAX_PROFILE_SIZE = 5 * 1024 * 1024;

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
  const contentType = PROFILE_CONTENT_TYPES[extension];

  if (!contentType) {
    return new Response(
      JSON.stringify({
        message: 'Formato de imagem não suportado. Envie JPG, PNG ou WebP.',
      }),
      { status: 400 },
    );
  }

  if (fileSize > MAX_PROFILE_SIZE) {
    return new Response(
      JSON.stringify({ message: 'A imagem deve ter no máximo 5 MB.' }),
      { status: 413 },
    );
  }

  // Existe uma única imagem de perfil, salva direto em profiles/ (sem
  // subpasta e sem UUID). O formato real do arquivo define a extensão e o
  // Content-Type, garantindo coerência entre os dois (ex.: profile.webp +
  // image/webp quando a compressão converte para WebP).
  const resolvedType = PROFILE_EXTENSIONS_BY_TYPE[fileType]
    ? fileType
    : contentType;
  const resolvedExtension =
    PROFILE_EXTENSIONS_BY_TYPE[resolvedType] ?? extension;
  const key = `profiles/profile.${resolvedExtension}`;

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
    console.error('Erro ao gerar URL de upload do perfil:', error);

    return new Response(
      JSON.stringify({
        message: 'Erro ao preparar o upload da imagem de perfil',
      }),
      { status: 500 },
    );
  }
};
