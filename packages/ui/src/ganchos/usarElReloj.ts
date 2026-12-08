import { useCallback, useRef, useSyncExternalStore } from 'react';

/**
 * **El reloj de la pantalla, en vivo** (Richi, 8-dic: «tiene que ser live, todo el rato, tanto la
 * app como el TPV»): uno solo para toda la página, que late **en cada segundo en punto** y avisa a
 * quien lo mira. Antes cada pantalla tenía el suyo (15 s el del PIN, 30 s la cocina) o leía la hora
 * al pintarse, y los minutos no se movían hasta que llegaba otra lectura de la API.
 *
 * - **En el segundo en punto**: el siguiente latido se pide para el siguiente segundo exacto, así un
 *   reloj «12:41» cambia a «12:42» en ese mismo segundo, no hasta 15 s después.
 * - **Al volver a la pantalla** (el aparato se despierta, se vuelve a la pestaña) late al momento: un
 *   navegador duerme los temporizadores de lo que no se ve.
 * - **Solo late si alguien mira**: sin nadie suscrito, no hay temporizador.
 *
 * La hora **solo se pinta**: lo que se hace (cobrar, fichar, marchar) lo fecha el servidor.
 */

type Oyente = () => void;

const oyentes = new Set<Oyente>();
let ahora = Date.now();
let temporizador: ReturnType<typeof setTimeout> | null = null;

function latir(): void {
  ahora = Date.now();
  for (const oyente of oyentes) oyente();
}

function programar(): void {
  // Al siguiente segundo en punto, más un poco para no caer justo antes.
  const espera = 1_000 - (Date.now() % 1_000) + 5;
  temporizador = setTimeout(() => {
    latir();
    programar();
  }, espera);
}

function alVolver(): void {
  if (typeof document !== 'undefined' && document.visibilityState === 'visible') latir();
}

function escuchar(oyente: Oyente): () => void {
  oyentes.add(oyente);
  if (oyentes.size === 1) {
    ahora = Date.now();
    programar();
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', alVolver);
    if (typeof window !== 'undefined') window.addEventListener('focus', alVolver);
  }
  return () => {
    oyentes.delete(oyente);
    if (oyentes.size === 0) {
      if (temporizador !== null) clearTimeout(temporizador);
      temporizador = null;
      if (typeof document !== 'undefined')
        document.removeEventListener('visibilitychange', alVolver);
      if (typeof window !== 'undefined') window.removeEventListener('focus', alVolver);
    }
  };
}

function laHora(): number {
  return ahora;
}

/**
 * La hora del aparato en milisegundos, que **cambia cada segundo**. `cada` redondea hacia abajo
 * (60_000 para lo que solo enseña minutos): la pantalla solo se vuelve a pintar cuando cambia lo que
 * se ve, aunque el reloj lata cada segundo.
 */
export function usarElReloj(cada = 1_000): number {
  const ms = useSyncExternalStore(escuchar, laHora, laHora);
  return cada <= 1 ? ms : ms - (ms % cada);
}

/**
 * **Lo que se calcula con la hora, sin repintar de más**: `calcular` se vuelve a hacer cada segundo,
 * pero la pantalla solo se repinta si el resultado cambia según `igual` (un plano entero de mesas
 * no se vuelve a dibujar cada segundo si ningún minuto ha cambiado).
 */
export function usarConElReloj<T>(
  calcular: (ahora: number) => T,
  igual: (a: T, b: T) => boolean,
): T {
  const ultimo = useRef<{ readonly valor: T } | null>(null);
  const calculo = useRef(calcular);
  calculo.current = calcular;
  const elValor = useCallback((): T => {
    const nuevo = calculo.current(ahora);
    const antes = ultimo.current;
    if (antes !== null && igual(antes.valor, nuevo)) return antes.valor;
    ultimo.current = { valor: nuevo };
    return nuevo;
    // `igual` es una regla fija de quien lo usa.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Si cambian los datos (otra `calcular`), React lo pide al pintar; si solo pasa el tiempo, al latir.
  return useSyncExternalStore(escuchar, elValor, elValor);
}

/**
 * **La hora del servidor, en vivo**: la del aparato más lo que se adelanta o se atrasa respecto a la
 * de la API (`leidoEn`, que la API pone al leer, y `recibidoEn`, cuando llegó aquí). Así los minutos
 * de una mesa son los mismos en todos los aparatos aunque uno tenga la hora mal puesta.
 */
export function laDiferenciaConElServidor(
  leidoEn: string | null | undefined,
  recibidoEn: number,
): number {
  if (leidoEn === null || leidoEn === undefined) return 0;
  const delServidor = Date.parse(leidoEn);
  if (Number.isNaN(delServidor) || recibidoEn <= 0) return 0;
  return delServidor - recibidoEn;
}

/** Para las pruebas: late ya, como si pasara un segundo. */
export function latirYa(): void {
  latir();
}
