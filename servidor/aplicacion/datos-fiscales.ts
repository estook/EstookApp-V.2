import {
  comoEsElNif,
  laCalleYElNumero,
  laCuotaLlevaIva,
  laParadaAlPagar,
  provinciaDelCodigoPostal,
  type CodigoDePlan,
} from '@estook/dominio';
import { apuntarUnFallo } from '../infraestructura/fallos.ts';
import type { DatosDeLaFactura } from '../infraestructura/stripe.ts';
import { FalloDeAplicacion, type Contexto } from './contrato.ts';
import { enNombreDelSistema, laSuscripcionDe } from './pago.ts';

/**
 * **La ficha de la empresa** (0281): el NIF, el nombre fiscal y el domicilio, que se escriben una vez. Los
 * escribe quien paga o quien hace la facturación, y los cogen la factura de Estook, los tickets, el cobro con
 * tarjeta y la tienda online. Una por cuenta.
 *
 * Con ella se sabe también si la cuota lleva IVA y si allí se pueden hacer tickets.
 */
export interface DatosFiscales {
  readonly nif: string;
  readonly nombre: string;
  readonly calle: string;
  readonly numero: string;
  readonly codigoPostal: string;
  readonly municipio: string;
  readonly provincia: string;
}

/** La ficha de una cuenta. Nula si no está puesta, o si la base todavía no la tiene (lección 225). */
export async function losDatosFiscales(
  contexto: Contexto,
  organizacionId: string,
): Promise<DatosFiscales | null> {
  const [base] = await contexto.sql<{ hay: boolean }[]>`
    select to_regclass('estook.datos_fiscales') is not null as hay
  `;
  if (base?.hay !== true) return null;
  const [f] = await contexto.sql<
    (Omit<DatosFiscales, 'codigoPostal'> & { codigo_postal: string })[]
  >`
    select nif, nombre, calle, numero, codigo_postal, municipio, provincia
      from estook.datos_fiscales where organizacion_id = ${organizacionId}::uuid
  `;
  if (f === undefined) return null;
  const { codigo_postal: codigoPostal, ...resto } = f;
  return { ...resto, codigoPostal };
}

/** Los guarda, comprobados. Sin la tabla no hace nada: se quedan solo en Stripe, como antes. */
export async function guardarLosDatosFiscales(
  contexto: Contexto,
  organizacionId: string,
  datos: Omit<DatosFiscales, 'provincia'>,
): Promise<void> {
  const [base] = await contexto.sql<{ hay: boolean }[]>`
    select to_regclass('estook.datos_fiscales') is not null as hay
  `;
  if (base?.hay !== true) return;
  await contexto.sql`
    insert into estook.datos_fiscales (
      organizacion_id, nif, nombre, calle, numero, codigo_postal, municipio, provincia, cambiados_por
    ) values (
      ${organizacionId}::uuid, ${datos.nif}, ${datos.nombre}, ${datos.calle}, ${datos.numero},
      ${datos.codigoPostal}, ${datos.municipio}, ${laProvincia(datos.codigoPostal)},
      ${contexto.personaId}::uuid
    )
    on conflict (organizacion_id) do update
       set nif = excluded.nif, nombre = excluded.nombre, calle = excluded.calle,
           numero = excluded.numero, codigo_postal = excluded.codigo_postal,
           municipio = excluded.municipio, provincia = excluded.provincia, cambiados_en = now(),
           cambiados_por = excluded.cambiados_por
  `;
}

function laProvincia(codigoPostal: string): string {
  const provincia = provinciaDelCodigoPostal(codigoPostal);
  if (provincia === null) {
    throw new FalloDeAplicacion('faltan_datos', {
      campos: ['codigo_postal'],
      porque: 'Ese código postal no es de España. El domicilio fiscal tiene que estar aquí.',
    });
  }
  return provincia;
}

/** Como los lleva la factura de Stripe. */
export function paraLaFactura(d: Omit<DatosFiscales, 'provincia'>): DatosDeLaFactura {
  return {
    nif: d.nif,
    nombre: d.nombre,
    linea: `${d.calle} ${d.numero}`.trim(),
    codigoPostal: d.codigoPostal,
    municipio: d.municipio,
    provincia: laProvincia(d.codigoPostal),
  };
}

/**
 * Lo que dice Stripe, en la ficha: se ha cambiado en «Tarjeta y facturas», o se ha escrito en su página al pagar.
 * Nulo si le falta algo o no vale: entonces la ficha se queda como estaba.
 */
export function deLaFacturaDeStripe(
  factura: DatosDeLaFactura,
  hay: DatosFiscales | null,
): Omit<DatosFiscales, 'provincia'> | null {
  const nif = comoEsElNif(factura.nif);
  const codigoPostal = factura.codigoPostal?.trim() ?? '';
  const municipio = factura.municipio?.trim() ?? '';
  const nombre = factura.nombre.trim();
  if (!nif.valido || nombre === '' || municipio === '') return null;
  if (provinciaDelCodigoPostal(codigoPostal) === null) return null;
  // La misma línea que se le mandó se queda con las casillas como se escribieron.
  const { calle, numero } =
    hay !== null && paraLaFactura(hay).linea === factura.linea
      ? hay
      : laCalleYElNumero(factura.linea);
  if (calle === '') return null;
  return {
    nif: nif.nif,
    nombre: nombre.slice(0, 120),
    calle: calle.slice(0, 120),
    numero: numero.slice(0, 20),
    codigoPostal,
    municipio: municipio.slice(0, 80),
  };
}

export const sonLosMismos = (a: Omit<DatosFiscales, 'provincia'>, b: DatosFiscales | null) =>
  b !== null &&
  (['nif', 'nombre', 'calle', 'numero', 'codigoPostal', 'municipio'] as const).every(
    (campo) => a[campo] === b[campo],
  );

/** Los códigos postales de sus locales abiertos, los que se sepan (los trae Google). */
export async function losCodigosDeSusLocales(
  contexto: Contexto,
  organizacionId: string,
): Promise<readonly string[]> {
  const filas = await contexto.sql<{ codigo_postal: string }[]>`
    select btrim(codigo_postal) as codigo_postal from estook.local
     where organizacion_id = ${organizacionId}::uuid and activo
       and btrim(coalesce(codigo_postal, '')) ~ '^[0-9]{5}$'
  `;
  return filas.map((f) => f.codigo_postal);
}

/**
 * **Si su cuota lleva IVA** (0281). Sin la ficha, sí: no hay con qué saber que es una empresa de Canarias, de Ceuta
 * o de Melilla. `codigoPostal` es el que se está escribiendo, para decir lo que se cobrará antes de guardarlo.
 */
export async function suCuotaLlevaIva(
  contexto: Contexto,
  organizacionId: string,
  codigoPostal?: string,
): Promise<boolean> {
  const suyo = codigoPostal ?? (await losDatosFiscales(contexto, organizacionId))?.codigoPostal;
  if (suyo === undefined || laCuotaLlevaIva(suyo)) return true;
  return laCuotaLlevaIva(suyo, await losCodigosDeSusLocales(contexto, organizacionId));
}

/** Los planes con Estook TPV, que es quien hace los tickets. */
const conEstookTpv = (plan: CodigoDePlan) => plan === 'pro' || plan === 'pay';

/**
 * **No se cobra un plan con Estook TPV a quien es seguro que no podrá hacer tickets** (0281): con el domicilio fiscal
 * en el País Vasco, o con todos sus locales en Ceuta o en Melilla. Si no es seguro, la pantalla avisa y se puede pagar.
 */
export async function queAlliHayaTickets(
  contexto: Contexto,
  organizacionId: string,
  plan: CodigoDePlan,
  codigoPostal?: string,
): Promise<void> {
  if (!conEstookTpv(plan)) return;
  const suyo = codigoPostal ?? (await losDatosFiscales(contexto, organizacionId))?.codigoPostal;
  if (suyo === undefined) return;
  const no = laParadaAlPagar(suyo, await losCodigosDeSusLocales(contexto, organizacionId));
  if (no?.seguro === true) throw new FalloDeAplicacion('sin_tickets_ahi');
}

/**
 * La empresa de la facturación ha cambiado la ficha: se le dice a Stripe, para la próxima factura de Estook. Si no
 * contesta, lo guardado vale igual y queda apuntado: lo que se ha venido a hacer es la facturación.
 */
export async function decirseloAStripe(
  contexto: Contexto,
  organizacionId: string,
  antes: DatosFiscales | null,
): Promise<void> {
  const { pagos } = contexto;
  if (pagos === null) return;
  await enNombreDelSistema(contexto, async () => {
    const ahora = await losDatosFiscales(contexto, organizacionId);
    if (ahora === null || sonLosMismos(ahora, antes)) return;
    const fila = await laSuscripcionDe(contexto, organizacionId);
    if (fila === null || fila.stripeCliente === null || fila.stripeModo !== pagos.modo) return;
    try {
      await pagos.ponerLaFactura(fila.stripeCliente, paraLaFactura(ahora));
    } catch (fallo) {
      await apuntarUnFallo(fallo, {
        mensaje: 'los datos de la empresa han cambiado y Stripe no los tiene',
        correlacionId: contexto.correlacionId,
        extra: { organizacion: organizacionId },
      });
    }
  });
}
