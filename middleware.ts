import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    if (request.nextUrl.pathname.startsWith('/login')) return response;
    const target = request.nextUrl.clone();
    target.pathname = '/login';
    target.searchParams.set('setup', 'supabase');
    return NextResponse.redirect(target);
  }

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  const { data: { user } } = await supabase.auth.getUser();
  if (user && request.nextUrl.pathname !== '/access-denied') {
    const { data: profile } = await supabase.from('admin_profiles').select('is_active').eq('id', user.id).maybeSingle();
    if (!profile?.is_active) {
      const target = request.nextUrl.clone();
      target.pathname = '/access-denied';
      target.search = '';
      return NextResponse.redirect(target);
    }
  }
  const isLogin = request.nextUrl.pathname.startsWith('/login');
  if (!user && !isLogin) {
    const target = request.nextUrl.clone();
    target.pathname = '/login';
    return NextResponse.redirect(target);
  }
  if (user && isLogin) {
    const target = request.nextUrl.clone();
    target.pathname = '/';
    target.search = '';
    return NextResponse.redirect(target);
  }
  return response;
}

export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'] };

