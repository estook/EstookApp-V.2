import {
  elNombreCortoDelPase,
  lasHorasParaRevisar,
  llevaDemasiado,
  MINUTOS_PARA_REVISAR,
  PASE_DEL_POSTRE,
  type ComoVaLaMesa,
  type PorQueSeRetrasa,
} from '@estook/dominio';
import type { CuentaEnElPlano, ElPlano, EstadoDeLaMesa } from '../datos/tipos.ts';

/**
 * **Lo que dice cada mesa en el plano** (el sistema de estados, 0163), sin pintar nada: «Sin pedir
 * 4'», «P1 · 2/3», «P1 listo», «Marchar P2», «Cobro». Lo usan la mesa del plano, lo de la barra,
 * «Ahora» y la leyenda.
 *
 * En la casilla del móvil la palabra y los minutos van en líneas distintas (`laPalabra` y
 * `losMinutos`): en un tercio de pantalla no caben juntos sin cortarse.
 */

/** «12'», «1 h 05'»: corto, que en una casilla de tres en fila no cabe «minutos». */
export function minutosCortos(minutos: number): string {
  if (minutos < 60) return `${String(minutos)}'`;
  return `${String(Math.floor(minutos / 60))} h ${String(minutos % 60).padStart(2, '0')}'`;
}

/**
 * **Los minutos dentro de la mesa** (el boceto de Richi, 6-dic): con su reloj delante y la palabra,
 * «6 min», «1 h 05». En la mesa caben; en la lista de «Ahora» siguen cortos.
 */
export function minutosEnLaMesa(minutos: number): string {
  if (minutos < 60) return `${String(minutos)} min`;
  return `${String(Math.floor(minutos / 60))} h ${String(minutos % 60).padStart(2, '0')}`;
}

/**
 * **Lo que lleva hecho la cocina**, de 0 a 1, para la barra de debajo de «P1 · 2/4» (el boceto de
 * Richi, 6-dic): de todos los pases en marcha a la vez. Nulo si no hay nada en marcha.
 */
export function loHechoEnCocina(cuenta: CuentaEnElPlano): number | null {
  const enMarcha = cuenta.enMarcha ?? [];
  const de = enMarcha.reduce((suma, p) => suma + p.de, 0);
  if (de <= 0) return null;
  return Math.min(1, enMarcha.reduce((suma, p) => suma + p.hechos, 0) / de);
}

/**
 * **Lo que dice una API de antes** (0131 a 0162): la web se publica al fusionar y la API se despliega
 * después. Entretanto, «esperando» es cocina, «comiendo» es listo y la bebida es «Bebidas»; y lo que
 * no se conoce, una mesa abierta sin pedir, para que la sala no se caiga.
 */
const DE_ANTES: Readonly<Record<string, EstadoDeLaMesa>> = {
  esperando: 'cocina',
  comiendo: 'listo',
  bebida_en_camino: 'bebidas',
  bebida_lista: 'bebidas',
};

const DE_HOY: ReadonlySet<string> = new Set<EstadoDeLaMesa>([
  'libre',
  'sin_pedir',
  'por_mandar',
  'bebidas',
  'cocina',
  'listo',
  'toca_marchar',
  'para_cobrar',
]);

/** Un estado que llega de la API, en los siete de ahora (0163). */
export function elEstadoDeHoy(
  estado: string | undefined,
  cuenta: CuentaEnElPlano | null,
): EstadoDeLaMesa {
  if (cuenta === null) return 'libre';
  const que = estado ?? cuenta.comoVa;
  if (que !== undefined && DE_HOY.has(que) && que !== 'libre') return que as EstadoDeLaMesa;
  if (que !== undefined && que in DE_ANTES) return DE_ANTES[que] ?? 'sin_pedir';
  // Una API muy de antes, que no dice cómo va: por lo que toca hacer.
  switch (cuenta.loSiguiente.que) {
    case 'pedir':
      return 'sin_pedir';
    case 'mandar':
      return 'por_mandar';
    case 'marchar':
      return 'toca_marchar';
    case 'cobrar':
      return 'listo';
  }
}

/** El plano tal cual llega, con cada mesa y cada cuenta en los estados de ahora. */
export function elPlanoDeHoy(plano: ElPlano): ElPlano {
  const deHoy = (c: CuentaEnElPlano): CuentaEnElPlano => ({
    ...c,
    comoVa: elEstadoDeHoy(c.comoVa, c) as ComoVaLaMesa,
  });
  return {
    ...plano,
    zonas: plano.zonas.map((z) => ({
      ...z,
      mesas: z.mesas.map((m) =>
        m.cuenta === null
          ? { ...m, estado: 'libre' }
          : { ...m, estado: elEstadoDeHoy(m.estado, m.cuenta), cuenta: deHoy(m.cuenta) },
      ),
    })),
    sinMesa: plano.sinMesa.map(deHoy),
  };
}

/** «P1 · 2/3», o varios a la vez: «P2 1/4 · P3 0/1». Con «Marcha y pasa», «M/P · 5/8». */
function loDeLaCocina(cuenta: CuentaEnElPlano): string {
  const enMarcha = cuenta.enMarcha ?? [];
  const nombre = (pase: number | null) => (pase === null ? 'M/P' : elNombreCortoDelPase(pase));
  if (enMarcha.length === 0) return 'En cocina';
  if (enMarcha.length === 1) {
    const [p] = enMarcha;
    return p === undefined
      ? 'En cocina'
      : `${nombre(p.pase)} · ${String(p.hechos)}/${String(p.de)}`;
  }
  return enMarcha.map((p) => `${nombre(p.pase)} ${String(p.hechos)}/${String(p.de)}`).join(' · ');
}

/**
 * **Por qué está en rojo** (0169), o nulo si va bien. Con una API de antes, que solo dice si está en
 * rojo, también nulo: la mesa se pinta roja con lo suyo, como antes.
 */
export function elPorQue(cuenta: CuentaEnElPlano): PorQueSeRetrasa | null {
  return cuenta.retrasoPor?.por ?? null;
}

/**
 * **El rojo, en palabras** (0169), para «Ahora» y para quien no ve: «sin pedir», «bebida sin
 * servir», «la cocina va tarde»…
 */
export function elPorQueEnPalabras(por: PorQueSeRetrasa): string {
  switch (por) {
    case 'pedir':
      return 'sin pedir';
    case 'mandar':
      return 'algo sin mandar';
    case 'cocina':
      return 'la cocina va tarde';
    case 'bebida':
      return 'bebida sin servir';
    case 'marchar':
      return 'sin marchar';
    case 'cobro':
      return 'esperan para pagar';
  }
}

/**
 * La palabra de cómo va: «Sin pedir», «P1 · 2/3», «P1 listo», «Marchar P2», «Cobro». **En rojo por una
 * bebida, «Sin servir»** (0169; Richi, 7-dic: «otras salen listo en rojo… no entiendo»): «Todo listo»
 * en rojo no decía qué pasaba. En los demás rojos, lo de su estado ya lo dice.
 */
export function laPalabra(estado: EstadoDeLaMesa, cuenta: CuentaEnElPlano): string {
  // Hasta que Estook dice que sí (0215).
  if (estado !== 'libre' && cuenta.enviando === true) return 'Enviando';
  if (estado !== 'libre' && elPorQue(cuenta) === 'bebida') return 'Sin servir';
  switch (estado) {
    case 'libre':
      return 'Libre';
    case 'sin_pedir':
      return 'Sin pedir';
    case 'por_mandar':
      return 'Sin mandar';
    case 'bebidas':
      return 'Bebidas';
    case 'cocina':
      return loDeLaCocina(cuenta);
    case 'listo':
      return cuenta.paseListo === undefined || cuenta.paseListo === null
        ? 'Todo listo'
        : `${elNombreCortoDelPase(cuenta.paseListo)} listo`;
    case 'toca_marchar':
      return cuenta.loSiguiente.que === 'marchar'
        ? `Marchar ${elQueSeMarcha(cuenta.loSiguiente.pase)}`
        : 'Marchar';
    case 'para_cobrar':
      return 'Cobro';
  }
}

/**
 * **La palabra, para la casilla del móvil** (un tercio de pantalla): con varios pases en cocina, el
 * primero y cuántos más, «P2 0/1 +1». Entera, en el ordenador y para quien no ve.
 */
export function laPalabraCorta(estado: EstadoDeLaMesa, cuenta: CuentaEnElPlano): string {
  const enMarcha = cuenta.enMarcha ?? [];
  const [p] = enMarcha;
  if (
    estado !== 'cocina' ||
    enMarcha.length < 2 ||
    p === undefined ||
    cuenta.enviando === true ||
    elPorQue(cuenta) === 'bebida'
  )
    return laPalabra(estado, cuenta);
  const nombre = p.pase === null ? 'M/P' : elNombreCortoDelPase(p.pase);
  return `${nombre} ${String(p.hechos)}/${String(p.de)} +${String(enMarcha.length - 1)}`;
}

/** «P2», y el postre en corto y en minúscula, como en «Marchar post.». */
export function elQueSeMarcha(pase: number): string {
  return pase >= PASE_DEL_POSTRE ? 'post.' : elNombreCortoDelPase(pase);
}

/**
 * Los minutos de lo que dice, si los tiene (0163): sin pedir, desde que se sentaron; sin mandar,
 * desde que se apuntó (0169); en cocina, desde que se marchó; bebidas, desde la que espera (0167);
 * listo y marchar, desde que salió; cobro, desde que la pidieron. **En rojo, los de lo que se
 * retrasa** (0169): «Sin servir», desde que se pidió la bebida. Nulo en lo demás.
 */
export function losMinutos(estado: EstadoDeLaMesa, cuenta: CuentaEnElPlano): number | null {
  if (cuenta.enviando === true) return null;
  if (estado !== 'libre' && cuenta.retrasoPor !== undefined && cuenta.retrasoPor !== null) {
    return cuenta.retrasoPor.minutos;
  }
  // Una API de antes no dice los minutos del estado: sin pedir, los de sentados, que son esos.
  if (estado === 'sin_pedir') return cuenta.minutosEnElEstado ?? cuenta.minutos;
  if (
    // Sin mandar, desde que se apuntó (0169): una API de antes no los dice, y no salen.
    estado === 'por_mandar' ||
    // Con solo bebidas, desde la que espera (0167; Richi, 6-dic: «no salía el temporizador»).
    estado === 'bebidas' ||
    estado === 'cocina' ||
    estado === 'listo' ||
    estado === 'toca_marchar' ||
    estado === 'para_cobrar'
  ) {
    return cuenta.minutosEnElEstado ?? null;
  }
  return null;
}

/** Lo que dice una cuenta, entero: «P1 · 2/3 12'». Para quien no ve, y donde cabe. */
export function loQueDice(estado: EstadoDeLaMesa, cuenta: CuentaEnElPlano): string {
  const minutos = losMinutos(estado, cuenta);
  const palabra = laPalabra(estado, cuenta);
  return minutos === null ? palabra : `${palabra} ${minutosCortos(minutos)}`;
}

/**
 * **Abierta demasiado tiempo** (el rediseño, 0148): se quedó sin cobrar o sin cerrar. Desde la 0169,
 * en el dominio, porque la entrada del TPV la cuenta igual que «Ahora»; desde la 0170, 2 h 30 de
 * fábrica y cada local lo cambia en Ajustes › Colores.
 */
export { lasHorasParaRevisar, llevaDemasiado, MINUTOS_PARA_REVISAR };
