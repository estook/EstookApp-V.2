import { elDiaDeLaCaja } from '@estook/dominio';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  IconoAparatos,
  IconoAtencion,
  IconoCaja,
  IconoCalendario,
  IconoRejilla,
  IconoReloj,
  type Icono,
} from '@estook/iconos';
import type { ElAparatoPorDentro } from '../datos/tipos.ts';
import { Avatar } from '../inicio/Avatar.tsx';
import { segunLoQueFalla, type LoQueFalla } from '../sinInternet/laConexion.ts';

/**
 * **La entrada, de un vistazo** (el rediseño del TPV de cristal, 0162, entrega 4; maqueta del
 * 4-dic). Richi, 5-dic: «se añaden esos pequeños detalles abajo, para dar más info y no dejarlo
 * vacío». Solo se enseña: nada de aquí se toca ni cambia lo que hace la entrada.
 *
 *   · el saludo, con las mesas abiertas y las cosas por hacer (las de «Ahora»)
 *   · en la caja, cuatro tarjetas: la caja, quién ha fichado, lo conectado y las reservas
 *   · en el comandero, dos: la sala y las reservas
 *
 * Lo nuevo lo da el latido (`deUnVistazo`). Con una API de antes, o si no se pudo leer, salen la
 * caja y los fichados, que ya venían, y nada más.
 */

const hora = (iso: string) =>
  new Date(iso).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });

/** «Buenos días», «Buenas tardes» o «Buenas noches», por la hora de este aparato. */
export function elSaludo(ahora: number): string {
  const h = new Date(ahora).getHours();
  if (h >= 6 && h < 14) return 'Buenos días';
  if (h >= 14 && h < 21) return 'Buenas tardes';
  return 'Buenas noches';
}

/** «10 mesas abiertas · 5 cosas por hacer», o nulo si la API no lo dice. */
export function laLineaDeLaSala(aparato: ElAparatoPorDentro): string | null {
  const sala = aparato.deUnVistazo?.sala;
  if (sala === undefined) return null;
  const mesas =
    sala.mesas === 0
      ? 'Ninguna mesa abierta'
      : sala.mesas === 1
        ? '1 mesa abierta'
        : `${String(sala.mesas)} mesas abiertas`;
  const cosas =
    sala.porHacer === 0
      ? 'nada pendiente'
      : sala.porHacer === 1
        ? '1 cosa por hacer'
        : `${String(sala.porHacer)} cosas por hacer`;
  return `${mesas} · ${cosas}`;
}

/** «En línea» en verde; sin internet, en ámbar. Lo mismo que ya decía la entrada, arriba. */
export function EnLinea({
  sinInternet,
  falla,
}: {
  readonly sinInternet: boolean;
  /** Si lo caído es Estook, no se culpa a internet (0220). */
  readonly falla: LoQueFalla;
}) {
  return (
    <span
      className={[
        'ml-auto flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-[12px] px-[13px] letra-[13px] font-bold',
        sinInternet ? 'bg-atencion-suave text-atencion' : 'bg-[var(--bien-tinte)] text-bien',
      ].join(' ')}
    >
      <span
        aria-hidden
        className={[
          'size-2 rounded-redondo',
          sinInternet ? 'bg-atencion' : 'bg-bien shadow-[0_0_8px_currentColor]',
        ].join(' ')}
      />
      {sinInternet ? segunLoQueFalla('Sin internet', falla) : 'En línea'}
    </span>
  );
}

/** Las caras de quien ha fichado, montadas una sobre otra; como mucho cinco. */
function LaPila({
  fichados,
  lado,
}: {
  readonly fichados: ElAparatoPorDentro['fichados'];
  readonly lado: number;
}) {
  return (
    <span className="flex items-center">
      {fichados.slice(0, 5).map((f, i) => (
        <span
          key={`${f.nombre}-${f.desde}`}
          className="rounded-redondo shadow-[0_0_0_2px_var(--color-fondo)]"
          style={{ marginLeft: i === 0 ? 0 : -8 }}
        >
          <Avatar nombre={f.nombre} iniciales={f.iniciales} lado={lado} />
        </span>
      ))}
      {/* Más de cinco: «+3», en su círculo, para que se sepa que hay más (Richi, 6-dic). */}
      {fichados.length > 5 && (
        <span
          className="relieve-fuerte grid place-items-center rounded-redondo letra-[11px] font-extrabold tabular-nums shadow-[0_0_0_2px_var(--color-fondo)]"
          style={{ marginLeft: -8, width: lado, height: lado }}
        >
          +{fichados.length - 5}
        </span>
      )}
    </span>
  );
}

/** «Sara», «Sara y Rosa», «Sara, Rosa y 2 más»: los nombres de pila, sin cortarse. */
function quienesHanFichado(fichados: ElAparatoPorDentro['fichados']): string {
  const nombres = fichados.map((f) => f.nombre.trim().split(' ')[0] ?? f.nombre);
  if (nombres.length === 1) {
    const solo = fichados[0];
    return solo === undefined ? '' : `${nombres[0] ?? ''}, desde ${hora(solo.desde)}`;
  }
  if (nombres.length === 2) return `${nombres[0] ?? ''} y ${nombres[1] ?? ''}`;
  return `${nombres[0] ?? ''}, ${nombres[1] ?? ''} y ${String(nombres.length - 2)} más`;
}

/**
 * **El cuadro de la sala en el móvil** (maqueta): las mesas, las cosas por hacer y quién ha
 * fichado, en una fila. Sin datos de la sala, no sale.
 */
export function LaSalaEnElMovil({ aparato }: { readonly aparato: ElAparatoPorDentro }) {
  const sala = aparato.deUnVistazo?.sala;
  if (sala === undefined) return null;
  const linea = laLineaDeLaSala(aparato) ?? '';
  const [mesas, cosas] = linea.split(' · ');
  return (
    <div className="vidrio flex items-center gap-3 rounded-[18px] px-[14px] py-3 md:hidden">
      <Cuadro
        icono={IconoRejilla}
        color="bg-[var(--naranja-tinte)] text-[var(--naranja-letra)]"
        lado={38}
      />
      <span className="flex min-w-0 flex-1 flex-col">
        <b className="letra-[15px]">{mesas}</b>
        <span className="letra-[12.5px] font-semibold text-texto-tenue first-letter:uppercase">
          {cosas === 'nada pendiente' ? 'Nada pendiente en la sala' : `${cosas ?? ''} en la sala`}
        </span>
      </span>
      {aparato.fichados.length > 0 && <LaPila fichados={aparato.fichados} lado={30} />}
    </div>
  );
}

/**
 * **Las tarjetas de abajo** (maqueta del 4-dic): cuatro en la caja, dos en el comandero. En la
 * tablet, de dos en dos.
 */
export function LasTarjetas({
  aparato,
  enLaCaja,
}: {
  readonly aparato: ElAparatoPorDentro;
  readonly enLaCaja: boolean;
}) {
  const vistazo = aparato.deUnVistazo ?? null;
  const tarjetas: ReactNode[] = [];

  if (enLaCaja && aparato.cajaAbierta != null) {
    const abierta = aparato.cajaAbierta;
    const deOtroDia = vistazo?.caja?.deOtroDia ?? null;
    tarjetas.push(
      <Tarjeta
        key="caja"
        icono={IconoCaja}
        color={
          deOtroDia == null ? 'bg-[var(--bien-tinte)] text-bien' : 'bg-atencion-suave text-atencion'
        }
        titulo="Caja"
        cifra={abierta ? (deOtroDia == null ? 'Abierta' : 'De otro día') : 'Cerrada'}
        detalle={
          abierta
            ? vistazo?.caja == null
              ? null
              : deOtroDia == null
                ? `Desde ${hora(vistazo.caja.desde)} · ${vistazo.caja.por}`
                : // **La caja de otro día** (0170): sin esto, «Desde 18:02» parecía de hoy.
                  `Del ${elDiaDeLaCaja(deOtroDia)}, desde las ${hora(vistazo.caja.desde)} · ${vistazo.caja.por}`
            : 'Ábrela para cobrar'
        }
      />,
    );
  }

  if (enLaCaja) {
    const fichados = aparato.fichados;
    tarjetas.push(
      <Tarjeta
        key="fichados"
        icono={IconoReloj}
        color="bg-[var(--naranja-tinte)] text-[var(--naranja-letra)]"
        titulo="Han fichado"
        cifra={fichados.length === 0 ? 'Nadie' : <LaPila fichados={fichados} lado={28} />}
        etiqueta={
          fichados.length === 0
            ? undefined
            : `Han fichado: ${fichados.map((f) => f.nombre).join(', ')}`
        }
        detalle={fichados.length === 0 ? null : quienesHanFichado(fichados)}
      />,
    );
  } else if (vistazo !== null) {
    tarjetas.push(
      <Tarjeta
        key="sala"
        icono={IconoRejilla}
        color="bg-[var(--naranja-tinte)] text-[var(--naranja-letra)]"
        titulo="La sala"
        cifra={vistazo.sala.mesas === 1 ? '1 abierta' : `${String(vistazo.sala.mesas)} abiertas`}
        detalle={
          vistazo.sala.comensales === 1
            ? '1 comensal'
            : `${String(vistazo.sala.comensales)} comensales`
        }
      />,
    );
  }

  if (enLaCaja && vistazo !== null) {
    const { estan, de, aviso } = vistazo.conectados;
    tarjetas.push(
      <Tarjeta
        key="conectados"
        icono={IconoAparatos}
        color="bg-[var(--info-tinte)] text-info"
        titulo="Conectados"
        cifra={`${String(estan)} de ${String(de)}`}
        detalle={aviso ?? (estan === de ? 'Todo responde' : 'Alguno sin conexión')}
        avisa={aviso !== null || estan < de}
      />,
    );
  }

  if (vistazo?.reservas != null) {
    const { hoy, proxima } = vistazo.reservas;
    tarjetas.push(
      <Tarjeta
        key="reservas"
        icono={IconoCalendario}
        color="bg-[var(--violeta-tinte)] text-[var(--violeta-letra)]"
        titulo="Reservas hoy"
        cifra={String(hoy)}
        detalle={
          proxima !== null
            ? `Próxima ${proxima.hora} · ${String(proxima.personas)} pers.`
            : hoy === 0
              ? 'Ninguna para hoy'
              : 'No quedan más hoy'
        }
      />,
    );
  }

  return <LaRejilla>{tarjetas}</LaRejilla>;
}

/**
 * Lo que necesita una tarjeta para que nada se parta, con la letra normal: su texto más largo
 * («Próxima 21:00 · 4 pers.») y sus márgenes. Con la grande, más; con la pequeña, menos.
 */
const ANCHO_DE_UNA_TARJETA = 210;

/**
 * **En fila si caben; si no, de dos en dos, o de una en una** (maqueta del 4-dic; Richi, 5-dic: con
 * las tres letras, sin renglones de más ni puntos suspensivos). Se mide el sitio que hay y la letra
 * elegida: en la caja de 1280 con la letra pequeña van las cuatro en fila; con la grande, o en la
 * tablet, de dos en dos; en la tablet de pie con la letra grande, una debajo de otra.
 */
function LaRejilla({ children }: { readonly children: ReactNode[] }) {
  const caja = useRef<HTMLDivElement>(null);
  const cuantas = children.length;
  const [columnas, setColumnas] = useState(Math.min(cuantas, 2));
  useEffect(() => {
    const el = caja.current;
    if (el === null) return undefined;
    const medir = () => {
      const escala =
        Number.parseFloat(
          getComputedStyle(document.documentElement).getPropertyValue('--escala'),
        ) || 1;
      const caben = (n: number) =>
        el.clientWidth >= n * ANCHO_DE_UNA_TARJETA * escala + (n - 1) * 12;
      // Todas en fila; si no, de dos en dos; si tampoco, una debajo de otra (la tablet de pie).
      setColumnas(caben(cuantas) ? cuantas : cuantas > 2 && caben(2) ? 2 : 1);
    };
    medir();
    const mirando = new ResizeObserver(medir);
    mirando.observe(el);
    // La letra cambia el `<html>`, no el tamaño de la rejilla.
    const cambio = new MutationObserver(medir);
    cambio.observe(document.documentElement, { attributes: true, attributeFilter: ['data-letra'] });
    return () => {
      mirando.disconnect();
      cambio.disconnect();
    };
  }, [cuantas]);
  if (cuantas === 0) return null;
  return (
    <div
      ref={caja}
      className="grid gap-[10px] xl:gap-3"
      style={{
        gridTemplateColumns: `repeat(${String(columnas)}, minmax(0, 1fr))`,
      }}
    >
      {children}
    </div>
  );
}

function Cuadro({
  icono: Dibujo,
  color,
  lado,
}: {
  readonly icono: Icono;
  readonly color: string;
  readonly lado: number;
}) {
  return (
    <span
      aria-hidden
      className={`grid shrink-0 place-items-center rounded-[10px] ${color}`}
      style={{ width: lado, height: lado }}
    >
      <Dibujo size={Math.floor(lado * 0.56)} />
    </span>
  );
}

function Tarjeta({
  icono,
  color,
  titulo,
  cifra,
  detalle,
  etiqueta,
  avisa = false,
}: {
  readonly icono: Icono;
  readonly color: string;
  readonly titulo: string;
  readonly cifra: ReactNode;
  readonly detalle: string | null;
  /** Lo que se lee en voz alta, si la cifra es un dibujo (las caras de quien ha fichado). */
  readonly etiqueta?: string | undefined;
  readonly avisa?: boolean;
}) {
  // **Compacta** (Richi, 6-dic: «no hagas fichas enormes si no hay tanto texto»): el icono a la
  // izquierda y, al lado, el título, la cifra y el detalle. Llena (diez fichados, un aviso largo),
  // el detalle se queda en dos renglones como mucho, sin empujar nada.
  return (
    <section
      aria-label={etiqueta ?? titulo}
      className="vidrio flex min-w-0 items-start gap-3 rounded-[18px] px-[14px] py-3 xl:px-4"
    >
      <Cuadro icono={icono} color={color} lado={34} />
      <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
        <span className="break-words letra-[12.5px] font-bold leading-tight text-texto-suave">
          {titulo}
        </span>
        <span className="flex min-h-7 items-center letra-[20px] font-extrabold leading-[1.1] tracking-[-0.01em]">
          {cifra}
        </span>
        {detalle !== null && (
          <span
            className={[
              'flex items-start gap-[5px] letra-[12px] font-semibold leading-[1.3]',
              avisa ? 'text-atencion' : 'text-texto-tenue',
            ].join(' ')}
          >
            {avisa && <IconoAtencion size={14} aria-hidden className="mt-px shrink-0" />}
            <span className="line-clamp-2 min-w-0 break-words">{detalle}</span>
          </span>
        )}
      </span>
    </section>
  );
}
