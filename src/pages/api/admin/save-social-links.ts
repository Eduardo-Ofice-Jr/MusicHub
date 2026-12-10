import type { APIRoute } from 'astro';
import { connectDB } from '@/lib/mongodb';
import { User } from '@/lib/models/User';
import {
  SOCIAL_LINKS,
  type SocialLinkKey,
  type SocialLinks,
} from '@/lib/social-links';

const MAX_URL_LENGTH = 500;

const ALLOWED_KEYS = new Set<string>(SOCIAL_LINKS.map((link) => link.key));

function isValidHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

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

  const rawLinks = body.links;

  if (!rawLinks || typeof rawLinks !== 'object' || Array.isArray(rawLinks)) {
    return new Response(JSON.stringify({ message: 'Links inválidos' }), {
      status: 400,
    });
  }

  const entries = Object.entries(rawLinks as Record<string, unknown>);

  for (const [key, value] of entries) {
    if (!ALLOWED_KEYS.has(key)) {
      return new Response(
        JSON.stringify({ message: `Link desconhecido: ${key}` }),
        { status: 400 },
      );
    }

    if (typeof value !== 'string') {
      return new Response(
        JSON.stringify({ message: `Valor inválido para ${key}` }),
        { status: 400 },
      );
    }

    const trimmed = value.trim();

    if (trimmed.length > MAX_URL_LENGTH) {
      return new Response(
        JSON.stringify({ message: `URL muito longa em ${key}` }),
        { status: 400 },
      );
    }

    if (trimmed && !isValidHttpUrl(trimmed)) {
      return new Response(
        JSON.stringify({
          message: `URL inválida em ${key}. Use um endereço começando com http:// ou https://`,
        }),
        { status: 400 },
      );
    }
  }

  const socialLinks: SocialLinks = {};

  for (const { key } of SOCIAL_LINKS) {
    const value = entries.find(([entryKey]) => entryKey === key)?.[1];

    socialLinks[key as SocialLinkKey] =
      typeof value === 'string' ? value.trim() : '';
  }

  try {
    await connectDB();

    await User.updateOne({ role: 'admin' }, { $set: { socialLinks } });

    return new Response(
      JSON.stringify({ message: 'Links atualizados', socialLinks }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  } catch (error) {
    console.error('Erro ao salvar links sociais:', error);

    return new Response(
      JSON.stringify({ message: 'Erro ao salvar os links' }),
      { status: 500 },
    );
  }
};
