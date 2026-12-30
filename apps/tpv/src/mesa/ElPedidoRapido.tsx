import type { CuentaEnElPlano, LaMesa } from '../datos/tipos.ts';
import { LaFicha } from '../plano/LaFicha.tsx';
import { IconoPrisa } from '@estook/iconos';

/**
 * **Una venta rápida, al tocarla** (0260; la maqueta del 30-dic): a qué hora fue y quién la tomó, y por
 * dónde va, sin lo de una mesa (cuántos son, cuánto llevan sentados). Lo pedido va debajo, y al pie su
 * botón: «Entregado» si está pagada, «Cobrar» si no.
 */
export function ElPedidoRapido({
  cuenta,
  mesa,
}: {
  readonly cuenta: CuentaEnElPlano;
  readonly mesa: LaMesa | undefined;
}) {
  const hora = laHora(mesa?.abiertaEn ?? cuenta.sabe?.sentadosEn);
  const vivos = (mesa?.platos ?? []).filter((p) => p.estado !== 'quitado');
  const mandada = vivos.some((p) => p.estado !== 'sin_mandar');
  const lista = mandada && cuenta.comoVa === 'listo';
  const camino = [
    ['Pagada', cuenta.pagada === true],
    // Con solo bebidas no pasa por la cocina.
    [cuenta.conComida === false ? 'Preparando' : 'En cocina', mandada],
    ['Lista', lista],
    ['Entregada', false],
  ] as const;
  return (
    <div className="mb-e3 mt-e2 flex flex-col gap-e4">
      <div className="flex items-center gap-3">
        <LaFicha cuenta={cuenta} fondo="transparent" letra="#ffffff" icono={IconoPrisa} />
        <p className="flex flex-col letra-[14px] font-semibold leading-[1.35] text-texto-suave">
          {hora !== null && (
            <span>
              {hora} · hace {String(cuenta.minutos)} min
            </span>
          )}
          {cuenta.camarero !== null && <span>La tomó {cuenta.camarero}</span>}
        </p>
      </div>
      <ol
        aria-label="Por dónde va"
        className="flex letra-[13px] font-bold leading-[1.25] text-texto-tenue"
      >
        {camino.map(([paso, si], i) => (
          <li
            key={paso}
            aria-current={si && camino[i + 1]?.[1] !== true ? 'step' : undefined}
            className={`relative flex-1 pt-[22px] text-center ${si ? 'text-texto' : ''}`}
          >
            {i > 0 && (
              <span
                aria-hidden
                className={`absolute left-[calc(-50%+11px)] top-[8px] h-[2px] w-[calc(100%-22px)] ${
                  si && camino[i - 1]?.[1] === true ? 'bg-bien' : 'bg-[var(--linea-vidrio-fuerte)]'
                }`}
              />
            )}
            <span
              aria-hidden
              className={`absolute left-[calc(50%-7px)] top-[2px] size-[14px] rounded-redondo ${
                si ? 'bg-bien' : 'bg-[var(--linea-vidrio-fuerte)]'
              }`}
            />
            {paso}
          </li>
        ))}
      </ol>
    </div>
  );
}

function laHora(desde: string | null | undefined): string | null {
  return desde == null
    ? null
    : new Date(desde).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
}
