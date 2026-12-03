import type { APIRoute } from 'astro';
import { PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { r2 } from '@/lib/r2';
import { getFileExtension, sanitizeFileName } from '@/lib/archive';
import {
  AUDIO_EXTENSIONS,
  MAX_AUDIO_SIZE,
  getAudioContentType,
  isAudioExtension,
} from '@/lib/audio';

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
      JSON.stringify({ message: 'O nome do arquivo é obrigatório' }),
      { status: 400 },
    );
  }

  const extension = getFileExtension(fileName);

  if (!isAudioExtension(extension)) {
    return new Response(
      JSON.stringify({
        message: `Formato não suportado. Envie um arquivo ${AUDIO_EXTENSIONS.map((ext) => `.${ext}`).join(', ')}.`,
      }),
      { status: 400 },
    );
  }

  if (fileSize > MAX_AUDIO_SIZE) {
    return new Response(
      JSON.stringify({ message: 'O áudio deve ter no máximo 1 GB.' }),
      { status: 413 },
    );
  }

  // Pasta única por faixa para evitar colisões de nomes no bucket.
  const key = `songs/${crypto.randomUUID()}/${sanitizeFileName(fileName)}`;
  const contentType = getAudioContentType(fileName, fileType);

  const command = new PutObjectCommand({
    Bucket: import.meta.env.R2_BUCKET_NAME,
    Key: key,
    ContentType: contentType,
    ...(fileSize > 0 ? { ContentLength: fileSize } : {}),
  });

  try {
    const signedUrl = await getSignedUrl(r2, command, { expiresIn: 60 * 15 });

    return new Response(JSON.stringify({ signedUrl, key, contentType }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Erro ao gerar URL de upload da faixa:', error);

    return new Response(
      JSON.stringify({ message: 'Erro ao preparar o upload da faixa' }),
      { status: 500 },
    );
  }
};
