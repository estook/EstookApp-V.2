import { FalloDeAplicacion, type Contexto } from './contrato.ts';
import { enNombreDelSistema } from './pago.ts';

/**
 * Los intentos, **de uno en uno** (0208).
 *
 * Quien comprueba un secreto lee cuántos fallos van, compara y apunta. El candado se coge **antes de
 * leer** y se suelta al acabar la petición: así cada intento ve lo que apuntó el anterior. Es por
 * persona, por correo o por aparato, así que nadie espera a otro que no sea él mismo.
 */
type LoQueSeCuenta =
  | 'contrasena'
  | 'segundo-factor'
  | 'registro'
  | 'pin'
  | 'aparato'
  | 'vincular'
  | 'centro'
  | 'buzon'
  | 'reservas-del-local'
  | 'pedidos-del-local'
  | 'suscripcion';

export async function deUnoEnUno(
  contexto: Pick<Contexto, 'sql'>,
  que: LoQueSeCuenta,
  deQuien: string,
): Promise<void> {
  const nombre = `intentos:${que}:${deQuien.trim().toLowerCase()}`;
  await contexto.sql`select pg_advisory_xact_lock(hashtextextended(${nombre}, 0))`;
}

/**
 * El aparato en el que se teclea un PIN: de uno en uno, y **si está parado, parado para todos los
 * PIN**, también el de quien aprueba o cobra con alguien ya dentro.
 */
export async function queElAparatoNoEsteParado(
  contexto: Contexto,
  terminalId: string,
): Promise<void> {
  await deUnoEnUno(contexto, 'aparato', terminalId);
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ parado_hasta: Date | null }[]>`
      select parado_hasta from estook.terminal where id = ${terminalId}::uuid
    `,
  );
  const hasta = filas[0]?.parado_hasta ?? null;
  if (hasta !== null && new Date(hasta) > contexto.ahora) {
    throw new FalloDeAplicacion('aparato_parado');
  }
}
