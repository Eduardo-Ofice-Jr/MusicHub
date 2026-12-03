import type { APIRoute } from 'astro';
import { connectDB } from '@/lib/mongodb';
import { Ep } from '@/lib/models/Ep';
import { MAX_ARCHIVE_SIZE } from '@/lib/archive';

export const POST: APIRoute = async ({ request, locals }) => {
  if (!locals.user) {
    return new Response(JSON.stringify({ message: 'Não autorizado' }), {
      status: 401,
    });
  }

  try {
    await connectDB();
    const data = await request.json();

    const title = typeof data.title === 'string' ? data.title.trim() : '';
    const fileKey = typeof data.fileKey === 'string' ? data.fileKey.trim() : '';
    const originalFileName =
      typeof data.originalFileName === 'string'
        ? data.originalFileName.trim()
        : '';

    if (!title || !fileKey || !originalFileName) {
      return new Response(
        JSON.stringify({
          message: 'Título e arquivo compactado são obrigatórios',
        }),
        { status: 400 },
      );
    }

    if (!fileKey.startsWith('eps/')) {
      return new Response(
        JSON.stringify({ message: 'Chave de arquivo inválida' }),
        { status: 400 },
      );
    }

    const fileSize = Math.min(
      Math.max(Number(data.fileSize) || 0, 0),
      MAX_ARCHIVE_SIZE,
    );
    const trackCount = Math.max(Math.trunc(Number(data.trackCount) || 0), 0);
    const releasedAt = data.releasedAt ? new Date(data.releasedAt) : new Date();

    const publicBase = String(import.meta.env.BUCKET_PUBLIC_URL || '').replace(
      /\/+$/,
      '',
    );
    const coverUrl =
      typeof data.coverUrl === 'string' ? data.coverUrl.trim() : '';

    if (
      coverUrl &&
      (!publicBase || !coverUrl.startsWith(`${publicBase}/covers/`))
    ) {
      return new Response(JSON.stringify({ message: 'URL de capa inválida' }), {
        status: 400,
      });
    }

    const newEp = await Ep.create({
      title,
      description:
        typeof data.description === 'string' ? data.description.trim() : '',
      fileKey,
      originalFileName,
      fileSize,
      fileType:
        typeof data.fileType === 'string' && data.fileType
          ? data.fileType
          : 'application/octet-stream',
      trackCount,
      coverUrl,
      releasedAt: Number.isNaN(releasedAt.getTime()) ? new Date() : releasedAt,
    });

    return new Response(JSON.stringify(newEp), {
      status: 201,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Erro ao salvar EP:', error);

    return new Response(JSON.stringify({ error: 'Erro ao salvar EP' }), {
      status: 500,
    });
  }
};
