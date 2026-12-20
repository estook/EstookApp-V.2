/**
 * Lo que el lector le pide a la cámara, y qué trozo de la imagen mira (0199, punto 17).
 *
 * **Por qué a veces no leía en el iPhone.** La cámara se abría sin decir con qué calidad,
 * y Safari da entonces 640 × 480. Con el móvil a la distancia a la que enfoca (de 15 a 25
 * cm), cada raya de un código de 13 cifras ocupa **menos de un píxel**: no hay nada que
 * leer. Más cerca cabe, pero sale borroso. Simulado con el mismo lector (20-dic): a 12 cm
 * leía 10 de 24, y a 15 cm o más, ninguno; con 1080p y solo el recuadro, todos.
 *
 * Aquí van las cuentas, sin navegador, para poder probarlas; y lo poco que toca la cámara.
 */

const CALIDAD = { width: { ideal: 1920 }, height: { ideal: 1080 } } as const;

/** Lo que se le pide: la de atrás, en 1080p. Todo «si puede»: sin ello, se abre igual. */
export const LO_QUE_SE_PIDE: MediaStreamConstraints = {
  video: { facingMode: { ideal: 'environment' }, ...CALIDAD },
  audio: false,
};

export interface Rectangulo {
  readonly x: number;
  readonly y: number;
  readonly ancho: number;
  readonly alto: number;
}

/** Cuánto más que el recuadro se mira por cada lado: nadie lo centra al milímetro. */
const MARGEN = 0.08;

/**
 * El trozo de la imagen **de verdad** (en sus píxeles) que se ve dentro del recuadro. El
 * vídeo se pinta llenando su hueco, así que lo que sobra por los lados no se ve.
 */
export function loQueHayEnElRecuadro(
  imagen: { readonly ancho: number; readonly alto: number },
  video: Rectangulo,
  recuadro: Rectangulo,
): Rectangulo | null {
  if (imagen.ancho <= 0 || imagen.alto <= 0 || video.ancho <= 0 || video.alto <= 0) return null;
  const escala = Math.max(video.ancho / imagen.ancho, video.alto / imagen.alto);
  const sobraX = (imagen.ancho * escala - video.ancho) / 2;
  const sobraY = (imagen.alto * escala - video.alto) / 2;
  const masX = recuadro.ancho * MARGEN;
  const masY = recuadro.alto * MARGEN;
  const izquierda = (recuadro.x - masX - video.x + sobraX) / escala;
  const arriba = (recuadro.y - masY - video.y + sobraY) / escala;
  const x = Math.max(0, Math.floor(izquierda));
  const y = Math.max(0, Math.floor(arriba));
  const ancho = Math.min(imagen.ancho - x, Math.ceil((recuadro.ancho + 2 * masX) / escala));
  const alto = Math.min(imagen.alto - y, Math.ceil((recuadro.alto + 2 * masY) / escala));
  return ancho > 0 && alto > 0 ? { x, y, ancho, alto } : null;
}

/** Entre una lectura y la que la confirma no puede pasar más de esto. */
const PARA_CONFIRMAR_MS = 1500;

/**
 * **Un código vale cuando se lee dos veces igual.** Con una imagen mala, una lectura suelta
 * puede salir con otro número, y sería otro producto. Dos iguales seguidas tardan una
 * décima de segundo y quitan ese error.
 */
export function crearConfirmador(): (codigo: string, ahora: number) => boolean {
  let previo: { readonly codigo: string; readonly en: number } | null = null;
  return (codigo, ahora) => {
    const vale = previo?.codigo === codigo && ahora - previo.en <= PARA_CONFIRMAR_MS;
    previo = { codigo, en: ahora };
    return vale;
  };
}

/** Lo que da cada cámara. No está en los tipos del navegador: se mira antes de usarlo. */
interface LoQueSabe {
  readonly focusMode?: readonly string[];
  readonly torch?: boolean;
  readonly zoom?: { readonly min: number; readonly max: number };
}

function loQueSabe(pista: MediaStreamTrack): LoQueSabe {
  try {
    return pista.getCapabilities() as LoQueSabe;
  } catch {
    // Firefox no lo dice: se lee igual, sin ajustar nada.
    return {};
  }
}

/** Lo ya ajustado en cada cámara: el zoom, el enfoque, la luz. */
const ajustado = new WeakMap<MediaStreamTrack, Record<string, unknown>>();

/**
 * Cambiar un ajuste **sin perder los demás**: `applyConstraints` no suma, sustituye. Pedir
 * solo la luz dejaría la cámara sin zoom y otra vez en la imagen pequeña.
 */
export async function ajustar(
  pista: MediaStreamTrack,
  que: Record<string, unknown>,
): Promise<boolean> {
  const todo = { ...ajustado.get(pista), ...que };
  try {
    await pista.applyConstraints({
      ...CALIDAD,
      advanced: Object.entries(todo).map(([clave, valor]) => ({ [clave]: valor })),
    });
    ajustado.set(pista, todo);
    return true;
  } catch {
    return false;
  }
}

/**
 * Enfocar siempre y, si deja, acercar al doble: así el código llena el recuadro **sin
 * arrimar el móvil**, que es cuando sale borroso. Lo que la cámara no sepa, no se le pide.
 */
export async function prepararLaCamara(pista: MediaStreamTrack): Promise<void> {
  const sabe = loQueSabe(pista);
  if (sabe.focusMode?.includes('continuous') === true) {
    await ajustar(pista, { focusMode: 'continuous' });
  }
  if (sabe.zoom !== undefined && sabe.zoom.min <= 1 && sabe.zoom.max >= 2) {
    await ajustar(pista, { zoom: 2 });
  }
}

/** Si esta cámara deja encender la luz. El botón solo sale entonces. */
export function tieneLuz(pista: MediaStreamTrack): boolean {
  return loQueSabe(pista).torch === true;
}

export function ponerLaLuz(pista: MediaStreamTrack, encendida: boolean): Promise<boolean> {
  return ajustar(pista, { torch: encendida });
}
