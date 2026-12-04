import type { APIRoute } from 'astro';
import { connectDB } from '@/lib/mongodb';
import { Song } from '@/lib/models/Song';

/** Registra um download de faixa e devolve o total atualizado. */
export const POST: APIRoute = async ({ request }) => {
  try {
    const { id } = await request.json();

    if (!id || typeof id !== 'string') {
      return new Response(JSON.stringify({ message: 'ID é obrigatório' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    await connectDB();

    const song: any = await Song.findByIdAndUpdate(
      id,
      { $inc: { downloads: 1 } },
      { new: true },
    ).select('downloads');

    if (!song) {
      return new Response(
        JSON.stringify({ message: 'Música não encontrada' }),
        {
          status: 404,
          headers: { 'Content-Type': 'application/json' },
        },
      );
    }

    return new Response(JSON.stringify({ downloads: song.downloads ?? 0 }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Erro ao registrar download da música:', error);

    return new Response(
      JSON.stringify({ message: 'Erro ao registrar o download' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } },
    );
  }
};
