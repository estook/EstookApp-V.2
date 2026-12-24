import { z } from 'zod';
import {
  AVISO_DE_LO_CONGELADO_EN_DIAS,
  ZONAS,
  VENTANA_DE_CONSUMO,
  aCentimos,
  cantidad as cuantasHay,
  comoEsta,
  comoPrecioPorUnidad,
  consumoMedioDiario,
  pesosDeLaSemana,
  cuandoCae,
  diasDeCobertura,
  fechaEnElLocal,
  horaDeCorte,
  horaEnElLocal,
  jornadaDe,
  ivaDeCompraPorDefecto,
  masDias,
  milesimas as enMilesimas,
  minimoCalculado,
  cuantoPedir,
  previsionDeAgotamiento,
  proximoReparto,
  leFalta,
  urgenciaDe,
  valorDeLasExistencias,
  type Consumo,
  type EstadoDeExistencias,
  type FechaOperativa,
  type MinimoCalculado,
  type SugerenciaDeCompra,
} from '@estook/dominio';
import { consulta, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import { porQueNoSeAnula } from '../almacen.ts';
import { firmarLasFotos, laFirmada } from '../fotos-firmadas.ts';

/**
 * Lo que Almacén enseña (M6).
 *
 * ── La regla que ordena este fichero entero ──────────────────────────────────
 *
 * «**Un rol sin costes no recibe ni un campo de coste en ninguna respuesta**»
 * (Auditoría, parte 8). Un cocinero tiene Almacén entera —apunta lo que entra
 * y lo que sale, ajusta la cámara, mira lo que caduca— y **no tiene**
 * `dato.precio_de_compra`.
 *
 * Eso no se resuelve escondiendo una columna en la pantalla: se resuelve **no
 * enviándola**. Las políticas de la 0023 ya cierran la tabla de precios por
 * filas, pero hay cifras derivadas —el coste por unidad de uso, lo que vale la
 * cámara, el precio medio ponderado— que salen del libro de movimientos, que un
 * cocinero sí puede leer. Esas se quitan aquí, con `sinPrecios`, y hay una
 * prueba que llama a la API a pelo con un cocinero para comprobar que no viajan.
 *
 * ── Y la segunda: cada cifra lleva de dónde sale ─────────────────────────────
 *
 * «Cada número lleva debajo de dónde sale y de qué periodo es» (Evolución 1.0).
 * Por eso el consumo no es un número suelto: viene con cuántos días se han
 * mirado, y cuando no se puede decir, viene con la frase de por qué no.
 */

// ── Lo que la pantalla recibe de cada producto ───────────────────────────────

export interface ProductoEnLista {
  readonly id: string;
  readonly nombre: string;
  readonly categoria: string | null;
  /**
   * Los identificadores, y no solo los nombres.
   *
   * Sin ellos la ficha **no podía preseleccionar nada**, y al guardar mandaba
   * nulo: editar el nombre de un producto le borraba la categoría y el
   * proveedor sin decir nada. Un nombre sirve para enseñar; para volver a
   * guardar hace falta el identificador.
   */
  readonly categoriaId: string | null;
  readonly proveedorId: string | null;
  readonly formato: string | null;
  readonly unidadDeUso: string;
  readonly factor: number;
  readonly pesoVariable: boolean;
  readonly esEjemplo: boolean;
  readonly activo: boolean;
  readonly proveedor: string | null;
  readonly codigoDeBarras: string | null;
  /** Decide el impuesto que lleva lo que se venda. Nunca se supone. */
  readonly categoriaFiscal: string;
  readonly notas: string | null;

  readonly cantidad: number;
  readonly minimo: number | null;
  readonly estado: EstadoDeExistencias;

  // ── Lo que solo ve quien puede ver precios ─────────────────────────────────
  readonly precioCentimos?: number | null;
  readonly costeMilesimas?: number | null;
  /** «0,0039 €/g». Texto, para que no se pueda seguir calculando con él. */
  readonly costePorUnidad?: string | null;
  readonly valorCentimos?: number | null;
  /** Si el valor sale del precio de hoy porque lo que hay entró sin coste. */
  readonly valorEsEstimado?: boolean;

  // ── La capa inteligente ────────────────────────────────────────────────────
  readonly consumo: Consumo;
  readonly diasDeCobertura: number | null;
  /** ISO completo, con hora: «se agota el viernes a las 20:30». */
  readonly seAgotaEn: string | null;
  /** Cuánto pedir en cajas enteras y por qué, contando con el reparto (M7). */
  readonly sugerencia: SugerenciaDeCompra | null;
  /** Si su mínimo lo rehace Estook cada lunes (M8 · 0078). */
  readonly minimoCalculado: boolean;
  /**
   * El mínimo que saldría con lo que se gasta y el reparto de su proveedor, y por qué
   * (M8 · 0078). Nulo si todavía no se sabe a qué ritmo se gasta.
   */
  readonly minimoQueCalcula: MinimoCalculado | null;

  // ── M7, repaso · lo que vio Richi ──────────────────────────────────────────
  /** Si tiene algo en el congelador: un lote congelado que no se ha quitado. */
  readonly congelado: boolean;
  /** Cuánto hay congelado, si los lotes lo dicen. Nulo: hay algo y no se sabe cuánto. */
  readonly congeladoCuanto: number | null;
  /**
   * El IVA que se paga al comprarlo: el que se le eligió, o el de su categoría.
   * Nulo: sin tipo, como en Canarias. No es un importe: lo ve todo el mundo.
   */
  readonly ivaDeCompra: number | null;
  /** Si ese tipo lo eligió alguien, o sale de la categoría. */
  readonly ivaDeCompraElegido: boolean;
  /**
   * De dónde es: cocina, sala o limpieza (0035).
   *
   * No es solo un filtro: decide **quién lo ve**. Un cocinero no recibe los
   * productos de sala, y no porque se le escondan: la política de la tabla no se
   * los da.
   */
  readonly zona: string;
  /** Lo que trae cada unidad, cuando se cuenta por unidades: 250 (g). */
  readonly contenidoPorUnidad: number | null;
  readonly unidadDelContenido: string | null;
  /** Cuántos meses aguanta congelado: de ahí sale su aviso (repaso del 25-sep, 0049). */
  readonly congeladoAguantaMeses: number;

  // ── Entrega V · su foto ────────────────────────────────────────────────────
  /**
   * El enlace de su miniatura de 160 px, **firmado y con caducidad**. Nulo: no
   * tiene foto, o el almacén no ha contestado, y la pantalla pinta la inicial. Solo
   * lo traen las consultas que enseñan la lista y la ficha; las que cuentan (el
   * pedido sugerido, «Hoy») no lo piden, y ahí no viene.
   */
  readonly miniatura?: string | null;
}

/**
 * Quita del producto todo lo que huela a dinero.
 *
 * **No los pone a cero ni a nulo: los quita.** Un campo con `null` sigue
 * diciendo que existe, y a veces eso ya es información de más. Es la misma
 * decisión que toma `recortar` en `@estook/permisos`, y aquí se hace a mano
 * porque estos cuatro campos son derivados y no columnas de una tabla.
 */
const LO_QUE_ES_DINERO: readonly string[] = [
  'precioCentimos',
  'costeMilesimas',
  'costePorUnidad',
  'valorCentimos',
  // No es un importe, pero dice de dónde sale uno: a quien no ve precios no le
  // sirve de nada y es una pista de más.
  'valorEsEstimado',
];

/** Devuelve una copia con solo las claves que no son dinero. */
function sinLosCamposDeDinero<T extends object>(dato: T, fuera: readonly string[]): T {
  return Object.fromEntries(
    Object.entries(dato).filter(([clave]) => !fuera.includes(clave)),
  ) as unknown as T;
}

function sinPrecios(producto: ProductoEnLista): ProductoEnLista {
  return sinLosCamposDeDinero(producto, LO_QUE_ES_DINERO);
}

export async function puedeVerPrecios(contexto: Contexto, localId: string): Promise<boolean> {
  const filas = await contexto.sql<{ puede: boolean }[]>`
    select estook.puede_ver('dato.precio_de_compra', ${localId}::uuid) as puede
  `;
  return filas[0]?.puede === true;
}

function elLocal(contexto: Contexto): string {
  const localId = contexto.sesion?.localId;
  if (!localId) {
    throw new FalloDeAplicacion('faltan_datos', {
      porque: 'Hay que estar dentro de un local para ver su almacén. Elige uno primero.',
    });
  }
  return localId;
}

/**
 * La consulta gorda, en una sola pasada.
 *
 * Producto, categoría, proveedor, existencias, precio vigente y las salidas de
 * la ventana de consumo, todo junto. Traérselo en cinco consultas y juntarlo en
 * memoria costaría cinco viajes por pantalla, y el presupuesto de velocidad de
 * B7 no perdona.
 */
interface FilaDeProducto {
  /** Cuántas filas cumplen los filtros, antes de partir la lista en trozos. */
  total_filas: number;
  id: string;
  nombre: string;
  categoria: string | null;
  categoria_id: string | null;
  proveedor_id: string | null;
  formato: string | null;
  unidad_de_uso: string;
  factor: string;
  peso_variable: boolean;
  es_ejemplo: boolean;
  activo: boolean;
  proveedor: string | null;
  codigo_de_barras: string | null;
  categoria_fiscal: string;
  notas: string | null;
  minimo: string | null;
  minimo_calculado: boolean;
  cantidad: string | null;
  coste_medio: string | null;
  precio_centimos: string | null;
  coste_vigente: string | null;
  salidas: string | null;
  dias_con_datos: number;
  // R2 · las salidas de los días enteros de la ventana, por día de la semana (de
  // lunes a domingo), para repartir el gasto; y lo pedido que no ha llegado.
  salidas_semana: number[] | null;
  pedido_sin_llegar: string | null;
  // M7 · cómo reparte su proveedor principal, para que la sugerencia sepa qué día
  // llega lo que se pide y hasta cuándo tiene que durar.
  dias_de_reparto: number[] | null;
  plazo_de_entrega: number | null;
  hora_limite: string | null;
  // M7, repaso · congelado, IVA de compra y lo que trae cada unidad.
  congelado: boolean;
  congelado_cuanto: string | null;
  iva_de_compra: string | null;
  zona: string;
  territorio: string;
  contenido_por_unidad: string | null;
  unidad_del_contenido: string | null;
  congelado_aguanta_meses: number;
  // Entrega V · las claves de su foto en el almacén. No salen nunca hacia la
  // pantalla: salen sus enlaces firmados, que caducan.
  foto_clave: string | null;
  miniatura_clave: string | null;
}

/**
 * Lo más que se lee de una vez cuando hay que filtrar o contar en el servidor.
 *
 * Hasta el 23-sep eran doscientos, y cortaban **en silencio**: «Hoy», el pedido
 * sugerido y la comparativa de precios de un local con más de doscientos productos
 * se dejaban fuera los del final del abecedario. Un local tiene cientos, no miles;
 * el tope existe para que nunca sea una consulta sin fin.
 */
const TOPE_DE_PRODUCTOS = 5000;

/** El reloj de pared del local, que es con lo que cuenta un proveedor. */
interface RelojDelLocal {
  readonly hoy: FechaOperativa;
  readonly hora: string;
}

async function leerProductos(
  contexto: Contexto,
  localId: string,
  filtros: {
    texto: string;
    categoriaId: string | null;
    /**
     * Uno solo, por su identificador.
     *
     * Existe para que la ficha de un producto **lea una fila y no trescientas**.
     * La primera versión traía la lista entera y buscaba dentro, y con un local
     * de verdad eso son trescientas filas y sus subconsultas para devolver una:
     * el presupuesto de velocidad de B7 no perdona eso.
     */
    productoId: string | null;
    /**
     * Solo los de este proveedor principal (M7). Es lo que sugiere un pedido: lo
     * de Makro que no llega a su reparto de después.
     */
    proveedorId?: string | null;
    soloConProblema: boolean;
    /**
     * Solo los que no tienen precio vigente.
     *
     * Es la vista «Sin precio» de la pantalla de Productos, y va en el servidor y
     * no filtrando la lista al llegar porque **la lista viene acotada a
     * cincuenta**: filtrar cincuenta filas ya traidas daria «no hay ninguno» en
     * un local con trescientos productos y los sin precio en la cola del
     * alfabeto. Un filtro que solo funciona cuando la lista cabe entera es un
     * filtro que miente.
     */
    soloSinPrecio: boolean;
    incluirEjemplos: boolean;
    incluirDesactivados: boolean;
    /**
     * Solo los desactivados, que es la vista «Desactivados».
     *
     * No es lo mismo que `incluirDesactivados`, y la diferencia importa: ese
     * ensena los activos **y** los desactivados juntos, que era el interruptor de
     * antes; este ensena solo los que se quitaron de en medio, que es lo que se
     * quiere cuando se va a buscar uno para traerlo de vuelta.
     */
    soloDesactivados: boolean;
    /** Solo los que tienen algo congelado, que es la vista «Congelados» (M7, repaso). */
    soloCongelados?: boolean;
    /**
     * De qué zona: cocina, sala o limpieza (0035). Sin decir nada, las que se vean.
     *
     * **No es lo que protege el dato**: eso lo hace la política de la tabla, que
     * no le da a un cocinero los productos de sala aunque los pida. Esto es el
     * filtro de la pantalla, que es otra cosa y va en otra capa.
     */
    zona?: string | null;
    limite: number;
    salto: number;
  },
): Promise<{
  filas: FilaDeProducto[];
  hoy: FechaOperativa;
  desde: FechaOperativa;
  reloj: RelojDelLocal;
}> {
  const zonas = await contexto.sql<{ zona_horaria: string }[]>`
    select zona_horaria from estook.local where id = ${localId}
  `;
  const zona = zonas[0]?.zona_horaria ?? 'Europe/Madrid';
  const hoy = fechaEnElLocal(contexto.ahora, zona);
  const desde = masDias(hoy, -VENTANA_DE_CONSUMO);
  const reloj: RelojDelLocal = { hoy, hora: horaEnElLocal(contexto.ahora, zona) };

  // ── En dos tiempos, y no es capricho (23-sep-2026) ─────────────────────────
  //
  // Primero se **eligen** los productos de esta página y se cuentan todos los que
  // cumplen, con lo justo para filtrar; después se calcula lo caro —las salidas,
  // los días con datos, lo congelado— **solo de los elegidos**. Contar con
  // `count(*) over ()` en la consulta de siempre obligaba a Postgres a calcular esas
  // columnas de todos los productos del local, no de los cincuenta de la página:
  // con 400 productos, cada lista tardaba el doble (lo midió el repaso del 23-sep).
  const filas = await contexto.sql<FilaDeProducto[]>`
    with elegidos as (
      select p.id, count(*) over ()::int as total_filas
      from estook.producto p
      join estook.local lc on lc.id = p.local_id
     where p.local_id = ${localId}
       and (${filtros.productoId}::uuid is null or p.id = ${filtros.productoId}::uuid)
       and (${filtros.proveedorId ?? null}::uuid is null
            or p.proveedor_id = ${filtros.proveedorId ?? null}::uuid)
       and (${filtros.incluirDesactivados} or p.activo)
       and (not ${filtros.soloDesactivados} or not p.activo)
       and (${filtros.incluirEjemplos} or not p.es_ejemplo)
       -- ── La zona que se está mirando, y las que se pueden mirar ───────────
       --
       -- Dos cosas en una línea, y las dos hacen falta. La primera es el filtro:
       -- lo que se ha elegido arriba. La segunda es **lo de cada uno**: un
       -- cocinero no ve en esta lista el género de la barra, aunque pida «Sala» a
       -- mano, porque esta pantalla es su almacén y no el de otro (0038).
       --
       -- Va aquí y no en la política de la tabla a propósito: leer el género del
       -- local hace falta para apuntar una merma, recibir un albarán o buscar. Lo
       -- que se acota es **esta lista**, no el dato.
       and (${filtros.zona ?? null}::text is null
            or p.zona::text = ${filtros.zona ?? null}::text)
       -- La zona de quien mira se calcula una vez, no una por producto: aquí se
       -- recorren todos para contarlos.
       and p.zona = any ((select estook.zonas_que_ve(${localId}::uuid))::estook.zona_del_producto[])
       and (${filtros.categoriaId}::uuid is null or p.categoria_id = ${filtros.categoriaId}::uuid)
       -- El precio vigente, solo si se está mirando «Sin precio»: calcularlo de
       -- todos para contarlos era lo que hacía lenta la lista.
       and (not ${filtros.soloSinPrecio}
            or (estook.precio_vigente(p.id)).precio_centimos is null)
       and (not ${filtros.soloCongelados ?? false} or exists (
             select 1 from estook.lote lo
              where lo.producto_id = p.id
                and lo.congelado_el is not null and lo.retirado_en is null
           ))
       and (
         ${filtros.texto} = ''
         or estook.sin_acentos(p.nombre) like '%' || estook.sin_acentos(${filtros.texto}) || '%'
         or similarity(estook.sin_acentos(p.nombre), estook.sin_acentos(${filtros.texto})) > 0.3
         or p.codigo_de_barras = ${filtros.texto}
       )
       order by p.nombre, p.id
       limit ${filtros.limite} offset ${filtros.salto}
    )
    select el.total_filas,
           p.id, p.nombre, c.nombre as categoria, p.categoria_id, p.proveedor_id,
           p.categoria_fiscal::text as categoria_fiscal, p.notas, p.formato,
           p.unidad_de_uso::text as unidad_de_uso,
           p.factor::text as factor,
           p.peso_variable, p.es_ejemplo, p.activo,
           pv.nombre as proveedor, p.codigo_de_barras,
           p.minimo::text as minimo,
           p.minimo_calculado,
           e.cantidad::text as cantidad,
           e.coste_milesimas::text as coste_medio,
           pr.precio_centimos::text as precio_centimos,
           pr.coste_milesimas::text as coste_vigente,
           (
             -- Lo que salió, menos lo que volvió porque se cobró de más (0212).
             select greatest(0, coalesce(sum(-m.cantidad), 0))::text
               from estook.movimiento_que_cuenta m
              where m.producto_id = p.id
                and (m.cantidad < 0 or coalesce(m.referencia ? 'vuelve_de', false))
                -- La otra mitad de una compra que ya se había contado no es género gastado (0199, 27).
                and not coalesce(m.referencia ? 'ya_contado', false)
                and m.fecha_operativa >= ${desde}::date
                and m.fecha_operativa <= ${hoy}::date
           ) as salidas,
           -- Con una línea de antes de la ventana ya son todos sus días: no hace falta leer su historia
           -- entera para saber cuál fue la primera, que con un año son miles por producto (0203).
           case
             when exists (
               select 1 from estook.movimiento_de_stock m
                where m.producto_id = p.id
                  and m.fecha_operativa <= ${hoy}::date - ${VENTANA_DE_CONSUMO}::int
             ) then ${VENTANA_DE_CONSUMO}::int
             else coalesce((
               select (${hoy}::date - min(m.fecha_operativa))::int
                 from estook.movimiento_de_stock m
                where m.producto_id = p.id
             ), 0)
           end as dias_con_datos,
           -- R2 (0053) · Lo que sale cada día de la semana, en los días enteros de
           -- la ventana: sin hoy, que va a medias. De lunes (1) a domingo (7).
           (
             select array_agg(coalesce(s.cuanto, 0)::float8 order by d.dia)
               from generate_series(1, 7) as d(dia)
               left join (
                 select extract(isodow from m.fecha_operativa)::int as dia,
                        greatest(0, sum(-m.cantidad)) as cuanto
                   from estook.movimiento_que_cuenta m
                  where m.producto_id = p.id
                    and (m.cantidad < 0 or coalesce(m.referencia ? 'vuelve_de', false))
                    and not coalesce(m.referencia ? 'ya_contado', false)
                    and m.fecha_operativa >= ${desde}::date
                    and m.fecha_operativa < ${hoy}::date
                  group by 1
               ) s on s.dia = d.dia
           ) as salidas_semana,
           -- Lo mandado que no ha llegado: va a entrar, y pedirlo otra vez sería
           -- pedirlo dos veces. Lo que ya tenía que haber llegado no cuenta: si no
           -- se ha recibido, no se sabe si vendrá, y mejor pedir que quedarse sin.
           (
             select sum(l.cantidad * l.factor)::text
               from estook.pedido_de_compra pe
               join estook.linea_de_pedido l on l.pedido_id = pe.id
              where pe.local_id = p.local_id
                and pe.estado = 'enviado'
                and not pe.es_ejemplo
                and l.producto_id = p.id
                and (pe.llega_el >= ${hoy}::date
                     or (pe.llega_el is null
                         and pe.enviado_en >= ${contexto.ahora.toISOString()}::timestamptz - interval '7 days'))
           ) as pedido_sin_llegar,
           pv.dias_de_reparto::int[] as dias_de_reparto,
           pv.plazo_de_entrega::int as plazo_de_entrega,
           to_char(pv.hora_limite, 'HH24:MI') as hora_limite,
           exists (
             select 1 from estook.lote lo
              where lo.producto_id = p.id
                and lo.congelado_el is not null and lo.retirado_en is null
           ) as congelado,
           -- Cuánto hay congelado, cuando los lotes lo dicen (0035). Nulo si
           -- ninguno lleva cantidad: «hay algo congelado» y no cuánto, que es lo
           -- único que se sabía antes y lo que Richi vio mal.
           (
             select sum(lo.cantidad)::text
               from estook.lote lo
              where lo.producto_id = p.id
                and lo.congelado_el is not null and lo.retirado_en is null
                and lo.cantidad is not null
           ) as congelado_cuanto,
           p.iva_de_compra::text as iva_de_compra,
           p.zona::text as zona,
           lc.territorio::text as territorio,
           p.contenido_por_unidad::text as contenido_por_unidad,
           p.unidad_del_contenido::text as unidad_del_contenido,
           p.congelado_aguanta_meses::int as congelado_aguanta_meses,
           p.foto_clave, p.miniatura_clave
      from elegidos el
      join estook.producto p on p.id = el.id
      join estook.local lc on lc.id = p.local_id
      left join estook.categoria_de_producto c on c.id = p.categoria_id
      left join estook.proveedor pv on pv.id = p.proveedor_id
      left join estook.existencias e on e.producto_id = p.id
      -- El precio vigente de todos los elegidos de una pasada (0044): pedirlo
      -- producto a producto era lo más lento de la pantalla.
      left join estook.precios_vigentes(array(select el2.id from elegidos el2)) pr
        on pr.producto_id = p.id
     order by p.nombre, p.id
  `;

  return { filas, hoy, desde, reloj };
}

/**
 * Cuándo llegaría lo que se pida hoy de este producto, si su proveedor principal
 * tiene días de reparto. Nulo si no: la sugerencia lo dice y calcula cinco días.
 */
function cuandoLlegaria(fila: FilaDeProducto, reloj: RelojDelLocal) {
  if (fila.dias_de_reparto === null || fila.dias_de_reparto.length === 0) return null;
  const reparto = proximoReparto(
    {
      dias: fila.dias_de_reparto,
      plazo: fila.plazo_de_entrega ?? 1,
      horaLimite: fila.hora_limite,
    },
    reloj.hoy,
    reloj.hora,
  );
  return reparto === null
    ? null
    : { hoy: reloj.hoy, llega: reparto.llega, siguiente: reparto.siguiente };
}

/**
 * Lo que vale lo que hay en cámara, y si es una estimación.
 *
 * ── El caso que esto arregla ─────────────────────────────────────────────────
 *
 * Una ficha decía «500 ud · lo que hay vale 0,00 €». Las 500 habían entrado con
 * un ajuste, y un ajuste no trae coste: el precio medio se quedó a cero. Es la
 * cuenta bien hecha y el dato mal dicho.
 *
 * Cuando el medio es cero —o no hay— y el producto tiene precio, se valora **a su
 * precio de hoy**, y se marca como estimado para que la pantalla lo diga. En
 * cuanto entre género con su precio, el medio deja de ser cero y manda él.
 */
export function loQueValeLoQueHay(
  cantidad: number,
  costeMedio: number | null,
  costeVigente: number | null,
): { readonly valor: number | null; readonly estimado: boolean } {
  // **En negativo no hay nada, y nada no vale dinero negativo** (3-oct). El atún de
  // IKATZ, a −1.993 kg por una salida mal tecleada, «valía» −51.800 €. El total de
  // la cámara ya dejaba fuera lo negativo; la ficha y la lista, no.
  if (cantidad < 0) return { valor: 0, estimado: false };
  const sinCoste = costeMedio === null || costeMedio === 0;
  const coste = sinCoste && cantidad > 0 && costeVigente !== null ? costeVigente : costeMedio;
  if (coste === null) return { valor: null, estimado: false };
  return {
    valor: valorDeLasExistencias({ cantidad: cuantasHay(cantidad), coste: enMilesimas(coste) }),
    estimado: coste !== costeMedio,
  };
}

function componer(
  fila: FilaDeProducto,
  hoy: FechaOperativa,
  desde: FechaOperativa,
  ahora: Date,
  reloj: RelojDelLocal,
) {
  const cantidad = fila.cantidad === null ? 0 : Number(fila.cantidad);
  const minimo = fila.minimo === null ? null : Number(fila.minimo);
  const costeMedio = fila.coste_medio === null ? null : Number(fila.coste_medio);
  const salidas = fila.salidas === null ? 0 : Number(fila.salidas);
  const unidadDeUso = fila.unidad_de_uso;

  // Se le pasa el total ya sumado como una sola salida: la ventana ya la ha
  // aplicado la consulta, y el motor solo necesita el total y cuántos días
  // mirar. Repartirlo día a día para volver a sumarlo sería traer cien filas
  // para no usarlas.
  const consumo = consumoMedioDiario(
    salidas > 0 ? [{ fecha: hoy, cantidad: salidas }] : [],
    desde,
    hoy,
    fila.dias_con_datos,
  );

  const cobertura = diasDeCobertura(cantidad, consumo.porDia);
  const seAgota = previsionDeAgotamiento(cantidad, consumo.porDia, ahora);
  const costeVigente = fila.coste_vigente === null ? null : Number(fila.coste_vigente);
  const valorado = loQueValeLoQueHay(cantidad, costeMedio, costeVigente);

  const producto: ProductoEnLista = {
    id: fila.id,
    nombre: fila.nombre,
    categoria: fila.categoria,
    categoriaId: fila.categoria_id,
    proveedorId: fila.proveedor_id,
    categoriaFiscal: fila.categoria_fiscal,
    notas: fila.notas,
    formato: fila.formato,
    unidadDeUso,
    factor: Number(fila.factor),
    pesoVariable: fila.peso_variable,
    esEjemplo: fila.es_ejemplo,
    activo: fila.activo,
    proveedor: fila.proveedor,
    codigoDeBarras: fila.codigo_de_barras,

    cantidad,
    minimo,
    estado: comoEsta(cantidad, minimo),

    precioCentimos: fila.precio_centimos === null ? null : Number(fila.precio_centimos),
    costeMilesimas: costeVigente,
    costePorUnidad:
      costeVigente === null ? null : comoPrecioPorUnidad(costeVigente as never, unidadDeUso),
    // Lo que vale lo que hay, con el precio medio ponderado y no con el de la
    // lista: es lo que de verdad costó llenar esa cámara. La cuenta la hace
    // `valorDeLasExistencias`, del motor de coste de M2, que es quien sabe pasar
    // de milésimas a céntimos con un solo redondeo y al final.
    valorCentimos: valorado.valor,
    valorEsEstimado: valorado.estimado,

    consumo,
    diasDeCobertura: cobertura,
    seAgotaEn: seAgota === null ? null : seAgota.toISOString(),
    // La misma cuenta que el pedido de su proveedor y que «hoy toca pedir»: hasta
    // el reparto de después, con margen, en cajas enteras (M7, `cuantoPedir`).
    sugerencia: cuantoPedir(
      {
        existencias: cantidad,
        consumoPorDia: consumo.porDia,
        minimo,
        factor: Number(fila.factor),
        unidadDeUso,
        // R2 (0053): un viernes no gasta lo que un martes, y lo pedido no se pide dos veces.
        pesos: pesosDeLaSemana(fila.salidas_semana ?? [], fila.dias_con_datos, hoy),
        yaPedido: fila.pedido_sin_llegar === null ? 0 : Number(fila.pedido_sin_llegar),
      },
      cuandoLlegaria(fila, reloj),
    ),
    // El mínimo que saldría (3A · 0078): lo que se gasta × el mayor hueco entre
    // repartos, con margen. La misma cuenta para la propuesta y para el lunes.
    minimoCalculado: fila.minimo_calculado,
    minimoQueCalcula: minimoCalculado(consumo.porDia, fila.dias_de_reparto, unidadDeUso),

    congelado: fila.congelado,
    congeladoCuanto: fila.congelado_cuanto === null ? null : Number(fila.congelado_cuanto),
    // El IVA de compra sale del dominio si nadie lo ha elegido: la categoría y el
    // territorio lo deciden, y en Canarias no se supone nada.
    ivaDeCompra:
      fila.iva_de_compra === null
        ? ivaDeCompraPorDefecto(fila.categoria_fiscal, fila.territorio)
        : Number(fila.iva_de_compra),
    ivaDeCompraElegido: fila.iva_de_compra !== null,
    zona: fila.zona,
    contenidoPorUnidad:
      fila.contenido_por_unidad === null ? null : Number(fila.contenido_por_unidad),
    unidadDelContenido: fila.unidad_del_contenido,
    congeladoAguantaMeses: fila.congelado_aguanta_meses,
  };

  return producto;
}

/** Cada producto con el enlace de su miniatura, de una sola tanda. */
async function conSusMiniaturas(
  contexto: Contexto,
  productos: readonly ProductoEnLista[],
  filas: readonly FilaDeProducto[],
): Promise<ProductoEnLista[]> {
  const claveDe = new Map(filas.map((fila) => [fila.id, fila.miniatura_clave] as const));
  // Solo las de los productos que se enseñan: las filas pueden ser muchas más.
  const enlaces = await firmarLasFotos(
    contexto,
    productos.map((producto) => claveDe.get(producto.id) ?? null),
  );
  return productos.map((producto) => {
    const clave = claveDe.get(producto.id) ?? null;
    return { ...producto, miniatura: clave === null ? null : (enlaces.get(clave) ?? null) };
  });
}

/** Cómo escribe este local sus precios de compra, y si ya se les quitó el IVA. */
async function comoApuntaLosPrecios(
  contexto: Contexto,
  localId: string,
): Promise<{
  readonly conIva: boolean;
  readonly ivaQuitadoEn: string | null;
  readonly territorio: string;
}> {
  const filas = await contexto.sql<
    { con_iva: boolean; quitado: string | null; territorio: string }[]
  >`
    select precios_de_compra_con_iva as con_iva,
           to_char(iva_quitado_de_los_precios_en, 'YYYY-MM-DD') as quitado,
           territorio::text as territorio
      from estook.local where id = ${localId}
  `;
  return {
    conIva: filas[0]?.con_iva === true,
    ivaQuitadoEn: filas[0]?.quitado ?? null,
    territorio: filas[0]?.territorio ?? 'peninsula_y_baleares',
  };
}

/**
 * Los productos cuyo proveedor principal es este, con su sugerencia hecha (M7).
 *
 * Es **la misma lectura y la misma cuenta** que la lista de productos: por eso la
 * sugerencia del pedido de Makro y la de la ficha del aceite dicen lo mismo. Trae
 * los importes enteros; quien la use para contestar a alguien que no ve precios
 * tiene que quitárselos.
 */
export async function productosDelProveedor(
  contexto: Contexto,
  localId: string,
  proveedorId: string,
): Promise<ProductoEnLista[]> {
  const { filas, hoy, desde, reloj } = await leerProductos(contexto, localId, {
    texto: '',
    categoriaId: null,
    productoId: null,
    proveedorId,
    soloConProblema: false,
    soloSinPrecio: false,
    soloDesactivados: false,
    incluirEjemplos: true,
    incluirDesactivados: false,
    limite: TOPE_DE_PRODUCTOS,
    salto: 0,
  });
  return filas.map((fila) => componer(fila, hoy, desde, contexto.ahora, reloj));
}

/** Todos los activos del local, con su sugerencia y su consumo. Para comparar precios. */
export async function productosActivos(
  contexto: Contexto,
  localId: string,
  /** Uno solo: su ficha lee una fila y no trescientas. */
  productoId: string | null = null,
): Promise<ProductoEnLista[]> {
  const { filas, hoy, desde, reloj } = await leerProductos(contexto, localId, {
    texto: '',
    categoriaId: null,
    productoId,
    soloConProblema: false,
    soloSinPrecio: false,
    soloDesactivados: false,
    incluirEjemplos: false,
    incluirDesactivados: false,
    limite: TOPE_DE_PRODUCTOS,
    salto: 0,
  });
  return filas.map((fila) => componer(fila, hoy, desde, contexto.ahora, reloj));
}

/** Quita el dinero de un producto, para quien no ve precios. */
export function sinElDinero(producto: ProductoEnLista): ProductoEnLista {
  return sinPrecios(producto);
}

// ── La lista de productos ────────────────────────────────────────────────────

export const entradaMisProductos = z
  .object({
    texto: z.string().trim().max(120).optional(),
    categoria_id: z.string().uuid().nullable().optional(),
    /** Solo lo que necesita atención: negativo, agotado o bajo mínimo. */
    con_problema: z.coerce.boolean().optional(),
    /** Solo los que no tienen precio vigente. Es la vista «Sin precio». */
    sin_precio: z.coerce.boolean().optional(),
    /** Solo los que se quitaron de en medio. Es la vista «Desactivados». */
    solo_desactivados: z.coerce.boolean().optional(),
    /** Solo los que tienen algo congelado. Es la vista «Congelados» (M7, repaso). */
    congelados: z.coerce.boolean().optional(),
    /** De qué zona: cocina, sala o limpieza. Sin decir nada, las que se vean (0035). */
    zona: z.enum(ZONAS).optional(),
    incluir_ejemplos: z.coerce.boolean().optional(),
    incluir_desactivados: z.coerce.boolean().optional(),
    limite: z.coerce.number().int().min(1).max(200).optional(),
    salto: z.coerce.number().int().min(0).max(100_000).optional(),
  })
  .strict();

export type EntradaMisProductos = z.infer<typeof entradaMisProductos>;

export interface SalidaMisProductos {
  readonly productos: readonly ProductoEnLista[];
  readonly categorias: readonly {
    readonly id: string;
    readonly nombre: string;
    /** Comida, bebida u otro_articulo (0185, 1 · 3). Nulo: lo que diga su nombre. */
    readonly grupo: string | null;
    readonly cuantos: number;
  }[];
  readonly proveedores: readonly { readonly id: string; readonly nombre: string }[];
  /** Todos los productos activos del local, miren lo que miren. */
  readonly cuantosHay: number;
  /**
   * Cuántos cumplen **lo que se está mirando** —la vista, la zona, la categoría y
   * lo buscado—, contando todas las páginas. Es el título de la lista (23-sep).
   */
  readonly cuantosCumplen: number;
  readonly hayMas: boolean;
  readonly puedeVerPrecios: boolean;
  /** Cuántos de ejemplo quedan, para poder ofrecer quitarlos. */
  readonly ejemplos: number;
  /**
   * Cuántos productos activos hay en cada zona que esta persona ve (0035).
   *
   * Va aquí y no se cuenta en la pantalla porque la lista viene acotada a
   * cincuenta: contar lo que ha llegado diría «Sala (0)» en un local con
   * trescientas botellas. Es el mismo motivo por el que las vistas son filtros
   * del servidor.
   */
  readonly porZona: readonly { readonly zona: string; readonly cuantos: number }[];
  /** Lo que vale la cámara entera, sin contar los ejemplos. Solo con permiso. */
  readonly valorTotalCentimos?: number | null;
  /** Si en este local los precios de compra se escriben con IVA (M7, repaso). */
  readonly preciosConIva: boolean;
  /** El día que se les quitó el IVA a los precios que ya había. Una vez. */
  readonly ivaQuitadoEn: string | null;
  /** Dónde está a efectos fiscales: de ahí sale el IVA que se propone al dar de alta. */
  readonly territorio: string;
  /**
   * Cuántos hay en las vistas que se esconden vacías (repaso del 9-oct, punto 3): «Sin
   * precio», «Congelados» y «Desactivados» no ocupan sitio arriba si no tienen nada.
   * Con lo mismo que filtra cada vista, y en las zonas que ve quien mira.
   */
  readonly cuantosEnLasVistas: {
    readonly sinPrecio: number;
    readonly congelados: number;
    readonly desactivados: number;
  };
}

/**
 * Lo que vale lo que hay en la cámara, **sin los ejemplos**: «no cuenta para nada:
 * ni avisos, ni análisis, ni salud de los datos, ni informes» (Manifiesto 8). La
 * usan la lista de Productos y el Resumen de Almacén, y por eso vive aquí una
 * sola vez: estaba escrita dos veces, igual (regla 6).
 *
 * Lo que entró sin coste —un ajuste, o un producto dado de alta antes de que el alta
 * apuntara lo que había— tiene el medio a cero, y contarlo a cero es decir que 500
 * burratas no valen nada: se cuenta a su precio de hoy.
 *
 * ── Producto a producto, y el precio solo si hace falta (24-sep-2026) ──────────
 *
 * Unida a pelo, la vista `existencias` se calculaba sobre **el libro entero** en cada
 * consulta, y el precio vigente se buscaba para todos los productos: con 400
 * productos era más de un segundo en la base de pruebas, y lo más lento de las dos
 * pantallas. Ahora se lee la última línea de cada producto por su índice —la vista
 * sigue siendo la única que sabe qué es «lo que hay»— y el precio de hoy solo de lo
 * que entró sin coste, que `coalesce` no evalúa si no llega a él.
 */
async function elValorDeLaCamara(
  contexto: Contexto,
  localId: string,
): Promise<{ total: string | null }[]> {
  return contexto.sql<{ total: string | null }[]>`
    select sum(round(
             coalesce(
               nullif(e.coste_milesimas, 0),
               (estook.precio_vigente(p.id)).coste_milesimas,
               0
             ) * e.cantidad / 1000
           ))::text as total
      from estook.producto p
      join lateral (
        select x.cantidad, x.coste_milesimas
          from estook.existencias x
         where x.producto_id = p.id
      ) e on true
     where p.local_id = ${localId} and p.activo and not p.es_ejemplo
       and e.cantidad > 0
  `;
}

export const misProductos = consulta<EntradaMisProductos, SalidaMisProductos>({
  nombre: 'mis_productos',
  entrada: entradaMisProductos,
  exige: 'app.almacen',

  async ejecutar(contexto, entrada) {
    const localId = elLocal(contexto);
    const conPrecios = await puedeVerPrecios(contexto, localId);

    // «**Toda lista larga está acotada**: no se enseñan cincuenta filas
    // idénticas» (Auditoría, parte 8). Cincuenta por defecto, doscientas como
    // mucho, y se dice si hay más.
    const limite = entrada.limite ?? 50;
    const salto = entrada.salto ?? 0;

    /*
      ── «Bajo mínimo» se filtra ANTES de partir la lista (23-sep) ──────────────

      Lo vio Richi: «11 productos por debajo del mínimo» y salían tres. Eran dos
      fallos. El título contaba **todos los productos del local**, no los de la
      vista. Y esta vista traía los cincuenta primeros del abecedario y, de esos,
      se quedaba con los que estaban bajo mínimo: con más de cincuenta productos,
      uno bajo mínimo que empezara por «Z» no salía nunca. Es la regla 51 —un filtro
      que solo funciona cuando la lista cabe entera miente— en la vista que más
      importa.

      El estado (bajo mínimo, agotado, negativo) sale de sumar el libro, así que no
      se puede filtrar en la consulta: se leen **todos** los productos que cumplen
      lo demás, se filtran aquí, y después se parte la lista. Un local tiene cientos
      de productos, no cientos de miles; el tope de cinco mil es para que nunca sea
      una consulta sin fin.
    */
    const conProblema = entrada.con_problema === true;

    const { filas, hoy, desde, reloj } = await leerProductos(contexto, localId, {
      texto: entrada.texto ?? '',
      categoriaId: entrada.categoria_id ?? null,
      productoId: null,
      soloConProblema: entrada.con_problema === true,
      soloSinPrecio: entrada.sin_precio === true,
      soloDesactivados: entrada.solo_desactivados === true,
      soloCongelados: entrada.congelados === true,
      zona: entrada.zona ?? null,
      incluirEjemplos: entrada.incluir_ejemplos !== false,
      incluirDesactivados: entrada.incluir_desactivados === true,
      limite: conProblema ? TOPE_DE_PRODUCTOS : limite,
      salto: conProblema ? 0 : salto,
    });
    const precios = await comoApuntaLosPrecios(contexto, localId);

    let productos = filas.map((fila) => componer(fila, hoy, desde, contexto.ahora, reloj));
    // Cuántos cumplen lo que se está mirando: **esto** es el título de la lista.
    let cuantosCumplen = filas[0]?.total_filas ?? 0;

    if (conProblema) {
      productos = productos.filter((p) => leFalta(p.estado));
      cuantosCumplen = productos.length;
      productos = productos.slice(salto, salto + limite);
    }
    // Con la lista partida en la consulta, lo que hay más allá lo dice el total.
    const hayMas = salto + productos.length < cuantosCumplen;

    if (!conPrecios) productos = productos.map(sinPrecios);

    // Las miniaturas, **solo de la página que se enseña** y de una tanda: firmar
    // las de los cinco mil de «Bajo mínimo» antes de partir la lista no serviría de
    // nada (entrega V).
    productos = await conSusMiniaturas(contexto, productos, filas);

    // ── Las categorías, contadas **dentro de la zona que se está mirando** ──
    //
    // Antes contaban sobre el local entero, así que en «Sala» salía «Carnes
    // (14)» y al elegirla no había ninguna. Una categoría que promete catorce y
    // enseña cero es peor que no ofrecerla: la lista de categorías es el índice
    // de lo que estás mirando, no del almacén entero.
    //
    // Y por eso se devuelven **con cero incluido** solo si la zona no está
    // elegida: al elegir zona, las que no tienen nada no se ofrecen.
    // `grupo` (0185, 1 · 3), de la fila entera: la API puede ir antes que la migración 0165.
    const categorias = await contexto.sql<
      { id: string; nombre: string; grupo: string | null; cuantos: number }[]
    >`
      select c.id, c.nombre, to_jsonb(c) ->> 'grupo' as grupo,
             (select count(*)::int from estook.producto p
               where p.categoria_id = c.id and p.activo
                 and (${entrada.zona ?? null}::text is null
                      or p.zona::text = ${entrada.zona ?? null}::text)) as cuantos
        from estook.categoria_de_producto c
       where c.local_id = ${localId} and c.activa
       order by c.orden, c.nombre
    `;

    const proveedores = await contexto.sql<{ id: string; nombre: string }[]>`
      select id, nombre from estook.proveedor
       where local_id = ${localId} and activo
       order by nombre
    `;

    // Cuántos hay en cada zona **de las que ve esta persona**: a un cocinero,
    // «Sala» no le sale con cero, no le sale. La misma condición que la lista, o
    // el desplegable ofrecería un camino a ninguna parte.
    const porZona = await contexto.sql<{ zona: string; cuantos: number }[]>`
      select p.zona::text as zona, count(*)::int as cuantos
        from estook.producto p
       where p.local_id = ${localId} and p.activo
         and p.zona = any (estook.zonas_que_ve(p.local_id))
       group by p.zona
    `;

    const cuentas = await contexto.sql<{ cuantos: number; ejemplos: number }[]>`
      select count(*) filter (where p.activo)::int as cuantos,
             count(*) filter (where p.activo and p.es_ejemplo)::int as ejemplos
        from estook.producto p
       where p.local_id = ${localId}
    `;

    // Lo que hay en las vistas que se esconden vacías. «Sin precio» es no tener
    // ninguno vigente, que es lo que mira su filtro (precio_vigente) sin calcularlo.
    const enLasVistas = await contexto.sql<
      { sin_precio: number; congelados: number; desactivados: number }[]
    >`
      select count(*) filter (
               where p.activo and not exists (
                 select 1 from estook.precio_de_producto pp
                  where pp.producto_id = p.id and pp.hasta is null
               )
             )::int as sin_precio,
             count(*) filter (
               where p.activo and exists (
                 select 1 from estook.lote lo
                  where lo.producto_id = p.id
                    and lo.congelado_el is not null and lo.retirado_en is null
               )
             )::int as congelados,
             count(*) filter (where not p.activo)::int as desactivados
        from estook.producto p
       where p.local_id = ${localId}
         and (${entrada.incluir_ejemplos !== false} or not p.es_ejemplo)
         and p.zona = any ((select estook.zonas_que_ve(${localId}::uuid))::estook.zona_del_producto[])
    `;

    // El valor de la cámara **sin los ejemplos**: «no cuenta para nada: ni
    // avisos, ni análisis, ni salud de los datos, ni informes» (Manifiesto 8).
    const valor = conPrecios ? await elValorDeLaCamara(contexto, localId) : null;

    return {
      productos,
      categorias,
      proveedores,
      cuantosHay: cuentas[0]?.cuantos ?? 0,
      cuantosCumplen,
      hayMas,
      puedeVerPrecios: conPrecios,
      ejemplos: cuentas[0]?.ejemplos ?? 0,
      porZona: porZona.map((z) => ({ zona: z.zona, cuantos: z.cuantos })),
      ...(conPrecios
        ? {
            valorTotalCentimos:
              valor?.[0]?.total === null || valor?.[0] === undefined ? 0 : Number(valor[0].total),
          }
        : {}),
      preciosConIva: precios.conIva,
      ivaQuitadoEn: precios.ivaQuitadoEn,
      territorio: precios.territorio,
      cuantosEnLasVistas: {
        sinPrecio: enLasVistas[0]?.sin_precio ?? 0,
        congelados: enLasVistas[0]?.congelados ?? 0,
        desactivados: enLasVistas[0]?.desactivados ?? 0,
      },
    };
  },
});

// ── La ficha de un producto ──────────────────────────────────────────────────

export interface PrecioEnFicha {
  readonly id: string;
  readonly proveedor: string | null;
  readonly proveedorId: string | null;
  readonly precioCentimos: number;
  readonly costeMilesimas: number;
  readonly costePorUnidad: string;
  readonly formato: string | null;
  readonly desde: string;
  readonly hasta: string | null;
  readonly vigente: boolean;
  readonly origen: string;
  /**
   * Quién lo puso.
   *
   * Se guardaba desde el primer día de M6 en `precio_de_producto.creado_por` y
   * **no salía de la base de datos**: la ficha enseñaba el precio y la fecha, y
   * la única columna de todo el esquema que se escribía sin que nadie la leyera.
   *
   * «Cada persona entra con su PIN, y **lo que hace queda con su nombre**»
   * (Manifiesto 8). El libro de movimientos ya lo cumplía; el de precios, no. Y
   * es donde más falta hace: un precio mal metido se arrastra a todos los
   * escandallos, y lo primero que se pregunta es quién lo puso.
   *
   * Nulo si esa persona ya no está: la fila del precio no se borra por eso.
   */
  readonly quien: string | null;
}

export interface MovimientoEnFicha {
  readonly id: string;
  readonly tipo: string;
  readonly cantidad: number;
  readonly cantidadDespues: number;
  readonly motivo: string | null;
  readonly fechaOperativa: string;
  readonly ocurrioEn: string;
  readonly quien: string | null;
  readonly lote: string | null;
  readonly costeMilesimas?: number | null;
  /** Lo de anular (3-oct, 0055). */
  readonly anulado: boolean;
  readonly esAnulacion: boolean;
  readonly sePuedeAnular: boolean;
}

/**
 * Si una línea del libro está anulada, si es la que anula y si se puede anular.
 * La regla es la del comando (`porQueNoSeAnula`): el botón sale donde sirve.
 */
function loDeAnular(
  f: {
    readonly tipo: string;
    readonly origen: string | null;
    readonly lote_id: string | null;
    readonly fecha_operativa: string;
    readonly anula: string | null;
    readonly anulado: boolean;
  },
  hoy: string,
): { readonly anulado: boolean; readonly esAnulacion: boolean; readonly sePuedeAnular: boolean } {
  return {
    anulado: f.anulado,
    esAnulacion: f.anula !== null,
    sePuedeAnular:
      porQueNoSeAnula(
        {
          tipo: f.tipo,
          origen: f.origen,
          loteId: f.lote_id,
          fechaOperativa: f.fecha_operativa,
          esAnulacion: f.anula !== null,
          yaAnulado: f.anulado,
        },
        hoy,
      ) === null,
  };
}

export interface LoteEnFicha {
  readonly id: string;
  readonly codigo: string | null;
  readonly caducaEl: string | null;
  readonly recibidoEl: string;
  readonly diasParaCaducar: number | null;
  /** Cuándo se congeló. Nulo: no está congelado (M7, repaso). */
  readonly congeladoEl: string | null;
  /**
   * El día que cumple lo que aguanta congelado, y los días que le faltan (0049).
   * Nulos si no está congelado. Lo congelado avisa por esto, no por su caducidad.
   */
  readonly cumpleCongeladoEl: string | null;
  readonly diasParaCumplir: number | null;
  /** Cuánto lleva este lote, en unidad de uso. Nulo: no se sabe (0035). */
  readonly cantidad: number | null;
}

export interface SalidaUnProducto {
  readonly producto: ProductoEnLista;
  readonly precios: readonly PrecioEnFicha[];
  readonly movimientos: readonly MovimientoEnFicha[];
  readonly lotes: readonly LoteEnFicha[];
  readonly alergenos: readonly string[];
  /**
   * En cuántas fichas técnicas está. «Se avisa de en cuántas está antes de
   * desactivar» (Auditoría 2.6). Hoy es cero siempre porque las fichas son M9:
   * la cuenta vive donde tiene que vivir y se llenará sola.
   */
  readonly enCuantasFichas: number;
  readonly puedeVerPrecios: boolean;
  /** Si en este local los precios de compra se escriben con IVA (M7, repaso). */
  readonly preciosConIva: boolean;
  /**
   * El enlace de su foto de 800 px, firmado y con caducidad (entrega V). Nulo: no
   * tiene. La miniatura va dentro del producto, como en la lista.
   */
  readonly foto: string | null;
}

export const unProducto = consulta<{ producto_id: string }, SalidaUnProducto>({
  nombre: 'un_producto',
  entrada: z.object({ producto_id: z.string().uuid() }).strict(),
  exige: 'app.almacen',

  async ejecutar(contexto, entrada) {
    const localId = elLocal(contexto);
    const conPrecios = await puedeVerPrecios(contexto, localId);

    const { filas, hoy, desde, reloj } = await leerProductos(contexto, localId, {
      texto: '',
      categoriaId: null,
      productoId: entrada.producto_id,
      soloConProblema: false,
      soloSinPrecio: false,
      soloDesactivados: false,
      incluirEjemplos: true,
      incluirDesactivados: true,
      limite: 1,
      salto: 0,
    });

    const fila = filas[0];
    if (!fila) {
      throw new FalloDeAplicacion('no_existe', {
        porque: 'Ese producto no está, o no es de un local que puedas ver.',
      });
    }

    const compuesto = componer(fila, hoy, desde, contexto.ahora, reloj);
    const sinDinero = conPrecios ? compuesto : sinPrecios(compuesto);

    // La foto y su miniatura, firmadas las dos de una vez (entrega V).
    const fotos = await firmarLasFotos(contexto, [fila.foto_clave, fila.miniatura_clave]);
    const producto: ProductoEnLista = {
      ...sinDinero,
      miniatura: fila.miniatura_clave === null ? null : (fotos.get(fila.miniatura_clave) ?? null),
    };
    const foto = fila.foto_clave === null ? null : (fotos.get(fila.foto_clave) ?? null);

    // El histórico entero, incluido el de cada proveedor. Es la mitad de la capa
    // inteligente de M6: «histórico de precio por proveedor», y la comparativa
    // que enseña dónde está el dinero fácil.
    const precios = conPrecios
      ? await contexto.sql<
          {
            id: string;
            proveedor: string | null;
            proveedor_id: string | null;
            precio_centimos: string;
            coste_milesimas: string;
            formato: string | null;
            desde: string;
            hasta: string | null;
            origen: string;
            quien: string | null;
          }[]
        >`
          select pr.id, pv.nombre as proveedor, pr.proveedor_id,
                 pr.precio_centimos::text as precio_centimos,
                 pr.coste_milesimas::text as coste_milesimas,
                 pr.formato,
                 to_char(pr.desde, 'YYYY-MM-DD') as desde,
                 to_char(pr.hasta, 'YYYY-MM-DD') as hasta,
                 pr.origen::text as origen,
                 -- Union por la izquierda, no interna: si quien lo puso ya no esta,
                 -- el precio sigue estando. Con una union interna el historico
                 -- perderia filas cada vez que alguien deja el local, que es justo
                 -- lo contrario de para lo que existe un historico.
                 pe.nombre as quien
            from estook.precio_de_producto pr
            left join estook.proveedor pv on pv.id = pr.proveedor_id
            left join estook.persona pe on pe.id = pr.creado_por
           where pr.producto_id = ${entrada.producto_id}
           order by pr.hasta nulls first, pr.desde desc
           limit 50
        `
      : [];

    const movimientos = await contexto.sql<
      {
        id: string;
        tipo: string;
        cantidad: string;
        cantidad_despues: string;
        coste_milesimas: string | null;
        motivo: string | null;
        fecha_operativa: string;
        ocurrido_en: string;
        quien: string | null;
        lote: string | null;
        origen: string | null;
        lote_id: string | null;
        anula: string | null;
        anulado: boolean;
      }[]
    >`
      -- La línea que revaloró la cámara (0076) no es un ajuste de nada: se dice lo que es.
      select m.id::text as id,
             case when m.origen = 'revalorar' then 'revalorado' else m.tipo::text end as tipo,
             m.cantidad::text as cantidad,
             m.cantidad_despues::text as cantidad_despues,
             m.coste_milesimas::text as coste_milesimas,
             m.motivo,
             to_char(m.fecha_operativa, 'YYYY-MM-DD') as fecha_operativa,
             to_char(m.ocurrido_en, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as ocurrido_en,
             pe.nombre as quien,
             l.codigo as lote,
             m.origen, m.lote_id::text as lote_id,
             m.referencia ->> 'anula' as anula,
             exists (
               select 1 from estook.movimiento_de_stock a
                where a.producto_id = m.producto_id
                  and a.referencia ? 'anula' and a.referencia ->> 'anula' = m.id::text
             ) as anulado
        from estook.movimiento_de_stock m
        left join estook.persona pe on pe.id = m.persona_id
        left join estook.lote l on l.id = m.lote_id
       where m.producto_id = ${entrada.producto_id}
       order by m.id desc
       limit 50
    `;

    // Solo los que siguen ahí: un lote que se gastó o se tiró ya no es de esta
    // cámara, y enseñarlo es lo que hacía que «se quedara siempre» (M7, repaso).
    const lotes = await contexto.sql<
      {
        id: string;
        codigo: string | null;
        caduca_el: string | null;
        recibido_el: string;
        dias: number | null;
        congelado_el: string | null;
        cumple_el: string | null;
        dias_para_cumplir: number | null;
        cantidad: string | null;
      }[]
    >`
      select l.id, l.codigo,
             to_char(l.caduca_el, 'YYYY-MM-DD') as caduca_el,
             to_char(l.recibido_el, 'YYYY-MM-DD') as recibido_el,
             (l.caduca_el - ${hoy}::date)::int as dias,
             to_char(l.congelado_el, 'YYYY-MM-DD') as congelado_el,
             to_char(l.congelado_el + make_interval(months => p.congelado_aguanta_meses::int),
                     'YYYY-MM-DD') as cumple_el,
             ((l.congelado_el + make_interval(months => p.congelado_aguanta_meses::int))::date
               - ${hoy}::date)::int as dias_para_cumplir,
             l.cantidad::text as cantidad
        from estook.lote l
        join estook.producto p on p.id = l.producto_id
       where l.producto_id = ${entrada.producto_id}
         and l.retirado_en is null
       order by l.caduca_el nulls last, l.recibido_el desc
       limit 30
    `;
    const comoApunta = await comoApuntaLosPrecios(contexto, localId);

    const alergenos = await contexto.sql<{ alergenos: string[] }[]>`
      select alergenos from estook.producto where id = ${entrada.producto_id}
    `;

    return {
      producto,
      precios: precios.map((p) => ({
        id: p.id,
        proveedor: p.proveedor,
        proveedorId: p.proveedor_id,
        precioCentimos: Number(p.precio_centimos),
        costeMilesimas: Number(p.coste_milesimas),
        costePorUnidad: comoPrecioPorUnidad(Number(p.coste_milesimas) as never, fila.unidad_de_uso),
        formato: p.formato,
        desde: p.desde,
        hasta: p.hasta,
        vigente: p.hasta === null,
        origen: p.origen,
        quien: p.quien,
      })),
      movimientos: movimientos.map((m) => {
        const linea: MovimientoEnFicha = {
          id: m.id,
          tipo: m.tipo,
          cantidad: Number(m.cantidad),
          cantidadDespues: Number(m.cantidad_despues),
          motivo: m.motivo,
          fechaOperativa: m.fecha_operativa,
          ocurrioEn: m.ocurrido_en,
          quien: m.quien,
          lote: m.lote,
          costeMilesimas: m.coste_milesimas === null ? null : Number(m.coste_milesimas),
          ...loDeAnular(m, hoy),
        };
        // Igual que arriba: el campo se quita, no se vacía.
        return conPrecios ? linea : sinLosCamposDeDinero(linea, ['costeMilesimas']);
      }),
      lotes: lotes.map((l) => ({
        id: l.id,
        codigo: l.codigo,
        caducaEl: l.caduca_el,
        recibidoEl: l.recibido_el,
        diasParaCaducar: l.dias,
        congeladoEl: l.congelado_el,
        cumpleCongeladoEl: l.cumple_el,
        diasParaCumplir: l.dias_para_cumplir,
        cantidad: l.cantidad === null ? null : Number(l.cantidad),
      })),
      alergenos: alergenos[0]?.alergenos ?? [],
      enCuantasFichas: 0,
      puedeVerPrecios: conPrecios,
      preciosConIva: comoApunta.conIva,
      foto,
    };
  },
});

// ── «Hoy» · la pantalla de inicio de la app ──────────────────────────────────

export interface SalidaAlmacenHoy {
  /** Lo que hay que atender, ya ordenado por urgencia. Lo que no cuadra no va aquí: no falta. */
  readonly atencion: readonly ProductoEnLista[];
  /** Los que están en negativo (0199, 27): no están agotados, es que falta algo por apuntar. */
  readonly noCuadran: readonly { readonly id: string; readonly nombre: string }[];
  readonly caducan: readonly {
    /** El lote, para poder quitarlo desde aquí cuando se gasta o se tira. */
    readonly loteId: string;
    readonly productoId: string;
    readonly producto: string;
    readonly lote: string | null;
    readonly caducaEl: string;
    readonly dias: number;
    readonly unidadDeUso: string;
    readonly categoria: string | null;
    readonly miniatura: string | null;
  }[];
  /**
   * Lo congelado que cumple, o está a punto de cumplir, lo que aguanta congelado
   * (repaso del 25-sep, 0049). Lo congelado no sale en `caducan`: no caduca, se
   * queda viejo.
   */
  readonly congelados: readonly {
    readonly loteId: string;
    readonly productoId: string;
    readonly producto: string;
    readonly congeladoEl: string;
    /** El día que cumple lo que aguanta congelado. */
    readonly cumpleEl: string;
    /** Los días que le faltan. Cero o menos: ya lo ha cumplido. */
    readonly dias: number;
    readonly meses: number;
    /** Cuánto hay en ese lote, si se dijo al congelar. */
    readonly cuanto: number | null;
    readonly unidadDeUso: string;
    readonly categoria: string | null;
    readonly miniatura: string | null;
  }[];
  readonly sinPrecio: readonly { readonly id: string; readonly nombre: string }[];
  readonly cuantosProductos: number;
  readonly ejemplos: number;
  /** Cuántos hay en cada zona que esta persona ve (0035). */
  readonly porZona: readonly { readonly zona: string; readonly cuantos: number }[];
  readonly puedeVerPrecios: boolean;
  readonly valorTotalCentimos?: number | null;
}

/** Cuántos días vista se avisa de una caducidad. Una semana: da tiempo a gastarlo. */
const CADUCAN_EN = 7;

export const almacenHoy = consulta<Record<string, never>, SalidaAlmacenHoy>({
  nombre: 'almacen_hoy',
  entrada: z.object({}).strict(),
  exige: 'app.almacen',

  async ejecutar(contexto) {
    const localId = elLocal(contexto);
    const conPrecios = await puedeVerPrecios(contexto, localId);

    // **Los ejemplos no salen aquí, y es la regla que los define**: «no cuenta
    // para nada: ni avisos, ni análisis, ni salud de los datos, ni informes»
    // (Manifiesto 8). Salen en la lista, marcados en gris; en lo que hay que
    // atender, no.
    const { filas, hoy, desde, reloj } = await leerProductos(contexto, localId, {
      texto: '',
      categoriaId: null,
      productoId: null,
      soloConProblema: true,
      soloSinPrecio: false,
      soloDesactivados: false,
      incluirEjemplos: false,
      incluirDesactivados: false,
      limite: TOPE_DE_PRODUCTOS,
      salto: 0,
    });

    const todos = filas.map((fila) => componer(fila, hoy, desde, contexto.ahora, reloj));

    const faltan = todos
      .filter((p) => leFalta(p.estado))
      .sort((a, b) => {
        const porEstado = urgenciaDe(a.estado) - urgenciaDe(b.estado);
        if (porEstado !== 0) return porEstado;
        // Con el mismo estado, primero lo que se agota antes.
        const diasA = a.diasDeCobertura ?? Number.POSITIVE_INFINITY;
        const diasB = b.diasDeCobertura ?? Number.POSITIVE_INFINITY;
        return diasA - diasB;
      })
      .map((p) => (conPrecios ? p : sinPrecios(p)));

    const caducan = await contexto.sql<
      {
        lote_id: string;
        producto_id: string;
        producto: string;
        lote: string | null;
        caduca_el: string;
        dias: number;
        unidad_de_uso: string;
        categoria: string | null;
        miniatura_clave: string | null;
      }[]
    >`
      select l.id as lote_id, l.producto_id, p.nombre as producto, l.codigo as lote,
             c.nombre as categoria, p.miniatura_clave,
             to_char(l.caduca_el, 'YYYY-MM-DD') as caduca_el,
             (l.caduca_el - ${hoy}::date)::int as dias,
             p.unidad_de_uso::text as unidad_de_uso
        from estook.lote l
        join estook.producto p on p.id = l.producto_id
        left join estook.categoria_de_producto c on c.id = p.categoria_id
       where l.local_id = ${localId}
         and not p.es_ejemplo
         and p.activo
         and l.caduca_el is not null
         -- Lo que ya se gastó o se tiró no avisa más (M7, repaso).
         and l.retirado_en is null
         -- Lo congelado no caduca: se queda viejo, y tiene su propia lista
         -- (repaso del 25-sep, 0049).
         and l.congelado_el is null
         -- El ::int no es adorno: sin el, el parametro viaja sin tipo y
         -- Postgres no sabe si sumar a una fecha es sumar dias o sumar un
         -- intervalo. Contesta "operator is not unique: date + unknown" y tumba
         -- la consulta ENTERA, no solo este bloque. La pantalla Hoy de M6
         -- llevaba rota desde que se escribio: un 500 a todo el mundo, siempre.
         and l.caduca_el <= ${hoy}::date + ${CADUCAN_EN}::int
       order by l.caduca_el
       limit 50
    `;

    // Lo congelado, por lo que lleva en el congelador contra lo que aguanta ese
    // producto congelado (0049): desde una semana antes de cumplirlo.
    const congelados = await contexto.sql<
      {
        lote_id: string;
        producto_id: string;
        producto: string;
        congelado_el: string;
        cumple_el: string;
        dias: number;
        meses: number;
        cuanto: string | null;
        unidad_de_uso: string;
        categoria: string | null;
        miniatura_clave: string | null;
      }[]
    >`
      select lote_id, producto_id, producto, categoria, miniatura_clave, congelado_el, to_char(cumple, 'YYYY-MM-DD') as cumple_el,
             (cumple - ${hoy}::date)::int as dias, meses, cuanto, unidad_de_uso
        from (
          select l.id as lote_id, l.producto_id, p.nombre as producto,
                 cp.nombre as categoria, p.miniatura_clave,
                 to_char(l.congelado_el, 'YYYY-MM-DD') as congelado_el,
                 (l.congelado_el + make_interval(months => p.congelado_aguanta_meses::int))::date as cumple,
                 p.congelado_aguanta_meses::int as meses,
                 l.cantidad::text as cuanto,
                 p.unidad_de_uso::text as unidad_de_uso
            from estook.lote l
            join estook.producto p on p.id = l.producto_id
            left join estook.categoria_de_producto cp on cp.id = p.categoria_id
           where l.local_id = ${localId}
             and not p.es_ejemplo
             and p.activo
             and l.congelado_el is not null
             and l.retirado_en is null
        ) c
       where cumple <= ${hoy}::date + ${AVISO_DE_LO_CONGELADO_EN_DIAS}::int
       order by cumple
       limit 50
    `;

    // «Un producto sin precio se usa igual: cuenta cero, sale en amarillo en las
    // fichas que lo llevan y Fogón lo recuerda hasta el primer albarán donde
    // aparezca» (Manifiesto 12). Esto es ese recordatorio, sin gastar un crédito.
    const sinPrecio = conPrecios
      ? await contexto.sql<{ id: string; nombre: string }[]>`
          select p.id, p.nombre
            from estook.producto p
           where p.local_id = ${localId}
             and p.activo
             and not p.es_ejemplo
             and not exists (
               select 1 from estook.precio_de_producto pr
                where pr.producto_id = p.id and pr.hasta is null
             )
           order by p.nombre
           limit 50
        `
      : [];

    const cuentas = await contexto.sql<{ cuantos: number; ejemplos: number }[]>`
      select count(*) filter (where p.activo)::int as cuantos,
             count(*) filter (where p.activo and p.es_ejemplo)::int as ejemplos
        from estook.producto p
       where p.local_id = ${localId}
    `;

    // Y cómo se reparte entre cocina, sala y limpieza, que es lo que enseña el
    // widget de «Tu género»: un número suelto no dice nada, y tres que suman ese
    // número cuentan cómo es este local. De las zonas de cada uno, como la lista.
    const porZona = await contexto.sql<{ zona: string; cuantos: number }[]>`
      select p.zona::text as zona, count(*)::int as cuantos
        from estook.producto p
       where p.local_id = ${localId} and p.activo and not p.es_ejemplo
         and p.zona = any (estook.zonas_que_ve(p.local_id))
       group by p.zona
    `;

    const valor = conPrecios ? await elValorDeLaCamara(contexto, localId) : null;

    // Con su foto, todos de una tanda: el Resumen se reconoce mirando (0199, 27).
    const claveDe = new Map(filas.map((f) => [f.id, f.miniatura_clave] as const));
    const fotos = await firmarLasFotos(contexto, [
      ...faltan.map((p) => claveDe.get(p.id) ?? null),
      ...caducan.map((c) => c.miniatura_clave),
      ...congelados.map((c) => c.miniatura_clave),
    ]);
    const atencion = faltan.map((p) => ({ ...p, miniatura: laFirmada(fotos, claveDe.get(p.id)) }));

    return {
      atencion,
      noCuadran: todos
        .filter((p) => p.estado === 'negativo')
        .map((p) => ({ id: p.id, nombre: p.nombre })),
      caducan: caducan.map((c) => ({
        loteId: c.lote_id,
        productoId: c.producto_id,
        producto: c.producto,
        lote: c.lote,
        caducaEl: c.caduca_el,
        dias: c.dias,
        unidadDeUso: c.unidad_de_uso,
        categoria: c.categoria,
        miniatura: laFirmada(fotos, c.miniatura_clave),
      })),
      congelados: congelados.map((c) => ({
        loteId: c.lote_id,
        productoId: c.producto_id,
        producto: c.producto,
        congeladoEl: c.congelado_el,
        cumpleEl: c.cumple_el,
        dias: c.dias,
        meses: c.meses,
        cuanto: c.cuanto === null ? null : Number(c.cuanto),
        unidadDeUso: c.unidad_de_uso,
        categoria: c.categoria,
        miniatura: laFirmada(fotos, c.miniatura_clave),
      })),
      sinPrecio,
      cuantosProductos: cuentas[0]?.cuantos ?? 0,
      ejemplos: cuentas[0]?.ejemplos ?? 0,
      porZona: porZona.map((z) => ({ zona: z.zona, cuantos: z.cuantos })),
      puedeVerPrecios: conPrecios,
      ...(conPrecios
        ? {
            valorTotalCentimos:
              valor?.[0]?.total === null || valor?.[0] === undefined ? 0 : Number(valor[0].total),
          }
        : {}),
    };
  },
});

// ── Los proveedores ──────────────────────────────────────────────────────────

export interface ProveedorEnLista {
  readonly id: string;
  readonly nombre: string;
  readonly notas: string | null;
  readonly activo: boolean;
  readonly cuantosProductos: number;
  // ── M7 · lo que la lista necesita para decidir a quién llamar hoy ─────────
  readonly contacto: string | null;
  readonly telefono: string | null;
  readonly diasDeReparto: readonly number[];
  /** «Llega el martes», si se le pide ahora. Nulo sin días de reparto. */
  readonly llegaCuando: string | null;
  /** Para llegar a su próximo reparto hay que pedirle hoy. */
  readonly tocaPedirHoy: boolean;
  readonly pedirAntesDe: string | null;
  readonly pedidosAbiertos: number;
}

export const misProveedores = consulta<
  { incluir_desactivados?: boolean | undefined },
  { readonly proveedores: readonly ProveedorEnLista[]; readonly puedeVerPrecios: boolean }
>({
  nombre: 'mis_proveedores',
  entrada: z.object({ incluir_desactivados: z.coerce.boolean().optional() }).strict(),
  exige: 'accion.enviar_pedidos',

  async ejecutar(contexto, entrada) {
    const localId = elLocal(contexto);
    const conPrecios = await puedeVerPrecios(contexto, localId);

    const zonas = await contexto.sql<{ zona_horaria: string }[]>`
      select zona_horaria from estook.local where id = ${localId}
    `;
    const zona = zonas[0]?.zona_horaria ?? 'Europe/Madrid';
    const reloj: RelojDelLocal = {
      hoy: fechaEnElLocal(contexto.ahora, zona),
      hora: horaEnElLocal(contexto.ahora, zona),
    };

    const filas = await contexto.sql<
      {
        id: string;
        nombre: string;
        notas: string | null;
        activo: boolean;
        cuantos: number;
        contacto: string | null;
        telefono: string | null;
        dias: number[];
        plazo: number;
        hora_limite: string | null;
        abiertos: number;
      }[]
    >`
      select pv.id, pv.nombre, pv.notas, pv.activo,
             (select count(*)::int from estook.producto p
               where p.proveedor_id = pv.id and p.activo) as cuantos,
             pv.contacto, pv.telefono, pv.dias_de_reparto::int[] as dias,
             pv.plazo_de_entrega::int as plazo, to_char(pv.hora_limite, 'HH24:MI') as hora_limite,
             (select count(*)::int from estook.pedido_de_compra pd
               where pd.proveedor_id = pv.id and pd.estado in ('borrador', 'enviado')) as abiertos
        from estook.proveedor pv
       where pv.local_id = ${localId}
         and (${entrada.incluir_desactivados === true} or pv.activo)
       order by pv.activo desc, pv.nombre
       limit 200
    `;

    return {
      proveedores: filas.map((f) => {
        const reparto =
          f.activo && f.dias.length > 0
            ? proximoReparto(
                { dias: f.dias, plazo: f.plazo, horaLimite: f.hora_limite },
                reloj.hoy,
                reloj.hora,
              )
            : null;
        return {
          id: f.id,
          nombre: f.nombre,
          notas: f.notas,
          activo: f.activo,
          cuantosProductos: f.cuantos,
          contacto: f.contacto,
          telefono: f.telefono,
          diasDeReparto: f.dias,
          llegaCuando: reparto === null ? null : cuandoCae(reparto.llega, reloj.hoy),
          tocaPedirHoy: reparto !== null && reparto.pedirEl === reloj.hoy,
          pedirAntesDe: reparto?.pedirAntesDe ?? null,
          pedidosAbiertos: f.abiertos,
        };
      }),
      puedeVerPrecios: conPrecios,
    };
  },
});

// ── El libro de movimientos, entero ──────────────────────────────────────────

/**
 * Una linea del libro, como la ve la pantalla de Movimientos.
 *
 * ── Por que esta consulta existe ─────────────────────────────────────────────
 *
 * «El stock es un libro de movimientos, y no hay ninguna tabla con una cantidad
 * editable» (regla 8). Eso es lo que hace que la camara se pueda auditar: el
 * libro solo se anade, no tiene `update` concedido a nadie y un disparador lo
 * rechaza.
 *
 * Y hasta hoy **el libro no se podia leer**. Sus lineas solo salian dentro de la
 * ficha de un producto, de un producto a la vez y las cincuenta ultimas. Un libro
 * que solo se lee por paginas sueltas no sirve para lo que sirve un libro, que es
 * cuadrar: «esta manana faltaban cuatro kilos de pulpo, ¿quien apunto que?» no se
 * puede contestar abriendo fichas de una en una.
 *
 * No lleva ni una cuenta nueva: cada linea guarda **el saldo de despues**, que es
 * «el resultado congelado del unico dueno, como el saldo de una libreta». Aqui
 * solo se lee y se ordena.
 */
export interface MovimientoDelLibro {
  readonly id: string;
  readonly tipo: string;
  readonly producto: string;
  readonly productoId: string;
  readonly unidadDeUso: string;
  readonly cantidad: number;
  readonly cantidadDespues: number;
  readonly motivo: string | null;
  readonly fechaOperativa: string;
  readonly ocurrioEn: string;
  /**
   * Quien lo apunto.
   *
   * «Lo que hace cada uno queda con su nombre» (Manifiesto 8). Es la mitad de la
   * razon de que esta pantalla exista.
   */
  readonly quien: string | null;
  readonly lote: string | null;
  readonly esEjemplo: boolean;
  /** Lo que costo, si quien mira puede ver dinero. Si no, no viaja. */
  readonly costeMilesimas?: number | null;
  /** Lo de anular (3-oct, 0055). */
  readonly anulado: boolean;
  readonly esAnulacion: boolean;
  readonly sePuedeAnular: boolean;
  /** El cobro de Estook TPV que restó (o devolvió) esto (0149): la pantalla los junta por él. */
  readonly cobro?: string;
  /** Lo que valía, en céntimos, al coste medio de ese momento. Solo a quien ve dinero. */
  readonly valorCentimos?: number;
  readonly categoria: string | null;
  readonly miniatura: string | null;
  /** Por qué se tiró, si es una merma. */
  readonly motivoDeMerma?: string;
}

export const entradaMovimientos = z
  .object({
    /**
     * De que tipo. Es la vista de la pantalla: todo, entradas, salidas o ajustes.
     *
     * Se valida contra la lista cerrada y no se cuela en el `where` a pelo: es
     * texto que llega de fuera.
     */
    tipo: z.enum(['entrada', 'salida', 'venta', 'ajuste', 'merma', 'recuento']).optional(),
    /** Sin lo que restan las ventas de Estook TPV, que van en su pestaña (0203). */
    sin_ventas: z.literal('si').optional(),
    producto_id: z.string().uuid().optional(),
    /**
     * Qué se busca: el producto, quién lo apuntó o el motivo.
     *
     * ── Y por qué esto tiene que estar en el servidor ─────────────────────────
     *
     * Porque estaba en la pantalla, filtrando **las cien líneas ya traídas**. Con
     * un libro de cien líneas eso funciona y con uno de diez mil miente: buscar
     * «aceite» contestaba «nada con eso» cuando lo que pasaba es que el aceite
     * estaba en la línea tres mil. Un filtro que solo funciona cuando la lista
     * cabe entera es un filtro que miente, y es la misma lección que ya obligó a
     * subir al servidor las vistas de Productos.
     */
    texto: z.string().trim().max(120).optional(),
    desde: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
    /** Hasta qué jornada, incluida. Con `desde`, es el tramo que se mira. */
    hasta: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
    limite: z.coerce.number().int().min(1).max(200).optional(),
    salto: z.coerce.number().int().min(0).optional(),
  })
  .strict();

export type EntradaMovimientos = z.infer<typeof entradaMovimientos>;

export interface SalidaMovimientos {
  readonly movimientos: readonly MovimientoDelLibro[];
  readonly hayMas: boolean;
  readonly puedeVerPrecios: boolean;
  /**
   * La fecha operativa de hoy **en el local**.
   *
   * Va aqui para que la pantalla pueda escribir «hoy» y «ayer» sin mirar el reloj
   * del navegador, que es lo que prohibe la regla 10 y con razon: la tablet de la
   * cocina puede estar en otra zona horaria, y a las dos de la manana «hoy» no
   * significa lo mismo para el reloj que para la jornada de un bar que cierra a
   * las cinco.
   */
  readonly hoy: string;
  /** Que esta API entiende `sin_ventas`: la web se publica antes, y a la de antes no se le manda. */
  readonly sabeApartarLasVentas: true;
}

export const misMovimientos = consulta<EntradaMovimientos, SalidaMovimientos>({
  nombre: 'mis_movimientos',
  entrada: entradaMovimientos,
  exige: 'app.almacen',

  async ejecutar(contexto, entrada) {
    const localId = elLocal(contexto);
    const conPrecios = await puedeVerPrecios(contexto, localId);

    // **Hoy es la jornada, con la hora de corte**, como la fecha de cada línea (lección 277): con el
    // día del calendario, lo apuntado a la 01:30 —que es de la jornada de hoy— salía en «Ayer».
    const zonas = await contexto.sql<{ zona_horaria: string; hora_de_corte: string }[]>`
      select zona_horaria, to_char(hora_de_corte, 'HH24:MI') as hora_de_corte
        from estook.local where id = ${localId}
    `;
    const hoy = jornadaDe(
      contexto.ahora,
      zonas[0]?.zona_horaria ?? 'Europe/Madrid',
      horaDeCorte(zonas[0]?.hora_de_corte ?? '05:00'),
    );

    // «**Toda lista larga esta acotada**» (Auditoria, parte 8). Cincuenta por
    // defecto, doscientos como mucho, y se dice si hay mas. El libro de un local
    // en marcha crece todos los dias: es justo la lista que no puede nacer sin
    // tope.
    const limite = entrada.limite ?? 50;
    const salto = entrada.salto ?? 0;

    const filas = await contexto.sql<
      {
        id: string;
        tipo: string;
        producto: string;
        producto_id: string;
        unidad_de_uso: string;
        cantidad: string;
        cantidad_despues: string;
        coste_milesimas: string | null;
        motivo: string | null;
        fecha_operativa: string;
        ocurrido_en: string;
        quien: string | null;
        lote: string | null;
        es_ejemplo: boolean;
        origen: string | null;
        lote_id: string | null;
        anula: string | null;
        anulado: boolean;
        cobro: string | null;
        coste_medio: string;
        categoria: string | null;
        miniatura_clave: string | null;
        motivo_de_merma: string | null;
      }[]
    >`
      -- La línea que revaloró la cámara (0076) no es un ajuste de nada: se dice lo que es.
      select m.id::text as id,
             case when m.origen = 'revalorar' then 'revalorado' else m.tipo::text end as tipo,
             p.nombre as producto, p.id::text as producto_id,
             p.unidad_de_uso::text as unidad_de_uso,
             m.cantidad::text as cantidad,
             m.cantidad_despues::text as cantidad_despues,
             m.coste_milesimas::text as coste_milesimas,
             m.motivo,
             to_char(m.fecha_operativa, 'YYYY-MM-DD') as fecha_operativa,
             to_char(m.ocurrido_en, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as ocurrido_en,
             pe.nombre as quien,
             l.codigo as lote,
             p.es_ejemplo as es_ejemplo,
             c.nombre as categoria, p.miniatura_clave,
             m.motivo_de_merma::text as motivo_de_merma,
             m.origen, m.lote_id::text as lote_id,
             m.referencia ->> 'anula' as anula,
             exists (
               select 1 from estook.movimiento_de_stock a
                where a.producto_id = m.producto_id
                  and a.referencia ? 'anula' and a.referencia ->> 'anula' = m.id::text
             ) as anulado,
             -- Lo que restó un cobro de Estook TPV (0149), o un pedido de una plataforma, que no tiene
             -- cobro (0193): se junta por él en la pantalla.
             case when m.tipo = 'consumo' and m.origen = 'venta'
                  then coalesce(m.referencia ->> 'cobro', m.referencia ->> 'reparto') end
               as cobro,
             m.coste_medio_despues::text as coste_medio
        from estook.movimiento_de_stock m
        join estook.producto p on p.id = m.producto_id
        left join estook.categoria_de_producto c on c.id = p.categoria_id
        left join estook.persona pe on pe.id = m.persona_id
        left join estook.lote l on l.id = m.lote_id
       -- Por el local del apunte, que es el del producto (0205): por el del producto, la base leía el
       -- libro de todos los restaurantes. **Solo uno de los dos**: con los dos, mientras no ha contado sus
       -- filas, mira cada apunte contra cada producto y tarda minutos (lección 367).
       where m.local_id = ${localId}
         -- «Ajustes» lleva también lo que corrigió un inventario (9-oct): los dos son
         -- «el libro decía una cosa y había otra». Y «Ventas», lo vendido en Estook TPV (0149).
         and (${entrada.tipo ?? null}::text is null or m.tipo::text = ${entrada.tipo ?? null}
              or (${entrada.tipo ?? null}::text = 'ajuste' and m.tipo = 'recuento')
              or (${entrada.tipo ?? null}::text = 'venta' and m.tipo = 'consumo'))
         and (${entrada.sin_ventas !== 'si'} or not (m.tipo = 'consumo' and m.origen = 'venta'))
         and (${entrada.producto_id ?? null}::uuid is null
              or m.producto_id = ${entrada.producto_id ?? null}::uuid)
         and (${entrada.desde ?? null}::date is null
              or m.fecha_operativa >= ${entrada.desde ?? null}::date)
         and (${entrada.hasta ?? null}::date is null
              or m.fecha_operativa <= ${entrada.hasta ?? null}::date)
         and (
           ${entrada.texto ?? ''} = ''
           -- Lo que se busca se prepara una vez, y los productos y las personas también (0205): el libro de un año
           -- son cientos de miles de apuntes.
           or p.id = any (array(
                select b.id from estook.producto b
                 where b.local_id = ${localId} and estook.sin_acentos(b.nombre) like (select '%' || estook.sin_acentos(${entrada.texto ?? ''}) || '%')))
           or m.persona_id = any (array(
                select q.id from estook.personas_visibles() v
                  join estook.persona q on q.id = v.persona_id
                 where estook.sin_acentos(q.nombre) like (select '%' || estook.sin_acentos(${entrada.texto ?? ''}) || '%')))
           or (m.motivo is not null and estook.sin_acentos(m.motivo) like (select '%' || estook.sin_acentos(${entrada.texto ?? ''}) || '%'))
           or (l.codigo is not null and estook.sin_acentos(l.codigo) like (select '%' || estook.sin_acentos(${entrada.texto ?? ''}) || '%'))
         )
       order by m.ocurrido_en desc, m.id desc
       limit ${limite + 1} offset ${salto}
    `;

    const hayMas = filas.length > limite;
    const fotos = await firmarLasFotos(
      contexto,
      filas.slice(0, limite).map((f) => f.miniatura_clave),
    );

    return {
      movimientos: filas.slice(0, limite).map((f) => {
        const linea: MovimientoDelLibro = {
          id: f.id,
          tipo: f.tipo,
          producto: f.producto,
          productoId: f.producto_id,
          unidadDeUso: f.unidad_de_uso,
          cantidad: Number(f.cantidad),
          cantidadDespues: Number(f.cantidad_despues),
          motivo: f.motivo,
          fechaOperativa: f.fecha_operativa,
          ocurrioEn: f.ocurrido_en,
          quien: f.quien,
          lote: f.lote,
          esEjemplo: f.es_ejemplo,
          categoria: f.categoria,
          miniatura: laFirmada(fotos, f.miniatura_clave),
          ...(f.motivo_de_merma === null ? {} : { motivoDeMerma: f.motivo_de_merma }),
          ...loDeAnular(f, hoy),
          ...(f.cobro === null ? {} : { cobro: f.cobro }),
        };
        // El coste **no se esconde: no se manda**. Es la regla que ordena este
        // fichero entero, y un cocinero tiene esta pantalla igual que las demas.
        return conPrecios
          ? {
              ...linea,
              costeMilesimas: f.coste_milesimas === null ? null : Number(f.coste_milesimas),
              // Lo que valía lo que salió o volvió de una venta, al coste medio de ese momento
              // (una salida no lo mueve: el de después es el de antes). En céntimos.
              ...(f.cobro === null
                ? {}
                : {
                    valorCentimos: Number(
                      aCentimos(Math.abs(Number(f.cantidad)) * Number(f.coste_medio)),
                    ),
                  }),
            }
          : linea;
      }),
      hayMas,
      puedeVerPrecios: conPrecios,
      hoy,
      sabeApartarLasVentas: true,
    };
  },
});
