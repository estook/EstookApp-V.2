import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Boton, Hoja, PastillaQueSeElige, clases } from '@estook/ui';
import {
  IconoBuscar,
  IconoCamara,
  IconoFlechaDerecha,
  IconoFotos,
  IconoHecho,
} from '@estook/iconos';
import { laMarcaDeLaBebida, lasDeLaFamilia } from './lasMarcas.ts';
import {
  LAS_FOTOS,
  elNombreDeLaFoto,
  esDeMarca,
  laFotoDeLaMarca,
  lasFotosQueSalen,
  lasQueSeParecen,
  lasSeccionesEnOrden,
  type FotoNuestra,
  type SeccionDeFotos,
} from './nuestrasFotos.ts';
import { laDireccionDeLaFoto } from './traerLaFoto.ts';

/** Lo que se sabe del plato, para ofrecerle las que le van. */
export interface ParaQueFoto {
  readonly nombre: string;
  readonly esBebida: boolean;
  /** El producto del almacén que se vende tal cual: la caña no dice su marca, pero su barril sí. */
  readonly delAlmacen: string | null;
  /** El local vende en Uber Eats, que no siempre acepta un logo como foto. */
  readonly vendeEnUber: boolean;
}

type Paso =
  /** Lo de comer: la tuya, o una de las nuestras. */
  | { readonly que: 'elige' }
  /** Estook la ha encontrado: la marca de la bebida, en grande (la maqueta, escena 2). */
  | { readonly que: 'encontrada' }
  /** Todas, por secciones. */
  | { readonly que: 'todas' };

/**
 * **La foto de un plato o de una bebida** (0199, punto 24; la maqueta «las-bebidas-de-marca», escena 2,
 * y Richi, 19-dic: «un botón que sea nuestras fotos a la hora de subir, así pueden elegir»).
 *
 *   · **Una bebida de marca**: Estook la encuentra por su nombre o por el almacén, y dice por qué.
 *   · **Una bebida que no dice su marca**: se pregunta de cuál es, con las de la maqueta a la vista.
 *   · **Un plato**: «Tu foto» o «Nuestras fotos», y las que se le parecen, a un toque.
 *   · **Nuestras fotos**: por secciones y con buscador.
 *
 * Nada se pone solo: siempre se elige y se toca «Usar esta foto». Y siempre se puede poner la tuya.
 */
export function ElegirLaFoto({
  para,
  directoATodas = false,
  subiendo,
  error,
  alUsar,
  alPonerLaSuya,
  alCerrar,
}: {
  readonly para: ParaQueFoto;
  /** Se llega desde «Elige de nuestras fotos»: ya tiene una y se quiere otra. */
  readonly directoATodas?: boolean;
  readonly subiendo: boolean;
  readonly error?: ReactNode;
  readonly alUsar: (id: string) => void;
  readonly alPonerLaSuya: () => void;
  readonly alCerrar: () => void;
}) {
  const propuesta = useMemo(() => laMarcaDeLaBebida(para), [para]);
  const parecidas = useMemo(() => lasQueSeParecen(para), [para]);
  const primero: Paso = {
    que:
      propuesta !== null && propuesta.marca !== null
        ? 'encontrada'
        : directoATodas || para.esBebida
          ? 'todas'
          : 'elige',
  };
  const laPropuesta =
    propuesta === null || propuesta.marca === null ? null : laFotoDeLaMarca(propuesta.marca.id);
  const [paso, setPaso] = useState<Paso>(primero);
  const [elegida, setElegida] = useState<string | null>(laPropuesta);

  const conLogo = elegida !== null && esDeMarca(elegida);
  const laSuya = (
    <Boton
      tono="secundario"
      ancho
      icono={<IconoCamara size={18} />}
      disabled={subiendo}
      onClick={alPonerLaSuya}
    >
      Hacer o elegir otra foto
    </Boton>
  );
  const usarla = (
    <Boton
      tono="principal"
      ancho
      icono={<IconoHecho size={18} />}
      disabled={elegida === null}
      cargando={subiendo}
      textoCargando="Poniendo la foto"
      onClick={() => {
        if (elegida !== null) alUsar(elegida);
      }}
    >
      Usar esta foto
    </Boton>
  );
  const verTodas = () => {
    setPaso({ que: 'todas' });
  };

  if (paso.que === 'encontrada' && propuesta !== null && elegida !== null) {
    const otras = lasDeLaFamilia(propuesta.familia).filter(
      (m) => laFotoDeLaMarca(m.id) !== elegida,
    );
    return (
      <Hoja
        abierta
        ajustada
        alCerrar={alCerrar}
        titulo={`Foto de ${para.nombre}`}
        pie={
          <div className="flex flex-col gap-e2">
            {usarla}
            {laSuya}
          </div>
        }
      >
        <div className="flex flex-col gap-e4 pt-e4">
          {error}
          <div className="flex flex-col items-center gap-e3 text-center">
            <Cuadro id={elegida} lado={148} />
            <div>
              <p className="text-seccion font-bold">{elNombreDeLaFoto(elegida)}</p>
              <p className="text-secundario text-texto-suave">
                {elegida !== laPropuesta
                  ? 'La has elegido tú'
                  : propuesta.porque === 'nombre'
                    ? 'Encontrada por su nombre'
                    : `Encontrada por tu almacén: ${para.delAlmacen ?? ''}`}
              </p>
              <AvisoDelLogo conUber={para.vendeEnUber} />
            </div>
          </div>
          {otras.length > 0 && (
            <section aria-label={`Otras de ${propuesta.familia}`}>
              <h3 className="mb-e2 text-secundario font-bold">Otras de {propuesta.familia}</h3>
              <div className="flex flex-wrap gap-e3">
                {otras.map((m) => (
                  <Foto
                    key={m.id}
                    id={laFotoDeLaMarca(m.id)}
                    nombre={m.nombre}
                    puesta={false}
                    ancho={84}
                    alElegir={() => {
                      setElegida(laFotoDeLaMarca(m.id));
                    }}
                  />
                ))}
              </div>
            </section>
          )}
          <button
            type="button"
            onClick={verTodas}
            className="flex min-h-toque items-center justify-center gap-e2 self-center text-secundario font-bold text-naranja-en-oscuro"
          >
            <IconoFotos size={18} />
            Ver nuestras fotos
          </button>
        </div>
      </Hoja>
    );
  }

  if (paso.que === 'elige') {
    return (
      <Hoja
        abierta
        ajustada
        alCerrar={alCerrar}
        titulo={`Foto de ${para.nombre}`}
        {...(elegida === null
          ? {}
          : {
              pie: (
                <div className="flex flex-col gap-e2">
                  <p className="text-center text-secundario text-texto-suave">{ES_DE_EJEMPLO}</p>
                  {usarla}
                </div>
              ),
            })}
      >
        <div className="flex flex-col gap-e4 pt-e4 pb-e2">
          {error}
          <div className="grid gap-e3 sm:grid-cols-2">
            <Camino
              icono={<IconoCamara size={22} />}
              titulo="Tu foto"
              frase="Hazla ahora o elige una tuya"
              disabled={subiendo}
              alPulsar={alPonerLaSuya}
            />
            <Camino
              destacado
              icono={<IconoFotos size={22} />}
              titulo="Nuestras fotos"
              frase={`${String(LAS_FOTOS.length)} fotos de comida y bebidas`}
              disabled={subiendo}
              alPulsar={verTodas}
            />
          </div>
          {parecidas.length > 0 && (
            <section aria-label="Se parecen a tu plato">
              <h3 className="mb-e2 text-secundario font-bold">Se parecen a tu plato</h3>
              <div className="grid grid-cols-3 gap-e3">
                {parecidas.map((f) => (
                  <Foto
                    key={f.id}
                    id={f.id}
                    nombre={f.nombre}
                    puesta={elegida === f.id}
                    alElegir={() => {
                      setElegida(f.id);
                    }}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      </Hoja>
    );
  }

  return (
    <LaGaleria
      para={para}
      elegida={elegida}
      alElegir={setElegida}
      error={error}
      familia={propuesta?.marca === null ? propuesta.familia : null}
      alCerrar={alCerrar}
      {...(primero.que === 'todas'
        ? {}
        : {
            alVolver: () => {
              setElegida(laPropuesta);
              setPaso(primero);
            },
          })}
      pie={
        <div className="flex flex-col gap-e2">
          {elegida !== null && (
            <p className="text-center text-secundario text-texto-suave">
              {conLogo ? <AvisoDelLogo conUber={para.vendeEnUber} /> : ES_DE_EJEMPLO}
            </p>
          )}
          {usarla}
          {laSuya}
        </div>
      }
    />
  );
}

const ES_DE_EJEMPLO = 'Es una foto de ejemplo: elige la que más se parezca a lo que sirves.';

/** Lo que es un logo: ni tu vaso, ni siempre del gusto de Uber (lo investigado, F9). */
function AvisoDelLogo({ conUber }: { readonly conUber: boolean }) {
  return (
    <span className="block text-secundario text-texto-suave">
      Es su logo, no una foto de tu vaso.
      {conUber && ' Uber Eats puede no aceptarlo: allí va mejor una foto de la botella.'}
    </span>
  );
}

/** Todas las fotos: las secciones en pastillas y el buscador, que mira en todas. */
function LaGaleria({
  para,
  elegida,
  alElegir,
  familia,
  error,
  pie,
  alCerrar,
  alVolver,
}: {
  readonly para: ParaQueFoto;
  readonly elegida: string | null;
  readonly alElegir: (id: string) => void;
  /** Se sabe de quién es, pero no cuál («Fanta» a secas): las suyas, primero. */
  readonly familia: string | null;
  readonly error?: ReactNode;
  readonly pie: ReactNode;
  readonly alCerrar: () => void;
  readonly alVolver?: () => void;
}) {
  const [busca, setBusca] = useState('');
  const [seccion, setSeccion] = useState<SeccionDeFotos>(() =>
    familia !== null
      ? 'Marcas'
      : (lasQueSeParecen(para)[0]?.seccion ?? (para.esBebida ? 'Marcas' : 'Entrantes')),
  );
  const buscando = busca.trim() !== '';
  const secciones = useRef<HTMLElement>(null);
  useEffect(() => {
    // La puesta, a la vista: en el móvil no caben las once.
    secciones.current
      ?.querySelector('[aria-pressed="true"]')
      ?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, [seccion, buscando]);
  const salen = lasFotosQueSalen({ seccion, busca, familia });
  const laMarca = para.esBebida && seccion === 'Marcas' && !buscando;

  return (
    <Hoja
      abierta
      amplia
      alCerrar={alCerrar}
      titulo={alVolver === undefined ? `Foto de ${para.nombre}` : 'Nuestras fotos'}
      pie={pie}
      {...(alVolver === undefined ? {} : { alVolver })}
    >
      <div className="sticky top-0 z-10 -mx-e4 flex flex-col gap-e3 bg-superficie px-e4 pt-e4 pb-e3">
        {error}
        {laMarca && (
          <div>
            <p className="text-cuerpo font-bold">¿De qué marca es?</p>
            <p className="text-secundario text-texto-suave">
              Elige la que sirves.
              {/* Al elegir una, lo dice el pie: aquí sobraría. */}
              {elegida === null && ' Es su logo, no una foto de tu vaso.'}
            </p>
          </div>
        )}
        <label className="flex h-12 items-center gap-e2 rounded-redondo border border-borde bg-superficie px-e4 focus-within:border-borde-fuerte focus-within:[box-shadow:var(--sombra-tarjeta)]">
          <span aria-hidden className="shrink-0 text-texto-tenue">
            <IconoBuscar size={18} />
          </span>
          <input
            type="search"
            aria-label="Buscar una foto"
            placeholder="Pizza, chuletón, Coca-Cola…"
            value={busca}
            onChange={(evento) => {
              setBusca(evento.currentTarget.value);
            }}
            className="h-full min-w-0 flex-1 bg-transparent text-cuerpo outline-none placeholder:text-texto-tenue"
          />
        </label>
        {!buscando && (
          <nav
            ref={secciones}
            aria-label="Secciones de fotos"
            className="-mx-e4 flex gap-e2 overflow-x-auto px-e4 [scrollbar-width:none]"
          >
            {lasSeccionesEnOrden(para.esBebida).map((s) => (
              <PastillaQueSeElige
                key={s}
                puesta={s === seccion}
                alPulsar={() => {
                  setSeccion(s);
                }}
              >
                {s}
              </PastillaQueSeElige>
            ))}
          </nav>
        )}
      </div>
      {salen.length === 0 ? (
        <p className="py-e5 text-center text-cuerpo text-texto-suave">
          De eso no tenemos foto. Prueba con otra palabra, o pon la tuya.
        </p>
      ) : (
        <div className="grid grid-cols-3 gap-e3 pt-e1 sm:grid-cols-4 md:grid-cols-5">
          {salen.map((f) => (
            <Foto
              key={f.id}
              id={f.id}
              nombre={f.nombre}
              puesta={elegida === f.id}
              alElegir={() => {
                alElegir(f.id);
              }}
            />
          ))}
        </div>
      )}
    </Hoja>
  );
}

/** Una foto que se elige, con su nombre debajo. */
function Foto({
  id,
  nombre,
  puesta,
  ancho,
  alElegir,
}: {
  readonly id: FotoNuestra['id'];
  readonly nombre: string;
  readonly puesta: boolean;
  readonly ancho?: number;
  readonly alElegir: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={puesta}
      onClick={alElegir}
      style={ancho === undefined ? undefined : { width: ancho }}
      className="flex min-w-0 flex-col items-stretch gap-e1 self-start text-center text-etiqueta leading-tight font-semibold"
    >
      <span
        className={clases(
          'relative block aspect-square overflow-hidden rounded-grande border bg-fondo',
          puesta ? 'border-naranja ring-3 ring-naranja' : 'border-borde',
        )}
      >
        <img
          src={laDireccionDeLaFoto(id, 'mini')}
          alt=""
          loading="lazy"
          decoding="async"
          className="size-full object-cover"
        />
        {puesta && (
          <span
            aria-hidden
            className="absolute right-[5px] bottom-[5px] grid size-6 place-items-center rounded-redondo bg-naranja text-sobre-naranja"
          >
            <IconoHecho size={15} strokeWidth={3} />
          </span>
        )}
      </span>
      {nombre}
    </button>
  );
}

/** La elegida, en grande. */
function Cuadro({ id, lado }: { readonly id: string; readonly lado: number }) {
  return (
    <img
      src={laDireccionDeLaFoto(id, 'grande')}
      alt={elNombreDeLaFoto(id)}
      width={lado}
      height={lado}
      className="rounded-[24px] border border-borde object-cover shadow-s3"
      style={{ width: lado, height: lado }}
    />
  );
}

function Camino({
  icono,
  titulo,
  frase,
  destacado = false,
  disabled,
  alPulsar,
}: {
  readonly icono: ReactNode;
  readonly titulo: string;
  readonly frase: string;
  readonly destacado?: boolean;
  readonly disabled: boolean;
  readonly alPulsar: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={alPulsar}
      className={clases(
        'flex min-h-[4.5rem] items-center gap-e3 rounded-mayor border-[1.5px] p-e3 text-left transition-colors duration-rapido disabled:opacity-55',
        destacado
          ? 'border-naranja bg-naranja-suave hover:brightness-[0.98]'
          : 'border-borde-fuerte bg-superficie hover:bg-fondo',
      )}
    >
      <span
        aria-hidden
        className={clases(
          'grid size-11 shrink-0 place-items-center rounded-grande',
          destacado ? 'bg-naranja text-sobre-naranja' : 'bg-fondo text-texto',
        )}
      >
        {icono}
      </span>
      <span className="flex min-w-0 flex-1 flex-col leading-tight">
        <b className="text-cuerpo font-bold">{titulo}</b>
        <span className="text-secundario text-texto-suave">{frase}</span>
      </span>
      <IconoFlechaDerecha size={18} className="shrink-0 text-texto-tenue" />
    </button>
  );
}
