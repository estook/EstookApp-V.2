import { Hoja } from '@estook/ui';
import { IconoFogon } from '@estook/iconos';

/**
 * **«La cocina no lo ha marcado como listo»** (Richi, 14-dic, decisión 0187): antes de dar por listo o
 * de entregar un pedido con platos que la cocina no ha tachado, se pregunta una vez, con la lista.
 * Así un toque sin querer no quita el pedido de la pantalla de cocina. Si la cocina ya lo tachó todo,
 * no sale.
 */
export function LaCocinaNoHaAcabado({
  platos,
  boton,
  haciendo,
  alConfirmar,
  alCerrar,
}: {
  /** Lo que la cocina tiene sin tachar: «2 × Hamburguesa». Vacío, la hoja está cerrada. */
  readonly platos: readonly string[];
  /** El botón que lo confirma: «Sí, pedido listo», «Sí, entregado». */
  readonly boton: string;
  readonly haciendo: boolean;
  readonly alConfirmar: () => void;
  readonly alCerrar: () => void;
}) {
  return (
    <Hoja
      abierta={platos.length > 0}
      ajustada
      enMedio
      titulo={LA_COCINA_NO_HA_ACABADO}
      alCerrar={alCerrar}
    >
      <LaListaDeLaCocina
        platos={platos}
        boton={boton}
        haciendo={haciendo}
        alConfirmar={alConfirmar}
        alCerrar={alCerrar}
      />
    </Hoja>
  );
}

export const LA_COCINA_NO_HA_ACABADO = 'La cocina no lo ha marcado como listo';

/** Lo de dentro: la lista, la pregunta y los dos botones. Dentro de otra ventana, sin su hoja. */
export function LaListaDeLaCocina({
  platos,
  boton,
  haciendo,
  alConfirmar,
  alCerrar,
}: {
  readonly platos: readonly string[];
  readonly boton: string;
  readonly haciendo: boolean;
  readonly alConfirmar: () => void;
  readonly alCerrar: () => void;
}) {
  return (
    <div className="flex flex-col gap-e3 pb-e2">
      <ul className="flex flex-col gap-[6px] rounded-[16px] bg-atencion-suave p-e3 text-atencion">
        {platos.map((plato, i) => (
          <li
            key={`${plato}-${String(i)}`}
            className="flex items-center gap-e2 letra-[15px] font-bold"
          >
            <IconoFogon size={17} aria-hidden className="shrink-0" />
            <span className="min-w-0 [overflow-wrap:break-word]">{plato}</span>
          </li>
        ))}
      </ul>
      <p className="font-semibold text-texto-suave">
        ¿Seguro? Se quitará de la pantalla de cocina.
      </p>
      <button
        type="button"
        disabled={haciendo}
        onClick={alConfirmar}
        className="boton-naranja-grande min-h-toque-cocina rounded-[14px] letra-[16px] font-bold disabled:opacity-60"
      >
        {boton}
      </button>
      <button
        type="button"
        onClick={alCerrar}
        className="min-h-toque rounded-[14px] font-bold text-texto-suave underline underline-offset-4"
      >
        Volver
      </button>
    </div>
  );
}
