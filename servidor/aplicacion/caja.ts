import {
  esUnMovimientoDelReparto,
  AVISAR_DESDE_DE_FABRICA,
  RETIRAR_DESDE_DE_FABRICA,
  abrirElCajonEnPapel,
  laCajaEnPapel,
  laDiferenciaEnTexto,
  lasFormasEncendidas,
  loQueDeberiaHaber,
  type FormaDePago,
  type LosDescuentosDeLaCaja,
  type PapelCompuesto,
} from '@estook/dominio';
import { apuntarUnFallo } from '../infraestructura/fallos.ts';
import { avisar, losQueLoQuieren, quienesPuedenRecibir } from './avisos.ts';
import { FalloDeAplicacion, type Contexto } from './contrato.ts';
import { losDocumentosDeLaVenta } from './de-que-ticket-es.ts';
import { losQueNoCuentanEnLaCaja } from './lo-anulado.ts';
import { loCobradoEnLaWeb } from './hay-pago-online.ts';
import { loDevueltoConTarjetaEnLaCaja } from './lo-devuelto-con-tarjeta.ts';
import { enNombreDelSistema } from './pago.ts';
import {
  comoVaLaRonda,
  loCobradoDeUna,
  loCobradoEnLaRonda,
  type ComoVaLaRonda,
  type LineaQueSeCobra,
} from './lo-cobrado.ts';
import {
  cuandoEnElLocal,
  dejarEnLaCola,
  laImpresoraDe,
  loDelLocalParaImprimir,
} from './impresion.ts';

/**
 * **La caja por dentro** (R3 · 1, decisión 0144; Anexo 5.5, 10.6 y 11.6): de qué cajón es cada aparato,
 * la caja abierta de un cajón, lo que lleva cobrado y movido, los ajustes y abrir el cajón. Lo usan los
 * comandos de la caja, el cobro y las consultas de Estook TPV y de Estook.
 */

// ── El cajón del aparato ───────────────────────────────────────────────────────────

export interface ElCajon {
  readonly id: string;
  readonly nombre: string;
}

/**
 * **El cajón de este aparato** (`terminal.cajon_id`), o nulo si no tiene (un comandero). Se lee como el
 * sistema: los cajones solo los ve quien da de alta aparatos, y quien cobra también tiene que saberlo.
 */
export async function elCajonDelAparato(contexto: Contexto): Promise<ElCajon | null> {
  const terminalId = contexto.sesion?.aparato?.terminalId ?? null;
  if (terminalId === null) return null;
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ id: string; nombre: string }[]>`
      select c.id::text as id, c.nombre
        from estook.terminal t join estook.cajon c on c.id = t.cajon_id
       where t.id = ${terminalId}::uuid and t.retirado_en is null and c.retirado_en is null
    `,
  );
  return filas[0] ?? null;
}

/** El cajón, o el fallo que lo explica: la caja se lleva en un aparato con cajón. */
export async function elCajonOFallo(contexto: Contexto): Promise<ElCajon> {
  const cajon = await elCajonDelAparato(contexto);
  if (cajon === null) {
    throw new FalloDeAplicacion('faltan_datos', {
      porque:
        'Este aparato no tiene cajón. La caja se lleva en la caja: se le pone su cajón en Ajustes del TPV › Aparatos.',
    });
  }
  return cajon;
}

// ── La caja abierta ────────────────────────────────────────────────────────────────

export interface LaCajaAbierta {
  readonly id: string;
  readonly cajonId: string;
  readonly fecha: string;
  readonly abiertaEn: string;
  readonly abiertaPor: string;
  readonly abiertaPorNombre: string;
  readonly fondo: number;
}

interface FilaDeLaCajaAbierta {
  readonly id: string;
  readonly cajon_id: string;
  readonly fecha: string;
  readonly abierta_en: string;
  readonly abierta_por: string;
  readonly nombre: string;
  readonly fondo: number;
}

function comoCajaAbierta(f: FilaDeLaCajaAbierta): LaCajaAbierta {
  return {
    id: f.id,
    cajonId: f.cajon_id,
    fecha: f.fecha,
    abiertaEn: f.abierta_en,
    abiertaPor: f.abierta_por,
    abiertaPorNombre: f.nombre.trim().split(/\s+/)[0] ?? f.nombre,
    fondo: f.fondo,
  };
}

/** **La caja abierta de un cajón**, o nula. Una como mucho: lo guarda la base. */
export async function laCajaAbiertaDe(
  contexto: Contexto,
  cajonId: string,
): Promise<LaCajaAbierta | null> {
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<FilaDeLaCajaAbierta[]>`
      select t.id::text as id, t.cajon_id::text as cajon_id, t.fecha_operativa::text as fecha,
             to_char(t.abierta_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as abierta_en,
             t.abierta_por::text as abierta_por, p.nombre, t.fondo
        from estook.turno_de_caja t join estook.persona p on p.id = t.abierta_por
       where t.cajon_id = ${cajonId}::uuid and t.cerrada_en is null
    `,
  );
  const fila = filas[0];
  return fila === undefined ? null : comoCajaAbierta(fila);
}

/** Lo que se dejó en el cajón al cerrar la última vez; nulo si nunca se cerró. */
export async function loDeLaUltimaVez(contexto: Contexto, cajonId: string): Promise<number | null> {
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ para_manana: number }[]>`
      select para_manana from estook.turno_de_caja
       where cajon_id = ${cajonId}::uuid and cerrada_en is not null
       order by cerrada_en desc
       limit 1
    `,
  );
  return filas[0]?.para_manana ?? null;
}

// ── Lo que lleva una caja ──────────────────────────────────────────────────────────

export interface UnMovimientoDeLaCaja {
  readonly tipo: 'cambio' | 'sacar' | 'meter' | 'devolucion' | 'propina';
  readonly importe: number;
  /** Solo en las propinas (0140): fue al bote y no está en el cajón. */
  readonly alBote: boolean;
  readonly motivo: string | null;
  readonly nota: string | null;
  readonly quien: string;
  readonly aprobado: string | null;
  readonly en: string;
}

export interface LoQueLlevaLaCaja {
  readonly efectivo: number;
  readonly tarjeta: number;
  /** Lo devuelto con tarjeta (0226): el datáfono dice la tarjeta menos esto. */
  readonly tarjetaDevuelta: number;
  /** De la tarjeta, lo pagado en la tienda online sin lo devuelto por ahí (0267): no está en el datáfono. */
  readonly enLaWeb: number;
  readonly bizum: number;
  readonly cheque: number;
  readonly tickets: number;
  readonly metido: number;
  readonly sacado: number;
  readonly devuelto: number;
  /** Las propinas en efectivo que se han quedado en el cajón (E5, 0152): suman en lo que debería haber. */
  readonly propinas: number;
  /** Las que fueron al bote (0140): no están en el cajón y no suman; solo se enseñan. */
  readonly propinasAlBote: number;
  readonly cajonSinVenta: number;
  /** Lo que ha movido el cajón, **sin las propinas**: esas van en una línea, no una por cobro. */
  readonly movimientos: readonly UnMovimientoDeLaCaja[];
  /**
   * **Los descuentos** (0173): cuántos, cuánto y quién. El Z enseña lo que el dueño quiere vigilar
   * (Anexo). Lo cobrado ya va sin ellos: esto solo se enseña.
   */
  readonly descuentos?: LosDescuentosDeLaCaja;
}

/**
 * **Lo que lleva una caja**: lo cobrado por forma de pago (del cobro de cada ticket), los tickets, lo
 * que ha movido el cajón y las propinas. Es lo que dice el X, y lo que se congela en el Z al cerrarla.
 */
export async function loQueLlevaLaCaja(
  contexto: Contexto,
  turnoId: string,
  /** Hasta cuándo: al cerrarla sin internet, la hora en que se cerró. */
  hasta: Date = contexto.ahora,
): Promise<LoQueLlevaLaCaja> {
  // Lo anulado con la caja abierta no cuenta (0214).
  const fuera = await losQueNoCuentanEnLaCaja(contexto, turnoId);
  const devueltas = await loDevueltoConTarjetaEnLaCaja(contexto, turnoId, hasta);
  const enLaWeb = (await loCobradoEnLaWeb(contexto, turnoId, fuera)) - devueltas.enLaWeb;
  const [pagos, cobros, movimientos, descontado] = await enNombreDelSistema(contexto, () =>
    Promise.all([
      contexto.sql<{ forma: FormaDePago; importe: number }[]>`
        select p.forma, sum(p.importe)::integer as importe
          from estook.pago_vigente p join estook.cobro c on c.id = p.cobro_id
         where c.turno_id = ${turnoId}::uuid and c.id <> all(${fuera as string[]}::uuid[])
         group by p.forma
      `,
      contexto.sql<{ tickets: number }[]>`
        select count(*)::integer as tickets from estook.cobro
         where turno_id = ${turnoId}::uuid and id <> all(${fuera as string[]}::uuid[])
      `,
      contexto.sql<
        {
          tipo: UnMovimientoDeLaCaja['tipo'];
          importe: number;
          al_bote: boolean;
          motivo: string | null;
          nota: string | null;
          quien: string;
          aprobado: string | null;
          en: string;
        }[]
      >`
        select m.tipo, m.importe, m.al_bote, m.motivo, m.nota, p.nombre as quien, a.nombre as aprobado,
               to_char(m.en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as en
          from estook.movimiento_de_caja m
          join estook.persona p on p.id = m.hecho_por
          left join estook.persona a on a.id = m.aprobado_por
         where m.turno_id = ${turnoId}::uuid
         order by m.en
      `,
      contexto.sql<{ nombre: string; cuantos: number; centimos: number }[]>`
        select p.nombre, count(*)::integer as cuantos, sum(c.descuento)::integer as centimos
          from estook.cobro c join estook.persona p on p.id = c.cobrado_por
         where c.turno_id = ${turnoId}::uuid and c.descuento > 0
           and c.id <> all(${fuera as string[]}::uuid[])
         group by p.nombre
         order by sum(c.descuento) desc
      `,
    ]),
  );
  const deLaForma = (f: FormaDePago) => pagos.find((p) => p.forma === f)?.importe ?? 0;
  const deTipo = (t: UnMovimientoDeLaCaja['tipo']) =>
    movimientos.filter((m) => m.tipo === t && !m.al_bote).reduce((s, m) => s + m.importe, 0);
  const alBote = movimientos.filter((m) => m.al_bote).reduce((s, m) => s + m.importe, 0);
  return {
    efectivo: deLaForma('efectivo'),
    tarjeta: deLaForma('tarjeta'),
    tarjetaDevuelta: devueltas.tarjeta,
    enLaWeb,
    bizum: deLaForma('bizum'),
    cheque: deLaForma('cheque'),
    tickets: cobros[0]?.tickets ?? 0,
    metido: deTipo('meter'),
    sacado: deTipo('sacar'),
    devuelto: deTipo('devolucion'),
    propinas: deTipo('propina'),
    propinasAlBote: alBote,
    cajonSinVenta: movimientos.filter((m) => m.tipo === 'cambio').length,
    descuentos: {
      cuantos: descontado.reduce((s, d) => s + d.cuantos, 0),
      centimos: descontado.reduce((s, d) => s + d.centimos, 0),
      quien: descontado.map((d) => ({
        nombre: nombreCorto(d.nombre),
        cuantos: d.cuantos,
        centimos: d.centimos,
      })),
    },
    movimientos: movimientos
      .filter((m) => m.tipo !== 'propina')
      .map(({ al_bote, ...m }) => ({
        ...m,
        alBote: al_bote,
        quien: m.quien.trim().split(/\s+/)[0] ?? m.quien,
        aprobado: m.aprobado === null ? null : (m.aprobado.trim().split(/\s+/)[0] ?? m.aprobado),
      })),
  };
}

/** Lo que debería haber ahora en el cajón de una caja. */
export function loQueDeberiaHaberEn(fondo: number, lleva: LoQueLlevaLaCaja): number {
  return loQueDeberiaHaber({
    fondo,
    efectivo: lleva.efectivo,
    metido: lleva.metido,
    sacado: lleva.sacado,
    devuelto: lleva.devuelto,
    propinas: lleva.propinas,
  });
}

// ── Cada día de una caja (0170) ──────────────────────────────────────────────────────

/** **Lo cobrado por una caja un día del restaurante** (0170), con la hora de corte del local. */
export interface UnDiaDeLaCaja {
  readonly fecha: string;
  readonly efectivo: number;
  readonly tarjeta: number;
  readonly bizum: number;
  readonly cheque: number;
  readonly tickets: number;
  /** Lo que salió del cajón al devolver en efectivo ese día. */
  readonly devuelto: number;
}

/** Lo cobrado ese día, de todas las formas. */
export function loCobradoDelDia(dia: UnDiaDeLaCaja): number {
  return dia.efectivo + dia.tarjeta + dia.bizum + dia.cheque;
}

/**
 * **Lo que lleva una caja, día a día** (Richi, 7-dic: «que cuente cada día por separado… y que cuando
 * se cierra, aunque sean varios días sin cerrar, los separa en días»). Cada cobro va al día del
 * restaurante en que se cobró, con la hora de corte del local; lo devuelto del cajón, al día en que
 * salió. **Sumados, son lo que lleva la caja** (`loQueLlevaLaCaja`): las mismas filas, repartidas. El
 * día en que se abrió está siempre, aunque no se cobrara nada: es el de su cierre, como hasta hoy.
 */
export async function losDiasDeLaCaja(
  contexto: Contexto,
  localId: string,
  turnoId: string,
  abiertaEl: string,
): Promise<UnDiaDeLaCaja[]> {
  const fuera = await losQueNoCuentanEnLaCaja(contexto, turnoId);
  const [pagos, cobros, devoluciones] = await enNombreDelSistema(contexto, () =>
    Promise.all([
      contexto.sql<{ fecha: string; forma: FormaDePago; importe: number }[]>`
        select greatest(${abiertaEl}::date,
                        ((c.cobrado_en at time zone l.zona_horaria) - l.hora_de_corte::interval)::date
               )::text as fecha,
               p.forma, sum(p.importe)::integer as importe
          from estook.pago_vigente p
          join estook.cobro c on c.id = p.cobro_id
          join estook.local l on l.id = ${localId}::uuid
         where c.turno_id = ${turnoId}::uuid and c.id <> all(${fuera as string[]}::uuid[])
         group by 1, 2
      `,
      contexto.sql<{ fecha: string; tickets: number }[]>`
        select greatest(${abiertaEl}::date,
                        ((c.cobrado_en at time zone l.zona_horaria) - l.hora_de_corte::interval)::date
               )::text as fecha,
               count(*)::integer as tickets
          from estook.cobro c
          join estook.local l on l.id = ${localId}::uuid
         where c.turno_id = ${turnoId}::uuid and c.id <> all(${fuera as string[]}::uuid[])
         group by 1
      `,
      contexto.sql<{ fecha: string; devuelto: number }[]>`
        select greatest(${abiertaEl}::date,
                        ((m.en at time zone l.zona_horaria) - l.hora_de_corte::interval)::date
               )::text as fecha,
               sum(m.importe)::integer as devuelto
          from estook.movimiento_de_caja m
          join estook.local l on l.id = ${localId}::uuid
         where m.turno_id = ${turnoId}::uuid and m.tipo = 'devolucion' and not m.al_bote
         group by 1
      `,
    ]),
  );
  const fechas = [
    ...new Set([
      abiertaEl,
      ...pagos.map((p) => p.fecha),
      ...cobros.map((c) => c.fecha),
      ...devoluciones.map((d) => d.fecha),
    ]),
  ].sort();
  return fechas.map((fecha) => {
    const deLaForma = (f: FormaDePago) =>
      pagos.find((p) => p.fecha === fecha && p.forma === f)?.importe ?? 0;
    return {
      fecha,
      efectivo: deLaForma('efectivo'),
      tarjeta: deLaForma('tarjeta'),
      bizum: deLaForma('bizum'),
      cheque: deLaForma('cheque'),
      tickets: cobros.find((c) => c.fecha === fecha)?.tickets ?? 0,
      devuelto: devoluciones.find((d) => d.fecha === fecha)?.devuelto ?? 0,
    };
  });
}

/** Lo de cada día de una caja que se cierra o se entrega, apuntado: es parte de su Z y no cambia. */
export async function apuntarLosDiasDeLaCaja(
  contexto: Contexto,
  localId: string,
  turnoId: string,
  dias: readonly UnDiaDeLaCaja[],
): Promise<void> {
  await enNombreDelSistema(contexto, async () => {
    for (const d of dias) {
      await contexto.sql`
        insert into estook.dia_de_la_caja
          (turno_id, local_id, fecha, efectivo, tarjeta, bizum, cheque, tickets, devuelto)
        values (${turnoId}::uuid, ${localId}::uuid, ${d.fecha}::date, ${d.efectivo}, ${d.tarjeta},
                ${d.bizum}, ${d.cheque}, ${d.tickets}, ${d.devuelto})
        on conflict (turno_id, fecha) do nothing
      `;
    }
  });
}

/**
 * Lo de cada día de una caja ya cerrada, como se apuntó. Una caja cerrada antes de la 0156 no tiene
 * días: es uno, el que se abrió, con lo de su Z.
 */
export async function losDiasApuntadosDeLaCaja(
  contexto: Contexto,
  turnoId: string,
): Promise<UnDiaDeLaCaja[]> {
  return enNombreDelSistema(
    contexto,
    () => contexto.sql<UnDiaDeLaCaja[]>`
      select fecha::text as fecha, efectivo, tarjeta, bizum, cheque, tickets, devuelto
        from estook.dia_de_la_caja where turno_id = ${turnoId}::uuid
      union all
      select t.fecha_operativa::text, coalesce(t.efectivo_cobrado, 0), coalesce(t.tarjeta_cobrada, 0),
             coalesce(t.bizum_cobrado, 0), coalesce(t.cheque_cobrado, 0), coalesce(t.tickets, 0),
             coalesce(t.devuelto, 0)
        from estook.turno_de_caja t
       where t.id = ${turnoId}::uuid and t.cerrada_en is not null
         and not exists (select 1 from estook.dia_de_la_caja d where d.turno_id = t.id)
      order by 1
    `,
  );
}

// ── Los ajustes ────────────────────────────────────────────────────────────────────

export interface LosAjustesDeLaCaja {
  readonly cajaLaAbren: 'encargados' | 'todos';
  readonly recuentoAlAbrir: boolean;
  readonly contarACiegas: boolean;
  readonly fondoDeSiempre: number | null;
  readonly conBizum: boolean;
  readonly conCheque: boolean;
  /** E6: además de billete a billete, escribir el total. */
  readonly contarEscribiendo: boolean;
  /** 0140: las propinas se quedan en el cajón y la caja las cuenta. Apagado: van a un bote aparte. */
  readonly propinasEnElCajon: boolean;
  /** E2: desde cuánto en el cajón sale «Retirar». */
  readonly retirarDesde: number;
  /** E3: desde cuánto de diferencia se avisa al gerente. */
  readonly avisarDesde: number;
  /**
   * **«Liberar mesa después del cobro»** (0167): cómo sale la casilla al cobrar en la sala. Desmarcada
   * de fábrica desde la 0170. Aun marcada, una mesa con algo por cobrar o por servir no se libera.
   */
  readonly liberarAlCobrar: boolean;
  /** **Descuentos al cobrar** (0173): encendido, sale «Aplicar descuento». Apagado de fábrica. */
  readonly conDescuentos: boolean;
}

export const AJUSTES_DE_FABRICA: LosAjustesDeLaCaja = {
  cajaLaAbren: 'encargados',
  recuentoAlAbrir: false,
  contarACiegas: true,
  fondoDeSiempre: null,
  conBizum: false,
  conCheque: false,
  contarEscribiendo: false,
  propinasEnElCajon: false,
  retirarDesde: RETIRAR_DESDE_DE_FABRICA,
  avisarDesde: AVISAR_DESDE_DE_FABRICA,
  // Desmarcada de fábrica (0170): «mejor confundirse y no liberarla».
  liberarAlCobrar: false,
  conDescuentos: false,
};

/** Los ajustes de la caja de un local, o los de fábrica. Los lee también quien cobra. */
export async function losAjustesDeLaCaja(
  contexto: Contexto,
  localId: string,
): Promise<LosAjustesDeLaCaja> {
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<
      {
        caja_la_abren: 'encargados' | 'todos';
        recuento_al_abrir: boolean;
        contar_a_ciegas: boolean;
        fondo_de_siempre: number | null;
        con_bizum: boolean;
        con_cheque: boolean;
        contar_escribiendo: boolean;
        propinas_en_el_cajon: boolean;
        retirar_desde: number;
        avisar_desde: number;
        liberar_al_cobrar: boolean;
        con_descuentos: boolean;
      }[]
    >`
      select caja_la_abren, recuento_al_abrir, contar_a_ciegas, fondo_de_siempre, con_bizum, con_cheque,
             contar_escribiendo, propinas_en_el_cajon, retirar_desde, avisar_desde, liberar_al_cobrar,
             con_descuentos
        from estook.ajustes_del_tpv where local_id = ${localId}::uuid
    `,
  );
  const f = filas[0];
  if (f === undefined) return AJUSTES_DE_FABRICA;
  return {
    cajaLaAbren: f.caja_la_abren,
    recuentoAlAbrir: f.recuento_al_abrir,
    contarACiegas: f.contar_a_ciegas,
    fondoDeSiempre: f.fondo_de_siempre,
    conBizum: f.con_bizum,
    conCheque: f.con_cheque,
    contarEscribiendo: f.contar_escribiendo,
    propinasEnElCajon: f.propinas_en_el_cajon,
    retirarDesde: f.retirar_desde,
    avisarDesde: f.avisar_desde,
    liberarAlCobrar: f.liberar_al_cobrar,
    conDescuentos: f.con_descuentos,
  };
}

export function lasFormasDelLocal(ajustes: LosAjustesDeLaCaja): FormaDePago[] {
  return lasFormasEncendidas({ bizum: ajustes.conBizum, cheque: ajustes.conCheque });
}

/** Si quien está puede abrir y cerrar la caja (su permiso, o «También camareros»). */
export async function puedeLlevarLaCaja(contexto: Contexto, localId: string): Promise<boolean> {
  const filas = await contexto.sql<{ puede: boolean }[]>`
    select estook.puede_llevar_la_caja(${localId}::uuid) as puede
  `;
  return filas[0]?.puede === true;
}

// ── El cajón y el papel ────────────────────────────────────────────────────────────

/**
 * **Abre el cajón de este aparato**: la orden va a la impresora de esta caja que tiene el cajón
 * enchufado. Sin ella no se abre nada, y lo apuntado sigue valiendo: el dinero lo cuenta quien
 * cierra, no la impresora. Devuelve si se mandó.
 */
export async function abrirElCajonDeEsteAparato(
  contexto: Contexto,
  localId: string,
): Promise<boolean> {
  const terminalId = contexto.sesion?.aparato?.terminalId ?? null;
  if (terminalId === null) return false;
  const filas = await contexto.sql<{ id: string }[]>`
    select id::text as id from estook.impresora
     where local_id = ${localId}::uuid and terminal_id = ${terminalId}::uuid
       and tiene_cajon and retirada_en is null
     -- Un cajón suelto (0179) es el de verdad: va antes que la impresora con su enchufe.
     order by (clase = 'cajon') desc, creada_en
     limit 1
  `;
  const impresoraId = filas[0]?.id;
  if (impresoraId === undefined) return false;
  await dejarEnLaCola(contexto, localId, impresoraId, 'cajon', abrirElCajonEnPapel(), null);
  return true;
}

/**
 * **Lo devuelto en efectivo sale del cajón** (0144): devolver, **en una caja con su caja abierta**, un
 * ticket que se pagó en efectivo apunta la salida en esa caja —con el motivo de la devolución y su
 * rectificativa— y abre el cajón. Sale en el X, en el Z y en lo que debería haber.
 *
 * Solo lo que se pagó en efectivo, y nunca más de lo que queda de eso: de un ticket de 30 € pagado
 * con 10 € en efectivo y 20 € con tarjeta, del cajón salen 10 € como mucho; lo de la tarjeta se
 * devuelve en el datáfono. Desde Estook, desde un comandero o con la caja cerrada no se apunta nada:
 * ahí no hay cajón del que sacar. Devuelve lo que sale, o nulo.
 */
export async function sacarDelCajonLoDevuelto(
  contexto: Contexto,
  que: {
    readonly localId: string;
    /** El ticket o la factura que se devuelve. */
    readonly originalId: string;
    readonly rectificativaId: string;
    /** Lo que se devuelve ahora, en positivo. */
    readonly total: number;
    readonly motivo: string;
  },
): Promise<{ readonly importe: number; readonly cajonAbierto: boolean } | null> {
  const personaId = contexto.personaId;
  const cajon = await elCajonDelAparato(contexto);
  if (cajon === null || personaId === null) return null;
  const caja = await laCajaAbiertaDe(contexto, cajon.id);
  if (caja === null) return null;

  // Lo que se pagó en efectivo de ese documento (o del ticket que hay detrás: el que se canjeó por esa
  // factura, el que corrige este), y lo que ya salió del cajón en sus devoluciones de antes.
  const suyos = await losDocumentosDeLaVenta(contexto, que.originalId);
  const cuentas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ efectivo: number; devuelto: number }[]>`
      select
        coalesce((
          select sum(p.importe)
            from estook.pago_vigente p join estook.cobro c on c.id = p.cobro_id
           where p.forma = 'efectivo' and c.local_id = ${que.localId}::uuid
             and c.documento_id = any (${suyos}::uuid[])
        ), 0)::integer as efectivo,
        coalesce((
          select sum(m.importe)
            from estook.movimiento_de_caja m
           where m.tipo = 'devolucion' and m.local_id = ${que.localId}::uuid
             and m.documento_id in (select r.rectificativa_id from facturacion.rectificacion r
                                     where r.documento_id = any (${suyos}::uuid[])
                                       and r.clase = 'devolucion')
        ), 0)::integer as devuelto
    `,
  );
  const quedaEnEfectivo = (cuentas[0]?.efectivo ?? 0) - (cuentas[0]?.devuelto ?? 0);
  const importe = Math.min(que.total, quedaEnEfectivo);
  if (importe <= 0) return null;

  await contexto.sql`
    insert into estook.movimiento_de_caja
      (id, turno_id, local_id, tipo, importe, motivo, documento_id, hecho_por, hecho_desde, en)
    values (gen_random_uuid(), ${caja.id}::uuid, ${que.localId}::uuid, 'devolucion', ${importe},
            ${`Devolución: ${que.motivo}`.slice(0, 120)}, ${que.rectificativaId}::uuid,
            ${personaId}::uuid, ${contexto.sesion?.aparato?.terminalId ?? null}::uuid,
            ${contexto.ahora.toISOString()}::timestamptz)
  `;
  const cajonAbierto = await abrirElCajonDeEsteAparato(contexto, que.localId);
  return { importe, cajonAbierto };
}

/** Abre el cajón de esta caja, si la tiene abierta: para devolver lo de un ticket anulado (0214). */
export async function abrirElCajonParaDevolver(
  contexto: Contexto,
  localId: string,
): Promise<boolean> {
  const cajon = await elCajonDelAparato(contexto);
  if (cajon === null || (await laCajaAbiertaDe(contexto, cajon.id)) === null) return false;
  return abrirElCajonDeEsteAparato(contexto, localId);
}

/** «Sacar · Un proveedor · el pan», lo que dice el X y el Z de cada movimiento. */
export function elMovimientoEnTexto(m: UnMovimientoDeLaCaja): string {
  // Lo de quien reparte se lee tal cual, «Cambio · Iker»: con «Sacar» delante parecería una compra (0255).
  if (esUnMovimientoDelReparto(m.motivo) && m.motivo !== null) return m.motivo;
  const que =
    m.tipo === 'sacar'
      ? 'Sacar'
      : m.tipo === 'meter'
        ? 'Meter'
        : m.tipo === 'devolucion'
          ? 'Devuelto'
          : m.tipo === 'propina'
            ? 'Propina'
            : 'Cajón para cambio';
  return [que, m.motivo, m.nota].filter((t) => t !== null && t !== '').join(' · ');
}

/** Lo que mueve el cajón con su signo, para el papel: lo que sale, en negativo. */
export function losMovimientosParaElPapel(
  movimientos: readonly UnMovimientoDeLaCaja[],
): { que: string; importe: number }[] {
  return movimientos
    .filter((m) => m.tipo !== 'cambio' && m.tipo !== 'propina')
    .map((m) => ({
      que: elMovimientoEnTexto(m),
      importe: m.tipo === 'meter' ? m.importe : -m.importe,
    }));
}

/** Deja un papel de la caja (el X o el Z) en la impresora de la caja. Devuelve si se dejó. */
export async function imprimirLaCaja(
  contexto: Contexto,
  localId: string,
  papel: PapelCompuesto,
): Promise<boolean> {
  const impresoraId = await laImpresoraDe(contexto, localId, 'caja');
  if (impresoraId === null) return false;
  await dejarEnLaCola(contexto, localId, impresoraId, 'informe', papel, null);
  return true;
}

/** El nombre corto de una persona: «Marcos». */
export function nombreCorto(nombre: string): string {
  return nombre.trim().split(/\s+/)[0] ?? nombre;
}

/** «Marcos, 12:02». */
export function quienYCuando(nombre: string, instante: string, zonaHoraria: string): string {
  const cuando = cuandoEnElLocal(new Date(instante), zonaHoraria);
  return `${nombreCorto(nombre)}, ${cuando.split(' ')[1] ?? cuando}`;
}

export { laCajaEnPapel, loDelLocalParaImprimir };

// ── Lo cobrado de una cuenta ───────────────────────────────────────────────────────

export interface LoCobradoDeLaCuenta {
  /** Lo cobrado ya, en todos sus cobros. */
  readonly importe: number;
  /** Los platos ya pagados enteros (por platos, la cuenta entera o al saldar una ronda). */
  readonly lineas: readonly string[];
  /** A partes iguales, en la ronda de ahora: de cuántas, y cuáles están pagadas. Nulo si no. */
  readonly partes: { readonly de: number; readonly pagadas: readonly number[] } | null;
  /** **Los platos pagados a medias** (0167): cuántas unidades, «1 de 4 Cañas». */
  readonly unidades: Readonly<Record<string, number>>;
  /**
   * **La ronda de ahora** (0167): lo cobrado en ella y cómo se empezó. Una mesa pagada que sigue
   * abierta empieza otra, y lo nuevo se cobra como quieran.
   */
  readonly ronda: { readonly importe: number; readonly como: ComoVaLaRonda };
}

/** **Lo que ya se ha cobrado de una cuenta** (0144, 0167): para seguir cobrando por donde se dejó. */
export async function loCobradoDeLaCuenta(
  contexto: Contexto,
  cuentaId: string,
  platos: readonly LineaQueSeCobra[],
): Promise<LoCobradoDeLaCuenta> {
  const lo = await loCobradoDeUna(contexto, cuentaId);
  const aPartes = lo.enLaRonda.filter((c) => c.parte !== null);
  const de = aPartes[0]?.dePartes ?? null;
  const lineas: string[] = [];
  const unidades: Record<string, number> = {};
  for (const l of platos) {
    const cubiertas = lo.cubiertas.get(l.id) ?? 0;
    if (cubiertas <= 0) continue;
    if (cubiertas >= l.cantidad) lineas.push(l.id);
    else unidades[l.id] = cubiertas;
  }
  return {
    importe: lo.cobrado,
    lineas,
    partes:
      de === null ? null : { de, pagadas: aPartes.map((c) => c.parte ?? 0).sort((a, b) => a - b) },
    unidades,
    ronda: { importe: loCobradoEnLaRonda(lo), como: comoVaLaRonda(lo) },
  };
}

// ── R3 · 2 · 1: entregar la caja, las propinas y el aviso del descuadre (0152) ─────

/**
 * **Las cajas de una cadena de entregas** (E7, 0152): esta y las que se le entregaron antes, hacia
 * atrás, por `recibida_de`. Marcos abre, entrega a Ana y Ana cierra: la cadena de la de Ana son las dos.
 * Es lo que suma las propinas del día de ese cajón.
 */
export async function laCadenaDeLaCaja(
  contexto: Contexto,
  turnoId: string,
): Promise<readonly string[]> {
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ id: string }[]>`
      with recursive cadena(id, recibida_de, paso) as (
        select id, recibida_de, 0 from estook.turno_de_caja where id = ${turnoId}::uuid
        union all
        select t.id, t.recibida_de, c.paso + 1
          from estook.turno_de_caja t join cadena c on t.id = c.recibida_de
         where c.paso < 50
      )
      select id::text as id from cadena order by paso
    `,
  );
  return filas.map((f) => f.id);
}

/**
 * Las propinas en efectivo de unas cajas, las de la cadena, al cerrar: las que se quedaron en el cajón y
 * las que fueron al bote (0140).
 */
export async function lasPropinasDe(
  contexto: Contexto,
  turnos: readonly string[],
): Promise<{ readonly propinas: number; readonly propinasAlBote: number }> {
  if (turnos.length === 0) return { propinas: 0, propinasAlBote: 0 };
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ propinas: number; al_bote: number }[]>`
      select coalesce(sum(importe) filter (where not al_bote), 0)::integer as propinas,
             coalesce(sum(importe) filter (where al_bote), 0)::integer as al_bote
        from estook.movimiento_de_caja
       where tipo = 'propina' and turno_id = any(${turnos as string[]}::uuid[])
    `,
  );
  return { propinas: filas[0]?.propinas ?? 0, propinasAlBote: filas[0]?.al_bote ?? 0 };
}

/**
 * **El aviso del descuadre** (E3, 0152): si una caja se cierra o se entrega con más diferencia que la
 * cifra del local, al gerente le llega un aviso a la campana y al móvil, **uno por caja**: «Caja 1 ·
 * faltan 12,00 €». Lleva al día en Cierres de caja. **Nunca rompe nada**: un aviso que no sale no
 * deshace el cierre.
 */
export async function avisarDelDescuadre(
  contexto: Contexto,
  que: {
    readonly localId: string;
    readonly turnoId: string;
    readonly cajon: string;
    readonly fecha: string;
    readonly diferencia: number;
    /** «Cerró Ana a las 23:58» o «Marcos entregó a Ana a las 17:30». */
    readonly detalle: string;
  },
): Promise<void> {
  try {
    const [local] = await enNombreDelSistema(
      contexto,
      () => contexto.sql<{ organizacion_id: string }[]>`
        select organizacion_id::text as organizacion_id from estook.local where id = ${que.localId}::uuid
      `,
    );
    if (local === undefined) return;
    await avisar(
      contexto,
      {
        tipo: 'caja.descuadre',
        organizacionId: local.organizacion_id,
        localId: que.localId,
        clave: que.turnoId,
        texto: () => ({
          titulo: `${que.cajon} · ${laDiferenciaEnTexto(que.diferencia).toLowerCase()}`,
          detalle: que.detalle,
        }),
        ir: `/servicio/cierres?dia=${que.fecha}`,
        quien: null,
      },
      await losQueLoQuieren(
        contexto,
        'caja.descuadre',
        await quienesPuedenRecibir(contexto, que.localId, 'caja.descuadre'),
      ),
    );
  } catch (fallo) {
    await apuntarUnFallo(fallo, {
      mensaje: 'no se ha podido avisar del descuadre de una caja',
      correlacionId: contexto.correlacionId,
    });
  }
}
