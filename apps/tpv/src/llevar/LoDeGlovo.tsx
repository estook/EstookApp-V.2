import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import {
  MOTIVOS_DE_RECHAZO_DE_UBER,
  NOMBRE_DEL_MOTIVO_DE_RECHAZO,
  NOMBRE_DE_LA_PAUSA,
  PAUSAS_DE_UBER,
  type MotivoDeRechazoDeUber,
  type PausaDeUber,
} from '@estook/dominio';
import {
  IconoAtencion,
  IconoAvisos,
  IconoBien,
  IconoCajon,
  IconoCubiertos,
  IconoFlechaAbajo,
  IconoFogon,
  IconoMoto,
  IconoNota,
  IconoPersona,
  IconoReloj,
  type Icono,
} from '@estook/iconos';
import { Hoja } from '@estook/ui';
import { usarAcciones, usarLaCarta } from '../ganchos/usarLaSala.ts';
import { elIvaDeUnPedidoDeFuera, elIvaDeUnPlatoDeFuera } from '../logica/elIva.ts';
import { ElIvaDeLaLinea, ElIvaPlegado, VerElIva } from '../rapida/ElIvaPlegado.tsx';
import type {
  GlovoEnElTablero,
  PedidoDeGlovoEnNuevos,
  PlatoDeGlovo,
  QuienLoLlevaEnGlovo,
} from '../datos/tipos.ts';
import { eurosConSimbolo, laHora } from '../logica/texto.ts';

/**
 * **Glovo en Para llevar** (M29 · Glovo · 1, decisión 0184; maqueta aprobada el 12-dic). El tablero,
 * el aviso y la cuenta de reparto son los de Uber; lo que cambia es lo que da Glovo:
 *
 *   · **el código de recogida, grande**, en su amarillo: lo dice el repartidor (o el cliente) al llegar
 *   · **sin cuenta atrás**: en su lugar, cuándo llega el repartidor
 *   · **la alergia del pedido, siempre a la vista**, en rojo, y «Con cubiertos» si los pide
 *   · **«Cancelar»** con sus cuatro motivos y el aviso de los 5 € + IVA
 *   · **la tienda, arriba**: cerrarla un rato (15 min, 30, 1 h o hasta mañana) y volver a abrir
 */

/** El logo de Glovo, en sus colores (el mismo de la cabecera y de Integraciones). */
export function LogoDeGlovo({ tam = 34 }: { readonly tam?: number }) {
  return (
    <span
      aria-hidden
      className="logo-glovo grid shrink-0 place-items-center font-extrabold tracking-[-0.03em] shadow-[inset_0_0_0_1px_rgba(0,0,0,0.06)]"
      style={{ width: tam, height: tam, borderRadius: tam * 0.3, fontSize: tam * 0.33 }}
    >
      glovo
    </span>
  );
}

/** Las tres cifras que dice el repartidor al llegar: grandes en Nuevos y Acabados, pequeñas en curso. */
export function ElCodigoDeGlovo({
  codigo,
  tam = 'normal',
}: {
  readonly codigo: string | null;
  readonly tam?: 'normal' | 'peq' | 'grande';
}) {
  if (codigo === null) return null;
  return (
    <span title="Código de recogida" className={`codigo-de-glovo ${tam === 'normal' ? '' : tam}`}>
      {tam !== 'peq' && <small>{tam === 'grande' ? 'Código de recogida' : 'Código'}</small>}
      <b>{codigo}</b>
    </span>
  );
}

/** La alergia del pedido: siempre a la vista, en rojo, como las de siempre. */
export function LaAlergiaDeGlovo({ alergia }: { readonly alergia: string | null }) {
  if (alergia === null) return null;
  return (
    <p className="relative flex items-start gap-e2 rounded-[11px] border border-[color-mix(in_srgb,var(--color-mal)_32%,transparent)] bg-mal-suave px-[10px] py-e2 letra-[13.5px] font-bold leading-[1.3] text-mal">
      <IconoAtencion size={17} aria-hidden className="mt-[1px] shrink-0" />
      <span className="min-w-0">
        <b className="font-extrabold">Alergia:</b> «{alergia}»
      </span>
    </p>
  );
}

/** Lo elegido de cada plato: sus extras («2 × Extra de queso») y lo que lleva dentro un combo. */
function loDelPlato(plato: PlatoDeGlovo): string[] {
  return [
    ...plato.extras.map((e) => (e.cantidad > 1 ? `${String(e.cantidad)} × ${e.nombre}` : e.nombre)),
    ...plato.dentro,
  ];
}

/** Lo que vale una unidad de un plato de Glovo, con sus extras. */
function laUnidad(plato: PlatoDeGlovo): number {
  return plato.precio + plato.extras.reduce((suma, e) => suma + e.cantidad * e.precio, 0);
}

function LosPlatosDeGlovo({
  platos,
  conPrecio = false,
  ivas,
}: {
  readonly platos: readonly PlatoDeGlovo[];
  readonly conPrecio?: boolean;
  /** El IVA de cada plato, por su orden (0185, 1 · 2): en la hoja del pedido. */
  readonly ivas?: ReadonlyMap<number, { readonly tipo: number; readonly color: string }>;
}) {
  return (
    <ul className="relative flex flex-col gap-[5px] letra-[14.5px] font-semibold">
      {platos.map((plato, i) => {
        const elegido = loDelPlato(plato);
        const total = plato.cantidad * laUnidad(plato);
        const iva = ivas?.get(i);
        return (
          <li key={`${plato.nombre}-${String(i)}`} className="flex items-baseline gap-[9px]">
            <i className="inline-grid h-[22px] min-w-[26px] place-items-center rounded-[7px] bg-[var(--relieve-fuerte)] px-[6px] letra-[13px] font-extrabold not-italic">
              {plato.cantidad}
            </i>
            <span className="min-w-0 flex-1">
              {plato.nombre}
              {elegido.length > 0 && (
                <small className="block letra-[12.5px] font-bold text-atencion">
                  {elegido.join(' · ')}
                </small>
              )}
            </span>
            {iva !== undefined && <ElIvaDeLaLinea tipo={iva.tipo} color={iva.color} />}
            {conPrecio && (
              <span className="shrink-0 letra-[14px] font-bold tabular-nums">
                {eurosConSimbolo(total)}
              </span>
            )}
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

/** Un chip pequeño del pedido: «Con cubiertos», «Pago en la recogida». */
export function ChipDeGlovo({
  icono: Dibujo,
  clase,
  children,
}: {
  readonly icono: Icono;
  readonly clase: string;
  readonly children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex h-[28px] shrink-0 items-center gap-[5px] whitespace-nowrap rounded-[10px] px-[10px] letra-[12.5px] font-extrabold ${clase}`}
    >
      <Dibujo size={16} aria-hidden />
      {children}
    </span>
  );
}

/** «Pago en la recogida»: el repartidor de Glovo le paga el pedido al local al recogerlo. */
export function PagoEnLaRecogida() {
  return (
    <ChipDeGlovo icono={IconoCajon} clase="bg-atencion-suave text-atencion">
      Pago en la recogida
    </ChipDeGlovo>
  );
}

function LosChips({ p }: { readonly p: PedidoDeGlovoEnNuevos }) {
  if (!p.cubiertos && !p.pagaElRepartidor) return null;
  return (
    <div className="relative flex flex-wrap gap-[6px]">
      {p.cubiertos && (
        <ChipDeGlovo icono={IconoCubiertos} clase="bg-[var(--relieve-fuerte)] text-texto-suave">
          Con cubiertos
        </ChipDeGlovo>
      )}
      {p.pagaElRepartidor && <PagoEnLaRecogida />}
    </div>
  );
}

/** Quién viene a por él, para «… llega a las 21:52». */
function quienLlega(quien: QuienLoLlevaEnGlovo): string {
  return quien === 'glovo'
    ? 'El repartidor llega a las'
    : quien === 'cliente'
      ? 'El cliente pasa a las'
      : 'Tiene que salir a las';
}

/** Cuándo llega el repartidor, en vez de la cuenta atrás de Uber: Glovo no tiene prisa por aceptar. */
function CuandoLlega({ p }: { readonly p: PedidoDeGlovoEnNuevos }) {
  if (p.llegaEn === null) return null;
  return (
    <p className="llega-el-repartidor relative flex items-center gap-e2 rounded-[12px] bg-atencion-suave px-[10px] py-e2 letra-[13.5px] font-bold text-atencion">
      <IconoAvisos size={17} aria-hidden />
      <span>
        {quienLlega(p.quienLoLleva)} <b className="font-extrabold">{laHora(p.llegaEn)}</b>
      </span>
    </p>
  );
}

function LosDosBotones({
  haciendo,
  alCancelar,
  alAceptar,
}: {
  readonly haciendo: boolean;
  readonly alCancelar: () => void;
  readonly alAceptar: () => void;
}) {
  return (
    <div className="grid grid-cols-[1fr_1.9fr] gap-e2">
      <button
        type="button"
        disabled={haciendo}
        onClick={(e) => {
          e.stopPropagation();
          alCancelar();
        }}
        className="min-h-[46px] rounded-[14px] bg-[var(--relieve-fuerte)] px-e3 letra-[15px] font-bold disabled:opacity-60"
      >
        Cancelar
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
        Aceptar
      </button>
    </div>
  );
}

// ─── Lo nuevo ───────────────────────────────────────────────────────────────

export function TarjetaNuevaDeGlovo({
  p,
  haciendo,
  alAbrir,
  alCancelar,
  alAceptar,
}: {
  readonly p: PedidoDeGlovoEnNuevos;
  readonly haciendo: boolean;
  readonly alAbrir: () => void;
  readonly alCancelar: () => void;
  readonly alAceptar: () => void;
}) {
  return (
    <article
      aria-label={`Glovo: ${p.cliente ?? 'Cliente'}, #${p.codigo}`}
      onClick={alAbrir}
      className="pedido-de-llevar de-glovo nuevo-de-plataforma flex cursor-pointer flex-col gap-[10px] rounded-[18px] p-[12px]"
    >
      <div className="relative flex items-center gap-[10px]">
        <LogoDeGlovo tam={38} />
        <div className="min-w-0 flex-1 leading-[1.2]">
          <b className="block truncate letra-[16px] font-extrabold">{p.cliente ?? 'Cliente'}</b>
          <small className="mt-[2px] block truncate letra-[12.5px] font-semibold text-texto-tenue">
            #{p.codigo} · {eurosConSimbolo(p.totalCentimos)}
          </small>
        </div>
        <ElCodigoDeGlovo codigo={p.codigoDeRecogida} />
      </div>
      <LosPlatosDeGlovo platos={p.platos} />
      <LaAlergiaDeGlovo alergia={p.alergia} />
      <LaNotaDelPedido notas={p.notas} />
      <LosChips p={p} />
      <CuandoLlega p={p} />
      <LosDosBotones haciendo={haciendo} alCancelar={alCancelar} alAceptar={alAceptar} />
    </article>
  );
}

/** Lo que cancela Glovo sin aceptar: tachado un rato, para que nadie lo empiece, y si lo paga. */
export function TarjetaCanceladaDeGlovo({ p }: { readonly p: PedidoDeGlovoEnNuevos }) {
  return (
    <article
      aria-label={`Glovo: ${p.cliente ?? 'Cliente'}, cancelado`}
      className="pedido-de-llevar de-glovo cancelado flex flex-col gap-e2 rounded-[18px] p-[12px]"
    >
      <div className="relative flex items-center gap-[10px]">
        <LogoDeGlovo tam={38} />
        <div className="min-w-0 flex-1 leading-[1.2]">
          <b className="block truncate letra-[16px] font-extrabold line-through">
            {p.cliente ?? 'Cliente'}
          </b>
          <small className="mt-[2px] block truncate letra-[12.5px] font-bold text-mal">
            #{p.codigo} ·{' '}
            {p.motivoDeCancelacion === 'USER_ERROR'
              ? 'Lo ha cancelado el cliente'
              : 'Lo ha cancelado Glovo'}
          </small>
        </div>
      </div>
      {p.pagaLosPlatos !== null && (
        <p className="relative letra-[12.5px] font-bold text-texto-suave">
          {p.pagaLosPlatos
            ? 'Glovo te paga los platos: no hace falta hacer nada.'
            : 'Glovo no paga este pedido.'}
        </p>
      )}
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

const QUIEN_LO_LLEVA: Readonly<Record<QuienLoLlevaEnGlovo, string>> = {
  glovo: 'Reparte Glovo',
  cliente: 'Lo recoge el cliente',
  local: 'Lo reparte el local',
};

/** El pedido entero, al tocar su tarjeta en Nuevos. */
export function HojaDelPedidoDeGlovo({
  p,
  haciendo,
  alCerrar,
  alCancelar,
  alAceptar,
}: {
  readonly p: PedidoDeGlovoEnNuevos;
  readonly haciendo: boolean;
  readonly alCerrar: () => void;
  readonly alCancelar: () => void;
  readonly alAceptar: () => void;
}) {
  const carta = usarLaCarta();
  const [verElIva, setVerElIva] = useState(false);
  // **El IVA de cada línea** (0185, 1 · 2): es reparto, cada plato con el suyo. Glovo aún no enlaza
  // con la carta ni lleva ticket (Glovo · 2): lo que es cada plato, por su nombre.
  const tipos = carta.data?.iva ?? null;
  const ivas = new Map(
    tipos === null
      ? []
      : p.platos.map((plato, i) => [i, elIvaDeUnPlatoDeFuera(plato.nombre, tipos)] as const),
  );
  // La suma plegada: lo que da Glovo, entre los tipos de sus platos en proporción a sus precios
  // (con su descuento, si lo hay, repartido igual: 0185, 1 · 2, punto 3).
  const elIva =
    tipos === null
      ? null
      : elIvaDeUnPedidoDeFuera(
          p.totalCentimos,
          p.platos.map((plato, i) => ({
            id: String(i),
            platoId: null,
            menuId: null,
            parteDe: null,
            nombre: plato.nombre,
            cantidad: plato.cantidad,
            precioCentimos: laUnidad(plato),
          })),
          tipos,
        );
  return (
    <Hoja
      abierta
      enMedio
      titulo={`${p.cliente ?? 'Cliente'} · #${p.codigo}`}
      alCerrar={alCerrar}
      pie={<LosDosBotones haciendo={haciendo} alCancelar={alCancelar} alAceptar={alAceptar} />}
    >
      <div className="flex flex-col gap-e3">
        <p className="flex items-center gap-[10px]">
          <LogoDeGlovo />
          <span className="letra-[13px] font-semibold text-texto-tenue">
            #{p.codigo} · entró a las {laHora(p.llegoEn)}
          </span>
        </p>
        {p.codigoDeRecogida !== null && (
          <div className="flex items-center gap-[14px]">
            <ElCodigoDeGlovo codigo={p.codigoDeRecogida} tam="grande" />
            <p className="letra-[13.5px] font-bold leading-[1.35] text-texto-suave">
              {p.quienLoLleva === 'cliente'
                ? 'El cliente lo dice al llegar.'
                : 'El repartidor lo dice al llegar.'}
              {p.llegaEn !== null && (
                <>
                  <br />
                  {p.quienLoLleva === 'cliente' ? 'Pasa' : 'Llega'} a las{' '}
                  <b className="text-texto">{laHora(p.llegaEn)}</b>.
                </>
              )}
            </p>
          </div>
        )}
        <div className="flex flex-wrap gap-e2">
          <ChipDeLaHoja icono={p.quienLoLleva === 'cliente' ? IconoPersona : IconoMoto}>
            {QUIEN_LO_LLEVA[p.quienLoLleva]}
          </ChipDeLaHoja>
          {p.pagaElRepartidor ? (
            <PagoEnLaRecogida />
          ) : (
            <ChipDeLaHoja icono={IconoBien}>Pagado en Glovo</ChipDeLaHoja>
          )}
          {p.cubiertos && <ChipDeLaHoja icono={IconoCubiertos}>Con cubiertos</ChipDeLaHoja>}
        </div>
        <LaAlergiaDeGlovo alergia={p.alergia} />
        <LosPlatosDeGlovo platos={p.platos} conPrecio ivas={ivas} />
        <LaNotaDelPedido notas={p.notas} />
        <div className="grid gap-e2 border-t border-borde pt-e2">
          <div className="flex items-end justify-between gap-e3 letra-[15px] font-extrabold">
            <span>
              Total
              <small className="block letra-[12px] font-semibold text-texto-tenue">
                Con IVA y sin el envío, como lo da Glovo
              </small>
            </span>
            <span className="grid justify-items-end gap-[6px]">
              {elIva !== null && (
                <VerElIva abierto={verElIva} alCambiar={setVerElIva} texto="El IVA" />
              )}
              <span className="tabular-nums">{eurosConSimbolo(p.totalCentimos)}</span>
            </span>
          </div>
          {elIva !== null && tipos !== null && verElIva && (
            <ElIvaPlegado iva={elIva} tipos={tipos} />
          )}
        </div>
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

/**
 * Cancelar, con uno de los cuatro motivos (los mismos que Uber): Glovo cancela el pedido y se lo dice
 * al cliente. **No se deshace**, y si la culpa es del local Glovo puede cobrar 5 € + IVA.
 */
export function HojaDeCancelarElPedidoDeGlovo({
  p,
  haciendo,
  alCerrar,
  alCancelar,
}: {
  readonly p: PedidoDeGlovoEnNuevos;
  readonly haciendo: boolean;
  readonly alCerrar: () => void;
  readonly alCancelar: (motivo: MotivoDeRechazoDeUber) => void;
}) {
  const [motivo, setMotivo] = useState<MotivoDeRechazoDeUber>('falta_un_plato');
  return (
    <Hoja
      abierta
      enMedio
      titulo="Cancelar el pedido"
      alCerrar={alCerrar}
      pie={
        <button
          type="button"
          disabled={haciendo}
          onClick={() => {
            alCancelar(motivo);
          }}
          className="min-h-[3.25rem] w-full rounded-[14px] bg-mal letra-[16px] font-extrabold text-white disabled:opacity-60"
        >
          Cancelar el pedido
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
      <p className="mt-e3 flex items-start gap-[10px] rounded-[14px] bg-mal-suave px-e3 py-[10px] letra-[13.5px] font-bold leading-[1.35] text-mal">
        <IconoAtencion size={18} aria-hidden className="mt-[1px] shrink-0" />
        <span>
          No se puede deshacer. Si la culpa es del local, Glovo puede cobrarte{' '}
          <b className="font-extrabold">5 € + IVA</b> por este pedido.
        </span>
      </p>
      <p className="mt-e3 letra-[13px] text-texto-suave">
        Glovo cancela el pedido y se lo dice al cliente.
      </p>
    </Hoja>
  );
}

// ─── La tienda, arriba ──────────────────────────────────────────────────────

/** Si está cerrada un rato: hasta cuándo, o nulo si está abierta (con su horario de siempre). */
function cerradaHasta(
  tienda: NonNullable<GlovoEnElTablero['tienda']>,
  ahora: number,
): number | null {
  if (tienda.cerradaHasta === null) return null;
  const hasta = Date.parse(tienda.cerradaHasta);
  return hasta > ahora ? hasta : null;
}

export function LaTiendaDeGlovo({
  tienda,
  ahora,
  alFallar,
}: {
  readonly tienda: NonNullable<GlovoEnElTablero['tienda']>;
  readonly ahora: number;
  readonly alFallar: (error: ErrorDeLaApi | null) => void;
}) {
  const ejecutar = usarAcciones();
  const [abierto, setAbierto] = useState(false);
  const [haciendo, setHaciendo] = useState(false);
  const caja = useRef<HTMLDivElement>(null);
  const hasta = cerradaHasta(tienda, ahora);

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

  const titulo = hasta === null ? 'Abierta' : 'Cerrada';
  const debajo =
    hasta === null
      ? 'Glovo · con su horario'
      : `Hasta las ${laHora(new Date(hasta).toISOString())}`;

  return (
    <div ref={caja} className="relative">
      <button
        type="button"
        aria-haspopup="true"
        aria-expanded={abierto}
        aria-label={`Glovo: ${titulo}`}
        disabled={haciendo}
        onClick={() => {
          setAbierto((a) => !a);
        }}
        className={`vidrio inline-flex h-11 items-center gap-[9px] whitespace-nowrap rounded-[14px] pl-1 pr-e3 text-left letra-[14px] font-bold ${hasta === null ? '' : 'text-mal'}`}
      >
        <LogoDeGlovo />
        <span className="leading-[1.1]">
          <span className="flex items-center gap-[6px]">
            <span aria-hidden className={`punto-de-la-tienda ${hasta === null ? '' : 'rojo'}`} />
            {titulo}
            <IconoFlechaAbajo size={16} aria-hidden />
          </span>
          <small className="block letra-[12px] font-semibold text-texto-tenue">{debajo}</small>
        </span>
      </button>
      {abierto && (
        <div
          role="menu"
          aria-label="La tienda en Glovo"
          className="menu-de-la-tienda absolute left-0 top-[calc(100%+8px)] z-30 flex w-[290px] flex-col gap-[2px] rounded-[18px] p-e2 shadow-s3"
        >
          <p className="mx-[10px] mb-1 mt-[6px] letra-[12.5px] font-bold text-texto-tenue">
            Cerrar en Glovo un rato
            <small className="block font-semibold">
              Por encima de tu horario; luego vuelve a abrir sola
            </small>
          </p>
          <div className="grid grid-cols-4 gap-[6px] px-[6px] pb-[6px]">
            {PAUSAS_DE_UBER.map((pausa: PausaDeUber) => (
              <button
                key={pausa}
                type="button"
                role="menuitem"
                aria-label={`Cerrar ${NOMBRE_DE_LA_PAUSA[pausa]}`}
                disabled={haciendo}
                onClick={() => void hacer('cerrar_la_tienda_de_glovo', { pausa })}
                className={`h-[42px] rounded-[11px] bg-[var(--relieve-fuerte)] font-bold ${pausa === 'manana' ? 'letra-[12px] leading-[1.1]' : 'letra-[13.5px]'}`}
              >
                {NOMBRE_DE_LA_PAUSA[pausa]}
              </button>
            ))}
          </div>
          {hasta !== null && (
            <button
              type="button"
              role="menuitem"
              disabled={haciendo}
              onClick={() => void hacer('abrir_la_tienda_de_glovo', {})}
              className="flex items-center gap-[10px] rounded-[12px] p-[10px] text-left letra-[14px] font-bold hover:bg-[var(--relieve)]"
            >
              <span className="grid size-[34px] shrink-0 place-items-center rounded-[10px] bg-bien-suave text-bien">
                <IconoBien size={18} aria-hidden />
              </span>
              <span>
                Volver a abrir
                <small className="block letra-[12.5px] font-semibold text-texto-tenue">
                  Sigue tu horario de siempre
                </small>
              </span>
            </button>
          )}
          <p className="mx-[10px] mb-[6px] mt-1 letra-[12.5px] text-texto-tenue">
            El horario de siempre se cambia en la web de Glovo.
          </p>
        </div>
      )}
    </div>
  );
}
