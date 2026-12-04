import type { APIRoute } from 'astro';
import { connectDB } from '@/lib/mongodb';
import { Ep } from '@/lib/models/Ep';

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

    if (typeof data.description === 'string') {
      update.description = data.description.trim();
    }

    if (data.trackCount !== undefined) {
      update.trackCount = Math.max(Math.trunc(Number(data.trackCount) || 0), 0);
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

    const updatedEp: any = await Ep.findByIdAndUpdate(id, update, {
      new: true,
    });

    if (!updatedEp) {
      return new Response(JSON.stringify({ message: 'EP não encontrado' }), {
        status: 404,
      });
    }

    return new Response(JSON.stringify({ success: true, ep: updatedEp }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Erro ao editar EP:', error);

    return new Response(
      JSON.stringify({ message: 'Erro interno ao editar EP' }),
      { status: 500 },
    );
  }
};
