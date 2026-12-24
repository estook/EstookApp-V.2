import { useEffect, useState, type CSSProperties } from 'react';
import {
  IconoAtencion,
  IconoAvisos,
  IconoBien,
  IconoCobrar,
  IconoComanda,
  IconoEnviar,
  IconoFogon,
  IconoModoCocina,
  IconoPersona,
  IconoReloj,
  IconoSilla,
  IconoVino,
  type Icono,
} from '@estook/iconos';
import type { PorQueSeRetrasa } from '@estook/dominio';
import { fondoDegradado, usarElReloj } from '@estook/ui';
import { abrirlaPisaLaReserva } from '../reservas/logica.ts';
import type { CuentaEnElPlano, EstadoDeLaMesa, MesaDelPlano, UnaReserva } from '../datos/tipos.ts';
import {
  elPorQue,
  elPorQueEnPalabras,
  laPalabra,
  laPalabraCorta,
  lasHorasParaRevisar,
  llevaDemasiado,
  losMinutos,
  MINUTOS_PARA_REVISAR,
  loQueDice,
  loHechoEnCocina,
  minutosEnLaMesa,
} from '../logica/comoVaLaMesa.ts';
import { euros } from '../logica/texto.ts';
import { usarElLatido } from '../ganchos/usarElLatido.ts';
import { redondeoDeLaForma } from './dibujo.tsx';
import { usarQueQuepa } from '../ganchos/usarQueQuepa.ts';
import { usarElSitio, usarElSitioDerecho } from '../ganchos/usarElSitio.ts';
import { lasSillas } from './sillas.ts';
import { Avatar } from '../inicio/Avatar.tsx';
import { DORADO } from '../mesa/Pagado.tsx';

/**
 * **La cifra de la mesa en el plano** (0167): con algo pagado, lo que falta por cobrar; si no, el
 * total. Una API de antes no dice lo pagado: el total, como siempre.
 */
export function laCifraDeLaMesa(cuenta: CuentaEnElPlano): number {
  return (cuenta.pagadoCentimos ?? 0) > 0 && cuenta.pendienteCentimos !== undefined
    ? cuenta.pendienteCentimos
    : cuenta.totalCentimos;
}

/**
 * **Una mesa en el plano, sin abrirla** (T2, Anexo 11.8; rehecha en el rediseño, 0148 y 0162): su
 * nombre, **su estado con color, icono y texto** (nunca solo el color, B1), cuánto lleva, sus
 * comensales, su total y **las iniciales de su camarero**.
 *
 * **Los siete estados de Richi** (4-dic, 0163), en colores sólidos con el texto que contrasta
 * encima, los mismos en oscuro y en claro: sin pedir (amarillo, y «Sin mandar» con él), bebidas
 * (azul), cocina con sus platos (naranja, «P1 · 2/3»), listo (verde, «P1 listo» o «Todo listo»),
 * marchar (morado) y cobro (magenta). **El retraso** la pone en rojo con su triángulo, y dice por
 * qué (0169): lo de su estado, o «Sin servir» si es una bebida; **la campanita**, lo que la cocina
 * acaba de sacar.
 *
 * **Sus sillas**, tantas como plazas, alrededor (`sillas.ts`). Y **la mesa abierta más de seis
 * horas**, con el borde rojo de puntos: se quedó sin cobrar o sin cerrar. Desde la 0169 sin el «!»,
 * que se confundía con el triángulo del retraso (Richi, 7-dic: «en rojo con avisos… no entiendo»).
 *
 * En la tablet y en la caja va donde se dibujó, con su forma y su giro; en el móvil, en su
 * casilla de la cuadrícula.
 */

/** **El pulso** de la mesa (0163): uno solo, el de lo más importante. Nulo, quieta. */
export type ElPulso = 'fuerte' | 'medio' | 'suave' | 'breve' | null;

const CLASE_DEL_PULSO: Readonly<Record<Exclude<ElPulso, null>, string>> = {
  fuerte: 'llama-fuerte',
  medio: 'llama',
  suave: 'llama-suave',
  breve: 'llama-breve',
};

export interface ComoSeVe {
  /** El color de la mesa, su texto y su borde. */
  readonly caja: string;
  /**
   * Su color, para el brillo de cristal y para el pulso (el rediseño del TPV, 0162). Nulo en la
   * libre, que es de cristal.
   */
  readonly color: string | null;
  /**
   * **El pulso que lleva siempre** (0163): sin pedir, suave y lento; marchar y cobro, medio; el
   * retraso, fuerte. Bebidas, cocina y listo, ninguno: la cocina y lo listo laten unos segundos al
   * cambiar (`breve`), no siempre.
   */
  readonly pulso: ElPulso;
  /** El color de sus sillas, el mismo de la mesa con menos fuerza. */
  readonly sillas: string;
  readonly icono: Icono;
}

/**
 * **Cada estado, su color y su icono** (Richi, 4-dic): la silla de la libre, el bloc de «Sin pedir»,
 * la copa de «Bebidas», el gorro de la cocina, el check de «Listo», la llama de «Marchar» y la
 * tarjeta del cobro. Nunca solo el color (B1): el icono y la palabra dicen lo mismo.
 */
const COMO_SE_VE: Readonly<Record<EstadoDeLaMesa, ComoSeVe>> = {
  libre: {
    caja: 'mesa-libre-vidrio',
    color: null,
    pulso: null,
    sillas: 'bg-[var(--silla-libre)]',
    icono: IconoSilla,
  },
  sin_pedir: {
    caja: 'mesa-con-brillo mesa-ocupada text-sobre-mesa-sin-pedir',
    color: 'var(--color-mesa-sin-pedir)',
    pulso: 'suave',
    sillas: 'bg-mesa-sin-pedir/60',
    icono: IconoComanda,
  },
  por_mandar: {
    caja: 'mesa-con-brillo mesa-ocupada text-sobre-mesa-sin-pedir',
    color: 'var(--color-mesa-sin-pedir)',
    pulso: 'suave',
    sillas: 'bg-mesa-sin-pedir/60',
    icono: IconoEnviar,
  },
  bebidas: {
    caja: 'mesa-con-brillo mesa-ocupada text-sobre-mesa-bebidas',
    color: 'var(--color-mesa-bebidas)',
    pulso: null,
    sillas: 'bg-mesa-bebidas/60',
    icono: IconoVino,
  },
  cocina: {
    caja: 'mesa-con-brillo mesa-ocupada text-sobre-mesa-cocina',
    color: 'var(--color-mesa-cocina)',
    pulso: null,
    sillas: 'bg-mesa-cocina/60',
    icono: IconoModoCocina,
  },
  listo: {
    caja: 'mesa-con-brillo mesa-ocupada text-sobre-mesa-listo',
    color: 'var(--color-mesa-listo)',
    pulso: null,
    sillas: 'bg-mesa-listo/60',
    icono: IconoBien,
  },
  toca_marchar: {
    caja: 'mesa-con-brillo mesa-ocupada text-sobre-mesa-marchar',
    color: 'var(--color-mesa-marchar)',
    pulso: 'medio',
    sillas: 'bg-mesa-marchar/60',
    icono: IconoFogon,
  },
  para_cobrar: {
    caja: 'mesa-con-brillo mesa-ocupada text-sobre-mesa-cuenta',
    color: 'var(--color-mesa-cuenta)',
    pulso: 'medio',
    sillas: 'bg-mesa-cuenta/60',
    icono: IconoCobrar,
  },
};

/**
 * **Cómo se ve una mesa** (0163). **El retraso** la pinta de rojo con su pulso fuerte y el icono de lo
 * que se retrasa (0169): el de su estado, o la copa si es una bebida sin servir.
 *
 * **Lo que no conoce no tumba la sala** (Sentry, 5-nov): un estado que esta pestaña no conoce se ve
 * como una mesa abierta, y al recargar ya lo conoce.
 */
export function comoSeVe(
  estado: EstadoDeLaMesa,
  retraso = false,
  por: PorQueSeRetrasa | null = null,
): ComoSeVe {
  // Lo que llega de la API puede ser más nuevo que esta pestaña: aquí no se da por conocido.
  const conocidos: Readonly<Partial<Record<string, ComoSeVe>>> = COMO_SE_VE;
  const como = conocidos[estado] ?? COMO_SE_VE.sin_pedir;
  if (!retraso || como.color === null) return como;
  return {
    caja: 'mesa-con-brillo mesa-ocupada text-sobre-mesa-retraso',
    color: 'var(--color-mesa-retraso)',
    pulso: 'fuerte',
    sillas: 'bg-mesa-retraso/60',
    icono: por === 'bebida' ? IconoVino : como.icono,
  };
}

/** La clase del pulso, para el aro que va por fuera de la mesa. */
function laClaseDelPulso(pulso: ElPulso): string | null {
  return pulso === null ? null : CLASE_DEL_PULSO[pulso];
}

/**
 * **Las maneras de colocar lo de dentro** (0170), de la que se prefiere a la que menos: en columna;
 * el estado y los minutos en una línea; el número a la izquierda y lo demás a su lado (la mesa
 * alargada de diez, baja y ancha); y las dos cosas a la vez. En la cuadrícula del móvil, las casillas
 * son todas iguales: en columna o con los minutos al lado.
 */
const TODAS_LAS_MANERAS = ['columna', 'junto', 'fila', 'fila-junto'] as const;
const EN_LA_CUADRICULA = ['columna', 'junto'] as const;
const SOLO_EN_COLUMNA = ['columna'] as const;

/** Lo que dice la mesa debajo de su nombre. */
export function comoVaLaMesa(mesa: MesaDelPlano): string {
  return mesa.cuenta === null
    ? `Libre · ${String(mesa.plazas)}`
    : loQueDice(mesa.estado, mesa.cuenta);
}

/** El icono de cada estado: va siempre con su texto (B1). */
function IconoDelEstado({ como }: { readonly como: ComoSeVe }) {
  const Dibujo = como.icono;
  return <Dibujo size={16} aria-hidden className="shrink-0" />;
}

/**
 * **Quién la lleva**, en su círculo de color en la esquina (el rediseño del TPV, 0162): cada
 * camarero el suyo, el mismo que en la barra de arriba; **las mías, con el aro blanco**.
 */
export function Pastilla({
  cuenta,
  enLaEsquina = 'fuera',
}: {
  readonly cuenta: CuentaEnElPlano;
  /**
   * En el plano, por fuera de la esquina; en la cuadrícula del móvil, por dentro (el repaso del
   * 6-dic: por fuera chocaba con el triángulo de la mesa de al lado); en una tarjeta, en su fila.
   */
  readonly enLaEsquina?: 'fuera' | 'dentro' | false;
}) {
  if (cuenta.iniciales === null) return null;
  return (
    <span
      title={cuenta.camarero ?? undefined}
      className={[
        'rounded-redondo',
        enLaEsquina === 'fuera'
          ? 'absolute -right-e2 -top-e2 z-10'
          : enLaEsquina === 'dentro'
            ? 'absolute right-[6px] top-[6px] z-10'
            : 'shrink-0',
        cuenta.esMia ? 'shadow-[0_0_0_2px_#ffffff]' : 'shadow-[0_0_0_2px_var(--color-fondo)]',
      ].join(' ')}
    >
      <Avatar nombre={cuenta.camarero ?? cuenta.iniciales} iniciales={cuenta.iniciales} lado={25} />
    </span>
  );
}

/**
 * **El triángulo del retraso**, arriba a la izquierda (0163): blanco con el triángulo rojo, que sobre
 * la mesa roja se ve. Solo el retraso lo lleva (0169): la mesa abierta demasiado ya no, que con el
 * mismo dibujo parecía otro retraso; ella lleva el borde rojo de puntos.
 */
function Exclamacion({ dentro }: { readonly dentro: boolean }) {
  return (
    <span
      aria-hidden
      className={[
        'absolute z-10 flex size-6 items-center justify-center rounded-redondo bg-white text-[var(--color-mesa-retraso)] shadow-md',
        dentro ? 'left-[6px] top-[6px]' : '-left-e2 -top-e2',
      ].join(' ')}
    >
      <IconoAtencion size={14} strokeWidth={2.4} />
    </span>
  );
}

/**
 * **La campanita** (0163): la cocina acaba de sacar algo. Va abajo a la izquierda, pase lo que pase
 * con el color de la mesa, y se va sola a los minutos del local.
 */
function Campana({ dentro }: { readonly dentro: boolean }) {
  return (
    <span
      aria-hidden
      className={[
        'absolute z-10 flex size-6 items-center justify-center rounded-redondo bg-white text-[#15803d] shadow-md',
        dentro ? 'bottom-[6px] left-[6px]' : '-bottom-e2 -left-e2',
      ].join(' ')}
    >
      <IconoAvisos size={14} strokeWidth={2.4} />
    </span>
  );
}

/**
 * **Si faltan bebidas por sacar** (0199, punto 3): algo pedido a la barra que la sala no ha marcado
 * servido. Es lo mismo que ya mira el retraso de la bebida, así que se apaga a la vez: al servirlas
 * todas, con «Servido» de la mesa entera o al cobrar. Una API de antes no lo dice: sin copa.
 */
export function faltanBebidas(cuenta: CuentaEnElPlano | null): boolean {
  return cuenta?.sabe?.bebidaPorServir === true && cuenta.pagada !== true;
}

/** Lo que tarda la copa en irse: lo mismo que su animación (`copa-que-se-va`, en los estilos). */
const LO_QUE_TARDA_EN_IRSE = 250;

/**
 * **La copa de las bebidas** (0199, punto 3), abajo a la derecha: quedan bebidas por sacar. **Es solo
 * un añadido** (Richi, 19-dic: «las mesas funcionan muy bien, no quiero cagarla con eso»): no toca ni
 * el color, ni el estado, ni el texto, ni los minutos, ni las otras marcas, ni lo que pasa al tocar la
 * mesa (por eso no recoge el dedo). Lo vigila `MesaEnElPlano.prueba.ts`. En la cuadrícula del móvil
 * asoma por fuera, que por dentro tapaba los minutos.
 */
function Copa({ faltan, dentro }: { readonly faltan: boolean; readonly dentro: boolean }) {
  const [seVe, setSeVe] = useState(faltan);
  useEffect(() => {
    if (faltan) {
      setSeVe(true);
      return;
    }
    const reloj = setTimeout(() => {
      setSeVe(false);
    }, LO_QUE_TARDA_EN_IRSE);
    return () => {
      clearTimeout(reloj);
    };
  }, [faltan]);
  if (!faltan && !seVe) return null;
  return (
    <span
      aria-hidden
      data-copa
      className={[
        'pointer-events-none absolute z-10 flex size-6 items-center justify-center rounded-redondo bg-white text-[var(--color-mesa-bebidas)] shadow-md',
        faltan ? 'copa-que-llega' : 'copa-que-se-va',
        dentro ? '-bottom-e1 -right-e1' : '-bottom-e2 -right-e2',
      ].join(' ')}
    >
      <IconoVino size={14} strokeWidth={2.4} />
    </span>
  );
}

/**
 * **El distintivo del taburete** (0171; Richi, 8-dic: «un solo distintivo en la esquina, con un
 * símbolo reconocible»). En un taburete solo caben el número y el color: esto dice en una esquina
 * **lo más importante**, con el mismo icono que en las mesas. Primero el retraso, luego la cuenta
 * pedida, lo que acaba de sacar la cocina, el efectivo en la caja y «Pagada»; si no hay nada de eso,
 * el icono de su estado (sin pedir, sin mandar, bebidas, cocina, listo, marchar o cobro). Uno solo,
 * para que se lea de un vistazo.
 */
export function elDistintivoDelTaburete(
  estado: EstadoDeLaMesa,
  cuenta: CuentaEnElPlano,
  como: ComoSeVe,
): { readonly icono: Icono; readonly color: string; readonly dice: string } | null {
  if (cuenta.retraso === true) {
    return { icono: IconoAtencion, color: 'var(--color-mesa-retraso)', dice: 'con retraso' };
  }
  if (cuenta.cuentaPedida === true && estado !== 'para_cobrar') {
    return { icono: IconoCobrar, color: 'var(--color-mesa-cuenta)', dice: 'cuenta pedida' };
  }
  if (cuenta.campana === true) {
    return {
      icono: IconoAvisos,
      color: 'var(--color-mesa-listo)',
      dice: 'la cocina acaba de sacar algo',
    };
  }
  if ((cuenta.pendientes ?? []).length > 0) {
    return { icono: IconoCobrar, color: 'var(--color-mesa-cuenta)', dice: 'cobro en caja' };
  }
  if (cuenta.pagada === true) {
    return { icono: IconoBien, color: '#a16207', dice: 'pagada' };
  }
  return como.color === null ? null : { icono: como.icono, color: como.color, dice: 'su estado' };
}

function DistintivoDelTaburete({
  distintivo,
  dentro,
}: {
  readonly distintivo: { readonly icono: Icono; readonly color: string };
  readonly dentro: boolean;
}) {
  const ElIcono = distintivo.icono;
  return (
    <span
      aria-hidden
      data-distintivo
      style={{ color: distintivo.color }}
      className={[
        'absolute z-10 flex size-6 items-center justify-center rounded-redondo bg-white shadow-md',
        dentro ? 'left-[6px] top-[6px]' : '-left-e2 -top-e2',
      ].join(' ')}
    >
      <ElIcono size={14} strokeWidth={2.4} />
    </span>
  );
}

export function MesaEnElPlano({
  mesa,
  reserva = null,
  juntaCon = null,
  enElPlano,
  elegida = false,
  soloElDibujo = false,
  minutosParaRevisar = MINUTOS_PARA_REVISAR,
  alTocar,
}: {
  readonly mesa: MesaDelPlano;
  /**
   * **En el editor de la sala** (0170): la misma mesa, dibujada igual, pero sin tocarse (la mueve
   * el editor) y del tamaño de la pieza que la lleva. Así el editor y la sala son una copia literal.
   */
  readonly soloElDibujo?: boolean;
  /**
   * **La reserva que la espera** (la Ampliación 5 · 1, 0153): si está libre, su hora en violeta y quién
   * viene. Abrirla avisa, sin bloquear.
   */
  readonly reserva?: UnaReserva | null;
  /** La mesa con la que se juntó para una reserva ya sentada: «Con la 7», en vez de «Libre». */
  readonly juntaCon?: string | null;
  /** En la tablet va donde se dibujó; en el móvil, en su casilla de la cuadrícula. */
  readonly enElPlano: boolean;
  /** La que está abierta en la columna de la derecha (0148): se marca para no perderla. */
  readonly elegida?: boolean;
  /** A los cuántos minutos abierta lleva el borde rojo de «A revisar» (0170): los del local. */
  readonly minutosParaRevisar?: number;
  readonly alTocar: () => void;
}) {
  const cuenta = mesa.cuenta;
  const retraso = cuenta?.retraso === true;
  const porQue = cuenta === null ? null : elPorQue(cuenta);
  const enviando = cuenta?.enviando === true;
  const suAspecto = comoSeVe(mesa.estado, retraso, porQue);
  // «Enviando» (0215): su color de siempre, con el dibujo de enviar.
  const como = enviando ? { ...suAspecto, icono: IconoEnviar } : suAspecto;
  // Late tres veces al marchar, al salir un plato o al acabar un pase (0163).
  const late = usarElLatido(
    cuenta !== null && !enviando && (mesa.estado === 'cocina' || mesa.estado === 'listo')
      ? `${mesa.estado}:${laPalabra(mesa.estado, cuenta)}`
      : null,
  );
  const pulso = laClaseDelPulso(como.pulso ?? (late ? 'breve' : null));
  // Donde se dibujó: en el plano del servicio, repartido para llenar la pantalla (elLienzo.ts).
  const sitio = usarElSitio(mesa);
  const derecho = usarElSitioDerecho(mesa);
  const campana = cuenta?.campana === true;
  // En el taburete, un solo distintivo (0171): ahí la copa no se suma.
  const faltan = mesa.forma !== 'taburete' && faltanBebidas(cuenta);
  const pequena = mesa.forma === 'taburete';
  const seHaIdo = cuenta?.suCamareroSeHaIdo === true;
  const demasiado = llevaDemasiado(cuenta, minutosParaRevisar);
  const reservada = cuenta === null && reserva !== null;
  // **Cuenta pedida** (0171, la A): con un pase por marchar, la mesa sigue en lo suyo y lo dice aquí.
  const cuentaPedida = cuenta?.cuentaPedida === true && mesa.estado !== 'para_cobrar';
  // Quién viene, solo en las dos horas de antes: a mediodía, la mesa de la cena sigue «Libre».
  // En vivo (0171): quién viene sale en el minuto en que toca.
  const ahoraMismo = usarElReloj(60_000);
  const pronto = reservada && abrirlaPisaLaReserva(reserva, ahoraMismo);
  const linea = pronto
    ? `${String(reserva.comensales)} · ${reserva.nombre}`
    : cuenta === null && juntaCon !== null
      ? `Con la ${juntaCon}`
      : comoVaLaMesa(mesa);
  const minutos = cuenta === null ? null : losMinutos(mesa.estado, cuenta);
  // Lo que lleva hecho la cocina, para la barra de debajo de «P1 · 2/4» (el boceto de Richi).
  const hecho =
    cuenta === null || enviando || mesa.estado !== 'cocina' ? null : loHechoEnCocina(cuenta);
  // El efectivo que espera en la caja (0145): se ve desde lejos, en la misma mesa.
  const enCaja = (cuenta?.pendientes ?? []).length > 0;
  const avisos = [
    retraso ? (porQue === null ? 'con retraso' : `en rojo: ${elPorQueEnPalabras(porQue)}`) : null,
    campana ? 'la cocina acaba de sacar algo' : null,
    enCaja ? 'cobro pendiente en la caja' : null,
    cuenta?.pagada === true ? 'pagada, sigue abierta' : null,
    cuentaPedida ? 'cuenta pedida' : null,
    seHaIdo ? `${cuenta.camarero ?? 'su camarero'} ha fichado la salida` : null,
    demasiado ? `lleva más de ${lasHorasParaRevisar(minutosParaRevisar)} abierta` : null,
    reservada ? `reservada a las ${reserva.hora}` : null,
    faltan ? 'bebidas sin servir' : null,
  ].filter((a) => a !== null);

  // El color de su estado, para el brillo y para el pulso (0162).
  const color = como.color === null ? undefined : ({ '--color-mesa': como.color } as CSSProperties);
  const forma = enElPlano ? redondeoDeLaForma(mesa.forma) : 'rounded-[22px]';
  const redonda = mesa.forma === 'redonda' || mesa.forma === 'ovalada' || mesa.forma === 'taburete';
  const palabra = cuenta === null ? linea : laPalabra(mesa.estado, cuenta);
  // Lo de dentro cabe siempre (Richi, 4-dic): lo que no cabe se quita y lo que queda se encoge. La
  // clave lleva todo lo que cambia su tamaño, «Pagada» y «Cobro en caja» también (Richi, 7-dic: «sale
  // pagada mal al principio y luego se coloca»); y si algo más cambia, lo ve el gancho.
  const { caja, dentro } = usarQueQuepa(
    enElPlano && redonda,
    enElPlano ? mesa.giro : 0,
    [
      mesa.nombre,
      palabra,
      minutos ?? '',
      cuenta?.personas ?? '',
      cuenta === null ? '' : laCifraDeLaMesa(cuenta),
      cuenta?.pagada === true ? 'pagada' : '',
      cuentaPedida ? 'pedida' : '',
      enCaja ? 'en caja' : '',
      reservada ? reserva.hora : '',
      hecho === null ? '' : 'barra',
    ].join('|'),
    pequena ? SOLO_EN_COLUMNA : enElPlano ? TODAS_LAS_MANERAS : EN_LA_CUADRICULA,
  );
  const boton = (
    <button
      ref={caja}
      type="button"
      onClick={soloElDibujo ? undefined : alTocar}
      tabIndex={soloElDibujo ? -1 : undefined}
      aria-hidden={soloElDibujo || undefined}
      aria-pressed={elegida || undefined}
      aria-label={`Mesa ${mesa.nombre}: ${linea}${avisos.length > 0 ? `, ${avisos.join(', ')}` : ''}`}
      style={color}
      className={[
        // Al pasar el ratón, un aro fino alrededor y nada más (Richi, 6-dic: «se desplaza hacia
        // abajo»): la mesa no crece ni se mueve, ni deja atrás sus sillas. Al tocarla, se hunde un
        // poco desde su centro.
        'flex items-center justify-center overflow-hidden text-center transition-[transform,outline-color] duration-150 active:scale-[0.97]',
        enElPlano ? 'absolute inset-0' : 'relative aspect-[1/0.9] w-full p-e1',
        soloElDibujo ? 'pointer-events-none' : '',
        forma,
        como.caja,
        seHaIdo || demasiado
          ? 'outline outline-[3px] outline-offset-2 outline-mal'
          : 'outline outline-2 outline-offset-[3px] outline-transparent hover:outline-[var(--linea-vidrio-fuerte)]',
        demasiado ? 'outline-dashed' : '',
        elegida ? 'ring-4 ring-texto ring-offset-2 ring-offset-[var(--color-fondo)]' : '',
      ].join(' ')}
    >
      {/* **Lo que pasa, primero** (el boceto de Richi, 6-dic): el número; cómo va, con la barra de
          lo que lleva hecho la cocina; cuánto lleva esperando, con su reloj; y abajo, en pequeño,
          los comensales y el total, que se ven en la cuenta. **Se coloca según la mesa** (0170):
          en columna; con el estado y los minutos en una línea («Sin servir · 21 h 50»); o, en una
          mesa alargada, el número a la izquierda y lo demás a su lado. Lo que no cabe de ninguna
          manera se quita por abajo (`usarQueQuepa`). */}
      <span
        ref={dentro}
        data-manera="columna"
        className="group/mesa relative flex w-max shrink-0 flex-col items-center gap-[3px] data-[manera=fila-junto]:flex-row data-[manera=fila]:flex-row data-[manera=fila-junto]:gap-[10px] data-[manera=fila]:gap-[10px]"
      >
        <span
          data-fila
          className={[
            'whitespace-nowrap font-extrabold leading-none tabular-nums',
            enElPlano ? 'letra-[27px]' : 'letra-[30px]',
          ].join(' ')}
        >
          {mesa.nombre}
        </span>
        {!pequena && (
          <span className="flex flex-col items-center gap-[3px] group-data-[manera=fila-junto]/mesa:items-start group-data-[manera=fila]/mesa:items-start">
            <span className="flex flex-col items-center gap-[3px] group-data-[manera=fila]/mesa:items-start group-data-[manera=fila-junto]/mesa:flex-row group-data-[manera=junto]/mesa:flex-row group-data-[manera=fila-junto]/mesa:gap-[6px] group-data-[manera=junto]/mesa:gap-[6px]">
              <span data-fila className="mt-[1px] flex flex-col items-center gap-[3px]">
                <span
                  className={[
                    'flex items-center justify-center gap-1 whitespace-nowrap leading-tight',
                    cuenta === null
                      ? 'letra-[12.5px] font-semibold opacity-80'
                      : 'letra-[14.5px] font-extrabold',
                  ].join(' ')}
                >
                  {cuenta !== null && <IconoDelEstado como={como} />}
                  {cuenta === null ? (
                    linea
                  ) : (
                    <>
                      <span className="max-md:hidden">{palabra}</span>
                      <span className="md:hidden">{laPalabraCorta(mesa.estado, cuenta)}</span>
                    </>
                  )}
                </span>
                {hecho !== null && (
                  <span
                    aria-hidden
                    className="h-[4px] w-full min-w-[3.5rem] overflow-hidden rounded-redondo bg-current/20"
                  >
                    <span
                      className="block h-full rounded-redondo bg-current"
                      style={{ width: `${String(hecho * 100)}%` }}
                    />
                  </span>
                )}
              </span>
              {cuenta !== null && minutos !== null && (
                <span
                  data-se-quita="2"
                  data-fila
                  className="mt-[2px] flex items-center justify-center gap-1 whitespace-nowrap letra-[14px] font-bold leading-tight tabular-nums group-data-[manera=fila-junto]/mesa:mt-0 group-data-[manera=junto]/mesa:mt-0"
                >
                  <span
                    aria-hidden
                    className="hidden opacity-60 group-data-[manera=fila-junto]/mesa:inline group-data-[manera=junto]/mesa:inline"
                  >
                    ·
                  </span>
                  <IconoReloj size={15} aria-hidden className="shrink-0" />
                  {minutosEnLaMesa(minutos)}
                </span>
              )}
            </span>
            {cuenta !== null && (
              <span
                data-se-quita="1"
                data-fila
                className="mt-[3px] flex items-center justify-center gap-[6px] whitespace-nowrap rounded-redondo bg-black/10 px-[8px] py-[2px] letra-[11.5px] font-bold leading-tight tabular-nums"
              >
                {cuenta.personas !== null && (
                  <>
                    <span
                      className="flex items-center gap-[2px]"
                      aria-label={
                        cuenta.personas === 1
                          ? '1 comensal'
                          : `${String(cuenta.personas)} comensales`
                      }
                    >
                      <IconoPersona size={12} aria-hidden />
                      {cuenta.personas}
                    </span>
                    <span aria-hidden className="h-[10px] w-px bg-current opacity-40" />
                  </>
                )}
                <span>{euros(laCifraDeLaMesa(cuenta))} €</span>
              </span>
            )}
            {cuenta?.pagada === true && (
              // **Pagada, sigue abierta** (0167): en dorado, sin tocar su estado ni su color.
              <span
                data-fila
                style={DORADO}
                className="mt-[2px] whitespace-nowrap rounded-redondo px-e2 text-etiqueta font-extrabold"
              >
                Pagada
              </span>
            )}
            {cuentaPedida && (
              // **Cuenta pedida** (0171): la etiqueta; la acción sigue siendo la de su estado.
              <span
                data-fila
                className="mt-[2px] whitespace-nowrap rounded-redondo bg-mesa-cuenta px-e2 text-etiqueta font-extrabold text-sobre-mesa-cuenta"
              >
                Cuenta pedida
              </span>
            )}
            {reservada && (
              <span
                data-fila
                className="mt-[2px] whitespace-nowrap rounded-redondo px-e2 text-etiqueta font-bold leading-snug tabular-nums text-white"
                style={fondoDegradado('fechas')}
              >
                {reserva.hora}
              </span>
            )}
            {enCaja && (
              <span
                data-fila
                className="mt-[2px] whitespace-nowrap rounded-redondo bg-mesa-libre px-e2 text-etiqueta font-bold text-sobre-mesa-libre"
              >
                Cobro en caja
              </span>
            )}
            {seHaIdo && !enElPlano && (
              <span
                data-se-quita="1"
                data-fila
                className="whitespace-nowrap text-etiqueta font-bold"
              >
                {cuenta.camarero ?? 'Su camarero'} ha fichado la salida
              </span>
            )}
          </span>
        )}
      </span>
    </button>
  );
  // Lo que va por fuera de la mesa, que el botón recorta: el pulso, que gira con ella, y en sus
  // esquinas quién la lleva, el triángulo y la campana, que no giran (6-dic).
  const elPulso = (
    <>
      {pulso !== null && (
        <span
          // Otra clave al cambiar de pulso: el latido breve vuelve a empezar.
          key={pulso}
          aria-hidden
          style={{ '--color-llama': como.color ?? undefined } as CSSProperties}
          className={[pulso, 'pointer-events-none absolute inset-0', forma].join(' ')}
        />
      )}
    </>
  );
  // En el taburete, un solo distintivo con lo más importante (0171); en las mesas, como siempre.
  const distintivo =
    pequena && cuenta !== null ? elDistintivoDelTaburete(mesa.estado, cuenta, como) : null;
  const lasEsquinas = pequena ? (
    distintivo !== null && <DistintivoDelTaburete distintivo={distintivo} dentro={!enElPlano} />
  ) : (
    <>
      {cuenta !== null && <Pastilla cuenta={cuenta} enLaEsquina={enElPlano ? 'fuera' : 'dentro'} />}
      {retraso && <Exclamacion dentro={!enElPlano} />}
      {campana && <Campana dentro={!enElPlano} />}
      <Copa faltan={faltan} dentro={!enElPlano} />
    </>
  );

  if (!enElPlano) {
    return (
      <div className="relative">
        {boton}
        {elPulso}
        {lasEsquinas}
      </div>
    );
  }

  // En el plano: la caja dibujada lleva las sillas alrededor y la mesa dentro.
  const apaisada = mesa.ancho * 16 >= mesa.fondo * 10;
  const laMesa = (
    <div
      style={soloElDibujo ? undefined : sitio}
      className={soloElDibujo ? 'pointer-events-none absolute inset-0' : 'absolute'}
    >
      {lasSillas(mesa.forma, mesa.plazas, apaisada).map((s) => (
        <span
          // Dos sillas no caen en el mismo sitio: su sitio es su clave.
          key={`${String(s.x)}-${String(s.y)}`}
          aria-hidden
          className={['absolute h-[7px] w-[22px] rounded-redondo', como.sillas].join(' ')}
          style={{
            left: `${String(s.x)}%`,
            top: `${String(s.y)}%`,
            transform: `translate(-50%, -50%) rotate(${String(s.giro)}deg) translateY(-9px)`,
          }}
        />
      ))}
      {boton}
      {elPulso}
    </div>
  );
  if (soloElDibujo) return laMesa;
  return (
    <>
      {laMesa}
      {/* Las esquinas, derechas aunque la mesa esté girada (Richi, 6-dic). */}
      <div aria-hidden style={derecho} className="pointer-events-none absolute">
        {lasEsquinas}
      </div>
    </>
  );
}
