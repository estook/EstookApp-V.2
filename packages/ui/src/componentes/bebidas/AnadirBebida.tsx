import { useState, type ReactNode } from 'react';
import {
  NOMBRE_DEL_ALERGENO,
  TOPES_DE_LA_DOSIS,
  elNombreDeLaRacion,
  elTipoDeLaBebida,
  elTipoDeSerieQueToca,
  laCategoriaQueSeProponeParaLaBebida,
  lasRacionesQueSeProponen,
  type Alergeno,
  type Centimos,
  type UnidadDeUso,
} from '@estook/dominio';
import {
  IconoAlmacen,
  IconoCafe,
  IconoCerveza,
  IconoCoctel,
  IconoFlechaDerecha,
  IconoReloj,
  IconoVino,
} from '@estook/iconos';
import { ErrorEnCristiano, type ErrorDeLaApi } from '../Aviso.tsx';
import { Boton } from '../Boton.tsx';
import { CAJA, CampoMoneda } from '../Campo.tsx';
import { Cargando } from '../Cargando.tsx';
import { Hoja } from '../Hoja.tsx';
import { clases } from '../../clases.ts';
import { usarLectura, type ClienteDeFacturas } from '../../ganchos/usarLectura.ts';
import { comoEuros, elColorDelTipo } from './laCartaDeBebidas.ts';
import {
  elCosteDeLaCantidad,
  elPrecioDicho,
  laCuenta,
  laMediaDeLosRefrescos,
  laUnidadDeLaRacion,
  type CosteDeUno,
  type LasBebidasParaAnadir,
  type PrecioDelAlmacen,
} from './paraAnadir.ts';
import {
  Elegido,
  ElegirDelAlmacen,
  Etiqueta,
  LaCuentaDelCoste,
  Pastilla,
  PrecioEnCadaCanal,
  ElPie,
  Segmentado,
  elNumero,
  losPreciosEscritos,
  type CaminoDeLaBebida,
  type ParaLosCaminos,
  type VistaDelCamino,
} from './piezas.tsx';
import { usarLosCafes, usarTuBebida } from './Elaborada.tsx';

/**
 * **Añadir bebida, por tres caminos** (0190, la parte 3; 0185, 5.3; la maqueta «Las bebidas en su
 * sitio», escenas 2 a 5). **La misma en Estook y en Estook TPV**: Carta › Bebidas y Ajustes del TPV ›
 * Productos › Bebidas (lo que antes era «Monta tus bebidas»).
 *
 *   1. **Del almacén**: el producto y su ración (la caña, el botellín, el agua). Lo que no está se da
 *      de alta en el mismo paso.
 *   2. **Combinado**: la botella, la dosis de la casa, el precio y con qué se pide. El coste es el
 *      entero: la dosis más lo que cuesta de media el refresco. En el TPV sale el «¿Con qué?», que
 *      resta del almacén el refresco elegido.
 *   3. **Elaborada**: los cafés sin escandallos (el kilo de café, el litro de leche y la dosis), las
 *      infusiones; y «Crea la tuya», para el batido o la limonada.
 *
 * Cada bebida es un plato de la carta con su escandallo, y va a la página de su tipo.
 */

export function AnadirBebida({
  cliente,
  seccion = null,
  empezarEn = 'caminos',
  alCerrar,
  alAnadida,
}: {
  readonly cliente: ClienteDeFacturas;
  /** «Añadir aquí» (0190, 8.9): la bebida va a ese tipo, no al suyo de serie. */
  readonly seccion?: { readonly id: string; readonly saleAlFinal: boolean } | null;
  /** «Del almacén» desde el «⋯» o desde la carta vacía: directo a ese camino. */
  readonly empezarEn?: CaminoDeLaBebida;
  readonly alCerrar: () => void;
  /** Lo que se hace al añadir: volver a leer la carta (y en la caja, la botonera). */
  readonly alAnadida: () => Promise<void> | void;
}) {
  const lectura = usarLectura(
    () => cliente.consultar<LasBebidasParaAnadir>('las_bebidas_para_anadir'),
    'las_bebidas_para_anadir',
  );
  const [camino, setCamino] = useState<CaminoDeLaBebida>(empezarEn);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);

  const comun: ParaLosCaminos = {
    datos: lectura.datos,
    seccion,
    guardando,
    irA: (otro) => {
      setError(null);
      setCamino(otro);
    },
    guardar: async (comando, entrada) => {
      setGuardando(true);
      setError(null);
      const respuesta = await cliente.ejecutar(comando, {
        ...entrada,
        ...(seccion === null ? {} : { seccion_id: seccion.id }),
      });
      setGuardando(false);
      if (!respuesta.ok) {
        setError(respuesta.error);
        return;
      }
      await alAnadida();
      alCerrar();
    },
  };
  // Los cuatro, siempre: cada uno guarda lo suyo mientras se va y se vuelve.
  const delAlmacen = usarDelAlmacen(comun);
  const combinado = usarCombinado(comun);
  const cafes = usarLosCafes(comun);
  const tuya = usarTuBebida(comun);

  const vista: VistaDelCamino =
    lectura.datos === undefined
      ? {
          titulo: 'Añadir bebida',
          contenido:
            lectura.error === null ? (
              <Cargando que="lo que hay en el almacén" />
            ) : (
              <ErrorEnCristiano error={lectura.error} />
            ),
          pie: undefined,
        }
      : camino === 'almacen'
        ? delAlmacen
        : camino === 'combinado'
          ? combinado
          : camino === 'cafes'
            ? cafes
            : camino === 'tuya'
              ? tuya
              : {
                  titulo: 'Añadir bebida',
                  contenido: <LosTresCaminos datos={lectura.datos} alElegir={comun.irA} />,
                  pie: undefined,
                };
  const atras: CaminoDeLaBebida | null =
    camino === 'caminos' || camino === empezarEn ? null : camino === 'tuya' ? 'cafes' : 'caminos';

  return (
    <Hoja
      abierta
      alCerrar={alCerrar}
      titulo={vista.titulo}
      pie={vista.pie}
      {...(atras === null
        ? {}
        : {
            alVolver: () => {
              comun.irA(atras);
            },
          })}
    >
      <div className="flex flex-col gap-[14px] pt-e3">
        {error !== null && <ErrorEnCristiano error={error} />}
        {vista.contenido}
      </div>
    </Hoja>
  );
}

// ═══ ¿Cómo se sirve? ═════════════════════════════════════════════════════════════

const DEGRADADO = {
  almacen: 'linear-gradient(145deg, #2db7d6, #0b6c86)',
  combinado: 'linear-gradient(145deg, #a07cf0, #5a2fc0)',
  elaborada: 'linear-gradient(145deg, #b47a4e, #5e361b)',
} as const;

function LosTresCaminos({
  datos,
  alElegir,
}: {
  readonly datos: LasBebidasParaAnadir;
  readonly alElegir: (camino: CaminoDeLaBebida) => void;
}) {
  if (!datos.puede.anadir) {
    return (
      <p className="text-secundario text-texto-suave">
        Añadir bebidas escribe en la carta y en Escandallos: lo hace quien puede cambiar las dos.
      </p>
    );
  }
  return (
    <>
      <p className="m-0 text-[14px] text-texto-suave">¿Cómo se sirve?</p>
      <Camino
        degradado={DEGRADADO.almacen}
        icono={<IconoAlmacen size={26} />}
        titulo="Del almacén"
        frase="Se sirve de un producto que ya tienes: una botella, una lata, un barril."
        ejemplos={['Caña', 'Copa de vino', 'Botellín', 'Agua']}
        alPulsar={() => {
          alElegir('almacen');
        }}
      />
      <Camino
        degradado={DEGRADADO.combinado}
        icono={<IconoCoctel size={26} />}
        titulo="Combinado"
        frase="Una botella con la dosis de la casa y el refresco que elija el cliente."
        ejemplos={['Ron con cola', 'Gin-tonic', 'Vermut']}
        {...(datos.puede.combinado
          ? {
              alPulsar: () => {
                alElegir('combinado');
              },
            }
          : { porQueNo: 'El «¿Con qué?» del TPV lo monta quien ajusta Estook TPV.' })}
      />
      <Camino
        degradado={DEGRADADO.elaborada}
        icono={<IconoCafe size={26} />}
        titulo="Elaborada"
        frase="Se prepara con varias cosas: café, leche, fruta, sirope."
        ejemplos={['Cafés', 'Infusiones', 'Batidos', 'Limonada']}
        alPulsar={() => {
          alElegir('cafes');
        }}
      />
      <p className="mx-[2px] mt-e1 mb-0 text-secundario text-texto-suave">
        ¿No está en el almacén? Se da de alta en el mismo paso, y desde entonces se descuenta al
        vender.
      </p>
    </>
  );
}

function Camino({
  degradado,
  icono,
  titulo,
  frase,
  ejemplos,
  alPulsar,
  porQueNo,
}: {
  readonly degradado: string;
  readonly icono: ReactNode;
  readonly titulo: string;
  readonly frase: string;
  readonly ejemplos: readonly string[];
  readonly alPulsar?: () => void;
  readonly porQueNo?: string;
}) {
  return (
    <button
      type="button"
      disabled={alPulsar === undefined}
      onClick={alPulsar}
      className="grid grid-cols-[56px_minmax(0,1fr)_24px] items-center gap-e4 rounded-[20px] border-[1.5px] border-borde bg-superficie px-[18px] py-e4 text-left hover:border-borde-fuerte disabled:cursor-not-allowed disabled:opacity-60"
    >
      <span
        aria-hidden
        className="grid size-14 place-items-center rounded-[17px] text-white"
        style={{ background: degradado }}
      >
        {icono}
      </span>
      <span className="min-w-0">
        <b className="block text-[17px] leading-tight">{titulo}</b>
        <span className="mt-[3px] mb-e2 block text-[13.5px] leading-snug text-texto-suave">
          {porQueNo ?? frase}
        </span>
        <span className="flex flex-wrap gap-[6px]">
          {ejemplos.map((e) => (
            <span
              key={e}
              className="rounded-redondo bg-fondo px-[9px] py-[3px] text-[12px] font-semibold text-texto-suave"
            >
              {e}
            </span>
          ))}
        </span>
      </span>
      <IconoFlechaDerecha size={22} aria-hidden className="text-texto-tenue" />
    </button>
  );
}

// ═══ 1 · Del almacén ═══════════════════════════════════════════════════════════

/** Cómo viene lo que se da de alta: el barril, la botella, la lata. */
const COMO_VIENE = [
  { clave: 'barril', texto: 'Barril 30 l', ml: 30_000 },
  { clave: 'botella70', texto: 'Botella 70 cl', ml: 700 },
  { clave: 'botella75', texto: 'Botella 75 cl', ml: 750 },
  { clave: 'botella1', texto: 'Botella 1 l', ml: 1000 },
  { clave: 'unidad', texto: 'Lata o botellín', ml: null },
] as const;

type ComoViene = (typeof COMO_VIENE)[number]['clave'];

/** Lo que se va a servir, del almacén o recién escrito, con lo que hace falta para la hoja. */
interface LoQueSeSirve {
  readonly nombre: string;
  readonly debajo: string;
  readonly costeDeUno: CosteDeUno;
  readonly raciones: readonly {
    readonly nombre: string;
    readonly racion: string;
    readonly cantidad: number;
    readonly unidad: UnidadDeUso;
    readonly platoId: string | null;
  }[];
  readonly unidad: 'ml' | 'g' | 'ud';
  readonly precio: PrecioDelAlmacen | null;
  readonly alergenos: readonly string[];
  readonly conAlcohol: boolean;
  readonly saleAlFinal: boolean;
  readonly cerveza: boolean;
}

const debajoDe = (precio: PrecioDelAlmacen | null, categoria: string | null) =>
  [precio === null ? null : elPrecioDicho(precio, (c) => comoEuros(c)), categoria]
    .filter((x) => x !== null)
    .join(' · ') || 'Sin precio en el almacén';

function usarDelAlmacen(comun: ParaLosCaminos): VistaDelCamino {
  const { datos } = comun;
  const [elegido, setElegido] = useState<string | null>(null);
  const [nuevo, setNuevo] = useState<{
    nombre: string;
    como: ComoViene;
    precio: Centimos | null;
  } | null>(null);
  const [racion, setRacion] = useState<number | 'otra'>(0);
  const [otra, setOtra] = useState('');
  const [nombre, setNombre] = useState<string | null>(null);
  const [precio, setPrecio] = useState<Centimos | null>(null);
  const [verCanales, setVerCanales] = useState(false);
  const [precios, setPrecios] = useState<Record<string, Centimos | null>>({});

  const delAlmacen = datos?.delAlmacen.find((p) => p.productoId === elegido);
  const sirve: LoQueSeSirve | null =
    delAlmacen !== undefined
      ? {
          nombre: delAlmacen.nombre,
          debajo: debajoDe(delAlmacen.precio, delAlmacen.categoria),
          costeDeUno: delAlmacen.costeDeUno,
          raciones: delAlmacen.raciones,
          unidad: laUnidadDeLaRacion(delAlmacen.unidad),
          precio: delAlmacen.precio,
          alergenos: delAlmacen.alergenos,
          conAlcohol: delAlmacen.conAlcohol,
          saleAlFinal: comun.seccion?.saleAlFinal ?? delAlmacen.tipo?.saleAlFinal ?? false,
          cerveza: /cervez/i.test(delAlmacen.categoria ?? ''),
        }
      : nuevo !== null
        ? loQueSeDaDeAlta(nuevo, datos?.dosis.copaDeVinoMl, comun.seccion)
        : null;

  const laRacion =
    sirve === null
      ? null
      : racion === 'otra'
        ? (() => {
            const cantidad = elNumero(otra);
            return cantidad === null || cantidad <= 0
              ? null
              : {
                  nombre: sirve.nombre,
                  racion: 'Otra',
                  cantidad,
                  unidad: sirve.unidad,
                  platoId: null,
                };
          })()
        : (sirve.raciones[racion] ?? sirve.raciones[0] ?? null);
  const elNombre = nombre ?? laRacion?.nombre ?? sirve?.nombre ?? '';
  const coste =
    sirve === null || laRacion === null
      ? null
      : elCosteDeLaCantidad(sirve.costeDeUno, laRacion.cantidad, laRacion.unidad);
  const yaSeVende = laRacion?.platoId !== null && laRacion?.platoId !== undefined;

  function empezarDeNuevo() {
    setElegido(null);
    setNuevo(null);
    setRacion(0);
    setOtra('');
    setNombre(null);
  }

  const titulo = 'Del almacén';
  if (datos === undefined) return { titulo, contenido: null, pie: undefined };

  const contenido =
    sirve === null ? (
      <div>
        <Etiqueta>¿De qué producto?</Etiqueta>
        <ElegirDelAlmacen
          etiqueta="¿De qué producto?"
          cosas={datos.delAlmacen.map((p) => ({
            id: p.productoId,
            nombre: p.nombre,
            debajo: debajoDe(p.precio, p.categoria),
          }))}
          vacio="Aún no hay bebidas en el almacén: escribe su nombre y se da de alta aquí."
          alElegir={(id) => {
            setElegido(id);
            setRacion(0);
            setNombre(null);
          }}
          {...(datos.puede.altaEnElAlmacen
            ? {
                alDarDeAlta: (escrito: string) => {
                  setNuevo({ nombre: escrito, como: 'unidad', precio: null });
                  setRacion(0);
                  setNombre(null);
                },
              }
            : {})}
        />
      </div>
    ) : (
      <>
        <div>
          <Etiqueta>¿De qué producto?</Etiqueta>
          <Elegido
            icono={sirve.cerveza ? <IconoCerveza size={20} /> : <IconoAlmacen size={20} />}
            color={
              sirve.conAlcohol ? elColorDelTipo('bebida_alcoholica') : 'var(--color-app-servicio)'
            }
            nombre={sirve.nombre}
            debajo={nuevo === null ? sirve.debajo : 'Nuevo en el almacén: se da de alta al guardar'}
            alCambiar={empezarDeNuevo}
          />
        </div>
        {nuevo !== null && (
          <div className="grid gap-e3 rounded-[18px] border-[1.5px] border-naranja bg-naranja/5 px-e4 py-e3">
            <div>
              <Etiqueta>Cómo viene</Etiqueta>
              <div className="flex flex-wrap gap-e2">
                {COMO_VIENE.map((c) => (
                  <Pastilla
                    key={c.clave}
                    puesta={nuevo.como === c.clave}
                    alPulsar={() => {
                      setNuevo({ ...nuevo, como: c.clave });
                      setRacion(0);
                      setNombre(null);
                    }}
                  >
                    {c.texto}
                  </Pastilla>
                ))}
              </div>
            </div>
            <CampoMoneda
              etiqueta={
                nuevo.como === 'unidad'
                  ? 'Lo que te cuesta cada una'
                  : 'Lo que te cuesta cada envase'
              }
              valor={nuevo.precio}
              alCambiar={(valor) => {
                setNuevo({ ...nuevo, precio: valor });
              }}
            />
          </div>
        )}
        <div>
          <Etiqueta>Ración</Etiqueta>
          <div className="flex flex-wrap gap-e2">
            {sirve.raciones.map((r, i) => (
              <Pastilla
                key={`${r.racion}-${String(r.cantidad)}`}
                puesta={racion === i}
                alPulsar={() => {
                  setRacion(i);
                  setNombre(null);
                }}
              >
                {r.racion === 'Entera'
                  ? 'Entera'
                  : `${r.racion} · ${String(r.cantidad)} ${r.unidad}`}
              </Pastilla>
            ))}
            <Pastilla
              puesta={racion === 'otra'}
              alPulsar={() => {
                setRacion('otra');
              }}
            >
              Otra
            </Pastilla>
          </div>
          {racion === 'otra' && (
            <div className="mt-e2 flex items-center gap-e2">
              <input
                aria-label={`La ración, en ${sirve.unidad}`}
                inputMode="decimal"
                value={otra}
                placeholder={sirve.unidad === 'ud' ? '1' : '250'}
                className={clases(CAJA, 'max-w-[8rem]')}
                onChange={(e) => {
                  setOtra(e.target.value);
                }}
              />
              <span className="text-secundario font-semibold text-texto-suave">{sirve.unidad}</span>
            </div>
          )}
          {yaSeVende && (
            <p className="mt-e2 text-secundario text-texto-suave">
              Esta ración ya se vende en tu carta: se cambia en ella.
            </p>
          )}
        </div>
        <div className="grid grid-cols-1 gap-e3 sm:grid-cols-2">
          <div>
            <Etiqueta htmlFor="nombre-de-la-bebida">Nombre</Etiqueta>
            <input
              id="nombre-de-la-bebida"
              value={elNombre}
              maxLength={120}
              className={CAJA}
              onChange={(e) => {
                setNombre(e.target.value);
              }}
            />
          </div>
          <CampoMoneda etiqueta="Precio en sala" valor={precio} alCambiar={setPrecio} />
        </div>
        {datos.puede.verCostes && coste !== null && laRacion !== null && (
          <LaCuentaDelCoste
            lineas={[
              {
                texto:
                  sirve.precio === null
                    ? `Coste · ${String(laRacion.cantidad)} ${laRacion.unidad}`
                    : `Coste · ${String(laRacion.cantidad)} ${laRacion.unidad} a ${elPrecioDicho(sirve.precio, (c) => comoEuros(c))}`,
                milesimas: coste,
              },
            ]}
            cuenta={laCuenta(precio, datos.ivaEnElLocal, coste)}
          />
        )}
        <YaPuesto sirve={sirve} />
        {verCanales && (
          <PrecioEnCadaCanal
            canales={datos.canales}
            precios={precios}
            enSala={precio}
            alCambiar={(canal, valor) => {
              setPrecios({ ...precios, [canal]: valor });
            }}
          />
        )}
      </>
    );

  const sePuede =
    sirve !== null &&
    laRacion !== null &&
    !yaSeVende &&
    precio !== null &&
    elNombre.trim() !== '' &&
    (nuevo === null || nuevo.precio !== null);
  const pie =
    sirve === null ? undefined : (
      <ElPie
        canales={datos.canales.length > 0}
        verCanales={verCanales}
        alVerCanales={() => {
          setVerCanales(!verCanales);
        }}
      >
        <Boton
          tono="principal"
          disabled={!sePuede}
          cargando={comun.guardando}
          textoCargando="Guardando"
          onClick={() => {
            if (!sePuede) return;
            const queViene = nuevo === null ? null : COMO_VIENE.find((c) => c.clave === nuevo.como);
            const escritos = losPreciosEscritos(precios);
            void comun.guardar('anadir_del_almacen', {
              ...(nuevo === null || queViene === undefined || queViene === null
                ? { producto_id: elegido }
                : {
                    nuevo: {
                      nombre: nuevo.nombre,
                      contenido_ml: queViene.ml,
                      formato: queViene.texto,
                      precio_centimos: nuevo.precio,
                    },
                  }),
              cantidad: laRacion.cantidad,
              unidad: laRacion.unidad,
              nombre: elNombre.trim(),
              precio_centimos: precio,
              ...(escritos === undefined ? {} : { precios: escritos }),
            });
          }}
        >
          Guardar bebida
        </Boton>
      </ElPie>
    );
  return { titulo, contenido, pie };
}

/** Lo que se da de alta en el mismo paso, con lo que el nombre propone (0185, 1 · 3). */
function loQueSeDaDeAlta(
  nuevo: { readonly nombre: string; readonly como: ComoViene; readonly precio: Centimos | null },
  copaDeVinoMl: number | undefined,
  seccion: ParaLosCaminos['seccion'],
): LoQueSeSirve {
  const viene = COMO_VIENE.find((c) => c.clave === nuevo.como) ?? COMO_VIENE[4];
  const categoria = laCategoriaQueSeProponeParaLaBebida(nuevo.nombre);
  const producto = {
    nombre: nuevo.nombre,
    unidad: viene.ml === null ? ('ud' as const) : ('ml' as const),
    categoria,
    contenido: viene.ml === null ? null : { cantidad: viene.ml, unidad: 'ml' as const },
  };
  const raciones = lasRacionesQueSeProponen(producto, copaDeVinoMl);
  const tipo = elTipoDeLaBebida(producto);
  // Lo que cuesta un mililitro (o una unidad), en milésimas: el envase entre lo que trae.
  const deUno =
    nuevo.precio === null
      ? null
      : viene.ml === null
        ? nuevo.precio * 1000
        : (nuevo.precio * 1000) / viene.ml;
  return {
    nombre: nuevo.nombre,
    debajo: categoria ?? 'Nuevo',
    costeDeUno: {
      ml: viene.ml === null ? null : deUno,
      g: null,
      ud: viene.ml === null ? deUno : null,
    },
    raciones: raciones.map((r) => ({
      nombre: elNombreDeLaRacion(nuevo.nombre, r, raciones.length),
      racion: r.nombre,
      cantidad: r.cantidad,
      unidad: r.unidad,
      platoId: null,
    })),
    unidad: viene.ml === null ? 'ud' : 'ml',
    precio: null,
    alergenos: [],
    conAlcohol:
      categoria === 'Cervezas' ||
      categoria === 'Vinos y cava' ||
      categoria === 'Licores y destilados',
    saleAlFinal: seccion?.saleAlFinal ?? elTipoDeSerieQueToca(tipo)?.saleAlFinal ?? false,
    cerveza: tipo === 'cerveza',
  };
}

/** «Ya puesto, del almacén y de su tipo»: con alcohol, sus alérgenos y cuándo sale (la maqueta). */
function YaPuesto({ sirve }: { readonly sirve: LoQueSeSirve }) {
  const alcohol = elColorDelTipo('bebida_alcoholica');
  return (
    <div>
      <Etiqueta>Ya puesto, del almacén y de su tipo</Etiqueta>
      <div className="flex flex-wrap gap-e2">
        {sirve.conAlcohol && (
          <span
            className="inline-flex h-7 items-center gap-[6px] rounded-redondo px-e3 text-[12.5px] font-bold"
            style={{
              color: alcohol,
              background: `color-mix(in srgb, ${alcohol} 13%, transparent)`,
            }}
          >
            <IconoVino size={14} aria-hidden />
            Con alcohol
          </span>
        )}
        {sirve.alergenos.map((a) => (
          <span
            key={a}
            className="inline-flex h-7 items-center rounded-redondo bg-atencion-suave px-e3 text-[12.5px] font-bold text-texto"
          >
            {a in NOMBRE_DEL_ALERGENO ? NOMBRE_DEL_ALERGENO[a as Alergeno] : a}
          </span>
        ))}
        <span className="inline-flex h-7 items-center gap-[6px] rounded-redondo bg-fondo px-e3 text-[12.5px] font-bold text-texto-suave">
          <IconoReloj size={14} aria-hidden />
          Barra · {sirve.saleAlFinal ? 'al final' : 'con la comida'}
        </span>
      </div>
    </div>
  );
}

// ═══ 2 · Combinado ═══════════════════════════════════════════════════════════════

function usarCombinado(comun: ParaLosCaminos): VistaDelCamino {
  const { datos } = comun;
  const [botellaId, setBotellaId] = useState<string | null>(null);
  const [dosis, setDosis] = useState<'casa' | 'otra'>('casa');
  const [otra, setOtra] = useState('');
  const [precio, setPrecio] = useState<Centimos | null>(null);
  /** Nulo: los de siempre, todos los refrescos del almacén. */
  const [conQue, setConQue] = useState<ReadonlySet<string> | null>(null);
  const [soloConHielo, setSoloConHielo] = useState(false);
  const [verCanales, setVerCanales] = useState(false);
  const [precios, setPrecios] = useState<Record<string, Centimos | null>>({});

  const titulo = 'Combinado';
  if (datos === undefined) return { titulo, contenido: null, pie: undefined };

  const botella = datos.botellas.find((b) => b.productoId === botellaId);
  const elegidos = conQue ?? new Set(datos.refrescos.map((r) => r.productoId));
  const otraMl = elNumero(otra);
  const ml =
    dosis === 'casa'
      ? datos.dosis.copaMl
      : otraMl !== null &&
          otraMl >= TOPES_DE_LA_DOSIS.minimoMl &&
          otraMl <= TOPES_DE_LA_DOSIS.maximoMl &&
          Number.isInteger(otraMl)
        ? otraMl
        : null;
  const costeDeLaDosis =
    botella === undefined || ml === null ? null : elCosteDeLaCantidad(botella.costeDeUno, ml, 'ml');
  const deMedia = laMediaDeLosRefrescos(datos.refrescos, elegidos);
  const coste = costeDeLaDosis === null || deMedia === null ? null : costeDeLaDosis + deMedia;
  const corto = botella?.nombre ?? '';

  const contenido =
    botella === undefined ? (
      <div>
        <Etiqueta>La botella</Etiqueta>
        <ElegirDelAlmacen
          etiqueta="La botella"
          cosas={datos.botellas.map((b) => ({
            id: b.productoId,
            nombre: b.nombre,
            debajo: debajoDe(b.precio, b.categoria),
          }))}
          vacio="Aún no hay botellas en el almacén: el ron, la ginebra o el vermut se dan de alta en Almacén."
          alElegir={setBotellaId}
        />
      </div>
    ) : (
      <>
        <div>
          <Etiqueta>La botella</Etiqueta>
          <Elegido
            icono={<IconoCoctel size={20} />}
            color={elColorDelTipo('bebida_alcoholica')}
            nombre={botella.nombre}
            debajo={debajoDe(botella.precio, botella.categoria)}
            alCambiar={() => {
              setBotellaId(null);
            }}
          />
        </div>
        <div className="grid grid-cols-1 gap-e3 sm:grid-cols-2">
          <div>
            <Etiqueta>Dosis</Etiqueta>
            <Segmentado
              etiqueta="Dosis"
              valor={dosis}
              opciones={[
                { valor: 'casa', texto: `${String(datos.dosis.copaMl)} ml · la de la casa` },
                { valor: 'otra', texto: 'Otra' },
              ]}
              alElegir={setDosis}
            />
            {dosis === 'otra' && (
              <div className="mt-e2 flex items-center gap-e2">
                <input
                  aria-label="La dosis, en mililitros"
                  inputMode="numeric"
                  value={otra}
                  placeholder="60"
                  className={clases(CAJA, 'max-w-[7rem]')}
                  onChange={(e) => {
                    setOtra(e.target.value);
                  }}
                />
                <span className="text-secundario font-semibold text-texto-suave">ml</span>
              </div>
            )}
          </div>
          <CampoMoneda etiqueta="Precio en sala" valor={precio} alCambiar={setPrecio} />
        </div>
        <div>
          <Etiqueta>Con qué se pide · lo elige el cliente en el TPV</Etiqueta>
          <div className="flex flex-wrap gap-e2">
            {datos.refrescos.map((r) => (
              <Pastilla
                key={r.productoId}
                conMarca
                puesta={elegidos.has(r.productoId)}
                alPulsar={() => {
                  const otros = new Set(elegidos);
                  if (otros.has(r.productoId)) otros.delete(r.productoId);
                  else otros.add(r.productoId);
                  setConQue(otros);
                }}
              >
                {r.nombre}
              </Pastilla>
            ))}
            <Pastilla
              conMarca
              puesta={soloConHielo}
              alPulsar={() => {
                setSoloConHielo(!soloConHielo);
              }}
            >
              Solo, con hielo
            </Pastilla>
          </div>
          {datos.refrescos.length === 0 && (
            <p className="mt-e2 text-secundario text-texto-suave">
              Aún no hay refrescos por unidades en el almacén: se dan de alta en Almacén.
            </p>
          )}
        </div>
        {datos.puede.verCostes && costeDeLaDosis !== null && ml !== null && (
          <LaCuentaDelCoste
            lineas={[
              { texto: `${corto} · ${String(ml)} ml`, milesimas: costeDeLaDosis },
              ...(elegidos.size > 0 && deMedia !== null
                ? [{ texto: 'Refresco · lo que cuesta de media', milesimas: deMedia }]
                : []),
            ]}
            {...(elegidos.size > 0 ? { suma: 'Coste de la copa' } : {})}
            cuenta={laCuenta(precio, datos.ivaEnElLocal, coste)}
          />
        )}
        {ml !== null && (
          <p className="m-0 text-secundario text-texto-suave">
            Al venderla, el almacén resta {ml} ml de {corto}
            {elegidos.size > 0 ? ' y una unidad del refresco que elija el cliente.' : '.'}
          </p>
        )}
        {verCanales && (
          <PrecioEnCadaCanal
            canales={datos.canales}
            precios={precios}
            enSala={precio}
            alCambiar={(canal, valor) => {
              setPrecios({ ...precios, [canal]: valor });
            }}
          />
        )}
      </>
    );

  const refrescos = datos.refrescos
    .filter((r) => elegidos.has(r.productoId))
    .map((r) => r.productoId);
  const sePuede =
    botella !== undefined &&
    ml !== null &&
    precio !== null &&
    (refrescos.length > 0 || soloConHielo);
  const pie =
    botella === undefined ? undefined : (
      <ElPie
        canales={datos.canales.length > 0}
        verCanales={verCanales}
        alVerCanales={() => {
          setVerCanales(!verCanales);
        }}
      >
        <Boton
          tono="principal"
          disabled={!sePuede}
          cargando={comun.guardando}
          textoCargando="Guardando"
          onClick={() => {
            if (!sePuede) return;
            const escritos = losPreciosEscritos(precios);
            // **La copa se llama como su botella** («Brugal Añejo»): el refresco lo dice el «¿Con
            // qué?» en el ticket. Se cambia en su ficha.
            void comun.guardar('anadir_combinado', {
              producto_id: botella.productoId,
              ...(dosis === 'otra' ? { dosis_ml: ml } : {}),
              nombre: botella.nombre,
              precio_centimos: precio,
              refrescos,
              solo_con_hielo: soloConHielo,
              ...(escritos === undefined ? {} : { precios: escritos }),
            });
          }}
        >
          Guardar bebida
        </Boton>
      </ElPie>
    );
  return { titulo, contenido, pie };
}
