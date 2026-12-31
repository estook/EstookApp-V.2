import {
  ALERGENOS,
  NOMBRE_DEL_ALERGENO,
  esAlergeno,
  abreAlgunDia,
  elHorarioDeGoogle,
  elHorarioEnCorto,
  elTipoDeLaLinea,
  loQueTeQueda,
  losCambios,
  precioEnLaPlataforma,
  type CambioEnLaPlataforma,
  type CategoriaFiscal,
  type HorarioDeLaSemana,
  type LaReglaDelPrecio,
  type LosTiposDelLocal,
  type PlatoSubido,
  type TramoDelHorario,
} from '@estook/dominio';
import { apuntarUnFallo } from '../infraestructura/fallos.ts';
import {
  laCartaConOtroHorario,
  laCartaParaUber,
  lasFotosDeLaCarta,
  type GrupoParaSubir,
  type PlatoParaSubir,
} from '../infraestructura/uber-la-carta.ts';
import { UberNoContesta, UberNoLoAcepta } from '../infraestructura/uber.ts';
import { losPlatos, lasFotosDelAlmacen } from './consultas/mi-carta.ts';
import { FalloDeAplicacion, type Contexto } from './contrato.ts';
import { hayPedidosOnlineEnLaBase } from './el-envase.ts';
import { losTiposDeHoy } from './el-iva-del-cobro.ts';
import { comoLista } from './listas.ts';
import { losGruposDeLosPlatos, type GrupoLeido } from './opciones.ts';
import { enNombreDelSistema } from './pago.ts';
import {
  CANAL_DE_UBER,
  hayCartaEnUberEnLaBase,
  laCartaEnUberGuardada,
  type LaCartaEnUberGuardada,
} from './la-carta-en-uber-guardada.ts';
import { elTokenDeEstook, laTiendaDeUber, loQueDiceUber } from './uber-eats.ts';

/**
 * **La carta en Uber Eats** (M29 · 2; decisión 0190, apartados 4 y 8; la 0192). Lo de la base y de
 * Uber; lo que no depende de ellos, en `@estook/dominio` (`la-carta-en-las-plataformas.ts`), y la
 * forma de lo que se sube, en `infraestructura/uber-la-carta.ts`.
 *
 *   · **La lista** de Carta online › Uber Eats: cada plato con su interruptor, su precio en Uber (el
 *     fijo o el de la regla), lo que te queda, su IVA de llevar y cómo está (Subido, Sin subir,
 *     Agotado, Fuera).
 *   · **Subir**: la carta entera de una vez, cuando se pulsa. Se guarda lo que se subió de cada plato
 *     para saber qué cambia la vez siguiente.
 *   · **Lo agotado**, al momento: al marcarlo, al quitarlo y, si Uber no contestó, en el reloj.
 *
 * **La API va antes que la migración** (lección 225): sin la 0168, Uber Eats no sale en Carta online
 * y lo agotado no se manda.
 */

export {
  CANAL_DE_UBER,
  hayCartaEnUberEnLaBase,
  laCartaEnUberGuardada,
  loAgotadoVaSoloAUber,
  type LaCartaEnUberGuardada,
} from './la-carta-en-uber-guardada.ts';

/** Las fotos que se suben a Uber caducan en treinta días: se vuelven a firmar en cada subida. */
export const SEGUNDOS_DE_LA_FOTO_EN_UBER = 30 * 24 * 60 * 60;

/** Guarda una parte de la carta en Uber (la fila nace con lo de serie la primera vez). */
export async function guardarLaCartaEnUber(
  contexto: Contexto,
  localId: string,
  cambios: {
    readonly regla?: LaReglaDelPrecio;
    readonly horario?: { readonly deGoogle: boolean; readonly propio: HorarioDeLaSemana | null };
    readonly empezadaDe?: 'plataforma' | 'cero';
  },
): Promise<void> {
  const ahora = contexto.ahora.toISOString();
  await enNombreDelSistema(
    contexto,
    () => contexto.sql`
      insert into estook.carta_en_plataforma (local_id, canal)
      values (${localId}::uuid, ${CANAL_DE_UBER})
      on conflict (local_id, canal) do nothing
    `,
  );
  if (cambios.regla !== undefined) {
    await enNombreDelSistema(
      contexto,
      () => contexto.sql`
        update estook.carta_en_plataforma
           set subida_porcentaje = ${cambios.regla?.porcentaje ?? 0},
               redondeo_centimos = ${cambios.regla?.redondeo ?? 10}
         where local_id = ${localId}::uuid and canal = ${CANAL_DE_UBER}
      `,
    );
  }
  if (cambios.horario !== undefined) {
    const propio = cambios.horario.propio;
    await enNombreDelSistema(
      contexto,
      () => contexto.sql`
        update estook.carta_en_plataforma
           set horario_de_google = ${cambios.horario?.deGoogle ?? true},
               horario = coalesce(${propio === null ? null : JSON.stringify(propio)}::text::jsonb, horario)
         where local_id = ${localId}::uuid and canal = ${CANAL_DE_UBER}
      `,
    );
  }
  if (cambios.empezadaDe !== undefined) {
    await enNombreDelSistema(
      contexto,
      () => contexto.sql`
        update estook.carta_en_plataforma
           set empezada_en = ${ahora}::timestamptz, empezada_de = ${cambios.empezadaDe ?? 'cero'}
         where local_id = ${localId}::uuid and canal = ${CANAL_DE_UBER}
      `,
    );
  }
}

// ── El horario ─────────────────────────────────────────────────────────────────

/** El horario de Google del local, por días; nulo si no hay ficha o aún no se ha leído por tramos. */
export async function elHorarioDeGoogleDelLocal(
  contexto: Contexto,
  localId: string,
): Promise<{ readonly hayFicha: boolean; readonly semana: HorarioDeLaSemana | null }> {
  // `to_jsonb`: sin la 0168, `google_tramos` no existe y no se rompe (lección 225).
  const filas = await contexto.sql<{ google_id: string | null; tramos: unknown }[]>`
    select l.google_id, to_jsonb(l) -> 'google_tramos' as tramos
      from estook.local l where l.id = ${localId}::uuid
  `;
  const f = filas[0];
  const hayFicha = (f?.google_id ?? null) !== null;
  if (!hayFicha || !Array.isArray(f?.tramos) || f.tramos.length === 0) {
    return { hayFicha, semana: null };
  }
  return { hayFicha, semana: elHorarioDeGoogle(f.tramos as TramoDelHorario[]) };
}

export interface ElHorarioEnUber {
  /** «Usar el horario de Google»: encendido, los días no se tocan. */
  readonly deGoogle: boolean;
  /** Si el local está en Google (sin ficha, el interruptor no se puede encender). */
  readonly hayGoogle: boolean;
  /** El de Google, por días; nulo sin ficha o sin leer aún. */
  readonly google: HorarioDeLaSemana | null;
  /** El que se puso a mano. */
  readonly propio: HorarioDeLaSemana | null;
  /** El que vale y sube con la carta. */
  readonly vale: HorarioDeLaSemana | null;
  /** En corto, para la fila plegada. */
  readonly enCorto: readonly string[];
  /**
   * Si el que vale es el que tiene Uber (0199, parte 2): `al_dia`; `sin_subir`, guardado en Estook y
   * todavía no en Uber; `sin_carta`, aún no se ha subido la carta y va con la primera.
   */
  readonly enUber: 'al_dia' | 'sin_subir' | 'sin_carta';
}

export function elHorarioQueVale(
  guardada: LaCartaEnUberGuardada,
  google: { readonly hayFicha: boolean; readonly semana: HorarioDeLaSemana | null },
): ElHorarioEnUber {
  const deGoogle = guardada.horarioDeGoogle && google.hayFicha;
  const vale = deGoogle ? google.semana : guardada.horario;
  return {
    deGoogle,
    hayGoogle: google.hayFicha,
    google: google.semana,
    propio: guardada.horario,
    vale,
    enCorto: vale === null ? ['Sin poner'] : elHorarioEnCorto(vale),
    enUber:
      guardada.subidaEn === null
        ? 'sin_carta'
        : JSON.stringify(vale) === JSON.stringify(guardada.horarioSubido)
          ? 'al_dia'
          : 'sin_subir',
  };
}

export async function elHorarioEnUber(
  contexto: Contexto,
  localId: string,
): Promise<ElHorarioEnUber | null> {
  if (!(await hayCartaEnUberEnLaBase(contexto))) return null;
  const [guardada, google] = await Promise.all([
    laCartaEnUberGuardada(contexto, localId),
    elHorarioDeGoogleDelLocal(contexto, localId),
  ]);
  return elHorarioQueVale(guardada, google);
}

// ── Los platos en Uber ─────────────────────────────────────────────────────────

export type ComoEstaEnUber = 'subido' | 'sin_subir' | 'agotado' | 'fuera' | 'sin_precio';

export interface PlatoEnUber {
  readonly id: string;
  readonly nombre: string;
  /** Para cambiar su precio fijo con `cambiar_plato`. */
  readonly version: number;
  readonly seccionId: string | null;
  readonly precioSala: number | null;
  /** El precio escrito a mano para Uber (en naranja); nulo, vale la regla. */
  readonly precioAMano: number | null;
  readonly precio: number | null;
  readonly aMano: boolean;
  readonly teQueda: number | null;
  /** El IVA de llevar, en %. */
  readonly iva: number | null;
  readonly categoria: string;
  readonly va: boolean;
  readonly como: ComoEstaEnUber;
  readonly miniatura: string | null;
  readonly conFoto: boolean;
  /** La foto grande, firmada: la pantalla mide si llega a los 320 px que pide Uber. */
  readonly foto: string | null;
  readonly alergenos: readonly string[];
  readonly opciones: number;
  readonly alcohol: boolean;
  /** Hasta cuándo está agotado (ISO); `sin_fecha`; nulo si se vende. */
  readonly agotado: string | null;
}

export interface SeccionEnUber {
  readonly id: string;
  readonly nombre: string;
  readonly platos: readonly PlatoEnUber[];
}

/** Lo que hace falta para pintar la lista y para subirla. */
interface LaCartaPreparada {
  readonly guardada: LaCartaEnUberGuardada;
  readonly horario: ElHorarioEnUber;
  readonly comision: number | null;
  /** El envase de Uber, en céntimos: lo paga el local y sale de «te quedan». */
  readonly envase: number | null;
  readonly secciones: readonly SeccionEnUber[];
  readonly cambios: readonly CambioEnLaPlataforma[];
  /** Para subir: cada plato que va, con lo que se manda de él. */
  readonly paraSubir: readonly {
    readonly seccion: { readonly id: string; readonly nombre: string };
    readonly plato: PlatoParaSubir;
    readonly subido: PlatoSubido;
  }[];
  readonly grupos: readonly GrupoParaSubir[];
  /** Todos los platos que tienen fila o la tendrán: para apuntar lo subido de cada uno. */
  readonly todos: readonly { readonly id: string; readonly subido: PlatoSubido | null }[];
}

function sinFirma(enlace: string | null): string | null {
  return enlace === null ? null : (enlace.split('?')[0] ?? null);
}

/**
 * La comisión de Uber del local (la puesta en Integraciones o, sin ponerla, la habitual) y su envase:
 * los dos salen de «te quedan», igual que en la ficha del plato.
 */
async function laComisionDeUber(
  contexto: Contexto,
  localId: string,
): Promise<{ readonly comision: number | null; readonly envase: number | null }> {
  const filas = await contexto.sql<{ comision: string | null; envase: number | null }[]>`
    select comision_porcentaje::text as comision, envase_centimos::int as envase
      from estook.canal_de_venta_del_local
     where local_id = ${localId}::uuid and canal = 'uber_eats'
  `;
  const f = filas[0];
  if (f === undefined) return { comision: 30, envase: null };
  return { comision: f.comision === null ? null : Number(f.comision), envase: f.envase };
}

export async function prepararLaCarta(
  contexto: Contexto,
  localId: string,
): Promise<LaCartaPreparada> {
  const [guardada, google, { comision, envase }, platos, secciones, filas, tipos, gruposDe] =
    await Promise.all([
      laCartaEnUberGuardada(contexto, localId),
      elHorarioDeGoogleDelLocal(contexto, localId),
      laComisionDeUber(contexto, localId),
      losPlatos(contexto, localId),
      contexto.sql<{ id: string; nombre: string }[]>`
        select id::text as id, nombre from estook.seccion_de_carta
         where local_id = ${localId}::uuid
         order by orden, nombre
      `,
      enNombreDelSistema(
        contexto,
        () => contexto.sql<{ plato_id: string; va: boolean; subido: PlatoSubido | null }[]>`
          select plato_id::text as plato_id, va, subido from estook.plato_en_plataforma
           where local_id = ${localId}::uuid and canal = ${CANAL_DE_UBER}
        `,
      ),
      losTiposDeHoy(contexto, localId),
      losGruposDeLosPlatos(contexto, localId),
    ]);
  const horario = elHorarioQueVale(guardada, google);
  const soloLoMarcado = await hayPedidosOnlineEnLaBase(contexto);
  const deCadaPlato = new Map(filas.map((f) => [f.plato_id, f]));
  const elIva = (t: LosTiposDelLocal | null, categoria: CategoriaFiscal) =>
    t === null ? null : elTipoDeLaLinea(t, 'para_llevar', categoria);

  const enLaCarta = platos.filter((p) => p.activo && p.enLaCarta);
  const lista: {
    seccion: { id: string; nombre: string };
    plato: PlatoEnUber;
    paraSubir: PlatoParaSubir | null;
    subido: PlatoSubido | null;
  }[] = [];
  for (const p of enLaCarta) {
    const fila = deCadaPlato.get(p.id);
    // Sin fila no va, desde la 0215: nada sale a la venta solo. Antes de ella, sin fila iba (la 0192).
    const va = fila?.va ?? !soloLoMarcado;
    const precioAMano = p.precios[CANAL_DE_UBER] ?? null;
    const { centimos: precio, aMano } = precioEnLaPlataforma(
      p.precioCentimos,
      precioAMano,
      guardada.regla,
    );
    const ivaFraccion = elIva(tipos, p.paraHacienda.categoria);
    const codigos = [...new Set([...p.alergenos, ...p.alergenosDeLaReceta])].filter(esAlergeno);
    const alergenos = ALERGENOS.filter((a) => codigos.includes(a)).map(
      (a) => NOMBRE_DEL_ALERGENO[a],
    );
    const grupos = gruposDe.get(p.id) ?? [];
    const alcohol = p.paraHacienda.categoria === 'bebida_alcoholica';
    const agotado = p.agotado === null ? null : (p.agotado.hasta ?? 'sin_fecha');
    const seccion = secciones.find((s) => s.id === p.seccionId) ?? {
      id: 'sin-seccion',
      nombre: 'Sin sección',
    };
    const paraSubir: PlatoParaSubir | null =
      !va || precio === null
        ? null
        : {
            id: p.id,
            nombre: p.nombre,
            descripcion: p.descripcion,
            precio,
            iva: ivaFraccion,
            foto: p.foto,
            alergenos,
            vegano: p.distintivos.includes('vegano'),
            vegetariano: p.distintivos.includes('vegetariano'),
            alcohol,
            grupos: grupos.map((g) => g.id),
            agotadoHasta:
              agotado === null
                ? null
                : agotado === 'sin_fecha'
                  ? new Date(Number.POSITIVE_INFINITY)
                  : new Date(agotado),
          };
    const subido: PlatoSubido | null =
      paraSubir === null
        ? null
        : {
            nombre: p.nombre,
            precio: paraSubir.precio,
            iva: ivaFraccion ?? 0,
            huella: JSON.stringify({
              d: p.descripcion,
              f: sinFirma(p.foto),
              a: alergenos,
              v: p.distintivos,
              al: alcohol,
              s: seccion.nombre,
              g: grupos.map((g) => [
                g.id,
                g.nombre,
                g.minimo,
                g.maximo,
                g.opciones.map((o) => [o.id, o.nombre, o.precioCentimos]),
              ]),
            }),
          };
    const antes = fila?.subido ?? null;
    const igual =
      subido !== null &&
      antes !== null &&
      antes.nombre === subido.nombre &&
      antes.precio === subido.precio &&
      antes.iva === subido.iva &&
      antes.huella === subido.huella;
    const como: ComoEstaEnUber = !va
      ? 'fuera'
      : precio === null
        ? 'sin_precio'
        : agotado !== null
          ? 'agotado'
          : igual
            ? 'subido'
            : 'sin_subir';
    lista.push({
      seccion,
      paraSubir,
      subido,
      plato: {
        id: p.id,
        nombre: p.nombre,
        version: p.version,
        seccionId: p.seccionId,
        precioSala: p.precioCentimos,
        precioAMano,
        precio: va ? precio : null,
        aMano: va && aMano,
        teQueda: va && precio !== null ? loQueTeQueda(precio, comision, envase) : null,
        iva: ivaFraccion === null ? null : Number((ivaFraccion * 100).toFixed(2)),
        categoria: p.paraHacienda.categoria,
        va,
        como,
        miniatura: p.miniatura,
        conFoto: p.foto !== null,
        foto: p.foto,
        alergenos,
        opciones: grupos.reduce((n, g) => n + g.opciones.length, 0),
        alcohol,
        agotado,
      },
    });
  }

  const ordenadas = [...secciones, { id: 'sin-seccion', nombre: 'Sin sección' }]
    .map((s) => ({
      id: s.id,
      nombre: s.nombre,
      platos: lista.filter((l) => l.seccion.id === s.id).map((l) => l.plato),
    }))
    .filter((s) => s.platos.length > 0);

  // Los grupos que preguntan los platos que van, con el IVA más alto de los platos que los usan.
  const van = lista.filter((l) => l.paraSubir !== null);
  const gruposUsados = new Map<string, { grupo: GrupoLeido; iva: number | null }>();
  for (const l of van) {
    for (const g of gruposDe.get(l.plato.id) ?? []) {
      const iva = l.paraSubir?.iva ?? null;
      const ya = gruposUsados.get(g.id);
      gruposUsados.set(g.id, {
        grupo: g,
        iva: ya === undefined ? iva : iva === null ? ya.iva : Math.max(ya.iva ?? 0, iva),
      });
    }
  }
  const grupos: GrupoParaSubir[] = [...gruposUsados.values()].map(({ grupo, iva }) => ({
    id: grupo.id,
    nombre: grupo.nombre,
    minimo: grupo.minimo,
    maximo: grupo.maximo,
    opciones: grupo.opciones.map((o) => ({
      id: o.id,
      nombre: o.nombre,
      // La regla del precio vale también para lo que suma una opción; las que restan no van.
      precio:
        o.precioCentimos <= 0
          ? o.precioCentimos
          : (precioEnLaPlataforma(o.precioCentimos, null, guardada.regla).centimos ?? 0),
      iva,
    })),
  }));

  // Qué cambia: los de la carta y los que se subieron y ya no están en ella (archivados).
  const enLista = new Set(lista.map((l) => l.plato.id));
  const comparar = [
    ...lista.map((l) => ({
      platoId: l.plato.id,
      ahora: l.subido,
      subido: deCadaPlato.get(l.plato.id)?.subido ?? null,
    })),
    ...filas
      .filter((f) => !enLista.has(f.plato_id) && f.subido !== null)
      .map((f) => ({ platoId: f.plato_id, ahora: null, subido: f.subido })),
  ];
  const horarioCambia = horario.enUber === 'sin_subir';

  return {
    guardada,
    horario,
    comision,
    envase,
    secciones: ordenadas,
    cambios: losCambios(comparar, horarioCambia),
    paraSubir: van.flatMap((l) =>
      l.paraSubir === null || l.subido === null
        ? []
        : [{ seccion: l.seccion, plato: l.paraSubir, subido: l.subido }],
    ),
    grupos,
    todos: comparar.map((c) => ({ id: c.platoId, subido: c.ahora })),
  };
}

// ── Subir ──────────────────────────────────────────────────────────────────────

/** Lo que dice Uber cuando no deja subir, en cristiano y con su código (0189). */
function siUberNoDeja(contexto: Contexto, fallo: unknown, que: string): never {
  if (fallo instanceof UberNoContesta || fallo instanceof UberNoLoAcepta) {
    void apuntarUnFallo(fallo, {
      mensaje: `Uber no ha dejado ${que}`,
      correlacionId: contexto.correlacionId,
    });
  }
  if (fallo instanceof UberNoContesta) {
    throw new FalloDeAplicacion('uber_no_contesta', {
      porque: `Uber no ha contestado. Vuelve a probar en un minuto.`,
    });
  }
  if (fallo instanceof UberNoLoAcepta) {
    throw new FalloDeAplicacion('uber_no_acepta', {
      porque: `Uber no deja ${que} ${loQueDiceUber(fallo)}.`,
      ...(fallo.codigo === null ? {} : { codigoDeUber: fallo.codigo }),
    });
  }
  throw fallo;
}

export { siUberNoDeja };

/**
 * **De una en una**: dos subidas a la vez del mismo local (la carta desde Estook y el horario desde
 * la caja) se pisarían, porque Uber sustituye la carta entera. Se coge antes de escribir nada.
 */
export async function unaSubidaCadaVez(contexto: Contexto, localId: string): Promise<void> {
  await contexto.sql`select pg_advisory_xact_lock(hashtextextended(${`uber:${localId}`}, 0))`;
}

export async function subirLaCartaAUber(
  contexto: Contexto,
  localId: string,
): Promise<{ readonly platos: number; readonly cambios: number }> {
  const uber = contexto.uber ?? null;
  const tienda = await laTiendaDeUber(contexto, localId);
  if (uber === null || tienda === null) {
    throw new FalloDeAplicacion('no_existe', {
      porque: 'Uber Eats no está conectado: conéctalo en Estook TPV › Ajustes › Integraciones.',
    });
  }
  await unaSubidaCadaVez(contexto, localId);
  const carta = await prepararLaCarta(contexto, localId);
  const horario = carta.horario.vale;
  if (horario === null || !abreAlgunDia(horario)) {
    throw new FalloDeAplicacion('faltan_datos', {
      porque:
        'Uber no abre sin horario: ponlo en Estook TPV › Ajustes › Integraciones › Horario en Uber.',
    });
  }
  if (carta.paraSubir.length === 0) {
    throw new FalloDeAplicacion('faltan_datos', {
      porque: 'No hay ningún plato para Uber: enciende alguno, con su precio.',
    });
  }

  // Las fotos, firmadas para treinta días: Uber las lee después de subir.
  const ids = carta.paraSubir.map((p) => p.plato.id);
  const [propias, delAlmacen, local] = await Promise.all([
    contexto.sql<{ id: string; foto_clave: string | null }[]>`
      select id::text as id, foto_clave from estook.plato
       where local_id = ${localId}::uuid and id = any (${comoLista(ids)}::text::uuid[])
    `,
    lasFotosDelAlmacen(contexto, localId, ids),
    contexto.sql<{ nombre: string }[]>`select nombre from estook.local where id = ${localId}::uuid`,
  ]);
  const claveDe = new Map(
    propias.map((p) => [p.id, p.foto_clave ?? delAlmacen.get(p.id)?.foto_clave ?? null]),
  );
  const claves = [...new Set([...claveDe.values()].filter((c): c is string => c !== null))];
  let firmadas: ReadonlyMap<string, string> = new Map();
  if (claves.length > 0 && contexto.almacen !== null) {
    try {
      firmadas = await contexto.almacen.enlaces(claves, SEGUNDOS_DE_LA_FOTO_EN_UBER);
    } catch {
      // Sin fotos se sube igual: Uber enseña el plato sin ella.
    }
  }
  const secciones = new Map<string, { id: string; nombre: string; platos: PlatoParaSubir[] }>();
  for (const { seccion, plato } of carta.paraSubir) {
    const clave = claveDe.get(plato.id) ?? null;
    const foto = clave === null ? null : (firmadas.get(clave) ?? null);
    const suya = secciones.get(seccion.id) ?? { ...seccion, platos: [] };
    suya.platos.push({ ...plato, foto });
    secciones.set(seccion.id, suya);
  }
  const json = laCartaParaUber({
    titulo: local[0]?.nombre ?? tienda.nombre,
    horario,
    secciones: [...secciones.values()],
    grupos: carta.grupos,
    ahora: contexto.ahora,
  });

  const token = await elTokenDeEstook(contexto, uber);
  try {
    await uber.subirLaCarta(token, tienda.tiendaId, json);
  } catch (fallo) {
    siUberNoDeja(contexto, fallo, 'subir la carta');
  }

  // Lo subido de cada plato, y lo agotado que va dentro de la carta.
  const agotadoDe = new Map(
    carta.paraSubir.map((p) => [
      p.plato.id,
      p.plato.agotadoHasta === null
        ? null
        : Number.isFinite(p.plato.agotadoHasta.getTime())
          ? p.plato.agotadoHasta.toISOString()
          : 'infinity',
    ]),
  );
  await enNombreDelSistema(contexto, async () => {
    for (const p of carta.todos) {
      await contexto.sql`
        insert into estook.plato_en_plataforma
               (plato_id, canal, local_id, va, subido, agotado_hasta, agotado_mandado)
        values (${p.id}::uuid, ${CANAL_DE_UBER}, ${localId}::uuid, true,
                ${p.subido === null ? null : JSON.stringify(p.subido)}::text::jsonb,
                ${agotadoDe.get(p.id) ?? null}::timestamptz, ${agotadoDe.get(p.id) ?? null}::timestamptz)
        on conflict (plato_id, canal) do update
           set subido = excluded.subido, agotado_hasta = excluded.agotado_hasta,
               agotado_mandado = excluded.agotado_mandado
      `;
    }
    await contexto.sql`
      insert into estook.carta_en_plataforma (local_id, canal) values (${localId}::uuid, ${CANAL_DE_UBER})
      on conflict (local_id, canal) do nothing
    `;
    await contexto.sql`
      update estook.carta_en_plataforma
         set subida_en = ${contexto.ahora.toISOString()}::timestamptz,
             subida_por = ${contexto.personaId}::uuid,
             lo_subido = ${JSON.stringify({ horario })}::text::jsonb
       where local_id = ${localId}::uuid and canal = ${CANAL_DE_UBER}
    `;
  });
  return { platos: carta.paraSubir.length, cambios: carta.cambios.length };
}

// ── Solo el horario ────────────────────────────────────────────────────────────

/** Los platos que Uber tiene agotados porque Estook se lo dijo, tal como están ahora mismo. */
async function loMandadoComoAgotado(contexto: Contexto, localId: string) {
  return await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ plato_id: string; hasta: string | null }[]>`
      select plato_id::text as plato_id,
             case when agotado_mandado is null or agotado_mandado <= ${contexto.ahora.toISOString()}::timestamptz then null
                  when agotado_mandado = 'infinity' then 'infinity'
                  else to_char(agotado_mandado at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') end as hasta
        from estook.plato_en_plataforma
       where local_id = ${localId}::uuid and canal = ${CANAL_DE_UBER} and subido is not null
    `,
  );
}

/**
 * **El horario, a Uber, y nada más de la carta** (0199, parte 2). Se lee la carta que hay en Uber, se
 * le cambia el horario y se le devuelve (`laCartaConOtroHorario`): lo que esté sin subir en Estook
 * sigue sin subir, y quién y cuándo subió la carta no cambia.
 *
 * Devuelve **por qué no ha llegado**, o nulo si Uber ya lo tiene. No lanza si es Uber quien falla: lo
 * guardado en Estook se queda guardado.
 */
export async function subirElHorarioAUber(
  contexto: Contexto,
  localId: string,
): Promise<string | null> {
  const uber = contexto.uber ?? null;
  const tienda = await laTiendaDeUber(contexto, localId);
  const horario = await elHorarioEnUber(contexto, localId);
  if (uber === null || tienda === null || horario?.enUber !== 'sin_subir') return null;
  if (horario.vale === null) return 'Google todavía no nos ha dado tu horario.';
  if (!abreAlgunDia(horario.vale)) return 'No hay ningún día abierto: Uber no abre sin horario.';

  const antes = await loMandadoComoAgotado(contexto, localId);
  try {
    const token = await elTokenDeEstook(contexto, uber);
    const laSuya = await uber.leerLaCartaEntera(token, tienda.tiendaId);
    const claves = lasFotosDeLaCarta(laSuya, localId);
    let fotos: ReadonlyMap<string, string> = new Map();
    if (claves.length > 0 && contexto.almacen !== null) {
      try {
        fotos = await contexto.almacen.enlaces(claves, SEGUNDOS_DE_LA_FOTO_EN_UBER);
      } catch {
        // Sin firmar de nuevo, se quedan con el enlace que ya tenían.
      }
    }
    const carta = laCartaConOtroHorario({
      carta: laSuya,
      horario: horario.vale,
      localId,
      fotos,
      agotados: new Map(
        antes.flatMap((p) =>
          p.hasta === null
            ? []
            : [
                [
                  p.plato_id,
                  p.hasta === 'infinity' ? new Date(Number.POSITIVE_INFINITY) : new Date(p.hasta),
                ] as const,
              ],
        ),
      ),
      ahora: contexto.ahora,
    });
    if (carta === null) return 'La carta que hay en Uber no es la que subió Estook.';
    await uber.subirLaCarta(token, tienda.tiendaId, carta);
  } catch (fallo) {
    if (fallo instanceof FalloDeAplicacion) return elPorque(fallo);
    try {
      siUberNoDeja(contexto, fallo, 'cambiar el horario');
    } catch (dicho) {
      if (dicho instanceof FalloDeAplicacion) return elPorque(dicho);
      throw dicho;
    }
  }

  await enNombreDelSistema(contexto, async () => {
    await contexto.sql`
      update estook.carta_en_plataforma
         set lo_subido = coalesce(lo_subido, '{}'::jsonb)
                         || jsonb_build_object('horario', ${JSON.stringify(horario.vale)}::text::jsonb)
       where local_id = ${localId}::uuid and canal = ${CANAL_DE_UBER}
    `;
    // Lo que se agotó (o volvió) mientras Uber contestaba: la carta que se le ha devuelto no lo sabía.
    // Se apunta lo que de verdad tiene, y lo que falta se le dice ahora mismo.
    for (const p of antes) {
      await contexto.sql`
        update estook.plato_en_plataforma set agotado_mandado = ${p.hasta}::timestamptz
         where plato_id = ${p.plato_id}::uuid and canal = ${CANAL_DE_UBER}
           and agotado_mandado is distinct from ${p.hasta}::timestamptz
      `;
    }
  });
  await mandarLoAgotadoAUber(contexto, localId);
  return null;
}

function elPorque(fallo: FalloDeAplicacion): string {
  const porque = fallo.detalle?.['porque'];
  return typeof porque === 'string' ? porque : 'Uber no ha contestado.';
}

// ── Lo agotado, al momento ─────────────────────────────────────────────────────

/**
 * **Lo agotado en Estook, copiado a la fila de Uber del plato** al marcarlo o quitarlo (`hasta`
 * nulo: ya hay). El reloj trabaja como el sistema y no lee `plato_agotado`, que es de los del local:
 * con esta copia sabe qué falta por decirle a Uber.
 */
export async function apuntarLoAgotadoParaUber(
  contexto: Contexto,
  platoId: string,
  hasta: string | null,
): Promise<void> {
  if (!(await hayCartaEnUberEnLaBase(contexto))) return;
  await enNombreDelSistema(
    contexto,
    () => contexto.sql`
      update estook.plato_en_plataforma set agotado_hasta = ${hasta}::timestamptz
       where plato_id = ${platoId}::uuid and canal = ${CANAL_DE_UBER}
    `,
  );
}

/**
 * **Manda a Uber lo agotado que no sabe** (0190: «lo que agotas en Estook se agota en Uber al
 * momento»). Solo con la carta subida por Estook (si no, Uber no conoce el plato: 404). Lo que falla
 * se queda como estaba y lo vuelve a intentar el reloj; **nunca para a quien lo marca**.
 */
export async function mandarLoAgotadoAUber(
  contexto: Contexto,
  localId: string,
  soloEste: string | null = null,
): Promise<number> {
  const uber = contexto.uber ?? null;
  if (uber === null || !(await hayCartaEnUberEnLaBase(contexto))) return 0;
  const tienda = await laTiendaDeUber(contexto, localId);
  if (tienda === null) return 0;
  const ahora = contexto.ahora.toISOString();
  const pendientes = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ plato_id: string; quiero: string | null }[]>`
      with estado as (
        select pe.plato_id,
               case when pe.agotado_hasta is null or pe.agotado_hasta <= ${ahora}::timestamptz then null
                    when pe.agotado_hasta = 'infinity' then 'infinity'
                    else to_char(pe.agotado_hasta at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') end as quiero,
               case when pe.agotado_mandado is null or pe.agotado_mandado <= ${ahora}::timestamptz then null
                    when pe.agotado_mandado = 'infinity' then 'infinity'
                    else to_char(pe.agotado_mandado at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') end as mandado
          from estook.plato_en_plataforma pe
          join estook.carta_en_plataforma c
            on c.local_id = pe.local_id and c.canal = pe.canal and c.subida_en is not null
         where pe.local_id = ${localId}::uuid and pe.canal = ${CANAL_DE_UBER}
           and pe.va and pe.subido is not null
           and (${soloEste}::uuid is null or pe.plato_id = ${soloEste}::uuid)
      )
      select plato_id::text as plato_id, quiero from estado
       where quiero is distinct from mandado
    `,
  );
  if (pendientes.length === 0) return 0;
  let mandados = 0;
  let token: string;
  try {
    token = await elTokenDeEstook(contexto, uber);
  } catch (fallo) {
    await apuntarUnFallo(fallo, {
      mensaje: 'lo agotado no ha llegado a Uber',
      correlacionId: contexto.correlacionId,
    });
    return 0;
  }
  for (const p of pendientes) {
    const hasta =
      p.quiero === null
        ? null
        : p.quiero === 'infinity'
          ? new Date(Number.POSITIVE_INFINITY)
          : new Date(p.quiero);
    try {
      await uber.agotar(token, tienda.tiendaId, p.plato_id, hasta, contexto.ahora);
    } catch (fallo) {
      await apuntarUnFallo(fallo, {
        mensaje: 'lo agotado no ha llegado a Uber',
        correlacionId: contexto.correlacionId,
      });
      continue;
    }
    await enNombreDelSistema(
      contexto,
      () => contexto.sql`
        update estook.plato_en_plataforma set agotado_mandado = ${p.quiero}::timestamptz
         where plato_id = ${p.plato_id}::uuid and canal = ${CANAL_DE_UBER}
      `,
    );
    mandados += 1;
  }
  return mandados;
}

/** El reloj: lo agotado que no llegó (o que caducó) en todos los locales con la carta subida. */
export async function ponerAlDiaLoAgotadoEnUber(contexto: Contexto): Promise<number> {
  if ((contexto.uber ?? null) === null || !(await hayCartaEnUberEnLaBase(contexto))) return 0;
  const locales = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ local_id: string }[]>`
      select local_id::text as local_id from estook.carta_en_plataforma
       where canal = ${CANAL_DE_UBER} and subida_en is not null
    `,
  );
  let mandados = 0;
  for (const l of locales) mandados += await mandarLoAgotadoAUber(contexto, l.local_id);
  return mandados;
}
