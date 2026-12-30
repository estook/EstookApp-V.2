import { useState, type ReactNode } from 'react';
import {
  IconoAdelante,
  IconoAtencion,
  IconoBien,
  IconoCobrar,
  IconoComanda,
  IconoDinero,
  IconoEnviar,
  IconoFogon,
  IconoPrisa,
  IconoRejilla,
  IconoReloj,
  type Icono,
} from '@estook/iconos';
import {
  elNombreDelPase,
  esDeLlevar,
  loQuePideLaMesa,
  type ComoVaLaMesa,
  type LoQuePideLaMesa,
  type PorQueSeRetrasa,
} from '@estook/dominio';
import { puedeEditar } from '@estook/permisos';
import { usarSesion } from '../sesion/Sesion.tsx';
import type { CobroPendienteEnLaMesa, CuentaEnElPlano, ElPlano } from '../datos/tipos.ts';
import {
  elEstadoDeHoy,
  elPorQue,
  elPorQueEnPalabras,
  elQueSeMarcha,
  laPalabra,
  llevaDemasiado,
  losMinutos,
} from '../logica/comoVaLaMesa.ts';
import { cuantoLlevan, eurosConSimbolo } from '../logica/texto.ts';
import { enCorto } from '../caja/LasPiezasDelCobro.tsx';
import { comoSeVe, laCifraDeLaMesa } from './MesaEnElPlano.tsx';
import { LaFicha, elNombreCorto } from './LaFicha.tsx';

/**
 * **«Ahora», la guía del camarero** (el rediseño del TPV de cristal, 0162; rehecha en la 0260, con la
 * maqueta aprobada el 30-dic): lo que pide atención, con su botón, para no tener que buscarlo en el
 * plano. **Cada cuenta sale una sola vez**, en lo más importante que pide (`loQuePideLaMesa`), y dos
 * partes en vez de seis:
 *
 *   · **Por hacer**, de lo que más corre a lo que menos: en la caja, **el efectivo que trae un camarero**
 *     (hay alguien esperando el cambio); lo que va **con retraso**, con por qué y cuánto (0169); las
 *     rápidas **para entregar**; marchar el siguiente pase, lo apuntado sin mandar y la mesa sin pedir;
 *     **la cuenta**, la que más lleva primero (0131); y las abiertas demasiado tiempo (0148, 0170).
 *   · **En cocina**, lo que se está haciendo. Y si hay más mesas abiertas (con las bebidas, o ya
 *     servidas), **En marcha**.
 *
 * **Las rápidas, violetas y con su número** (Richi, 30-dic: «no sé separar el rápido de las mesas»), y
 * arriba, en la caja y en la tablet, **Todo · Mesas · Rápidas** cuando hay de las dos. Lo de llevar va en
 * su tablero (0186): aquí solo si hay efectivo suyo que cobrar.
 *
 * **Lo que se quedó sin cerrar otro día** no se mezcla con lo de ahora: una línea al pie lo dice y lleva a
 * cerrarlo (`SinCerrarDeOtroDia`).
 *
 * La entrada del TPV cuenta «cosas por hacer» con la misma regla. **«Todo en orden»**, solo cuando no hay
 * nada por hacer ni en marcha. Sin «Recoger en la barra» (Richi, 4-dic: la barra no avisa).
 *
 * En el PC y la tablet apaisada va a la derecha del plano; en la tablet de pie, en el botón «Ahora»; en
 * el móvil, en su pestaña.
 */

interface UnaTarea {
  readonly cuenta: CuentaEnElPlano;
  /** Lo que pasa, en su color; y debajo, lo que ayuda a entenderlo. */
  readonly que: string;
  readonly detalle: string;
  readonly icono: Icono;
  /** El color de la ficha: el de la mesa en ese estado. */
  readonly fondo: string;
  readonly letra: string;
  /** Lo que la arregla. Nulo si no hay nada que tocar aquí («Lleva 25 € a la caja»). */
  readonly boton: {
    readonly texto: string;
    readonly tono: 'verde' | 'naranja' | 'gris';
    readonly alTocar: () => void;
  } | null;
}

export interface LoQueSeHaceDesdeAhora {
  readonly alMarchar: (cuentaId: string, pase: number) => void;
  /** Abre lo que se puede hacer con la cuenta (en la columna del PC o en su ventana). */
  readonly alAbrir: (cuentaId: string) => void;
  /** Entra en la mesa, a tomar nota o a mandar lo apuntado. */
  readonly alTomarNota: (cuentaId: string) => void;
  /** «Entregado»: la venta rápida pagada, llevada al cliente, se cierra (0186). */
  readonly alEntregar: (cuentaId: string) => void;
  /** Derecho a cobrar (0260), con el efectivo que trae un camarero si es uno. */
  readonly alCobrar: (cuentaId: string, pendienteId: string | null) => void;
}

interface QuienMira {
  readonly enLaCaja: boolean;
  /** Si puede cobrar: sin permiso, en vez de «Cobrar», «Ver». */
  readonly cobra: boolean;
}

/** El efectivo que le toca a este aparato: en la caja, todo; en un móvil, el que lleva quien lo mira. */
function elEfectivoDeAqui(
  c: CuentaEnElPlano,
  enLaCaja: boolean,
): readonly CobroPendienteEnLaMesa[] {
  return (c.pendientes ?? []).filter((p) => enLaCaja || p.esMio === true);
}

/** Si lo que falta por pagar ya va de camino a la caja, en efectivo: no hay que cobrarla otra vez. */
function vaALaCaja(c: CuentaEnElPlano): boolean {
  const suyo = (c.pendientes ?? []).reduce((s, p) => s + p.importe, 0);
  return suyo > 0 && suyo >= laCifraDeLaMesa(c);
}

/** De la venta rápida, el nombre que se le puso va debajo. */
const elNombre = (c: CuentaEnElPlano): string | null =>
  c.tipo === 'barra' && (c.numero ?? null) !== null ? (c.nombre ?? null) : null;

const juntos = (...partes: readonly (string | null | false)[]) =>
  partes.filter((x): x is string => typeof x === 'string' && x !== '').join(' · ');

const estadoDe = (c: CuentaEnElPlano) => elEstadoDeHoy(c.comoVa, c) as ComoVaLaMesa;

const ORDEN: readonly LoQuePideLaMesa[] = [
  'efectivo',
  'retraso',
  'entregar',
  'marchar',
  'mandar',
  'pedir',
  'cobro',
  'a_revisar',
];

/** Qué pide una cuenta, o nada: la misma regla que la entrada del TPV (`cuantoPideLaSala`). */
function loQuePide(plano: ElPlano, c: CuentaEnElPlano, enLaCaja: boolean): LoQuePideLaMesa | null {
  // Lo que va de camino a la cocina ya está hecho (0215): no se pide otra vez.
  if (c.enviando === true) return null;
  return loQuePideLaMesa(
    {
      comoVa: estadoDe(c),
      retraso: c.retraso === true,
      retrasoPor: c.retrasoPor ?? null,
      minutos: c.minutos,
      tipo: c.tipo,
      pagada: c.pagada === true,
      conEfectivo: elEfectivoDeAqui(c, enLaCaja).length > 0,
      vaALaCaja: !enLaCaja && vaALaCaja(c),
      deOtroDia: (c.deOtroDia ?? null) !== null,
    },
    plano.minutosParaRevisar,
  );
}

/** Lo que hay por hacer, una vez cada cuenta y de lo que más corre a lo que menos. */
function lasTareas(
  plano: ElPlano,
  abiertas: readonly CuentaEnElPlano[],
  quien: QuienMira,
  acciones: LoQueSeHaceDesdeAhora,
): readonly UnaTarea[] {
  const pide = new Map(
    abiertas.map((c) => [c.cuentaId, loQuePide(plano, c, quien.enLaCaja)] as const),
  );
  return ORDEN.flatMap((que) => {
    const suyas = abiertas.filter((c) => pide.get(c.cuentaId) === que);
    if (que === 'cobro') {
      suyas.sort((a, b) => (b.minutosEnElEstado ?? 0) - (a.minutosEnElEstado ?? 0));
    }
    return suyas.flatMap((c) => {
      const tarea = laTarea(que, c, plano, quien, acciones);
      return tarea === null ? [] : [tarea];
    });
  });
}

function laTarea(
  que: LoQuePideLaMesa,
  c: CuentaEnElPlano,
  plano: ElPlano,
  { enLaCaja, cobra }: QuienMira,
  acciones: LoQueSeHaceDesdeAhora,
): UnaTarea | null {
  const abrir = () => {
    acciones.alAbrir(c.cuentaId);
  };
  const ver = { texto: 'Ver', tono: 'gris', alTocar: abrir } as const;
  const cobrar = cobra
    ? ({
        texto: 'Cobrar',
        tono: 'gris',
        alTocar: () => {
          acciones.alCobrar(c.cuentaId, null);
        },
      } as const)
    : ver;
  switch (que) {
    case 'efectivo': {
      const suyos = elEfectivoDeAqui(c, enLaCaja);
      const [uno] = suyos;
      if (uno === undefined) return null;
      const varios = suyos.length > 1;
      const importe = suyos.reduce((s, p) => s + p.enEfectivo, 0);
      const trae = suyos.reduce((s, p) => s + (p.entregado ?? p.enEfectivo), 0);
      return {
        cuenta: c,
        que: enLaCaja
          ? `Efectivo · ${eurosConSimbolo(importe)}`
          : `Lleva ${enCorto(trae)} a la caja`,
        detalle: enLaCaja
          ? juntos(
              `${[...new Set(suyos.map((p) => p.por))].join(' y ')} ${
                new Set(suyos.map((p) => p.por)).size > 1 ? 'traen' : 'trae'
              } ${enCorto(trae)}`,
              varios && `${String(suyos.length)} cobros`,
              // Si además corre prisa por otra cosa, que no se pierda por salir una sola vez.
              c.retraso === true && elPorQue(c) !== null && elPorQue(c) !== 'cobro'
                ? elPorQueEnPalabras(elPorQue(c) as PorQueSeRetrasa)
                : null,
            )
          : `Efectivo · ${eurosConSimbolo(importe)}`,
        icono: IconoDinero,
        fondo: 'var(--color-mesa-listo)',
        letra: 'var(--color-sobre-mesa-listo)',
        boton: !enLaCaja
          ? null
          : cobra
            ? {
                texto: 'Cobrar',
                tono: 'verde',
                alTocar: () => {
                  acciones.alCobrar(c.cuentaId, varios ? null : uno.id);
                },
              }
            : ver,
      };
    }
    case 'marchar': {
      const t = plano.tocaMarchar.find((x) => x.cuentaId === c.cuentaId);
      const pase = t?.pase ?? (c.loSiguiente.que === 'marchar' ? c.loSiguiente.pase : null);
      if (pase === null) return null;
      const salio = t === undefined ? null : `${elNombreDelPase(t.salioEl)} listo`;
      return {
        cuenta: c,
        que: `Marchar ${elQueSeMarcha(pase)}`,
        // **Cuenta pedida** (0171, la A): marchar sigue siendo lo que toca, y la tarea lo dice.
        detalle: juntos(
          c.cuentaPedida === true && 'Cuenta pedida',
          salio === null
            ? 'Ya puede salir el siguiente pase'
            : t?.haceMin === undefined
              ? salio
              : `${salio} hace ${cuantoLlevan(t.haceMin)}`,
        ),
        icono: IconoFogon,
        fondo: 'var(--color-mesa-marchar)',
        letra: 'var(--color-sobre-mesa-marchar)',
        boton: {
          texto: 'Marchar',
          tono: 'naranja',
          alTocar: () => {
            acciones.alMarchar(c.cuentaId, pase);
          },
        },
      };
    }
    // **La venta rápida, pagada y acabada** (Richi, 13-dic, 0186): se le da al cliente y se cierra.
    case 'entregar': {
      const minutos = losMinutos('listo', c);
      return {
        cuenta: c,
        que: 'Lista para entregar',
        detalle: juntos(elNombre(c), minutos === null ? null : cuantoLlevan(minutos)),
        icono: IconoBien,
        fondo: 'var(--color-mesa-listo)',
        letra: 'var(--color-sobre-mesa-listo)',
        boton: {
          texto: 'Entregado',
          tono: 'verde',
          alTocar: () => {
            acciones.alEntregar(c.cuentaId);
          },
        },
      };
    }
    case 'mandar': {
      const minutos = losMinutos('por_mandar', c);
      return {
        cuenta: c,
        que: 'Sin mandar',
        detalle: juntos(
          elNombre(c) ?? c.camarero,
          minutos === null
            ? 'algo apuntado sin mandar a cocina'
            : `apuntado hace ${cuantoLlevan(minutos)}, sin mandar`,
        ),
        icono: IconoEnviar,
        fondo: 'var(--color-mesa-sin-pedir)',
        letra: 'var(--color-sobre-mesa-sin-pedir)',
        boton: {
          texto: 'Abrir',
          tono: 'naranja',
          alTocar: () => {
            acciones.alTomarNota(c.cuentaId);
          },
        },
      };
    }
    case 'pedir':
      return {
        cuenta: c,
        que: 'Sin pedir',
        detalle: juntos(
          elNombre(c),
          c.personas === null ? null : `${String(c.personas)} pers.`,
          `sentados hace ${cuantoLlevan(c.minutos)}`,
        ),
        icono: IconoComanda,
        fondo: 'var(--color-mesa-sin-pedir)',
        letra: 'var(--color-sobre-mesa-sin-pedir)',
        boton: {
          texto: 'Tomar nota',
          tono: 'gris',
          alTocar: () => {
            acciones.alTomarNota(c.cuentaId);
          },
        },
      };
    case 'cobro':
      return {
        cuenta: c,
        // **Si la pidieron o si es la que salta sola** (0169): no es lo mismo «Cuenta pedida, hace 3
        // min» que «Cobro, acabaron hace 20 min». Una API de antes no lo dice.
        que: `${c.pidieronLaCuenta === true ? 'Cuenta pedida' : 'Cobro'} · ${eurosConSimbolo(laCifraDeLaMesa(c))}`,
        detalle: juntos(
          elNombre(c),
          `${c.pidieronLaCuenta === false ? 'Acabaron hace' : 'Hace'} ${cuantoLlevan(c.minutosEnElEstado ?? 0)}`,
        ),
        icono: IconoCobrar,
        fondo: 'var(--color-mesa-cuenta)',
        letra: 'var(--color-sobre-mesa-cuenta)',
        boton: cobrar,
      };
    case 'a_revisar':
      return {
        cuenta: c,
        que: `Abierta ${cuantoLlevan(c.minutos)}`,
        detalle:
          c.pagada === true
            ? 'Pagada · ¿se quedó sin liberar?'
            : // Sin nada pedido, «0,00 € sin cobrar» no dice nada (0169).
              c.totalCentimos === 0
              ? 'Nada pedido · ¿se quedó abierta?'
              : `${eurosConSimbolo(laCifraDeLaMesa(c))} sin cobrar · ¿se quedó sin cerrar?`,
        icono: IconoAtencion,
        fondo: 'var(--color-mal)',
        letra: 'var(--color-fondo)',
        boton: ver,
      };
    // **El retraso** (Richi, 6-dic: «hay un plato que lleva 20 min sin salir y sigue en "todo en
    // orden"»): la mesa en rojo del plano, con **por qué** y cuánto (0169), y el botón de lo que la
    // arregla. **Lo que se lee primero, qué y cuánto** (0171): «P2 · 8 min de retraso»; debajo, por
    // qué, y si además lleva abierta demasiado, también.
    case 'retraso': {
      const estado = estadoDe(c);
      const por = elPorQue(c);
      const minutos = losMinutos(estado, c);
      const hace = minutos === null ? null : cuantoLlevan(minutos);
      const pase =
        estado === 'toca_marchar' && c.loSiguiente.que === 'marchar' ? c.loSiguiente.pase : null;
      const conNota = por === 'pedir' || por === 'mandar';
      return {
        cuenta: c,
        que: juntos(
          loQueSeRetrasa(estado, c, por, pase),
          hace === null ? null : `${hace} de retraso`,
        ),
        detalle: juntos(
          elNombre(c),
          por === null
            ? elDetalleDelRetraso(estado, c, por, hace)
            : conMayuscula(elPorQueEnPalabras(por)),
          por === 'cobro' && eurosConSimbolo(laCifraDeLaMesa(c)),
          c.cuentaPedida === true && por !== 'cobro' && 'cuenta pedida',
          llevaDemasiado(c, plano.minutosParaRevisar) && `abierta ${cuantoLlevan(c.minutos)}`,
        ),
        icono: IconoAtencion,
        fondo: 'var(--color-mesa-retraso)',
        letra: 'var(--color-sobre-mesa-retraso)',
        boton:
          pase !== null
            ? {
                texto: 'Marchar',
                tono: 'naranja',
                alTocar: () => {
                  acciones.alMarchar(c.cuentaId, pase);
                },
              }
            : conNota
              ? {
                  texto: 'Abrir',
                  tono: 'naranja',
                  alTocar: () => {
                    acciones.alTomarNota(c.cuentaId);
                  },
                }
              : por === 'cobro'
                ? cobrar
                : ver,
      };
    }
  }
}

/** Una cuenta en marcha, sin nada que hacer: cómo va, y debajo si está pagada o cuánto lleva. */
function loQueVaEnMarcha(c: CuentaEnElPlano, enLaCaja: boolean): UnaTarea {
  const estado = estadoDe(c);
  const como = comoSeVe(estado, c.retraso === true, elPorQue(c));
  const minutos = losMinutos(estado, c);
  const lleva = !enLaCaja && vaALaCaja(c) ? (c.pendientes ?? [])[0] : undefined;
  const cifra = laCifraDeLaMesa(c);
  return {
    cuenta: c,
    que: juntos(
      enLaCocina(c) && c.enviando !== true ? loDeLaCocinaEnPalabras(c) : laPalabra(estado, c),
      minutos === null ? null : cuantoLlevan(minutos),
    ),
    detalle: juntos(
      elNombre(c),
      lleva !== undefined
        ? `${lleva.por} lleva el efectivo a la caja`
        : // **Pagada, lo dice** (Richi, 14-dic, 0187): con «0,00 €» parecía que no valía nada.
          c.pagada === true && cifra <= 0
          ? 'Pagada'
          : cifra > 0
            ? eurosConSimbolo(cifra)
            : null,
      c.cuentaPedida === true && estado !== 'para_cobrar' && lleva === undefined && 'Cuenta pedida',
    ),
    icono: como.icono ?? IconoFogon,
    fondo: como.color ?? 'var(--mesa-libre-linea)',
    letra: 'var(--color-sobre-mesa-listo)',
    boton: null,
  };
}

const enLaCocina = (c: CuentaEnElPlano) => c.enviando === true || estadoDe(c) === 'cocina';

/** «2 de 5 listos», y con pases, cuál: «P1 · 2 de 5 listos». Varios a la vez, en corto. */
function loDeLaCocinaEnPalabras(c: CuentaEnElPlano): string {
  const enMarcha = c.enMarcha ?? [];
  const [p] = enMarcha;
  if (enMarcha.length !== 1 || p === undefined) return laPalabra('cocina', c);
  const listos = `${String(p.hechos)} de ${String(p.de)} ${p.de === 1 ? 'listo' : 'listos'}`;
  return p.pase === null || c.tipo === 'barra' ? listos : `${elQueSeMarcha(p.pase)} · ${listos}`;
}

/**
 * **Lo que se retrasa, en corto** (0171): «P2» si toca marcharlo, «P1 · 0/2» en cocina, «Bebida»,
 * «Sin pedir», «Sin mandar» o «Cuenta». Es lo primero que se lee en «Con retraso».
 */
function loQueSeRetrasa(
  estado: ComoVaLaMesa,
  c: CuentaEnElPlano,
  por: PorQueSeRetrasa | null,
  pase: number | null,
): string {
  switch (por) {
    case 'pedir':
      return 'Sin pedir';
    case 'mandar':
      return 'Sin mandar';
    case 'bebida':
      return 'Bebida';
    case 'cobro':
      return 'Cuenta';
    case 'marchar':
      return pase === null ? laPalabra(estado, c) : elNombreDelPase(pase);
    case 'cocina':
    case null:
      return laPalabra(estado, c);
  }
}

function conMayuscula(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/**
 * **Lo que dice una mesa en rojo** (0169): qué se retrasa y desde cuándo, en palabras. «P1 · 0/2 · 22
 * min en cocina», «Bebida sin servir · pedida hace 8 min», «P1 listo hace 28 min»… Con una API de
 * antes, que no dice por qué, lo de su estado, como antes.
 */
function elDetalleDelRetraso(
  estado: ComoVaLaMesa,
  c: CuentaEnElPlano,
  por: PorQueSeRetrasa | null,
  hace: string | null,
): string {
  const conHace = (texto: string) => (hace === null ? texto : `${texto} ${hace}`);
  switch (por) {
    case 'pedir':
      return conHace('Sentados sin pedir desde hace');
    case 'mandar':
      return conHace('Apuntado sin mandar desde hace');
    case 'cocina':
      return [laPalabra(estado, c), hace === null ? null : `${hace} en cocina`]
        .filter((t) => t !== null)
        .join(' · ');
    case 'bebida':
      return conHace('Pedida y sin servir desde hace');
    case 'marchar':
      return [laPalabra(estado, c), hace === null ? null : `esperando ${hace}`]
        .filter((t) => t !== null)
        .join(' · ');
    case 'cobro':
      return `${conHace('Pidieron la cuenta hace')} · ${eurosConSimbolo(laCifraDeLaMesa(c))}`;
    case null:
      return [
        laPalabra(estado, c),
        hace === null
          ? null
          : `${hace} ${estado === 'cocina' ? 'en cocina' : estado === 'toca_marchar' ? 'esperando' : 'sin servir'}`,
      ]
        .filter((t) => t !== null)
        .join(' · ');
  }
}

type QueSeVe = 'todo' | 'mesas' | 'rapidas';

const NO_HACE_NADA: LoQueSeHaceDesdeAhora = {
  alMarchar: () => undefined,
  alAbrir: () => undefined,
  alTomarNota: () => undefined,
  alEntregar: () => undefined,
  alCobrar: () => undefined,
};

export function LaColumnaAhora({
  plano,
  abiertas,
  alVerLosDeOtroDia,
  conCabecera = true,
  conFiltro = true,
  ...acciones
}: LoQueSeHaceDesdeAhora & {
  readonly plano: ElPlano;
  /** Las cuentas abiertas, ya filtradas por «Mías» si está puesto. */
  readonly abiertas: readonly CuentaEnElPlano[];
  /** Los pedidos que se quedaron sin cerrar otro día (0260). */
  readonly alVerLosDeOtroDia: () => void;
  /** En la hoja de la tablet ya lleva su título: sin cabecera. */
  readonly conCabecera?: boolean;
  /** «Todo · Mesas · Rápidas»: en el móvil, no (lo primero, el contenido). */
  readonly conFiltro?: boolean;
}) {
  const { aparato, yo } = usarSesion();
  const enLaCaja = aparato.funcion === 'caja';
  const [filtro, setFiltro] = useState<QueSeVe>('todo');
  const todas = lasTareas(
    plano,
    abiertas,
    { enLaCaja, cobra: puedeEditar(yo.permisos, 'accion.cobrar') },
    acciones,
  );
  const conTarea = new Set(todas.map((t) => t.cuenta.cuentaId));
  const lasDemas = abiertas
    // Lo de llevar se sigue en su tablero (0186); lo de otro día, al pie.
    .filter(
      (c) => !conTarea.has(c.cuentaId) && !esDeLlevar(c.tipo) && (c.deOtroDia ?? null) === null,
    )
    .map((c) => loQueVaEnMarcha(c, enLaCaja));
  const esRapida = (t: UnaTarea) => t.cuenta.tipo === 'barra';
  const enTotal = todas.length + lasDemas.length;
  const rapidas = [...todas, ...lasDemas].filter(esRapida).length;
  // El filtro, solo si hay de las dos: con una sola clase, no separa nada.
  const seFiltra = conFiltro && rapidas > 0 && rapidas < enTotal;
  const puesto = seFiltra ? filtro : 'todo';
  const seVe = (t: UnaTarea) => puesto === 'todo' || (puesto === 'rapidas') === esRapida(t);
  const partes: readonly (readonly [string, readonly UnaTarea[]])[] = [
    ['Por hacer', todas.filter(seVe)],
    ['En cocina', lasDemas.filter((t) => seVe(t) && enLaCocina(t.cuenta))],
    ['En marcha', lasDemas.filter((t) => seVe(t) && !enLaCocina(t.cuenta))],
  ];
  const deOtroDia = losDeOtroDia(plano).length;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {conCabecera && (
        <div className="flex items-center justify-between gap-e2 px-[18px] pb-[10px] pt-e4">
          <h2 className="flex items-center gap-[9px] letra-[22px] font-extrabold tracking-[-0.01em]">
            Ahora
            {todas.length > 0 && (
              <span aria-hidden className="punto-vivo size-[9px] rounded-redondo bg-naranja" />
            )}
          </h2>
          {todas.length > 0 && (
            <span className="whitespace-nowrap rounded-[10px] px-[10px] py-[5px] letra-[13px] font-extrabold elegido-naranja">
              {todas.length === 1 ? '1 por hacer' : `${String(todas.length)} por hacer`}
            </span>
          )}
        </div>
      )}
      {seFiltra && (
        <div
          role="group"
          aria-label="Qué se ve"
          className="mx-e3 mb-[10px] grid grid-cols-[1fr_1.15fr_1.15fr] gap-1 rounded-[14px] relieve p-1"
        >
          {(
            [
              ['todo', 'Todo', enTotal, null],
              ['mesas', 'Mesas', enTotal - rapidas, IconoRejilla],
              ['rapidas', 'Rápidas', rapidas, IconoPrisa],
            ] as const
          ).map(([id, texto, cuantas, Dibujo]) => (
            <button
              key={id}
              type="button"
              aria-pressed={puesto === id}
              onClick={() => {
                setFiltro(id);
              }}
              className={[
                'flex min-h-[44px] min-w-0 items-center justify-center gap-[5px] rounded-[11px] letra-[13.5px] font-bold whitespace-nowrap',
                puesto === id ? 'elegido-naranja' : 'text-texto-suave',
              ].join(' ')}
            >
              {Dibujo !== null && (
                <Dibujo
                  size={15}
                  aria-hidden
                  className={`shrink-0 max-xl:hidden ${id === 'rapidas' ? 'text-[var(--violeta-letra)]' : ''}`}
                />
              )}
              {texto} <b className="font-extrabold">{cuantas}</b>
            </button>
          ))}
        </div>
      )}
      <div className="flex min-h-0 flex-1 flex-col gap-[14px] overflow-y-auto px-e3 pb-[14px]">
        {/* «Todo en orden» solo con la sala parada de verdad: nada por hacer y nada en marcha, ni en
            cocina (Richi, 6-dic: con bebidas y platos pedidos no puede decir «nada pendiente»). */}
        {enTotal === 0 && <TodoEnOrden />}
        {partes.map(
          ([titulo, tareas]) =>
            tareas.length > 0 && (
              <Grupo key={titulo} titulo={titulo} cuantas={tareas.length}>
                {tareas.map((t) => (
                  <Tarea key={t.cuenta.cuentaId} tarea={t} alAbrir={acciones.alAbrir} />
                ))}
              </Grupo>
            ),
        )}
      </div>
      {deOtroDia > 0 && (
        <div className="px-e3 pb-e3 pt-[10px]">
          <button
            type="button"
            onClick={alVerLosDeOtroDia}
            className="flex min-h-[50px] w-full items-center gap-[10px] rounded-[15px] bg-atencion-suave px-[14px] py-2 text-left letra-[14px] font-bold leading-[1.25] text-atencion"
          >
            <IconoReloj size={19} aria-hidden className="shrink-0" />
            <span className="flex-1">
              {deOtroDia === 1
                ? '1 pedido sin cerrar de otro día'
                : `${String(deOtroDia)} pedidos sin cerrar de otro día`}
            </span>
            <IconoAdelante size={18} aria-hidden className="shrink-0" />
          </button>
        </div>
      )}
    </div>
  );
}

/** Las ventas rápidas que se quedaron sin cerrar otro día (0260), de la más vieja a la más nueva. */
export function losDeOtroDia(plano: ElPlano): readonly CuentaEnElPlano[] {
  return plano.sinMesa
    .filter((c) => (c.deOtroDia ?? null) !== null)
    .sort((a, b) => (a.deOtroDia ?? '').localeCompare(b.deOtroDia ?? ''));
}

/** Cuántas cosas pide «Ahora»: el número del botón en la tablet y de la pestaña en el móvil. */
export function cuantoPideAhora(
  plano: ElPlano,
  abiertas: readonly CuentaEnElPlano[],
  enLaCaja: boolean,
): number {
  return lasTareas(plano, abiertas, { enLaCaja, cobra: true }, NO_HACE_NADA).length;
}

/** Nada pendiente: el círculo verde. */
function TodoEnOrden() {
  return (
    <div className="flex flex-col items-center gap-[6px] px-e4 pb-e4 pt-[26px] text-center">
      <span
        aria-hidden
        className="grid size-16 place-items-center rounded-redondo text-white shadow-[0_12px_30px_-10px_rgba(23,134,76,0.8),0_0_0_8px_var(--color-bien-suave)]"
        style={{ backgroundImage: 'radial-gradient(circle at 35% 30%, #6fe0a6, #17864c)' }}
      >
        <IconoBien size={30} strokeWidth={2.6} />
      </span>
      <span className="mt-e2 letra-[18px] font-bold">Todo en orden</span>
      <span className="letra-[13px] text-texto-tenue">Ninguna mesa abierta ni nada pendiente.</span>
    </div>
  );
}

function Grupo({
  titulo,
  cuantas,
  children,
}: {
  readonly titulo: string;
  readonly cuantas: number;
  readonly children: ReactNode;
}) {
  return (
    <section aria-label={titulo} className="flex flex-col">
      <h3 className="mx-[6px] mb-[7px] flex justify-between letra-[13px] font-bold text-texto-tenue">
        <span>{titulo}</span>
        <span>{cuantas}</span>
      </h3>
      <ul className="@container flex flex-col gap-[7px]">{children}</ul>
    </section>
  );
}

const TONO = {
  verde: 'boton-efectivo',
  naranja: 'boton-naranja',
  gris: 'relieve-fuerte',
} as const;

/** Una cuenta: tocarla la abre; a la derecha, su botón. */
function Tarea({
  tarea: t,
  alAbrir,
}: {
  readonly tarea: UnaTarea;
  readonly alAbrir: (cuentaId: string) => void;
}) {
  const { cuenta: c, boton } = t;
  return (
    <li className="relieve grid grid-cols-[minmax(0,1fr)_auto] items-center gap-[10px] rounded-[17px] p-[9px]">
      <button
        type="button"
        aria-label={`Ver ${c.titulo}`}
        onClick={() => {
          alAbrir(c.cuentaId);
        }}
        className="grid min-h-[50px] grid-cols-[50px_minmax(0,1fr)] items-center gap-[11px] text-left"
      >
        <LaFicha cuenta={c} fondo={t.fondo} letra={t.letra} icono={t.icono} />
        <span className="flex min-w-0 flex-col">
          <b className="truncate letra-[15.5px] font-extrabold leading-[1.2]">{elNombreCorto(c)}</b>
          <em
            className="mt-px letra-[13.5px] font-bold not-italic leading-[1.25]"
            style={{ color: elColorDelTexto(t.fondo) }}
          >
            {conLoSuyo(t.que)}
          </em>
          {t.detalle !== '' && (
            <small className="line-clamp-3 letra-[12.5px] font-semibold leading-[1.3] text-balance text-texto-tenue">
              {conLoSuyo(t.detalle)}
            </small>
          )}
        </span>
      </button>
      {boton === null ? (
        <IconoAdelante size={18} aria-hidden className="mr-[6px] text-texto-tenue" />
      ) : (
        <button
          type="button"
          onClick={boton.alTocar}
          aria-label={`${boton.texto}: ${c.titulo}`}
          className={`min-h-[46px] rounded-[14px] px-[13px] letra-[14px] font-extrabold whitespace-nowrap ${TONO[boton.tono]}`}
        >
          {boton.texto}
        </button>
      )}
    </li>
  );
}

/** El número con lo suyo: «min» o «€» no se quedan solos en la línea de abajo (23-dic). */
const conLoSuyo = (texto: string) => texto.replace(/(\d) (?=min|h\b|€|pers)/g, '$1\u00a0');

/**
 * El color de la palabra al lado del nombre: el de la mesa, aclarado con el del texto para que se lea
 * sobre el cristal en los dos temas (el morado y el magenta, sin mezclar, no se leen en oscuro).
 */
function elColorDelTexto(fondo: string): string {
  if (fondo === 'var(--color-mesa-sin-pedir)') return 'var(--color-atencion)';
  if (fondo === 'var(--color-mesa-listo)') return 'var(--color-bien)';
  if (fondo === 'var(--color-mal)') return 'var(--color-mal)';
  return `color-mix(in srgb, ${fondo} 72%, var(--color-texto))`;
}
