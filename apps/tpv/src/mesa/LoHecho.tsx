import { useEffect, useRef, type CSSProperties } from 'react';
import {
  IconoAgotado,
  IconoAnadir,
  IconoBorrar,
  IconoCartera,
  IconoDisgusto,
  IconoEscribir,
  IconoEsperando,
  IconoFogon,
  IconoMover,
  IconoNoGusta,
  IconoNoPedido,
  IconoQuitar,
  IconoSalir,
  IconoSinEmpezar,
  IconoTarda,
  type Icono,
} from '@estook/iconos';
import type { ComoSeVe } from '../logica/comoSeVeElPlato.ts';
import { SIN_FOTO_NI_COLOR } from '../logica/comoSeVeElPlato.ts';
import {
  OTRO_MOTIVO,
  type DibujoDelMotivo,
  type Motivo,
  type PlatoMandado,
} from '../logica/loHecho.ts';
import { laHora } from '../logica/texto.ts';
import { ElPlatoEnPequeno } from './LaCabeceraDelPlato.tsx';

/**
 * **«¿Ya estaba hecho?»** (0199, 27; maqueta aprobada el 22-dic): las piezas de quitar un plato y de anular
 * una mesa. Se entienden sin leer: cada motivo con su color y su dibujo, **en naranja con su llama lo que
 * estaba hecho**, y el botón de abajo dice cuánto va a merma.
 */

const EL_DIBUJO: Readonly<Record<DibujoDelMotivo, Icono>> = {
  no_gusta: IconoNoGusta,
  no_pedido: IconoNoPedido,
  mover: IconoMover,
  tarda: IconoTarda,
  mal: IconoDisgusto,
  escribir: IconoEscribir,
  espera: IconoEsperando,
  cartera: IconoCartera,
  no: IconoAgotado,
  salir: IconoSalir,
};

export function PorQue({
  motivos,
  elegido,
  escrito,
  alElegir,
  alEscribir,
}: {
  readonly motivos: readonly Motivo[];
  readonly elegido: string;
  readonly escrito: string;
  readonly alElegir: (motivo: string) => void;
  readonly alEscribir: (texto: string) => void;
}) {
  const caja = useRef<HTMLInputElement>(null);
  const conCaja = elegido === OTRO_MOTIVO;
  useEffect(() => {
    if (conCaja) caja.current?.focus();
  }, [conCaja]);
  return (
    <div>
      <p id="por-que-se-quita" className="rotulo-de-la-hoja">
        ¿Por qué?
      </p>
      <div
        role="group"
        aria-labelledby="por-que-se-quita"
        className={`grid grid-cols-2 gap-2 ${motivos.length > 4 ? 'sm:grid-cols-3' : ''}`}
      >
        {motivos.map((m) => {
          const Dibujo = EL_DIBUJO[m.dibujo];
          return (
            <button
              key={m.texto}
              type="button"
              aria-pressed={elegido === m.texto}
              onClick={() => {
                alElegir(elegido === m.texto ? '' : m.texto);
              }}
              className="boton-de-motivo"
              style={{ '--mo': m.color } as CSSProperties}
            >
              <i aria-hidden="true">
                <Dibujo size={19} />
              </i>
              {m.texto}
            </button>
          );
        })}
      </div>
      {conCaja && (
        <input
          ref={caja}
          aria-label="Otro motivo"
          placeholder="Escríbelo"
          maxLength={200}
          value={escrito}
          onChange={(e) => {
            alEscribir(e.target.value);
          }}
          className="mt-2 h-[50px] w-full rounded-[14px] border border-[var(--linea-vidrio-fuerte)] bg-fondo px-e4 font-semibold placeholder:font-medium placeholder:text-texto-tenue"
        />
      )}
    </div>
  );
}

/** Hasta tres, un botón por cada uno; con más, menos y más: cuatro cañas en fila no caben en un móvil. */
const CON_UN_BOTON_CADA_UNO = 3;

/** **¿Cuánto estaba hecho?**, en una fila: Nada, 1… o Todo. */
export function CuantoEstabaHecho({
  cantidad,
  hechas,
  esBebida,
  alElegir,
}: {
  readonly cantidad: number;
  /** Nulo: sin contestar (la cocina en papel). */
  readonly hechas: number | null;
  readonly esBebida: boolean;
  readonly alElegir: (n: number) => void;
}) {
  const titulo = esBebida ? '¿Cuánto se ha gastado?' : '¿Cuánto estaba hecho?';
  const deUnaEnUna = cantidad <= CON_UN_BOTON_CADA_UNO;
  const enMedio = hechas !== null && hechas > 0 && hechas < cantidad;
  const opcion = (n: number, texto: string) => {
    const Dibujo = n === 0 ? IconoSinEmpezar : IconoFogon;
    return (
      <button
        key={n}
        type="button"
        role="radio"
        aria-checked={hechas === n}
        onClick={() => {
          alElegir(n);
        }}
        className={n === 0 ? 'nada-hecho' : 'algo-hecho'}
      >
        <Dibujo size={20} aria-hidden />
        {texto}
      </button>
    );
  };
  return (
    <div>
      <p className="rotulo-de-la-hoja">{titulo}</p>
      <div role="radiogroup" aria-label={titulo} className="cuanto-estaba-hecho">
        {opcion(0, 'Nada')}
        {deUnaEnUna ? (
          Array.from({ length: cantidad - 1 }, (_, i) => opcion(i + 1, String(i + 1)))
        ) : (
          <span className={`contador-de-lo-hecho ${enMedio ? 'puesto' : ''}`}>
            <MenosYMas
              n={hechas ?? 0}
              hasta={cantidad}
              alCambiar={(n) => {
                alElegir(n);
              }}
            />
          </span>
        )}
        {opcion(cantidad, 'Todo')}
      </div>
    </div>
  );
}

function MenosYMas({
  n,
  desde = 0,
  hasta,
  de = '',
  alCambiar,
}: {
  readonly n: number;
  readonly desde?: number;
  readonly hasta: number;
  /** De qué plato, para quien no ve: «de Caña». */
  readonly de?: string;
  readonly alCambiar: (n: number) => void;
}) {
  return (
    <>
      <button
        type="button"
        aria-label={`Una menos${de}`}
        disabled={n <= desde}
        onClick={() => {
          alCambiar(n - 1);
        }}
      >
        <IconoQuitar size={20} aria-hidden />
      </button>
      <b aria-live="polite">{n}</b>
      <button
        type="button"
        aria-label={`Una más${de}`}
        disabled={n >= hasta}
        onClick={() => {
          alCambiar(n + 1);
        }}
      >
        <IconoAnadir size={20} aria-hidden />
      </button>
    </>
  );
}

/** **Toca lo que estaba hecho**: los platos con su foto, lo hecho encendido, y «Todo» o «Nada» de una vez. */
export function LaListaDeLoHecho({
  platos,
  hechas,
  comoSeVen,
  alCambiar,
}: {
  readonly platos: readonly PlatoMandado[];
  readonly hechas: ReadonlyMap<string, number>;
  readonly comoSeVen: ReadonlyMap<string, ComoSeVe>;
  readonly alCambiar: (hechas: ReadonlyMap<string, number>) => void;
}) {
  const todo = platos.every((p) => hechas.get(p.id) === p.cantidad);
  const poner = (id: string, n: number) => {
    alCambiar(new Map([...hechas, [id, n]]));
  };
  return (
    <div>
      <p className="rotulo-de-la-hoja">
        Toca lo que estaba hecho
        <button
          type="button"
          className="todo-o-nada"
          onClick={() => {
            alCambiar(new Map(platos.map((p) => [p.id, todo ? 0 : p.cantidad])));
          }}
        >
          <IconoFogon size={16} aria-hidden />
          {todo ? 'Nada' : 'Todo'}
        </button>
      </p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {platos.map((p) => {
          const cuantas = hechas.get(p.id) ?? 0;
          return (
            <div key={p.id} className={`plato-que-pudo-hacerse ${cuantas > 0 ? 'hecho' : ''}`}>
              <button
                type="button"
                role="checkbox"
                aria-checked={cuantas > 0}
                aria-label={`${String(p.cantidad)} ${p.nombre}`}
                className="marca"
                onClick={() => {
                  poner(p.id, cuantas > 0 ? 0 : p.cantidad);
                }}
              >
                <ElPlatoEnPequeno
                  nombre={p.nombre}
                  cantidad={p.cantidad}
                  seVe={comoSeVen.get(p.platoId ?? '') ?? SIN_FOTO_NI_COLOR}
                />
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 [overflow-wrap:anywhere] letra-[14.5px] font-bold leading-[1.18]">
                    {p.nombre}
                  </span>
                  <span className="como-va">
                    {cuantas > 0 && <IconoFogon size={14} aria-hidden />}
                    {comoVa(p, cuantas)}
                  </span>
                </span>
                {(cuantas === 0 || p.cantidad === 1) && (
                  <span aria-hidden="true" className="redondel">
                    <IconoFogon size={18} />
                  </span>
                )}
              </button>
              {cuantas > 0 && p.cantidad > 1 && (
                <span className="menos-y-mas">
                  <MenosYMas
                    n={cuantas}
                    desde={1}
                    hasta={p.cantidad}
                    de={` de ${p.nombre}`}
                    alCambiar={(n) => {
                      poner(p.id, n);
                    }}
                  />
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function comoVa(p: PlatoMandado, cuantas: number): string {
  if (cuantas > 0 && cuantas < p.cantidad) return `${String(cuantas)} de ${String(p.cantidad)}`;
  if (p.estado === 'salio' && p.salioEn !== null) return `Salió ${laHora(p.salioEn)}`;
  if (cuantas > 0) return 'Hecho';
  return p.estado === 'en_la_barra' ? 'En la barra' : 'En marcha';
}

/** El botón de abajo: dice qué se hace y cuánto va a merma. */
export function ElBotonQueQuita({
  texto,
  aMerma,
  apagado,
  haciendo,
  alPulsar,
}: {
  readonly texto: string;
  readonly aMerma: number;
  readonly apagado: boolean;
  readonly haciendo: boolean;
  readonly alPulsar: () => void;
}) {
  return (
    <button
      type="button"
      disabled={apagado || haciendo}
      aria-busy={haciendo}
      onClick={alPulsar}
      className="boton-que-quita"
    >
      <IconoBorrar size={20} aria-hidden />
      {texto}
      {aMerma > 0 && (
        <span className="a-merma">
          <IconoFogon size={15} aria-hidden />
          {aMerma} a merma
        </span>
      )}
    </button>
  );
}
