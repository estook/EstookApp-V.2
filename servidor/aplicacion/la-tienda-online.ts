import {
  MINUTOS_DE_LA_SENAL_DE_LA_CAJA,
  comoEstaAbierto,
  comoEstaLaTienda,
  diaDeLaSemana,
  elHorarioDeGoogle,
  elPrecioConLasOpciones,
  elTelefonoParaLeer,
  esUnDisenoDeLaCarta,
  esUnaLenguaDeLaCarta,
  faltanSusAlergenos,
  fechaEnElLocal,
  llevaEstookTpv,
  precioEnLaPlataforma,
  soloEnLasLenguas,
  yaTraeSuEnvase,
  type Centimos,
  type ComoEstaLaTienda,
  type DisenoDeLaCarta,
  type ElEnvaseDelLocal,
  type EnOtraLengua,
  type FormaEnLaPuerta,
  type HorarioDeLaSemana,
  type LenguaDeLaCarta,
  type LaReglaDelPrecio,
  type PlatoDeLaCartaOnline,
  type SeccionDeLaCartaOnline,
  type TramoDelHorario,
  type Traducido,
} from '@estook/dominio';
import type { Contexto } from './contrato.ts';
import { comoSeCobraElEnvase, hayPedidosOnlineEnLaBase } from './el-envase.ts';
import { comoHorario, comoRedondeo } from './la-carta-en-uber-guardada.ts';
import {
  LOCAL_SIN_DATOS,
  elMinutoEnElLocal,
  elNombreTraducido,
  laCartaEntera,
  lasTraducciones,
} from './la-carta-online.ts';
import { comoLista } from './listas.ts';
import { losGruposDeLosPlatos, type OpcionLeida } from './opciones.ts';
import { hayPagoOnlineEnLaBase } from './hay-pago-online.ts';
import { hayPuertasEnLaBase, loQueFaltaParaVenderOnline } from './las-puertas.ts';
import { enNombreDelSistema } from './pago.ts';
import { quienVendeEnElLocal } from './quien-vende.ts';
import { loQueSonLosPlatos } from './que-es-cada-plato.ts';

/**
 * **La tienda online de cada local** (0262 y 0265): lo que comparten la página del cliente
 * (`estook.com/pedir/<local>`), Carta › Carta online › Pedidos online y Estook TPV.
 *
 * La tabla la escribe la API como el sistema, con el permiso ya mirado en cada comando. **Si está abierta no
 * se guarda en ningún sitio**: se calcula cada vez con la caja, el horario y la pausa.
 */

export interface LaTiendaGuardada {
  readonly empezadaEn: string | null;
  readonly empezadaDe: 'todo' | 'uber' | 'uno_a_uno' | null;
  readonly recoger: boolean;
  readonly aDomicilio: boolean;
  readonly regla: LaReglaDelPrecio;
  readonly horarioDeGoogle: boolean;
  readonly horario: HorarioDeLaSemana | null;
  readonly pausadaHasta: string | null;
  /** «Hasta que la abra yo». */
  readonly pausadaSinFin: boolean;
  readonly domicilioPausadoHasta: string | null;
  readonly domicilioSinFin: boolean;
  readonly envase: ElEnvaseDelLocal;
  readonly codigosPostales: readonly string[];
  readonly envioGratisDesde: number | null;
  readonly formasEnLaPuerta: readonly FormaEnLaPuerta[];
  /** Al recogerlo o en la puerta, y con tarjeta al pedir (0267). La segunda solo cuenta con Estook Pay. */
  readonly pagaAqui: boolean;
  readonly pagaOnline: boolean;
  readonly color: string | null;
  readonly diseno: DisenoDeLaCarta | null;
  readonly portadaClave: string | null;
  readonly portadaPlatoId: string | null;
  readonly frase: string | null;
  readonly boton: string;
}

export const TIENDA_DE_SERIE: LaTiendaGuardada = {
  empezadaEn: null,
  empezadaDe: null,
  recoger: true,
  aDomicilio: false,
  regla: { porcentaje: 0, redondeo: 10 },
  horarioDeGoogle: true,
  horario: null,
  pausadaHasta: null,
  pausadaSinFin: false,
  domicilioPausadoHasta: null,
  domicilioSinFin: false,
  envase: { como: 'no', centimos: 0 },
  codigosPostales: [],
  envioGratisDesde: null,
  formasEnLaPuerta: ['efectivo', 'tarjeta'],
  pagaAqui: true,
  pagaOnline: true,
  color: null,
  diseno: null,
  portadaClave: null,
  portadaPlatoId: null,
  frase: null,
  boton: 'Pedir online',
};

/** Si el cliente paga el envase aparte. */
export function cobraElEnvase(tienda: LaTiendaGuardada): boolean {
  return tienda.envase.como !== 'no' && tienda.envase.centimos > 0;
}

/** Lo guardado de la tienda, o lo de serie (también sin la 0215, lección 225). */
export async function laTiendaGuardada(
  contexto: Contexto,
  localId: string,
): Promise<LaTiendaGuardada> {
  if (!(await hayPedidosOnlineEnLaBase(contexto))) return TIENDA_DE_SERIE;
  const [f] = await enNombreDelSistema(
    contexto,
    () => contexto.sql<
      {
        empezada_en: string | null;
        empezada_de: 'todo' | 'uber' | 'uno_a_uno' | null;
        recoger: boolean;
        a_domicilio: boolean;
        subida_porcentaje: string;
        redondeo_centimos: number;
        horario_de_google: boolean;
        horario: unknown;
        pausada_hasta: string | null;
        pausada_sin_fin: boolean;
        domicilio_pausado_hasta: string | null;
        domicilio_sin_fin: boolean;
        envase: string;
        envase_centimos: number;
        codigos_postales: string[];
        envio_gratis_desde: number | null;
        formas_en_la_puerta: FormaEnLaPuerta[];
        paga_aqui: boolean;
        paga_online: boolean;
        color: string | null;
        diseno: string | null;
        portada_clave: string | null;
        portada_plato_id: string | null;
        frase: string | null;
        boton: string;
      }[]
    >`
      select to_char(empezada_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as empezada_en,
             empezada_de, recoger, a_domicilio, subida_porcentaje::text as subida_porcentaje,
             redondeo_centimos::int as redondeo_centimos, horario_de_google, horario,
             to_char(pausada_hasta at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as pausada_hasta,
             pausada_sin_fin, domicilio_sin_fin,
             to_char(domicilio_pausado_hasta at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
               as domicilio_pausado_hasta,
             envase, envase_centimos, codigos_postales, envio_gratis_desde, formas_en_la_puerta,
             -- Sin la 0216 puesta, se paga en el local: lo de antes (lección 225).
             coalesce((to_jsonb(t) ->> 'paga_aqui')::boolean, true) as paga_aqui,
             coalesce((to_jsonb(t) ->> 'paga_online')::boolean, true) as paga_online,
             color, diseno, portada_clave, portada_plato_id::text as portada_plato_id, frase, boton
        from estook.tienda_online t where local_id = ${localId}::uuid
    `,
  );
  if (f === undefined) return TIENDA_DE_SERIE;
  return {
    empezadaEn: f.empezada_en,
    empezadaDe: f.empezada_de,
    recoger: f.recoger,
    aDomicilio: f.a_domicilio,
    regla: {
      porcentaje: Number(f.subida_porcentaje),
      redondeo: comoRedondeo(f.redondeo_centimos),
    },
    horarioDeGoogle: f.horario_de_google,
    horario: comoHorario(f.horario),
    pausadaHasta: f.pausada_hasta,
    pausadaSinFin: f.pausada_sin_fin,
    domicilioPausadoHasta: f.domicilio_pausado_hasta,
    domicilioSinFin: f.domicilio_sin_fin,
    envase: { como: comoSeCobraElEnvase(f.envase), centimos: f.envase_centimos },
    codigosPostales: f.codigos_postales,
    envioGratisDesde: f.envio_gratis_desde,
    formasEnLaPuerta: f.formas_en_la_puerta,
    pagaAqui: f.paga_aqui,
    pagaOnline: f.paga_online,
    color: f.color,
    diseno: esUnDisenoDeLaCarta(f.diseno) ? f.diseno : null,
    portadaClave: f.portada_clave,
    portadaPlatoId: f.portada_plato_id,
    frase: f.frase,
    boton: f.boton,
  };
}

// ═══ Abierta o cerrada ═══════════════════════════════════════════════════════

/** Una pausa puesta: con su hora, o hasta que la quite el local. */
export interface UnaPausa {
  /** Nula: hasta que la abra el local. */
  readonly hasta: string | null;
}

export interface LaTiendaAhora extends ComoEstaLaTienda {
  readonly pausa: UnaPausa | null;
  /** El reparto en pausa, con la tienda abierta para recoger. Nula si el local no reparte. */
  readonly pausaDelDomicilio: UnaPausa | null;
  /** El horario con el que se pide; nulo, el de la caja. */
  readonly horario: HorarioDeLaSemana | null;
  readonly diaIso: number;
  readonly minuto: number;
}

/** La pausa que vale ahora: la que ya venció no es ninguna. */
function laPausa(hasta: string | null, sinFin: boolean, ahoraMs: number): UnaPausa | null {
  if (sinFin) return { hasta: null };
  return hasta !== null && Date.parse(hasta) > ahoraMs ? { hasta } : null;
}

function enMs(pausa: UnaPausa | null): number | null {
  if (pausa === null) return null;
  return pausa.hasta === null ? Number.POSITIVE_INFINITY : Date.parse(pausa.hasta);
}

/**
 * **Si se puede pedir ahora mismo**: se sabe quién vende, hay una caja abierta que da señales, en hora y sin
 * pausa. En dos consultas pequeñas: la página de cada cliente lo pregunta cada poco.
 */
export async function comoEstaLaTiendaAhora(
  contexto: Contexto,
  localId: string,
  tienda: LaTiendaGuardada,
): Promise<LaTiendaAhora> {
  const viva = new Date(contexto.ahora.getTime() - MINUTOS_DE_LA_SENAL_DE_LA_CAJA * 60_000);
  const [f] = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ zona: string; tramos: unknown; hay_caja: boolean; da_senales: boolean }[]>`
      select l.zona_horaria as zona, to_jsonb(l) -> 'google_tramos' as tramos,
             exists (select 1 from estook.turno_de_caja t
                      where t.local_id = l.id and t.cerrada_en is null) as hay_caja,
             exists (select 1 from estook.terminal a
                      where a.local_id = l.id and a.retirado_en is null and a.funcion = 'caja'
                        and a.ultimo_latido_en > ${viva.toISOString()}::timestamptz) as da_senales
        from estook.local l where l.id = ${localId}::uuid
    `,
  );
  const falta = await loQueFaltaParaVenderOnline(
    contexto,
    await enNombreDelSistema(contexto, () => quienVendeEnElLocal(contexto, localId)),
  );
  const zona = f?.zona ?? 'Europe/Madrid';
  const deGoogle =
    Array.isArray(f?.tramos) && f.tramos.length > 0
      ? elHorarioDeGoogle(f.tramos as TramoDelHorario[])
      : null;
  const horario = tienda.horarioDeGoogle ? deGoogle : tienda.horario;
  const diaIso = diaDeLaSemana(fechaEnElLocal(contexto.ahora, zona));
  const minuto = elMinutoEnElLocal(contexto.ahora, zona);
  const ahoraMs = contexto.ahora.getTime();
  const pausa = laPausa(tienda.pausadaHasta, tienda.pausadaSinFin, ahoraMs);
  const delDomicilio = tienda.aDomicilio
    ? laPausa(tienda.domicilioPausadoHasta, tienda.domicilioSinFin, ahoraMs)
    : null;
  return {
    ...comoEstaLaTienda({
      empezada: tienda.empezadaEn !== null,
      seSabeQuienVende: falta.length === 0,
      recoger: tienda.recoger,
      aDomicilio: tienda.aDomicilio,
      hayCajaAbierta: f?.hay_caja === true,
      laCajaDaSenales: f?.da_senales === true,
      pausadaHastaMs: enMs(pausa),
      domicilioPausadoHastaMs: enMs(delDomicilio),
      ahoraMs,
      enHora: horario === null ? null : comoEstaAbierto(horario, diaIso, minuto),
    }),
    pausa,
    pausaDelDomicilio: delDomicilio,
    horario,
    diaIso,
    minuto,
  };
}

// ═══ El local de la tienda ═══════════════════════════════════════════════════

export interface ElLocalDeLaTienda {
  readonly id: string;
  readonly organizacionId: string;
  /** Su enlace de ahora, aunque se llegue por uno de antes (0196). */
  readonly direccion: string;
  readonly nombre: string;
  readonly telefono: string | null;
  readonly zona: string;
}

/** Si esa cuenta lleva Estook TPV (Pro): la tienda necesita una caja que reciba los pedidos. */
export async function laCuentaEsDePro(
  contexto: Contexto,
  organizacionId: string,
): Promise<boolean> {
  const [plan] = await contexto.sql<{ plan: string; de_la_casa: boolean; es_ejemplo: boolean }[]>`
    select plan, de_la_casa, es_ejemplo from estook.el_plan_de(${organizacionId}::uuid)
  `;
  return (
    plan !== undefined &&
    llevaEstookTpv({
      plan: plan.plan as 'pro',
      deLaCasa: plan.de_la_casa,
      esEjemplo: plan.es_ejemplo,
    })
  );
}

/**
 * **El local de `estook.com/pedir/<dirección>`**: activo, de Pro y con la tienda empezada. Si no, nulo, y la
 * página dice que ahí no se pide, sin contar por qué. `direccion` ya es la de ahora (`laDireccionDeAhora`).
 */
export async function elLocalDeLaTienda(
  contexto: Contexto,
  direccion: string,
): Promise<{ readonly local: ElLocalDeLaTienda; readonly tienda: LaTiendaGuardada } | null> {
  return enNombreDelSistema(contexto, async () => {
    const [l] = await contexto.sql<
      {
        id: string;
        organizacion_id: string;
        nombre: string;
        telefono: string | null;
        zona: string;
      }[]
    >`
      select id::text as id, organizacion_id::text as organizacion_id, nombre,
             coalesce(telefono, google_telefono) as telefono, zona_horaria as zona
        from estook.local where direccion_de_la_carta = ${direccion.toLowerCase()} and activo
    `;
    if (l === undefined) return null;
    const tienda = await laTiendaGuardada(contexto, l.id);
    if (tienda.empezadaEn === null || !(await laCuentaEsDePro(contexto, l.organizacion_id))) {
      return null;
    }
    return {
      local: {
        id: l.id,
        organizacionId: l.organizacion_id,
        direccion: direccion.toLowerCase(),
        nombre: l.nombre,
        telefono: l.telefono === null ? null : elTelefonoParaLeer(l.telefono),
        zona: l.zona,
      },
      tienda,
    };
  });
}

/** Lo que necesita la carta del QR para su botón «Pedir para llevar»; nulo, si ahí no se pide. */
export async function siSePideOnline(
  contexto: Contexto,
  direccion: string,
): Promise<{ readonly direccion: string; readonly color: string | null } | null> {
  const suya = await elLocalDeLaTienda(contexto, direccion);
  return suya === null ? null : { direccion: suya.local.direccion, color: suya.tienda.color };
}

// ═══ Lo que se vende ═════════════════════════════════════════════════════════

export interface GrupoEnLaTienda extends Traducido<string> {
  readonly id: string;
  readonly nombre: string;
  readonly minimo: number;
  readonly maximo: number;
  readonly opciones: readonly OpcionEnLaTienda[];
}

export interface OpcionEnLaTienda extends Traducido<string> {
  readonly id: string;
  readonly nombre: string;
  /** Lo que suma, ya con la regla del precio online. */
  readonly precioCentimos: number;
  readonly alergenos: readonly string[];
}

export interface PlatoEnLaTienda extends Traducido<EnOtraLengua> {
  readonly id: string;
  readonly nombre: string;
  readonly descripcion: string | null;
  readonly precioCentimos: number;
  readonly foto: string | null;
  readonly miniatura: string | null;
  readonly alergenos: PlatoDeLaCartaOnline['alergenos'];
  readonly distintivos: PlatoDeLaCartaOnline['distintivos'];
  readonly picante: number;
  readonly agotado: boolean;
  /** Ya trae su envase (un refresco, un vino): no paga el de «por plato». */
  readonly deBeber: boolean;
  readonly alcohol: boolean;
  readonly grupos: readonly GrupoEnLaTienda[];
}

export interface SeccionEnLaTienda extends Traducido<string> {
  readonly id: string;
  readonly nombre: string;
  readonly esBebida: boolean;
  readonly platos: readonly PlatoEnLaTienda[];
}

/** Lo que hace falta de cada opción para congelarla en la cuenta: lo que gasta del almacén. */
export type LasOpcionesEnteras = ReadonlyMap<
  string,
  { readonly grupo: string; readonly precioCentimos: number; readonly opcion: OpcionLeida }
>;

/** Lo que el local marcó para vender online, y a cuánto lo puso a mano. */
export async function losPlatosMarcados(
  contexto: Contexto,
  localId: string,
): Promise<ReadonlyMap<string, { readonly va: boolean; readonly precioAMano: number | null }>> {
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ plato_id: string; va: boolean; precio_centimos: number | null }[]>`
      select plato_id::text as plato_id, va, precio_centimos from estook.plato_online
       where local_id = ${localId}::uuid
    `,
  );
  return new Map(filas.map((f) => [f.plato_id, { va: f.va, precioAMano: f.precio_centimos }]));
}

/** Los que se venden al peso: online no se sabe lo que van a pesar. */
export async function losQueVanAlPeso(
  contexto: Contexto,
  localId: string,
): Promise<ReadonlySet<string>> {
  const filas = await contexto.sql<{ id: string }[]>`
    select id::text as id from estook.plato where local_id = ${localId}::uuid and a_peso
  `;
  return new Set(filas.map((f) => f.id));
}

/** Los que alguien ha dicho que no llevan ninguno de los catorce (0275). Nulo sin la 0218: no se mira. */
async function losQueNoLlevanNinguno(
  contexto: Contexto,
  localId: string,
): Promise<ReadonlySet<string> | null> {
  if (!(await hayPuertasEnLaBase(contexto))) return null;
  const filas = await contexto.sql<{ id: string }[]>`
    select id::text as id from estook.plato where local_id = ${localId}::uuid and sin_alergenos
  `;
  return new Set(filas.map((f) => f.id));
}

/** Lo que suma una opción, con la regla del precio; las que restan, tal cual (como en Uber, 0192). */
function precioDeLaOpcion(centimos: number, regla: LaReglaDelPrecio): number {
  return centimos <= 0 ? centimos : (precioEnLaPlataforma(centimos, null, regla).centimos ?? 0);
}

/**
 * **La carta de la tienda**, como la lee quien lleva la carta del local (`comoQuienLlevaLaCarta`): solo lo
 * marcado para vender online y con precio, cada plato con sus opciones y **sus alérgenos siempre**, aunque la
 * carta del QR los esconda (Reglamento (UE) 1169/2011, art. 14). Sin nada de lo que cuesta ni de la receta.
 *
 * **El que no los tiene puestos no sale** (0275): hasta que alguien los ponga o diga que no lleva ninguno.
 */
export async function loQueVendeLaTienda(
  contexto: Contexto,
  localId: string,
  tienda: LaTiendaGuardada,
  lenguas: readonly LenguaDeLaCarta[],
): Promise<{
  readonly secciones: readonly SeccionEnLaTienda[];
  readonly opciones: LasOpcionesEnteras;
}> {
  const [marcados, alPeso, sinNinguno, { entera }] = await Promise.all([
    losPlatosMarcados(contexto, localId),
    losQueVanAlPeso(contexto, localId),
    losQueNoLlevanNinguno(contexto, localId),
    laCartaEntera(contexto, localId, LOCAL_SIN_DATOS, []),
  ]);
  const aQuePrecio = (p: PlatoDeLaCartaOnline) => {
    const suyo = marcados.get(p.id);
    if (suyo?.va !== true || alPeso.has(p.id)) return null;
    return precioEnLaPlataforma(p.precioCentimos, suyo.precioAMano, tienda.regla).centimos;
  };
  const ids = entera.secciones.flatMap((s) =>
    s.platos.filter((p) => aQuePrecio(p) !== null).map((p) => p.id),
  );
  const [grupos, sonLos] = await Promise.all([
    losGruposDeLosPlatos(contexto, localId, ids),
    loQueSonLosPlatos(contexto, localId, ids),
  ]);
  const seVende = (p: PlatoDeLaCartaOnline) =>
    sinNinguno !== null &&
    faltanSusAlergenos({
      // Los suyos y los de su receta, ya juntos.
      alergenos: p.alergenos,
      deLaReceta: [],
      sinAlergenos: sinNinguno.has(p.id),
      categoria: sonLos.get(p.id)?.categoria ?? null,
    })
      ? null
      : aQuePrecio(p);
  const deLasOpciones = await lasTraducciones(contexto, [
    ...new Set([...grupos.values()].flat().flatMap((g) => [g.id, ...g.opciones.map((o) => o.id)])),
  ]);
  const enSusLenguas = (entidad: 'grupo_de_opciones' | 'opcion', id: string) =>
    soloEnLasLenguas(elNombreTraducido(deLasOpciones, entidad, id), lenguas);
  const opciones = new Map<
    string,
    { grupo: string; precioCentimos: number; opcion: OpcionLeida }
  >();
  const comoPlato = (p: PlatoDeLaCartaOnline, precio: number): PlatoEnLaTienda => {
    const categoria = sonLos.get(p.id)?.categoria ?? null;
    return {
      id: p.id,
      nombre: p.nombre,
      descripcion: p.descripcion,
      ...soloEnLasLenguas(p, lenguas),
      precioCentimos: precio,
      foto: p.foto,
      miniatura: p.miniatura,
      alergenos: p.alergenos,
      distintivos: p.distintivos,
      picante: p.picante,
      agotado: p.agotado,
      deBeber: yaTraeSuEnvase(categoria),
      alcohol: categoria === 'bebida_alcoholica',
      grupos: (grupos.get(p.id) ?? []).map((g) => ({
        id: g.id,
        nombre: g.nombre,
        ...enSusLenguas('grupo_de_opciones', g.id),
        minimo: g.minimo,
        maximo: g.maximo,
        opciones: g.opciones.map((o) => {
          const precioCentimos = precioDeLaOpcion(o.precioCentimos, tienda.regla);
          opciones.set(o.id, { grupo: g.nombre, precioCentimos, opcion: o });
          return {
            id: o.id,
            nombre: o.nombre,
            ...enSusLenguas('opcion', o.id),
            precioCentimos,
            alergenos: o.alergenos,
          };
        }),
      })),
    };
  };
  const comoSeccion = (s: SeccionDeLaCartaOnline): SeccionEnLaTienda => ({
    id: s.id,
    nombre: s.nombre,
    ...soloEnLasLenguas(s, lenguas),
    esBebida: s.esBebida,
    platos: s.platos.flatMap((p) => {
      const precio = seVende(p);
      return precio === null ? [] : [comoPlato(p, precio)];
    }),
  });
  return {
    secciones: entera.secciones.map(comoSeccion).filter((s) => s.platos.length > 0),
    opciones,
  };
}

/** Lo que cuesta un plato con lo elegido. Nunca por debajo de cero, aunque una opción reste. */
export function loQueCuesta(precio: number, opciones: readonly OpcionEnLaTienda[]): number {
  return Math.max(0, elPrecioConLasOpciones(precio as Centimos, opciones));
}

// ═══ Los idiomas de la carta ═════════════════════════════════════════════════

/** Los que eligió el local; nulo si no ha tocado nada desde antes de la 0215, y si tenía el inglés. */
export async function lasLenguasDelLocal(
  contexto: Contexto,
  localId: string,
): Promise<{ readonly elegidas: readonly LenguaDeLaCarta[] | null; readonly conIngles: boolean }> {
  // De la fila entera: sin la 0215 no hay columna (lección 225).
  const [f] = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ elegidas: string[] | null; con_ingles: boolean }[]>`
      select to_jsonb(c) -> 'idiomas_elegidos' as elegidas, c.idiomas as con_ingles
        from estook.carta_online c where c.local_id = ${localId}::uuid
    `,
  );
  return {
    elegidas: Array.isArray(f?.elegidas) ? f.elegidas.filter(esUnaLenguaDeLaCarta) : null,
    // Sin fila, lo de serie: el inglés encendido.
    conIngles: f?.con_ingles ?? true,
  };
}

// ═══ Guardar ══════════════════════════════════════════════════════════════════

/**
 * **Guarda lo que se dice y deja lo demás**, con la fila bloqueada: dos personas que cambian cosas distintas a
 * la vez no se pisan. El permiso lo ha mirado el comando. Devuelve la portada subida que ya no se usa, para
 * borrarla del almacén.
 */
export async function guardarLaTienda(
  contexto: Contexto,
  localId: string,
  cambios: Partial<LaTiendaGuardada>,
): Promise<string | null> {
  return enNombreDelSistema(contexto, async () => {
    await contexto.sql`
      insert into estook.tienda_online (local_id, organizacion_id)
      select id, organizacion_id from estook.local where id = ${localId}::uuid
      on conflict (local_id) do nothing
    `;
    await contexto.sql`
      select 1 from estook.tienda_online where local_id = ${localId}::uuid for update
    `;
    const antes = await laTiendaGuardada(contexto, localId);
    const t = { ...antes, ...cambios };
    await contexto.sql`
      update estook.tienda_online
         set empezada_en = ${t.empezadaEn}::timestamptz, empezada_de = ${t.empezadaDe},
             recoger = ${t.recoger}, a_domicilio = ${t.aDomicilio},
             subida_porcentaje = ${String(t.regla.porcentaje)}::text::numeric,
             redondeo_centimos = ${t.regla.redondeo}::smallint,
             horario_de_google = ${t.horarioDeGoogle},
             horario = ${t.horario === null ? null : JSON.stringify(t.horario)}::text::jsonb,
             envase = ${t.envase.como}, envase_centimos = ${t.envase.centimos},
             codigos_postales = ${comoLista(t.codigosPostales)}::text::text[],
             envio_gratis_desde = ${t.envioGratisDesde},
             formas_en_la_puerta = ${comoLista(t.formasEnLaPuerta)}::text::text[],
             color = ${t.color}, diseno = ${t.diseno}, portada_clave = ${t.portadaClave},
             portada_plato_id = ${t.portadaPlatoId}::uuid, frase = ${t.frase}, boton = ${t.boton},
             actualizado_en = ${contexto.ahora.toISOString()}::timestamptz,
             actualizado_por = ${contexto.personaId}::uuid
       where local_id = ${localId}::uuid
    `;
    if (
      (antes.pagaAqui !== t.pagaAqui || antes.pagaOnline !== t.pagaOnline) &&
      (await hayPagoOnlineEnLaBase(contexto))
    ) {
      await contexto.sql`
        update estook.tienda_online
           set paga_aqui = ${t.pagaAqui}, paga_online = ${t.pagaOnline}
         where local_id = ${localId}::uuid
      `;
    }
    return antes.portadaClave !== t.portadaClave ? antes.portadaClave : null;
  });
}
