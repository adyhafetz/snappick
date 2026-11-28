import { NextResponse, type NextRequest } from 'next/server';
import { isLang, LANG_COOKIE } from '@/i18n/core';

/** `?lang=ms` (used by links from the app) becomes the saved language, for this request and the next ones. */
export function middleware(request: NextRequest) {
  const lang = request.nextUrl.searchParams.get('lang');
  if (!isLang(lang)) return NextResponse.next();
  request.cookies.set(LANG_COOKIE, lang);
  const response = NextResponse.next({ request });
  response.cookies.set(LANG_COOKIE, lang, { path: '/', maxAge: 31536000, sameSite: 'lax' });
  return response;
}

export const config = { matcher: ['/((?!api|_next|film|og|brand|screens|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|webp|mp4)$).*)'] };
