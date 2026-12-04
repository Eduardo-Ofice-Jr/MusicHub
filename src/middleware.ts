import { defineMiddleware } from 'astro:middleware';
import type { APIContext } from 'astro';
import { jwtVerify } from 'jose';
import { connectDB } from './lib/mongodb';
import { Listener } from './lib/models/Listener';

const secret = new TextEncoder().encode(import.meta.env.JWT_SECRET);

const LISTENER_COOKIE = 'listener-id';
const LISTENER_PAGES = new Set(['/', '/music']);

const isListenerPage = (pathname: string) =>
  LISTENER_PAGES.has(pathname.replace(/\/+$/, '') || '/');

const isPrefetchRequest = (request: Request) => {
  const purpose =
    request.headers.get('sec-purpose') ?? request.headers.get('purpose') ?? '';

  return purpose.toLowerCase().includes('prefetch');
};

const trackListener = async (context: APIContext) => {
  const { cookies } = context;
  let visitorId = cookies.get(LISTENER_COOKIE)?.value;

  if (!visitorId) {
    visitorId = crypto.randomUUID();

    cookies.set(LISTENER_COOKIE, visitorId, {
      path: '/',
      httpOnly: true,
      sameSite: 'lax',
      secure: import.meta.env.PROD,
      maxAge: 60 * 60 * 24 * 365,
    });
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
    console.error('Não foi possível registrar o ouvinte:', error);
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

  // 2. Disponibiliza globalmente
  context.locals.user = user as unknown as JWTPayload;

  const isLogged = !!user;

  // 3. Registra ouvintes únicos (visitantes sem sessão de admin)
  if (
    !isLogged &&
    request.method === 'GET' &&
    isListenerPage(url.pathname) &&
    !isPrefetchRequest(request)
  ) {
    await trackListener(context);
  }

  const isPrivateRoute =
    url.pathname.startsWith('/admin') || url.pathname.startsWith('/api/admin');

  const isAuthPage = url.pathname === '/login' || url.pathname === '/register';

  // 4. Se já está logado e tenta acessar login/register → redireciona
  if (isAuthPage && isLogged) {
    return redirect('/admin');
  }

  // 5. Proteção de rotas privadas
  if (isPrivateRoute && !isLogged) {
    return url.pathname.startsWith('/api/')
      ? new Response(JSON.stringify({ message: 'Acesso negado' }), {
          status: 401,
        })
      : redirect('/login');
  }

  // 6. Segue normalmente
  return next();
});
