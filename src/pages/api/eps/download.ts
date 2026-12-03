import type { APIRoute } from 'astro';
import { GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { connectDB } from '@/lib/mongodb';
import { Ep } from '@/lib/models/Ep';
import { r2 } from '@/lib/r2';

/** Registra um download de EP e devolve o total atualizado. */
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

    const ep: any = await Ep.findByIdAndUpdate(
      id,
      { $inc: { downloads: 1 } },
      { new: true },
    ).select('downloads');

    if (!ep) {
      return new Response(JSON.stringify({ message: 'EP não encontrado' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ downloads: ep.downloads ?? 0 }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Erro ao registrar download do EP:', error);

    return new Response(
      JSON.stringify({ message: 'Erro ao registrar o download' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } },
    );
  }
};

/**
 * Conta o download e redireciona para uma URL assinada que força o
 * download do arquivo, mesmo sendo hospedado em outro domínio (R2).
 */
export const GET: APIRoute = async ({ url }) => {
  const id = url.searchParams.get('id');

  if (!id) {
    return new Response('ID é obrigatório', { status: 400 });
  }

  try {
    await connectDB();

    const ep: any = await Ep.findOneAndUpdate(
      { _id: id },
      { $inc: { downloads: 1 } },
      { new: true },
    );

    if (!ep) {
      return new Response('EP não encontrado', { status: 404 });
    }

    const fileName = ep.originalFileName || 'ep.zip';
    const command = new GetObjectCommand({
      Bucket: import.meta.env.R2_BUCKET_NAME,
      Key: ep.fileKey,
      ResponseContentDisposition: `attachment; filename="${fileName.replace(/["\\]/g, '_')}"; filename*=UTF-8''${encodeURIComponent(fileName)}`,
    });

    const signedUrl = await getSignedUrl(r2, command, { expiresIn: 60 * 5 });

    return Response.redirect(signedUrl, 302);
  } catch (error) {
    console.error('Erro ao baixar EP:', error);

    return new Response('Erro ao preparar o download', { status: 500 });
  }
};
