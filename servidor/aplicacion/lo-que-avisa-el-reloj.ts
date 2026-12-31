import {
  TITULO_DEL_INFORME,
  avisoDeBajoMinimo,
  avisoDeLaRaya,
  centimos,
  avisoDeTocaContar,
  avisoDeTocaPedir,
  avisoDelTotalQueFalta,
  cuantoTocaContar,
  diaDeLaSemana,
  fechaEnElLocal,
  fechaOperativa,
  hayDatos,
  laCajaDeOtroDia,
  lasCifrasDelCorreo,
  lasFrasesJuntas,
  masDias,
  type FechaOperativa,
  type TipoDeAviso,
  type TipoDeInforme,
} from '@estook/dominio';
import { avisar, losQueLoQuieren, quienesPuedenRecibir, type QuienRecibe } from './avisos.ts';
import { elProveedor, elRelojDelLocal, suProximoReparto } from './compras.ts';
import { almacenHoy, productosActivos } from './consultas/almacen.ts';
import { loQueTocaContar } from './inventario.ts';
import { elInforme } from './consultas/informes.ts';
import { lasCuentas } from './consultas/las-cuentas.ts';
import type { Contexto } from './contrato.ts';
import { enUnPuntoDeGuardado } from './punto-de-guardado.ts';
import { enNombreDelSistema, laOrganizacionEsDeGestion } from './pago.ts';
import { DIAS_ENTRE_LECTURAS, ponerAlDiaLaNota } from './nota-de-google.ts';
import { comoLista } from './listas.ts';
import { elLibroDelLocal, loDeLaCuenta } from './escandallos.ts';
import { loQueHaCambiado } from './consultas/escandallos.ts';
import { apuntarUnFallo } from '../infraestructura/fallos.ts';

/**
 * Lo que avisa el reloj cada mañana (entrega R2 · decisión 0053).
 *
 * Una vez al día, a partir de las ocho de Madrid, con lo del día (`reloj.ts`), y
 * **local a local de las cuentas que pagan o están en prueba**:
 *
 *   1 · **Mañana toca pedir** (mejora 12): a quien manda los pedidos, la víspera de
 *       cada día de pedir. El pedido se prepara al tocarlo, no ahora.
 *   2 · **Tu día, Tu semana y Tu mes** (mejora 16): el de ayer cada día, el de la
 *       semana los lunes y el del mes el día 1, con sus cifras para el correo.
 *       En el plan de gestión, en su lugar, el total que falta por poner (0232).
 *   3 · **Lo que está bajo mínimo**, a quien lo haya encendido: ya sale en «Hoy».
 *   4 · **La nota en Google** (mejora 19), si lleva tres días sin mirarse.
 *   5 · **Un plato cruza la raya** (M9 · 3): pasa de tu objetivo o empieza a perder
 *       dinero en un canal desde ayer, a quien ve lo que cuesta cada plato.
 *   6 · **Una caja sigue abierta de otro día** (0170): se olvidó cerrar la del sábado.
 *       Nunca se cierra sola; se avisa al gerente, una vez por caja.
 *
 * ── A nombre de quien lo recibe ──────────────────────────────────────────────
 *
 * Un informe no es igual para todos: un gerente ve el coste de personal y un area
 * manager quizá no. Así que **se cuenta como lo vería quien lo recibe**
 * (`comoSiFuera`), con sus permisos y las políticas de siempre, y solo para quien
 * lo tiene encendido. El sistema solo sabe qué locales hay y a quién le toca.
 *
 * ── Si algo falla, lo demás sigue ────────────────────────────────────────────
 *
 * Cada local va en su propio punto de guardado (`aparte`): un fallo deshace lo de
 * ese local, se apunta en el registro, y el reloj sigue con el siguiente. No hace
 * repetir el día entero —esto no cobra ni escribe nada que no se pueda volver a
 * hacer—: al día siguiente vuelve a salir.
 */

export interface LoQueAvisoElReloj {
  readonly avisos: number;
  readonly notas: number;
  readonly fallos: number;
}

interface LocalDelReloj {
  readonly id: string;
  readonly organizacionId: string;
  readonly nombre: string;
  readonly zonaHoraria: string;
  readonly googleId: string | null;
  readonly googleLeidoEn: string | null;
  /** El plan de gestión (0232): sin informes de ventas, sin caja y sin reseñas. */
  readonly enGestion: boolean;
}

/**
 * Hace algo en su propio punto de guardado: si falla, lo deshace —también quién
 * era cada uno (`comoSiFuera`)— y contesta nulo en vez de romper el reloj.
 *
 * **Lo de dentro usa el contexto que recibe**, no el de fuera: es el que lleva el
 * punto de guardado (`enUnPuntoDeGuardado`, lección 225).
 */
export async function aparte<T>(
  contexto: Contexto,
  que: string,
  hacer: (aparte: Contexto) => Promise<T>,
): Promise<T | null> {
  try {
    return await enUnPuntoDeGuardado(contexto, hacer);
  } catch (fallo) {
    await apuntarUnFallo(fallo, {
      mensaje: `el reloj no ha podido ${que}`,
      correlacionId: contexto.correlacionId,
    });
    return null;
  }
}

/**
 * Hace algo **como lo haría esa persona**: su identidad en la base, sin el sistema,
 * y su sesión en ese local. Las políticas y los permisos son los suyos.
 *
 * Va siempre dentro de \`aparte\`: si falla, el punto de guardado devuelve la
 * identidad de antes; si no falla, se devuelve aquí.
 *
 * **Nunca dentro de un \`Promise.all\`**: la identidad es de la transacción entera, y lo que se leyera a la
 * vez se leería como otro (0265). Lo vigila \`quien-lee-no-va-a-la-vez.prueba.ts\`.
 */
export async function comoSiFuera<T>(
  contexto: Contexto,
  quien: { readonly personaId: string; readonly organizacionId: string; readonly localId: string },
  hacer: (suyo: Contexto) => Promise<T>,
): Promise<T> {
  const antes = await contexto.sql<
    { persona: string; sistema: string; van: string; guardado: string }[]
  >`
    select coalesce(current_setting('estook.persona_id', true), '') as persona,
           coalesce(current_setting('estook.sistema', true), '') as sistema,
           coalesce(current_setting('estook.sistema_van', true), '') as van,
           coalesce(current_setting('estook.sistema_antes', true), '') as guardado
  `;
  await contexto.sql`
    select set_config('estook.persona_id', ${quien.personaId}, true),
           set_config('estook.sistema', 'no', true),
           -- Lo que esa persona pida como sistema empieza su propia cuenta (0205).
           set_config('estook.sistema_van', '0', true)
  `;
  const hecho = await hacer({
    ...contexto,
    personaId: quien.personaId,
    sesion: {
      id: `reloj-${contexto.correlacionId}`,
      personaId: quien.personaId,
      organizacionId: quien.organizacionId,
      localId: quien.localId,
      dobleFactorSuperado: true,
      debeCambiarClave: false,
      esDemostracion: false,
      paraAdmin: false,
    },
  });
  await contexto.sql`
    select set_config('estook.persona_id', ${antes[0]?.persona ?? ''}, true),
           set_config('estook.sistema', ${antes[0]?.sistema ?? ''}, true),
           set_config('estook.sistema_van', ${antes[0]?.van ?? ''}, true),
           set_config('estook.sistema_antes', ${antes[0]?.guardado ?? ''}, true)
  `;
  return hecho;
}

/** A quién le toca un aviso en un local y lo tiene encendido. */
async function aQuien(
  contexto: Contexto,
  localId: string,
  tipo: TipoDeAviso,
): Promise<readonly QuienRecibe[]> {
  return losQueLoQuieren(contexto, tipo, await quienesPuedenRecibir(contexto, localId, tipo));
}

// ── 1 · Mañana toca pedir ────────────────────────────────────────────────────

async function losPedidosDeManana(contexto: Contexto, local: LocalDelReloj): Promise<number> {
  const quienes = await aQuien(contexto, local.id, 'pedido.toca');
  const primero = quienes[0];
  if (primero === undefined) return 0;

  // Qué proveedores tocan mañana, visto por quien los manda.
  const tocan = await comoSiFuera(
    contexto,
    { personaId: primero.personaId, organizacionId: local.organizacionId, localId: local.id },
    async (suyo) => {
      const reloj = await elRelojDelLocal(suyo, local.id);
      const manana = masDias(reloj.hoy, 1);
      const proveedores = await suyo.sql<{ id: string }[]>`
        select pv.id from estook.proveedor pv
         where pv.local_id = ${local.id} and pv.activo and not pv.es_ejemplo
           and cardinality(pv.dias_de_reparto) > 0
           -- Sin productos suyos no hay nada que pedirle.
           and exists (select 1 from estook.producto p
                        where p.proveedor_id = pv.id and p.activo and not p.es_ejemplo)
         order by pv.nombre
      `;
      const lista: { id: string; nombre: string; llega: FechaOperativa; antesDe: string | null }[] =
        [];
      for (const { id } of proveedores) {
        const proveedor = await elProveedor(suyo, id);
        // Desde mañana a primera hora: si el primer reparto al que se llega se pide
        // mañana, mañana toca pedir.
        const reparto = suProximoReparto(proveedor, { ...reloj, hoy: manana, hora: '00:00' });
        if (reparto === null || reparto.pedirEl !== manana) continue;
        const mandados = await suyo.sql<{ cuantos: number }[]>`
          select count(*)::int as cuantos from estook.pedido_de_compra
           where proveedor_id = ${id} and estado = 'enviado' and llega_el = ${reparto.llega}::date
        `;
        if ((mandados[0]?.cuantos ?? 0) > 0) continue;
        lista.push({
          id,
          nombre: proveedor.nombre,
          llega: reparto.llega,
          antesDe: reparto.pedirAntesDe,
        });
      }
      return { hoy: reloj.hoy, manana, lista };
    },
  );

  let avisos = 0;
  for (const proveedor of tocan.lista) {
    avisos += await avisar(
      contexto,
      {
        tipo: 'pedido.toca',
        organizacionId: local.organizacionId,
        localId: local.id,
        // Uno por proveedor y día de pedir; el de la vez anterior se queda viejo.
        clave: `${proveedor.id}:${tocan.manana}`,
        sustituyeA: `${proveedor.id}:`,
        texto: () =>
          avisoDeTocaPedir(proveedor.nombre, proveedor.llega, proveedor.antesDe, tocan.hoy),
        // Al tocarlo se abre «Un pedido nuevo» con lo que haya **entonces** (Richi, 27-sep).
        ir: `/almacen/compras/pedidos?pedir=${proveedor.id}`,
        quien: null,
      },
      quienes,
    );
  }
  return avisos;
}

// ── 2 · Los informes ─────────────────────────────────────────────────────────

/** Cuáles tocan hoy: el día siempre, la semana los lunes y el mes el día 1. */
function losQueTocan(hoy: FechaOperativa): readonly TipoDeInforme[] {
  const tocan: TipoDeInforme[] = ['dia'];
  if (diaDeLaSemana(hoy) === 1) tocan.push('semana');
  if (hoy.endsWith('-01')) tocan.push('mes');
  return tocan;
}

/** El detalle de un aviso cabe en 600: las frases no suelen pasar de 300. */
function recortado(texto: string): string {
  return texto.length <= 600 ? texto : `${texto.slice(0, 597)}…`;
}

async function losInformes(contexto: Contexto, local: LocalDelReloj): Promise<number> {
  const hoy = fechaEnElLocal(contexto.ahora, local.zonaHoraria);
  let avisos = 0;

  for (const tipo of losQueTocan(hoy)) {
    const avisoDelTipo: TipoDeAviso = `informe.${tipo}`;
    for (const quien of await aQuien(contexto, local.id, avisoDelTipo)) {
      const informe = await comoSiFuera(
        contexto,
        { personaId: quien.personaId, organizacionId: local.organizacionId, localId: local.id },
        (suyo) => elInforme(suyo, local.id, tipo, null),
      );
      // Sin nada que contar no se manda: «no hay datos» cada mañana es ruido.
      if (!hayDatos(informe.cifras)) continue;

      const { periodo } = informe;
      avisos += await avisar(
        contexto,
        {
          tipo: avisoDelTipo,
          organizacionId: local.organizacionId,
          localId: local.id,
          clave: `${local.id}:${periodo.desde}`,
          // El de ayer se queda viejo con el de hoy: el informe sigue en Negocio.
          sustituyeA: `${local.id}:`,
          texto: () => ({
            titulo: `${TITULO_DEL_INFORME[tipo]} en ${local.nombre}: ${periodo.nombre}`,
            detalle: recortado(lasFrasesJuntas(informe.frases)),
          }),
          ir: `/negocio/informes/${tipo}?del=${periodo.desde}`,
          quien: null,
          cifras: lasCifrasDelCorreo(informe.cifras, periodo),
        },
        [quien],
      );
    }
  }
  return avisos;
}

/**
 * En el plan de gestión, «Tu día» es **el total que falta** (0232): sin él no hay cifras de ayer. Uno al día
 * como mucho, el nuevo quita al viejo, y solo a quien lo puede poner y ya ha empezado a ponerlos.
 */
async function elTotalQueFalta(contexto: Contexto, local: LocalDelReloj): Promise<number> {
  const hoy = fechaEnElLocal(contexto.ahora, local.zonaHoraria);
  let avisos = 0;
  for (const quien of await aQuien(contexto, local.id, 'informe.dia')) {
    const cuentas = await comoSiFuera(
      contexto,
      { personaId: quien.personaId, organizacionId: local.organizacionId, localId: local.id },
      (suyo) => lasCuentas.ejecutar(suyo, { periodo: 'semana' }),
    );
    const texto = cuentas.puedePoner
      ? avisoDelTotalQueFalta(
          local.nombre,
          cuentas.faltan,
          masDias(fechaOperativa(cuentas.hoy), -1),
          cuentas.empezado,
        )
      : null;
    if (texto === null) continue;
    avisos += await avisar(
      contexto,
      {
        tipo: 'informe.dia',
        organizacionId: local.organizacionId,
        localId: local.id,
        clave: `${local.id}:${hoy}`,
        sustituyeA: `${local.id}:`,
        texto: () => texto,
        ir: '/?hacer=total',
        quien: null,
      },
      [quien],
    );
  }
  return avisos;
}

// ── 3 · Lo que está bajo mínimo ─────────────────────────────────────────────

async function loQueEstaBajoMinimo(contexto: Contexto, local: LocalDelReloj): Promise<number> {
  const hoy = fechaEnElLocal(contexto.ahora, local.zonaHoraria);
  let avisos = 0;
  for (const quien of await aQuien(contexto, local.id, 'almacen.bajo_minimo')) {
    // «Hoy» de Almacén, tal cual lo vería: con sus zonas (0038).
    const { atencion } = await comoSiFuera(
      contexto,
      { personaId: quien.personaId, organizacionId: local.organizacionId, localId: local.id },
      (suyo) => almacenHoy.ejecutar(suyo, {}),
    );
    if (atencion.length === 0) continue;
    const nombres = atencion.map((p) => p.nombre);
    avisos += await avisar(
      contexto,
      {
        tipo: 'almacen.bajo_minimo',
        organizacionId: local.organizacionId,
        localId: local.id,
        clave: `${local.id}:${hoy}`,
        sustituyeA: `${local.id}:`,
        texto: () => avisoDeBajoMinimo(nombres),
        ir: '/almacen/productos/bajo-minimo',
        quien: null,
      },
      [quien],
    );
  }
  return avisos;
}

// ── 6 · La caja de otro día (0170) ───────────────────────────────────────────

/**
 * **Una caja que sigue abierta de otro día** (Richi, 7-dic, aprobado tal cual): «La caja del sábado 5
 * sigue abierta desde las 18:02», al gerente, en la campana y al móvil, **una vez por caja** (la clave
 * es la caja). Nunca se cierra sola: el cajón hay que contarlo, y eso se hace en el TPV. El día es el
 * del restaurante, con la hora de corte del local.
 */
async function lasCajasDeOtroDia(contexto: Contexto, local: LocalDelReloj): Promise<number> {
  // Las cajas se leen como el sistema: el reloj no es nadie del local.
  const cajas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ id: string; cajon: string; fecha: string; hora: string }[]>`
      select t.id::text as id, c.nombre as cajon, t.fecha_operativa::text as fecha,
             to_char(t.abierta_en at time zone l.zona_horaria, 'HH24:MI') as hora
        from estook.turno_de_caja t
        join estook.cajon c on c.id = t.cajon_id
        join estook.local l on l.id = t.local_id
       where t.local_id = ${local.id}::uuid and t.cerrada_en is null
         and t.fecha_operativa
             < ((${contexto.ahora.toISOString()}::timestamptz at time zone l.zona_horaria)
                - l.hora_de_corte::interval)::date
       order by t.abierta_en
    `,
  );
  if (cajas.length === 0) return 0;
  const quienes = await aQuien(contexto, local.id, 'caja.otro_dia');
  let avisos = 0;
  for (const caja of cajas) {
    avisos += await avisar(
      contexto,
      {
        tipo: 'caja.otro_dia',
        organizacionId: local.organizacionId,
        localId: local.id,
        clave: caja.id,
        texto: () => ({
          titulo: laCajaDeOtroDia(caja.fecha, caja.hora),
          detalle: `${caja.cajon}. Ciérrala en el TPV contando el cajón: cada día va por separado.`,
        }),
        ir: `/servicio/cierres?dia=${caja.fecha}`,
        quien: null,
      },
      quienes,
    );
  }
  return avisos;
}

// ── 4 · Los lunes, lo que toca contar y los mínimos (M8 · 0078) ─────────────

/** Si hoy es lunes en el local: lo de inventario va una vez por semana. */
function esLunes(contexto: Contexto, local: LocalDelReloj): FechaOperativa | null {
  const hoy = fechaEnElLocal(contexto.ahora, local.zonaHoraria);
  return diaDeLaSemana(hoy) === 1 ? hoy : null;
}

async function loQueTocaContarElLunes(contexto: Contexto, local: LocalDelReloj): Promise<number> {
  const hoy = esLunes(contexto, local);
  if (hoy === null) return 0;
  let avisos = 0;
  for (const quien of await aQuien(contexto, local.id, 'inventario.toca')) {
    // Lo que toca, tal cual lo vería: con sus zonas (0038).
    const { productos } = await comoSiFuera(
      contexto,
      { personaId: quien.personaId, organizacionId: local.organizacionId, localId: local.id },
      (suyo) => loQueTocaContar(suyo, local.id),
    );
    if (productos.length === 0) continue;
    avisos += await avisar(
      contexto,
      {
        tipo: 'inventario.toca',
        organizacionId: local.organizacionId,
        localId: local.id,
        clave: `${local.id}:${hoy}`,
        sustituyeA: `${local.id}:`,
        texto: () =>
          avisoDeTocaContar(
            productos.map((p) => p.nombre),
            cuantoTocaContar(productos),
          ),
        ir: '/almacen/movimientos/inventario',
        quien: null,
      },
      [quien],
    );
  }
  return avisos;
}

/**
 * Rehace el mínimo de los productos que lo dejaron en manos de Estook (3A): lo que se
 * gasta × el mayor hueco entre repartos, con margen. Lo hace a nombre de quien cierra
 * el inventario, con sus permisos; sin nadie así en el local, no se toca nada.
 */
async function rehacerLosMinimos(contexto: Contexto, local: LocalDelReloj): Promise<number> {
  if (esLunes(contexto, local) === null) return 0;
  const quien = (await quienesPuedenRecibir(contexto, local.id, 'inventario.toca'))[0];
  if (quien === undefined) return 0;
  await comoSiFuera(
    contexto,
    { personaId: quien.personaId, organizacionId: local.organizacionId, localId: local.id },
    async (suyo) => {
      for (const producto of await productosActivos(suyo, local.id)) {
        const calculado = producto.minimoQueCalcula;
        if (!producto.minimoCalculado || calculado === null) continue;
        if (calculado.minimo === producto.minimo) continue;
        await suyo.sql`
          update estook.producto set minimo = ${calculado.minimo}, actualizado_en = now()
           where id = ${producto.id} and minimo_calculado
        `;
      }
    },
  );
  // No avisa: el mínimo nuevo se ve en su ficha, con su porqué.
  return 0;
}

// ── 5 · Un plato cruza la raya (M9 · 3, 0092 · 1B) ──────────────────────────

/**
 * Los platos que **desde ayer** pasan de tu objetivo o empiezan a perder dinero en un
 * canal: el escandallo de hace 24 horas, con los precios y la receta de entonces, frente
 * al de ahora. Una vez por plato y por raya: al día siguiente ya no cruza, ya está.
 * Se cuenta como lo vería el primero que lo recibe, con sus permisos (`comoSiFuera`).
 */
async function losPlatosQueCruzan(contexto: Contexto, local: LocalDelReloj): Promise<number> {
  const quienes = await aQuien(contexto, local.id, 'plato.raya');
  const primero = quienes[0];
  if (primero === undefined) return 0;
  const cambio = await comoSiFuera(
    contexto,
    { personaId: primero.personaId, organizacionId: local.organizacionId, localId: local.id },
    async (suyo) => {
      // Sin un plato desgranado no hay nada que mirar, y montar los dos libros cuesta: el
      // reloj late por cada local de cada cuenta. Se mira ya con sus permisos.
      const [desgranado] = await suyo.sql<{ hay: boolean }[]>`
        select exists (
          select 1 from estook.receta r
            join estook.linea_de_receta l on l.receta_id = r.id
           where r.local_id = ${local.id}::uuid and r.plato_id is not null
        ) as hay
      `;
      if (desgranado?.hay !== true) return null;
      const [libro, cuenta] = await Promise.all([
        elLibroDelLocal(suyo, local.id, true),
        loDeLaCuenta(suyo, local.id),
      ]);
      return loQueHaCambiado(suyo, local.id, 1, libro, cuenta, local.zonaHoraria);
    },
  );
  if (cambio === null) return 0;
  const hoy = fechaEnElLocal(contexto.ahora, local.zonaHoraria);
  let avisos = 0;
  for (const plato of cambio.platos) {
    for (const raya of plato.cruza) {
      const cual = raya.que === 'objetivo' ? 'objetivo' : `canal-${raya.canal ?? ''}`;
      avisos += await avisar(
        contexto,
        {
          tipo: 'plato.raya',
          organizacionId: local.organizacionId,
          localId: local.id,
          clave: `${plato.id}:${cual}:${hoy}`,
          sustituyeA: `${plato.id}:${cual}:`,
          texto: () =>
            avisoDeLaRaya(
              plato.nombre,
              { que: raya.que, canal: raya.nombreDelCanal },
              {
                foodCost: plato.foodCostAhora,
                objetivo: cambio.objetivo,
                margen: raya.margenCentimos === null ? null : centimos(raya.margenCentimos),
                porQue:
                  plato.porQue === null
                    ? null
                    : { nombre: plato.porQue.nombre, centimos: centimos(plato.porQue.centimos) },
                cambioLaReceta: plato.cambioLaReceta,
              },
            ),
          // Con la vista: sin ella, la redirección a la de entrada pierde el «?ficha=».
          ir: `/escandallos/escandallos/carta?ficha=plato.${plato.id}`,
          quien: null,
        },
        quienes,
      );
    }
  }
  return avisos;
}

// ── Todo junto ───────────────────────────────────────────────────────────────

/** Las cuentas a las que se les avisa: las que pagan o están en prueba, sin los ejemplos. */
export interface CuentaQueSeAvisa {
  readonly organizacionId: string;
}

/** Ya dentro del sistema, con lo del día. */
export async function loQueAvisaElReloj(
  contexto: Contexto,
  cuentas: readonly CuentaQueSeAvisa[],
): Promise<LoQueAvisoElReloj> {
  if (cuentas.length === 0) return { avisos: 0, notas: 0, fallos: 0 };

  const filas = await contexto.sql<
    {
      id: string;
      organizacion_id: string;
      nombre: string;
      zona_horaria: string;
      google_id: string | null;
      google_leido_en: string | null;
    }[]
  >`
    select id, organizacion_id, nombre, zona_horaria, google_id,
           to_char(google_leido_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as google_leido_en
      from estook.local
     where activo and not es_ejemplo
       and organizacion_id = any (${comoLista(cuentas.map((c) => c.organizacionId))}::text::uuid[])
     order by nombre, id
  `;

  let avisos = 0;
  let notas = 0;
  let fallos = 0;
  const hace = contexto.ahora.getTime() - DIAS_ENTRE_LECTURAS * 24 * 60 * 60 * 1000;

  // El plan es de la empresa: se pregunta una vez por cada una.
  const deGestion = new Map<string, boolean>();
  for (const { organizacionId } of cuentas) {
    deGestion.set(organizacionId, await laOrganizacionEsDeGestion(contexto, organizacionId));
  }

  for (const fila of filas) {
    const enGestion = deGestion.get(fila.organizacion_id) === true;
    const local: LocalDelReloj = {
      id: fila.id,
      organizacionId: fila.organizacion_id,
      nombre: fila.nombre,
      zonaHoraria: fila.zona_horaria,
      googleId: fila.google_id,
      googleLeidoEn: fila.google_leido_en,
      enGestion,
    };

    const pasos: [string, (aparte: Contexto) => Promise<number>][] = [
      ['avisar de los pedidos de mañana', (c) => losPedidosDeManana(c, local)],
      enGestion
        ? ['avisar del total que falta', (c) => elTotalQueFalta(c, local)]
        : ['hacer los informes', (c) => losInformes(c, local)],
      ['avisar de lo que está bajo mínimo', (c) => loQueEstaBajoMinimo(c, local)],
      ['avisar de lo que toca contar', (c) => loQueTocaContarElLunes(c, local)],
      ['rehacer los mínimos', (c) => rehacerLosMinimos(c, local)],
      ['avisar de los platos que cruzan la raya', (c) => losPlatosQueCruzan(c, local)],
    ];
    // En gestión no hay caja: se cierra en Estook TPV, que ese plan no lleva.
    if (!enGestion) {
      pasos.push(['avisar de la caja de otro día', (c) => lasCajasDeOtroDia(c, local)]);
    }
    for (const [que, hacer] of pasos) {
      const hecho = await aparte(contexto, `${que} de ${local.nombre}`, hacer);
      if (hecho === null) fallos += 1;
      else avisos += hecho;
    }

    // La nota en Google, cada tres días.
    const toca =
      !enGestion &&
      contexto.google !== null &&
      local.googleId !== null &&
      (local.googleLeidoEn === null || Date.parse(local.googleLeidoEn) <= hace);
    if (toca) {
      const hecho = await aparte(contexto, `poner al día la nota de ${local.nombre}`, (c) =>
        ponerAlDiaLaNota(c, local.organizacionId, local.id),
      );
      if (hecho === null) fallos += 1;
      else if (hecho) notas += 1;
    }
  }

  return { avisos, notas, fallos };
}
