import type { ReactNode } from 'react';
import {
  IconoAtencion,
  IconoBien,
  IconoCobrar,
  IconoComanda,
  IconoDinero,
  IconoEnviar,
  IconoFogon,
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
import { usarSesion } from '../sesion/Sesion.tsx';
import type { CuentaEnElPlano, ElPlano } from '../datos/tipos.ts';
import {
  elEstadoDeHoy,
  elPorQue,
  elPorQueEnPalabras,
  elQueSeMarcha,
  laPalabra,
  llevaDemasiado,
  losMinutos,
  minutosCortos,
} from '../logica/comoVaLaMesa.ts';
import { cuantoLlevan, eurosConSimbolo } from '../logica/texto.ts';
import { comoSeVe, laCifraDeLaMesa } from './MesaEnElPlano.tsx';

/**
 * **«Ahora», la guía del camarero** (el rediseño del TPV de cristal, 0162; maqueta aprobada el
 * 4-dic): lo que pide atención en la sala, por grupos y con su botón, para no tener que buscarlo
 * en el plano.
 *
 *   · **Con retraso**: la mesa en rojo del plano, con por qué (0169) y el botón que lo arregla
 *   · **Te toca**: marchar el siguiente pase (a los minutos del local de salir el anterior, 10 de
 *     fábrica), lo apuntado sin mandar y la mesa sentada sin pedir
 *   · **Cobro**: las que han pedido la cuenta, o acabaron hace los minutos del local (15 de
 *     fábrica), la que más lleva primero (0131, 0163)
 *   · **Efectivo por cobrar**: lo que dejó un camarero para la caja (0145), solo en la caja
 *   · **A revisar**: una mesa abierta demasiado (0148; 2 h 30 de fábrica, 0170), casi siempre una que se
 *     quedó sin cerrar. Antes «Para el encargado» y solo a él (Richi, 6-dic: «¿por qué deberían
 *     avisar al encargado?»): la ve quien está en la sala, y va solo aquí, no también en «Cobro»
 *
 * **Cada mesa sale una vez**, en lo más importante que pide (`loQuePideLaMesa`, 0169), y la entrada
 * del TPV cuenta «cosas por hacer» con la misma regla.
 *
 * Debajo, **En marcha**: las demás abiertas, con su color, cómo van y su total. **«Todo en orden»**
 * solo cuando no hay nada por hacer. Sin «Recoger en la barra» (Richi, 4-dic: la barra no avisa; el
 * camarero que toma la nota va a por las bebidas).
 *
 * En el PC y la tablet apaisada va a la derecha del plano; en la tablet de pie, en el botón
 * «Ahora»; en el móvil, en su pestaña.
 */

interface UnaTarea {
  readonly clave: string;
  readonly cuentaId: string;
  readonly mesa: string;
  readonly que: string;
  readonly detalle: string;
  readonly icono: Icono;
  /** El color del cuadro: el de la mesa en ese estado. */
  readonly fondo: string;
  readonly letra: string;
  readonly boton: string;
  readonly principal: boolean;
  readonly alTocar: () => void;
}

/** Lo que pide «Ahora», por grupos y en su orden. Vacío si no hay nada. */
function lasTareas(
  plano: ElPlano,
  abiertas: readonly CuentaEnElPlano[],
  enLaCaja: boolean,
  acciones: {
    readonly alMarchar: (cuentaId: string, pase: number) => void;
    readonly alAbrir: (cuentaId: string) => void;
    readonly alTomarNota: (cuentaId: string) => void;
    readonly alEntregar: (cuentaId: string) => void;
  },
): (readonly [string, readonly UnaTarea[]])[] {
  // **Cada mesa, en un grupo como mucho** (`loQuePideLaMesa`, 0169): en rojo, en «Con retraso», aunque
  // lleve abierta demasiado (0171: lo que hay que arreglar ya va primero, y la tarea dice las dos
  // cosas); abierta demasiado sin más, en «A revisar» (2 h 30 de fábrica, 0170); si no, en lo suyo.
  // La entrada del TPV cuenta igual.
  const estadoDe = (c: CuentaEnElPlano) => elEstadoDeHoy(c.comoVa, c) as ComoVaLaMesa;
  const pide = new Map(
    abiertas.map((c) => [
      c.cuentaId,
      // Lo que va de camino a la cocina ya está hecho (0215): no se pide otra vez.
      c.enviando === true
        ? null
        : loQuePideLaMesa(
            {
              comoVa: estadoDe(c),
              retraso: c.retraso === true,
              minutos: c.minutos,
              tipo: c.tipo,
              pagada: c.pagada === true,
            },
            plano.minutosParaRevisar,
          ),
    ]),
  );
  const lasQue = (que: LoQuePideLaMesa) => abiertas.filter((c) => pide.get(c.cuentaId) === que);
  const marchar: UnaTarea[] = lasQue('marchar').flatMap((c) => {
    const t = plano.tocaMarchar.find((x) => x.cuentaId === c.cuentaId);
    const pase = t?.pase ?? (c.loSiguiente.que === 'marchar' ? c.loSiguiente.pase : null);
    if (pase === null) return [];
    const salio = t === undefined ? null : `${elNombreDelPase(t.salioEl)} listo`;
    return [
      {
        clave: `marchar-${c.cuentaId}`,
        cuentaId: c.cuentaId,
        mesa: c.titulo,
        que: `Marchar ${elQueSeMarcha(pase)}`,
        // **Cuenta pedida** (0171, la A): marchar sigue siendo lo que toca, y la tarea lo dice.
        detalle: [
          c.cuentaPedida === true ? 'Cuenta pedida' : null,
          salio === null
            ? 'Ya puede salir el siguiente pase'
            : t?.haceMin === undefined
              ? salio
              : `${salio} hace ${cuantoLlevan(t.haceMin)}`,
        ]
          .filter((x) => x !== null)
          .join(' · '),
        icono: IconoFogon,
        fondo: 'var(--color-mesa-marchar)',
        letra: 'var(--color-sobre-mesa-marchar)',
        boton: 'Marchar',
        principal: true,
        alTocar: () => {
          acciones.alMarchar(c.cuentaId, pase);
        },
      },
    ];
  });
  // **La venta rápida del local, pagada y acabada** (Richi, 13-dic, 0186): se lleva al cliente y,
  // entregada, se cierra.
  const entregar: UnaTarea[] = lasQue('entregar').map((c) => ({
    clave: `entregar-${c.cuentaId}`,
    cuentaId: c.cuentaId,
    mesa: c.titulo,
    que: 'Pedido listo',
    detalle: `Pagado · ${eurosConSimbolo(c.totalCentimos)} · para entregar`,
    icono: IconoBien,
    fondo: 'var(--color-mesa-listo)',
    letra: 'var(--color-sobre-mesa-listo)',
    boton: 'Entregado',
    principal: true,
    alTocar: () => {
      acciones.alEntregar(c.cuentaId);
    },
  }));
  const sinMandar: UnaTarea[] = lasQue('mandar').map((c) => {
    const minutos = losMinutos('por_mandar', c);
    return {
      clave: `mandar-${c.cuentaId}`,
      cuentaId: c.cuentaId,
      mesa: c.titulo,
      que: 'Sin mandar',
      detalle: [
        c.camarero,
        minutos === null
          ? 'algo apuntado sin mandar a cocina'
          : `apuntado hace ${cuantoLlevan(minutos)}, sin mandar`,
      ]
        .filter((x) => x !== null)
        .join(' · '),
      icono: IconoEnviar,
      fondo: 'var(--color-mesa-sin-pedir)',
      letra: 'var(--color-sobre-mesa-sin-pedir)',
      boton: 'Abrir',
      principal: true,
      alTocar: () => {
        acciones.alTomarNota(c.cuentaId);
      },
    };
  });
  const sinPedir: UnaTarea[] = lasQue('pedir').map((c) => ({
    clave: `pedir-${c.cuentaId}`,
    cuentaId: c.cuentaId,
    mesa: c.titulo,
    que: 'Sin pedir',
    detalle: [
      c.personas === null ? null : `${String(c.personas)} pers.`,
      `sentados hace ${cuantoLlevan(c.minutos)}`,
    ]
      .filter((x) => x !== null)
      .join(' · '),
    icono: IconoComanda,
    fondo: 'var(--color-mesa-sin-pedir)',
    letra: 'var(--color-sobre-mesa-sin-pedir)',
    boton: 'Tomar nota',
    principal: false,
    alTocar: () => {
      acciones.alTomarNota(c.cuentaId);
    },
  }));
  const cuenta: UnaTarea[] = lasQue('cobro')
    .sort((a, b) => (b.minutosEnElEstado ?? 0) - (a.minutosEnElEstado ?? 0))
    .map((c) => ({
      clave: `cuenta-${c.cuentaId}`,
      cuentaId: c.cuentaId,
      mesa: c.titulo,
      que: 'Cobro',
      // **Si la pidieron o si es la que salta sola** (0169): «La pidieron hace 3 min» no es lo mismo
      // que «Acabaron hace 20 min». Una API de antes no lo dice: «Hace…», como antes.
      detalle: `${
        c.pidieronLaCuenta === undefined
          ? 'Hace'
          : c.pidieronLaCuenta
            ? 'La pidieron hace'
            : 'Acabaron hace'
      } ${cuantoLlevan(c.minutosEnElEstado ?? 0)} · ${eurosConSimbolo(laCifraDeLaMesa(c))}`,
      icono: IconoCobrar,
      fondo: 'var(--color-mesa-cuenta)',
      letra: 'var(--color-sobre-mesa-cuenta)',
      boton: 'Cobrar',
      principal: false,
      alTocar: () => {
        acciones.alAbrir(c.cuentaId);
      },
    }));
  const efectivo: UnaTarea[] = enLaCaja
    ? abiertas
        .filter((c) => pide.get(c.cuentaId) !== 'a_revisar')
        .flatMap((c) =>
          (c.pendientes ?? []).map((p) => ({
            clave: `efectivo-${p.id}`,
            cuentaId: c.cuentaId,
            mesa: c.titulo,
            que: 'Efectivo por cobrar',
            detalle: `${eurosConSimbolo(p.enEfectivo)} · lo dejó ${p.por}`,
            icono: IconoDinero,
            fondo: 'var(--color-mesa-listo)',
            letra: 'var(--color-sobre-mesa-listo)',
            boton: 'Cobrar',
            principal: false,
            alTocar: () => {
              acciones.alAbrir(c.cuentaId);
            },
          })),
        )
    : [];
  const demasiado: UnaTarea[] = lasQue('a_revisar').map((c) => ({
    clave: `demasiado-${c.cuentaId}`,
    cuentaId: c.cuentaId,
    mesa: c.titulo,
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
    boton: 'Ver',
    principal: false,
    alTocar: () => {
      acciones.alAbrir(c.cuentaId);
    },
  }));
  // **El retraso, el primero** (Richi, 6-dic: «hay un plato que lleva 20 min sin salir y sigue en
  // "todo en orden"»): la mesa en rojo del plano sale aquí, con **por qué** y cuánto (0169), y el
  // botón de lo que la arregla. **Lo que se lee primero, qué y cuánto** (0171; Richi, 8-dic: con 2 h
  // 40 y el segundo con 8 min de retraso, «lo primero que quiero leer es "P2 · 8 min retraso"»): en
  // grande «P2 · 8 min de retraso»; debajo, por qué, y si además lleva abierta demasiado, también.
  const conRetraso: UnaTarea[] = lasQue('retraso').map((c) => {
    const estado = estadoDe(c);
    const por = elPorQue(c);
    const minutos = losMinutos(estado, c);
    const hace = minutos === null ? null : cuantoLlevan(minutos);
    const pase =
      estado === 'toca_marchar' && c.loSiguiente.que === 'marchar' ? c.loSiguiente.pase : null;
    const conNota = por === 'pedir' || por === 'mandar';
    return {
      clave: `retraso-${c.cuentaId}`,
      cuentaId: c.cuentaId,
      mesa: c.titulo,
      que: [loQueSeRetrasa(estado, c, por, pase), hace === null ? null : `${hace} de retraso`]
        .filter((x) => x !== null)
        .join(' · '),
      detalle: [
        por === null
          ? elDetalleDelRetraso(estado, c, por, hace)
          : conMayuscula(elPorQueEnPalabras(por)),
        por === 'cobro' ? eurosConSimbolo(laCifraDeLaMesa(c)) : null,
        c.cuentaPedida === true && por !== 'cobro' ? 'cuenta pedida' : null,
        llevaDemasiado(c, plano.minutosParaRevisar) ? `abierta ${cuantoLlevan(c.minutos)}` : null,
      ]
        .filter((x) => x !== null)
        .join(' · '),
      icono: IconoAtencion,
      fondo: 'var(--color-mesa-retraso)',
      letra: 'var(--color-sobre-mesa-retraso)',
      boton: pase !== null ? 'Marchar' : conNota ? 'Abrir' : por === 'cobro' ? 'Cobrar' : 'Ver',
      principal: pase !== null || conNota,
      alTocar: () => {
        if (pase !== null) acciones.alMarchar(c.cuentaId, pase);
        else if (conNota) acciones.alTomarNota(c.cuentaId);
        else acciones.alAbrir(c.cuentaId);
      },
    };
  });
  const grupos: (readonly [string, readonly UnaTarea[]])[] = [
    ['Con retraso', conRetraso],
    ['Te toca', [...entregar, ...marchar, ...sinMandar, ...sinPedir]],
    ['Cobro', cuenta],
    ['Efectivo por cobrar', efectivo],
    ['A revisar', demasiado],
  ];
  return grupos.filter(([, tareas]) => tareas.length > 0);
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

export function LaColumnaAhora({
  plano,
  abiertas,
  alMarchar,
  alAbrir,
  alTomarNota,
  alEntregar,
  conCabecera = true,
}: {
  readonly plano: ElPlano;
  /** Las cuentas abiertas, ya filtradas por «Mías» si está puesto. */
  readonly abiertas: readonly CuentaEnElPlano[];
  readonly alMarchar: (cuentaId: string, pase: number) => void;
  /** Abre lo que se puede hacer con la mesa (en la columna del PC o en su ventana). */
  readonly alAbrir: (cuentaId: string) => void;
  /** Entra en la mesa, a tomar nota o a mandar lo apuntado. */
  readonly alTomarNota: (cuentaId: string) => void;
  /** «Entregado»: la venta rápida pagada, llevada al cliente, se cierra (0186). */
  readonly alEntregar: (cuentaId: string) => void;
  /** En la hoja de la tablet ya lleva su título: sin cabecera. */
  readonly conCabecera?: boolean;
}) {
  const { aparato } = usarSesion();
  const grupos = lasTareas(plano, abiertas, aparato.funcion === 'caja', {
    alMarchar,
    alAbrir,
    alTomarNota,
    alEntregar,
  });
  const cuantas = grupos.reduce((n, [, t]) => n + t.length, 0);
  const conTarea = new Set(grupos.flatMap(([, t]) => t.map((x) => x.cuentaId)));
  // Lo de llevar se sigue en su tablero (0186): aquí solo si deja efectivo para la caja.
  const enMarcha = abiertas.filter((c) => !conTarea.has(c.cuentaId) && !esDeLlevar(c.tipo));

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {conCabecera && (
        <div className="flex items-center justify-between gap-e2 px-[18px] pb-e2 pt-e4">
          <h2 className="flex items-center gap-[9px] letra-[22px] font-extrabold tracking-[-0.01em]">
            Ahora
            {cuantas > 0 && (
              <span aria-hidden className="punto-vivo size-[9px] rounded-redondo bg-naranja" />
            )}
          </h2>
          {cuantas > 0 && (
            <span className="whitespace-nowrap rounded-[9px] px-[10px] py-[5px] letra-[12.5px] font-bold elegido-naranja">
              {cuantas === 1 ? '1 por hacer' : `${String(cuantas)} por hacer`}
            </span>
          )}
        </div>
      )}
      <div className="flex min-h-0 flex-1 flex-col gap-[14px] overflow-y-auto px-e3 pb-[14px]">
        {/* «Todo en orden» solo con la sala parada de verdad: nada por hacer y nada en marcha, ni en
            cocina (Richi, 6-dic: con bebidas y platos pedidos no puede decir «nada pendiente»). */}
        {cuantas === 0
          ? enMarcha.length === 0 && <TodoEnOrden />
          : grupos.map(([titulo, tareas]) => (
              <Grupo key={titulo} titulo={titulo} cuantas={tareas.length}>
                {tareas.map((t) => (
                  <Tarea key={t.clave} tarea={t} />
                ))}
              </Grupo>
            ))}
        {enMarcha.length > 0 && (
          <Grupo titulo="En marcha" cuantas={enMarcha.length}>
            <li className="relieve rounded-[16px] px-[6px] py-1">
              <ul>
                {enMarcha.map((c) => (
                  <EnMarcha key={c.cuentaId} cuenta={c} alAbrir={alAbrir} />
                ))}
              </ul>
            </li>
          </Grupo>
        )}
      </div>
    </div>
  );
}

/** Cuántas cosas pide «Ahora»: el número del botón en la tablet y de la pestaña en el móvil. */
export function cuantoPideAhora(
  plano: ElPlano,
  abiertas: readonly CuentaEnElPlano[],
  enLaCaja: boolean,
): number {
  const nada = () => undefined;
  return lasTareas(plano, abiertas, enLaCaja, {
    alMarchar: nada,
    alAbrir: nada,
    alTomarNota: nada,
    alEntregar: nada,
  }).reduce((n, [, t]) => n + t.length, 0);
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

function Tarea({ tarea: t }: { readonly tarea: UnaTarea }) {
  const Dibujo = t.icono;
  return (
    // El botón, siempre a la derecha del texto; el texto baja de línea si no cabe (el repaso del
    // 6-dic: en la caja de 1024, «Ver» solo en su fila debajo parecía roto). Solo en una columna
    // de menos de 15rem, que no hay, bajaría.
    <li className="relieve grid grid-cols-[2.625rem_minmax(0,1fr)] items-center gap-x-[11px] gap-y-[8px] rounded-[16px] p-[10px] @[15rem]:grid-cols-[2.625rem_minmax(0,1fr)_auto]">
      <span
        aria-hidden
        className="grid size-[2.625rem] place-items-center rounded-[13px]"
        style={{ backgroundColor: t.fondo, color: t.letra }}
      >
        <Dibujo size={21} />
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="flex flex-wrap items-baseline gap-x-[7px] whitespace-nowrap letra-[15px] font-extrabold">
          {t.mesa}
          <em
            className="whitespace-normal letra-[13px] font-bold not-italic leading-[1.25]"
            style={{ color: elColorDelTexto(t.fondo) }}
          >
            {t.que}
          </em>
        </span>
        {/* Las dos líneas parejas, y el número con lo suyo: «min» no se queda solo debajo (23-dic). */}
        <span className="line-clamp-3 text-balance letra-[12.5px] leading-[1.3] text-texto-suave">
          {t.detalle.replace(/(\d) (?=min|h\b|€|pers)/g, '$1\u00a0')}
        </span>
      </span>
      <button
        type="button"
        onClick={t.alTocar}
        aria-label={`${t.boton}: ${t.mesa}`}
        className={[
          'col-start-2 h-9 justify-self-start whitespace-nowrap rounded-[11px] px-[13px] letra-[13px] font-bold @[15rem]:col-start-auto @[15rem]:justify-self-auto',
          t.principal ? 'boton-naranja' : 'relieve-fuerte',
        ].join(' ')}
      >
        {t.boton}
      </button>
    </li>
  );
}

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

/** Una mesa en marcha: su color, cómo va, cuánto lleva y su total. */
function EnMarcha({
  cuenta: c,
  alAbrir,
}: {
  readonly cuenta: CuentaEnElPlano;
  readonly alAbrir: (cuentaId: string) => void;
}) {
  const estado = elEstadoDeHoy(c.comoVa, c);
  const como = comoSeVe(estado, c.retraso === true, elPorQue(c));
  const minutos = losMinutos(estado, c);
  return (
    <li className="border-t border-[var(--linea-vidrio)] first:border-t-0">
      <button
        type="button"
        onClick={() => {
          alAbrir(c.cuentaId);
        }}
        className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-[10px] rounded-[12px] px-e2 py-[9px] text-left letra-[14px]"
      >
        <span
          aria-hidden
          className="block size-[10px] rounded-[3px]"
          style={{ backgroundColor: como.color ?? 'var(--mesa-libre-linea)' }}
        />
        <span className="[overflow-wrap:break-word] letra-[13px] text-texto-suave">
          <b className="text-texto">{c.titulo}</b> · {laPalabra(estado, c)}
          {minutos === null ? '' : ` · ${minutosCortos(minutos)}`}
          {/* **Cuenta pedida** (0171, la A): también aquí, que no se olvide. */}
          {c.cuentaPedida === true && estado !== 'para_cobrar' && (
            <b className="text-[var(--color-mesa-cuenta)]"> · Cuenta pedida</b>
          )}
        </span>
        {/* **Pagada, dice «Pagado»** (Richi, 14-dic, 0187): la venta rápida cobrada que la cocina aún
            hace salía con «0,00 €», como si no valiera nada. */}
        {c.pagada === true && laCifraDeLaMesa(c) <= 0 ? (
          <b className="whitespace-nowrap text-[var(--color-bien)]">Pagado</b>
        ) : (
          <b className="whitespace-nowrap tabular-nums">{eurosConSimbolo(laCifraDeLaMesa(c))}</b>
        )}
      </button>
    </li>
  );
}
