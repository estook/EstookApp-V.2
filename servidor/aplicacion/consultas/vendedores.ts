import { z } from 'zod';
import {
  elEnlaceALaWeb,
  elEnlaceDelCodigo,
  lasCifrasDelVendedor,
  type CifrasDeUnVendedor,
  type Oferta,
} from '@estook/dominio';
import { consulta, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import { laOfertaDeLaFila } from '../la-oferta.ts';
import { hoyEnMadrid } from '../pago.ts';
import { losClientes, sinLoBuscable, type ClienteEnLista } from './clientes.ts';

/**
 * Los vendedores, en el admin (A3 · decisión 0076).
 *
 * «Vemos con qué vendedor ha venido» (Richi): de cada uno, sus códigos y **sus
 * cifras**, que salen de la misma lista de clientes que la pestaña Clientes, así que
 * no pueden decir otra cosa. Los de ejemplo no cuentan nunca.
 */

export interface CodigoDeUnVendedor {
  readonly id: string;
  readonly codigo: string;
  readonly campana: string | null;
  /** Lo que da: sin descuento, uno fijo, uno escalonado o días gratis (0247). */
  readonly oferta: Oferta;
  /** Vale una sola vez, y el último día que se puede usar. */
  readonly unaVez: boolean;
  readonly valeHasta: string | null;
  readonly caducado: boolean;
  readonly creadoEn: string;
  readonly cerradoEn: string | null;
  /** El de su QR, que abre «Crea tu cuenta» con el código puesto. Siempre el de producción. */
  readonly enlace: string;
  /** El que abre la web, con el código viajando en él: el de los folletos de antes. */
  readonly enlaceALaWeb: string;
  /** Cuántos clientes de verdad han llegado con él. */
  readonly traidos: number;
  /** Cuántas veces se ha abierto su enlace (A4 · 0077, 3B), desde siempre. */
  readonly visitas: number;
}

export interface VendedorEnLista {
  readonly id: string;
  readonly nombre: string;
  readonly telefono: string | null;
  readonly correo: string | null;
  readonly notas: string | null;
  readonly altaEn: string;
  readonly bajaEn: string | null;
  readonly codigos: readonly CodigoDeUnVendedor[];
  readonly cifras: CifrasDeUnVendedor;
}

interface FilaDeVendedor {
  id: string;
  nombre: string;
  telefono: string | null;
  correo: string | null;
  notas: string | null;
  alta_en: string;
  baja_en: string | null;
}

interface FilaDeCodigo {
  id: string;
  vendedor_id: string;
  codigo: string;
  campana: string | null;
  creado_en: string;
  cerrado_en: string | null;
  entero: Record<string, unknown>;
}

/** Los clientes de verdad de cada vendedor, de la lista de Clientes. */
function susClientes<T extends ClienteEnLista>(
  clientes: readonly T[],
  vendedorId: string,
): readonly T[] {
  return clientes.filter((c) => c.vendedor?.id === vendedorId && !c.esEjemplo);
}

function lasCifras(clientes: readonly ClienteEnLista[], hoy: string): CifrasDeUnVendedor {
  return lasCifrasDelVendedor(
    clientes.map((c) => ({
      como: c.como,
      actividad: c.actividad,
      cancelaAlAcabar: c.cancelaAlAcabar,
      enPausa: c.enPausa,
      deLaCasa: c.deLaCasa,
      esEjemplo: c.esEjemplo,
      cuotaAlMes: c.cuotaAlMes,
      diasDeCliente: c.diasDeCliente,
      llegoEl: c.alta,
    })),
    hoy,
  );
}

async function losVendedores(contexto: Contexto): Promise<{
  readonly vendedores: readonly VendedorEnLista[];
  readonly clientes: readonly (ClienteEnLista & { buscable: string })[];
}> {
  const filas = await contexto.sql<FilaDeVendedor[]>`
    select id, nombre, telefono, correo, notas, alta_en::text as alta_en, baja_en::text as baja_en
      from plataforma.vendedor
     order by baja_en is not null, nombre
  `;
  const codigos = await contexto.sql<FilaDeCodigo[]>`
    select c.id, c.vendedor_id, c.codigo, c.campana, c.creado_en::text as creado_en,
           c.cerrado_en::text as cerrado_en, to_jsonb(c) as entero
      from plataforma.codigo_de_vendedor c
     order by cerrado_en is not null, creado_en desc
  `;
  const { clientes } = await losClientes(contexto);
  const hoy = hoyEnMadrid(contexto.ahora);
  // Las veces que se ha abierto cada enlace (A4 · 0077, 3B).
  const visitas = await contexto.sql<{ codigo_id: string; visitas: number }[]>`
    select codigo_id, sum(visitas)::integer as visitas from plataforma.visita_del_codigo group by codigo_id
  `;
  const visitasDe = new Map(visitas.map((v) => [v.codigo_id, v.visitas]));

  const vendedores = filas.map((v) => {
    const suyos = susClientes(clientes, v.id);
    return {
      id: v.id,
      nombre: v.nombre,
      telefono: v.telefono,
      correo: v.correo,
      notas: v.notas,
      altaEn: v.alta_en,
      bajaEn: v.baja_en,
      codigos: codigos
        .filter((c) => c.vendedor_id === v.id)
        .map((c) => {
          const valeHasta =
            typeof c.entero['vale_hasta'] === 'string' ? c.entero['vale_hasta'] : null;
          return {
            id: c.id,
            codigo: c.codigo,
            campana: c.campana,
            oferta: laOfertaDeLaFila(c.entero),
            unaVez: c.entero['una_vez'] === true,
            valeHasta,
            caducado: valeHasta !== null && valeHasta < hoy,
            creadoEn: c.creado_en,
            cerradoEn: c.cerrado_en,
            enlace: elEnlaceDelCodigo(c.codigo),
            enlaceALaWeb: elEnlaceALaWeb(c.codigo),
            traidos: suyos.filter((x) => x.vendedor?.codigo === c.codigo).length,
            visitas: visitasDe.get(c.id) ?? 0,
          };
        }),
      cifras: lasCifras(suyos, hoy),
    };
  });
  return { vendedores, clientes };
}

// ── La lista ─────────────────────────────────────────────────────────────────

export interface SalidaLosVendedores {
  readonly vendedores: readonly VendedorEnLista[];
  /** Los clientes de verdad que llegaron sin vendedor, para comparar. */
  readonly sinVendedor: number;
  /** Las cifras de los que llegaron solos, para ponerlos al lado de los de cada vendedor (0247). */
  readonly deLaWeb: CifrasDeUnVendedor;
}

export const adminLosVendedores = consulta<Record<string, never>, SalidaLosVendedores>({
  nombre: 'admin_los_vendedores',
  entrada: z.object({}).strict(),
  soloAdmin: true,

  async ejecutar(contexto) {
    const { vendedores, clientes } = await losVendedores(contexto);
    const deLaWeb = clientes.filter((c) => c.vendedor === null && !c.esEjemplo);
    return {
      vendedores,
      sinVendedor: deLaWeb.length,
      deLaWeb: lasCifras(deLaWeb, hoyEnMadrid(contexto.ahora)),
    };
  },
});

// ── La ficha de un vendedor ─────────────────────────────────────────────────

export interface FichaDeVendedor {
  readonly vendedor: VendedorEnLista;
  /** Sus clientes de verdad, de los más nuevos a los más antiguos. */
  readonly clientes: readonly ClienteEnLista[];
}

export const adminUnVendedor = consulta<{ vendedor_id: string }, FichaDeVendedor>({
  nombre: 'admin_un_vendedor',
  entrada: z.object({ vendedor_id: z.string().uuid() }).strict(),
  soloAdmin: true,

  async ejecutar(contexto, entrada) {
    const { vendedores, clientes } = await losVendedores(contexto);
    const vendedor = vendedores.find((v) => v.id === entrada.vendedor_id);
    if (vendedor === undefined) {
      throw new FalloDeAplicacion('no_existe', { porque: 'Ese vendedor no está.' });
    }
    const suyos = [...susClientes(clientes, vendedor.id)].sort((a, b) =>
      b.alta.localeCompare(a.alta),
    );
    return { vendedor, clientes: suyos.map(sinLoBuscable) };
  },
});
