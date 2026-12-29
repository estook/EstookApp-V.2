import {
  DIAS_GRATIS_COMO_MUCHO,
  ESCALONES_COMO_MUCHO,
  MESES_COMO_MUCHO,
  PASO_DEL_DESCUENTO,
  PLANES_CON_OFERTA,
  elPrecioEnLetra,
  elTramoEnLetra,
  type MenosPorPlan,
} from '@estook/dominio';
import { clases } from '@estook/ui';
import { IconoCerrar, IconoAnadir } from '@estook/iconos';
import { Casilla, ConInterruptor, Elegir, Grupo } from '../../armazon/piezas.tsx';
import {
  conOtroPorcentaje,
  distintoEnCadaPlan,
  sinEseEscalon,
  unEscalonMas,
  type Borrador,
  type LoEscrito,
  type QueEs,
} from './borrador.ts';
import { elPlan } from '../../datos/vendedores.ts';

/**
 * Un tanto por ciento, escrito: los meses, cuánto es y lo que sale en cada plan (0247). Es lo que descuenta un
 * código o la parte que se lleva un vendedor (0248).
 */

const MESES = ['mes', 'meses'] as const;

interface DelBorrador<B = Borrador> {
  readonly borrador: B;
  readonly alCambiar: (b: B) => void;
}
type DeLaTabla<B> = DelBorrador<B> & { readonly que: QueEs };

/** Los meses, escritos, o sin fin. */
export function Plazo({
  nombre,
  meses,
  sinFin,
  alCambiar,
  apagado = false,
}: {
  readonly nombre: string;
  readonly meses: number | null;
  readonly sinFin: string;
  readonly alCambiar: (meses: number | null) => void;
  readonly apagado?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-[14px] gap-y-e2">
      <Casilla
        nombre={nombre}
        valor={meses}
        minimo={1}
        maximo={MESES_COMO_MUCHO}
        unidad={MESES}
        apagada={apagado}
        alCambiar={alCambiar}
      />
      <Elegir
        de={nombre}
        apagado={apagado}
        opciones={[{ valor: 'sin_fin', texto: sinFin }]}
        elegidas={meses === null ? ['sin_fin'] : []}
        alElegir={() => {
          alCambiar(null);
        }}
      />
    </div>
  );
}

/** Lo que sale en cada plan. Si es distinto en cada uno, ahí mismo se escribe. */
function LosPlanes({
  menos,
  igual,
  enLaTabla = false,
  que,
  de,
  alCambiar,
}: {
  readonly menos: MenosPorPlan;
  readonly igual: boolean;
  readonly enLaTabla?: boolean;
  readonly que: QueEs;
  /** «Descuento, meses 1 a 12»: para quien no ve la tabla. */
  readonly de: string;
  readonly alCambiar: (menos: MenosPorPlan) => void;
}) {
  return (
    <span className="grid min-w-0 grid-cols-4 gap-[2px] text-center max-[359px]:grid-cols-2 max-[359px]:gap-y-e3 min-[1101px]:gap-e2">
      {PLANES_CON_OFERTA.map((p) => {
        const { nombre, alMes } = elPlan(p);
        return (
          <span key={p} className="flex min-w-0 flex-col items-center gap-e1">
            <span
              className={clases(
                'text-etiqueta text-texto-suave',
                enLaTabla && 'min-[1101px]:sr-only',
              )}
            >
              {nombre}
            </span>
            {!igual && (
              <Casilla
                nombre={`${de}, ${nombre}`}
                valor={menos[p]}
                maximo={100}
                salto={PASO_DEL_DESCUENTO}
                unidad="%"
                estrecha
                alCambiar={(n) => {
                  alCambiar(conOtroPorcentaje(menos, p, n));
                }}
              />
            )}
            <b className="text-secundario font-bold whitespace-nowrap tabular-nums min-[1101px]:text-cuerpo">
              {elPrecioEnLetra(que.sale(alMes, menos[p]))} €
            </b>
          </span>
        );
      })}
    </span>
  );
}

function DistintoEnCadaPlan<B extends LoEscrito>({ borrador, alCambiar, que }: DeLaTabla<B>) {
  return (
    <ConInterruptor
      titulo="Distinto en cada plan"
      nota={que.ejemplo}
      puesto={!borrador.igual}
      alCambiar={(si) => {
        alCambiar(distintoEnCadaPlan(borrador, si));
      }}
    />
  );
}

export function CuantoFijo<B extends LoEscrito>({ borrador: b, alCambiar, que }: DeLaTabla<B>) {
  const poner = (menos: MenosPorPlan) => {
    alCambiar({ ...b, menos });
  };
  return (
    <>
      <div className="grid grid-cols-1 gap-[22px] min-[861px]:grid-cols-2 min-[861px]:gap-e4">
        {b.igual && (
          <Grupo titulo={que.cuanto}>
            <Casilla
              nombre={`${que.nombre}, en tanto por ciento`}
              valor={b.menos.pro}
              maximo={100}
              salto={PASO_DEL_DESCUENTO}
              unidad="%"
              alCambiar={(n) => {
                poner(conOtroPorcentaje(b.menos, 'todos', n));
              }}
            />
          </Grupo>
        )}
        <Grupo titulo="Durante">
          <Plazo
            nombre="Cuántos meses"
            meses={b.meses}
            sinFin="Siempre"
            alCambiar={(meses) => {
              alCambiar({ ...b, meses });
            }}
          />
        </Grupo>
      </div>
      <Grupo titulo={que.cadaMes}>
        <span className="rounded-grande border border-borde bg-fondo px-e2 py-[14px] min-[861px]:px-e4">
          <LosPlanes menos={b.menos} igual={b.igual} que={que} de={que.nombre} alCambiar={poner} />
        </span>
      </Grupo>
      <DistintoEnCadaPlan borrador={b} alCambiar={alCambiar} que={que} />
    </>
  );
}

/** Una fila por escalón: cuántos meses dura y cuánto es. La última es en lo que se queda. */
export function CuantoEscalonado<B extends LoEscrito>({
  borrador: b,
  alCambiar,
  que,
}: DeLaTabla<B>) {
  let empieza = 1;
  const filas = [
    ...b.escalones.map((e, i) => {
      const de = empieza;
      empieza += e.meses;
      return { cual: i, de, a: empieza - 1, meses: e.meses, menos: e.menos };
    }),
  ];
  const desde = empieza;
  const cabenMas = b.escalones.length + 1 < ESCALONES_COMO_MUCHO;
  const columnas = b.igual
    ? 'min-[1101px]:grid-cols-[148px_128px_92px_minmax(0,1fr)_44px]'
    : 'min-[1101px]:grid-cols-[148px_128px_minmax(0,1fr)_44px]';

  const enElMovil =
    'grid-cols-[auto_minmax(0,1fr)_44px] gap-x-[14px] gap-y-e2 px-[14px] py-e3 min-[1101px]:gap-e3 min-[1101px]:py-[10px] min-[1101px]:pr-[6px] min-[1101px]:pl-[18px]';

  const fila = (
    clave: string,
    cuando: string,
    menos: MenosPorPlan,
    poner: (menos: MenosPorPlan) => void,
    suyos: { cual: number; meses: number } | null,
  ) => (
    <li
      key={clave}
      className={clases(
        'grid items-center border-t border-borde first:border-t-0',
        enElMovil,
        columnas,
      )}
    >
      <span className="col-span-2 font-semibold min-[1101px]:col-span-1">{cuando}</span>
      {suyos === null ? (
        <span className="max-[1100px]:hidden" />
      ) : (
        <span className="max-[1100px]:row-start-2">
          <Casilla
            nombre={`Cuántos meses dura el escalón ${String(suyos.cual + 1)}`}
            valor={suyos.meses}
            minimo={1}
            maximo={MESES_COMO_MUCHO}
            unidad={MESES}
            alCambiar={(meses) => {
              alCambiar({
                ...b,
                escalones: b.escalones.map((e, i) => (i === suyos.cual ? { ...e, meses } : e)),
              });
            }}
          />
        </span>
      )}
      {b.igual && (
        <span className="max-[1100px]:row-start-2">
          <Casilla
            nombre={`${que.nombre}, ${cuando.toLowerCase()}`}
            valor={menos.pro}
            maximo={100}
            salto={PASO_DEL_DESCUENTO}
            unidad="%"
            alCambiar={(n) => {
              poner(conOtroPorcentaje(menos, 'todos', n));
            }}
          />
        </span>
      )}
      <span className="max-[1100px]:col-span-3 max-[1100px]:row-start-3">
        <LosPlanes
          menos={menos}
          igual={b.igual}
          enLaTabla
          que={que}
          de={`${que.nombre}, ${cuando.toLowerCase()}`}
          alCambiar={poner}
        />
      </span>
      {suyos !== null && b.escalones.length > 1 ? (
        <button
          type="button"
          aria-label={`Quitar: ${cuando}`}
          onClick={() => {
            alCambiar(sinEseEscalon(b, suyos.cual));
          }}
          className="grid size-[44px] place-items-center rounded-medio text-texto-suave hover:bg-mal-suave hover:text-mal max-[1100px]:col-start-3 max-[1100px]:row-start-1"
        >
          <IconoCerrar size={20} />
        </button>
      ) : (
        <span className="max-[1100px]:hidden" />
      )}
    </li>
  );

  return (
    <>
      <div className="flex flex-col items-start gap-[10px]">
        <div className="w-full rounded-grande border border-borde bg-fondo">
          <div
            aria-hidden
            className={clases(
              'hidden items-center border-b border-borde text-secundario font-semibold text-texto-suave min-[1101px]:grid',
              enElMovil,
              columnas,
            )}
          >
            <span>Cuándo</span>
            <span>Dura</span>
            {b.igual && <span>{que.nombre}</span>}
            <span className="grid grid-cols-4 gap-e2 text-center">
              {PLANES_CON_OFERTA.map((p) => (
                <span key={p}>{elPlan(p).nombre}</span>
              ))}
            </span>
            <span />
          </div>
          <ol>
            {filas.map((f) =>
              fila(
                String(f.cual),
                elTramoEnLetra(f),
                f.menos,
                (menos) => {
                  alCambiar({
                    ...b,
                    escalones: b.escalones.map((e, i) => (i === f.cual ? { ...e, menos } : e)),
                  });
                },
                f,
              ),
            )}
            {fila(
              'resto',
              elTramoEnLetra({ de: desde, a: null }),
              b.resto,
              (resto) => {
                alCambiar({ ...b, resto });
              },
              null,
            )}
          </ol>
        </div>
        {cabenMas ? (
          <button
            type="button"
            onClick={() => {
              alCambiar(unEscalonMas(b));
            }}
            className="inline-flex min-h-toque items-center gap-e2 font-semibold text-[var(--tinta-naranja)] hover:underline"
          >
            <IconoAnadir size={20} />
            Añadir un escalón
          </button>
        ) : (
          <p className="text-secundario text-texto-suave">
            Son {ESCALONES_COMO_MUCHO} escalones, el máximo.
          </p>
        )}
      </div>
      <DistintoEnCadaPlan borrador={b} alCambiar={alCambiar} que={que} />
    </>
  );
}

export function CuantosDias({ borrador: b, alCambiar }: DelBorrador) {
  return (
    <Casilla
      nombre="Cuántos días gratis"
      valor={b.dias}
      minimo={1}
      maximo={DIAS_GRATIS_COMO_MUCHO}
      unidad={['día', 'días']}
      alCambiar={(dias) => {
        alCambiar({ ...b, dias });
      }}
    />
  );
}

/** El descuento con unos días gratis delante. */
export function DiasGratisAntes({ borrador: b, alCambiar }: DelBorrador) {
  return (
    <div className="flex flex-col items-start gap-[18px] border-t border-borde pt-[20px] [&>:first-child]:w-full">
      <ConInterruptor
        titulo="Añadir días gratis antes"
        nota="Primero prueba sin pagar, y después empieza el descuento."
        puesto={b.dias !== null}
        alCambiar={(si) => {
          alCambiar({ ...b, dias: si ? 15 : null });
        }}
      />
      {b.dias !== null && <CuantosDias borrador={b} alCambiar={alCambiar} />}
    </div>
  );
}
