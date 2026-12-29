import { z } from 'zod';
import {
  elEnlaceALaWeb,
  elEnlaceDelCodigo,
  elMesEnLetra,
  elPorcentajeEnLetra,
  lasCifrasDelVendedor,
  type CifrasDeUnVendedor,
  type Oferta,
} from '@estook/dominio';
import { documentoDeLaComision } from '@estook/documentos';
import { SEGUNDOS_DEL_ENLACE_DEL_CONTRATO } from '../../infraestructura/almacen.ts';
import { anotarEnElAdmin } from '../admin.ts';
import { consulta, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import {
  lasQueHaTenido,
  sabeDeContratos,
  type ComisionConSusContratos,
} from '../contratos-de-vendedores.ts';
import {
  elPorque,
  lasComisiones,
  laSuma,
  loDeCadaCliente,
  susMeses,
  type ComisionDelVendedor,
  type LasComisiones,
  type LoQueGanaConUnCliente,
  type MesDeUnVendedor,
  type PagoApuntado,
  type PorQueNoCuenta,
} from '../comisiones.ts';
import { hacerElPdf, hechoEl, type UnPdf } from '../documentos.ts';
import { laOfertaDeLaFila } from '../la-oferta.ts';
import { hoyEnMadrid } from '../pago.ts';
import {
  loQueQuedaEsteMes,
  porCadaCliente,
  porCadaVendedor,
  suMesAMes,
  type LoQueNosDeja,
} from '../rentabilidad.ts';
import { losClientes, sinLoBuscable, soloDe, type ClienteEnLista } from './clientes.ts';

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
  /** Lo que se paga a cada uno (0248). Nulo: la base todavía no conoce las comisiones. */
  readonly comisiones: LasComisionesEnLista | null;
  /**
   * Lo que nos deja cada uno este mes, antes de los gastos fijos (0251), y con «web», los que llegaron solos.
   * Quien no está, nada. Nulo: la base todavía no conoce la rentabilidad.
   */
  readonly dejan: Readonly<Record<string, LoQueNosDeja>> | null;
}

/** Lo de un vendedor en el mes en curso, sin IVA. */
export interface EsteMesDeUnVendedor {
  readonly comision: ComisionDelVendedor | null;
  /** Lo que han pagado sus clientes, menos lo devuelto. */
  readonly pagado: number;
  readonly gana: number;
}

export interface UnPagoDelMes {
  readonly mes: string;
  readonly vendedorId: string;
  readonly nombre: string;
  readonly clientes: number;
  readonly importe: number;
  readonly pagado: boolean;
}

export interface LasComisionesEnLista {
  readonly mes: string;
  readonly ultimoCerrado: string | null;
  readonly de: Readonly<Record<string, EsteMesDeUnVendedor>>;
  /** Lo que han pagado este mes los que llegaron solos. */
  readonly deLaWeb: number;
  /** Los del último mes cerrado, pagados o no, y los de antes que falten. */
  readonly pagos: readonly UnPagoDelMes[];
  /** Si ya se pueden guardar los contratos (0249): sin su migración, no se piden. */
  readonly conContratos: boolean;
}

function lasDeLaLista(
  c: LasComisiones,
  vendedores: readonly VendedorEnLista[],
  conContratos: boolean,
): LasComisionesEnLista {
  const este = c.lineas.filter((l) => l.mes === c.mes);
  return {
    mes: c.mes,
    ultimoCerrado: c.ultimoCerrado,
    conContratos,
    de: Object.fromEntries(
      vendedores.map((v) => {
        const suyas = este.filter((l) => l.vendedorId === v.id);
        return [
          v.id,
          {
            comision: c.pactada.get(v.id) ?? null,
            pagado: laSuma(suyas, 'pagado'),
            gana: laSuma(suyas),
          },
        ];
      }),
    ),
    deLaWeb: laSuma(
      este.filter((l) => l.vendedorId === null),
      'pagado',
    ),
    pagos: vendedores
      .flatMap((v) =>
        susMeses(c, v.id)
          .filter((m) => m.importe > 0 && (m.pago === null || m.mes === c.ultimoCerrado))
          .map((m) => ({
            mes: m.mes,
            vendedorId: v.id,
            nombre: v.nombre,
            clientes: m.clientes,
            importe: m.importe,
            pagado: m.pago !== null,
          })),
      )
      .sort((a, b) => b.mes.localeCompare(a.mes) || a.nombre.localeCompare(b.nombre, 'es')),
  };
}

export const adminLosVendedores = consulta<Record<string, never>, SalidaLosVendedores>({
  nombre: 'admin_los_vendedores',
  entrada: z.object({}).strict(),
  soloAdmin: true,

  async ejecutar(contexto) {
    const { vendedores, clientes } = await losVendedores(contexto);
    const deLaWeb = clientes.filter((c) => c.vendedor === null && !c.esEjemplo);
    const comisiones = await lasComisiones(contexto, clientes);
    const este = await loQueQuedaEsteMes(contexto, comisiones, clientes);
    return {
      vendedores,
      sinVendedor: deLaWeb.length,
      deLaWeb: lasCifras(deLaWeb, hoyEnMadrid(contexto.ahora)),
      comisiones:
        comisiones === null
          ? null
          : lasDeLaLista(comisiones, vendedores, await sabeDeContratos(contexto)),
      dejan: este === null ? null : porCadaVendedor(este),
    };
  },
});

// ── La ficha de un vendedor ─────────────────────────────────────────────────

export interface FichaDeVendedor {
  readonly vendedor: VendedorEnLista;
  /** Sus clientes de verdad, de los más nuevos a los más antiguos. */
  readonly clientes: readonly ClienteEnLista[];
  /** Lo que gana y lo que se le ha pagado (0248). Nulo: la base todavía no conoce las comisiones. */
  readonly comisiones: LasDeUnVendedor | null;
  /** Lo que nos deja (0251). Nulo: la base todavía no conoce la rentabilidad. */
  readonly deja: LoQueDejaUnVendedor | null;
}

export interface LoQueDejaUnVendedor {
  /** Hasta doce meses, del más antiguo al que está en curso. */
  readonly meses: readonly (LoQueNosDeja & { readonly mes: string })[];
  /** Cada cliente suyo, este mes. */
  readonly clientes: Readonly<Record<string, LoQueNosDeja>>;
}

export interface LasDeUnVendedor extends EsteMesDeUnVendedor {
  readonly mes: string;
  readonly ultimoCerrado: string | null;
  /** Si está de baja: por qué, y hasta qué día sigue ganando. */
  readonly baja: {
    readonly porque: 'fallo' | 'se_va' | null;
    readonly ganaHasta: string;
    readonly aunGana: boolean;
  } | null;
  readonly meses: readonly MesDeUnVendedor[];
  readonly clientes: Readonly<Record<string, LoQueGanaConUnCliente>>;
  /** Las que ha tenido, la de ahora la primera, con sus contratos (0249). Nulo sin su migración. */
  readonly lasQueHaTenido: readonly ComisionConSusContratos[] | null;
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
    const c = await lasComisiones(contexto, clientes);
    const este = await loQueQuedaEsteMes(contexto, c, clientes);
    return {
      vendedor,
      clientes: suyos.map(sinLoBuscable),
      comisiones: c === null ? null : await lasSuyas(contexto, c, vendedor, suyos),
      deja:
        c === null || este === null
          ? null
          : {
              meses: await suMesAMes(contexto, c.modo, este, vendedor.id),
              clientes: soloDe(porCadaCliente(este), suyos),
            },
    };
  },
});

async function lasSuyas(
  contexto: Contexto,
  c: LasComisiones,
  vendedor: VendedorEnLista,
  suyos: readonly ClienteEnLista[],
): Promise<LasDeUnVendedor> {
  const suyas = c.lineas.filter((l) => l.mes === c.mes && l.vendedorId === vendedor.id);
  const ganaHasta = c.gananHasta.get(vendedor.id);
  const [baja] = await contexto.sql<{ porque: 'fallo' | 'se_va' | null }[]>`
    select baja_porque as porque from plataforma.vendedor where id = ${vendedor.id}
  `;
  return {
    mes: c.mes,
    ultimoCerrado: c.ultimoCerrado,
    comision: c.pactada.get(vendedor.id) ?? null,
    pagado: laSuma(suyas, 'pagado'),
    gana: laSuma(suyas),
    baja:
      ganaHasta === undefined
        ? null
        : {
            porque: baja?.porque ?? null,
            ganaHasta: hoyEnMadrid(ganaHasta),
            aunGana: ganaHasta > contexto.ahora,
          },
    meses: susMeses(c, vendedor.id),
    clientes: loDeCadaCliente(c, suyos),
    lasQueHaTenido: await lasQueHaTenido(contexto, vendedor.id),
  };
}

/** Abrir un contrato: un enlace que caduca a los cinco minutos, y queda apuntado quién lo miró (0249). */
export const adminAbrirElContrato = consulta<{ contrato_id: string }, { enlace: string }>({
  nombre: 'admin_abrir_el_contrato',
  entrada: z.object({ contrato_id: z.string().uuid() }).strict(),
  soloAdmin: true,

  async ejecutar(contexto, e) {
    const [contrato] = (await sabeDeContratos(contexto))
      ? await contexto.sql<{ clave: string; vendedor_id: string }[]>`
          select k.clave, c.vendedor_id
            from plataforma.contrato_de_comision k
            join plataforma.comision_de_vendedor c on c.id = k.comision_id
           where k.id = ${e.contrato_id}
        `
      : [];
    if (contrato === undefined) {
      throw new FalloDeAplicacion('no_existe', { porque: 'Ese contrato no está.' });
    }
    const enlace =
      contexto.almacen === null
        ? null
        : await contexto.almacen.enlace(contrato.clave, SEGUNDOS_DEL_ENLACE_DEL_CONTRATO);
    if (enlace === null) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'Ahora mismo no se puede abrir. Prueba otra vez en un rato.',
      });
    }
    await anotarEnElAdmin(contexto, {
      accion: 'ver_el_contrato',
      entidad: 'vendedor',
      entidadId: contrato.vendedor_id,
      despues: { contrato: e.contrato_id },
    });
    return { enlace };
  },
});

// ── Un mes de un vendedor: lo que se comprueba antes de pagar, y su resumen ──

const entradaDeUnMes = z
  .object({
    vendedor_id: z.string().uuid(),
    mes: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
  })
  .strict();

export interface LineaDelPago {
  readonly cliente: string;
  readonly plan: string | null;
  readonly mesDelCliente: number | null;
  readonly pagado: number;
  readonly importe: number;
  /** «20 %», «pago inicial»… */
  readonly porque: string;
}

export interface ElPagoDeUnMes {
  readonly nombre: string;
  readonly mes: string;
  /** Los que pagaron ese mes. */
  readonly pagaron: readonly LineaDelPago[];
  /** Los que no cuentan, con su porqué: salen arriba. */
  readonly noCuentan: readonly { readonly cliente: string; readonly motivo: PorQueNoCuenta }[];
  /** Cobros devueltos en ese mes: ya van restados. */
  readonly devueltos: readonly LineaDelPago[];
  /** Lo que quedó sin restar del mes anterior. Cero o negativo. */
  readonly arrastre: number;
  /** Devuelto después de cerrarse: se resta en el mes que sigue abierto. */
  readonly despues: readonly { readonly cliente: string; readonly importe: number }[];
  readonly comision: number;
  readonly pago: PagoApuntado | null;
  /** La retención del último pago que se le apuntó, para no elegirla cada mes. */
  readonly retencionDeAntes: number | null;
  /** Hoy, en Madrid: el día que viene puesto en «Pagado el». */
  readonly hoy: string;
}

async function elPagoDeUnMes(
  contexto: Contexto,
  e: { vendedor_id: string; mes: string },
): Promise<ElPagoDeUnMes> {
  const [vendedor] = await contexto.sql<{ nombre: string }[]>`
    select nombre from plataforma.vendedor where id = ${e.vendedor_id}
  `;
  if (vendedor === undefined) {
    throw new FalloDeAplicacion('no_existe', { porque: 'Ese vendedor no está.' });
  }
  const { clientes } = await losClientes(contexto);
  const c = await lasComisiones(contexto, clientes);
  if (c?.ultimoCerrado == null || e.mes > c.ultimoCerrado) {
    throw new FalloDeAplicacion('no_existe', {
      porque: 'Ese mes todavía no está cerrado: se cierra el día 1.',
    });
  }
  const suyas = c.lineas.filter((l) => l.vendedorId === e.vendedor_id);
  const delMes = suyas.filter((l) => l.mes === e.mes);
  const deCadaUno = new Map<string, typeof delMes>();
  for (const l of delMes) {
    if ((l.tipo === 'cuota' || l.tipo === 'inicial') && l.organizacionId !== null) {
      deCadaUno.set(l.organizacionId, [...(deCadaUno.get(l.organizacionId) ?? []), l]);
    }
  }
  const pagos = c.pagos
    .filter((p) => p.vendedorId === e.vendedor_id)
    .sort((a, b) => b.mes.localeCompare(a.mes));
  return {
    nombre: vendedor.nombre,
    mes: e.mes,
    pagaron: [...deCadaUno].map(([organizacionId, lineas]) => {
      const cuota = lineas.findLast((l) => l.tipo === 'cuota') ?? lineas[0];
      return {
        cliente: cuota?.cliente ?? '',
        plan: cuota?.plan ?? null,
        mesDelCliente: cuota?.mesDelCliente ?? null,
        pagado: laSuma(lineas, 'pagado'),
        importe: laSuma(lineas),
        porque: elPorque(lineas, c.laDeCadaCliente.get(organizacionId) ?? null),
      };
    }),
    noCuentan: delMes.flatMap((l) =>
      l.motivo === null ? [] : [{ cliente: l.cliente, motivo: l.motivo }],
    ),
    devueltos: delMes
      .filter((l) => l.tipo === 'devolucion')
      .map((l) => ({
        cliente: l.cliente,
        plan: l.plan,
        mesDelCliente: l.mesDelCliente,
        pagado: l.pagado,
        importe: l.importe,
        porque: l.parte > 0 ? elPorcentajeEnLetra(l.parte) : '',
      })),
    arrastre: laSuma(delMes.filter((l) => l.tipo === 'arrastre')),
    despues:
      e.mes === c.ultimoCerrado
        ? suyas
            .filter((l) => l.mes > e.mes && l.tipo === 'devolucion')
            .map((l) => ({ cliente: l.cliente, importe: l.importe }))
        : [],
    comision: laSuma(delMes),
    pago: pagos.find((p) => p.mes === e.mes) ?? null,
    retencionDeAntes: pagos[0]?.retencionPct ?? null,
    hoy: hoyEnMadrid(contexto.ahora),
  };
}

/** Antes de pagar un mes: qué locales pagaron, cuáles no cuentan y por qué (0245). */
export const adminElPagoDeUnMes = consulta<z.infer<typeof entradaDeUnMes>, ElPagoDeUnMes>({
  nombre: 'admin_el_pago_de_un_mes',
  entrada: entradaDeUnMes,
  soloAdmin: true,
  ejecutar: elPagoDeUnMes,
});

/** Su resumen, para enviárselo: cada cliente y su cuenta. Lleva los nombres de sus clientes, y nada más. */
export const adminElResumenDeUnVendedor = consulta<z.infer<typeof entradaDeUnMes>, UnPdf>({
  nombre: 'admin_el_resumen_de_un_vendedor',
  entrada: entradaDeUnMes,
  soloAdmin: true,

  async ejecutar(contexto, e) {
    const m = await elPagoDeUnMes(contexto, e);
    const cuando = elMesEnLetra(e.mes);
    const html = documentoDeLaComision({
      ...m,
      cuando,
      hechoEl: hechoEl(contexto.ahora, 'Europe/Madrid'),
    });
    return hacerElPdf(contexto, html, {
      nombre: `comision-${e.mes}.pdf`,
      pie: `Estook · La comisión de ${m.nombre} · ${cuando}`,
    });
  },
});
