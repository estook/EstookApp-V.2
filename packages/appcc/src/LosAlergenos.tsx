import { useState, type ReactNode } from 'react';
import {
  ALERGENOS,
  COLOR_DEL_ALERGENO,
  enSuOrden,
  esAlergeno,
  NOMBRE_CORTO_DEL_ALERGENO,
  type Alergeno,
} from '@estook/dominio';
import { Cargando, clases, ErrorEnCristiano, EstadoVacio } from '@estook/ui';
import { ICONO_DEL_ALERGENO, IconoBuscar, IconoHecho } from '@estook/iconos';
import type { LosAlergenosDelLocal, PlatoConSusAlergenos } from './contrato.ts';
import {
  BotonDelAppcc,
  Elegible,
  FilaDelControl,
  Heroe,
  MosaicoDelControl,
  Nota,
  PantallaDeUnTiron,
  Porque,
  TarjetaDeFilas,
} from './piezas.tsx';
import { CaraDe, usarHacerEnElAppcc, usarLeer } from './puerta.tsx';

/**
 * Los alérgenos (0236, lámina 8; 0238): **los mismos que la Carta y los Escandallos**. Lo que se añade aquí es
 * quién los ha revisado y cuándo, y las trazas. Un plato que cambia de ficha vuelve a pedir que se mire.
 */

const llano = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

/** Lleno, lo lleva. Con la raya discontinua, puede tener trazas. */
export function Disco({
  alergeno,
  traza = false,
  lado = 30,
}: {
  readonly alergeno: Alergeno;
  readonly traza?: boolean;
  readonly lado?: number;
}) {
  const Icono = ICONO_DEL_ALERGENO[alergeno];
  const color = COLOR_DEL_ALERGENO[alergeno];
  return (
    <span
      aria-hidden
      className={clases(
        'inline-grid shrink-0 place-items-center rounded-redondo',
        traza ? 'border-2 border-dashed bg-superficie' : 'text-white',
      )}
      style={{
        width: lado,
        height: lado,
        ...(traza
          ? { borderColor: color, color: `color-mix(in srgb, ${color} 82%, var(--color-texto))` }
          : { background: color }),
      }}
    >
      {Icono !== undefined && <Icono size={Math.trunc(lado * 0.6)} />}
    </span>
  );
}

const alDia = (p: PlatoConSusAlergenos) => p.revisado !== null && p.cambios.length === 0;

const enTexto = (dia: string) =>
  new Date(`${dia}T12:00:00Z`).toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  });

export function LosAlergenos({
  botones,
  alPonerlosEnLaFicha,
}: {
  /** El cartel y la hoja en PDF: solo en Gestión, donde se pueden descargar. */
  readonly botones?: ReactNode;
  /** Ir a la ficha del plato, si se puede. */
  readonly alPonerlosEnLaFicha?: (platoId: string) => void;
}) {
  const lectura = usarLeer<LosAlergenosDelLocal>('appcc_los_alergenos');
  const [busca, setBusca] = useState('');
  const [revisando, setRevisando] = useState<readonly PlatoConSusAlergenos[] | null>(null);
  const datos = lectura.data;
  if (datos === undefined) {
    return lectura.isError ? (
      <EstadoVacio
        titulo="No se han podido leer los alérgenos"
        frase="Están también en la Carta."
        dibujo="perdido"
        accion={
          <BotonDelAppcc
            onClick={() => {
              void lectura.refetch();
            }}
          >
            Volver a intentarlo
          </BotonDelAppcc>
        }
      />
    ) : (
      <Cargando que="los alérgenos" />
    );
  }
  const { platos, ultima, puedeRevisar } = datos;
  if (platos.length === 0) {
    return (
      <div className="flex flex-col items-center gap-[14px] px-[20px] py-[60px] text-center">
        <MosaicoDelControl tipo="alergeno" tamano={76} />
        <h2 className="text-[1.375rem] font-extrabold">Aún no hay platos</h2>
        <p className="max-w-[22rem] text-texto-suave">
          Los alérgenos salen de la Carta y de los Escandallos. Al poner un plato, sale aquí.
        </p>
      </div>
    );
  }
  const porRevisar = platos.filter((p) => !alDia(p));
  const salen = platos.filter(
    (p) => busca.trim() === '' || llano(p.nombre).includes(llano(busca.trim())),
  );
  const cuantos = (n: number) => `${String(n)} ${n === 1 ? 'plato' : 'platos'}`;

  return (
    <div className="flex flex-col gap-[14px]">
      <Heroe
        tono={porRevisar.length === 0 ? 'toca' : 'atento'}
        titulo={
          <span className="flex flex-wrap items-center gap-[14px]">
            {porRevisar.length === 0 && ultima !== null && (
              <CaraDe nombre={ultima.quien ?? '·'} personaId={ultima.personaId} tamano={44} />
            )}
            <span className="min-w-0 flex-1 basis-[200px]">
              <span className="block text-[1.25rem] leading-tight">
                {porRevisar.length === 0
                  ? `${cuantos(platos.length)} al día`
                  : `${cuantos(porRevisar.length)} por revisar`}
              </span>
              <span className="mt-[2px] block text-[0.90625rem] font-medium tracking-normal text-white/90">
                {porRevisar.length === 0 && ultima !== null
                  ? `Revisado ${ultima.quien === null ? '' : `por ${ultima.quien} `}el ${enTexto(ultima.dia)}, a las ${ultima.hora}`
                  : `${String(platos.length - porRevisar.length)} de ${String(platos.length)} al día`}
              </span>
            </span>
            {botones !== undefined && (
              <span className="flex flex-wrap gap-[10px] text-[0.9375rem] tracking-normal">
                {botones}
              </span>
            )}
          </span>
        }
      >
        {porRevisar.length > 1 && puedeRevisar ? (
          <BotonDelAppcc
            alto
            icono={<IconoHecho size={26} />}
            onClick={() => {
              setRevisando(porRevisar);
            }}
          >
            Revisar los {porRevisar.length}
          </BotonDelAppcc>
        ) : undefined}
      </Heroe>

      {porRevisar.length === 1 && porRevisar[0] !== undefined && (
        <TarjetaDeFilas resaltada>
          <PorRevisar
            plato={porRevisar[0]}
            puede={puedeRevisar}
            alRevisar={(p) => {
              setRevisando([p]);
            }}
          />
        </TarjetaDeFilas>
      )}

      <div className="flex flex-wrap items-center justify-between gap-[12px]">
        <div className="flex flex-wrap items-center gap-[18px] text-[0.90625rem] font-semibold max-lg:hidden">
          <span className="flex items-center gap-[8px]">
            <Disco alergeno="gluten" lado={26} /> Lo lleva
          </span>
          <span className="flex items-center gap-[8px]">
            <Disco alergeno="gluten" traza lado={26} /> Puede contener trazas
          </span>
        </div>
        <label className="flex min-h-toque flex-1 items-center gap-[10px] rounded-redondo border border-borde-fuerte/60 bg-superficie px-[16px] lg:max-w-[260px]">
          <IconoBuscar size={19} className="shrink-0 text-texto-suave" />
          <input
            aria-label="Buscar un plato"
            placeholder="Buscar un plato"
            value={busca}
            onChange={(e) => {
              setBusca(e.currentTarget.value);
            }}
            className="min-w-0 flex-1 bg-transparent text-cuerpo outline-none"
          />
        </label>
      </div>

      {salen.length === 0 ? (
        <Nota>Ningún plato se llama así.</Nota>
      ) : (
        <>
          <LaTabla
            platos={salen}
            puede={puedeRevisar}
            alRevisar={(p) => {
              setRevisando([p]);
            }}
          />
          <ul className="flex flex-col gap-[14px] lg:hidden">
            {salen.map((p) => (
              <li
                key={p.id}
                className="rounded-[20px] border border-borde bg-superficie p-[16px] [box-shadow:var(--sombra-tarjeta)]"
              >
                <span className="flex items-start justify-between gap-[10px]">
                  <h3 className="text-[1.0625rem] font-bold leading-tight">{p.nombre}</h3>
                  {puedeRevisar && (
                    <button
                      type="button"
                      aria-label={`Revisar ${p.nombre}`}
                      onClick={() => {
                        setRevisando([p]);
                      }}
                      className="-my-[10px] min-h-toque shrink-0 px-[4px] text-[0.875rem] font-bold underline underline-offset-4"
                    >
                      {alDia(p) ? 'Trazas' : 'Revisar'}
                    </button>
                  )}
                </span>
                <LosDeUnPlato plato={p} />
              </li>
            ))}
          </ul>
        </>
      )}

      <Porque titulo="De dónde salen">
        <span>
          De la ficha de cada plato en Escandallos y de la Carta. Para cambiarlos, se cambian allí.
          Las trazas son voluntarias: se ponen cuando de verdad puede haberlas.
        </span>
      </Porque>

      {revisando !== null && (
        <Revisar
          platos={revisando}
          alCerrar={() => {
            setRevisando(null);
          }}
          {...(alPonerlosEnLaFicha === undefined ? {} : { alPonerlosEnLaFicha })}
        />
      )}
    </div>
  );
}

function PorRevisar({
  plato: p,
  puede,
  alRevisar,
}: {
  readonly plato: PlatoConSusAlergenos;
  readonly puede: boolean;
  readonly alRevisar: (p: PlatoConSusAlergenos) => void;
}) {
  return (
    <FilaDelControl
      tipo="alergeno"
      titulo={`${p.nombre}: falta revisarlo`}
      debajo={p.cambios.length === 0 ? 'Aún no lo ha revisado nadie' : p.cambios.join('. ')}
      aLaDerecha={
        puede ? (
          <BotonDelAppcc
            tono="blanco"
            onClick={() => {
              alRevisar(p);
            }}
          >
            Revisar
          </BotonDelAppcc>
        ) : undefined
      }
    />
  );
}

/** Lo que lleva un plato y sus trazas, con su nombre: para contestar en la mesa. */
function LosDeUnPlato({ plato: p }: { readonly plato: PlatoConSusAlergenos }) {
  const lista = (cuales: readonly string[], traza: boolean) => (
    <ul className="flex flex-wrap gap-x-[14px] gap-y-[8px]">
      {enSuOrden(cuales)
        .filter(esAlergeno)
        .map((a) => (
          <li key={a} className="flex items-center gap-[7px] text-[0.90625rem] font-semibold">
            <Disco alergeno={a} traza={traza} />
            {NOMBRE_CORTO_DEL_ALERGENO[a]}
          </li>
        ))}
    </ul>
  );
  return (
    <div className="mt-[10px] flex flex-col gap-[10px]">
      {p.alergenos.length === 0 ? (
        <p className="text-[0.90625rem] text-texto-suave">
          {alDia(p) ? 'Sin alérgenos de los 14.' : 'Ninguno puesto en su ficha.'}
        </p>
      ) : (
        lista(p.alergenos, false)
      )}
      {p.trazas.length > 0 && (
        <div className="flex flex-col gap-[8px] border-t border-borde pt-[10px]">
          <small className="text-[0.84375rem] font-semibold text-texto-suave">
            Puede contener trazas de
          </small>
          {lista(p.trazas, true)}
        </div>
      )}
      {!alDia(p) && (
        <p className="text-[0.84375rem] font-semibold text-atencion">
          {p.cambios.length === 0 ? 'Sin revisar' : `Falta revisarlo: ${p.cambios.join('. ')}`}
        </p>
      )}
    </div>
  );
}

/** En el ordenador: los platos por los catorce. */
function LaTabla({
  platos,
  puede,
  alRevisar,
}: {
  readonly platos: readonly PlatoConSusAlergenos[];
  readonly puede: boolean;
  readonly alRevisar: (p: PlatoConSusAlergenos) => void;
}) {
  return (
    <div className="overflow-x-auto rounded-[20px] border border-borde bg-superficie px-[6px] pb-[6px] [box-shadow:var(--sombra-tarjeta)] max-lg:hidden">
      <table className="w-full border-collapse text-[0.90625rem]">
        <thead>
          <tr>
            <th scope="col" className="px-[10px] pb-[8px] text-left align-bottom">
              Plato
            </th>
            {ALERGENOS.map((a) => {
              const Icono = ICONO_DEL_ALERGENO[a];
              return (
                <th key={a} scope="col" className="w-[52px] px-0 pb-[8px] pt-[12px] align-bottom">
                  <span className="mx-auto flex h-[118px] w-[24px] flex-col items-center justify-between">
                    <span
                      aria-hidden
                      style={{
                        color: `color-mix(in srgb, ${COLOR_DEL_ALERGENO[a]} 80%, var(--color-texto))`,
                      }}
                    >
                      {Icono !== undefined && <Icono size={22} />}
                    </span>
                    <span className="whitespace-nowrap text-[0.78125rem] font-bold [writing-mode:vertical-rl] rotate-180">
                      {a === 'frutos_de_cascara' ? 'F. de cáscara' : NOMBRE_CORTO_DEL_ALERGENO[a]}
                    </span>
                  </span>
                </th>
              );
            })}
            {puede && (
              <th scope="col" className="w-[90px]">
                <span className="sr-only">Revisar</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {platos.map((p, i) => (
            <tr key={p.id} className={i % 2 === 0 ? 'bg-fondo/70' : undefined}>
              <th
                scope="row"
                className="rounded-l-[12px] px-[10px] py-[8px] text-left font-bold leading-tight"
              >
                {p.nombre}
                {!alDia(p) && (
                  <small className="block text-[0.78125rem] font-semibold text-atencion">
                    Sin revisar
                  </small>
                )}
              </th>
              {ALERGENOS.map((a) => {
                const lleva = p.alergenos.includes(a);
                const traza = p.trazas.includes(a);
                return (
                  <td key={a} className="py-[7px] text-center">
                    {lleva || traza ? (
                      <>
                        <Disco alergeno={a} traza={!lleva} />
                        <span className="sr-only">
                          {lleva ? 'Lo lleva' : 'Puede contener trazas'}
                        </span>
                      </>
                    ) : (
                      <span className="mx-auto block size-[5px] rounded-redondo bg-borde-fuerte/60">
                        <span className="sr-only">No</span>
                      </span>
                    )}
                  </td>
                );
              })}
              {puede && (
                <td className="rounded-r-[12px] pr-[8px] text-right">
                  <button
                    type="button"
                    aria-label={`Revisar ${p.nombre}`}
                    onClick={() => {
                      alRevisar(p);
                    }}
                    className="min-h-toque px-[6px] text-[0.84375rem] font-bold underline-offset-4 hover:underline"
                  >
                    {alDia(p) ? 'Trazas' : 'Revisar'}
                  </button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Uno a uno: lo que lleva se mira y las trazas se ponen. Queda el nombre de quien lo revisa. */
function Revisar({
  platos,
  alCerrar,
  alPonerlosEnLaFicha,
}: {
  readonly platos: readonly PlatoConSusAlergenos[];
  readonly alCerrar: () => void;
  readonly alPonerlosEnLaFicha?: (platoId: string) => void;
}) {
  const { hacer, haciendo, error } = usarHacerEnElAppcc();
  const [cual, setCual] = useState(0);
  const [trazas, setTrazas] = useState<readonly string[]>(platos[0]?.trazas ?? []);
  const p = platos[cual];
  if (p === undefined) return null;
  const nombres = enSuOrden(p.alergenos).filter(esAlergeno);

  function seguir() {
    const siguiente = platos[cual + 1];
    if (siguiente === undefined) {
      alCerrar();
      return;
    }
    setCual(cual + 1);
    setTrazas(siguiente.trazas);
  }

  return (
    <PantallaDeUnTiron
      nombre="Revisar los alérgenos"
      paso={[cual + 1, platos.length]}
      titulo={p.nombre}
      guia={
        p.cambios.length === 0 ? '¿Es lo que lleva?' : `${p.cambios.join('. ')}. ¿Es lo que lleva?`
      }
      alCerrar={alCerrar}
      pie={
        <>
          <BotonDelAppcc
            alto
            tono="verde"
            icono={<IconoHecho size={26} />}
            cargando={haciendo}
            onClick={() => {
              void (async () => {
                const hecho = await hacer(
                  'revisar_los_alergenos',
                  { platos: [{ plato_id: p.id, trazas }] },
                  `APPCC · Alérgenos de ${p.nombre}`,
                );
                if (hecho !== null) seguir();
              })();
            }}
          >
            {platos.length > cual + 1 ? 'Es correcto, siguiente' : 'Es correcto'}
          </BotonDelAppcc>
          {alPonerlosEnLaFicha !== undefined && (
            <BotonDelAppcc
              medio
              tono="blanco"
              onClick={() => {
                alPonerlosEnLaFicha(p.id);
              }}
            >
              No es correcto: ir a su ficha
            </BotonDelAppcc>
          )}
        </>
      }
    >
      {error !== null && <ErrorEnCristiano error={error} />}
      {nombres.length === 0 ? (
        <Nota tono={p.lleva === 0 ? 'ambar' : 'gris'}>
          {p.lleva === 0
            ? 'No tiene ficha en Escandallos ni alérgenos puestos en la Carta. Si lleva alguno, hay que ponerlo.'
            : 'Con lo que dice su ficha, no lleva ninguno de los 14.'}
        </Nota>
      ) : (
        <ul className="grid grid-cols-2 gap-[10px] rounded-[20px] border border-borde bg-superficie p-[14px]">
          {nombres.map((a) => (
            <li key={a} className="flex items-center gap-[9px] text-[0.9375rem] font-bold">
              <Disco alergeno={a} lado={34} />
              {NOMBRE_CORTO_DEL_ALERGENO[a]}
            </li>
          ))}
        </ul>
      )}
      <h3 className="text-[1rem] font-extrabold">¿Puede tener trazas de algo más?</h3>
      <div role="group" aria-label="Trazas" className="grid grid-cols-2 gap-[8px]">
        {ALERGENOS.filter((a) => !p.alergenos.includes(a)).map((a) => (
          <Elegible
            key={a}
            varias
            chica
            icono={<Disco alergeno={a} traza lado={28} />}
            elegida={trazas.includes(a)}
            titulo={NOMBRE_CORTO_DEL_ALERGENO[a]}
            alPulsar={() => {
              setTrazas(trazas.includes(a) ? trazas.filter((t) => t !== a) : [...trazas, a]);
            }}
          />
        ))}
      </div>
    </PantallaDeUnTiron>
  );
}
