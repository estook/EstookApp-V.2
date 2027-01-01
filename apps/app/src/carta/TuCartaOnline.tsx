import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  LA_LENGUA_EN_CASTELLANO,
  LENGUAS_A_TRADUCIR,
  laQueSeEnsena,
  lasLenguasDe,
  tieneAlgoQueEnsenar,
  type AjustesDeLaCartaOnline,
  type LaCartaOnlineQueSeEnsena,
  type LenguaTraducida,
} from '@estook/dominio';
import { IconoCerrar, IconoLeido, IconoParaLlevar } from '@estook/iconos';
import { Boton, Cargando, DentroDeUnaHoja, ErrorEnCristiano, Hoja, clases } from '@estook/ui';
import { LaCartaOnline, LaCartaSubida } from '@estook/ui/carta-online';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { usarSesion } from '../sesion/Sesion.tsx';
import { guardarEnOrden } from '../ganchos/guardarEnOrden.ts';
import { usarLectura } from '../ganchos/usarLectura.ts';
import { TuCartaSubida } from '../pantallas/TuCartaSubida.tsx';
import { TuCartaYSuQr } from '../pantallas/TuCartaYSuQr.tsx';
import { LaTraduccionDeLaCarta } from './LaTraduccionDeLaCarta.tsx';
import type { LaCartaEnUber } from './laCartaEnUber.ts';
import {
  conLaLengua,
  comoVaLaTraduccion,
  laTraduccionA,
  lasLenguasEnCorto,
  loQueFalta,
  loQueSeEnsenaEnCorto,
  paraGuardar,
  type LaCartaOnlineDelLocal,
} from './laCartaOnline.ts';
import { losPlatosDe, type MiTiendaOnline } from './laTiendaOnline.ts';
import { ElDiseno, Euros, Franja, Interr } from './piezasDeCartaOnline.tsx';

/**
 * **Carta › Carta online, la pestaña «Tu QR y tu web»** (M12, la 0194; con los pedidos online, la 0262 y la
 * 0265), igual que su maqueta aprobada (`docs/maquetas/pedidos-online.html`):
 *
 *   · **Lo que vendes fuera del local**: cuántos platos en cada sitio, y «Elegir platos».
 *   · **Tu enlace y tu QR**, el de siempre.
 *   · **Qué se enseña**: el QR abre la carta de Estook o la que subiste. De la de Estook, en una línea, y
 *     con «Cambiar» se eligen las secciones, el menú del día, los alérgenos, lo agotado y los idiomas.
 *   · **Los botones** de abajo. **Pedir para llevar** abre la tienda online; sin tienda, dice que se hace
 *     para llevar, con el envío y el mínimo.
 *   · **Diseño**: los cuatro. Los precios, siempre los de la sala.
 *
 * A la derecha, **la carta tal cual la verá tu cliente**, que cambia al tocar cualquier cosa. En el
 * móvil, «Ver tu carta» la abre a pantalla completa.
 *
 * Cada cambio se guarda al momento, como un interruptor de Ajustes. Sin la migración 0170 se enseña
 * lo de antes (el QR y la carta subida), para que nada falle mientras se migra.
 */
export function TuCartaOnline({
  tienda,
  enUber,
  alElegir,
}: {
  /** Nula: sin tienda online empezada. */
  readonly tienda: MiTiendaOnline | null;
  /** Nula: sin la carta de Uber empezada. */
  readonly enUber: LaCartaEnUber | null;
  readonly alElegir: () => void;
}) {
  const { cliente } = usarSesion();
  const cache = useQueryClient();
  const lectura = usarLectura<LaCartaOnlineDelLocal>('la_carta_online');
  const datos = lectura.data;
  const [ajustes, setAjustes] = useState<AjustesDeLaCartaOnline | null>(null);
  const [vista, setVista] = useState<'estook' | 'subida' | null>(null);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  /** La lengua que se está revisando. */
  const [revisando, setRevisando] = useState<LenguaTraducida | null>(null);
  const [lenguas, setLenguas] = useState(false);
  const [cambiando, setCambiando] = useState(false);
  const [verla, setVerla] = useState(false);
  const traduciendo = useRef(false);
  /** Fogón no ha podido traducir ahora: sin créditos, u ocupado. */
  const [parada, setParada] = useState(false);
  // Dos cambios seguidos no se pisan: la respuesta del primero no borra el segundo.
  const [guardado] = useState(() => guardarEnOrden<AjustesDeLaCartaOnline>());

  useEffect(() => {
    if (datos === undefined) return;
    if (guardado.leido(datos.ajustes)) setAjustes(datos.ajustes);
    setVista((antes) => antes ?? datos.ajustes.abre);
  }, [datos, guardado]);

  const refrescar = () => cache.invalidateQueries({ queryKey: ['la_carta_online'] });

  function guardar(parte: Partial<AjustesDeLaCartaOnline>) {
    setError(null);
    void guardado.cambiar(parte, {
      mandar: (todo) =>
        cliente.ejecutar<AjustesDeLaCartaOnline>('guardar_la_carta_online', paraGuardar(todo)),
      pintar: setAjustes,
      alGuardar: () => void refrescar(),
      alFallar: setError,
    });
  }

  // Fogón traduce lo que falta al abrir (y al poner una lengua): un crédito por cada 40 textos de cada una.
  // Con las guardadas, no con las que se están tocando: es de lo que habla lo leído.
  const faltan = datos === undefined ? 0 : loQueFalta(datos, lasLenguasDe(datos.ajustes));
  const conTienda = tienda !== null;
  useEffect(() => {
    if (datos === undefined || traduciendo.current) return;
    if (!datos.fogon || !datos.puedeEditar || faltan === 0) return;
    // Con la carta subida, los platos solo se leen en la tienda online.
    if (datos.ajustes.abre !== 'estook' && !conTienda) return;
    traduciendo.current = true;
    void cliente.ejecutar('traducir_la_carta', {}).then((hecho) => {
      traduciendo.current = false;
      setParada(!hecho.ok);
      if (hecho.ok) void refrescar();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- se pide una vez por lo que falta
  }, [faltan, datos?.fogon, conTienda]);

  // Si eliges «Tu carta subida» y la publicas, el QR pasa a abrirla.
  const tieneSubida = datos?.tieneCartaSubida ?? false;
  useEffect(() => {
    if (ajustes === null || datos?.puedeEditar !== true) return;
    if (vista === 'subida' && tieneSubida && ajustes.abre === 'estook') {
      guardar({ abre: 'subida' });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo cuando aparece la carta subida
  }, [tieneSubida, vista]);

  if (lectura.isPending) return <Cargando que="tu carta online" lineas={6} />;

  // Sin la 0170 (o sin poder leerla): lo de antes, que no falla.
  if (datos === undefined || !datos.abierta || ajustes === null || vista === null) {
    return (
      <>
        <TuCartaYSuQr />
        <TuCartaSubida titulo="Tu carta subida" />
      </>
    );
  }

  const puede = datos.puedeEditar;
  const carta = laQueSeEnsena(datos.carta, ajustes);
  const cambiar = (parte: Partial<AjustesDeLaCartaOnline>) => {
    if (puede) guardar(parte);
  };
  const elegirLaVista = (nueva: 'estook' | 'subida') => {
    setVista(nueva);
    if (nueva === 'estook' && ajustes.abre !== 'estook') cambiar({ abre: 'estook' });
    if (nueva === 'subida' && tieneSubida && ajustes.abre !== 'subida') cambiar({ abre: 'subida' });
  };
  const cuantosVan = (platos: readonly { readonly va: boolean }[]) =>
    platos.filter((p) => p.va).length;
  const fuera = [
    ...(tienda === null ? [] : [`${String(cuantosVan(losPlatosDe(tienda)))} online`]),
    ...(enUber === null
      ? []
      : [`${String(cuantosVan(enUber.secciones.flatMap((s) => s.platos)))} en Uber`]),
  ];
  const enCorto = loQueSeEnsenaEnCorto(datos, ajustes);
  const enRevision = revisando === null ? null : laTraduccionA(datos, revisando);

  return (
    <div className="flex flex-col gap-e3">
      {fuera.length > 0 && (
        <Franja
          etiqueta="Lo que vendes fuera del local"
          color="rosa"
          icono={
            <span
              aria-hidden
              className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-[linear-gradient(145deg,#c55288,#85285a)] text-white"
            >
              <IconoParaLlevar size={22} />
            </span>
          }
          titulo="Lo que vendes fuera del local"
          botones={
            <Boton tono="principal" icono={<IconoLeido size={18} />} onClick={alElegir}>
              Elegir platos
            </Boton>
          }
        >
          {fuera.join(' · ')}
        </Franja>
      )}
      {error !== null && <ErrorEnCristiano error={error} />}
      <div className="grid items-start gap-e3 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex min-w-0 flex-col gap-e3">
          <TuCartaYSuQr />

          <TarjetaDeLaCarta
            titulo="Qué se enseña"
            nota="El QR abre"
            accion={<ElQrAbre vista={vista} puede={puede} alElegir={elegirLaVista} />}
          >
            {vista === 'estook' ? (
              <div className="flex min-h-[44px] items-center gap-e3">
                <p className="min-w-0 flex-1 text-[14px]">
                  {enCorto.titulo}
                  <small className="block text-[12px] text-texto-tenue">{enCorto.nota}</small>
                </p>
                <Boton
                  onClick={() => {
                    setCambiando(true);
                  }}
                >
                  Cambiar
                </Boton>
              </div>
            ) : (
              <section aria-label="Tu carta subida">
                <DentroDeUnaHoja.Provider value="Tu carta subida">
                  <TuCartaSubida titulo="Tu carta subida" alCambiar={() => void refrescar()} />
                </DentroDeUnaHoja.Provider>
                {!datos.tieneCartaSubida && (
                  <p className="mt-e2 text-etiqueta text-texto-tenue">
                    Cuando la publiques, el QR la abrirá.
                  </p>
                )}
                {/* La carta subida es la que es; los platos de la tienda online sí se traducen. */}
                {conTienda && (
                  <div className="mt-e3 flex min-h-[44px] items-center gap-e3 border-t border-borde pt-e3">
                    <p className="min-w-0 flex-1 text-[14px]">
                      Los idiomas de tu tienda online
                      <small className="block text-[12px] text-texto-tenue">
                        En {lasLenguasEnCorto(ajustes)}
                      </small>
                    </p>
                    <Boton
                      onClick={() => {
                        setLenguas(true);
                      }}
                    >
                      Cambiar
                    </Boton>
                  </div>
                )}
              </section>
            )}
          </TarjetaDeLaCarta>

          <TarjetaDeLaCarta titulo="Los botones" nota="Abajo, en la carta">
            <LosBotones
              datos={datos}
              ajustes={ajustes}
              vista={vista}
              conTienda={tienda !== null}
              puede={puede}
              cambiar={cambiar}
            />
          </TarjetaDeLaCarta>

          <TarjetaDeLaCarta titulo="Diseño" nota="Los precios, los de la sala">
            <ElDiseno
              diseno={ajustes.diseno}
              puede={puede && vista === 'estook'}
              alElegir={(diseno) => {
                cambiar({ diseno });
              }}
            />
          </TarjetaDeLaCarta>
        </div>

        {/* A la derecha, el teléfono: tu carta tal cual la verá tu cliente. */}
        <aside
          className="sticky top-[calc(var(--alto-barra-escritorio)+var(--spacing-e4))] hidden h-[596px] lg:block"
          aria-label="Así la ve tu cliente"
        >
          <div className="origin-top-left scale-[0.8]">
            <div className="co-tel">
              <div className="co-pantalla">
                <LaVista carta={carta} />
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* En el móvil, el botón de siempre abajo: «Ver tu carta», a pantalla completa. */}
      <div className="sticky bottom-[calc(var(--alto-barra-movil)+env(safe-area-inset-bottom)+12px)] z-10 lg:hidden">
        <Boton
          tono="principal"
          ancho
          onClick={() => {
            setVerla(true);
          }}
        >
          Ver tu carta
        </Boton>
      </div>

      {verla && (
        <TuCartaEnGrande
          carta={carta}
          alCerrar={() => {
            setVerla(false);
          }}
        />
      )}
      <Hoja
        abierta={cambiando}
        amplia
        alCerrar={() => {
          setCambiando(false);
        }}
        titulo="Qué se enseña en el QR"
      >
        <QueSeEnsena
          datos={datos}
          ajustes={ajustes}
          parada={parada}
          puede={puede}
          cambiar={cambiar}
          revisar={(lengua) => {
            setCambiando(false);
            setRevisando(lengua);
          }}
        />
      </Hoja>
      <Hoja
        abierta={lenguas}
        alCerrar={() => {
          setLenguas(false);
        }}
        titulo="Los idiomas de tu tienda online"
      >
        <div className="pb-e4 pt-e2">
          <LasLenguas
            datos={datos}
            ajustes={ajustes}
            parada={parada}
            puede={puede}
            cambiar={cambiar}
            revisar={(lengua) => {
              setLenguas(false);
              setRevisando(lengua);
            }}
          />
        </div>
      </Hoja>
      {revisando !== null && enRevision !== null && (
        <LaTraduccionDeLaCarta
          lengua={revisando}
          traduccion={enRevision}
          fogon={datos.fogon}
          puede={puede}
          alCerrar={() => {
            setRevisando(null);
          }}
          alGuardar={() => {
            setRevisando(null);
            void refrescar();
          }}
        />
      )}
    </div>
  );
}

/** Lo que ve el cliente: la carta de Estook, la que subió o, sin platos todavía, lo que falta. */
function LaVista({ carta }: { readonly carta: LaCartaOnlineQueSeEnsena }) {
  if (carta.abre === 'subida' && carta.paginas.length > 0) return <LaCartaSubida carta={carta} />;
  if (!tieneAlgoQueEnsenar(carta)) {
    return (
      <div className="grid min-h-full place-items-center bg-fondo p-e6 pt-[80px] text-center">
        <div>
          <p className="font-semibold">Tu carta, todavía sin platos</p>
          <p className="mt-e1 text-secundario text-texto-suave">
            Pon tus platos en Carta, o enciende alguna sección, y salen aquí.
          </p>
        </div>
      </div>
    );
  }
  return <LaCartaOnline carta={carta} />;
}

/** «Ver tu carta», en el móvil: la carta a pantalla completa, como la abrirá tu cliente. */
function TuCartaEnGrande({
  carta,
  alCerrar,
}: {
  readonly carta: LaCartaOnlineQueSeEnsena;
  readonly alCerrar: () => void;
}) {
  useEffect(() => {
    const alPulsar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') alCerrar();
    };
    window.addEventListener('keydown', alPulsar);
    const antes = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', alPulsar);
      document.body.style.overflow = antes;
    };
  }, [alCerrar]);
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Tu carta, como la ve tu cliente"
      className="co-en-grande fixed inset-0 z-[60] flex flex-col bg-fondo"
    >
      <header className="flex shrink-0 items-center justify-between gap-e2 border-b border-borde bg-superficie px-e4 pb-e2 pt-[calc(env(safe-area-inset-top)+var(--spacing-e2))]">
        <p className="text-secundario font-semibold">Así la ve tu cliente</p>
        <Boton tono="secundario" icono={<IconoCerrar size={18} />} onClick={alCerrar}>
          Cerrar
        </Boton>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto [transform:translateZ(0)]">
        <LaVista carta={carta} />
      </div>
    </div>
  );
}

// ═══ Las piezas de la maqueta ═══════════════════════════════════════════════

/** Una tarjeta como las de la maqueta: el título, una nota pequeña a su lado y algo a la derecha. */
function TarjetaDeLaCarta({
  titulo,
  nota,
  accion,
  children,
}: {
  readonly titulo: string;
  readonly nota?: string;
  readonly accion?: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <section
      aria-label={titulo}
      className="rounded-mayor border border-borde bg-superficie px-e4 py-e3 [background-image:var(--relleno-tarjeta)] [box-shadow:var(--sombra-tarjeta)]"
    >
      <header className="mb-e2 flex flex-wrap items-center gap-x-e2 gap-y-e1">
        <h2 className="text-cuerpo font-semibold">{titulo}</h2>
        {nota !== undefined && <small className="text-etiqueta text-texto-tenue">{nota}</small>}
        {accion !== undefined && <div className="ml-auto">{accion}</div>}
      </header>
      {children}
    </section>
  );
}

/** «El QR abre»: la carta de Estook o la que subiste. */
function ElQrAbre({
  vista,
  puede,
  alElegir,
}: {
  readonly vista: 'estook' | 'subida';
  readonly puede: boolean;
  readonly alElegir: (vista: 'estook' | 'subida') => void;
}) {
  return (
    <div role="radiogroup" aria-label="El QR abre" className="flex flex-wrap gap-[6px]">
      {(
        [
          ['estook', 'La carta de Estook'],
          ['subida', 'Tu carta subida'],
        ] as const
      ).map(([valor, texto]) => (
        <button
          key={valor}
          type="button"
          role="radio"
          aria-checked={vista === valor}
          disabled={!puede}
          onClick={() => {
            alElegir(valor);
          }}
          className={clases(
            'inline-flex h-[30px] items-center rounded-[10px] border px-[11px] text-[12.5px] font-bold',
            vista === valor
              ? 'border-naranja bg-naranja text-[#111c1f]'
              : 'border-borde-fuerte bg-superficie text-texto',
          )}
        >
          {texto}
        </button>
      ))}
    </div>
  );
}

/** De la carta de Estook, qué secciones se enseñan, qué más y en qué idiomas. */
function QueSeEnsena({
  datos,
  ajustes,
  parada,
  puede,
  cambiar,
  revisar,
}: {
  readonly datos: LaCartaOnlineDelLocal;
  readonly ajustes: AjustesDeLaCartaOnline;
  /** Fogón no ha podido traducir ahora. */
  readonly parada: boolean;
  readonly puede: boolean;
  readonly cambiar: (parte: Partial<AjustesDeLaCartaOnline>) => void;
  readonly revisar: (lengua: LenguaTraducida) => void;
}) {
  const ocultas = new Set(ajustes.ocultas);
  const titulo = 'mb-e1 text-[13px] font-semibold text-texto-suave';
  return (
    <div className="grid gap-x-e5 gap-y-e4 pb-e4 pt-e2 sm:grid-cols-3">
      <section aria-label="La carta">
        <h3 className={titulo}>La carta</h3>
        {datos.carta.secciones.length === 0 ? (
          <p className="text-etiqueta text-texto-tenue">Sin platos en la carta</p>
        ) : (
          datos.carta.secciones.map((s) => (
            <Interr
              key={s.id}
              etiqueta={s.nombre}
              puesto={!ocultas.has(s.id)}
              disabled={!puede}
              alCambiar={(puesto) => {
                cambiar({
                  ocultas: puesto
                    ? ajustes.ocultas.filter((x) => x !== s.id)
                    : [...ajustes.ocultas, s.id],
                });
              }}
            />
          ))
        )}
      </section>
      <section aria-label="Más">
        <h3 className={titulo}>Más</h3>
        <Interr
          etiqueta="Menú del día"
          puesto={ajustes.menuDelDia}
          disabled={!puede}
          alCambiar={(menuDelDia) => {
            cambiar({ menuDelDia });
          }}
        />
        <Interr
          etiqueta="Alérgenos"
          puesto={ajustes.alergenos}
          disabled={!puede}
          alCambiar={(alergenos) => {
            cambiar({ alergenos });
          }}
        />
        <Interr
          etiqueta="Agotados en vivo"
          puesto={ajustes.agotados}
          disabled={!puede}
          alCambiar={(agotados) => {
            cambiar({ agotados });
          }}
        />
      </section>
      <section aria-label="Los idiomas de tu carta">
        <h3 className={titulo}>Los idiomas de tu carta</h3>
        <LasLenguas
          datos={datos}
          ajustes={ajustes}
          parada={parada}
          puede={puede}
          cambiar={cambiar}
          revisar={revisar}
        />
      </section>
    </div>
  );
}

/**
 * **El castellano siempre, y las que elija** (0262, apartado 5; 0266). Debajo de cada una que sale, «Revisar la
 * traducción». La de su zona se le recomienda, y no se pone sola: es lo que ve su cliente.
 */
function LasLenguas({
  datos,
  ajustes,
  parada,
  puede,
  cambiar,
  revisar,
}: {
  readonly datos: LaCartaOnlineDelLocal;
  readonly ajustes: AjustesDeLaCartaOnline;
  /** Fogón no ha podido traducir ahora. */
  readonly parada: boolean;
  readonly puede: boolean;
  readonly cambiar: (parte: Partial<AjustesDeLaCartaOnline>) => void;
  readonly revisar: (lengua: LenguaTraducida) => void;
}) {
  const puestas = lasLenguasDe(ajustes);
  // Una API de antes solo sabe guardar el inglés: no se ofrece lo que no se puede guardar.
  const lasQueHay = ajustes.lenguas === undefined ? (['en'] as const) : LENGUAS_A_TRADUCIR;
  return (
    <>
      <p className="flex min-h-[34px] items-center justify-between text-[13.5px]">
        Castellano <small className="text-[12px] text-texto-tenue">Siempre</small>
      </p>
      {lasQueHay.map((lengua) => {
        const puesta = puestas.includes(lengua);
        const nombre = LA_LENGUA_EN_CASTELLANO[lengua];
        return (
          <div key={lengua}>
            <Interr
              etiqueta={nombre}
              nota={
                puesta
                  ? (comoVaLaTraduccion(datos, lengua, parada) ?? undefined)
                  : datos.propuesta === lengua
                    ? 'Recomendado en tu zona'
                    : undefined
              }
              puesto={puesta}
              disabled={!puede}
              alCambiar={(poner) => {
                cambiar(conLaLengua(ajustes, lengua, poner));
              }}
            />
            {puesta && laTraduccionA(datos, lengua) !== null && (
              <button
                type="button"
                aria-label={`Revisar la traducción al ${nombre.toLowerCase()}`}
                onClick={() => {
                  revisar(lengua);
                }}
                className="-mt-[6px] mb-[4px] flex min-h-[28px] items-center text-[12.5px] font-semibold text-naranja"
              >
                Revisar la traducción
              </button>
            )}
          </div>
        );
      })}
    </>
  );
}

/** Los botones de abajo de la carta. El de pedir, el primero: con tienda, la abre. */
function LosBotones({
  datos,
  ajustes,
  vista,
  conTienda,
  puede,
  cambiar,
}: {
  readonly datos: LaCartaOnlineDelLocal;
  readonly ajustes: AjustesDeLaCartaOnline;
  readonly vista: 'estook' | 'subida';
  readonly conTienda: boolean;
  readonly puede: boolean;
  readonly cambiar: (parte: Partial<AjustesDeLaCartaOnline>) => void;
}) {
  const { local } = datos.carta;
  return (
    <div className="grid gap-x-[28px] gap-y-[2px] sm:grid-cols-2">
      <div className="mb-[4px] border-b border-borde pb-[6px] sm:col-span-2">
        <Interr
          etiqueta={conTienda ? 'Pedir para llevar' : 'Para llevar'}
          nota={conTienda ? 'Abre tu tienda online' : undefined}
          puesto={ajustes.paraLlevar}
          disabled={!puede}
          alCambiar={(paraLlevar) => {
            cambiar({ paraLlevar });
          }}
        />
        {/* Con tienda, el envío y el mínimo se ponen en «Pedidos online › Entrega». */}
        {!conTienda && ajustes.paraLlevar && (
          <div className="flex min-w-0 flex-wrap items-center gap-x-e4 gap-y-[6px] pt-[2px]">
            <Euros
              etiqueta="Envío"
              valor={ajustes.envioCentimos}
              disabled={!puede}
              alCambiar={(envioCentimos) => {
                cambiar({ envioCentimos });
              }}
            />
            <Euros
              etiqueta="Mínimo"
              valor={ajustes.pedidoMinimoCentimos}
              disabled={!puede}
              alCambiar={(pedidoMinimoCentimos) => {
                cambiar({ pedidoMinimoCentimos });
              }}
            />
          </div>
        )}
      </div>
      <Interr
        etiqueta="Reservar mesa"
        nota={local.reservar === null ? 'Con las reservas encendidas' : undefined}
        puesto={ajustes.botonReservar}
        disabled={!puede}
        alCambiar={(botonReservar) => {
          cambiar({ botonReservar });
        }}
      />
      <Interr
        etiqueta="Alérgenos y dietas"
        nota={vista === 'subida' ? 'Con la carta de Estook' : undefined}
        apagado={vista === 'subida'}
        puesto={ajustes.botonAlergenos}
        disabled={!puede}
        alCambiar={(botonAlergenos) => {
          cambiar({ botonAlergenos });
        }}
      />
      <Interr
        etiqueta="Llamar"
        nota={local.telefono === null ? 'Sin teléfono en tu local' : undefined}
        puesto={ajustes.botonLlamar}
        disabled={!puede}
        alCambiar={(botonLlamar) => {
          cambiar({ botonLlamar });
        }}
      />
      <Interr
        etiqueta="Su web"
        nota={local.web === null ? 'Sin web en tu ficha de Google' : undefined}
        puesto={ajustes.botonWeb}
        disabled={!puede}
        alCambiar={(botonWeb) => {
          cambiar({ botonWeb });
        }}
      />
    </div>
  );
}
