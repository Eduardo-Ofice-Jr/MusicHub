import type { APIRoute } from 'astro';
import { Song } from '@/lib/models/Song';
import { connectDB } from '@/lib/mongodb';

export const POST: APIRoute = async ({ request, locals }) => {
  if (!locals.user) {
    return new Response(JSON.stringify({ message: 'Não autorizado' }), {
      status: 401,
    });
  }

  try {
    await connectDB();

    const data = await request.json();
    const { id } = data;

    if (!id) {
      return new Response(JSON.stringify({ message: 'ID é obrigatório' }), {
        status: 400,
      });
    }

    const update: Record<string, unknown> = {};

    if (typeof data.title === 'string') {
      const title = data.title.trim();

      if (!title) {
        return new Response(
          JSON.stringify({ message: 'O título não pode ficar vazio' }),
          { status: 400 },
        );
      }

      update.title = title;
    }

    if (data.releasedAt) {
      const releasedAt = new Date(data.releasedAt);

      if (Number.isNaN(releasedAt.getTime())) {
        return new Response(
          JSON.stringify({ message: 'Data de lançamento inválida' }),
          { status: 400 },
        );
      }

      update.releasedAt = releasedAt;
    }

    if (typeof data.coverUrl === 'string') {
      const coverUrl = data.coverUrl.trim();
      const publicBase = String(
        import.meta.env.BUCKET_PUBLIC_URL || '',
      ).replace(/\/+$/, '');

      if (
        coverUrl &&
        (!publicBase || !coverUrl.startsWith(`${publicBase}/covers/`))
      ) {
        return new Response(
          JSON.stringify({ message: 'URL de capa inválida' }),
          { status: 400 },
        );
      }

      update.coverUrl = coverUrl;
    }

    const updatedSong = await Song.findByIdAndUpdate(id, update, {
      new: true,
    });

    if (!updatedSong) {
      return new Response(
        JSON.stringify({ message: 'Música não encontrada' }),
        { status: 404 },
      );
    }

    return new Response(JSON.stringify({ success: true, song: updatedSong }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error: any) {
    console.error('Erro ao editar música:', error);
    return new Response(
      JSON.stringify({
        message: 'Erro interno no servidor',
        error: error.message,
      }),
      { status: 500 },
    );
  }
};
