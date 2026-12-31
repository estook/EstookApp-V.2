import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  MOTIVOS_DE_RECHAZO_DE_UBER,
  NOMBRE_DEL_MOTIVO_DE_RECHAZO,
  laCuentaAtras,
  losSegundosParaQueLlame,
  type MotivoDeRechazoDeUber,
} from '@estook/dominio';
import {
  IconoAvisos,
  IconoBien,
  IconoCubiertos,
  IconoFogon,
  IconoMoto,
  IconoNota,
  IconoReloj,
  type Icono,
} from '@estook/iconos';
import { puedeEditar } from '@estook/permisos';
import { Hoja, LogoDePlataforma, usarElReloj } from '@estook/ui';
import { tocarLaCampanada } from '../cocina/sonidos.ts';
import { usarAcciones, usarLaCarta } from '../ganchos/usarLaSala.ts';
import { usarLoDeLlevar } from '../ganchos/usarLoDeLlevar.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import type { PedidoDeUberEnNuevos, PlatoDeUber } from '../datos/tipos.ts';
import { elIvaDeUnPlatoDeFuera } from '../logica/elIva.ts';
import { eurosConSimbolo, laHora } from '../logica/texto.ts';
import { ElIvaDeLaLinea } from '../rapida/ElIvaPlegado.tsx';

/**
 * **Uber Eats en Para llevar** (M29 · 1 · 2, decisión 0183; maqueta aprobada el 11-dic):
 *
 *   · su tienda —abierta, en pausa o con retraso— va en «Tus tiendas», con las demás (`TusTiendas`, 0265)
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

/** Rechazar y aceptar, con la hora a la que estaría listo: en Uber Eats y en lo online. */
export function LosDosBotones({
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
        <LogoDePlataforma id="uber_eats" tam={38} />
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
        <LogoDePlataforma id="uber_eats" tam={38} />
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
          <LogoDePlataforma id="uber_eats" />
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
  deUber = true,
  haciendo,
  alCerrar,
  alRechazar,
}: {
  readonly p: { readonly codigo?: string; readonly cliente: string | null };
  /** Quién se lo dice al cliente: Uber, o Estook en lo que entra por la tienda online (0265). */
  readonly deUber?: boolean;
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
        {p.codigo === undefined ? '' : `#${p.codigo} · `}
        {p.cliente ?? 'Cliente'}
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
        {deUber
          ? 'Uber cancela el pedido y se lo dice al cliente.'
          : 'El cliente lo ve al momento en su pedido.'}
      </p>
    </Hoja>
  );
}

// ─── El aviso, en todo el aparato ───────────────────────────────────────────

/** Cada cuánto vuelve a sonar lo nuevo, hasta aceptarlo o rechazarlo (la maqueta). */
const CADA_CUANTO_SUENA = 2_200;

/**
 * **El aviso de las plataformas, en todo el aparato** (Uber Eats, 0183; Glovo, 0184; lo online, 0265): lo nuevo suena
 * hasta decidir, esté donde esté la sala; lo que cancela el cliente o Glovo, una vez. Suena en todos
 * los aparatos o solo en la caja, según Ajustes › Integraciones. **«Aceptar solos»**, que se pone en
 * cada plataforma, lo hace la caja encendida: así nunca se acepta un pedido sin nadie con Estook TPV
 * abierto. Una sola campana para todas: no suenan a la vez.
 */
export function ElAvisoDeLasPlataformas() {
  const lo = usarLoDeLlevar();
  const ejecutar = usarAcciones();
  const { yo, aparato } = usarSesion();
  const enLaCaja = aparato.funcion === 'caja';
  const uber = lo.data?.uber;
  const glovo = lo.data?.glovo;
  const online = lo.data?.online;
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
      // Lo online lo decide siempre una persona: no hay «Aceptar solos» (0265).
      ...(online?.nuevos ?? []).map((p) => ({
        id: `online:${p.id}`,
        pedido: p.id,
        acepta: 'aceptar_pedido_online',
        solo: false,
      })),
    ],
    [
      uber?.nuevos,
      uber?.tienda?.aceptarSolos,
      glovo?.nuevos,
      glovo?.tienda?.aceptarSolos,
      online?.nuevos,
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
    ...(online?.anulados ?? []).map((p) => `anulado:${p.id}`),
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
