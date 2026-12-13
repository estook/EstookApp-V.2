import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import {
  MOTIVOS_DE_RECHAZO_DE_UBER,
  NOMBRE_DEL_MOTIVO_DE_RECHAZO,
  NOMBRE_DE_LA_PAUSA,
  PAUSAS_DE_UBER,
  RETRASOS_DE_UBER,
  elEstadoDeLaTienda,
  laCuentaAtras,
  losSegundosParaQueLlame,
  type MotivoDeRechazoDeUber,
  type PausaDeUber,
} from '@estook/dominio';
import {
  IconoAvisos,
  IconoBien,
  IconoCubiertos,
  IconoEnchufe,
  IconoFlechaAbajo,
  IconoFogon,
  IconoMoto,
  IconoNota,
  IconoReloj,
  type Icono,
} from '@estook/iconos';
import { puedeEditar } from '@estook/permisos';
import { Hoja, usarElReloj } from '@estook/ui';
import { tocarLaCampanada } from '../cocina/sonidos.ts';
import { usarAcciones, usarLaCarta } from '../ganchos/usarLaSala.ts';
import { usarLoDeLlevar } from '../ganchos/usarLoDeLlevar.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import type {
  LaTiendaDeUberEnElTablero,
  PedidoDeUberEnNuevos,
  PlatoDeUber,
} from '../datos/tipos.ts';
import { elIvaDeUnPlatoDeFuera } from '../logica/elIva.ts';
import { eurosConSimbolo, laHora } from '../logica/texto.ts';
import { ElIvaDeLaLinea } from '../rapida/ElIvaPlegado.tsx';

/**
 * **Uber Eats en Para llevar** (M29 · 1 · 2, decisión 0183; maqueta aprobada el 11-dic):
 *
 *   · arriba, **la tienda**: abierta, pausada o con retraso, y su menú para pausarla (15 min, 30,
 *     1 hora o hasta mañana), «Vamos con retraso» (+10, +20 o +30 min durante una hora) y «Volver a
 *     abrir»
 *   · en Nuevos, **lo que entra**: con la cuenta atrás de los 90 s («o Uber llama al local»),
 *     «Rechazar» (con uno de los cuatro motivos) y «Aceptar · listo 21:49», y lo que cancela el
 *     cliente, tachado
 *   · **el aviso**, que suena hasta decidir (en todos los aparatos o solo en la caja, según Ajustes) y
 *     «Aceptar solos», que hace la caja encendida
 */

function cuantosPlatos(platos: readonly PlatoDeUber[]): string {
  const n = platos.reduce((suma, p) => suma + p.cantidad, 0);
  return n === 1 ? '1 plato' : `${String(n)} platos`;
}

/** El logo de Uber Eats, en sus colores (el mismo de la cabecera y de Integraciones). */
export function LogoDeUber({ tam = 34 }: { readonly tam?: number }) {
  return (
    <span
      aria-hidden
      className="logo-uber grid shrink-0 place-items-center content-center text-center font-extrabold leading-[0.95] tracking-[-0.03em] shadow-[inset_0_0_0_1px_rgba(0,0,0,0.06)]"
      style={{ width: tam, height: tam, borderRadius: tam * 0.3, fontSize: tam * 0.3 }}
    >
      Uber<b>Eats</b>
    </span>
  );
}

// ─── La tienda, arriba ──────────────────────────────────────────────────────

export function LaTiendaDeUber({
  tienda,
  ahora,
  minutos,
  alFallar,
}: {
  readonly tienda: LaTiendaDeUberEnElTablero;
  readonly ahora: number;
  readonly minutos: number;
  readonly alFallar: (error: ErrorDeLaApi | null) => void;
}) {
  const ejecutar = usarAcciones();
  const [abierto, setAbierto] = useState(false);
  const [haciendo, setHaciendo] = useState(false);
  const caja = useRef<HTMLDivElement>(null);
  const estado = elEstadoDeLaTienda(tienda, ahora);

  // Tocar fuera cierra el menú.
  useEffect(() => {
    if (!abierto) return;
    const fuera = (evento: PointerEvent) => {
      if (!(evento.target instanceof Node) || caja.current?.contains(evento.target) !== true) {
        setAbierto(false);
      }
    };
    document.addEventListener('pointerdown', fuera);
    return () => {
      document.removeEventListener('pointerdown', fuera);
    };
  }, [abierto]);

  async function hacer(nombre: string, entrada: Record<string, unknown>) {
    setHaciendo(true);
    alFallar(null);
    const hecho = await ejecutar(nombre, entrada);
    setHaciendo(false);
    setAbierto(false);
    if (!hecho.ok) alFallar(hecho.error);
  }

  const titulo =
    estado.es === 'pausada' ? 'Pausada' : estado.es === 'con_retraso' ? 'Con retraso' : 'Abierta';
  const debajo =
    estado.es === 'pausada'
      ? `Hasta las ${laHora(new Date(estado.hastaMs).toISOString())}`
      : estado.es === 'con_retraso'
        ? `+${String(estado.minutos)} min · hasta ${laHora(new Date(estado.hastaMs).toISOString())}`
        : `Uber Eats · ${String(minutos)} min`;
  const color =
    estado.es === 'pausada' ? 'text-mal' : estado.es === 'con_retraso' ? 'text-atencion' : '';

  return (
    <div ref={caja} className="relative">
      <button
        type="button"
        aria-haspopup="true"
        aria-expanded={abierto}
        aria-label={`Uber Eats: ${titulo}`}
        disabled={haciendo}
        onClick={() => {
          setAbierto((a) => !a);
        }}
        className={`vidrio inline-flex h-11 items-center gap-[9px] whitespace-nowrap rounded-[14px] pl-1 pr-e3 text-left letra-[14px] font-bold ${color}`}
      >
        <LogoDeUber />
        <span className="leading-[1.1]">
          <span className="flex items-center gap-[6px]">
            <span
              aria-hidden
              className={`punto-de-la-tienda ${estado.es === 'pausada' ? 'rojo' : ''}`}
            />
            {titulo}
            <IconoFlechaAbajo size={16} aria-hidden />
          </span>
          <small className="block letra-[12px] font-semibold text-texto-tenue">{debajo}</small>
        </span>
      </button>
      {abierto && (
        <div
          role="menu"
          aria-label="La tienda en Uber Eats"
          className="vidrio-firme absolute left-0 top-[calc(100%+8px)] z-30 flex w-[290px] flex-col gap-[2px] rounded-[18px] p-e2 shadow-s3"
        >
          <p className="mx-[10px] mb-1 mt-[6px] letra-[12.5px] font-bold text-texto-tenue">
            Pausar la tienda en Uber Eats
          </p>
          <div className="grid grid-cols-4 gap-[6px] px-[6px] pb-[6px]">
            {PAUSAS_DE_UBER.map((pausa: PausaDeUber) => (
              <button
                key={pausa}
                type="button"
                role="menuitem"
                aria-label={`Pausar ${NOMBRE_DE_LA_PAUSA[pausa]}`}
                disabled={haciendo}
                onClick={() => void hacer('pausar_la_tienda_de_uber', { pausa })}
                className={`h-[42px] rounded-[11px] bg-[var(--relieve-fuerte)] font-bold ${pausa === 'manana' ? 'letra-[12px] leading-[1.1]' : 'letra-[13.5px]'}`}
              >
                {NOMBRE_DE_LA_PAUSA[pausa]}
              </button>
            ))}
          </div>
          <p className="mx-[10px] mb-1 mt-[6px] letra-[12.5px] font-bold text-texto-tenue">
            Vamos con retraso
            <small className="block font-semibold">
              Durante una hora, el cliente ve una hora de entrega más tarde
            </small>
          </p>
          <div className="grid grid-cols-3 gap-[6px] px-[6px] pb-[6px]">
            {RETRASOS_DE_UBER.map((m) => (
              <button
                key={m}
                type="button"
                role="menuitem"
                aria-label={`Retraso de ${String(m)} min`}
                disabled={haciendo}
                onClick={() => void hacer('retrasar_la_tienda_de_uber', { minutos: m })}
                className="h-[42px] rounded-[11px] bg-[var(--relieve-fuerte)] letra-[13.5px] font-bold"
              >
                +{m} min
              </button>
            ))}
          </div>
          {estado.es === 'pausada' && (
            <button
              type="button"
              role="menuitem"
              disabled={haciendo}
              onClick={() => void hacer('abrir_la_tienda_de_uber', {})}
              className="flex items-center gap-[10px] rounded-[12px] p-[10px] text-left letra-[14px] font-bold hover:bg-[var(--relieve)]"
            >
              <span className="grid size-[34px] shrink-0 place-items-center rounded-[10px] bg-bien-suave text-bien">
                <IconoBien size={18} aria-hidden />
              </span>
              <span>
                Volver a abrir
                <small className="block letra-[12.5px] font-semibold text-texto-tenue">
                  Los pedidos entran otra vez
                </small>
              </span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Lo nuevo ───────────────────────────────────────────────────────────────

/** Los platos de Uber, con lo elegido, su nota y su alergia (en rojo: no se puede pasar por alto). */
export function LosPlatosDeUber({
  platos,
  ivas,
}: {
  readonly platos: readonly PlatoDeUber[];
  /** El IVA de cada plato, por su orden (0185, 1 · 2): en la hoja del pedido. */
  readonly ivas?: ReadonlyMap<number, { readonly tipo: number; readonly color: string }>;
}) {
  return (
    <ul className="relative flex flex-col gap-[5px] letra-[14.5px] font-semibold">
      {platos.map((plato, i) => {
        const iva = ivas?.get(i);
        return (
          <li key={`${plato.nombre}-${String(i)}`} className="flex items-baseline gap-[9px]">
            <i className="inline-grid h-[22px] min-w-[26px] place-items-center rounded-[7px] bg-[var(--relieve-fuerte)] px-[6px] letra-[13px] font-extrabold not-italic">
              {plato.cantidad}
            </i>
            <span className="min-w-0 flex-1">
              {plato.nombre}
              {(plato.opciones.length > 0 || plato.nota !== null) && (
                <small className="block letra-[12.5px] font-bold text-atencion">
                  {[...plato.opciones, ...(plato.nota === null ? [] : [`«${plato.nota}»`])].join(
                    ' · ',
                  )}
                </small>
              )}
              {plato.alergia !== null && (
                <small className="block letra-[12.5px] font-extrabold text-mal">
                  Alergia: {plato.alergia}
                </small>
              )}
            </span>
            {iva !== undefined && <ElIvaDeLaLinea tipo={iva.tipo} color={iva.color} />}
          </li>
        );
      })}
    </ul>
  );
}

function LaNotaDelPedido({ notas }: { readonly notas: string | null }) {
  if (notas === null) return null;
  return (
    <p className="relative flex items-center gap-e2 rounded-[11px] bg-info-suave px-[10px] py-[7px] letra-[13px] font-bold text-info">
      <IconoNota size={16} aria-hidden className="shrink-0" />
      <span className="min-w-0">«{notas}»</span>
    </p>
  );
}

/** «Acepta en 0:48 o Uber llama al local»; a cero, «Uber está llamando al local». */
function LaCuentaAtras({
  p,
  diferencia,
}: {
  readonly p: PedidoDeUberEnNuevos;
  /** Lo que se adelanta el servidor: la cuenta es la misma en todos los aparatos. */
  readonly diferencia: number;
}) {
  // Cuenta segundos: su propio reloj, que late cada segundo (el del tablero va de diez en diez).
  const ahora = usarElReloj() + diferencia;
  if (p.programado) {
    return (
      <p className="flex items-center gap-e2 rounded-[12px] bg-info-suave px-[10px] py-e2 letra-[13.5px] font-bold text-info">
        <IconoReloj size={17} aria-hidden />
        Programado para las {laHora(p.paraCuando ?? p.llegoEn)}
      </p>
    );
  }
  const segundos = losSegundosParaQueLlame(Date.parse(p.llegoEn), ahora);
  return (
    <p
      className={`flex items-center gap-e2 rounded-[12px] px-[10px] py-e2 letra-[13.5px] font-bold ${segundos === 0 ? 'bg-mal-suave text-mal' : 'bg-atencion-suave text-atencion'}`}
    >
      <IconoAvisos size={17} aria-hidden className="campana-que-tiembla" />
      {segundos === 0 ? (
        <span>Uber está llamando al local</span>
      ) : (
        <span>
          Acepta en <b className="font-extrabold tabular-nums">{laCuentaAtras(segundos)}</b> o Uber
          llama al local
        </span>
      )}
    </p>
  );
}

function LosDosBotones({
  listoALas,
  haciendo,
  alRechazar,
  alAceptar,
}: {
  readonly listoALas: string;
  readonly haciendo: boolean;
  readonly alRechazar: () => void;
  readonly alAceptar: () => void;
}) {
  return (
    <div className="grid grid-cols-[1fr_1.9fr] gap-e2">
      <button
        type="button"
        disabled={haciendo}
        onClick={(e) => {
          e.stopPropagation();
          alRechazar();
        }}
        className="min-h-[46px] rounded-[14px] bg-[var(--relieve-fuerte)] px-e3 letra-[15px] font-bold disabled:opacity-60"
      >
        Rechazar
      </button>
      <button
        type="button"
        disabled={haciendo}
        onClick={(e) => {
          e.stopPropagation();
          alAceptar();
        }}
        className="min-h-[52px] rounded-[14px] px-e3 letra-[16px] font-extrabold boton-naranja disabled:opacity-60"
      >
        Aceptar <small className="letra-[13px] font-bold opacity-90">· listo {listoALas}</small>
      </button>
    </div>
  );
}

export function TarjetaNuevaDeUber({
  p,
  diferencia,
  listoALas,
  haciendo,
  alAbrir,
  alRechazar,
  alAceptar,
}: {
  readonly p: PedidoDeUberEnNuevos;
  readonly diferencia: number;
  readonly listoALas: string;
  readonly haciendo: boolean;
  readonly alAbrir: () => void;
  readonly alRechazar: () => void;
  readonly alAceptar: () => void;
}) {
  return (
    <article
      aria-label={`Uber Eats: ${p.cliente ?? 'Cliente'}, #${p.codigo}`}
      onClick={alAbrir}
      className="pedido-de-llevar de-uber nuevo-de-plataforma flex cursor-pointer flex-col gap-[10px] rounded-[18px] p-[12px]"
    >
      <div className="relative flex items-center gap-[10px]">
        <LogoDeUber tam={38} />
        <div className="min-w-0 flex-1 leading-[1.2]">
          <b className="block truncate letra-[16px] font-extrabold">{p.cliente ?? 'Cliente'}</b>
          <small className="mt-[2px] block truncate letra-[12.5px] font-semibold text-texto-tenue">
            #{p.codigo} · {cuantosPlatos(p.platos)}
          </small>
        </div>
        {p.totalCentimos !== null && (
          <span className="letra-[15px] font-extrabold tabular-nums">
            {eurosConSimbolo(p.totalCentimos)}
          </span>
        )}
      </div>
      <LosPlatosDeUber platos={p.platos} />
      <LaNotaDelPedido notas={p.notas} />
      <LaCuentaAtras p={p} diferencia={diferencia} />
      <LosDosBotones
        listoALas={listoALas}
        haciendo={haciendo}
        alRechazar={alRechazar}
        alAceptar={alAceptar}
      />
    </article>
  );
}

/** Lo que cancela el cliente sin aceptar: tachado un rato, para que nadie lo empiece. */
export function TarjetaCanceladaDeUber({ p }: { readonly p: PedidoDeUberEnNuevos }) {
  return (
    <article
      aria-label={`Uber Eats: ${p.cliente ?? 'Cliente'}, cancelado`}
      className="pedido-de-llevar de-uber cancelado flex flex-col gap-e2 rounded-[18px] p-[12px]"
    >
      <div className="relative flex items-center gap-[10px]">
        <LogoDeUber tam={38} />
        <div className="min-w-0 flex-1 leading-[1.2]">
          <b className="block truncate letra-[16px] font-extrabold line-through">
            {p.cliente ?? 'Cliente'}
          </b>
          <small className="mt-[2px] block truncate letra-[12.5px] font-bold text-mal">
            #{p.codigo} · Lo ha cancelado el cliente
          </small>
        </div>
      </div>
    </article>
  );
}

// ─── Las hojas ──────────────────────────────────────────────────────────────

function ChipDeLaHoja({
  icono: Dibujo,
  children,
}: {
  readonly icono: Icono;
  readonly children: ReactNode;
}) {
  return (
    <span className="inline-flex h-[30px] items-center gap-[6px] rounded-[10px] bg-[var(--relieve-fuerte)] px-[10px] letra-[13px] font-bold">
      <Dibujo size={16} aria-hidden />
      {children}
    </span>
  );
}

/** El pedido entero, al tocar su tarjeta en Nuevos. */
export function HojaDelPedidoDeUber({
  p,
  diferencia,
  listoALas,
  haciendo,
  alCerrar,
  alRechazar,
  alAceptar,
}: {
  readonly p: PedidoDeUberEnNuevos;
  readonly diferencia: number;
  readonly listoALas: string;
  readonly haciendo: boolean;
  readonly alCerrar: () => void;
  readonly alRechazar: () => void;
  readonly alAceptar: () => void;
}) {
  // **El IVA de cada línea** (0185, 1 · 2): es reparto, cada plato con el suyo, por su nombre hasta que
  // Uber enlace con la carta (M29 · 2). Uber no da lo que vale cada plato: sin suma plegada.
  const tipos = usarLaCarta().data?.iva ?? null;
  const ivas = new Map(
    tipos === null
      ? []
      : p.platos.map((plato, i) => [i, elIvaDeUnPlatoDeFuera(plato.nombre, tipos)] as const),
  );
  return (
    <Hoja
      abierta
      enMedio
      titulo={`${p.cliente ?? 'Cliente'} · #${p.codigo}`}
      alCerrar={alCerrar}
      pie={
        <LosDosBotones
          listoALas={listoALas}
          haciendo={haciendo}
          alRechazar={alRechazar}
          alAceptar={alAceptar}
        />
      }
    >
      <div className="flex flex-col gap-e3">
        <p className="flex items-center gap-[10px]">
          <LogoDeUber />
          <span className="letra-[13px] font-semibold text-texto-tenue">
            #{p.codigo} · entró a las {laHora(p.llegoEn)}
          </span>
        </p>
        <div className="flex flex-wrap gap-e2">
          <ChipDeLaHoja icono={IconoMoto}>
            {p.entrega === 'DELIVERY_BY_UBER' ? 'Reparte Uber' : 'Lo recoge el cliente'}
          </ChipDeLaHoja>
          <ChipDeLaHoja icono={IconoBien}>Pagado en Uber</ChipDeLaHoja>
        </div>
        <LosPlatosDeUber platos={p.platos} ivas={ivas} />
        <LaNotaDelPedido notas={p.notas} />
        {p.totalCentimos !== null && (
          <p className="flex items-baseline justify-between border-t border-borde pt-e2 letra-[15px] font-extrabold">
            <span>
              Total
              <small className="block letra-[12px] font-semibold text-texto-tenue">
                Precios de tu carta en Uber Eats
              </small>
            </span>
            <span className="tabular-nums">{eurosConSimbolo(p.totalCentimos)}</span>
          </p>
        )}
        <LaCuentaAtras p={p} diferencia={diferencia} />
      </div>
    </Hoja>
  );
}

const ICONO_DEL_MOTIVO: Readonly<Record<MotivoDeRechazoDeUber, Icono>> = {
  falta_un_plato: IconoCubiertos,
  cocina_a_tope: IconoFogon,
  vamos_a_cerrar: IconoReloj,
  otro: IconoNota,
};

/** Rechazar, con uno de los cuatro motivos: Uber lo cancela y se lo dice al cliente. */
export function HojaDeRechazarElPedido({
  p,
  haciendo,
  alCerrar,
  alRechazar,
}: {
  readonly p: PedidoDeUberEnNuevos;
  readonly haciendo: boolean;
  readonly alCerrar: () => void;
  readonly alRechazar: (motivo: MotivoDeRechazoDeUber) => void;
}) {
  const [motivo, setMotivo] = useState<MotivoDeRechazoDeUber>('falta_un_plato');
  return (
    <Hoja
      abierta
      enMedio
      titulo="Rechazar el pedido"
      alCerrar={alCerrar}
      pie={
        <button
          type="button"
          disabled={haciendo}
          onClick={() => {
            alRechazar(motivo);
          }}
          className="min-h-[3.25rem] w-full rounded-[14px] bg-mal letra-[16px] font-extrabold text-white disabled:opacity-60"
        >
          Rechazar el pedido
        </button>
      }
    >
      <p className="mb-e3 letra-[13px] font-semibold text-texto-tenue">
        #{p.codigo} · {p.cliente ?? 'Cliente'}
      </p>
      <div role="group" aria-label="Por qué" className="grid grid-cols-2 gap-e2">
        {MOTIVOS_DE_RECHAZO_DE_UBER.map((m) => {
          const Dibujo = ICONO_DEL_MOTIVO[m];
          return (
            <button
              key={m}
              type="button"
              aria-pressed={motivo === m}
              onClick={() => {
                setMotivo(m);
              }}
              className={[
                'flex min-h-[3.25rem] items-center gap-e2 rounded-[14px] border-2 px-e3 text-left letra-[14px] font-bold',
                motivo === m
                  ? 'border-naranja bg-[var(--naranja-tinte)]'
                  : 'border-transparent bg-[var(--relieve-fuerte)]',
              ].join(' ')}
            >
              <Dibujo size={18} aria-hidden />
              {NOMBRE_DEL_MOTIVO_DE_RECHAZO[m]}
            </button>
          );
        })}
      </div>
      <p className="mt-e3 letra-[13px] text-texto-suave">
        Uber cancela el pedido y se lo dice al cliente.
      </p>
    </Hoja>
  );
}

// ─── Sin conectar ───────────────────────────────────────────────────────────

/**
 * **Uber Eats sin conectar** (la vista vacía de la maqueta), en Nuevos: lo que hace y los tres pasos.
 * «Conectar Uber Eats» lleva a Ajustes › Integraciones, en la caja.
 */
export function ConectaUberEats({ alConectar }: { readonly alConectar: (() => void) | null }) {
  return (
    <div className="relieve flex flex-col items-center gap-e3 rounded-[18px] px-e4 py-e4 text-center">
      <LogoDeUber tam={46} />
      <b className="letra-[16px] font-extrabold">Los pedidos de Uber Eats, aquí</b>
      <p className="letra-[13px] leading-[1.35] text-texto-suave">
        Entran solos, suenan hasta que los aceptas y van directos a cocina.
      </p>
      <ol className="flex w-full flex-col gap-e2 text-left">
        {[
          ['Abre Ajustes › Integraciones', 'En la caja, o en Estook desde el móvil.'],
          ['Entra con tu cuenta de Uber Eats', 'La del dueño del local, y aceptas.'],
          ['Elige tu tienda', 'La encontramos por la dirección. Listo.'],
        ].map(([titulo, frase], i) => (
          <li key={titulo} className="flex items-start gap-e2">
            <span className="grid size-[24px] shrink-0 place-items-center rounded-redondo bg-[var(--naranja-tinte)] letra-[12.5px] font-extrabold text-[var(--naranja-letra)]">
              {i + 1}
            </span>
            <span className="leading-[1.25]">
              <b className="block letra-[13.5px] font-bold">{titulo}</b>
              <span className="letra-[12.5px] text-texto-suave">{frase}</span>
            </span>
          </li>
        ))}
      </ol>
      {alConectar !== null && (
        <button
          type="button"
          onClick={alConectar}
          className="inline-flex min-h-[2.875rem] items-center gap-e2 rounded-[14px] px-[18px] letra-[15px] font-extrabold boton-naranja"
        >
          <IconoEnchufe size={18} aria-hidden />
          Conectar Uber Eats
        </button>
      )}
    </div>
  );
}

// ─── El aviso, en todo el aparato ───────────────────────────────────────────

/** Cada cuánto vuelve a sonar lo nuevo, hasta aceptarlo o rechazarlo (la maqueta). */
const CADA_CUANTO_SUENA = 2_200;

/**
 * **El aviso de las plataformas, en todo el aparato** (Uber Eats, 0183; Glovo, 0184): lo nuevo suena
 * hasta decidir, esté donde esté la sala; lo que cancela el cliente o Glovo, una vez. Suena en todos
 * los aparatos o solo en la caja, según Ajustes › Integraciones. **«Aceptar solos»**, que se pone en
 * cada plataforma, lo hace la caja encendida: así nunca se acepta un pedido sin nadie con Estook TPV
 * abierto. Una sola campana para las dos: no suenan a la vez.
 */
export function ElAvisoDeLasPlataformas() {
  const lo = usarLoDeLlevar();
  const ejecutar = usarAcciones();
  const { yo, aparato } = usarSesion();
  const enLaCaja = aparato.funcion === 'caja';
  const uber = lo.data?.uber;
  const glovo = lo.data?.glovo;
  const suena = (lo.data?.suenaEn ?? 'todos') === 'todos' || enLaCaja;
  const aceptaLaCaja = enLaCaja && puedeEditar(yo.permisos, 'accion.tomar_nota');
  // Lo nuevo de cada plataforma, con el comando que lo acepta y si se acepta solo.
  const nuevos = useMemo(
    () => [
      ...(uber?.nuevos ?? []).map((p) => ({
        id: `uber:${p.id}`,
        pedido: p.id,
        acepta: 'aceptar_pedido_de_uber',
        solo: uber?.tienda?.aceptarSolos === true && aceptaLaCaja,
      })),
      ...(glovo?.nuevos ?? []).map((p) => ({
        id: `glovo:${p.id}`,
        pedido: p.id,
        acepta: 'aceptar_pedido_de_glovo',
        solo: glovo?.tienda?.aceptarSolos === true && aceptaLaCaja,
      })),
    ],
    [
      uber?.nuevos,
      uber?.tienda?.aceptarSolos,
      glovo?.nuevos,
      glovo?.tienda?.aceptarSolos,
      aceptaLaCaja,
    ],
  );
  const yaOidos = useRef(new Set<string>());
  const yaAceptados = useRef(new Set<string>());
  // Lo que la caja no pudo aceptar sola (la plataforma no contestó): suena, y se decide a mano.
  const [sinAceptar, setSinAceptar] = useState<ReadonlySet<string>>(() => new Set());
  const porDecidir = nuevos.filter((p) => !p.solo || sinAceptar.has(p.id));

  // Lo nuevo por decidir: suena ya y cada poco, hasta que no quede nada.
  const hayQueSonar = suena && porDecidir.length > 0;
  useEffect(() => {
    if (!hayQueSonar) return;
    tocarLaCampanada();
    const reloj = window.setInterval(tocarLaCampanada, CADA_CUANTO_SUENA);
    return () => {
      window.clearInterval(reloj);
    };
  }, [hayQueSonar]);

  // Lo que entra solo y lo que se cancela: suenan una vez cada uno.
  // (Lo que la caja no pudo aceptar ya suena arriba, hasta decidir.)
  const unaVez = [
    ...nuevos.filter((p) => p.solo).map((p) => p.id),
    ...(uber?.cancelados ?? []).map((p) => `uber:${p.id}`),
    ...(glovo?.cancelados ?? []).map((p) => `glovo:${p.id}`),
  ];
  const clave = unaVez.join(',');
  useEffect(() => {
    const nuevosDeVerdad = unaVez.filter((id) => !yaOidos.current.has(id));
    for (const id of nuevosDeVerdad) yaOidos.current.add(id);
    if (suena && nuevosDeVerdad.length > 0) tocarLaCampanada();
    // `clave` resume `unaVez`: con la lista entera se volvería a mirar en cada lectura.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave, suena]);

  // «Aceptar solos»: la caja los acepta al llegar, uno a uno (lo programado también: Uber lo pide).
  useEffect(() => {
    for (const p of nuevos) {
      if (!p.solo || yaAceptados.current.has(p.id)) continue;
      yaAceptados.current.add(p.id);
      void ejecutar(p.acepta, { pedido_id: p.pedido }).then((hecho) => {
        if (!hecho.ok) setSinAceptar((antes) => new Set([...antes, p.id]));
      });
    }
  }, [nuevos, ejecutar]);

  return null;
}
