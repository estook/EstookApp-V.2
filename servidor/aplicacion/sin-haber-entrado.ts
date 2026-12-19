import { huellaDeToken } from '../dominio/secretos.ts';
import { CorreoNoSale, type CorreoParaMandar } from '../infraestructura/correo.ts';
import { apuntarUnFallo } from '../infraestructura/fallos.ts';
import { FalloDeAplicacion, falloQueSeGuarda, type Contexto } from './contrato.ts';
import { apuntarQueElCorreoNoSale } from './correo-que-no-sale.ts';

/**
 * Lo que comparten las puertas a las que se llama **sin haber entrado**: recuperar el acceso
 * (0109) y entrar con el PIN (0200). Contar por dirección, mandar el correo y ponerse la
 * identidad de quien se acaba de reconocer.
 */

/** La dirección de quien pide, en huella: para contar, no para saber quién era. */
export async function laDireccion(contexto: Contexto): Promise<string> {
  return huellaDeToken(contexto.desde ?? 'sin-direccion');
}

/**
 * Manda el correo, y si no sale lo dice como lo dice crear cuenta: lo que es de
 * configuración no se arregla reintentando; lo demás, sí.
 */
export async function mandar(
  contexto: Contexto,
  correo: CorreoParaMandar,
  que: string,
): Promise<void> {
  const saliente = contexto.correo;
  if (saliente === null) throw new FalloDeAplicacion('correo_no_sale');
  try {
    await saliente.mandar(correo);
  } catch (fallo) {
    const esDeConfiguracion = fallo instanceof CorreoNoSale && fallo.esDeConfiguracion;
    await apuntarUnFallo(fallo, {
      mensaje: `el correo ${que} no ha salido`,
      correlacionId: contexto.correlacionId,
      extra: { de_configuracion: esDeConfiguracion },
    });
    if (!esDeConfiguracion) throw new FalloDeAplicacion('fallo_nuestro');
    // Guardándolo: es lo que hace que se avise a quien administra Estook (0200).
    await apuntarQueElCorreoNoSale(contexto, fallo);
    throw falloQueSeGuarda('correo_no_sale');
  }
}

/** Con la identidad de esa persona, como al entrar: estas operaciones corren sin sesión. */
export async function comoEsaPersona(contexto: Contexto, personaId: string | null): Promise<void> {
  await contexto.sql`select set_config('estook.persona_id', ${personaId ?? ''}, true)`;
}

export async function suNombre(contexto: Contexto, personaId: string): Promise<string> {
  const filas = await contexto.sql<{ nombre: string }[]>`
    select nombre from estook.persona where id = ${personaId}::uuid
  `;
  return filas[0]?.nombre ?? '';
}
