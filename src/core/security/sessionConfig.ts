const SECRETO_DEV_INSEGURO = 'sahad_default_secret_dev';
const LONGITUD_MINIMA_PRODUCCION = 32;

/**
 * Obtiene y valida el secreto de firma de sesiones HTTP (OWASP A02 / A05).
 * En producción exige un `SESSION_SECRET` explícito y robusto (>= 32 caracteres).
 */
export function obtenerSecretoSesion(env: NodeJS.ProcessEnv = process.env): string {
  const secreto = (env.SESSION_SECRET || '').trim();
  const esProduccion = env.NODE_ENV === 'production';

  if (esProduccion) {
    if (!secreto || secreto === SECRETO_DEV_INSEGURO || secreto.length < LONGITUD_MINIMA_PRODUCCION) {
      throw new Error(
        `[SAHAD-UBV] SESSION_SECRET inválido para producción. Defina un secreto único de al menos ${LONGITUD_MINIMA_PRODUCCION} caracteres.`
      );
    }
    return secreto;
  }

  return secreto || SECRETO_DEV_INSEGURO;
}
