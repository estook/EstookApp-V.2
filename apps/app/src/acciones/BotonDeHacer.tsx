import { useEffect, useRef } from 'react';
import { AVISAR_ANTES_DE_ENTRAR, laSalidaSeHaOlvidado, minutosHasta } from '@estook/dominio';
import { IconoAdelante, IconoCerrar, IconoEntrar, IconoSalir } from '@estook/iconos';
import { puedeEditar } from '@estook/permisos';
import { Boton, Esqueleto, IconoDeFogon, clases } from '@estook/ui';
import { comoSeLeeLaHora, comoSeLeenMinutos } from '../equipo/contrato.ts';
import { usarContextoDeFogon } from '../ganchos/usarContextoDeFogon.ts';
import { loQueDiceElFichaje, usarFichar, type Fichar } from '../ganchos/usarFichar.ts';
import { usarSeEscondeAlBajar } from '../ganchos/usarSeEscondeAlBajar.ts';
import { usarSesion } from '../sesion/Sesion.tsx';

/**
 * El botón «+» · lo que más se hace, a un toque desde cualquier pantalla
 * (entrega O, mejora 6 · decisión 0047).
 *
 * ── Por qué un botón y no una barra más ──────────────────────────────────────
 *
 * Se pidió «una barra fija abajo con lo que más se hace: merma, fichar y recibir».
 * La barra de abajo ya existe y es la de navegar; una segunda encima serían dos
 * barras, un cuarto de pantalla en un móvil pequeño. Richi eligió **un solo botón
 * redondo**, abajo a la derecha, donde llega el pulgar, que abre lo que haces.
 *
 * ── Y Fogón, dentro y destacado ──────────────────────────────────────────────
 *
 * Donde estaba la burbuja de Fogón está ahora el «+»: dos botones flotantes en un
 * móvil son demasiados, y Fogón todavía no habla (M22). Pero no se esconde: va
 * **arriba del todo de la hoja, en su propio banner**, con dónde estás, que es lo
 * que Richi pidió. En escritorio, además, \`Ctrl+J\` lo abre directo.
 *
 * ── Lo que hay dentro ────────────────────────────────────────────────────────
 *
 *   1  Fogón, en su banner
 *   2  Fichar, **cuando se puede**: la salida si estás dentro, y la entrada
 *      resaltada si tu turno empieza en nada o ya ha empezado
 *
 * ── Desde el repaso del 8-nov (0143) ─────────────────────────────────────────
 *
 * Richi: el «+» «parece para agregar cosas», la hoja «tapa casi toda la pantalla» y los
 * atajos eran «demasiado». Así que **lleva el dibujo de Fogón** y no un «+», se abre en **una
 * ventana pequeña encima del botón, como un chat**, y **sin «Tus atajos»**, que siguen en la
 * tarjeta «Atajos» del Panel. Sigue donde estaba y se sigue apartando al bajar.
 */
export function BotonDeHacer({ alPulsar }: { readonly alPulsar: () => void }) {
  // En el móvil se aparta al bajar y vuelve al subir (Richi, 25-sep).
  const escondido = usarSeEscondeAlBajar();
  return (
    <button
      type="button"
      onClick={alPulsar}
      aria-label="Qué quieres hacer"
      data-recorrido="hacer"
      data-escondido={escondido || undefined}
      className={clases(
        'fixed right-e3 z-30 grid size-[52px] place-items-center rounded-redondo shadow-s3 no-imprimir lg:right-e5',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-naranja',
        // Con el desfase del visor, y fuera con el teclado, como la barra (repaso del 25-sep).
        'bottom-[calc(var(--alto-barra-movil)+env(safe-area-inset-bottom)+var(--spacing-e3)-var(--desfase-abajo,0px))] lg:bottom-e5',
        'max-lg:[[data-teclado]_&]:hidden',
        // En una página por pasos (Registrar compra, 0199) el botón de seguir va en su sitio.
        '[[data-pasos]_&]:hidden',
        'transition-[translate,opacity] duration-[--normal] ease-curva',
        // Baja detrás de la barra de navegación y se apaga. Con el teclado, si recibe
        // el foco, vuelve: nada se queda fuera de alcance por estar escondido.
        escondido &&
          'max-lg:pointer-events-none max-lg:translate-y-[calc(100%+var(--spacing-e5))] max-lg:opacity-0 focus-visible:translate-y-0 focus-visible:opacity-100',
      )}
    >
      <CaraDeFogon lado={52} />
    </button>
  );
}

/**
 * **La cara de Fogón en redondo, con un solo aro** (0143). El dibujo trae su propio aro naranja
 * a 47/128 del centro, y puesto entero en un círculo salían dos aros y Fogón descentrado (Richi
 * lo vio en el móvil). Aquí se recorta **por dentro de su aro**, centrado, sobre el mismo fondo
 * oscuro del dibujo, y el aro lo pone el círculo: uno, del grueso que toca. Fogón ocupa algo
 * más de la mitad del círculo, como en su ventana.
 */
function CaraDeFogon({ lado }: { readonly lado: number }) {
  // El dibujo a 1,23 veces el lado: su aro (73 % del dibujo) cae fuera del recorte (77 %).
  const dibujo = Math.floor(lado * 1.23);
  const recorte = Math.floor(lado * 0.77);
  return (
    <span
      aria-hidden
      className="grid shrink-0 place-items-center rounded-redondo border-2 border-naranja bg-[#090e11]"
      style={{ width: lado, height: lado }}
    >
      <span
        className="relative overflow-hidden rounded-redondo [&>img]:absolute [&>img]:left-1/2 [&>img]:top-1/2 [&>img]:max-w-none [&>img]:-translate-x-1/2 [&>img]:-translate-y-1/2 [&>img]:rounded-none"
        style={{ width: recorte, height: recorte }}
      >
        <IconoDeFogon size={dibujo} />
      </span>
    </span>
  );
}

export function HojaDeHacer({
  abierta,
  alCerrar,
  alAbrirFogon,
}: {
  readonly abierta: boolean;
  readonly alCerrar: () => void;
  readonly alAbrirFogon: () => void;
}) {
  const contexto = usarContextoDeFogon();
  const ventana = useRef<HTMLDivElement>(null);

  // `alCerrar` llega nuevo en cada pintado: por una referencia, para que el foco no salte a
  // la ventana cada vez que algo de dentro cambia (fichar, por ejemplo).
  const cerrar = useRef(alCerrar);
  cerrar.current = alCerrar;

  // Escape cierra, y el foco entra en la ventana al abrirla (y no se queda detrás).
  useEffect(() => {
    if (!abierta) return;
    ventana.current?.focus();
    const alPulsar = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') cerrar.current();
    };
    window.addEventListener('keydown', alPulsar);
    return () => {
      window.removeEventListener('keydown', alPulsar);
    };
  }, [abierta]);

  // Solo mientras está abierta: lo de dentro —el fichaje, dónde estás— no pide nada al
  // servidor mientras nadie lo mira.
  if (!abierta) return null;

  return (
    <>
      {/* Tocar fuera la cierra, como un chat. */}
      <button
        type="button"
        aria-label="Cerrar"
        tabIndex={-1}
        onClick={alCerrar}
        className="fixed inset-0 z-40 cursor-default bg-transparent no-imprimir"
      />
      <div
        ref={ventana}
        role="dialog"
        aria-label="Qué quieres hacer"
        tabIndex={-1}
        className={clases(
          // **Una ventana pequeña, encima del botón** (0143): no tapa la pantalla.
          'fixed right-e3 z-50 flex w-[min(22rem,calc(100vw-2*var(--spacing-e3)))] flex-col gap-e3 no-imprimir lg:right-e5',
          'bottom-[calc(var(--alto-barra-movil)+env(safe-area-inset-bottom)+var(--spacing-e3)+64px-var(--desfase-abajo,0px))] lg:bottom-[calc(var(--spacing-e5)+64px)]',
          'max-h-[min(32rem,70dvh)] overflow-y-auto rounded-mayor border border-borde bg-superficie p-e3 shadow-s3 outline-none',
        )}
      >
        <div className="flex items-center justify-between gap-e2 pl-e1">
          <p className="text-cuerpo font-semibold">¿Qué hacemos?</p>
          <button
            type="button"
            aria-label="Cerrar"
            onClick={alCerrar}
            className="grid size-toque place-items-center rounded-medio text-texto-suave hover:bg-fondo"
          >
            <IconoCerrar size={18} />
          </button>
        </div>
        {/* ── Fogón, en su banner ── */}
        <button
          type="button"
          onClick={() => {
            alCerrar();
            alAbrirFogon();
          }}
          className={clases(
            'flex min-h-toque-cocina items-center gap-e3 rounded-grande p-e3 text-left',
            // Lo destacado va en texto sobre superficie invertida: en los dos temas se lee (0045).
            'bg-texto text-superficie hover:opacity-95',
          )}
        >
          <CaraDeFogon lado={42} />
          <span className="min-w-0 flex-1">
            <span className="block text-cuerpo font-semibold">Pregúntale a Fogón</span>
            <span className="block truncate text-secundario opacity-80">
              Sabe que estás en {contexto.donde}
            </span>
          </span>
          <IconoAdelante size={20} />
        </button>

        <FicharAqui />
      </div>
    </>
  );
}

/**
 * Fichar, dentro de la ventana. **Solo sale si se puede fichar**, y dice lo justo:
 * dentro, cuánto llevas y el botón de salir; fuera, el de entrar, resaltado cuando
 * tu turno empieza en nada o ya ha empezado —como Homebase y 7shifts, que ponen el
 * reloj lo primero cuando toca—.
 *
 * **Su sitio está desde que se abre** (0228). La ventana crece hacia arriba, y cuando el
 * fichaje llegaba después, «Pregúntale a Fogón» se movía justo bajo el dedo: el toque se
 * perdía. Quién ficha lo dice su permiso, que la app ya tiene sin preguntar nada.
 */
function FicharAqui() {
  const fichar = usarFichar();
  const { permisos } = usarSesion();
  const mio = fichar.mio;
  if (!puedeEditar(permisos, 'accion.fichar') || mio?.puedoFichar === false) return null;
  if (mio === undefined) return <ElSitioDeFichar fichar={fichar} />;

  const abierto = mio.abierto;
  const dentro = abierto !== null;
  const tramo = mio.horario.find((t) => t.dia === mio.diaDeLaSemana);
  const faltan = tramo === undefined ? null : minutosHasta(mio.horaDelLocal, tramo.entra);
  const tocaEntrar =
    !dentro &&
    mio.minutosDeHoy === 0 &&
    faltan !== null &&
    faltan <= AVISAR_ANTES_DE_ENTRAR &&
    faltan > -240;
  const olvidada = abierto !== null && laSalidaSeHaOlvidado(abierto.entroEn, mio.leidoEn ?? '');

  const frase = dentro
    ? `Dentro desde las ${comoSeLeeLaHora(abierto.entroEn)} · ${comoSeLeenMinutos(abierto.minutos)}`
    : tramo === undefined
      ? mio.minutosDeHoy > 0
        ? `Hoy llevas ${comoSeLeenMinutos(mio.minutosDeHoy)}`
        : 'No has fichado hoy'
      : faltan !== null && faltan < 0
        ? `Entrabas a las ${tramo.entra}`
        : `Hoy entras a las ${tramo.entra}`;

  return (
    <section
      aria-label="Fichar"
      className={clases(
        'flex flex-col gap-e2 rounded-grande border p-e3',
        tocaEntrar || olvidada ? 'border-naranja bg-naranja-suave' : 'border-borde bg-superficie',
      )}
    >
      <p className="text-secundario text-texto-suave">{frase}</p>
      <Boton
        tono={dentro ? 'secundario' : 'principal'}
        ancho
        icono={dentro ? <IconoSalir size={18} /> : <IconoEntrar size={18} />}
        cargando={fichar.fichando}
        textoCargando={fichar.paso === 'buscando_ubicacion' ? 'Buscando dónde estás' : 'Apuntando'}
        onClick={dentro ? fichar.salir : fichar.entrar}
      >
        {dentro ? 'Fichar la salida' : 'Fichar la entrada'}
      </Boton>
      {fichar.error !== null && <p className="text-secundario text-mal">{fichar.error.quePasa}</p>}
      {fichar.acabaDe !== null && fichar.error === null && (
        <p
          aria-live="polite"
          className={clases(
            'text-secundario',
            loQueDiceElFichaje(fichar.acabaDe).guardado ? 'text-atencion' : 'text-bien',
          )}
        >
          {loQueDiceElFichaje(fichar.acabaDe).texto}
        </p>
      )}
    </section>
  );
}

/** Lo mismo de alto que fichar: mientras llega, o si no se ha podido leer. */
function ElSitioDeFichar({ fichar }: { readonly fichar: Fichar }) {
  return (
    <div className="flex flex-col gap-e2 rounded-grande border border-borde bg-superficie p-e3">
      {fichar.noSeHaPodidoLeer ? (
        <>
          <p className="text-secundario text-texto-suave">No se ha podido leer tu fichaje.</p>
          <Boton tono="secundario" ancho onClick={fichar.volverALeer}>
            Volver a intentarlo
          </Boton>
        </>
      ) : (
        <>
          <p aria-hidden className="flex h-[1lh] items-center text-secundario">
            <Esqueleto alto={12} ancho="60%" />
          </p>
          <span aria-hidden className="block h-toque">
            <Esqueleto alto={44} />
          </span>
        </>
      )}
    </div>
  );
}
