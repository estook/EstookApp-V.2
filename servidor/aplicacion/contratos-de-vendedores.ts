import { comoComision, type Comision } from '@estook/dominio';
import type { Contexto } from './contrato.ts';
import { hoyEnMadrid } from './pago.ts';

/** Las comisiones que ha tenido un vendedor, cada una con sus contratos (0249). */

export interface ContratoDeUnaComision {
  readonly id: string;
  readonly nombre: string;
  readonly subidoEn: string;
}

export interface ComisionConSusContratos {
  readonly id: string;
  readonly comision: Comision;
  /** Desde qué día vale y, si ya no es la de ahora, el día que se cambió: `AAAA-MM-DD`. */
  readonly desde: string;
  readonly hasta: string | null;
  /** Del último al primero. */
  readonly contratos: readonly ContratoDeUnaComision[];
}

/** Si la base ya conoce los contratos (la 0208). */
export async function sabeDeContratos(contexto: Pick<Contexto, 'sql'>): Promise<boolean> {
  const [base] = await contexto.sql<{ lista: boolean }[]>`
    select to_regclass('plataforma.contrato_de_comision') is not null as lista
  `;
  return base?.lista === true;
}

/** La de ahora, la primera. Nulo si la base todavía no conoce los contratos. */
export async function lasQueHaTenido(
  contexto: Contexto,
  vendedorId: string,
): Promise<readonly ComisionConSusContratos[] | null> {
  if (!(await sabeDeContratos(contexto))) return null;
  const filas = await contexto.sql<
    { id: string; tipo: string; escalones: unknown; inicial: unknown; desde: string }[]
  >`
    select id, tipo, escalones, inicial, desde::text as desde
      from plataforma.comision_de_vendedor where vendedor_id = ${vendedorId}
     order by desde desc, id desc
  `;
  const contratos = await contexto.sql<
    { id: string; comision_id: string; nombre: string; subido_en: string }[]
  >`
    select k.id, k.comision_id, k.nombre, k.subido_en::text as subido_en
      from plataforma.contrato_de_comision k
      join plataforma.comision_de_vendedor c on c.id = k.comision_id
     where c.vendedor_id = ${vendedorId}
     order by k.subido_en desc, k.id
  `;
  return filas.flatMap((f, i) => {
    const comision = comoComision(f);
    if (comision === null) return [];
    const siguiente = filas[i - 1];
    return [
      {
        id: f.id,
        comision,
        desde: hoyEnMadrid(new Date(f.desde)),
        hasta: siguiente === undefined ? null : hoyEnMadrid(new Date(siguiente.desde)),
        contratos: contratos
          .filter((k) => k.comision_id === f.id)
          .map((k) => ({ id: k.id, nombre: k.nombre, subidoEn: k.subido_en })),
      },
    ];
  });
}
