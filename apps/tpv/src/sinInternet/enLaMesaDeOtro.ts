import type { ErrorDeLaApi } from '@estook/cliente-api';
import type { CosaPorSubir } from './cosaPorSubir.ts';

/**
 * **La misma mesa, abierta también en otro aparato** (0216). Sin internet, dos comanderos no se ven: los
 * dos abren la 4. Al volver, la que llega segunda ya la encuentra abierta, y todo lo suyo —los platos, lo
 * mandado y lo cobrado— fallaba detrás, porque era de una cuenta que nunca llegó a existir.
 *
 * Ahora **lo que queda por subir de esa cuenta pasa a la que está abierta**, como si se hubiera pedido en
 * ella. Lo cobrado, igual: «lo que queda» de su cuenta eran sus platos, y en la de los dos hay más, así
 * que sube como un cobro **de esos platos**, por el mismo importe. Y no libera la mesa: puede haber
 * quien siga sentado con lo del otro.
 */

/** La cuenta en la que hay que seguir, si la mesa no se pudo abrir porque ya lo estaba. */
export function laQueYaEstaAbierta(cosa: CosaPorSubir, error: ErrorDeLaApi): string | null {
  if (cosa.nombre !== 'abrir_mesa' || error.codigo !== 'ya_hecho') return null;
  const cuentaId = error.detalle?.['cuentaId'];
  return typeof cuentaId === 'string' ? cuentaId : null;
}

const COBROS: ReadonlySet<string> = new Set(['cobrar', 'dejar_el_cobro_en_la_caja']);

function esObjeto(entrada: unknown): entrada is Record<string, unknown> {
  return entrada !== null && typeof entrada === 'object';
}

/** La cola con lo de la cuenta `de` pasado a la cuenta `a`. Lo de las demás, tal cual. */
export function enLaMesaDeOtro(
  cola: readonly CosaPorSubir[],
  de: string,
  a: string,
): readonly CosaPorSubir[] {
  /** Los platos de esa cuenta que aún no se han cobrado, según se va recorriendo la cola. */
  let sinCobrar: { readonly id: string; readonly parteDe: string | null }[] = [];
  return cola.map((cosa) => {
    const { entrada } = cosa;
    if (cosa.nombre === 'abrir_mesa' || !esObjeto(entrada) || entrada['cuenta_id'] !== de) {
      return cosa;
    }
    for (const p of cosa.platos ?? []) sinCobrar.push({ id: p.id, parteDe: p.parteDe });
    let nueva: Record<string, unknown> = { ...entrada, cuenta_id: a };
    if (COBROS.has(cosa.nombre)) {
      nueva = { ...nueva, liberar: false };
      const lineas = sinCobrar.filter((p) => p.parteDe === null).map((p) => p.id);
      // Con descuento no: solo va al cobrar la cuenta entera. Si no cuadra, Estook lo dirá.
      if (nueva['que'] === 'toda' && nueva['descuento'] === undefined && lineas.length > 0) {
        nueva = { ...nueva, que: 'platos', lineas };
      }
      const cobradas = new Set(cosa.cobro?.lineas ?? []);
      sinCobrar = entrada['que'] === 'toda' ? [] : sinCobrar.filter((p) => !cobradas.has(p.id));
    }
    return {
      ...cosa,
      entrada: nueva,
      ...(cosa.cuentaId === undefined ? {} : { cuentaId: a }),
    };
  });
}
