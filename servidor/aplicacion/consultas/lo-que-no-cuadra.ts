import { z } from 'zod';
import {
  SIN_CONTAR_PARA_JUNTARLOS,
  fechaOperativa,
  type FechaOperativa,
  type PorQueNoCuadra,
} from '@estook/dominio';
import { elRelojDelLocal } from '../compras.ts';
import { consulta, type Contexto } from '../contrato.ts';
import { firmarLasFotos, laFirmada } from '../fotos-firmadas.ts';
import { loQuePuede } from '../lo-que-puede.ts';
import { losQueNoCuadran, type LineaDeLaCuenta } from '../lo-que-no-cuadra.ts';
import { comoLista } from '../listas.ts';
import { elDiaQueLlego, loYaContado } from '../ya-contado.ts';
import { elLocal } from './pedidos.ts';

/**
 * «No cuadran» (0199, 27): los productos en negativo, cada uno con **una causa y si quien mira la
 * puede arreglar**. A un cocinero le llega cuánto falta y, si toca contar, el botón: lo de pedidos,
 * compras y salidas se le dice que lo arregla quien lleva el almacén, sin contárselo.
 */
export interface ProductoQueNoCuadra {
  readonly id: string;
  readonly nombre: string;
  readonly categoria: string | null;
  readonly miniatura: string | null;
  /** La grande, para su ventana. */
  readonly foto: string | null;
  readonly formato: string | null;
  readonly factor: number;
  readonly unidadDeUso: string;
  readonly hay: number;
  readonly contadoEl: string | null;
  readonly cuenta: readonly LineaDeLaCuenta[];
  /** Nulo: quien mira no lo puede arreglar. */
  readonly porQue: PorQueNoCuadra | null;
}

export interface SalidaLoQueNoCuadra {
  readonly hoy: string;
  readonly productos: readonly ProductoQueNoCuadra[];
  /** Los que nunca se han contado, juntos: un local que empieza. Cero: van en la lista. */
  readonly sinContar: number;
  /** Registrar una compra, revisar un escandallo: lo que sale en «Es otra cosa». */
  readonly puedeRegistrarCompras: boolean;
  readonly puedeTocarEscandallos: boolean;
  readonly puedeContar: boolean;
}

/** Quién arregla cada causa. */
async function loQueArregla(contexto: Contexto, localId: string) {
  const puede = await loQuePuede(contexto, localId, [
    'app.almacen',
    'app.escandallos',
    'accion.cerrar_recuento',
    'accion.enviar_pedidos',
    'dato.precio_de_compra',
  ]);
  const contar = puede.editar('app.almacen');
  const compras = puede.ver('accion.enviar_pedidos') && puede.editar('dato.precio_de_compra');
  const llevaElAlmacen = puede.editar('accion.cerrar_recuento') || compras;
  const escandallos = puede.editar('app.escandallos');
  const cada: Readonly<Record<PorQueNoCuadra['que'], boolean>> = {
    pedido: compras,
    compra: compras,
    salida: contar && llevaElAlmacen,
    escandallo: escandallos,
    nunca: contar,
    contado: contar,
  };
  return { contar, compras, escandallos, cada };
}

export const loQueNoCuadraConsulta = consulta<Record<string, never>, SalidaLoQueNoCuadra>({
  nombre: 'lo_que_no_cuadra',
  entrada: z.object({}).strict(),
  exige: 'app.almacen',

  async ejecutar(contexto) {
    const localId = elLocal(contexto);
    const reloj = await elRelojDelLocal(contexto, localId);
    const arregla = await loQueArregla(contexto, localId);
    const todos = await losQueNoCuadran(contexto, localId);

    const nunca = todos.filter((p) => p.porQue.que === 'nunca').length;
    const juntos = nunca >= SIN_CONTAR_PARA_JUNTARLOS;
    const deEnOrden = [...todos]
      .filter((p) => !juntos || p.porQue.que !== 'nunca')
      .sort((a, b) => EN_ESTE_ORDEN[a.porQue.que] - EN_ESTE_ORDEN[b.porQue.que]);

    const fotos = await firmarLasFotos(
      contexto,
      deEnOrden.flatMap((p) => [p.miniaturaClave, p.fotoClave]),
    );
    return {
      hoy: reloj.jornada,
      productos: deEnOrden.map(({ miniaturaClave, fotoClave, porQue, ...p }) => ({
        ...p,
        miniatura: laFirmada(fotos, miniaturaClave),
        foto: laFirmada(fotos, fotoClave),
        porQue: arregla.cada[porQue.que] ? porQue : null,
      })),
      sinContar: juntos ? nunca : 0,
      puedeRegistrarCompras: arregla.compras,
      puedeTocarEscandallos: arregla.escandallos,
      puedeContar: arregla.contar,
    };
  },
});

/** Primero lo que se puede comprobar; contar, lo último. */
const EN_ESTE_ORDEN: Readonly<Record<PorQueNoCuadra['que'], number>> = {
  pedido: 0,
  salida: 1,
  escandallo: 2,
  compra: 3,
  nunca: 4,
  contado: 5,
};

// ── Lo que ya se contó, antes de registrar una compra ───────────────────────

const entradaLoYaContado = z
  .object({
    /** De un pedido: lo suyo, y el día en que tenía que llegar. */
    pedido_id: z.string().uuid().optional(),
    /** O los productos de una compra suelta, con la fecha de su papel. Separados por comas. */
    productos: z
      .string()
      .regex(/^[0-9a-f-]{36}(,[0-9a-f-]{36}){0,299}$/i)
      .optional(),
    fecha: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
  })
  .strict();

export interface SalidaLoYaContado {
  readonly llego: string;
  readonly hoy: string;
  readonly productos: readonly {
    readonly productoId: string;
    readonly nombre: string;
    readonly categoria: string | null;
    readonly miniatura: string | null;
    readonly unidadDeUso: string;
    /** Lo que consta ahora. */
    readonly hay: number;
    readonly contadoEl: string;
    /** Lo que se propone. */
    readonly ya: boolean;
  }[];
}

/**
 * «¿Ya estaba cuando contaste?» (0199, 27, la C): qué productos de esta compra se contaron el día en
 * que llegó o después. **Se pregunta antes de registrar**, y no al registrar: una app que no se ha
 * actualizado registra como siempre, y la nueva sin esta consulta en la API, también.
 */
export const loYaContadoConsulta = consulta<z.infer<typeof entradaLoYaContado>, SalidaLoYaContado>({
  nombre: 'lo_ya_contado',
  entrada: entradaLoYaContado,
  exige: 'app.almacen',

  async ejecutar(contexto, entrada) {
    const localId = elLocal(contexto);
    const reloj = await elRelojDelLocal(contexto, localId);
    const jornada = fechaOperativa(reloj.jornada);
    let ids: string[] = [];
    let llego: FechaOperativa = jornada;
    if (entrada.pedido_id !== undefined) {
      const lineas = await contexto.sql<{ producto_id: string; llega_el: string | null }[]>`
        select distinct l.producto_id::text as producto_id,
               to_char(pe.llega_el, 'YYYY-MM-DD') as llega_el
          from estook.pedido_de_compra pe
          join estook.linea_de_pedido l on l.pedido_id = pe.id
         where pe.id = ${entrada.pedido_id}::uuid and pe.local_id = ${localId}::uuid
      `;
      ids = lineas.map((l) => l.producto_id);
      llego = elDiaQueLlego(lineas[0]?.llega_el ?? null, jornada);
    } else if (entrada.productos !== undefined) {
      ids = [...new Set(entrada.productos.split(','))];
      llego = elDiaQueLlego(entrada.fecha ?? null, jornada);
    }
    const contados = await loYaContado(contexto, localId, ids, llego);
    if (contados.size === 0) return { llego, hoy: jornada, productos: [] };

    const filas = await contexto.sql<
      {
        id: string;
        nombre: string;
        categoria: string | null;
        miniatura_clave: string | null;
        unidad: string;
        hay: string;
      }[]
    >`
      select p.id::text as id, p.nombre, c.nombre as categoria, p.miniatura_clave,
             p.unidad_de_uso::text as unidad, coalesce(e.cantidad_despues, 0)::text as hay
        from estook.producto p
        left join estook.categoria_de_producto c on c.id = p.categoria_id
        left join lateral (
          select m.cantidad_despues from estook.movimiento_de_stock m
           where m.producto_id = p.id order by m.id desc limit 1
        ) e on true
       where p.local_id = ${localId}::uuid
         and p.id = any (${comoLista([...contados.keys()])}::text::uuid[])
       order by p.nombre
    `;
    const fotos = await firmarLasFotos(
      contexto,
      filas.map((f) => f.miniatura_clave),
    );
    return {
      llego,
      hoy: jornada,
      productos: filas.flatMap((f) => {
        const contado = contados.get(f.id);
        if (contado === undefined) return [];
        return [
          {
            productoId: f.id,
            nombre: f.nombre,
            categoria: f.categoria,
            miniatura: laFirmada(fotos, f.miniatura_clave),
            unidadDeUso: f.unidad,
            hay: Number(f.hay),
            contadoEl: contado.contadoEl,
            ya: contado.ya,
          },
        ];
      }),
    };
  },
});
