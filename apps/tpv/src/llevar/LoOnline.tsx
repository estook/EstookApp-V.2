import {
  laCuentaAtras,
  laHoraDeSalirParaLlegar,
  MINUTOS_DE_REPARTO,
  NOMBRE_DE_LA_PUERTA,
  NOMBRE_DEL_ENVASE,
  NOMBRE_DEL_ENVIO,
} from '@estook/dominio';
import {
  IconoAvisos,
  IconoBien,
  IconoCajon,
  IconoCobrar,
  IconoMovil,
  IconoNota,
  IconoReloj,
  IconoTelefono,
  IconoUbicacion,
} from '@estook/iconos';
import { Hoja, SenalDeOnline, usarElReloj } from '@estook/ui';
import type { LoDeLlevar, PedidoOnlineEnNuevos } from '../datos/tipos.ts';
import { euros, eurosConSimbolo, laHora } from '../logica/texto.ts';
import { LosDosBotones } from './LoDeUber.tsx';

/**
 * **Los pedidos online en Para llevar** (0262 y 0265; maqueta aprobada el 31-dic): lo que entra por la tienda
 * del local sale en Nuevos, suena y espera diez minutos a que alguien lo acepte. Aceptado, es un pedido de
 * Para llevar como los demás, con su etiqueta «ONLINE».
 */

/** «ONLINE»: de dónde viene, junto al nombre. */
export function EtiquetaOnline() {
  return <span className="etiqueta-online">ONLINE</span>;
}

const DIBUJO_DE_LA_FORMA = {
  efectivo: IconoCajon,
  tarjeta: IconoCobrar,
  bizum: IconoMovil,
} as const;
const NOMBRE_DE_LA_FORMA = { efectivo: 'Efectivo', tarjeta: 'Tarjeta', bizum: 'Bizum' } as const;

/** Cómo lo va a pagar: aquí al recogerlo, o en la puerta de su casa y con cuánto. */
function ComoPaga({ p }: { readonly p: PedidoOnlineEnNuevos }) {
  if (p.pagadoEnLaWeb === true) {
    return (
      <p className="flex items-center gap-e2 letra-[13.5px] font-bold text-bien">
        <IconoBien size={18} aria-hidden className="shrink-0" />
        Pagado online con tarjeta
      </p>
    );
  }
  const forma = p.formaPrevista ?? 'efectivo';
  const Dibujo = p.como === 'recoge' ? IconoCajon : DIBUJO_DE_LA_FORMA[forma];
  return (
    <p className="flex items-center gap-e2 letra-[13.5px] font-bold">
      <Dibujo size={18} aria-hidden className="shrink-0" />
      {p.como === 'recoge'
        ? 'Paga aquí, al recogerlo'
        : `${NOMBRE_DE_LA_FORMA[forma]} en la puerta${p.pagaCon === null ? '' : ` · con ${euros(p.pagaCon).replace(/,00$/, '')} €`}`}
    </p>
  );
}

/** «Acepta en 9:26 o se anula solo». En el último minuto, en rojo. */
function LoQueQueda({
  p,
  diferencia,
}: {
  readonly p: PedidoOnlineEnNuevos;
  readonly diferencia: number;
}) {
  // Cuenta segundos: su propio reloj, que late cada segundo (el del tablero va de diez en diez).
  const segundos = Math.max(
    0,
    Math.floor((Date.parse(p.caducaEn) - (usarElReloj() + diferencia)) / 1000),
  );
  return (
    <p
      className={`flex items-center gap-e2 rounded-[12px] px-[10px] py-e2 letra-[13.5px] font-bold ${segundos < 60 ? 'bg-mal-suave text-mal' : 'bg-atencion-suave text-atencion'}`}
    >
      <IconoAvisos size={17} aria-hidden className="campana-que-tiembla" />
      <span>
        Acepta en <b className="font-extrabold tabular-nums">{laCuentaAtras(segundos)}</b> o se
        anula solo
      </span>
    </p>
  );
}

function LosPlatos({
  p,
  conPrecio = false,
}: {
  readonly p: PedidoOnlineEnNuevos;
  readonly conPrecio?: boolean;
}) {
  return (
    <ul className="relative flex flex-col gap-[5px] letra-[14.5px] font-semibold">
      {p.platos.map((plato, i) => (
        <li key={`${plato.nombre}-${String(i)}`} className="flex items-baseline gap-[9px]">
          <i className="inline-grid h-[22px] min-w-[26px] place-items-center rounded-[7px] bg-[var(--relieve-fuerte)] px-[6px] letra-[13px] font-extrabold not-italic">
            {plato.cantidad}
          </i>
          <span className="min-w-0 flex-1">
            {plato.nombre}
            {plato.opciones.length > 0 && (
              <small className="block letra-[12.5px] font-bold text-atencion">
                {plato.opciones.join(' · ')}
              </small>
            )}
          </span>
          {conPrecio && (
            <span className="shrink-0 tabular-nums">{eurosConSimbolo(plato.importeCentimos)}</span>
          )}
        </li>
      ))}
    </ul>
  );
}

const laCasa = (p: PedidoOnlineEnNuevos) =>
  [p.direccion, p.piso].filter((x) => x !== null && x !== '').join(', ');

/** Debajo del nombre: si viene a por él o a dónde se lleva, y a qué hora. */
function aDondeVa(p: PedidoOnlineEnNuevos): string {
  const cuando = p.paraLas === null ? 'cuanto antes' : laHora(p.paraLas);
  return p.como === 'recoge' ? `Lo recoge · ${cuando}` : `A domicilio · ${laCasa(p)}`;
}

/** A qué hora hay que tenerlo: la que pidió (a domicilio, con el camino descontado) o lo que se tarda. */
export function cuandoEstaListo(
  p: PedidoOnlineEnNuevos,
  lo: Pick<LoDeLlevar, 'minutosDePreparacion' | 'minutosDeReparto'>,
  ahora: number,
): string {
  const loAntesPosible = ahora + lo.minutosDePreparacion * 60_000;
  const quiere =
    p.paraLas === null
      ? 0
      : p.como === 'recoge'
        ? Date.parse(p.paraLas)
        : laHoraDeSalirParaLlegar(
            Date.parse(p.paraLas),
            lo.minutosDeReparto ?? MINUTOS_DE_REPARTO,
            ahora,
          );
  return laHora(new Date(Math.max(loAntesPosible, quiere)).toISOString());
}

interface LoDeUnoNuevo {
  readonly p: PedidoOnlineEnNuevos;
  readonly diferencia: number;
  readonly listoALas: string;
  readonly haciendo: boolean;
  readonly alRechazar: () => void;
  readonly alAceptar: () => void;
}

export function TarjetaNuevaOnline({
  p,
  diferencia,
  listoALas,
  haciendo,
  alAbrir,
  alRechazar,
  alAceptar,
}: LoDeUnoNuevo & { readonly alAbrir: () => void }) {
  return (
    <article
      aria-label={`Online: ${p.nombre ?? 'Cliente'}`}
      onClick={alAbrir}
      className="pedido-de-llevar de-online nuevo-de-plataforma flex cursor-pointer flex-col gap-[10px] rounded-[18px] p-[12px]"
    >
      <div className="relative flex items-center gap-[10px]">
        <SenalDeOnline tam={38} />
        <div className="min-w-0 flex-1 leading-[1.2]">
          <span className="flex min-w-0 items-center gap-[7px]">
            <b className="truncate letra-[16px] font-extrabold">{p.nombre ?? 'Cliente'}</b>
            <EtiquetaOnline />
          </span>
          <small className="mt-[2px] block letra-[12.5px] font-semibold text-texto-tenue [overflow-wrap:anywhere]">
            {aDondeVa(p)}
          </small>
        </div>
        <span className="letra-[15px] font-extrabold tabular-nums">
          {eurosConSimbolo(p.totalCentimos)}
        </span>
      </div>
      {p.como === 'domicilio' && p.paraLas !== null && (
        <p className="flex items-center gap-e2 letra-[13.5px] font-bold">
          <IconoReloj size={18} aria-hidden className="shrink-0" />
          Llega a las {laHora(p.paraLas)}
        </p>
      )}
      <LosPlatos p={p} />
      <ComoPaga p={p} />
      <LoQueQueda p={p} diferencia={diferencia} />
      <LosDosBotones
        listoALas={listoALas}
        haciendo={haciendo}
        alRechazar={alRechazar}
        alAceptar={alAceptar}
      />
    </article>
  );
}

/** Lo que cancela el cliente, o lo que nadie aceptó: tachado un rato, para que nadie lo empiece. */
export function TarjetaAnuladaOnline({ p }: { readonly p: PedidoOnlineEnNuevos }) {
  return (
    <article
      aria-label={`Online: ${p.nombre ?? 'Cliente'}, anulado`}
      className="pedido-de-llevar de-online cancelado flex flex-col gap-e2 rounded-[18px] p-[12px]"
    >
      <div className="relative flex items-center gap-[10px]">
        <SenalDeOnline tam={38} />
        <div className="min-w-0 flex-1 leading-[1.2]">
          <b className="block truncate letra-[16px] font-extrabold line-through">
            {p.nombre ?? 'Cliente'}
          </b>
          <small className="mt-[2px] block letra-[12.5px] font-bold text-mal">
            {p.caducado ? 'Nadie lo aceptó a tiempo' : 'Lo ha cancelado el cliente'}
          </small>
        </div>
        {/* Se puede llamar: a lo mejor aún lo quiere. */}
        {p.caducado && p.telefono !== null && (
          <a
            href={`tel:${p.telefono.replace(/[^\d+]/g, '')}`}
            aria-label={`Llamar a ${p.nombre ?? 'el cliente'}: ${p.telefono}`}
            className="flex min-h-11 items-center gap-e2 rounded-[12px] bg-[var(--relieve-fuerte)] px-e3 letra-[13.5px] font-bold tabular-nums"
          >
            <IconoTelefono size={17} aria-hidden />
            {p.telefono}
          </a>
        )}
      </div>
    </article>
  );
}

/** **Con la caja cerrada**: la tienda abre y cierra con ella, y se abre desde aquí mismo. */
export function TuTiendaEstaCerrada({
  alAbrirLaCaja,
}: {
  readonly alAbrirLaCaja: (() => void) | null;
}) {
  return (
    <div className="tienda-cerrada a-lo-ancho">
      <SenalDeOnline tam={40} />
      <span className="min-w-0 flex-1 leading-[1.25]">
        <b className="block letra-[15px] font-extrabold">Tu tienda online está cerrada</b>
        <small className="block letra-[12.5px] font-semibold text-texto-tenue">
          Abre la caja para recibir pedidos
        </small>
      </span>
      {alAbrirLaCaja !== null && (
        <button
          type="button"
          onClick={alAbrirLaCaja}
          className="min-h-12 w-full rounded-[14px] px-e4 letra-[15px] font-extrabold boton-naranja"
        >
          Abrir caja
        </button>
      )}
    </div>
  );
}

/** El pedido entero, al tocar su tarjeta en Nuevos: todo lo que ha escrito el cliente. */
export function HojaDelPedidoOnline({
  p,
  diferencia,
  listoALas,
  haciendo,
  alCerrar,
  alRechazar,
  alAceptar,
}: LoDeUnoNuevo & { readonly alCerrar: () => void }) {
  const renglones = [
    { que: NOMBRE_DEL_ENVASE, centimos: p.envaseCentimos },
    { que: NOMBRE_DEL_ENVIO, centimos: p.envioCentimos },
  ].filter((x) => x.centimos > 0);
  return (
    <Hoja
      abierta
      enMedio
      titulo={p.nombre ?? 'Pedido online'}
      alCerrar={alCerrar}
      pie={
        <div className="flex w-full flex-col gap-e2">
          <LoQueQueda p={p} diferencia={diferencia} />
          <LosDosBotones
            listoALas={listoALas}
            haciendo={haciendo}
            alRechazar={alRechazar}
            alAceptar={alAceptar}
          />
        </div>
      }
    >
      <div className="flex flex-col gap-e3">
        <p className="flex items-center gap-[10px]">
          <SenalDeOnline tam={34} />
          <span className="letra-[13px] font-semibold text-texto-tenue">
            {p.como === 'recoge' ? 'Lo recoge en el local' : 'A domicilio'} · Entró por{' '}
            {enMinuscula(NOMBRE_DE_LA_PUERTA[p.puerta])} a las {laHora(p.llegoEn)}
          </span>
        </p>
        {p.paraLas !== null && (
          <Renglon dibujo={IconoReloj}>
            {p.como === 'recoge' ? 'Viene a las ' : 'Llega a las '}
            <b className="font-extrabold">{laHora(p.paraLas)}</b>
          </Renglon>
        )}
        {p.como === 'domicilio' && (
          <Renglon dibujo={IconoUbicacion}>
            <b className="font-extrabold">{laCasa(p)}</b>
            {p.codigoPostal !== null && ` · ${p.codigoPostal}`}
          </Renglon>
        )}
        {p.telefono !== null && (
          <Renglon dibujo={IconoTelefono}>
            <a href={`tel:${p.telefono.replace(/[^\d+]/g, '')}`} className="font-extrabold">
              {p.telefono}
            </a>
          </Renglon>
        )}
        {p.nota !== null && (
          <p className="flex items-center gap-e2 rounded-[11px] bg-info-suave px-[10px] py-[7px] letra-[13px] font-bold text-info">
            <IconoNota size={16} aria-hidden className="shrink-0" />
            <span className="min-w-0 [overflow-wrap:anywhere]">«{p.nota}»</span>
          </p>
        )}
        <LosPlatos p={p} conPrecio />
        <div className="flex flex-col gap-1 border-t border-borde pt-e2 letra-[14.5px] font-semibold">
          {renglones.map((x) => (
            <p key={x.que} className="flex justify-between gap-e3">
              <span>{x.que}</span>
              <span className="tabular-nums">{eurosConSimbolo(x.centimos)}</span>
            </p>
          ))}
          <p className="flex justify-between gap-e3 letra-[17px] font-extrabold">
            <span>Total</span>
            <span className="tabular-nums">{eurosConSimbolo(p.totalCentimos)}</span>
          </p>
        </div>
        <ComoPaga p={p} />
      </div>
    </Hoja>
  );
}

/** «por tu web», «por Google»: Google es un nombre, y lo demás no. */
export function enMinuscula(puerta: string): string {
  return puerta === NOMBRE_DE_LA_PUERTA.google
    ? puerta
    : puerta.charAt(0).toLowerCase() + puerta.slice(1);
}

function Renglon({
  dibujo: Dibujo,
  children,
}: {
  readonly dibujo: typeof IconoReloj;
  readonly children: React.ReactNode;
}) {
  return (
    <p className="flex items-center gap-[10px] letra-[15px] font-semibold">
      <Dibujo size={19} aria-hidden className="shrink-0 text-texto-tenue" />
      <span className="min-w-0 [overflow-wrap:anywhere]">{children}</span>
    </p>
  );
}
