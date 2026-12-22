// lib/http/secure-compare.ts
// Comparación de secretos en tiempo constante. Se comparan los SHA-256 de ambos
// strings (siempre 32 bytes), así timingSafeEqual no lanza por largos distintos y
// el tiempo no depende del largo ni del contenido de la clave esperada.
import 'server-only';
import { createHash, timingSafeEqual } from 'crypto';

function digest(value: string): Buffer {
  return createHash('sha256').update(value, 'utf8').digest();
}

export function safeEqual(a: string, b: string): boolean {
  return timingSafeEqual(digest(a), digest(b));
}
