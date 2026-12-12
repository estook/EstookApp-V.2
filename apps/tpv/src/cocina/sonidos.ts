import type { Sonido } from './laCocina.ts';

/**
 * **Los sonidos de la cocina** (T4 · 1, decisión 0116; Anexo 3.2), hechos aquí, sin ficheros.
 *
 * **El pitido de toda la vida** (Richi, 6-dic: «suena muy bajito… cuatro pitidos muy cortos y
 * seguidos»): cuatro pitidos agudos y secos, en la cocina, en la barra y en los avisos de la sala.
 * Lo que no se puede dejar pasar (algo anulado, «tienen prisa») suena dos veces.
 *
 *   nueva    cuatro pitidos: ha entrado una mesa
 *   marcha   cuatro pitidos: «¡MARCHA P2!»
 *   aviso    cuatro y otros cuatro: algo anulado o «tienen prisa»
 *
 * **Para sonar, el navegador pide que alguien toque la pantalla una vez** cada vez que se
 * abre. Instalado en Chrome o Edge (Android o el ordenador), suena sin eso. Si no puede, la
 * pantalla lo dice en grande, y el primer toque lo despierta (`despertar`).
 */

type Nota = readonly [frecuencia: number, empieza: number, dura: number];

/** El tono del pitido: agudo, el de las impresoras de cocina, que se oye por encima del ruido. */
const TONO = 2600;
/** Lo que dura cada pitido y lo que va de uno al siguiente, en segundos. */
const PITIDO = 0.07;
const PASO = 0.12;

/** Cuatro pitidos seguidos, desde `desde`. */
function cuatroPitidos(desde: number): readonly Nota[] {
  return [0, 1, 2, 3].map((i) => [TONO, desde + i * PASO, PITIDO] as const);
}

const LAS_NOTAS: Readonly<Record<Sonido, readonly Nota[]>> = {
  nueva: cuatroPitidos(0),
  marcha: cuatroPitidos(0),
  aviso: [...cuatroPitidos(0), ...cuatroPitidos(0.75)],
};

/** El volumen de cada pitido: fuerte (antes, 0,5 con un tono suave, sonaba bajito). */
const VOLUMEN = 0.85;

let contexto: AudioContext | null = null;
const oyentes = new Set<() => void>();

function elContexto(): AudioContext | null {
  if (contexto !== null) return contexto;
  if (typeof window === 'undefined' || typeof window.AudioContext !== 'function') return null;
  contexto = new window.AudioContext();
  contexto.addEventListener('statechange', () => {
    for (const oyente of oyentes) oyente();
  });
  return contexto;
}

/** Si ahora mismo puede sonar (el navegador ya lo deja). */
export function puedeSonar(): boolean {
  return elContexto()?.state === 'running';
}

/** Para la pantalla: avisa cuando cambia si puede sonar. */
export function alCambiarSiSuena(oyente: () => void): () => void {
  oyentes.add(oyente);
  return () => {
    oyentes.delete(oyente);
  };
}

/** Con un toque en la pantalla: el navegador deja sonar desde ahí. */
export function despertar(): void {
  void elContexto()?.resume();
}

export function tocar(sonido: Sonido): void {
  const ctx = elContexto();
  if (ctx === null) return;
  if (ctx.state !== 'running') void ctx.resume();
  const ahora = ctx.currentTime;
  for (const [frecuencia, empieza, dura] of LAS_NOTAS[sonido]) {
    const oscilador = ctx.createOscillator();
    const volumen = ctx.createGain();
    // Cuadrada: es la que pita, y la que más se oye con el mismo volumen.
    oscilador.type = 'square';
    oscilador.frequency.value = frecuencia;
    // Entra y sale en un instante (seco, como un pitido), sin el chasquido de cortarlo de golpe.
    volumen.gain.setValueAtTime(0.0001, ahora + empieza);
    volumen.gain.exponentialRampToValueAtTime(VOLUMEN, ahora + empieza + 0.005);
    volumen.gain.setValueAtTime(VOLUMEN, ahora + empieza + dura - 0.01);
    volumen.gain.exponentialRampToValueAtTime(0.0001, ahora + empieza + dura);
    oscilador.connect(volumen).connect(ctx.destination);
    oscilador.start(ahora + empieza);
    oscilador.stop(ahora + empieza + dura + 0.02);
  }
}

/**
 * **El aviso de un pedido de una plataforma** (M29 · 1 · 2, 0183; maqueta): una campanada de dos
 * tonos, dos veces, distinta de los pitidos de la cocina para que se sepa que es Uber Eats. Quien la
 * llama la repite hasta que se acepta o se rechaza.
 */
export function tocarLaCampanada(): void {
  const ctx = elContexto();
  if (ctx === null) return;
  if (ctx.state !== 'running') void ctx.resume();
  const ahora = ctx.currentTime;
  const notas: readonly Nota[] = [0, 0.36].flatMap((d) => [
    [1046, d, 0.16] as const,
    [784, d + 0.17, 0.16] as const,
  ]);
  for (const [frecuencia, empieza, dura] of notas) {
    const oscilador = ctx.createOscillator();
    const volumen = ctx.createGain();
    oscilador.type = 'square';
    oscilador.frequency.value = frecuencia;
    volumen.gain.setValueAtTime(0.0001, ahora + empieza);
    volumen.gain.exponentialRampToValueAtTime(VOLUMEN * 0.6, ahora + empieza + 0.02);
    volumen.gain.exponentialRampToValueAtTime(0.0001, ahora + empieza + dura);
    oscilador.connect(volumen).connect(ctx.destination);
    oscilador.start(ahora + empieza);
    oscilador.stop(ahora + empieza + dura + 0.02);
  }
}
