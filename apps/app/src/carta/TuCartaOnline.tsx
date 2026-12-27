import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  DISENOS_DE_LA_CARTA,
  NOMBRE_DEL_DISENO,
  laQueSeEnsena,
  tieneAlgoQueEnsenar,
  type AjustesDeLaCartaOnline,
  type DisenoDeLaCarta,
  type LaCartaOnlineQueSeEnsena,
} from '@estook/dominio';
import { IconoCarta, IconoCerrar, IconoFiltros, IconoIdioma } from '@estook/iconos';
import {
  Boton,
  Cargando,
  DentroDeUnaHoja,
  ErrorEnCristiano,
  GrupoDePlegables,
  Plegable,
  aCentimos,
  clases,
} from '@estook/ui';
import { LaCartaOnline, LaCartaSubida } from '@estook/ui/carta-online';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { usarSesion } from '../sesion/Sesion.tsx';
import { guardarEnOrden } from '../ganchos/guardarEnOrden.ts';
import { usarLectura } from '../ganchos/usarLectura.ts';
import { TuCartaSubida } from '../pantallas/TuCartaSubida.tsx';
import { TuCartaYSuQr } from '../pantallas/TuCartaYSuQr.tsx';
import { LaCartaEnIngles } from './LaCartaEnIngles.tsx';
import { losBotonesEnCorto, paraGuardar, type LaCartaOnlineDelLocal } from './laCartaOnline.ts';

/**
 * **Carta › Carta online, la pestaña «Tu QR»** (M12; la 0185, apartado 6; la 0194), igual que su
 * maqueta aprobada (`docs/maquetas/la-carta-online.html`, la segunda vuelta del 18-dic):
 *
 *   · **Tu enlace y tu QR**, el de siempre.
 *   · **Qué se enseña**: el QR abre la carta de Estook o la que subiste; de la de Estook, qué secciones,
 *     el menú del día, los alérgenos, lo agotado al momento y el inglés (que traduce Fogón).
 *   · **Los botones** de abajo, cada uno con su interruptor, y **Para llevar** con el envío y el mínimo.
 *   · **Diseño**: los cuatro. Los precios, siempre los de la sala.
 *
 * A la derecha, **la carta tal cual la verá tu cliente**, que cambia al tocar cualquier cosa. En el
 * móvil, «Qué se enseña» y «Los botones» van plegados, y «Ver tu carta» la abre a pantalla completa.
 *
 * Cada cambio se guarda al momento, como un interruptor de Ajustes. Sin la migración 0170 se enseña
 * lo de antes (el QR y la carta subida), para que nada falle mientras se migra.
 */
export function TuCartaOnline() {
  const { cliente } = usarSesion();
  const cache = useQueryClient();
  const lectura = usarLectura<LaCartaOnlineDelLocal>('la_carta_online');
  const datos = lectura.data;
  const [ajustes, setAjustes] = useState<AjustesDeLaCartaOnline | null>(null);
  const [vista, setVista] = useState<'estook' | 'subida' | null>(null);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [ingles, setIngles] = useState(false);
  const [verla, setVerla] = useState(false);
  const traduciendo = useRef(false);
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

  // Fogón traduce lo que falta al abrir (y al encender el inglés): un crédito por cada 40 textos.
  const idiomas = ajustes?.idiomas ?? false;
  useEffect(() => {
    if (datos === undefined || traduciendo.current) return;
    if (!datos.fogon || !datos.puedeEditar || !idiomas || datos.ingles.faltan === 0) return;
    if (datos.ajustes.abre !== 'estook') return;
    traduciendo.current = true;
    void cliente.ejecutar('traducir_la_carta', {}).then((hecho) => {
      traduciendo.current = false;
      if (hecho.ok) void refrescar();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- se pide una vez por lo que falta
  }, [datos?.ingles.faltan, datos?.fogon, idiomas]);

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
  const queSeEnsena = (
    <QueSeEnsena
      datos={datos}
      ajustes={ajustes}
      vista={vista}
      puede={puede}
      cambiar={cambiar}
      abrirElIngles={() => {
        setIngles(true);
      }}
      alCambiarLaSubida={() => {
        void refrescar();
      }}
    />
  );
  const losBotones = (
    <LosBotones datos={datos} ajustes={ajustes} vista={vista} puede={puede} cambiar={cambiar} />
  );
  const elegirLaVistaArriba = <ElQrAbre vista={vista} puede={puede} alElegir={elegirLaVista} />;

  return (
    <div className="flex flex-col gap-e3">
      {error !== null && <ErrorEnCristiano error={error} />}
      <div className="grid items-start gap-e3 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex min-w-0 flex-col gap-e3">
          <TuCartaYSuQr />

          {/* En el ordenador, las cuatro tarjetas de la maqueta. */}
          <div className="hidden flex-col gap-e3 lg:flex">
            <TarjetaDeLaCarta titulo="Qué se enseña" nota="El QR abre" accion={elegirLaVistaArriba}>
              {queSeEnsena}
            </TarjetaDeLaCarta>
            <TarjetaDeLaCarta
              titulo="Los botones"
              nota="Abajo, en la carta. Reservar mesa, solo con las reservas encendidas"
            >
              {losBotones}
            </TarjetaDeLaCarta>
          </div>

          <TarjetaDeLaCarta titulo="Diseño" nota="Los precios, los de la sala">
            <ElDiseno
              diseno={ajustes.diseno}
              puede={puede && vista === 'estook'}
              alElegir={(diseno) => {
                cambiar({ diseno });
              }}
            />
          </TarjetaDeLaCarta>

          {/* En el móvil, plegado: lo esencial a la vista. */}
          <div className="lg:hidden">
            <GrupoDePlegables titulo="Lo que enseña tu carta">
              <Plegable
                titulo="Qué se enseña"
                resumen={queSeEnsenaEnCorto(datos, ajustes, vista)}
                icono={<IconoCarta size={18} />}
                degradado="contrato"
              >
                <div className="flex flex-col gap-e3 px-e4 pb-e4">
                  {elegirLaVistaArriba}
                  {queSeEnsena}
                </div>
              </Plegable>
              <Plegable
                titulo="Los botones"
                resumen={losBotonesEnCorto(ajustes)}
                icono={<IconoFiltros size={18} />}
                degradado="historial"
              >
                <div className="px-e4 pb-e4">{losBotones}</div>
              </Plegable>
            </GrupoDePlegables>
          </div>
        </div>

        {/* A la derecha, el teléfono: tu carta tal cual la verá tu cliente. */}
        <aside
          className="sticky top-e4 hidden h-[596px] lg:block"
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
      {ingles && (
        <LaCartaEnIngles
          datos={datos}
          puede={puede}
          alCerrar={() => {
            setIngles(false);
          }}
          alGuardar={() => {
            setIngles(false);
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

/** Un interruptor de la maqueta: el nombre a la izquierda, el interruptor verde a la derecha. */
function Interr({
  etiqueta,
  nota,
  puesto,
  alCambiar,
  disabled = false,
  apagado = false,
}: {
  readonly etiqueta: string;
  readonly nota?: ReactNode;
  readonly puesto: boolean;
  readonly alCambiar: (puesto: boolean) => void;
  readonly disabled?: boolean;
  /** Se ve, pero no sirve ahora (los alérgenos con la carta subida). */
  readonly apagado?: boolean;
}) {
  const id = useId();
  return (
    <div
      className={clases(
        'flex min-h-[34px] items-center justify-between gap-e2 py-[3px] text-[13.5px]',
        apagado && 'opacity-45',
      )}
    >
      <label htmlFor={id} className="min-w-0 cursor-pointer">
        {etiqueta}
        {nota !== undefined && (
          <small className="block text-[11.5px] leading-tight text-texto-tenue">{nota}</small>
        )}
      </label>
      <input
        id={id}
        type="checkbox"
        role="switch"
        checked={puesto}
        disabled={disabled || apagado}
        onChange={(e) => {
          alCambiar(e.target.checked);
        }}
        className={clases(
          'relative h-[20px] w-[34px] shrink-0 cursor-pointer appearance-none rounded-redondo transition-colors',
          'bg-borde-fuerte checked:bg-bien disabled:cursor-not-allowed',
          'after:absolute after:left-[2px] after:top-[2px] after:size-4 after:rounded-full after:bg-white after:transition-[left]',
          'checked:after:left-[16px]',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-naranja',
        )}
      />
    </div>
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

function queSeEnsenaEnCorto(
  datos: LaCartaOnlineDelLocal,
  ajustes: AjustesDeLaCartaOnline,
  vista: 'estook' | 'subida',
): string {
  if (vista === 'subida') return 'Tu carta subida';
  const secciones = datos.carta.secciones;
  const ocultas = new Set(ajustes.ocultas);
  const mas = [ajustes.menuDelDia, ajustes.alergenos, ajustes.agotados, ajustes.idiomas];
  const encendidos =
    secciones.filter((s) => !ocultas.has(s.id)).length + mas.filter(Boolean).length;
  return `La carta de Estook · ${String(encendidos)} de ${String(secciones.length + mas.length)}`;
}

/** Qué se enseña: de la carta de Estook, qué secciones y qué más; o la carta que subiste. */
function QueSeEnsena({
  datos,
  ajustes,
  vista,
  puede,
  cambiar,
  abrirElIngles,
  alCambiarLaSubida,
}: {
  readonly datos: LaCartaOnlineDelLocal;
  readonly ajustes: AjustesDeLaCartaOnline;
  readonly vista: 'estook' | 'subida';
  readonly puede: boolean;
  readonly cambiar: (parte: Partial<AjustesDeLaCartaOnline>) => void;
  readonly abrirElIngles: () => void;
  readonly alCambiarLaSubida: () => void;
}) {
  if (vista === 'subida') {
    return (
      <section aria-label="Tu carta subida">
        <DentroDeUnaHoja.Provider value="Tu carta subida">
          <TuCartaSubida titulo="Tu carta subida" alCambiar={alCambiarLaSubida} />
        </DentroDeUnaHoja.Provider>
        {!datos.tieneCartaSubida && (
          <p className="mt-e2 text-etiqueta text-texto-tenue">
            Cuando la publiques, el QR la abrirá.
          </p>
        )}
      </section>
    );
  }
  const ocultas = new Set(ajustes.ocultas);
  const seccion = (s: { readonly id: string; readonly nombre: string }) => (
    <Interr
      key={s.id}
      etiqueta={s.nombre}
      puesto={!ocultas.has(s.id)}
      disabled={!puede}
      alCambiar={(puesto) => {
        cambiar({
          ocultas: puesto ? ajustes.ocultas.filter((x) => x !== s.id) : [...ajustes.ocultas, s.id],
        });
      }}
    />
  );
  const comida = datos.carta.secciones.filter((s) => !s.esBebida);
  const bebidas = datos.carta.secciones.filter((s) => s.esBebida);
  return (
    <div className="grid gap-x-e4 gap-y-e2 sm:grid-cols-3">
      <div>
        <b className="mb-[6px] block text-[13px] text-texto-suave">Comida</b>
        {comida.length === 0 ? (
          <p className="text-etiqueta text-texto-tenue">Sin platos en la carta</p>
        ) : (
          comida.map(seccion)
        )}
      </div>
      <div>
        <b className="mb-[6px] block text-[13px] text-texto-suave">Bebidas</b>
        {bebidas.length === 0 ? (
          <p className="text-etiqueta text-texto-tenue">Sin bebidas en la carta</p>
        ) : (
          bebidas.map(seccion)
        )}
      </div>
      <div>
        <b className="mb-[6px] block text-[13px] text-texto-suave">Más</b>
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
        <Interr
          etiqueta="Otros idiomas"
          nota={
            <button
              type="button"
              onClick={abrirElIngles}
              className="inline-flex items-center gap-[4px] whitespace-nowrap text-left font-bold text-naranja hover:underline"
            >
              <IconoIdioma size={12} aria-hidden />
              Inglés · Revisar
            </button>
          }
          puesto={ajustes.idiomas}
          disabled={!puede}
          alCambiar={(idiomas) => {
            cambiar({ idiomas });
          }}
        />
      </div>
    </div>
  );
}

/** Los botones de abajo de la carta, y Para llevar con el envío y el pedido mínimo. */
function LosBotones({
  datos,
  ajustes,
  vista,
  puede,
  cambiar,
}: {
  readonly datos: LaCartaOnlineDelLocal;
  readonly ajustes: AjustesDeLaCartaOnline;
  readonly vista: 'estook' | 'subida';
  readonly puede: boolean;
  readonly cambiar: (parte: Partial<AjustesDeLaCartaOnline>) => void;
}) {
  const { local } = datos.carta;
  return (
    <div className="grid gap-x-[28px] gap-y-[2px] sm:grid-cols-2">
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
      <div className="mt-[4px] border-t border-dashed border-borde-fuerte pt-[9px] sm:col-span-2 sm:grid sm:grid-cols-2 sm:gap-x-[28px]">
        <Interr
          etiqueta="Para llevar"
          puesto={ajustes.paraLlevar}
          disabled={!puede}
          alCambiar={(paraLlevar) => {
            cambiar({ paraLlevar });
          }}
        />
        <div className="flex min-w-0 flex-wrap items-center justify-end gap-x-[10px] gap-y-[6px]">
          <Euros
            etiqueta="Envío"
            valor={ajustes.envioCentimos}
            disabled={!puede || !ajustes.paraLlevar}
            alCambiar={(envioCentimos) => {
              cambiar({ envioCentimos });
            }}
          />
          <Euros
            etiqueta="Mínimo"
            valor={ajustes.pedidoMinimoCentimos}
            disabled={!puede || !ajustes.paraLlevar}
            alCambiar={(pedidoMinimoCentimos) => {
              cambiar({ pedidoMinimoCentimos });
            }}
          />
        </div>
      </div>
    </div>
  );
}

/** Un importe pequeño de la maqueta («Envío [2,00 €]»): se guarda al salir del campo. */
function Euros({
  etiqueta,
  valor,
  disabled,
  alCambiar,
}: {
  readonly etiqueta: string;
  readonly valor: number | null;
  readonly disabled: boolean;
  readonly alCambiar: (centimos: number | null) => void;
}) {
  const id = useId();
  const comoTexto = (v: number | null) =>
    v === null ? '' : `${(v / 100).toFixed(2).replace('.', ',')} €`;
  const [texto, setTexto] = useState(comoTexto(valor));
  useEffect(() => {
    setTexto(comoTexto(valor));
  }, [valor]);
  return (
    <span className="inline-flex items-center gap-[6px] whitespace-nowrap text-[13px] text-texto-suave">
      <label htmlFor={id}>{etiqueta}</label>
      <input
        id={id}
        inputMode="decimal"
        value={texto}
        disabled={disabled}
        placeholder="—"
        onChange={(e) => {
          setTexto(e.target.value);
        }}
        onBlur={() => {
          const nuevo = texto.trim() === '' ? null : aCentimos(texto);
          if (nuevo !== null && (nuevo < 0 || nuevo > 50_000)) {
            setTexto(comoTexto(valor));
            return;
          }
          if (nuevo === null && texto.trim() !== '') {
            setTexto(comoTexto(valor));
            return;
          }
          const centimos = nuevo === null ? null : Number(nuevo);
          setTexto(comoTexto(centimos));
          if (centimos !== valor) alCambiar(centimos);
        }}
        className="h-[32px] w-[68px] rounded-[10px] border border-borde-fuerte bg-superficie px-[8px] text-right font-bold text-texto tabular-nums disabled:opacity-55"
      />
    </span>
  );
}

/** Los cuatro diseños, con su dibujo pequeño. */
const DIBUJO_DEL_DISENO: Readonly<Record<DisenoDeLaCarta, string>> = {
  desenfadada:
    'radial-gradient(circle at 50% 30%, #1d1a17 12px, transparent 13px), linear-gradient(#e8562f, #e8562f) 50% 70% / 40px 8px no-repeat, #fbf3e4',
  con_fotos:
    'linear-gradient(160deg, #6b3514, #2a140a) 0 0 / 100% 45% no-repeat, linear-gradient(#fff, #fff) 8px 36px / 40% 20px no-repeat, linear-gradient(#fff, #fff) right 8px top 36px / 40% 20px no-repeat, #f6f4f1',
  clasica:
    'linear-gradient(#a8843a, #a8843a) 50% 22% / 40px 1px no-repeat, repeating-linear-gradient(180deg, transparent 0 9px, #d9cfb8 9px 10px) 50% 80% / 70% 34px no-repeat, #fffdf7',
  de_noche:
    'radial-gradient(60px 40px at 90% 0%, rgba(255, 60, 140, 0.7), transparent 70%), linear-gradient(rgba(255, 255, 255, 0.12), rgba(255, 255, 255, 0.12)) 8px 30px / 85% 12px no-repeat, linear-gradient(rgba(255, 255, 255, 0.12), rgba(255, 255, 255, 0.12)) 8px 46px / 85% 12px no-repeat, #0f0d17',
};

function ElDiseno({
  diseno,
  puede,
  alElegir,
}: {
  readonly diseno: DisenoDeLaCarta;
  readonly puede: boolean;
  readonly alElegir: (diseno: DisenoDeLaCarta) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label="Diseño"
      className="grid grid-cols-2 gap-[10px] sm:grid-cols-4"
    >
      {DISENOS_DE_LA_CARTA.map((d) => (
        <button
          key={d}
          type="button"
          role="radio"
          aria-checked={diseno === d}
          disabled={!puede}
          onClick={() => {
            alElegir(d);
          }}
          className={clases(
            'min-w-0 rounded-[14px] border-2 p-[6px] text-center text-[12.5px] font-bold disabled:cursor-not-allowed',
            diseno === d ? 'border-naranja bg-naranja-suave' : 'border-borde',
          )}
        >
          <i
            aria-hidden
            className="mb-[6px] block h-[62px] rounded-[9px]"
            style={{ background: DIBUJO_DEL_DISENO[d] }}
          />
          <span className="block truncate">{NOMBRE_DEL_DISENO[d]}</span>
        </button>
      ))}
    </div>
  );
}
