import { Hoja } from '@estook/ui';
import { IconoPrisa } from '@estook/iconos';
import type { CuentaEnElPlano } from '../datos/tipos.ts';
import { eurosConSimbolo } from '../logica/texto.ts';
import { LaFicha, elNombreCorto } from './LaFicha.tsx';
import { laCifraDeLaMesa } from './MesaEnElPlano.tsx';

/**
 * **Lo que se quedó sin cerrar otro día** (0260; la maqueta del 30-dic): las ventas rápidas que nadie
 * cobró, entregó ni anuló. No van con lo de ahora, donde parecían pedidos de hoy: aquí, con su día, y se
 * cierran con un toque. Las mesas no salen: se ven en el plano, con su aviso.
 */
export function SinCerrarDeOtroDia({
  cuentas,
  cobra,
  anula,
  alCobrar,
  alAnular,
  alEntregar,
  alVer,
  alCerrar,
}: {
  readonly cuentas: readonly CuentaEnElPlano[];
  /** Lo que puede hacer quien mira: sin permiso, ese botón no sale. */
  readonly cobra: boolean;
  readonly anula: boolean;
  readonly alCobrar: (cuentaId: string) => void;
  readonly alAnular: (cuentaId: string) => void;
  readonly alEntregar: (cuentaId: string) => void;
  readonly alVer: (cuentaId: string) => void;
  readonly alCerrar: () => void;
}) {
  return (
    <Hoja abierta ajustada alCerrar={alCerrar} titulo="Sin cerrar de otro día">
      <ul className="flex flex-col gap-[9px] pb-e3">
        {cuentas.map((c) => {
          const cifra = laCifraDeLaMesa(c);
          const pagada = c.pagada === true;
          return (
            <li
              key={c.cuentaId}
              className="relieve flex flex-wrap items-center gap-x-3 gap-y-[10px] rounded-[17px] p-[10px]"
            >
              <button
                type="button"
                aria-label={`Ver ${c.titulo}`}
                onClick={() => {
                  alVer(c.cuentaId);
                }}
                className="flex min-w-[13rem] flex-1 items-center gap-3 text-left"
              >
                <LaFicha cuenta={c} fondo="transparent" letra="#ffffff" icono={IconoPrisa} />
                <span className="flex min-w-0 flex-col">
                  <b className="truncate letra-[15.5px] font-extrabold leading-[1.2]">
                    {elNombreCorto(c)}
                  </b>
                  <em className="letra-[13.5px] font-bold not-italic leading-[1.3] text-texto-suave">
                    {pagada
                      ? 'Pagada, sin entregar'
                      : cifra > 0
                        ? `${eurosConSimbolo(cifra)} sin cobrar`
                        : 'Sin nada pedido'}
                  </em>
                  <small className="letra-[12.5px] font-semibold leading-[1.3] text-texto-tenue">
                    {[elDia(c.deOtroDia ?? ''), c.numero == null ? null : c.nombre]
                      .filter((x) => x !== null && x !== undefined && x !== '')
                      .join(' · ')}
                  </small>
                </span>
              </button>
              <span className="flex flex-1 justify-end gap-2 max-sm:[&>button]:flex-1">
                {!pagada && anula && (
                  <button
                    type="button"
                    aria-label={`Anular: ${c.titulo}`}
                    onClick={() => {
                      alAnular(c.cuentaId);
                    }}
                    className="min-h-[46px] rounded-[14px] relieve-fuerte px-4 letra-[14px] font-bold"
                  >
                    Anular
                  </button>
                )}
                {pagada ? (
                  <button
                    type="button"
                    aria-label={`Entregado: ${c.titulo}`}
                    onClick={() => {
                      alEntregar(c.cuentaId);
                    }}
                    className="min-h-[46px] rounded-[14px] boton-efectivo px-4 letra-[14px] font-extrabold"
                  >
                    Entregado
                  </button>
                ) : (
                  cobra &&
                  cifra > 0 && (
                    <button
                      type="button"
                      aria-label={`Cobrar: ${c.titulo}`}
                      onClick={() => {
                        alCobrar(c.cuentaId);
                      }}
                      className="min-h-[46px] rounded-[14px] boton-naranja px-4 letra-[14px] font-extrabold"
                    >
                      Cobrar
                    </button>
                  )
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </Hoja>
  );
}

/** «Del jueves 24», y con su mes si no es de este: «Del jueves 24 de noviembre». */
export function elDia(
  jornada: string,
  hoy = new Date(Date.now()).toISOString().slice(0, 7),
): string {
  if (jornada === '') return '';
  const dia = new Date(`${jornada}T12:00:00Z`).toLocaleDateString('es-ES', {
    weekday: 'long',
    day: 'numeric',
    ...(jornada.startsWith(hoy) ? {} : { month: 'long' as const }),
    timeZone: 'UTC',
  });
  return `Del ${dia.replace(',', '')}`;
}
