import type { APIRoute } from 'astro';
import { DeleteObjectCommand } from '@aws-sdk/client-s3';
import { connectDB } from '@/lib/mongodb';
import { Ep } from '@/lib/models/Ep';
import { r2 } from '@/lib/r2';

export const POST: APIRoute = async ({ request, locals }) => {
  if (!locals.user) {
    return new Response(JSON.stringify({ message: 'Não autorizado' }), {
      status: 401,
    });
  }

  try {
    await connectDB();

    const { id, fileKey } = await request.json();

    if (!id || !fileKey) {
      return new Response(
        JSON.stringify({ message: 'ID e arquivo são obrigatórios' }),
        { status: 400 },
      );
    }

    await r2.send(
      new DeleteObjectCommand({
        Bucket: import.meta.env.R2_BUCKET_NAME,
        Key: fileKey,
      }),
    );

    await Ep.findByIdAndDelete(id);

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Erro ao excluir EP:', error);

    return new Response(JSON.stringify({ message: 'Erro ao excluir EP' }), {
      status: 500,
    });
  }
};
