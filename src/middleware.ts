import { defineMiddleware } from 'astro:middleware';
import type { APIContext } from 'astro';
import { jwtVerify } from 'jose';
import { connectDB } from './lib/mongodb';
import { Listener } from './lib/models/Listener';

const secret = new TextEncoder().encode(import.meta.env.JWT_SECRET);

const VISITOR_COOKIE = 'visitor-id';
const LEGACY_VISITOR_COOKIE = 'listener-id';
const VISITOR_PAGES = new Set(['/', '/music']);

const isVisitorPage = (pathname: string) =>
  VISITOR_PAGES.has(pathname.replace(/\/+$/, '') || '/');

const isPrefetchRequest = (request: Request) => {
  const purpose =
    request.headers.get('sec-purpose') ?? request.headers.get('purpose') ?? '';

  return purpose.toLowerCase().includes('prefetch');
};

const trackVisitor = async (context: APIContext) => {
  const { cookies } = context;

  let visitorId =
    cookies.get(VISITOR_COOKIE)?.value ??
    cookies.get(LEGACY_VISITOR_COOKIE)?.value;

  if (!visitorId) {
    visitorId = crypto.randomUUID();
  }

  cookies.set(VISITOR_COOKIE, visitorId, {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: import.meta.env.PROD,
    maxAge: 60 * 60 * 24 * 365,
  });

  if (cookies.get(LEGACY_VISITOR_COOKIE)?.value) {
    cookies.delete(LEGACY_VISITOR_COOKIE, { path: '/' });
  }

  try {
    await connectDB();

    const now = new Date();

    await Listener.updateOne(
      { visitorId },
      {
        $setOnInsert: { visitorId, firstSeenAt: now },
        $set: { lastSeenAt: now },
        $inc: { visits: 1 },
      },
      { upsert: true },
    );
  } catch (error) {
    console.error('Não foi possível registrar o visitante:', error);
  }
};

export const onRequest = defineMiddleware(async (context, next) => {
  const { url, cookies, redirect, request } = context;

  const token = cookies.get('admin-session')?.value;

  let user = null;

  if (token) {
    try {
      const { payload } = await jwtVerify(token, secret);
      user = payload;
    } catch {
      cookies.delete('admin-session', { path: '/' });
    }
  }

  // Disponibiliza globalmente
  context.locals.user = user as unknown as JWTPayload;

  const isLogged = !!user;

  // Registra visitantes únicos nas páginas públicas.
  if (
    !isLogged &&
    request.method === 'GET' &&
    isVisitorPage(url.pathname) &&
    !isPrefetchRequest(request)
  ) {
    await trackVisitor(context);
  }

  const isPrivateRoute =
    url.pathname.startsWith('/admin') || url.pathname.startsWith('/api/admin');

  const isAuthPage = url.pathname === '/login' || url.pathname === '/register';

  // Se já está logado e tenta acessar login/register → redireciona
  if (isAuthPage && isLogged) {
    return redirect('/admin');
  }

  // Proteção de rotas privadas
  if (isPrivateRoute && !isLogged) {
    return url.pathname.startsWith('/api/')
      ? new Response(JSON.stringify({ message: 'Acesso negado' }), {
          status: 401,
        })
      : redirect('/login');
  }

  // Segue normalmente
  return next();
});
