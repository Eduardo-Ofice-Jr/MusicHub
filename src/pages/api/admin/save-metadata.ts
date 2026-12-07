import type { APIRoute } from 'astro';
import { connectDB } from '@/lib/mongodb';
import { Song } from '@/lib/models/Song';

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
    const fileKey =
      typeof data.musicKey === 'string' ? data.musicKey.trim() : '';
    const originalFileName =
      typeof data.originalFileName === 'string'
        ? data.originalFileName.trim().slice(0, 255)
        : '';

    if (!title || !fileKey) {
      return new Response(
        JSON.stringify({
          message: 'Título e arquivo de áudio são obrigatórios',
        }),
        { status: 400 },
      );
    }

    if (!fileKey.startsWith('songs/')) {
      return new Response(
        JSON.stringify({ message: 'Chave de arquivo inválida' }),
        { status: 400 },
      );
    }

    const publicBase = String(import.meta.env.BUCKET_PUBLIC_URL || '').replace(
      /\/+$/,
      '',
    );
    const coverUrl =
      typeof data.coverUrl === 'string' ? data.coverUrl.trim() : '';

    if (coverUrl) {
      if (!publicBase || !coverUrl.startsWith(`${publicBase}/covers/`)) {
        return new Response(
          JSON.stringify({ message: 'URL de capa inválida' }),
          { status: 400 },
        );
      }
    }

    const releasedAt = data.releasedAt ? new Date(data.releasedAt) : new Date();

    const newSong = await Song.create({
      title,
      fileKey,
      originalFileName,
      coverUrl,
      releasedAt: Number.isNaN(releasedAt.getTime()) ? new Date() : releasedAt,
    });

    return new Response(JSON.stringify(newSong), {
      status: 201,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Erro ao salvar faixa:', error);

    return new Response(JSON.stringify({ error: 'Erro ao salvar' }), {
      status: 500,
    });
  }
};
