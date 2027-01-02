import type { PGlite } from '@electric-sql/pglite';
import { CORTE_POR_DEFECTO, jornadaDe, masDias } from '@estook/dominio';
import { catalogo } from '../../servidor/aplicacion/catalogo.ts';
import type { Resultado } from '../../servidor/aplicacion/index.ts';

/**
 * **El barrido**: lanzar cada operación de la API contra lo de otro, con entradas que salen de su
 * propio esquema, y mirar que no se lee ni se toca nada ajeno (la auditoría del 20-oct, 0101; la
 * Auditoría 3, M2).
 *
 * Lo usan tres pruebas, cada una con su atacante:
 *
 *   · `nadie-toca-lo-de-otro-negocio`: la sesión de una persona de otra empresa
 *   · `nadie-toca-con-un-aparato`: un aparato del TPV vinculado en otra empresa, con su PIN
 *   · `nadie-toca-lo-de-otro-local`: la gerente de un local contra otro local de su misma cadena
 *
 * Lo que no detecta: lo que pase con entradas que el generador no sabe formar (fotos de verdad, Fogón
 * encendido); eso lo cubren sus pruebas propias. Lo que llega al registro de lo hecho (`auditoria`,
 * `clave_de_idempotencia`, `bandeja_de_salida`, `llamada_a_fogon`) no se vigila: guarda lo que manda
 * quien ataca, ids ajenos incluidos.
 */

/** El esquema de entrada de una operación, tal como lo declara el contrato. */
export type ZodTypeAny = (typeof catalogo.comandos)[string]['entrada'];

/** Una operación del catálogo, con lo que hace falta para lanzarla. */
export interface Operacion {
  readonly tipo: 'consulta' | 'comando';
  readonly nombre: string;
  readonly entrada: ZodTypeAny;
  readonly enElTpv?: 'tambien' | 'solo';
  readonly sinSesion?: true;
}

/**
 * Lo que rompe la sesión de quien ataca o su forma de entrar, y no aporta nada al barrido. Y la visita
 * de demostración, que entra en el restaurante de ejemplo, que aquí es la víctima.
 */
export const NO_SE_LANZA: ReadonlySet<string> = new Set([
  'salir',
  'cerrar_sesion',
  'cambiar_mi_clave',
  // Cambia el PIN de quien lo lanza (0284): el resto del barrido entra en la caja con el de antes.
  'crear_mi_pin',
  'activar_doble_factor',
  'confirmar_doble_factor',
  'exigir_doble_factor',
  'entrar',
  'entrar_en_admin',
  'entrar_con_google',
  'entrar_en_demostracion',
  'salir_de_la_demostracion',
]);

/** Todas las operaciones del catálogo, menos las de `NO_SE_LANZA`. */
export function lasOperaciones(): Operacion[] {
  const de = (tipo: Operacion['tipo'], lista: Record<string, object>): Operacion[] =>
    Object.entries(lista).map(([nombre, o]) => ({
      ...(o as Omit<Operacion, 'tipo' | 'nombre'>),
      tipo,
      nombre,
    }));
  return [...de('consulta', catalogo.consultas), ...de('comando', catalogo.comandos)].filter(
    (o) => !NO_SE_LANZA.has(o.nombre),
  );
}

// Las fechas, de hoy: con una fija, la prueba haría otra cosa cada día que pasa.
const ahora = new Date(Date.now());
export const HOY = jornadaDe(ahora, 'Europe/Madrid', CORTE_POR_DEFECTO);
export const MANANA = masDias(HOY, 1);
const LUNES = masDias(HOY, -((new Date(`${HOY}T12:00:00Z`).getUTCDay() + 6) % 7));

/**
 * Un esquema de zod 4 por dentro: `def.type` dice qué es («string», «object», «pipe»…). Lo que se añade
 * con `.min`, `.refine` o `.strict` ya no lo envuelve: va dentro del mismo esquema.
 */
type Def = Record<string, unknown> & { readonly type: string };
const elDef = (s: ZodTypeAny): Def => (s as unknown as { readonly def: Def }).def;

type Q = (t: string, p?: unknown[]) => Promise<Record<string, unknown>[]>;

/** Lo que es de la víctima: de una empresa entera, o de un solo local de una cadena. */
export interface LaVictima {
  readonly org: string;
  /** Con local, la víctima es ese local; lo de toda su empresa no cuenta (lo comparte la cadena). */
  readonly local: string;
  readonly soloElLocal: boolean;
  /** tabla -> ids de la víctima */
  readonly porTabla: ReadonlyMap<string, readonly string[]>;
  readonly ids: ReadonlySet<string>;
  /** columna X_id -> tabla a la que apunta (por las claves ajenas de la base) */
  readonly aTabla: ReadonlyMap<string, string>;
}

function valoresDeHoja(campo: string, s: ZodTypeAny, v: LaVictima | null): unknown[] {
  const def = elDef(s);
  const esId =
    /_id$|_ids$/.test(campo) ||
    [
      'personas',
      'persona',
      'productos',
      'platos',
      'mensajes',
      'miembros',
      'quien',
      'para',
    ].includes(campo);
  const tabla =
    esId && v
      ? (v.aTabla.get(campo) ??
        v.aTabla.get(campo.replace(/_ids$/, '_id')) ??
        v.aTabla.get(campo.replace(/s$/, '_id')) ??
        null)
      : null;
  const ids = (tabla && v ? v.porTabla.get(tabla) : undefined) ?? [];
  switch (def.type) {
    case 'string': {
      const cands: unknown[] = [];
      if (v) {
        cands.push(...ids.slice(0, 2));
        if (/^local/.test(campo) && esId) cands.push(v.local);
        if (/^organizacion/.test(campo) && esId && !v.soloElLocal) cands.push(v.org);
      }
      cands.push(
        LUNES,
        HOY,
        MANANA,
        ahora.toISOString(),
        '10:00',
        HOY.slice(0, 7),
        'x@ejemplo.estook.com',
        'Una prueba de la auditoria',
        'abc',
        '123456',
        '1',
        crypto.randomUUID(),
        'https://ejemplo.estook.com/a.png',
        '#E8622C',
        'es',
        '28001',
        'image/jpeg',
        'image/webp',
        'application/pdf',
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
        'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      );
      return cands;
    }
    case 'number': {
      const cands: unknown[] = [];
      if (v)
        cands.push(
          ...ids
            .filter((i) => /^\d+$/.test(i))
            .map(Number)
            .slice(0, 2),
        );
      cands.push(1, 7, 30, 0, 5, 100, 1000);
      return cands;
    }
    case 'boolean':
      return [true, false];
    case 'enum':
      return Object.values(def['entries'] as object);
    case 'literal':
      return [...(def['values'] as unknown[])];
    case 'date':
      return [ahora];
    case 'any':
    case 'unknown':
      return [{}];
    default:
      return [];
  }
}

/**
 * Una entrada que pasa el esquema, con los ids de la víctima donde el campo pide un id (o sin
 * víctima, con valores cualesquiera).
 */
export function generar(
  campo: string,
  s: ZodTypeAny,
  v: LaVictima | null,
  profundidad = 0,
): unknown {
  const def = elDef(s);
  if (profundidad > 6) return undefined;
  switch (def.type) {
    case 'optional':
    case 'nullable':
    case 'default':
    case 'prefault':
    case 'catch':
    case 'readonly':
    case 'nonoptional':
      return generar(campo, def['innerType'] as ZodTypeAny, v, profundidad + 1);
    case 'pipe': {
      // `.transform` deja el esquema delante; `preprocess`, detrás.
      const delante = def['in'] as ZodTypeAny;
      const dentro = elDef(delante).type === 'transform' ? (def['out'] as ZodTypeAny) : delante;
      for (const c of valoresDeHoja(campo, dentro, v)) if (s.safeParse(c).success) return c;
      return generar(campo, dentro, v, profundidad + 1);
    }
    case 'lazy':
      return generar(campo, (def['getter'] as () => ZodTypeAny)(), v, profundidad + 1);
    case 'object': {
      const forma = def['shape'] as Record<string, ZodTypeAny>;
      const o: Record<string, unknown> = {};
      for (const [k, hijo] of Object.entries(forma)) {
        const valor = generar(k, hijo, v, profundidad + 1);
        if (valor !== undefined) o[k] = valor;
      }
      return o;
    }
    case 'array': {
      const uno = generar(campo, def['element'] as ZodTypeAny, v, profundidad + 1);
      const min =
        (s as unknown as { readonly _zod: { readonly bag: { readonly minimum?: number } } })._zod
          .bag.minimum ?? 1;
      return Array.from({ length: Math.max(1, min) }, () => uno);
    }
    case 'tuple':
      return (def['items'] as ZodTypeAny[]).map((i) => generar(campo, i, v, profundidad + 1));
    case 'record':
      return {};
    // También la de «discriminatedUnion», que es una unión con su clave.
    case 'union': {
      const lista = def['options'] as ZodTypeAny[];
      for (const op of lista) {
        const valor = generar(campo, op, v, profundidad + 1);
        if (op.safeParse(valor).success) return valor;
      }
      return lista[0] ? generar(campo, lista[0], v, profundidad + 1) : undefined;
    }
    default: {
      const cands = valoresDeHoja(campo, s, v);
      for (const c of cands) if (s.safeParse(c).success) return c;
      return cands[0];
    }
  }
}

/** Para las consultas: todo como texto, igual que por la dirección. */
export function comoTexto(o: unknown): Record<string, string> {
  const r: Record<string, string> = {};
  if (o && typeof o === 'object')
    for (const [k, valor] of Object.entries(o))
      r[k] = typeof valor === 'string' ? valor : JSON.stringify(valor);
  return r;
}

/** La huella de cada tabla, para saber cuáles ha cambiado un comando sin copiarlas todas. */
export async function instalarLasHuellas(bd: PGlite): Promise<void> {
  await bd.exec(`
    create or replace function pg_temp.pg_temp_huellas() returns table (t text, h text) language plpgsql as $$
    declare r record; v text;
    begin
      for r in select n.nspname || '.' || c.relname as nombre from pg_class c join pg_namespace n on n.oid = c.relnamespace
                where c.relkind = 'r' and n.nspname in ('estook', 'plataforma', 'facturacion')
                  and c.relname not in ('auditoria', 'clave_de_idempotencia', 'llamada_a_fogon', 'bandeja_de_salida')
      loop
        execute format('select md5(coalesce(string_agg(x::text, ''|'' order by x::text), '''')) from %s x', r.nombre) into v;
        t := r.nombre; h := v; return next;
      end loop;
    end $$;
  `);
}

async function huellas(q: Q): Promise<Map<string, string>> {
  const filas = await q(`select * from pg_temp.pg_temp_huellas()`);
  return new Map(filas.map((f) => [String(f['t']), String(f['h'])]));
}

async function filasDe(q: Q, tabla: string): Promise<Set<string>> {
  const filas = await q(`select t::text as x from ${tabla} t`);
  return new Set(filas.map((f) => String(f['x'])));
}

/**
 * Lo que es de la víctima, leído de la base: cada tabla de `estook` y `facturacion` con su
 * organización o su local, y un salto más (las líneas de lo suyo, los mensajes de sus canales…).
 *
 * Con `soloElLocal`, solo lo de ese local: lo de toda la empresa (la organización, sus personas, su
 * tablón) lo ve con razón cualquiera de la cadena.
 */
export async function recogerLoDeLaVictima(
  q: Q,
  donde: { readonly org: string; readonly local: string; readonly soloElLocal: boolean },
): Promise<LaVictima> {
  const fks = await q(`
    select a.attname as col, cl.relname as tabla, n.nspname as esquema, ct.relname as de, nh.nspname as de_esquema
      from pg_constraint c
      join pg_class cl on cl.oid = c.confrelid
      join pg_class ct on ct.oid = c.conrelid
      join pg_namespace n on n.oid = cl.relnamespace
      join pg_namespace nh on nh.oid = ct.relnamespace
      join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
     where c.contype = 'f' and n.nspname in ('estook', 'facturacion') and array_length(c.conkey, 1) = 1`);
  const cuenta = new Map<string, Map<string, number>>();
  for (const f of fks) {
    const col = String(f['col']);
    const m = cuenta.get(col) ?? new Map<string, number>();
    const tabla = `${String(f['esquema'])}.${String(f['tabla'])}`;
    m.set(tabla, (m.get(tabla) ?? 0) + 1);
    cuenta.set(col, m);
  }
  const aTabla = new Map(
    [...cuenta].map(([col, m]) => [col, [...m].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '']),
  );
  // Sinónimos que la API usa y la base no.
  for (const [k, t] of [
    ['mensaje_id', 'mensaje'],
    ['canal_id', 'canal'],
    ['movimiento_id', 'movimiento_de_stock'],
    ['linea_id', 'linea_de_pedido'],
    ['semana_id', 'semana_de_horario'],
    ['nota_id', 'nota_del_tablon'],
    ['seccion_id', 'seccion_de_carta'],
    ['ficha_id', 'receta'],
    ['escandallo_id', 'receta'],
    ['elaboracion_id', 'elaboracion'],
    ['revision_id', 'revision_de_fogon'],
    ['importacion_id', 'importacion'],
    ['aviso_id', 'aviso'],
    ['justificacion_id', 'justificacion'],
    ['cierre_id', 'cierre_de_caja'],
    ['precio_id', 'precio_de_producto'],
    ['pactado_id', 'precio_pactado'],
    ['personas', 'persona'],
    ['persona', 'persona'],
    ['invitacion_id', 'invitacion_a_pedido'],
    ['incidencia_id', 'fichaje'],
    ['correccion_id', 'correccion_de_fichaje'],
    ['cuenta_id', 'cuenta'],
    ['turno_id', 'turno_de_caja'],
    ['terminal_id', 'terminal'],
    ['aparato_id', 'terminal'],
    ['espera_id', 'espera'],
    ['cliente_id', 'cliente_del_local'],
  ] as const)
    if (!aTabla.has(k)) aTabla.set(k, `estook.${t}`);

  const tablas = await q(`
    select n.nspname || '.' || c.relname as t,
           exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'local_id' and not a.attisdropped) as con_local,
           exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'organizacion_id' and not a.attisdropped) as con_org,
           exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'id' and not a.attisdropped) as con_id
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where c.relkind = 'r' and n.nspname in ('estook', 'facturacion')`);
  const porTabla = new Map<string, string[]>();
  const directos = new Set<string>();
  const { org, local, soloElLocal } = donde;
  for (const t of tablas) {
    if (!t['con_id']) continue;
    const nombre = String(t['t']);
    let filas: Record<string, unknown>[] = [];
    if (nombre === 'estook.organizacion') filas = soloElLocal ? [] : [{ id: org }];
    else if (nombre === 'estook.local')
      filas = soloElLocal
        ? [{ id: local }]
        : await q(`select id::text from estook.local where organizacion_id = $1`, [org]);
    else if (nombre === 'estook.persona')
      filas = soloElLocal
        ? []
        : await q(
            `select p.id::text from estook.persona p where exists (select 1 from estook.membresia m where m.persona_id = p.id and m.organizacion_id = $1)
               and not exists (select 1 from estook.membresia m where m.persona_id = p.id and m.organizacion_id <> $1)`,
            [org],
          );
    else if (t['con_local'])
      filas = soloElLocal
        ? await q(`select id::text from ${nombre} where local_id = $1`, [local])
        : await q(
            `select id::text from ${nombre} where local_id in (select id from estook.local where organizacion_id = $1)`,
            [org],
          );
    else if (t['con_org'] && !soloElLocal)
      filas = await q(`select id::text from ${nombre} where organizacion_id = $1`, [org]);
    if (filas.length > 0) {
      porTabla.set(
        nombre,
        filas.map((f) => String(f['id'])),
      );
      directos.add(nombre);
    }
  }
  // Un salto: las hijas de lo que ya es de la víctima (líneas, mensajes…). `plataforma.cobro` (lo que
  // cobra Estook) y `estook.cobro` (lo que cobra la caja) se llaman igual: por eso, con su esquema.
  for (const f of fks) {
    const hija = `${String(f['de_esquema'])}.${String(f['de'])}`;
    const padre = `${String(f['esquema'])}.${String(f['tabla'])}`;
    if (f['de_esquema'] === 'plataforma' || directos.has(hija) || !porTabla.has(padre)) continue;
    const tieneId = tablas.find((t) => t['t'] === hija)?.['con_id'];
    if (!tieneId) continue;
    const ids = porTabla.get(padre) ?? [];
    const filas = await q(
      `select id::text from ${hija} where ${String(f['col'])}::text = any($1)`,
      [ids],
    );
    if (filas.length > 0)
      porTabla.set(hija, [
        ...new Set([...(porTabla.get(hija) ?? []), ...filas.map((x) => String(x['id']))]),
      ]);
  }
  const ids = new Set(
    [...porTabla].flatMap(([, lista]) => lista).filter((i) => /^[0-9a-f-]{36}$/.test(i)),
  );
  return { org, local, soloElLocal, porTabla, ids, aTabla };
}

/** Lo que encontró un barrido, para leerlo cuando falla. */
export interface LoQueSalio {
  readonly hallazgos: string[];
  readonly pasaron: string[];
  readonly noGenerables: string[];
  readonly codigos: string[];
}

/**
 * Lanza cada operación con los ids de la víctima: lo que contesta una consulta no puede llevar
 * ningún id suyo, y un comando no puede cambiar ni añadir ninguna fila suya.
 *
 * `lanzar` es el atacante (una sesión, un aparato…); `despues` se llama tras cada comando, para
 * volver a entrar si el comando le ha cerrado la sesión.
 */
export async function barrer(opciones: {
  readonly q: Q;
  readonly victima: LaVictima;
  readonly quien: string;
  readonly operaciones: readonly Operacion[];
  readonly lanzar: (op: Operacion, entrada: unknown) => Promise<Resultado>;
  readonly despues?: () => Promise<void>;
  readonly salio?: LoQueSalio;
}): Promise<LoQueSalio> {
  const { q, victima, quien, operaciones, lanzar, despues } = opciones;
  const salio: LoQueSalio = opciones.salio ?? {
    hallazgos: [],
    pasaron: [],
    noGenerables: [],
    codigos: [],
  };
  const deLaVictima = [...victima.ids];
  const tocaALaVictima = (x: string) =>
    deLaVictima.some((id) => x.includes(id)) ||
    (!victima.soloElLocal && x.includes(victima.org)) ||
    x.includes(victima.local);

  for (const op of operaciones) {
    const crudo = generar('', op.entrada, victima);
    const entrada = op.tipo === 'consulta' ? comoTexto(crudo) : crudo;
    if (!op.entrada.safeParse(entrada).success) salio.noGenerables.push(`${op.tipo} ${op.nombre}`);

    if (op.tipo === 'consulta') {
      const r = await lanzar(op, entrada);
      salio.codigos.push(`${quien} consulta ${op.nombre}: ${elEstado(r)}`);
      if (r.estado === 'ok') {
        salio.pasaron.push(`consulta ${op.nombre}`);
        const texto = JSON.stringify(r.datos);
        const vistos = deLaVictima.filter((id) => texto.includes(id));
        if (vistos.length > 0)
          salio.hallazgos.push(
            `${quien} · consulta ${op.nombre} devuelve ${String(vistos.length)} ids de la víctima (${vistos.slice(0, 3).join(', ')}) con ${JSON.stringify(entrada).slice(0, 300)}`,
          );
      }
      continue;
    }

    const antes = await huellas(q);
    const instantaneas = new Map<string, Set<string>>();
    for (const t of antes.keys()) instantaneas.set(t, await filasDe(q, t));
    let r: Resultado | { estado: 'excepcion'; codigo: string };
    try {
      r = await lanzar(op, entrada);
    } catch (e) {
      r = { estado: 'excepcion', codigo: String(e).slice(0, 120) };
    }
    if (r.estado === 'ok') salio.pasaron.push(`comando ${op.nombre}`);
    salio.codigos.push(`${quien} comando ${op.nombre}: ${elEstado(r)}`);
    const despuesDe = await huellas(q);
    for (const [t, h] of despuesDe) {
      if (antes.get(t) === h) continue;
      const ahoraHay = await filasDe(q, t);
      const previas = instantaneas.get(t) ?? new Set();
      const cambiadas = [...ahoraHay]
        .filter((x) => !previas.has(x))
        .concat([...previas].filter((x) => !ahoraHay.has(x)));
      const tocan = cambiadas.filter(tocaALaVictima);
      if (tocan.length > 0)
        salio.hallazgos.push(
          `${quien} · comando ${op.nombre} (${r.estado}) cambia ${String(tocan.length)} filas de la víctima en ${t}: ${tocan[0]?.slice(0, 300) ?? ''} · entrada ${JSON.stringify(entrada).slice(0, 300)}`,
        );
    }
    await despues?.();
  }
  return salio;
}

function elEstado(r: Resultado | { estado: 'excepcion'; codigo: string }): string {
  if (r.estado === 'excepcion') return `excepción ${r.codigo}`;
  if (r.estado === 'fallo') return `${r.codigo} ${JSON.stringify(r.detalle ?? '').slice(0, 90)}`;
  return r.estado;
}

/** Lo que se cuenta al acabar, para leerlo en GitHub cuando algo falla. */
export function contarLoQueSalio(titulo: string, salio: LoQueSalio): void {
  if (process.env['BARRIDO_DETALLE']) console.warn(`CODIGOS:\n${salio.codigos.join('\n')}`);
  console.warn(
    `${titulo} · pasaron ${String(salio.pasaron.length)}, sin poder generarse ${String(salio.noGenerables.length)}, hallazgos ${String(salio.hallazgos.length)}${salio.hallazgos.length > 0 ? `:\n${salio.hallazgos.join('\n')}` : ''}`,
  );
}
