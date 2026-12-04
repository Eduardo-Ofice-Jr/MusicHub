import type { APIRoute } from 'astro';
import { connectDB } from '@/lib/mongodb';
import { Song } from '@/lib/models/Song';

/** Registra uma reprodução da faixa e devolve o total atualizado. */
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
      { $inc: { plays: 1 } },
      { new: true },
    ).select('plays');

    if (!song) {
      return new Response(
        JSON.stringify({ message: 'Música não encontrada' }),
        {
          status: 404,
          headers: { 'Content-Type': 'application/json' },
        },
      );
    }

    return new Response(JSON.stringify({ plays: song.plays ?? 0 }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Erro ao registrar reprodução da música:', error);

    return new Response(
      JSON.stringify({ message: 'Erro ao registrar a reprodução' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } },
    );
  }
};
