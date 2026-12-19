import type { Context } from 'hono';
import { getCookie, setCookie } from 'hono/cookie';
import type { CookieOptions } from 'hono/utils/cookie';

/** Nome base do cookie de sessão (D8). Na Vercel ganha o prefixo `__Host-`. */
export const SESSION_COOKIE = 'glam_sessao';
/** 7 dias, em segundos. */
export const SESSION_COOKIE_MAX_AGE = 7 * 24 * 60 * 60;

function cookieOptions(vercel: boolean, maxAge: number): CookieOptions {
  const base: CookieOptions = { httpOnly: true, sameSite: 'Strict', path: '/', maxAge };
  // `prefix: 'host'` grava __Host-glam_sessao com Secure, Path=/ e sem Domain.
  return vercel ? { ...base, secure: true, prefix: 'host' } : base;
}

/** Token do cookie de sessão, como veio (o formato é conferido por quem usa). */
export function readSessionCookie(c: Context, vercel: boolean): string | undefined {
  return getCookie(c, SESSION_COOKIE, vercel ? 'host' : undefined);
}

export function writeSessionCookie(c: Context, token: string, vercel: boolean): void {
  setCookie(c, SESSION_COOKIE, token, cookieOptions(vercel, SESSION_COOKIE_MAX_AGE));
}

/** Apaga o cookie: mesmo nome e atributos, com Max-Age=0. */
export function clearSessionCookie(c: Context, vercel: boolean): void {
  setCookie(c, SESSION_COOKIE, '', cookieOptions(vercel, 0));
}
