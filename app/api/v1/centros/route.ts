// app/api/v1/centros/route.ts
// GET /api/v1/centros — lista completa de centros (activos e inactivos), solo
// lectura, para el backend de un cliente. Documentación: docs/api-centros.md.
//
// Autenticación: Authorization: Bearer <CENTERS_API_KEY>. Falla cerrado: sin clave
// configurada (o con menos de 32 caracteres) responde 503. La clave nunca se acepta
// por query string ni por otra cabecera, y nunca se registra.
//
// /api queda fuera del matcher del middleware: sin prefijo de idioma ni cookies.
import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { rateLimit } from '@/lib/rate-limit';
import { getClientIp, hashIp } from '@/lib/http/request';
import { safeEqual } from '@/lib/http/secure-compare';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MIN_KEY_LENGTH = 32;
const OK_LIMIT = 30; // por minuto, compartido por la clave
const OK_WINDOW_MS = 60_000;
const FAIL_LIMIT = 10; // intentos fallidos por IP cada 10 minutos
const FAIL_WINDOW_MS = 10 * 60_000;

// Lista explícita: nada de select('*'). Sin image_url a propósito.
const COLUMNS = [
  'id', 'name', 'slug', 'address', 'city', 'state', 'postal_code', 'country',
  'lat', 'lng', 'phone', 'whatsapp', 'whatsapp_same_as_phone', 'instagram',
  'email', 'website', 'facebook', 'active', 'featured', 'schedule',
  'description', 'created_at', 'updated_at',
].join(', ');

/** Fila tal como viene de la tabla centers (no se usa types/center.ts: no refleja la tabla real). */
type ApiCenter = {
  id: string;
  name: string;
  slug: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  postal_code: string | null;
  country: string | null;
  lat: number | null;
  lng: number | null;
  phone: string | null;
  whatsapp: string | null;
  whatsapp_same_as_phone: boolean | null;
  instagram: string | null;
  email: string | null;
  website: string | null;
  facebook: string | null;
  active: boolean | null;
  featured: boolean | null;
  schedule: unknown;
  description: string | null;
  created_at: string | null;
  updated_at: string | null;
};

const BASE_HEADERS = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex' };

function json(body: unknown, status: number, extra?: Record<string, string>) {
  return NextResponse.json(body, { status, headers: { ...BASE_HEADERS, ...extra } });
}

function log(result: 'ok' | 'unauthenticated' | 'rate_limited' | 'not_configured' | 'error', ipHash: string | null, count?: number) {
  const entry = { result, ip_hash: ipHash, ...(count !== undefined ? { count } : {}) };
  if (result === 'ok') console.info('[api/v1/centros]', entry);
  else console.warn('[api/v1/centros]', entry);
}

/** Token del esquema Bearer (sin distinguir mayúsculas en el esquema), o null. */
function bearerToken(req: Request): string | null {
  const header = req.headers.get('authorization');
  if (!header) return null;
  const match = /^bearer\s+(\S+)\s*$/i.exec(header);
  return match ? match[1] : null;
}

export async function GET(req: Request) {
  const ipHash = hashIp(getClientIp(req));

  const expected = process.env.CENTERS_API_KEY;
  if (!expected || expected.length < MIN_KEY_LENGTH) {
    console.error('[api/v1/centros] CENTERS_API_KEY no está definida o tiene menos de 32 caracteres');
    log('not_configured', ipHash);
    return json({ error: 'not_configured' }, 503);
  }

  const token = bearerToken(req);
  if (!token || !safeEqual(token, expected)) {
    // Solo los intentos fallidos cuentan para este límite (por hash de IP).
    const rl = rateLimit(`centers-api:fail:${ipHash}`, FAIL_LIMIT, FAIL_WINDOW_MS);
    if (!rl.allowed) {
      log('rate_limited', ipHash);
      return json({ error: 'rate_limited' }, 429, { 'Retry-After': String(rl.retryAfterSec) });
    }
    log('unauthenticated', ipHash);
    return json({ error: 'unauthenticated' }, 401, { 'WWW-Authenticate': 'Bearer' });
  }

  const rl = rateLimit('centers-api:key', OK_LIMIT, OK_WINDOW_MS);
  if (!rl.allowed) {
    log('rate_limited', ipHash);
    return json({ error: 'rate_limited' }, 429, { 'Retry-After': String(rl.retryAfterSec) });
  }

  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from('centers')
      .select(COLUMNS)
      .order('name', { ascending: true })
      .returns<ApiCenter[]>();

    if (error) {
      console.error('[api/v1/centros] error de consulta:', error.message);
      log('error', ipHash);
      return json({ error: 'server' }, 500);
    }

    const centers = data ?? [];
    log('ok', ipHash, centers.length);
    return json({ count: centers.length, generated_at: new Date().toISOString(), centers }, 200);
  } catch (err) {
    console.error('[api/v1/centros] error:', err instanceof Error ? err.message : 'desconocido');
    log('error', ipHash);
    return json({ error: 'server' }, 500);
  }
}
