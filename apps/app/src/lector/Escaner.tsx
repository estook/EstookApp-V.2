import { useEffect, useRef, useState, type ReactNode } from 'react';
import { IconoSol, IconoTeclado } from '@estook/iconos';
import { Aviso, Boton, Hoja, clases } from '@estook/ui';
import {
  LO_QUE_SE_PIDE,
  crearConfirmador,
  loQueHayEnElRecuadro,
  ponerLaLuz,
  prepararLaCamara,
  tieneLuz,
} from './camara.ts';
import { crearDetector } from './detector.ts';
import { limpiarElCodigo } from './codigos.ts';

/**
 * El lector de códigos con la cámara (entrega L · el lector, adelantada el 25-sep).
 *
 * Una hoja con la cámara de atrás a todo el ancho y un recuadro donde poner el
 * código. Lee sola —no hay que pulsar nada— y **quien lo usa decide qué pasa**:
 * abrir el producto, darlo de alta, preguntar cuántos hay en el inventario o marcar la línea del
 * albarán. Con `seguido`, sigue abierta después de cada lectura, que es como se
 * cuenta una estantería.
 *
 * **Lee solo lo que hay en el recuadro, a la calidad de la cámara** (0199, punto 17): con la
 * imagen pequeña que da Safari por defecto, las rayas no llegaban ni a un píxel. El porqué,
 * medido, en `camara.ts`. Si tarda, dice qué hacer.
 *
 * Y siempre **se puede escribir el código a mano**: sin cámara, sin permiso, o con
 * una etiqueta arrugada que no hay forma de leer.
 */
export interface EscanerProps {
  readonly titulo: string;
  /** Lo que se hace con cada código leído. */
  readonly alLeer: (codigo: string) => void;
  readonly alCerrar: () => void;
  /** Sigue leyendo después de cada código (el inventario). */
  readonly seguido?: boolean;
  /** Lo último que ha pasado, dicho debajo de la cámara: «Leche entera · 3». */
  readonly ultimo?: string | null;
  /**
   * Lo que se pregunta tras leer (el inventario: «¿cuántos hay?»). Mientras está, la
   * cámara **no lee** y se esconde, sin apagarse: al guardar sigue al momento, sin
   * volver a pedir la cámara.
   */
  readonly pregunta?: ReactNode;
}

/** Lo que se descansa entre dos miradas: solo se lee el recuadro, que cuesta muy poco. */
const CADA_MS = 90;
/** Si en esto no ha leído nada, se dice qué hacer. */
const TARDA_MS = 6000;
/** Más ancho que esto no lee mejor, y cuesta más. */
const ANCHO_DE_SOBRA = 1600;
/** El mismo código seguido no cuenta dos veces si llega antes de esto. */
const MISMO_CODIGO_MS = 1500;
/**
 * Tras contestar la pregunta, el mismo código espera más: la caja que se acaba de
 * contar sigue delante de la cámara, y no es otra lectura.
 */
const MISMO_CODIGO_TRAS_PREGUNTAR_MS = 3000;

type ComoVa = 'abriendo' | 'leyendo' | 'sin-camara' | 'sin-permiso';

export function Escaner({
  titulo,
  alLeer,
  alCerrar,
  seguido = false,
  ultimo = null,
  pregunta,
}: EscanerProps) {
  const video = useRef<HTMLVideoElement>(null);
  const recuadro = useRef<HTMLDivElement>(null);
  const pista = useRef<MediaStreamTrack | null>(null);
  const [como, setComo] = useState<ComoVa>('abriendo');
  const [tarda, setTarda] = useState(false);
  const [luz, setLuz] = useState<'no-tiene' | 'apagada' | 'encendida'>('no-tiene');
  // Sube si hay que volver a abrir la cámara (el iPhone la corta al salir de la app).
  const [apertura, setApertura] = useState(0);
  const [escrito, setEscrito] = useState('');
  const alLeerAhora = useRef(alLeer);
  alLeerAhora.current = alLeer;
  const preguntando = pregunta !== undefined && pregunta !== null;
  const pausada = useRef(preguntando);
  // Al dejar de preguntar, cuándo fue: el mismo código espera un poco más.
  const reanudadaEn = useRef(0);
  if (pausada.current && !preguntando) reanudadaEn.current = Date.now();
  pausada.current = preguntando;

  useEffect(() => {
    // Se lee con una función: leído a pelo, TypeScript lo daría por verdadero dentro
    // de estas funciones, y quien lo cambia es el desmontaje.
    const estado = { vivo: true };
    const sigueVivo = () => estado.vivo;
    let flujo: MediaStream | null = null;
    let reloj: number | undefined;
    let ultimoCodigo = '';
    let ultimaVez = 0;

    async function empezar() {
      // Sin `https` (o en un navegador viejo) no hay cámara que pedir.
      if (!('mediaDevices' in navigator)) {
        setComo('sin-camara');
        return;
      }
      let abierto: MediaStream;
      try {
        abierto = await navigator.mediaDevices.getUserMedia(LO_QUE_SE_PIDE);
      } catch (fallo) {
        if (sigueVivo())
          setComo(
            fallo instanceof DOMException && fallo.name === 'NotAllowedError'
              ? 'sin-permiso'
              : 'sin-camara',
          );
        return;
      }
      // Si se ha cerrado mientras se pedía, la cámara se apaga: si no, se queda encendida.
      if (!sigueVivo() || video.current === null) {
        for (const p of abierto.getTracks()) p.stop();
        return;
      }
      flujo = abierto;
      const laPista = abierto.getVideoTracks()[0] ?? null;
      pista.current = laPista;
      video.current.srcObject = abierto;
      // Sin esperarlo: hay Safaris que no avisan nunca de que el vídeo ha arrancado, y se
      // quedaba en «Abriendo la cámara…». Si aún no hay imagen, `coger` espera a la siguiente.
      void video.current.play().catch(() => undefined);
      if (laPista !== null) {
        await prepararLaCamara(laPista);
        if (sigueVivo()) setLuz(tieneLuz(laPista) ? 'apagada' : 'no-tiene');
      }
      const detector = await crearDetector().catch(() => null);
      if (!sigueVivo()) return;
      if (detector === null) {
        setComo('sin-camara');
        return;
      }
      setComo('leyendo');

      const trozo = document.createElement('canvas');
      const pincel = trozo.getContext('2d', { willReadFrequently: true });
      const leidoDosVeces = crearConfirmador();
      let buscandoDesde = Date.now();

      /** Lo que se ve dentro del recuadro, sin encoger: es lo que se lee. */
      const coger = (): boolean => {
        const v = video.current;
        const r = recuadro.current;
        if (v === null || r === null || pincel === null || v.readyState < 2) return false;
        const enPantalla = v.getBoundingClientRect();
        const marco = r.getBoundingClientRect();
        const donde = loQueHayEnElRecuadro(
          { ancho: v.videoWidth, alto: v.videoHeight },
          { x: enPantalla.x, y: enPantalla.y, ancho: enPantalla.width, alto: enPantalla.height },
          { x: marco.x, y: marco.y, ancho: marco.width, alto: marco.height },
        );
        if (donde === null) return false;
        const escala = Math.min(1, ANCHO_DE_SOBRA / donde.ancho);
        const ancho = Math.max(1, Math.trunc(donde.ancho * escala));
        const alto = Math.max(1, Math.trunc(donde.alto * escala));
        trozo.width = ancho;
        trozo.height = alto;
        pincel.drawImage(v, donde.x, donde.y, donde.ancho, donde.alto, 0, 0, ancho, alto);
        return true;
      };

      const mirar = async () => {
        if (!sigueVivo()) return;
        if (pausada.current) {
          buscandoDesde = Date.now();
          reloj = window.setTimeout(() => void mirar(), CADA_MS);
          return;
        }
        const codigo = coger() ? await detector.leer(trozo).catch(() => null) : null;
        // Cerrada mientras leía: lo leído no cuenta.
        if (!sigueVivo()) return;
        const limpio = codigo === null ? null : limpiarElCodigo(codigo);
        const ahora = Date.now();
        const espera =
          ahora - reanudadaEn.current < MISMO_CODIGO_TRAS_PREGUNTAR_MS
            ? MISMO_CODIGO_TRAS_PREGUNTAR_MS
            : MISMO_CODIGO_MS;
        if (limpio !== null && leidoDosVeces(limpio, ahora)) {
          buscandoDesde = ahora;
          if (
            limpio !== ultimoCodigo ||
            ahora - Math.max(ultimaVez, reanudadaEn.current) > espera
          ) {
            ultimoCodigo = limpio;
            ultimaVez = ahora;
            setTarda(false);
            alLeerAhora.current(limpio);
            if (!seguido) return;
          }
        }
        setTarda(ahora - buscandoDesde > TARDA_MS);
        reloj = window.setTimeout(() => void mirar(), CADA_MS);
      };
      void mirar();
    }

    // Al volver a la app, el iPhone deja la cámara cortada y la pantalla, en negro.
    const alVolver = () => {
      if (document.visibilityState !== 'visible') return;
      if (pista.current?.readyState === 'ended') setApertura((n) => n + 1);
      else void video.current?.play().catch(() => undefined);
    };
    document.addEventListener('visibilitychange', alVolver);

    void empezar();
    return () => {
      estado.vivo = false;
      document.removeEventListener('visibilitychange', alVolver);
      if (reloj !== undefined) window.clearTimeout(reloj);
      for (const p of flujo?.getTracks() ?? []) p.stop();
      pista.current = null;
    };
  }, [seguido, apertura]);

  async function cambiarLaLuz() {
    if (pista.current === null) return;
    const encender = luz !== 'encendida';
    const bien = await ponerLaLuz(pista.current, encender);
    setLuz(bien ? (encender ? 'encendida' : 'apagada') : 'no-tiene');
  }

  const aMano = limpiarElCodigo(escrito);

  return (
    <Hoja abierta alCerrar={alCerrar} titulo={titulo}>
      <div className="flex flex-col gap-e3 pt-e3">
        {pregunta}
        {(como === 'abriendo' || como === 'leyendo') && (
          <div
            className={clases(
              'relative overflow-hidden rounded-mayor bg-charcoal',
              // Fuera de la vista y no quitada: quitarla, o esconderla del todo, la pararía en
              // el iPhone, y al volver habría que pedir otra vez la cámara.
              preguntando && 'sr-only',
            )}
          >
            <video
              ref={video}
              muted
              playsInline
              aria-label="Lo que ve la cámara"
              className="block h-[26rem] w-full object-cover"
            />
            {/* El recuadro donde se pone el código: dice dónde, y es lo único que se lee. */}
            <div
              ref={recuadro}
              aria-hidden
              className="pointer-events-none absolute inset-x-[10%] top-[46%] h-40 -translate-y-1/2 rounded-mayor border-[3px] border-white shadow-[0_0_0_999px_rgba(0,0,0,0.42)]"
            />
            <div className="absolute inset-x-0 bottom-e4 flex flex-col items-center gap-e3 px-e4">
              <p className="text-center text-secundario font-semibold text-balance text-white">
                {como === 'abriendo'
                  ? 'Abriendo la cámara…'
                  : tarda
                    ? 'Acércalo o aléjalo un poco, sin sombra encima'
                    : 'Pon el código dentro del recuadro'}
              </p>
              {luz !== 'no-tiene' && (
                <button
                  type="button"
                  aria-pressed={luz === 'encendida'}
                  className={clases(
                    'flex min-h-11 items-center gap-e2 rounded-full px-e4 text-secundario font-semibold backdrop-blur-sm',
                    luz === 'encendida' ? 'bg-white text-charcoal' : 'bg-white/20 text-white',
                  )}
                  onClick={() => void cambiarLaLuz()}
                >
                  <IconoSol size={18} />
                  Luz
                </button>
              )}
            </div>
          </div>
        )}

        {como === 'sin-permiso' && (
          <Aviso tono="atencion" titulo="La cámara no tiene permiso">
            Dale permiso a Estook para usar la cámara en los ajustes del navegador, o escribe el
            código abajo.
          </Aviso>
        )}
        {como === 'sin-camara' && (
          <Aviso tono="info" titulo="Aquí no hay cámara que leer">
            Escribe el código abajo. Un lector de mano (USB o Bluetooth) también vale: se usa en
            cualquier pantalla sin configurar nada.
          </Aviso>
        )}

        {ultimo !== null && !preguntando && (
          <p
            aria-live="polite"
            className="rounded-medio bg-fondo px-e3 py-e2 text-cuerpo font-medium"
          >
            {ultimo}
          </p>
        )}

        {tarda && como === 'leyendo' && !preguntando && (
          <Aviso tono="atencion" titulo="¿No lo lee?">
            Escribe los números de debajo de las rayas.
          </Aviso>
        )}

        <form
          className={clases(
            'flex min-h-[50px] items-center gap-e2 rounded-grande border border-borde bg-superficie pr-e1 pl-e3 text-texto-suave focus-within:border-naranja',
            preguntando && 'hidden',
          )}
          onSubmit={(e) => {
            e.preventDefault();
            if (aMano === null) return;
            alLeer(aMano);
            setEscrito('');
          }}
        >
          <IconoTeclado size={20} />
          <input
            className="h-12 min-w-0 flex-1 bg-transparent text-cuerpo text-texto outline-none"
            aria-label="O escribe el código"
            placeholder="O escribe el código"
            inputMode="numeric"
            autoComplete="off"
            value={escrito}
            onChange={(e) => {
              setEscrito(e.currentTarget.value);
            }}
          />
          <Boton tono="secundario" type="submit" disabled={aMano === null}>
            Usar
          </Boton>
        </form>
      </div>
    </Hoja>
  );
}
