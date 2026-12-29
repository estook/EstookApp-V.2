import {
  centimos,
  comoEscalones,
  elMesSiguiente,
  laCuentaDelMes,
  loQueDeja,
  loQueNosCuesta,
  losApuntesDeLasComisiones,
  losApuntesDelMes,
  losQueSiguen,
  sinIva,
  type CodigoDePlan,
  type EscalonDeOferta,
  type GastoFijo,
  type LaCuentaDeUnMes,
  type LoDeUnCliente,
  type LoQueHayParaLaCuenta,
} from '@estook/dominio';
import type { Modo } from './comisiones.ts';
import type { Contexto } from './contrato.ts';
import { sabeDeOfertas } from './la-oferta.ts';

/**
 * Lo que nos queda (0245, apartado 6; decisión 0251): lo que la API junta para la cuenta, y lo que leen las
 * pantallas. **La cuenta la hace el dominio** (`laCuentaDelMes`).
 *
 * El mes en curso se cuenta cada vez que se mira. El día 1 el reloj guarda el anterior
 * (`cerrar-la-rentabilidad.ts`): su total, aparte, y lo de cada cliente. Lo que llegue tarde entra en el
 * siguiente. Los gastos fijos los escribe y los confirma un administrador.
 */

/** Si la base conoce la rentabilidad (0210). La API puede desplegarse antes que la migración. */
export async function sabeDeRentabilidad(contexto: Pick<Contexto, 'sql'>): Promise<boolean> {
  const [base] = await contexto.sql<{ lista: boolean }[]>`
    select to_regclass('plataforma.cliente_en_el_mes') is not null as lista
  `;
  return base?.lista === true;
}

/** Lo que hace falta saber de un cliente: es una fila de la lista de Clientes. */
export interface ClienteDeLaRentabilidad {
  readonly organizacionId: string;
  readonly esEjemplo: boolean;
  readonly deLaCasa: boolean;
  readonly plan: string | null;
  readonly locales: number;
  readonly como: string;
  readonly cuotaAlMes: number | null;
  readonly vendedor: { readonly id: string } | null;
}

/** Los meses que ya no cambian, y dónde empieza la cuenta. */
export interface LoGuardado {
  readonly empieza: string;
  readonly ultimoCerrado: string | null;
  readonly yaContados: ReadonlySet<string>;
}

export async function loGuardado(contexto: Contexto, modo: Modo): Promise<LoGuardado | null> {
  const [fila] = await contexto.sql<{ empieza: string | null; ultimo: string | null }[]>`
    select (select to_char(min(mes), 'YYYY-MM') from plataforma.gastos_del_mes) as empieza,
           (select to_char(max(mes), 'YYYY-MM') from plataforma.mes_de_la_rentabilidad
             where modo = ${modo}) as ultimo
  `;
  if (fila?.empieza == null) return null;
  const claves = await contexto.sql<{ clave: string }[]>`
    select unnest(claves) as clave from plataforma.cliente_en_el_mes where modo = ${modo}
  `;
  return {
    empieza: fila.empieza,
    ultimoCerrado: fila.ultimo,
    yaContados: new Set(claves.map((c) => c.clave)),
  };
}

/** La cuenta de un mes que sigue abierto. */
export async function contarUnMes(
  contexto: Contexto,
  mes: string,
  clientes: readonly ClienteDeLaRentabilidad[],
  conLoQueSeCuenta: LoQueHayParaLaCuenta,
  guardado: LoGuardado,
  /** Lo que se ha descontado a cada uno solo hace falta para la cuenta del mes. */
  { conDescuentos }: { readonly conDescuentos: boolean },
): Promise<LaCuentaDeUnMes> {
  const medido = await contexto.sql<
    {
      organizacion_id: string;
      micro_euros: string | number;
      nifs: number;
      registros_de_mas: number;
      locales_con_tpv: number;
    }[]
  >`
    select organizacion_id, micro_euros, nifs, registros_de_mas, locales_con_tpv
      from plataforma.lo_medido_del_mes(${`${mes}-01`}::date)
  `;
  const ofertas = conDescuentos ? await losDescuentos(contexto) : SIN_DESCUENTOS;
  const apuntes = losApuntesDelMes(
    losApuntesDeLasComisiones({ ...conLoQueSeCuenta, conLosQueYaNoGanan: true }, contexto.ahora),
    mes,
    guardado,
  );
  const hanPagado = new Set(apuntes.filter((a) => a.tipo === 'cuota').map((a) => a.organizacionId));
  return laCuentaDelMes({
    apuntes,
    cobros: conLoQueSeCuenta.cobros,
    medido: medido.map((m) => ({
      organizacionId: m.organizacion_id,
      microEuros: Number(m.micro_euros),
      nifs: m.nifs,
      registrosDeMas: m.registros_de_mas,
      localesConTpv: m.locales_con_tpv,
    })),
    clientes: clientes
      .filter((c) => !c.esEjemplo && !c.deLaCasa)
      .map((c) => ({
        organizacionId: c.organizacionId,
        vendedorId: c.vendedor?.id ?? null,
        plan: c.plan as CodigoDePlan | null,
        locales: Math.max(1, c.locales),
        // Le ha fallado la tarjeta y este mes no ha entrado nada suyo.
        sinCobrar:
          c.como === 'impago' && c.cuotaAlMes !== null && !hanPagado.has(c.organizacionId)
            ? sinIva(centimos(c.cuotaAlMes), 0.21)
            : 0,
        escalones: ofertas.get(c.organizacionId) ?? [],
      })),
  });
}

const SIN_DESCUENTOS: ReadonlyMap<string, readonly EscalonDeOferta[]> = new Map();

/** El descuento de cada cliente. Quien se fue y ha vuelto lleva otra suscripción, y va sin él (0250). */
async function losDescuentos(
  contexto: Contexto,
): Promise<ReadonlyMap<string, readonly EscalonDeOferta[]>> {
  if (!(await sabeDeOfertas(contexto))) return new Map();
  const filas = await contexto.sql<{ organizacion_id: string; escalones: unknown }[]>`
    select o.organizacion_id, o.escalones
      from plataforma.oferta_del_cliente o
      join estook.los_clientes() c on c.organizacion_id = o.organizacion_id
     where o.suscripcion = c.stripe_suscripcion
  `;
  return new Map(filas.map((f) => [f.organizacion_id, comoEscalones(f.escalones)]));
}

// ── Los gastos fijos ─────────────────────────────────────────────────────────

export interface LosGastosDeUnMes {
  readonly mes: string;
  readonly gastos: readonly GastoFijo[];
  readonly confirmado: boolean;
  readonly facturaDeLaIa: number | null;
}

/**
 * Los de cada mes, de `desde` a `hasta`. El que nadie ha escrito todavía lleva los de cada mes del anterior:
 * vienen escritos, y solo se cambia lo que haya cambiado.
 */
export async function losGastos(
  contexto: Contexto,
  desde: string,
  hasta: string,
): Promise<readonly LosGastosDeUnMes[]> {
  const meses = await contexto.sql<
    { mes: string; confirmado: boolean; factura_de_la_ia: number | null }[]
  >`
    select to_char(mes, 'YYYY-MM') as mes, confirmado_en is not null as confirmado, factura_de_la_ia
      from plataforma.gastos_del_mes
  `;
  const filas = await contexto.sql<
    { mes: string; nombre: string; importe: number; cada_mes: boolean; nota: string | null }[]
  >`
    select to_char(mes, 'YYYY-MM') as mes, nombre, importe, cada_mes, nota
      from plataforma.gasto_fijo order by id
  `;
  const escritos = new Map(meses.map((m) => [m.mes, m]));
  const lista: LosGastosDeUnMes[] = [];
  let deAntes: readonly GastoFijo[] = [];
  for (let mes = desde; mes <= hasta; mes = elMesSiguiente(mes)) {
    const escrito = escritos.get(mes);
    const gastos =
      escrito === undefined
        ? losQueSiguen(deAntes)
        : filas
            .filter((f) => f.mes === mes)
            .map((f) => ({
              nombre: f.nombre,
              importe: f.importe,
              cadaMes: f.cada_mes,
              nota: f.nota,
            }));
    lista.push({
      mes,
      gastos,
      confirmado: escrito?.confirmado === true,
      facturaDeLaIa: escrito?.factura_de_la_ia ?? null,
    });
    deAntes = gastos;
  }
  return lista;
}

/** El que toca: el más antiguo sin confirmar, o el mes en curso si están todos. */
export const elQueToca = (gastos: readonly LosGastosDeUnMes[]): LosGastosDeUnMes | null =>
  gastos.find((g) => !g.confirmado) ?? null;

export const losFijosDe = (g: { readonly gastos: readonly GastoFijo[] }): number =>
  g.gastos.reduce((s, x) => s + x.importe, 0);

// ── Lo que enseñan las pantallas ─────────────────────────────────────────────

/** Lo que deja alguien en un mes, antes de los gastos fijos. */
export interface LoQueNosDeja {
  readonly pagado: number;
  readonly comision: number;
  readonly cuesta: number;
  readonly queda: number;
}

const NADA: LoQueNosDeja = { pagado: 0, comision: 0, cuesta: 0, queda: 0 };

const sumados = (a: LoQueNosDeja, b: LoQueNosDeja): LoQueNosDeja => ({
  pagado: a.pagado + b.pagado,
  comision: a.comision + b.comision,
  cuesta: a.cuesta + b.cuesta,
  queda: a.queda + b.queda,
});

/** Suma lo de cada cliente, juntando los de la misma clave. */
function juntar(
  lista: readonly LoDeUnCliente[],
  clave: (c: LoDeUnCliente) => string,
): Readonly<Record<string, LoQueNosDeja>> {
  const de = new Map<string, LoQueNosDeja>();
  for (const c of lista) {
    const k = clave(c);
    de.set(
      k,
      sumados(de.get(k) ?? NADA, {
        pagado: c.pagado,
        comision: c.comision,
        cuesta: loQueNosCuesta(c),
        queda: loQueDeja(c),
      }),
    );
  }
  return Object.fromEntries(de);
}

/** Los que llegaron solos. */
export const DE_LA_WEB = 'web';

export interface LoQueQuedaEsteMes {
  readonly mes: string;
  readonly cuenta: LaCuentaDeUnMes;
  readonly guardado: LoGuardado;
}

/** Lo del mes en curso. Nulo si la base todavía no conoce la rentabilidad. */
export async function loQueQuedaEsteMes(
  contexto: Contexto,
  comisiones: {
    readonly modo: Modo;
    readonly mes: string;
    readonly conLoQueSeCuenta: LoQueHayParaLaCuenta;
  } | null,
  clientes: readonly ClienteDeLaRentabilidad[],
  que: { readonly conDescuentos: boolean } = { conDescuentos: false },
): Promise<LoQueQuedaEsteMes | null> {
  if (comisiones === null || !(await sabeDeRentabilidad(contexto))) return null;
  const guardado = await loGuardado(contexto, comisiones.modo);
  if (guardado === null) return null;
  const { mes } = comisiones;
  const cuenta = await contarUnMes(
    contexto,
    mes,
    clientes,
    comisiones.conLoQueSeCuenta,
    guardado,
    que,
  );
  return { mes, cuenta, guardado };
}

export const porCadaCliente = ({ cuenta }: LoQueQuedaEsteMes) =>
  juntar(cuenta.porCliente, (c) => c.organizacionId);

export const porCadaVendedor = ({ cuenta }: LoQueQuedaEsteMes) =>
  juntar(cuenta.porCliente, (c) => c.vendedorId ?? DE_LA_WEB);

/** Un vendedor, mes a mes: los cerrados y el que está en curso, del más antiguo al de ahora. */
export async function suMesAMes(
  contexto: Contexto,
  modo: Modo,
  este: LoQueQuedaEsteMes,
  vendedorId: string,
): Promise<readonly (LoQueNosDeja & { readonly mes: string })[]> {
  const filas = await contexto.sql<
    { mes: string; pagado: number; comision: number; cuesta: number }[]
  >`
    select to_char(mes, 'YYYY-MM') as mes, sum(pagado)::integer as pagado,
           sum(comision)::integer as comision,
           sum(ia + stripe + verifacti + servidor)::integer as cuesta
      from plataforma.cliente_en_el_mes
     where modo = ${modo} and vendedor_id = ${vendedorId}::uuid
     group by cliente_en_el_mes.mes order by cliente_en_el_mes.mes
  `;
  return [
    ...filas.map((f) => ({ ...f, queda: f.pagado - f.comision - f.cuesta })),
    { mes: este.mes, ...(porCadaVendedor(este)[vendedorId] ?? NADA) },
  ].slice(-MESES_DE_LA_GRAFICA);
}

export const MESES_DE_LA_GRAFICA = 12;
