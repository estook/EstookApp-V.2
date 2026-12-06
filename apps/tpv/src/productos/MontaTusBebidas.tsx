import { useMemo, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import {
  CAFES_DE_SERIE,
  centimos,
  comoSeLeeLaCantidad,
  comoSeVeElNombre,
  enEuros,
  resta,
  sinIva,
  type Centimos,
} from '@estook/dominio';
import {
  Aviso,
  Boton,
  Cargando,
  EL_ICONO,
  ErrorEnCristiano,
  Interruptor,
  Selector,
  aCentimos,
  filtrarPorParecido,
  laBaldosa,
} from '@estook/ui';
import { IconoBien, IconoBuscar, IconoCafe, IconoCerveza, IconoMas } from '@estook/iconos';
import type { BotonDeLaBotonera, LaBotonera, LasBebidasParaMontar } from '../datos/tipos.ts';
import { FalloDeLaSala, usarAcciones } from '../ganchos/usarLaSala.ts';
import { euros } from '../logica/texto.ts';
import { irA } from '../navegar.ts';
import { usarSesion } from '../sesion/Sesion.tsx';

/**
 * **Monta tus bebidas** (T3 · 2 · 2, maquetas 1 a 3; 0106, 19 a 23): Ajustes del TPV ›
 * Productos › Monta tus bebidas. Tres pestañas:
 *
 *   · **Bebidas**: lo que hay en el almacén, agrupado por la página a la que va, con lo que se
 *     propone (la caña, la doble y la jarra; la copa de vino y la botella; la lata entera), lo
 *     que cuesta cada ración y su precio. Buscador, «Solo lo que falta» y «Mismo precio a todas»
 *   · **Copas**: las botellas, con la dosis de la casa (o la suya) y el «¿Con qué?» con los
 *     refrescos; y lo que te deja cada copa
 *   · **Cafés**: los de serie, que se encienden y llevan su precio
 *
 * Cada cosa que se pone es un plato de tu carta, con su botón y su escandallo.
 *
 * **Rehecha el 6-dic** (Richi: «no es nada intuitivo… una vez se meten al TPV no se pueden quitar
 * o editar»): de cristal, cada bebida en su fila con sus raciones en pastillas, y **lo que ya está
 * en el TPV, en verde con su precio: se toca y se cambia o se quita** (la misma hoja de Productos).
 * Lo que está en la carta pero no en el TPV se pone con un toque. El botón de poner, siempre
 * abajo a la vista.
 */

const CLAVE = ['bebidas_para_montar'];

/** El IVA de lo que se sirve en el local (0111, punto 11). */
const IVA_DE_LA_SALA = 0.1;

/** Las dosis que se eligen, de la casa o de una botella, con la que ya tiene si es otra. */
function lasDosis(laQueHay: number | null): { valor: string; texto: string }[] {
  const comunes = [20, 25, 30, 35, 40, 45, 50, 55, 60, 70, 80];
  const todas =
    laQueHay === null || comunes.includes(laQueHay)
      ? comunes
      : [...comunes, laQueHay].sort((a, b) => a - b);
  return todas.map((ml) => ({ valor: String(ml), texto: `${String(ml)} ml` }));
}

type Pestana = 'bebidas' | 'copas' | 'cafes';

/**
 * Lo que ya se vende: su botón del TPV si lo tiene (se toca y se cambia), o que está en la carta y
 * no en el TPV (se pone con un toque). Una API de antes no dice cuál es: entonces, solo que ya está.
 */
type LoQueYaEsta =
  | { readonly que: 'en_el_tpv'; readonly boton: BotonDeLaBotonera }
  | { readonly que: 'en_la_carta'; readonly platoId: string }
  | { readonly que: 'sin_saber' };

type ElQueYaEsta = (ya: boolean, platoId: string | null | undefined) => LoQueYaEsta | null;

export function MontaTusBebidas({
  botonera,
  alAbrirElBoton,
}: {
  /** La botonera, para saber qué está en el TPV y a qué precio. */
  readonly botonera: LaBotonera;
  /** Abre la hoja de ese producto, la de Productos: el precio, sus opciones y «Quitar del TPV». */
  readonly alAbrirElBoton: (platoId: string) => void;
}) {
  const { cliente } = usarSesion();
  const cache = useQueryClient();
  const ejecutar = usarAcciones();
  const [pestana, setPestana] = useState<Pestana>('bebidas');
  const [fallo, setFallo] = useState<ErrorDeLaApi | null>(null);
  const [hecho, setHecho] = useState<string | null>(null);
  const datos = useQuery({
    queryKey: CLAVE,
    queryFn: async () => {
      const respuesta = await cliente.consultar<LasBebidasParaMontar>('las_bebidas_para_montar');
      if (!respuesta.ok) throw new FalloDeLaSala(respuesta.error);
      return respuesta.datos;
    },
  });

  const elQueYaEsta = useMemo<ElQueYaEsta>(() => {
    const porPlato = new Map<string, BotonDeLaBotonera>();
    for (const p of botonera.paginas) for (const b of p.botones) porPlato.set(b.platoId, b);
    return (ya, platoId) => {
      if (!ya) return null;
      if (platoId === undefined || platoId === null) return { que: 'sin_saber' };
      const boton = porPlato.get(platoId);
      return boton === undefined ? { que: 'en_la_carta', platoId } : { que: 'en_el_tpv', boton };
    };
  }, [botonera]);

  // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters -- la forma de lo que vuelve la afirma quien llama, como en `ejecutar<T>`
  async function orden<T>(nombre: string, entrada: unknown, dice: (r: T) => string) {
    setFallo(null);
    setHecho(null);
    const r = await ejecutar<T>(nombre, entrada);
    if (!r.ok) {
      setFallo(r.error);
      return false;
    }
    await Promise.all([
      cache.invalidateQueries({ queryKey: CLAVE }),
      cache.invalidateQueries({ queryKey: ['botonera'] }),
      cache.invalidateQueries({ queryKey: ['carta_de_la_sala'] }),
      cache.invalidateQueries({ queryKey: ['grupos_de_opciones'] }),
    ]);
    // Después de poner la lista al día: que el «✓» no salga con lo puesto todavía a la vista.
    setHecho(dice(r.datos));
    return true;
  }

  const lasAcciones: AccionesDeLoQueYaEsta = {
    elQueYaEsta,
    alAbrir: alAbrirElBoton,
    alPonerloEnElTpv: (platoId) => {
      void orden('traer_de_la_carta', { plato_ids: [platoId] }, () => '✓ En el TPV');
    },
  };

  return (
    <div className="flex flex-col gap-e4">
      <div className="flex flex-wrap items-center gap-e3">
        <button
          type="button"
          onClick={() => {
            irA('ajustes/productos');
          }}
          className="relieve min-h-10 rounded-[12px] px-3 letra-[14px] font-bold text-texto-suave"
        >
          ‹ Productos
        </button>
        <h1 className="letra-[24px] font-extrabold tracking-[-0.015em]">Monta tus bebidas</h1>
      </div>
      <div
        role="radiogroup"
        aria-label="Qué se monta"
        className="vidrio flex w-fit max-w-full gap-1 overflow-x-auto rounded-2xl p-1 [scrollbar-width:none]"
      >
        {LAS_PESTANAS.map((p) => {
          const puesta = pestana === p.valor;
          return (
            <button
              key={p.valor}
              type="button"
              role="radio"
              aria-checked={puesta}
              onClick={() => {
                setPestana(p.valor);
                setHecho(null);
              }}
              className={[
                'flex h-11 shrink-0 items-center gap-2 rounded-xl pl-[6px] pr-4 letra-[15px] font-bold',
                puesta ? 'bg-texto text-fondo' : 'text-texto-suave',
              ].join(' ')}
            >
              <span
                aria-hidden
                className={`grid size-8 place-items-center rounded-[10px] ${laBaldosa(p.color)}`}
              >
                <p.Icono size={17} strokeWidth={2.2} />
              </span>
              {p.texto}
            </button>
          );
        })}
      </div>
      {fallo !== null && <ErrorEnCristiano error={fallo} />}
      {hecho !== null && (
        <p role="status" className="letra-[15px] font-bold text-bien">
          {hecho}
        </p>
      )}
      {datos.isLoading ? (
        <Cargando que="las bebidas de tu almacén" />
      ) : datos.error instanceof FalloDeLaSala ? (
        <ErrorEnCristiano error={datos.error.error} />
      ) : datos.data === undefined ? null : !datos.data.puedeMontarlas ? (
        <Aviso tono="atencion" titulo="Hace falta poder cambiar la carta y Escandallos">
          Montar las bebidas las pone en tu carta y en Escandallos: lo hace quien puede cambiar las
          dos.
        </Aviso>
      ) : pestana === 'bebidas' ? (
        <LasBebidas
          datos={datos.data}
          acciones={lasAcciones}
          alPoner={(bebidas) =>
            orden<{ puestas: number; yaEstaban: string[] }>('montar_bebidas', { bebidas }, (r) =>
              loQueSePuso(r.puestas, r.yaEstaban, 'bebida', 'bebidas'),
            )
          }
        />
      ) : pestana === 'copas' ? (
        <LasCopas
          datos={datos.data}
          acciones={lasAcciones}
          alCambiarLaDosis={(copa_ml) =>
            orden(
              'cambiar_las_dosis',
              { copa_ml },
              () => `La dosis de la casa, ${String(copa_ml)} ml`,
            )
          }
          alPoner={(entrada) =>
            orden<{ puestas: number; yaEstaban: string[] }>('montar_copas', entrada, (r) =>
              loQueSePuso(r.puestas, r.yaEstaban, 'copa', 'copas'),
            )
          }
        />
      ) : (
        <LosCafes
          datos={datos.data}
          acciones={lasAcciones}
          alPoner={(cafes) =>
            orden<{ puestos: number; yaEstaban: string[] }>('montar_cafes', { cafes }, (r) =>
              loQueSePuso(r.puestos, r.yaEstaban, 'café', 'cafés'),
            )
          }
        />
      )}
    </div>
  );
}

const LAS_PESTANAS = [
  {
    valor: 'bebidas',
    texto: 'Bebidas',
    Icono: IconoCerveza,
    color: comoSeVeElNombre('Cervezas').color,
  },
  {
    valor: 'copas',
    texto: 'Copas',
    Icono: EL_ICONO[comoSeVeElNombre('Copas').icono],
    color: comoSeVeElNombre('Copas').color,
  },
  { valor: 'cafes', texto: 'Cafés', Icono: IconoCafe, color: comoSeVeElNombre('Cafés').color },
] as const;

interface AccionesDeLoQueYaEsta {
  readonly elQueYaEsta: ElQueYaEsta;
  readonly alAbrir: (platoId: string) => void;
  readonly alPonerloEnElTpv: (platoId: string) => void;
}

function loQueSePuso(puestas: number, yaEstaban: readonly string[], una: string, varias: string) {
  const dicho = `${puestas === 1 ? `1 ${una}` : `${String(puestas)} ${varias}`} en el TPV`;
  return yaEstaban.length === 0 ? `✓ ${dicho}` : `✓ ${dicho}. Ya estaban: ${yaEstaban.join(', ')}`;
}

/** «cuesta 0,45 €»; o «sin precio en el almacén». */
function loQueCuesta(costeCentimos: number | null): string {
  return costeCentimos === null ? 'sin precio en el almacén' : `cuesta ${euros(costeCentimos)} €`;
}

// ═══ Las piezas de las tres pestañas ═════════════════════════════════════════

/**
 * **Una pastilla**: una ración, una botella o un café. Sin elegir, con su «+»; elegida, en
 * naranja con su ✓ (y al lado, su precio); ya en el TPV, en verde con su precio, y se toca para
 * cambiarla o quitarla; en la carta y no en el TPV, con su «Ponerlo en el TPV».
 */
function Pastilla({
  texto,
  elegida,
  ya,
  acciones,
  alElegir,
}: {
  readonly texto: string;
  readonly elegida: boolean;
  readonly ya: LoQueYaEsta | null;
  readonly acciones: AccionesDeLoQueYaEsta;
  readonly alElegir: () => void;
}) {
  if (ya?.que === 'en_el_tpv') {
    const { boton } = ya;
    return (
      <button
        type="button"
        aria-label={`${texto}: en el TPV${boton.precioCentimos === null ? '' : ` a ${euros(boton.precioCentimos)} €`}. Cambiar o quitar`}
        onClick={() => {
          acciones.alAbrir(boton.platoId);
        }}
        className="flex min-h-11 items-center gap-[7px] rounded-[13px] border border-bien/40 bg-[var(--bien-tinte)] px-3 letra-[14px] font-bold text-bien"
      >
        <IconoBien size={16} aria-hidden className="shrink-0" />
        {texto}
        <span className="tabular-nums text-texto">
          {boton.precioCentimos === null ? 'sin precio' : `${euros(boton.precioCentimos)} €`}
        </span>
      </button>
    );
  }
  if (ya?.que === 'en_la_carta') {
    return (
      <span className="flex min-h-11 items-center gap-2 rounded-[13px] border border-dashed border-[var(--linea-vidrio-fuerte)] pl-3 pr-[5px] letra-[14px] font-bold text-texto-suave">
        {texto} · en tu carta
        <button
          type="button"
          onClick={() => {
            acciones.alPonerloEnElTpv(ya.platoId);
          }}
          className="relieve-fuerte min-h-9 rounded-[10px] px-3 letra-[13px] font-bold text-texto"
        >
          Ponerlo en el TPV
        </button>
      </span>
    );
  }
  if (ya?.que === 'sin_saber') {
    return (
      <span className="flex min-h-11 items-center gap-[7px] rounded-[13px] bg-[var(--bien-tinte)] px-3 letra-[14px] font-bold text-bien">
        <IconoBien size={16} aria-hidden className="shrink-0" />
        {texto} · en el TPV
      </span>
    );
  }
  return (
    <button
      type="button"
      aria-pressed={elegida}
      onClick={alElegir}
      className={[
        'flex min-h-11 items-center gap-[7px] rounded-[13px] px-3 letra-[14px] font-bold',
        elegida ? 'elegido-naranja' : 'relieve-fuerte text-texto-suave',
      ].join(' ')}
    >
      {elegida ? (
        <IconoBien size={16} aria-hidden className="shrink-0" />
      ) : (
        <IconoMas size={16} aria-hidden className="shrink-0" />
      )}
      {texto}
    </button>
  );
}

/** El precio, pequeño y al lado de su pastilla: «Precio de Caña» para quien no ve. */
function CampoPrecio({
  etiqueta,
  valor,
  alCambiar,
}: {
  readonly etiqueta: string;
  readonly valor: Centimos | null;
  readonly alCambiar: (valor: Centimos | null) => void;
}) {
  // Como el CampoMoneda de siempre: lo tecleado manda mientras se escribe; al salir, el importe.
  const [tecleando, setTecleando] = useState<string | null>(null);
  return (
    <label className="relieve-fuerte flex h-11 w-[6.75rem] items-center gap-1 rounded-[13px] px-3 focus-within:outline focus-within:outline-2 focus-within:outline-naranja">
      <input
        aria-label={etiqueta}
        inputMode="decimal"
        placeholder="Precio"
        value={tecleando ?? (valor === null ? '' : enEuros(valor))}
        onChange={(e) => {
          setTecleando(e.target.value);
          alCambiar(aCentimos(e.target.value));
        }}
        onBlur={() => {
          setTecleando(null);
        }}
        className="min-w-0 flex-1 bg-transparent text-right letra-[15px] font-bold tabular-nums outline-none placeholder:font-semibold placeholder:text-texto-tenue"
      />
      <span aria-hidden className="letra-[14px] font-bold text-texto-suave">
        €
      </span>
    </label>
  );
}

/** Una fila: el nombre y, debajo, lo que cuesta; a la derecha, sus pastillas. */
function Fila({
  nombre,
  detalle,
  children,
}: {
  readonly nombre: string;
  readonly detalle?: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <div className="relieve flex flex-wrap items-center gap-x-e4 gap-y-2 rounded-[18px] px-e4 py-3">
      <div className="flex min-w-[10rem] flex-1 flex-col">
        <span className="[overflow-wrap:break-word] letra-[15px] font-extrabold">{nombre}</span>
        {detalle !== undefined && (
          <span className="letra-[12.5px] font-semibold text-texto-tenue">{detalle}</span>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}

/** Una sección, con el icono y el color de la página a la que va. */
function Seccion({
  titulo,
  nota,
  derecha,
  children,
}: {
  readonly titulo: string;
  readonly nota?: string;
  readonly derecha?: ReactNode;
  readonly children: ReactNode;
}) {
  const como = comoSeVeElNombre(titulo);
  const ElIcono = EL_ICONO[como.icono];
  return (
    <section aria-label={titulo} className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-x-e3 gap-y-2">
        <h2 className="flex items-center gap-[10px] letra-[17px] font-extrabold">
          <span
            aria-hidden
            className={`grid size-9 shrink-0 place-items-center rounded-[11px] ${laBaldosa(como.color)}`}
          >
            <ElIcono size={19} strokeWidth={2.2} />
          </span>
          {titulo}
        </h2>
        {nota !== undefined && (
          <span className="letra-[13px] font-semibold text-texto-tenue">{nota}</span>
        )}
        {derecha !== undefined && <div className="ml-auto">{derecha}</div>}
      </div>
      <div className="flex flex-col gap-2">{children}</div>
    </section>
  );
}

/** Abajo, siempre a la vista: lo que falta y el botón de poner. Firme: lo de detrás no se lee a través. */
function ElPie({ nota, children }: { readonly nota: string; readonly children: ReactNode }) {
  return (
    <div className="vidrio-firme sticky bottom-0 z-10 flex flex-wrap border border-[var(--linea-vidrio)] backdrop-blur-xl items-center justify-between gap-e3 rounded-[20px] px-e4 py-3">
      <span className="min-w-0 flex-1 basis-[16rem] letra-[13px] font-semibold text-texto-suave">
        {nota}
      </span>
      <div className="flex flex-wrap gap-e2">{children}</div>
    </div>
  );
}

// ═══ Las bebidas ═════════════════════════════════════════════════════════════

type Marcadas = Readonly<
  Record<string, { readonly puesta: boolean; readonly precio: Centimos | null }>
>;

const claveDe = (productoId: string, racion: string) => `${productoId}:${racion}`;

function LasBebidas({
  datos,
  acciones,
  alPoner,
}: {
  readonly datos: LasBebidasParaMontar;
  readonly acciones: AccionesDeLoQueYaEsta;
  readonly alPoner: (
    bebidas: readonly {
      producto_id: string;
      nombre: string;
      pagina: string;
      cantidad: number;
      unidad: string;
      precio_centimos: number;
    }[],
  ) => Promise<boolean>;
}) {
  const [buscando, setBuscando] = useState('');
  // Todo a la vista: lo que ya está también se cambia aquí (6-dic). «Solo lo que falta» lo esconde.
  const [soloLoQueFalta, setSoloLoQueFalta] = useState(false);
  const [marcadas, setMarcadas] = useState<Marcadas>(() =>
    Object.fromEntries(
      datos.bebidas.flatMap((b) =>
        b.raciones.map((r) => [
          claveDe(b.productoId, r.racion),
          { puesta: r.puesta && !r.yaEsta, precio: null },
        ]),
      ),
    ),
  );
  const [trabajando, setTrabajando] = useState(false);

  const visibles = useMemo(() => {
    const conFalta = soloLoQueFalta
      ? datos.bebidas.filter((b) => b.raciones.some((r) => !r.yaEsta))
      : datos.bebidas;
    return buscando.trim() === ''
      ? conFalta
      : filtrarPorParecido(conFalta, buscando, (b) => b.nombre);
  }, [datos.bebidas, soloLoQueFalta, buscando]);
  const paginas = [...new Set(visibles.map((b) => b.pagina))];
  const enElTpv = datos.bebidas.filter((b) => b.raciones.some((r) => r.yaEsta)).length;

  const cambiar = (clave: string, cambio: Partial<Marcadas[string]>) => {
    setMarcadas((antes) => ({
      ...antes,
      [clave]: {
        puesta: antes[clave]?.puesta ?? false,
        precio: antes[clave]?.precio ?? null,
        ...cambio,
      },
    }));
  };

  const lasQueVan = datos.bebidas.flatMap((b) =>
    b.raciones.flatMap((r) => {
      const m = marcadas[claveDe(b.productoId, r.racion)];
      return m?.puesta === true && !r.yaEsta ? [{ b, r, precio: m.precio }] : [];
    }),
  );
  const sinPrecio = lasQueVan.filter((x) => x.precio === null).length;

  return (
    <div className="flex flex-col gap-e5">
      <div className="flex flex-wrap items-center gap-e3">
        <span className="relieve rounded-redondo px-e3 py-[5px] letra-[13px] font-bold text-texto-suave">
          {datos.bebidas.length} bebidas en tu almacén · {enElTpv} ya en el TPV
        </span>
        <div className="ml-auto flex flex-wrap items-center gap-e3">
          <Interruptor
            etiqueta="Solo lo que falta"
            puesto={soloLoQueFalta}
            alCambiar={setSoloLoQueFalta}
          />
          <label className="relieve flex h-11 w-[15rem] items-center gap-2 rounded-[14px] px-3">
            <IconoBuscar size={18} aria-hidden className="shrink-0 text-texto-suave" />
            <input
              type="search"
              aria-label="Buscar una bebida"
              placeholder="Buscar: «mahou», «rioja»…"
              value={buscando}
              onChange={(e) => {
                setBuscando(e.target.value);
              }}
              className="min-w-0 flex-1 bg-transparent letra-[15px] outline-none"
            />
          </label>
        </div>
      </div>

      {datos.bebidas.length === 0 && (
        <Aviso tono="info" titulo="Tu almacén no tiene bebidas">
          Tu almacén no tiene bebidas todavía. Ponlas en Estook › Almacén, o crea aquí la que
          quieras vender con «+ Una que no está en el almacén».
        </Aviso>
      )}

      {paginas.map((pagina) => {
        const deEsta = visibles.filter((b) => b.pagina === pagina);
        // «Mismo precio a todas» es para lo que se vende de una forma (los refrescos, las
        // latas): la caña y la doble del mismo barril no cuestan lo mismo.
        const deUnaForma = deEsta.filter((b) => b.raciones.length === 1);
        const conMarcadas = deUnaForma.filter((b) =>
          b.raciones.some(
            (r) => marcadas[claveDe(b.productoId, r.racion)]?.puesta === true && !r.yaEsta,
          ),
        );
        return (
          <Seccion
            key={pagina}
            titulo={pagina}
            nota={`van a «${pagina}»`}
            {...(conMarcadas.length > 1
              ? {
                  derecha: (
                    <MismoPrecio
                      alAplicar={(precio) => {
                        for (const b of deUnaForma) {
                          for (const r of b.raciones) {
                            const m = marcadas[claveDe(b.productoId, r.racion)];
                            if (m?.puesta === true && !r.yaEsta)
                              cambiar(claveDe(b.productoId, r.racion), { precio });
                          }
                        }
                      }}
                    />
                  ),
                }
              : {})}
          >
            {deEsta.map((b) => (
              <Fila
                key={b.productoId}
                nombre={b.nombre}
                detalle={
                  b.raciones.length === 1 && b.raciones[0] !== undefined && !b.raciones[0].yaEsta
                    ? loQueCuesta(b.raciones[0].costeCentimos)
                    : undefined
                }
              >
                {b.raciones.map((r) => {
                  const clave = claveDe(b.productoId, r.racion);
                  const m = marcadas[clave];
                  const elegida = m?.puesta === true && !r.yaEsta;
                  return (
                    <div key={clave} className="flex flex-col gap-[3px]">
                      <div className="flex items-center gap-[6px]">
                        <Pastilla
                          texto={
                            r.racion === 'Entera'
                              ? 'Se vende'
                              : `${r.racion} ${comoSeLeeLaCantidad(r.cantidad, r.unidad)}`
                          }
                          elegida={elegida}
                          ya={acciones.elQueYaEsta(r.yaEsta, r.platoId)}
                          acciones={acciones}
                          alElegir={() => {
                            cambiar(clave, { puesta: m?.puesta !== true });
                          }}
                        />
                        {elegida && (
                          <CampoPrecio
                            etiqueta={`Precio de ${r.nombre}`}
                            valor={m.precio}
                            alCambiar={(precio) => {
                              cambiar(clave, { precio });
                            }}
                          />
                        )}
                      </div>
                      {b.raciones.length > 1 && !r.yaEsta && (
                        <span className="pl-1 letra-[12px] font-semibold text-texto-tenue">
                          {loQueCuesta(r.costeCentimos)}
                        </span>
                      )}
                    </div>
                  );
                })}
              </Fila>
            ))}
          </Seccion>
        );
      })}

      <ElPie
        nota={`La copa de vino, de ${String(datos.dosis.copaDeVinoMl)} ml; la caña, de 200 ml.${
          sinPrecio > 0 ? ` Falta el precio de ${String(sinPrecio)}.` : ''
        }`}
      >
        <Boton
          tono="secundario"
          onClick={() => {
            irA('ajustes/productos/nuevo');
          }}
        >
          + Una que no está en el almacén
        </Boton>
        <Boton
          tono="principal"
          disabled={lasQueVan.length === 0 || sinPrecio > 0}
          cargando={trabajando}
          textoCargando="Poniendo"
          onClick={() => {
            setTrabajando(true);
            void alPoner(
              lasQueVan.map(({ b, r, precio }) => ({
                producto_id: b.productoId,
                nombre: r.nombre,
                pagina: b.pagina,
                cantidad: r.cantidad,
                unidad: r.unidad,
                precio_centimos: precio ?? 0,
              })),
            ).finally(() => {
              setTrabajando(false);
            });
          }}
        >
          {lasQueVan.length === 0
            ? 'Elige qué poner'
            : lasQueVan.length === 1
              ? 'Poner 1 en el TPV'
              : `Poner ${String(lasQueVan.length)} en el TPV`}
        </Boton>
      </ElPie>
    </div>
  );
}

function MismoPrecio({ alAplicar }: { readonly alAplicar: (precio: Centimos) => void }) {
  const [precio, setPrecio] = useState<Centimos | null>(null);
  return (
    <div className="flex items-center gap-2">
      <span className="letra-[13px] font-bold text-texto-suave">Mismo precio a todas</span>
      <CampoPrecio etiqueta="Mismo precio a todas" valor={precio} alCambiar={setPrecio} />
      <button
        type="button"
        disabled={precio === null}
        onClick={() => {
          if (precio !== null) alAplicar(precio);
        }}
        className="relieve-fuerte min-h-11 rounded-[13px] px-3 letra-[14px] font-bold disabled:opacity-45"
      >
        Ponérselo
      </button>
    </div>
  );
}

// ═══ Las copas ═══════════════════════════════════════════════════════════════

function LasCopas({
  datos,
  acciones,
  alCambiarLaDosis,
  alPoner,
}: {
  readonly datos: LasBebidasParaMontar;
  readonly acciones: AccionesDeLoQueYaEsta;
  readonly alCambiarLaDosis: (ml: number) => Promise<boolean>;
  readonly alPoner: (entrada: {
    botellas: { producto_id: string; nombre: string; precio_centimos: number; dosis_ml?: number }[];
    con_que: string[];
  }) => Promise<boolean>;
}) {
  const [anadidas, setAnadidas] = useState<readonly { productoId: string; nombre: string }[]>([]);
  const botellas = [
    ...datos.botellas,
    ...anadidas.map((a) => ({
      ...a,
      costeDeLaDosisCentimos: null,
      yaEsCopa: false,
      platoId: null,
    })),
  ];
  const [elegidas, setElegidas] = useState<
    Readonly<
      Record<
        string,
        { readonly nombre: string; readonly precio: Centimos | null; readonly dosis: number | null }
      >
    >
  >({});
  const [conQue, setConQue] = useState<ReadonlySet<string>>(
    () => new Set(datos.conQue.map((r) => r.productoId)),
  );
  const [dosis, setDosis] = useState(String(datos.dosis.copaMl));
  const [otra, setOtra] = useState('');
  const [trabajando, setTrabajando] = useState(false);

  const lasQueVan = botellas.flatMap((b) => {
    const e = elegidas[b.productoId];
    return e === undefined || b.yaEsCopa ? [] : [{ b, e }];
  });
  const sinPrecio = lasQueVan.filter((x) => x.e.precio === null).length;

  return (
    <div className="flex flex-col gap-e5">
      <div className="vidrio flex flex-wrap items-end gap-e3 rounded-[20px] p-e4">
        <div className="w-[10rem]">
          <Selector
            etiqueta="Dosis de la casa"
            value={dosis}
            opciones={lasDosis(Number(dosis))}
            onChange={(e) => {
              setDosis(e.target.value);
            }}
          />
        </div>
        <Boton
          tono="secundario"
          disabled={Number(dosis) === datos.dosis.copaMl}
          onClick={() => {
            void alCambiarLaDosis(Number(dosis));
          }}
        >
          Guardar la dosis
        </Boton>
        <span className="min-w-0 flex-1 basis-[14rem] pb-[10px] letra-[13px] font-semibold text-texto-suave">
          Vale para las copas que pongas a partir de ahora.
        </span>
      </div>

      <div className="grid items-start gap-e5 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <Seccion titulo="Copas" nota="las botellas de tu almacén">
          {botellas.length === 0 && (
            <p className="letra-[14px] text-texto-suave">
              No hay botellas de destilados en tu almacén. Añádelas en Estook › Almacén, o elige una
              aquí abajo.
            </p>
          )}
          {botellas.map((b) => {
            const e = elegidas[b.productoId];
            const precio = e?.precio ?? null;
            const coste = b.costeDeLaDosisCentimos;
            const teDeja =
              precio === null || coste === null
                ? null
                : resta(sinIva(precio, IVA_DE_LA_SALA), centimos(coste));
            return (
              <Fila
                key={b.productoId}
                nombre={b.nombre}
                detalle={
                  <>
                    {coste === null
                      ? 'sin precio en el almacén'
                      : `la dosis cuesta ${euros(coste)} €`}
                    {teDeja !== null && (
                      <span className="text-bien">
                        {' '}
                        · te deja {euros(teDeja)} € sin IVA, sin el refresco
                      </span>
                    )}
                  </>
                }
              >
                <Pastilla
                  texto={b.nombre}
                  elegida={e !== undefined && !b.yaEsCopa}
                  ya={acciones.elQueYaEsta(b.yaEsCopa, b.platoId)}
                  acciones={acciones}
                  alElegir={() => {
                    setElegidas((antes) =>
                      antes[b.productoId] === undefined
                        ? {
                            ...antes,
                            [b.productoId]: { nombre: b.nombre, precio: null, dosis: null },
                          }
                        : Object.fromEntries(
                            Object.entries(antes).filter(([id]) => id !== b.productoId),
                          ),
                    );
                  }}
                />
                {!b.yaEsCopa && e !== undefined && (
                  <>
                    <CampoPrecio
                      etiqueta={`Precio de ${b.nombre}`}
                      valor={precio}
                      alCambiar={(p) => {
                        setElegidas((antes) => ({
                          ...antes,
                          [b.productoId]: { ...e, precio: p },
                        }));
                      }}
                    />
                    <div className="w-[11rem]">
                      <Selector
                        etiqueta="Su dosis"
                        value={e.dosis === null ? '' : String(e.dosis)}
                        sinElegir="La de la casa"
                        opciones={lasDosis(e.dosis)}
                        onChange={(ev) => {
                          const valor = ev.target.value === '' ? null : Number(ev.target.value);
                          setElegidas((antes) => ({
                            ...antes,
                            [b.productoId]: { ...e, dosis: valor },
                          }));
                        }}
                      />
                    </div>
                  </>
                )}
              </Fila>
            );
          })}
          {datos.otrasBotellas.length > 0 && (
            <div className="flex flex-wrap items-end gap-e2 pt-e2">
              <div className="min-w-[14rem] flex-1">
                <Selector
                  etiqueta="+ Añadir botellas del almacén"
                  value={otra}
                  sinElegir="Elige una botella"
                  opciones={datos.otrasBotellas
                    .filter((o) => !anadidas.some((a) => a.productoId === o.productoId))
                    .map((o) => ({ valor: o.productoId, texto: o.nombre }))}
                  onChange={(e) => {
                    setOtra(e.target.value);
                  }}
                />
              </div>
              <Boton
                tono="secundario"
                disabled={otra === ''}
                onClick={() => {
                  const o = datos.otrasBotellas.find((x) => x.productoId === otra);
                  if (o !== undefined) setAnadidas((antes) => [...antes, o]);
                  setOtra('');
                }}
              >
                Añadir
              </Boton>
            </div>
          )}
        </Seccion>

        <section
          aria-label="«¿Con qué?» · para todas las copas"
          className="vidrio flex flex-col gap-e3 rounded-[20px] p-e4 lg:sticky lg:top-0"
        >
          <h2 className="letra-[16px] font-extrabold">«¿Con qué?»</h2>
          <p className="-mt-2 letra-[12.5px] font-semibold text-texto-tenue">
            Lo que se pregunta al pedir cualquier copa.
          </p>
          {datos.conQue.map((r) => (
            <Interruptor
              key={r.productoId}
              etiqueta={r.nombre}
              puesto={conQue.has(r.productoId)}
              alCambiar={(si) => {
                setConQue((antes) => {
                  const nuevo = new Set(antes);
                  if (si) nuevo.add(r.productoId);
                  else nuevo.delete(r.productoId);
                  return nuevo;
                });
              }}
            />
          ))}
          <p className="letra-[14px] font-semibold">Solo, con hielo</p>
          <p className="letra-[12.5px] text-texto-suave">
            Salen los refrescos de tu almacén. El precio de la copa ya lleva el refresco; uno que
            sume, como el Red Bull, se cambia después en el grupo «¿Con qué?».
          </p>
        </section>
      </div>

      <ElPie nota={sinPrecio > 0 ? `Falta el precio de ${String(sinPrecio)}.` : ''}>
        <Boton
          tono="principal"
          disabled={lasQueVan.length === 0 || sinPrecio > 0}
          cargando={trabajando}
          textoCargando="Poniendo"
          onClick={() => {
            setTrabajando(true);
            void alPoner({
              botellas: lasQueVan.map(({ b, e }) => ({
                producto_id: b.productoId,
                nombre: e.nombre,
                precio_centimos: e.precio ?? 0,
                ...(e.dosis === null ? {} : { dosis_ml: e.dosis }),
              })),
              con_que: [...conQue],
            }).finally(() => {
              setTrabajando(false);
            });
          }}
        >
          {lasQueVan.length === 0
            ? 'Elige qué poner'
            : lasQueVan.length === 1
              ? 'Poner 1 copa en el TPV'
              : `Poner ${String(lasQueVan.length)} copas en el TPV`}
        </Boton>
      </ElPie>
    </div>
  );
}

// ═══ Los cafés ═══════════════════════════════════════════════════════════════

function LosCafes({
  datos,
  acciones,
  alPoner,
}: {
  readonly datos: LasBebidasParaMontar;
  readonly acciones: AccionesDeLoQueYaEsta;
  readonly alPoner: (cafes: { clave: string; precio_centimos: number }[]) => Promise<boolean>;
}) {
  const [encendidos, setEncendidos] = useState<
    Readonly<Record<string, { readonly si: boolean; readonly precio: Centimos | null }>>
  >(() =>
    Object.fromEntries(
      datos.cafes.map((c) => [c.clave, { si: c.puesto && !c.yaEsta, precio: null }]),
    ),
  );
  const [trabajando, setTrabajando] = useState(false);
  const lleva = (clave: string) =>
    CAFES_DE_SERIE.find((c) => c.clave === clave)
      ?.lleva.map(
        (l) => `${comoSeLeeLaCantidad(l.cantidad, l.unidad)} de ${QUE_ES[l.que] ?? l.que}`,
      )
      .join(' y ') ?? '';
  const losQueVan = datos.cafes.flatMap((c) => {
    const e = encendidos[c.clave];
    return e?.si === true && !c.yaEsta ? [{ c, precio: e.precio }] : [];
  });
  const sinPrecio = losQueVan.filter((x) => x.precio === null).length;

  return (
    <div className="flex flex-col gap-e5">
      <Seccion titulo="Cafés" nota="van a la página «Cafés», de la barra">
        {datos.cafes.map((c) => {
          const e = encendidos[c.clave];
          const elegido = e?.si === true && !c.yaEsta;
          return (
            <Fila
              key={c.clave}
              nombre={c.nombre}
              detalle={`${lleva(c.clave)} · ${
                c.costeCentimos === null
                  ? 'sin coste'
                  : `${c.aproximado ? '≈' : ''}${euros(c.costeCentimos)} €${c.aproximado ? ' aprox.' : ''}`
              }${c.falta.length > 0 ? ` · falta en el almacén: ${c.falta.join(', ')}` : ''}`}
            >
              <Pastilla
                texto={c.nombre}
                elegida={elegido}
                ya={acciones.elQueYaEsta(c.yaEsta, c.platoId)}
                acciones={acciones}
                alElegir={() => {
                  setEncendidos((antes) => ({
                    ...antes,
                    [c.clave]: {
                      si: antes[c.clave]?.si !== true,
                      precio: antes[c.clave]?.precio ?? null,
                    },
                  }));
                }}
              />
              {elegido && (
                <CampoPrecio
                  etiqueta={`Precio de ${c.nombre}`}
                  valor={e.precio}
                  alCambiar={(precio) => {
                    setEncendidos((antes) => ({ ...antes, [c.clave]: { si: true, precio } }));
                  }}
                />
              )}
            </Fila>
          );
        })}
      </Seccion>
      <ElPie
        nota={`El que no tenga su café y su leche en el almacén se pone sin escandallo, con su coste aproximado.${
          sinPrecio > 0 ? ` Falta el precio de ${String(sinPrecio)}.` : ''
        }`}
      >
        <Boton
          tono="secundario"
          onClick={() => {
            irA('ajustes/productos/nuevo');
          }}
        >
          + Otro café, con su receta
        </Boton>
        <Boton
          tono="principal"
          disabled={losQueVan.length === 0 || sinPrecio > 0}
          cargando={trabajando}
          textoCargando="Poniendo"
          onClick={() => {
            setTrabajando(true);
            void alPoner(
              losQueVan.map(({ c, precio }) => ({
                clave: c.clave,
                precio_centimos: precio ?? 0,
              })),
            ).finally(() => {
              setTrabajando(false);
            });
          }}
        >
          {losQueVan.length === 0
            ? 'Elige qué poner'
            : losQueVan.length === 1
              ? 'Poner 1 café en el TPV'
              : `Poner ${String(losQueVan.length)} cafés en el TPV`}
        </Boton>
      </ElPie>
    </div>
  );
}

const QUE_ES: Readonly<Record<string, string>> = {
  cafe: 'café',
  descafeinado: 'descafeinado',
  leche: 'leche',
  cacao: 'cacao',
  te: 'té',
  manzanilla: 'manzanilla',
  poleo: 'poleo',
};
