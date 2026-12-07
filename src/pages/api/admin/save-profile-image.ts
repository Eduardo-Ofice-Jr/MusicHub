import type { APIRoute } from 'astro';
import { connectDB } from '@/lib/mongodb';
import { User } from '@/lib/models/User';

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

  const publicUrl =
	typeof body.publicUrl === 'string' ? body.publicUrl.trim() : '';

  if (!publicUrl) {
	return new Response(
	  JSON.stringify({ message: 'URL da imagem é obrigatória' }),
	  { status: 400 },
	);
  }

  try {
	await connectDB();

	await User.updateOne(
	  { role: 'admin' },
	  { $set: { imageUrl: publicUrl, imageUpdatedAt: new Date() } },
	);

	return new Response(
	  JSON.stringify({ message: 'Imagem de perfil atualizada', imageUrl: publicUrl }),
	  { status: 200, headers: { 'Content-Type': 'application/json' } },
	);
  } catch (error) {
	console.error('Erro ao salvar imagem de perfil:', error);

	return new Response(
	  JSON.stringify({ message: 'Erro ao salvar a imagem de perfil' }),
	  { status: 500 },
	);
  }
};
