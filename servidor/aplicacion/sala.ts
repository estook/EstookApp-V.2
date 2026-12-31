import {
  elPaseHaSalido,
  elTituloDeLaRapida,
  enSuOrden,
  esUnSuplementoDelPedido,
  horaDeCorte,
  jornadaDe,
  loQueQuedaPorServir,
  type LoQueQuedaPorServir,
  type LaMesaEnCocina,
  type PaseDeLaMesa,
  type PlatoDeLaMesa,
} from '@estook/dominio';
import { laOrganizacionDeLaSesion } from './alta.ts';
import { FalloDeAplicacion, type Contexto } from './contrato.ts';
import { comoLista } from './listas.ts';

/**
 * Lo común a la sala y a la cocina (M20A · 1, decisión 0106): leer una cuenta con sus
 * platos y sus pases, pasarla al dominio y apuntar lo que pasa.
 *
 * La cuenta es del local de la sesión: con un id de otro local no se encuentra (lo
 * vuelve a mirar la seguridad por filas de la 0081).
 */

export function elLocalDelServicio(contexto: Contexto): string {
  const localId = contexto.sesion?.localId ?? null;
  if (localId === null) {
    throw new FalloDeAplicacion('faltan_datos', {
      porque: 'Las mesas son de un local: elige uno primero.',
    });
  }
  return localId;
}

export interface FilaDeCuenta {
  readonly id: string;
  readonly tipo: string;
  readonly mesa_id: string | null;
  readonly mesa: string | null;
  readonly nombre: string | null;
  readonly personas: number | null;
  readonly camarero_id: string | null;
  readonly camarero: string | null;
  readonly por_pases: boolean;
  readonly nota_para_cocina: string | null;
  readonly abierta_en: string;
  readonly liberada_en: string | null;
  readonly anulada_en: string | null;
  readonly motivo_de_anular: string | null;
  /** «Tienen prisa» (0116): la sala lo marca, y la tarjeta sube en cocina. */
  readonly con_prisa: boolean;
  /** «La cocina te llama» (0116), hasta que el camarero dice «Ya voy». */
  readonly cocina_llama_en: string | null;
  /** La alergia de la mesa (0117), en el orden del reglamento. */
  readonly alergias: readonly string[];
  /** Lo de llevar programado (0121): para cuándo lo quiere el cliente. */
  readonly para_las: string | null;
  /** El número del día de un pedido para llevar (0253). Nulo en lo demás, y con la base de antes. */
  readonly numero_de_llevar?: number | null;
  /** Si salió de la venta rápida (0253). Nulo: de antes de la 0211. */
  readonly de_la_rapida?: boolean | null;
  /** El nombre del cliente de su reserva (5 · 3), si se sentó con una: para «Guardar en su ficha». */
  readonly cliente: string | null;
  /**
   * **La cocina la deja** (0170): se liberó la mesa con algo por servir y se eligió «Que la cocina lo
   * anule». Su tarjeta pasa a «Acabados» como una mesa anulada, pero la cuenta no se anula: está
   * cobrada. Nula con la base de antes de la 0156.
   */
  readonly cocina_la_deja_en: string | null;
  /** Lo que cambió con algo por salir (0218): se lee con `losCambiosDe`. Nulo con la base de antes. */
  readonly cambios?: unknown;
}

export interface FilaDeLinea {
  readonly id: string;
  readonly cuenta_id: string;
  readonly plato_id: string | null;
  readonly menu_id: string | null;
  readonly parte_de: string | null;
  readonly nombre: string;
  readonly cantidad: number;
  readonly precio_centimos: number;
  readonly destino: 'cocina' | 'barra' | 'ninguno';
  readonly pase: number | null;
  readonly nota: string | null;
  readonly nota_cambiada_en: string | null;
  readonly pedida_en: string;
  readonly mandada_en: string | null;
  readonly salio_en: string | null;
  readonly quitada_en: string | null;
  readonly motivo_de_quitar: string | null;
  readonly vuelve_en: string | null;
  readonly motivo_de_vuelve: string | null;
  /** Lo elegido, congelado al pedir (T3 · 2): solo hace falta su nombre para enseñarlo. */
  readonly opciones: readonly { readonly nombre: string }[];
  readonly peso_gramos: number | null;
  /** Lo que lleva, congelado al pedir (0117). Vacío en lo pedido antes de la 0092. */
  readonly alergenos: readonly string[];
  /** Quién lo tachó (la cocina o, con «Servido», la sala) y quién lo quitó. */
  readonly salio_por: string | null;
  readonly quitada_por: string | null;
  /** Lo marcó servido la sala (0132), no la cocina. */
  readonly servida_en_sala: boolean;
  /** En el plato nuevo de un cambio: lo que había antes, «1 Croquetas» (0132). */
  readonly cambio_de: string | null;
  /** En el plato cambiado: el que lo sustituye. */
  readonly cambiada_por: string | null;
  /** En el plato cambiado ya mandado: si estaba hecho (y se fue a merma). */
  readonly estaba_hecho: boolean | null;
  /** Cuántas unidades estaban hechas (0199, 27). Nulo: no se preguntó, o la base aún no lo guarda. */
  readonly hechas: number | null;
  /** Lo que cambió ya mandado y por salir (0218): se lee con `losCambiosDe`. */
  readonly cambios?: unknown;
}

export interface FilaDePase {
  readonly cuenta_id: string;
  readonly numero: number;
  readonly marchado_en: string | null;
  readonly fuera_en: string | null;
}

/** Las cuentas pedidas, de este local, con su mesa, su camarero y su alergia. */
export async function lasCuentas(
  contexto: Contexto,
  localId: string,
  ids: readonly string[],
): Promise<FilaDeCuenta[]> {
  if (ids.length === 0) return [];
  const filas = await contexto.sql<FilaDeCuenta[]>`
    select c.id::text as id, c.tipo, c.mesa_id::text as mesa_id, m.nombre as mesa, c.nombre,
           c.personas, c.camarero_id::text as camarero_id, p.nombre as camarero, c.por_pases,
           c.nota_para_cocina,
           to_char(c.abierta_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as abierta_en,
           to_char(c.liberada_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as liberada_en,
           to_char(c.anulada_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as anulada_en,
           c.motivo_de_anular, c.con_prisa,
           to_char(c.cocina_llama_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as cocina_llama_en,
           coalesce((select array_agg(a.alergeno) from estook.alergeno_de_la_cuenta a
                      where a.cuenta_id = c.id), '{}') as alergias,
           to_char(c.para_las at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as para_las,
           (select cl.nombre from estook.reserva r
              join estook.cliente_del_local cl on cl.id = r.cliente_id
             where r.id = c.reserva_id) as cliente,
           -- De la fila entera: con la API desplegada antes de migrar, nula (lección 225).
           to_char((to_jsonb(c) ->> 'cocina_la_deja_en')::timestamptz at time zone 'UTC',
                   'YYYY-MM-DD"T"HH24:MI:SS"Z"') as cocina_la_deja_en,
           to_jsonb(c) -> 'cambios' as cambios,
           (to_jsonb(c) ->> 'numero_de_llevar')::integer as numero_de_llevar,
           (to_jsonb(c) ->> 'de_la_rapida')::boolean as de_la_rapida
      from estook.cuenta c
      left join estook.mesa m on m.id = c.mesa_id
      left join estook.persona p on p.id = c.camarero_id
     where c.local_id = ${localId}::uuid and c.id = any (${comoLista(ids)}::text::uuid[])
  `;
  return filas.map((f) => ({ ...f, alergias: enSuOrden(f.alergias) }));
}

/** La cuenta abierta de este local, o el fallo que lo explica. */
export async function laCuentaAbierta(
  contexto: Contexto,
  localId: string,
  cuentaId: string,
): Promise<FilaDeCuenta> {
  // Antes de mirarla: lo que otro esté haciendo en ella entra primero (0215, 0216).
  await bloquearLasCuentas(contexto, localId, [cuentaId]);
  const [cuenta] = await lasCuentas(contexto, localId, [cuentaId]);
  if (cuenta === undefined) {
    throw new FalloDeAplicacion('no_existe', { porque: 'Esa mesa no está abierta en este local.' });
  }
  if (cuenta.liberada_en !== null || cuenta.anulada_en !== null) {
    throw new FalloDeAplicacion('ya_hecho', {
      porque: 'Esa mesa ya está cerrada: ábrela otra vez para seguir.',
    });
  }
  return cuenta;
}

/**
 * **La cuenta, para uno solo a la vez** (0215, 0216): dos camareros que mandan la misma mesa en el mismo
 * instante, dos cocineros que tachan los dos últimos platos, o quien quita un plato mientras la caja lo
 * cobra, pasan de uno en uno. Sin esto, cada uno decidía con lo que había antes del otro.
 *
 * La toma quien toma nota y quien cocina, también la pantalla de cocina con su llave. Siempre por su id,
 * para que dos que cogen dos mesas no se esperen el uno al otro.
 */
export async function bloquearLasCuentas(
  contexto: Contexto,
  localId: string,
  cuentaIds: readonly string[],
): Promise<void> {
  const ids = [...new Set(cuentaIds.map((c) => c.toLowerCase()))].sort();
  await contexto.sql`
    select id from estook.cuenta
     where local_id = ${localId}::uuid and id = any (${comoLista(ids)}::text::uuid[])
     order by id
     for update
  `;
}

/** **La mesa del plano, para uno solo a la vez** (0216): dos que la abren, o que se cambian a ella. */
export async function bloquearLaMesaDelPlano(contexto: Contexto, mesaId: string): Promise<void> {
  await contexto.sql`
    select pg_advisory_xact_lock(hashtextextended(${`mesa:${mesaId.toLowerCase()}`}, 0))
  `;
}

export async function losPlatos(
  contexto: Contexto,
  cuentaIds: readonly string[],
): Promise<FilaDeLinea[]> {
  if (cuentaIds.length === 0) return [];
  return contexto.sql<FilaDeLinea[]>`
    select l.id::text as id, l.cuenta_id::text as cuenta_id, l.plato_id::text as plato_id,
           l.menu_id::text as menu_id, l.parte_de::text as parte_de, l.nombre, l.cantidad,
           l.precio_centimos, l.destino, l.pase, l.nota,
           to_char(l.nota_cambiada_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as nota_cambiada_en,
           to_char(l.pedida_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as pedida_en,
           to_char(l.mandada_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as mandada_en,
           to_char(l.salio_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as salio_en,
           to_char(l.quitada_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as quitada_en,
           l.motivo_de_quitar,
           to_char(l.vuelve_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as vuelve_en,
           l.motivo_de_vuelve, l.opciones, l.peso_gramos, l.alergenos,
           l.salio_por::text as salio_por, l.quitada_por::text as quitada_por, l.servida_en_sala,
           l.cambio_de, l.cambiada_por::text as cambiada_por, l.estaba_hecho,
           -- De la fila entera: con la API antes que la 0178 no hay columna (lección 225).
           (to_jsonb(l) ->> 'hechas')::integer as hechas,
           to_jsonb(l) -> 'cambios' as cambios
      from estook.linea_de_cuenta l
     where l.cuenta_id = any (${comoLista(cuentaIds)}::text::uuid[])
     order by l.pedida_en, l.id
  `;
}

export async function losPases(
  contexto: Contexto,
  cuentaIds: readonly string[],
): Promise<FilaDePase[]> {
  if (cuentaIds.length === 0) return [];
  return contexto.sql<FilaDePase[]>`
    select cuenta_id::text as cuenta_id, numero,
           to_char(marchado_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as marchado_en,
           to_char(fuera_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as fuera_en
      from estook.pase
     where cuenta_id = any (${comoLista(cuentaIds)}::text::uuid[])
     order by numero
  `;
}

/** La jornada de hoy del local: el día del menú que se sirve ahora (M16a). */
export async function laJornadaDeHoy(contexto: Contexto, localId: string): Promise<string> {
  return (await elCalendarioDelLocal(contexto, localId))(contexto.ahora);
}

/** De qué jornada del restaurante es cada hora: con su zona horaria y su hora de corte. */
export async function elCalendarioDelLocal(
  contexto: Contexto,
  localId: string,
): Promise<(cuando: Date) => string> {
  const filas = await contexto.sql<{ zona_horaria: string; hora_de_corte: string }[]>`
    select zona_horaria, to_char(hora_de_corte, 'HH24:MI') as hora_de_corte
      from estook.local where id = ${localId}::uuid
  `;
  const local = filas[0];
  if (local === undefined) throw new FalloDeAplicacion('local_ajeno');
  const corte = horaDeCorte(local.hora_de_corte);
  return (cuando) => jornadaDe(cuando, local.zona_horaria, corte);
}

/**
 * Un plato de la base, como lo entiende el dominio. **El envío y el envase no esperan a nadie** (0257, 0265): no se
 * mandan ni salen de ningún sitio, así que nunca quedan «por mandar» ni «por servir».
 */
export function comoPlatoDeLaMesa(linea: FilaDeLinea): PlatoDeLaMesa {
  const suplemento = esUnSuplementoDelPedido({
    platoId: linea.plato_id,
    menuId: linea.menu_id,
    nombre: linea.nombre,
  });
  return {
    destino: linea.destino,
    pase: linea.pase,
    mandado: suplemento || linea.mandada_en !== null,
    salio: suplemento || linea.salio_en !== null,
    quitado: linea.quitada_en !== null,
    cantidad: linea.cantidad,
  };
}

export function comoPaseDeLaMesa(pase: FilaDePase): PaseDeLaMesa {
  return {
    numero: pase.numero,
    marchado: pase.marchado_en !== null,
    fuera: pase.fuera_en !== null,
  };
}

/**
 * **Lo que queda por servir en una cuenta** (0170): con la regla del dominio, la misma que enseña el
 * aviso de «Liberar» en el TPV. Lo de la barra cuenta como servido cuando la sala lo marcó.
 */
export function loQueQuedaPorServirEn(
  lineas: readonly FilaDeLinea[],
  pases: readonly FilaDePase[],
): LoQueQuedaPorServir {
  return loQueQuedaPorServir(
    lineas.map((l) => ({ ...comoPlatoDeLaMesa(l), servidoEnSala: l.servida_en_sala })),
    pases.map(comoPaseDeLaMesa),
  );
}

/**
 * El motivo de la venta rápida que se deshizo antes de cobrarla (0187): nunca fue a la cocina ni se
 * cobró, así que Ventas no la cuenta entre las mesas anuladas.
 */
export const MOTIVO_DE_VOLVER_SIN_COBRAR = 'Venta rápida sin cobrar: volvió al ticket';

/**
 * El título de la cuenta: «Mesa 6», «Rápida 23 · Laura», «Para llevar · Laura». **La venta rápida se llama
 * como su sitio en el TPV y con su número del día** (0260; Richi, 30-dic: «confunde porque lo llamas
 * barra»); una de antes, sin número, «Rápida».
 */
export function elTituloDeLaCuenta(
  cuenta: Pick<FilaDeCuenta, 'tipo' | 'mesa' | 'nombre' | 'numero_de_llevar'>,
): string {
  if (cuenta.tipo === 'mesa') return `Mesa ${cuenta.mesa ?? ''}`.trim();
  if (cuenta.tipo === 'barra') {
    return elTituloDeLaRapida(cuenta.numero_de_llevar ?? null, cuenta.nombre);
  }
  const tipo = cuenta.tipo === 'reparto' ? 'Reparto' : 'Para llevar';
  return cuenta.nombre === null ? tipo : `${tipo} · ${cuenta.nombre}`;
}

/**
 * **El título para quien lo prepara**, en la pantalla y en el papel: con el número del día, «Para llevar 14
 * · Laura», para que la comanda y la bolsa no se confundan (0253).
 */
export function elTituloEnLaCocina(
  cuenta: Pick<FilaDeCuenta, 'tipo' | 'mesa' | 'nombre' | 'numero_de_llevar'>,
): string {
  const titulo = elTituloDeLaCuenta(cuenta);
  const numero = cuenta.numero_de_llevar ?? null;
  if (cuenta.tipo !== 'para_llevar' || numero === null) return titulo;
  return titulo.replace('Para llevar', `Para llevar ${String(numero)}`);
}

/**
 * Si el pase de este plato ha salido entero, lo marca fuera; si no, lo deja abierto.
 *
 * **Lo que ha salido se marchó** (0223): al pasar un plato ya servido a un pase que nadie había marchado,
 * o al quitar lo único que esperaba en él, el pase queda como marchado y salido a la vez. La base no
 * admite lo uno sin lo otro, y la sala leía «ha fallado algo nuestro».
 */
export async function rehacerElFueraDelPase(
  contexto: Contexto,
  cuentaId: string,
  pase: number,
): Promise<void> {
  const platos = (await losPlatos(contexto, [cuentaId])).map(comoPlatoDeLaMesa);
  const salio = elPaseHaSalido(platos, pase);
  await contexto.sql`
    update estook.pase
       set fuera_en = ${salio ? contexto.ahora.toISOString() : null}::timestamptz,
           marchado_en = case when ${salio} then coalesce(marchado_en, ${contexto.ahora.toISOString()}::timestamptz)
                              else marchado_en end
     where cuenta_id = ${cuentaId}::uuid and numero = ${pase}
       and (fuera_en is null) = ${salio}
  `;
}

/** Lo que pasa en una mesa, en la auditoría de siempre: quién, cuándo y qué. */
export async function apuntarEnLaMesa(
  contexto: Contexto,
  accion: string,
  cuentaId: string,
  localId: string,
  despues: unknown,
  // La pantalla de cocina no tiene sesión (0116): dice ella de qué organización es.
  organizacionId: string = laOrganizacionDeLaSesion(contexto),
): Promise<void> {
  await contexto.sql`
    select estook.anotar(
      ${organizacionId}::uuid, ${accion}, 'cuenta', ${cuentaId},
      ${localId}::uuid, null, ${JSON.stringify(despues)}::text::jsonb, null
    )
  `;
}

export type { LaMesaEnCocina };
