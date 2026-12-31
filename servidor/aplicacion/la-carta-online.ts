import {
  claveDelTexto,
  comoEstaAbierto,
  comoSeVeLaSeccion,
  diaDeLaSemana,
  elHorarioDeGoogle,
  esUnDisenoDeLaCarta,
  fechaEnElLocal,
  losAjustesDeSerie,
  losAlergenosJuntos,
  type AjustesDeLaCartaOnline,
  type ColorDeLaBotonera,
  type ComoEstaAbierto,
  type Distintivo,
  type ElLocalDeLaCartaOnline,
  type EnIngles,
  type FechaOperativa,
  type IconoDeLaSeccion,
  type LaCartaOnlineEntera,
  type MenuDeLaCartaOnline,
  type PlatoDeLaCartaOnline,
  type SeccionDeLaCartaOnline,
  type TextoParaTraducir,
  type TraduccionGuardada,
  type TramoDelHorario,
} from '@estook/dominio';
import { SEGUNDOS_DEL_ENLACE_DE_LA_CARTA } from '../infraestructura/almacen.ts';
import { firmarLasFotos } from './fotos-firmadas.ts';
import { apuntarUnFallo } from '../infraestructura/fallos.ts';
import { losPlatos, type UnPlato } from './consultas/mi-carta.ts';
import type { Contexto } from './contrato.ts';
import { comoLista } from './listas.ts';
import { comoSiFuera } from './lo-que-avisa-el-reloj.ts';
import {
  hoyEnElLocal,
  lasSeccionesDeLosMenus,
  losMenusDelLocal,
  losPlatosDelDia,
} from './menus.ts';
import { enNombreDelSistema } from './pago.ts';
import { enUnPuntoDeGuardado } from './punto-de-guardado.ts';
import { esUnTipoDeBebida } from './que-es-cada-plato.ts';

/**
 * **La carta online** (M12, 0185 apartado 6, la 0194): lo que comparten la carta pública (lo que abre
 * el QR, sin sesión), Carta › Carta online (la vista previa y los ajustes) y Fogón, que la traduce.
 *
 * ── Cómo se lee sin nadie dentro ───────────────────────────────────────────
 *
 * Quien escanea el QR no ha entrado en ningún sitio, y la base no deja al sistema leer los platos ni
 * las recetas (de ellas salen los alérgenos, que tienen que ser todos). En vez de abrir quince tablas
 * al sistema, la carta **se lee como la leería quien lleva la carta del local** (`comoSiFuera`, lo mismo
 * que hace el reloj con Fogón): sus políticas y nada más. Y de lo leído **solo sale lo que se enseña**
 * (`laQueSeEnsena`): ni un coste, ni una receta, ni quién marcó un agotado.
 *
 * **Antes de migrar** (lección 225), sin `carta_online`, la carta pública es la de siempre.
 */

/** Las secciones de la carta online, de las que salen las de la pantalla y los interruptores. */
interface FilaDeSeccion {
  id: string;
  nombre: string;
  color: ColorDeLaBotonera | null;
  icono: IconoDeLaSeccion | null;
  para_hacienda: string | null;
}

/** Cuántos platos de cada sección salen como «lo más pedido»: los tres que más se piden. */
const LO_MAS_PEDIDO_POR_SECCION = 3;
/** Las cuatro últimas semanas: lo que se pide ahora, no lo de hace un año. */
const DIAS_DE_LO_MAS_PEDIDO = 28;

/** Un local sin nada que enseñar: para leer solo los platos (el inglés, lo que falta). */
export const LOCAL_SIN_DATOS: ElLocalDeLaCartaOnline = {
  nombre: '',
  poblacion: null,
  direccion: null,
  telefono: null,
  web: null,
  mapa: null,
  valoracion: null,
  resenas: null,
  horario: [],
  abierto: null,
  colorDeMarca: null,
  logo: null,
  reservar: null,
  pedir: null,
};

export async function hayCartaOnlineEnLaBase(contexto: Contexto): Promise<boolean> {
  const filas = await contexto.sql<{ hay: boolean }[]>`
    select to_regclass('estook.carta_online') is not null as hay
  `;
  return filas[0]?.hay === true;
}

// ═══ Lo que eligió el local ═════════════════════════════════════════════════

interface FilaDeAjustes {
  diseno: string;
  abre: string;
  ocultas: string[];
  menu_del_dia: boolean;
  alergenos: boolean;
  agotados: boolean;
  idiomas: boolean;
  boton_reservar: boolean;
  boton_alergenos: boolean;
  boton_llamar: boolean;
  boton_web: boolean;
  para_llevar: boolean;
  envio_centimos: number | null;
  pedido_minimo_centimos: number | null;
}

/** Lo que eligió el local; sin fila (o sin la 0170), lo de serie. */
export async function losAjustesDeLaCartaOnline(
  contexto: Contexto,
  localId: string,
  tieneCartaSubida: boolean,
): Promise<AjustesDeLaCartaOnline> {
  const serie = losAjustesDeSerie(tieneCartaSubida);
  if (!(await hayCartaOnlineEnLaBase(contexto))) return serie;
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<FilaDeAjustes[]>`
      select diseno, abre, ocultas::text[] as ocultas, menu_del_dia, alergenos, agotados, idiomas,
             boton_reservar, boton_alergenos, boton_llamar, boton_web, para_llevar,
             envio_centimos, pedido_minimo_centimos
        from estook.carta_online where local_id = ${localId}::uuid
    `,
  );
  const f = filas[0];
  if (f === undefined) return serie;
  return {
    diseno: esUnDisenoDeLaCarta(f.diseno) ? f.diseno : serie.diseno,
    // Si quitó la carta subida, el QR abre la de Estook: nunca una página en blanco.
    abre: f.abre === 'subida' && tieneCartaSubida ? 'subida' : 'estook',
    ocultas: f.ocultas,
    menuDelDia: f.menu_del_dia,
    alergenos: f.alergenos,
    agotados: f.agotados,
    idiomas: f.idiomas,
    botonReservar: f.boton_reservar,
    botonAlergenos: f.boton_alergenos,
    botonLlamar: f.boton_llamar,
    botonWeb: f.boton_web,
    paraLlevar: f.para_llevar,
    envioCentimos: f.envio_centimos,
    pedidoMinimoCentimos: f.pedido_minimo_centimos,
  };
}

// ═══ La carta entera ════════════════════════════════════════════════════════

/** Los minutos desde medianoche en la hora del local. */
export function elMinutoEnElLocal(ahora: Date, zonaHoraria: string): number {
  const partes = new Intl.DateTimeFormat('en-GB', {
    timeZone: zonaHoraria,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(ahora);
  const valor = (tipo: string) => Number(partes.find((p) => p.type === tipo)?.value ?? 0);
  return valor('hour') * 60 + valor('minute');
}

/**
 * **Si está abierto ahora**, con el horario de Google por tramos (0168): es el único horario de
 * apertura que tiene el local en Estook. Sin ficha de Google, no se dice nada.
 */
export async function siEstaAbierto(
  contexto: Contexto,
  localId: string,
): Promise<ComoEstaAbierto | null> {
  const filas = await contexto.sql<{ tramos: unknown; zona_horaria: string }[]>`
    select to_jsonb(l) -> 'google_tramos' as tramos, l.zona_horaria
      from estook.local l where l.id = ${localId}::uuid
  `;
  const f = filas[0];
  if (f === undefined || !Array.isArray(f.tramos) || f.tramos.length === 0) return null;
  const hoy = fechaEnElLocal(contexto.ahora, f.zona_horaria);
  return comoEstaAbierto(
    elHorarioDeGoogle(f.tramos as TramoDelHorario[]),
    diaDeLaSemana(hoy),
    elMinutoEnElLocal(contexto.ahora, f.zona_horaria),
  );
}

interface FilaDeTraduccion {
  entidad: string;
  entidad_id: string;
  campo: string;
  texto: string;
  del_texto: string | null;
  propuesta_por_ia: boolean;
  aprobada: boolean;
}

/** Las traducciones al inglés de unos platos y secciones, por `claveDelTexto`. */
export async function lasTraducciones(
  contexto: Contexto,
  ids: readonly string[],
): Promise<ReadonlyMap<string, FilaDeTraduccion>> {
  if (ids.length === 0) return new Map();
  // `to_jsonb`: sin la 0170, `del_texto` no existe y no se rompe (lección 225).
  const filas = await contexto.sql<FilaDeTraduccion[]>`
    select t.entidad, t.entidad_id::text as entidad_id, t.campo, t.texto,
           to_jsonb(t) ->> 'del_texto' as del_texto, t.propuesta_por_ia, t.aprobada
      from estook.traduccion t
     where t.idioma = 'en'
       and t.entidad in ('plato', 'seccion_de_carta', 'seccion_de_menu', 'menu')
       and t.entidad_id = any (${comoLista(ids)}::text::uuid[])
  `;
  return new Map(
    filas.map((f) => [
      claveDelTexto({ entidad: f.entidad, entidadId: f.entidad_id, campo: f.campo }),
      f,
    ]),
  );
}

/** Cuántas veces se ha pedido cada plato en las cuatro últimas semanas. */
async function loQueSePide(
  contexto: Contexto,
  localId: string,
): Promise<ReadonlyMap<string, number>> {
  const desde = new Date(contexto.ahora.getTime() - DIAS_DE_LO_MAS_PEDIDO * 86_400_000);
  const filas = await contexto.sql<{ plato_id: string; veces: number }[]>`
    select l.plato_id::text as plato_id, sum(l.cantidad)::int as veces
      from estook.linea_de_cuenta l
      join estook.cuenta c on c.id = l.cuenta_id
     where c.local_id = ${localId}::uuid and c.anulada_en is null
       and l.plato_id is not null and l.quitada_en is null
       and l.pedida_en > ${desde.toISOString()}::timestamptz
     group by l.plato_id
  `;
  return new Map(filas.map((f) => [f.plato_id, f.veces]));
}

/** Los tres más pedidos de cada sección (los que se han pedido alguna vez). */
function losMasPedidos(
  platos: readonly UnPlato[],
  veces: ReadonlyMap<string, number>,
): ReadonlySet<string> {
  const porSeccion = new Map<string, { id: string; veces: number }[]>();
  for (const p of platos) {
    const v = veces.get(p.id) ?? 0;
    if (v <= 0 || p.seccionId === null) continue;
    porSeccion.set(p.seccionId, [...(porSeccion.get(p.seccionId) ?? []), { id: p.id, veces: v }]);
  }
  return new Set(
    [...porSeccion.values()].flatMap((lista) =>
      [...lista]
        .sort((a, b) => b.veces - a.veces)
        .slice(0, LO_MAS_PEDIDO_POR_SECCION)
        .map((x) => x.id),
    ),
  );
}

function esUnDistintivo(valor: string): valor is Distintivo {
  return valor === 'vegetariano' || valor === 'vegano';
}

function elIngles(
  traducciones: ReadonlyMap<string, FilaDeTraduccion>,
  entidad: string,
  entidadId: string,
): EnIngles | null {
  const nombre = traducciones.get(claveDelTexto({ entidad, entidadId, campo: 'nombre' }));
  if (nombre === undefined) return null;
  const descripcion = traducciones.get(claveDelTexto({ entidad, entidadId, campo: 'descripcion' }));
  return { nombre: nombre.texto, descripcion: descripcion?.texto ?? null };
}

interface MenuDeHoy {
  readonly menu: Omit<MenuDeLaCartaOnline, 'partes' | 'en'>;
  readonly partes: readonly {
    readonly id: string;
    readonly nombre: string;
    readonly platos: readonly {
      readonly id: string;
      readonly nombre: string;
      readonly suplementoCentimos: number;
    }[];
  }[];
}

/** Los menús del día que se sirven hoy, con sus platos por partes (si el local sirve menús). */
async function losMenusDeHoy(
  contexto: Contexto,
  localId: string,
  hoy: FechaOperativa,
): Promise<readonly MenuDeHoy[]> {
  const sirve = await contexto.sql<{ sirve: boolean }[]>`
    select sirve_menus as sirve from estook.local where id = ${localId}::uuid
  `;
  if (sirve[0]?.sirve !== true) return [];
  const dia = diaDeLaSemana(hoy);
  const deHoy = (await losMenusDelLocal(contexto, localId)).filter(
    (m) => m.clase === 'del_dia' && m.diasQueSeSirve.includes(dia),
  );
  if (deHoy.length === 0) return [];
  const [secciones, platosDeCadaUno] = await Promise.all([
    lasSeccionesDeLosMenus(
      contexto,
      deHoy.map((m) => m.id),
    ),
    Promise.all(deHoy.map((m) => losPlatosDelDia(contexto, m.id, hoy))),
  ]);
  return deHoy.map((m, i) => {
    const platos = platosDeCadaUno[i] ?? [];
    return {
      menu: {
        id: m.id,
        nombre: m.nombre,
        precioCentimos: m.precioCentimos,
        entraPan: m.entraPan,
        entraCafe: m.entraCafe,
      },
      partes: secciones
        .filter((s) => s.menuId === m.id)
        .map((s) => ({
          id: s.id,
          nombre: s.nombre,
          platos: platos
            .filter((p) => p.seccionId === s.id)
            .map((p) => ({
              id: p.platoId,
              nombre: p.nombre,
              suplementoCentimos: p.suplementoCentimos,
            })),
        }))
        .filter((s) => s.platos.length > 0),
    };
  });
}

export interface LaCartaLeida {
  readonly entera: LaCartaOnlineEntera;
  /** Lo que se le puede pedir a Fogón que traduzca, y lo que ya está traducido. */
  readonly textos: readonly TextoParaTraducir[];
  readonly traducciones: ReadonlyMap<string, FilaDeTraduccion>;
}

/**
 * **La carta entera del local**, con lo que puede leer quien pregunta: la de la sesión en Carta online,
 * o `comoSiFuera` en la carta pública. Solo lo que está en la carta y activo.
 */
export async function laCartaEntera(
  contexto: Contexto,
  localId: string,
  local: ElLocalDeLaCartaOnline,
  paginas: readonly string[],
): Promise<LaCartaLeida> {
  // El menú de la jornada, el mismo que se sirve en la sala: a la una, el de anoche (0216).
  const hoy = await hoyEnElLocal(contexto, localId);
  const [todos, secciones, veces] = await Promise.all([
    losPlatos(contexto, localId),
    contexto.sql<FilaDeSeccion[]>`
      select s.id::text as id, s.nombre, s.color, s.icono,
             to_jsonb(s) ->> 'categoria_fiscal' as para_hacienda
        from estook.seccion_de_carta s
       where s.local_id = ${localId}::uuid
       order by s.orden, s.nombre
    `,
    loQueSePide(contexto, localId),
  ]);
  const menusDeHoy = await losMenusDeHoy(contexto, localId, hoy);
  const enLaCarta = todos.filter((p) => p.activo && p.enLaCarta && p.seccionId !== null);
  const masPedidos = losMasPedidos(enLaCarta, veces);

  const porId = new Map(todos.map((p) => [p.id, p]));
  const partes = menusDeHoy.flatMap((m) => m.partes);
  const delMenu = partes.flatMap((s) => s.platos.flatMap((p) => porId.get(p.id) ?? []));
  const textos: TextoParaTraducir[] = [
    ...secciones.map((s) => ({
      entidad: 'seccion_de_carta' as const,
      entidadId: s.id,
      campo: 'nombre' as const,
      texto: s.nombre,
    })),
    ...menusDeHoy.map((m) => ({
      entidad: 'menu' as const,
      entidadId: m.menu.id,
      campo: 'nombre' as const,
      texto: m.menu.nombre,
    })),
    ...partes.map((s) => ({
      entidad: 'seccion_de_menu' as const,
      entidadId: s.id,
      campo: 'nombre' as const,
      texto: s.nombre,
    })),
    ...[...new Map([...enLaCarta, ...delMenu].map((p) => [p.id, p])).values()].flatMap((p) => [
      { entidad: 'plato' as const, entidadId: p.id, campo: 'nombre' as const, texto: p.nombre },
      ...(p.descripcion === null || p.descripcion.trim() === ''
        ? []
        : [
            {
              entidad: 'plato' as const,
              entidadId: p.id,
              campo: 'descripcion' as const,
              texto: p.descripcion,
            },
          ]),
    ]),
  ];
  const traducciones = await lasTraducciones(contexto, [
    ...new Set(textos.map((t) => t.entidadId)),
  ]);

  const enIngles = (entidad: string, id: string) =>
    traducciones.get(claveDelTexto({ entidad, entidadId: id, campo: 'nombre' }))?.texto ?? null;
  const comoPlato = (p: UnPlato): PlatoDeLaCartaOnline => ({
    id: p.id,
    nombre: p.nombre,
    descripcion: p.descripcion,
    precioCentimos: p.precioCentimos,
    foto: p.foto,
    miniatura: p.miniatura,
    alergenos: losAlergenosJuntos(p.alergenos, p.alergenosDeLaReceta),
    distintivos: p.distintivos.filter(esUnDistintivo),
    picante: p.picante,
    recomendado: p.recomendado,
    masPedido: masPedidos.has(p.id),
    agotado: p.agotado !== null,
    producto:
      p.vinculadoA === null
        ? null
        : {
            id: p.vinculadoA.id,
            nombre: p.vinculadoA.nombre,
            // Una unidad entera del producto (la botella); con ración («150 ml»), una parte.
            entero: p.vinculadoA.racion === null,
          },
    en: elIngles(traducciones, 'plato', p.id),
  });

  // Primero la comida y después los tipos de Bebidas, cada uno en el orden de la carta.
  // Es de beber si lo dice la sección; si no lo dice, si lo son la mayoría de sus platos (lo que
  // propone Estook para Hacienda): «Cervezas» recién creada ya va con las bebidas.
  const comoSeccion = (s: FilaDeSeccion): SeccionDeLaCartaOnline => {
    const seVe = comoSeVeLaSeccion(s);
    const suyos = enLaCarta.filter((p) => p.seccionId === s.id);
    const deBeber = suyos.filter((p) => esUnTipoDeBebida(p.paraHacienda.categoria)).length;
    return {
      id: s.id,
      nombre: s.nombre,
      en: enIngles('seccion_de_carta', s.id),
      esBebida:
        s.para_hacienda === null
          ? suyos.length > 0 && deBeber * 2 > suyos.length
          : esUnTipoDeBebida(s.para_hacienda),
      icono: seVe.icono,
      color: seVe.color,
      platos: suyos.map(comoPlato),
    };
  };
  const todasLasSecciones = secciones.map(comoSeccion).filter((s) => s.platos.length > 0);
  const menus: MenuDeLaCartaOnline[] = menusDeHoy.map((m) => ({
    ...m.menu,
    en: enIngles('menu', m.menu.id),
    partes: m.partes.map((parte) => ({
      nombre: parte.nombre,
      en: enIngles('seccion_de_menu', parte.id),
      platos: parte.platos.map((p) => ({
        nombre: p.nombre,
        en: enIngles('plato', p.id),
        suplementoCentimos: p.suplementoCentimos,
        agotado: porId.get(p.id)?.agotado != null,
      })),
    })),
  }));

  return {
    entera: {
      local,
      secciones: [
        ...todasLasSecciones.filter((s) => !s.esBebida),
        ...todasLasSecciones.filter((s) => s.esBebida),
      ],
      menus,
      paginas,
    },
    textos,
    traducciones,
  };
}

// ═══ La carta pública, sin sesión ═══════════════════════════════════════════

/** El local de una dirección de la carta, activo; nulo si no hay. Como el sistema. */
export async function elLocalDeLaDireccion(
  contexto: Contexto,
  direccion: string,
): Promise<{ readonly id: string; readonly organizacionId: string } | null> {
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ id: string; organizacion_id: string }[]>`
      select id::text as id, organizacion_id::text as organizacion_id
        from estook.local
       where direccion_de_la_carta = ${direccion.toLowerCase()} and activo
    `,
  );
  const f = filas[0];
  return f === undefined ? null : { id: f.id, organizacionId: f.organizacion_id };
}

/** Quien lleva la carta del local, el de más alcance: como él se lee la carta pública. */
async function quienLeeLaCarta(contexto: Contexto, localId: string): Promise<string | null> {
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ persona_id: string }[]>`
      select q.persona_id::text as persona_id
        from estook.quien_recibe(${localId}::uuid, array['app.carta']) q
       order by q.amplitud desc, q.persona_id
       limit 1
    `,
  );
  return filas[0]?.persona_id ?? null;
}

/**
 * Lee algo de la carta **como quien la lleva**, sin sesión. Si no hay nadie, o falla, nulo: la carta
 * pública enseña entonces lo de siempre, y el fallo se apunta. Nunca se rompe la página del QR.
 */
export async function comoQuienLlevaLaCarta<T>(
  contexto: Contexto,
  local: { readonly id: string; readonly organizacionId: string },
  hacer: (suyo: Contexto) => Promise<T>,
): Promise<T | null> {
  const persona = await quienLeeLaCarta(contexto, local.id);
  if (persona === null) return null;
  try {
    return await enUnPuntoDeGuardado(contexto, (aparte) =>
      comoSiFuera(
        aparte,
        { personaId: persona, organizacionId: local.organizacionId, localId: local.id },
        hacer,
      ),
    );
  } catch (fallo) {
    await apuntarUnFallo(fallo, {
      mensaje: 'la carta online no se ha podido leer',
      correlacionId: contexto.correlacionId,
    });
    return null;
  }
}

/** Los platos agotados ahora de un local: lo que la carta pública pregunta cada poco. */
export async function losAgotadosDeAhora(
  contexto: Contexto,
  localId: string,
): Promise<readonly string[]> {
  const filas = await contexto.sql<{ plato_id: string }[]>`
    select a.plato_id::text as plato_id
      from estook.plato_agotado a
     where a.local_id = ${localId}::uuid
       and a.hasta > ${contexto.ahora.toISOString()}::timestamptz
     order by a.plato_id
  `;
  return filas.map((f) => f.plato_id);
}

// ═══ Las páginas de la carta subida ═════════════════════════════════════════

/**
 * Las páginas, firmadas **de una tanda** (0046): una carta de seis páginas no son seis viajes al
 * almacén. La que no se haya podido firmar no sale.
 */
export async function firmarLasPaginas(
  contexto: Contexto,
  claves: readonly string[],
): Promise<readonly string[]> {
  if (claves.length === 0 || contexto.almacen === null) return [];
  const enlaces = await firmarLasFotos(contexto, claves, SEGUNDOS_DEL_ENLACE_DE_LA_CARTA);
  return claves.flatMap((clave) => {
    const enlace = enlaces.get(clave);
    return enlace === undefined ? [] : [enlace];
  });
}

// ═══ Lo que falta por traducir ══════════════════════════════════════════════

export function lasGuardadas(
  traducciones: ReadonlyMap<string, FilaDeTraduccion>,
): ReadonlyMap<string, TraduccionGuardada> {
  return new Map(
    [...traducciones].map(([clave, t]) => [
      clave,
      { delTexto: t.del_texto, corregida: !t.propuesta_por_ia },
    ]),
  );
}

export type { FilaDeTraduccion };
