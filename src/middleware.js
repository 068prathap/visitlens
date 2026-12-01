import { NextResponse } from 'next/server';
import { COOKIE } from './lib/cookie';

export function middleware(req) {
  if (req.cookies.get(COOKIE)?.value) return NextResponse.next();
  const back = req.nextUrl.pathname + req.nextUrl.search;
  const url = req.nextUrl.clone();
  url.pathname = '/login';
  url.search = back === '/' ? '' : `?next=${encodeURIComponent(back)}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ['/((?!_next/|t\\.js$|api/collect$|login$|signup$|forgot-password$|reset-password$|favicon\\.ico$|icon\\.svg$|robots\\.txt$).*)'],
};
