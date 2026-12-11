import { useState, type ReactNode } from 'react';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { puedeEditar } from '@estook/permisos';
import { Aviso, Cargando, ErrorEnCristiano, usarMedia } from '@estook/ui';
import {
  IconoAnadir,
  IconoBien,
  IconoCajon,
  IconoEntrar,
  IconoFogon,
  IconoInicio,
  IconoMoto,
  IconoNota,
  IconoParaLlevar,
  IconoPersona,
  IconoReloj,
  type Icono,
} from '@estook/iconos';
import type { FormaDePago } from '@estook/dominio';
import { LaBarraDeArriba } from '../inicio/LaBarraDeArriba.tsx';
import { LaBarraDeAbajo } from '../inicio/LaBarraDeAbajo.tsx';
import { FalloDeLaSala, usarAcciones, usarAlSegundo, usarLaMesa } from '../ganchos/usarLaSala.ts';
import { usarLoDeLlevar } from '../ganchos/usarLoDeLlevar.ts';
import { Cobrar } from '../caja/Cobrar.tsx';
import { irA, irALaMesa } from '../navegar.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import type { LoDeLlevar, PedidoParaLlevar } from '../datos/tipos.ts';
import { euros, eurosConSimbolo, laHora } from '../logica/texto.ts';
import {
  comoSeLleva,
  cuandoPasaACocina,
  elTiempoDelPedido,
  laFormaDeEntrada,
  lasColumnasDeLlevar,
  loDeDebajo,
} from './logica.ts';

/**
 * **Para llevar** (M29 · 1 · 1, decisión 0181; maqueta aprobada el 11-dic): un tablero de tres columnas,
 * como las cocinas que trabajan con plataformas.
 *
 *   Nuevos     lo que entra de las plataformas (Uber Eats llega con M29 · 1 · 2) y, abajo, lo programado,
 *              que pasa solo a cocina el tiempo de preparación antes de su hora
 *   En curso   por hora de salida, con lo que queda: **ámbar** cuando queda poco y **rojo** si se pasa;
 *              «Listo» lo saca de la cocina y lo pasa a Acabados
 *   Acabados   lo que espera a que lo recojan (con «Cobrar», o «Entregado» si ya está pagado) y lo que
 *              ya salió hoy
 *
 * **«Para llevar del local»** abre la venta con la hoja del cliente (`#/llevar/nuevo`). Tocar un pedido
 * abre su cuenta, como una mesa. En el móvil y la tablet de pie, las tres columnas en pestañas.
 */
export function ElTableroDeLlevar() {
  const lo = usarLoDeLlevar();
  const ejecutar = usarAcciones();
  const { yo, aparato } = usarSesion();
  const tresColumnas = usarMedia('(min-width: 1024px)');
  const [pestana, setPestana] = useState<'nuevos' | 'curso' | 'hechos'>('curso');
  const [cobrando, setCobrando] = useState<PedidoParaLlevar | null>(null);
  const [haciendo, setHaciendo] = useState<string | null>(null);
  const [fallo, setFallo] = useState<ErrorDeLaApi | null>(null);
  const [noticia, setNoticia] = useState<string | null>(null);
  // Sin permiso para cobrar, «Cobrar» sale apagado, como en la mesa.
  const cobra = puedeEditar(yo.permisos, 'accion.cobrar');
  // Ajustes › Integraciones se tocan en la caja (0143).
  const aIntegraciones =
    aparato.funcion === 'caja' && puedeEditar(yo.permisos, 'accion.ajustes_del_tpv')
      ? () => {
          irA('ajustes/integraciones');
        }
      : null;
  const conTickets =
    puedeEditar(yo.permisos, 'accion.factura_de_un_ticket') ||
    puedeEditar(yo.permisos, 'accion.factura_a_mano');

  async function hacer(p: PedidoParaLlevar, nombre: string, dice: string) {
    setHaciendo(p.cuentaId);
    setFallo(null);
    setNoticia(null);
    const hecho = await ejecutar(nombre, { cuenta_id: p.cuentaId });
    setHaciendo(null);
    if (hecho.ok) setNoticia(dice);
    else setFallo(hecho.error);
  }

  const nuevo = () => {
    irA('llevar/nuevo');
  };

  if (cobrando !== null) {
    return (
      <ElCobroDeLlevar
        cuentaId={cobrando.cuentaId}
        forma={laFormaDeEntrada(cobrando)}
        alVolver={() => {
          setCobrando(null);
        }}
        alAcabar={() => {
          setNoticia(`${cobrando.nombre ?? 'El pedido'}: cobrado y entregado.`);
          setCobrando(null);
        }}
        alDejarloEnLaCaja={() => {
          setNoticia(`${cobrando.nombre ?? 'El pedido'}: el efectivo, para la caja.`);
          setCobrando(null);
        }}
      />
    );
  }

  const datos = lo.data;
  const cuerpo =
    datos === undefined ? (
      <div className="flex flex-1 items-center justify-center p-e5">
        {lo.isLoading ? (
          <Cargando que="lo de llevar" />
        ) : lo.error instanceof FalloDeLaSala ? (
          <ErrorEnCristiano error={lo.error.error} />
        ) : (
          <Aviso tono="mal" titulo="No llegamos a lo de llevar">
            Puede ser la conexión. Se vuelve a probar solo.
          </Aviso>
        )}
      </div>
    ) : (
      <ElTablero
        lo={datos}
        ahora={lo.ahora}
        tresColumnas={tresColumnas}
        pestana={pestana}
        haciendo={haciendo}
        conTickets={conTickets}
        aIntegraciones={aIntegraciones}
        alListo={(p) => {
          void hacer(p, 'listo_para_llevar', `${p.nombre ?? 'El pedido'}, listo.`);
        }}
        alEntregar={(p) => {
          void hacer(p, 'liberar_mesa', `${p.nombre ?? 'El pedido'}, entregado.`);
        }}
        alCobrar={cobra ? setCobrando : null}
      />
    );

  return (
    <div className="fondo-con-luz flex h-pantalla flex-col text-texto">
      <LaBarraDeArriba />
      {/* Lo de arriba: el título, las plataformas y «Para llevar del local». */}
      <div className="mx-e3 mt-e3 flex min-h-[3rem] flex-wrap items-center gap-[10px]">
        <h1 className="ml-1 mr-e2 whitespace-nowrap letra-[24px] font-extrabold tracking-[-0.01em] max-md:hidden">
          Para llevar
        </h1>
        {tresColumnas ? (
          <LasPlataformas alIr={aIntegraciones} />
        ) : (
          <LasPestanas
            pestana={pestana}
            lo={datos}
            ahora={lo.ahora}
            alCambiar={(nueva) => {
              setPestana(nueva);
            }}
          />
        )}
        <span aria-hidden className="flex-1 max-md:hidden" />
        <button
          type="button"
          onClick={nuevo}
          aria-label="Para llevar del local"
          className="flex min-h-[2.875rem] shrink-0 items-center justify-center gap-e2 whitespace-nowrap rounded-[14px] px-[18px] letra-[15px] font-extrabold boton-naranja max-md:size-[2.875rem] max-md:px-0"
        >
          <IconoAnadir size={20} aria-hidden />
          <span className="max-md:sr-only">Para llevar del local</span>
        </button>
      </div>
      {fallo !== null && (
        <div className="mx-e3 mt-e3">
          <ErrorEnCristiano error={fallo} />
        </div>
      )}
      {noticia !== null && (
        <p
          role="status"
          className="mx-e3 mt-e3 rounded-[12px] bg-bien-suave px-e3 py-e2 letra-[14px] font-bold text-bien"
        >
          {noticia}
        </p>
      )}
      <div className="mx-e3 mb-e3 mt-e3 flex min-h-0 flex-1 flex-col">{cuerpo}</div>
      <LaBarraDeAbajo />
    </div>
  );
}

// ─── El tablero ─────────────────────────────────────────────────────────────

function ElTablero({
  lo,
  ahora,
  tresColumnas,
  pestana,
  haciendo,
  conTickets,
  aIntegraciones,
  alListo,
  alEntregar,
  alCobrar,
}: {
  readonly lo: LoDeLlevar;
  readonly ahora: number;
  readonly tresColumnas: boolean;
  readonly pestana: 'nuevos' | 'curso' | 'hechos';
  readonly haciendo: string | null;
  readonly conTickets: boolean;
  readonly aIntegraciones: (() => void) | null;
  readonly alListo: (p: PedidoParaLlevar) => void;
  readonly alEntregar: (p: PedidoParaLlevar) => void;
  readonly alCobrar: ((p: PedidoParaLlevar) => void) | null;
}) {
  const { programados, enCurso, esperan } = lasColumnasDeLlevar(lo, ahora);

  const nuevos = (
    <>
      <SinPlataformas alIr={aIntegraciones} />
      {programados.length > 0 && (
        <>
          <Subtitulo icono={IconoReloj}>Programados</Subtitulo>
          {programados.map((p) => (
            <TarjetaProgramada key={p.cuentaId} p={p} minutos={lo.minutosDePreparacion} />
          ))}
        </>
      )}
    </>
  );
  const curso =
    enCurso.length === 0 ? (
      <Vacio>Nada en marcha. Lo que mandes a cocina sale aquí, por su hora.</Vacio>
    ) : (
      enCurso.map((p) => (
        <TarjetaEnCurso
          key={p.cuentaId}
          p={p}
          ahora={ahora}
          ambar={lo.minutosDelAmbar}
          haciendo={haciendo === p.cuentaId}
          alListo={() => {
            alListo(p);
          }}
        />
      ))
    );
  const hechos = (
    <>
      <Subtitulo icono={IconoMoto}>Esperan a que los recojan</Subtitulo>
      {esperan.length === 0 ? (
        <Vacio>Nadie esperando.</Vacio>
      ) : (
        esperan.map((p) => (
          <TarjetaQueEspera
            key={p.cuentaId}
            p={p}
            haciendo={haciendo === p.cuentaId}
            alEntregar={() => {
              alEntregar(p);
            }}
            alCobrar={
              alCobrar === null
                ? null
                : () => {
                    alCobrar(p);
                  }
            }
          />
        ))
      )}
      {lo.salieron.length > 0 && (
        <>
          <Subtitulo icono={IconoBien}>Ya salieron</Subtitulo>
          <ul className="flex flex-col gap-[6px]">
            {lo.salieron.map((s) => (
              <li
                key={s.cuentaId}
                className="relieve flex items-center gap-[10px] rounded-[14px] px-[10px] py-[9px] letra-[14px] font-semibold text-texto-suave"
              >
                <LogoDeLlevar como={s.como} mini />
                <span className="min-w-0 flex-1 truncate">
                  <b className="font-bold text-texto">{s.nombre ?? 'Sin nombre'}</b> ·{' '}
                  {comoSeLleva(s).toLowerCase()}
                </span>
                <span className="tabular-nums">{laHora(s.salioEn)}</span>
                <IconoBien size={18} aria-hidden className="text-bien" />
              </li>
            ))}
          </ul>
          {lo.salieronHoy > lo.salieron.length && conTickets && (
            <button
              type="button"
              onClick={() => {
                irA('facturas');
              }}
              className="self-center rounded-[10px] px-e3 py-e2 letra-[13.5px] font-bold text-[var(--naranja-letra)]"
            >
              Ver los {lo.salieronHoy} de hoy
            </button>
          )}
        </>
      )}
    </>
  );

  if (!tresColumnas) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-[10px] overflow-y-auto pb-e2">
        {pestana === 'nuevos' ? nuevos : pestana === 'curso' ? curso : hechos}
      </div>
    );
  }

  return (
    <div className="grid min-h-0 flex-1 grid-cols-[1.08fr_1fr_0.92fr] gap-e3">
      <Columna
        titulo="Nuevos"
        icono={IconoEntrar}
        color="text-mal"
        cuantos={null}
        debajo="De las plataformas"
      >
        {nuevos}
      </Columna>
      <Columna
        titulo="En curso"
        icono={IconoFogon}
        color="text-naranja"
        cuantos={enCurso.length}
        debajo="Por hora de salida"
      >
        {curso}
      </Columna>
      <Columna
        titulo="Acabados"
        icono={IconoBien}
        color="text-bien"
        cuantos={esperan.length}
        debajo={`Hoy, ${String(lo.salieronHoy)}`}
      >
        {hechos}
      </Columna>
    </div>
  );
}

function Columna({
  titulo,
  icono: Dibujo,
  color,
  cuantos,
  debajo,
  children,
}: {
  readonly titulo: string;
  readonly icono: Icono;
  readonly color: string;
  readonly cuantos: number | null;
  readonly debajo: string;
  readonly children: ReactNode;
}) {
  return (
    <section
      aria-label={titulo}
      className="vidrio flex min-h-0 flex-col overflow-hidden rounded-[22px]"
    >
      <h2 className="flex items-center gap-[10px] px-e4 pb-[10px] pt-[14px] letra-[16px] font-extrabold">
        <Dibujo size={22} aria-hidden className={color} />
        <span className="flex flex-1 items-center gap-[10px]">
          {titulo}
          {cuantos !== null && cuantos > 0 && <Cuantos n={cuantos} />}
        </span>
        <small className="letra-[13px] font-semibold text-texto-tenue">{debajo}</small>
      </h2>
      <div className="flex min-h-0 flex-1 flex-col gap-[10px] overflow-y-auto px-e3 pb-[14px] pt-[2px]">
        {children}
      </div>
    </section>
  );
}

function Cuantos({ n }: { readonly n: number }) {
  return (
    <span className="inline-grid h-[21px] min-w-[21px] place-items-center rounded-redondo bg-[var(--relieve-fuerte)] px-[6px] letra-[12px] font-extrabold text-texto">
      {n}
    </span>
  );
}

function Subtitulo({
  icono: Dibujo,
  children,
}: {
  readonly icono: Icono;
  readonly children: string;
}) {
  return (
    <h3 className="mx-1 mt-[6px] flex items-center gap-e2 letra-[13px] font-bold text-texto-tenue">
      <Dibujo size={16} aria-hidden />
      {children}
    </h3>
  );
}

function Vacio({ children }: { readonly children: string }) {
  return (
    <p className="mx-1 rounded-[14px] px-e2 py-e3 letra-[13.5px] text-texto-tenue">{children}</p>
  );
}

// ─── Las tarjetas ───────────────────────────────────────────────────────────

/** La cabecera de cada tarjeta: el logo, quién y lo de debajo, y lo de la derecha. */
function Cabecera({
  p,
  debajo,
  derecha,
}: {
  readonly p: PedidoParaLlevar;
  readonly debajo: string;
  readonly derecha?: ReactNode;
}) {
  return (
    <div className="relative flex items-center gap-[10px]">
      <LogoDeLlevar como={p.como} />
      <div className="min-w-0 flex-1 leading-[1.2]">
        <b className="block truncate letra-[16px] font-extrabold">{p.nombre ?? 'Sin nombre'}</b>
        <small className="mt-[2px] block truncate letra-[12.5px] font-semibold text-texto-tenue">
          {debajo}
        </small>
      </div>
      {derecha}
    </div>
  );
}

function LasLineas({ p }: { readonly p: PedidoParaLlevar }) {
  return (
    <ul className="relative flex flex-col gap-[5px] letra-[14.5px] font-semibold">
      {p.platos.map((plato, i) => (
        <li key={`${plato.nombre}-${String(i)}`} className="flex items-baseline gap-[9px]">
          <i className="inline-grid h-[22px] min-w-[26px] place-items-center rounded-[7px] bg-[var(--relieve-fuerte)] px-[6px] letra-[13px] font-extrabold not-italic">
            {plato.cantidad}
          </i>
          <span className="min-w-0">
            {plato.nombre}
            {(plato.opciones.length > 0 || plato.nota !== null) && (
              <small className="block letra-[12.5px] font-bold text-atencion">
                {[...plato.opciones, ...(plato.nota === null ? [] : [`«${plato.nota}»`])].join(
                  ' · ',
                )}
              </small>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Un chip pequeño: el reloj con lo que queda, «Para las 22:30», «con 20 €». */
function Chip({
  icono: Dibujo,
  clase,
  seMueve = false,
  children,
}: {
  readonly icono: Icono;
  readonly clase: string;
  /** La moto o la persona que espera, que se mueve un poco. */
  readonly seMueve?: boolean;
  readonly children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex h-[30px] shrink-0 items-center gap-[5px] whitespace-nowrap rounded-[10px] px-[10px] letra-[13.5px] font-extrabold ${clase}`}
    >
      <Dibujo size={16} aria-hidden className={seMueve ? 'moto-que-espera' : undefined} />
      {children}
    </span>
  );
}

/** Tocar la tarjeta abre su cuenta, como una mesa: los botones de dentro no la abren. */
function Tarjeta({
  p,
  clase,
  children,
}: {
  readonly p: PedidoParaLlevar;
  readonly clase: string;
  readonly children: ReactNode;
}) {
  return (
    <article
      aria-label={p.nombre ?? 'Pedido para llevar'}
      onClick={() => {
        irALaMesa(p.cuentaId);
      }}
      className={`pedido-de-llevar flex cursor-pointer flex-col gap-[10px] rounded-[18px] p-[12px] ${clase}`}
    >
      {children}
    </article>
  );
}

function sinAbrir(hacer: () => void) {
  return (evento: { stopPropagation: () => void }) => {
    evento.stopPropagation();
    hacer();
  };
}

function LaNota({ p }: { readonly p: PedidoParaLlevar }) {
  if (p.nota === null && p.piso === null) return null;
  return (
    <p className="relative flex items-center gap-e2 rounded-[11px] bg-info-suave px-[10px] py-[7px] letra-[13px] font-bold text-info">
      <IconoNota size={16} aria-hidden className="shrink-0" />
      <span className="min-w-0">
        {[p.piso, p.nota === null ? null : `«${p.nota}»`].filter((x) => x !== null).join(' · ')}
      </span>
    </p>
  );
}

function TarjetaEnCurso({
  p,
  ahora,
  ambar,
  haciendo,
  alListo,
}: {
  readonly p: PedidoParaLlevar;
  readonly ahora: number;
  readonly ambar: number;
  readonly haciendo: boolean;
  readonly alListo: () => void;
}) {
  const tiempo = elTiempoDelPedido(p, ahora, ambar);
  const clase = tiempo.color === 'rojo' ? 'en-rojo' : tiempo.color === 'ambar' ? 'en-ambar' : '';
  const chip =
    tiempo.color === 'rojo'
      ? 'bg-[#d93a2b] text-white'
      : tiempo.color === 'ambar'
        ? 'bg-[#e8920c] text-[#1d1300]'
        : 'bg-[var(--relieve-fuerte)]';
  return (
    <Tarjeta p={p} clase={clase}>
      <Cabecera
        p={p}
        debajo={loDeDebajo(p, false)}
        derecha={
          <Chip icono={IconoReloj} clase={chip}>
            {tiempo.quedan}
          </Chip>
        }
      />
      <LasLineas p={p} />
      {p.como === 'domicilio' && <LaNota p={p} />}
      <div className="flex items-center gap-e2">
        <span className="flex-1 letra-[13px] font-semibold text-texto-suave">
          {tiempo.sale} <b className="text-texto">{tiempo.hora}</b>
        </span>
        {p.pagaCon !== null && (
          <Chip icono={IconoCajon} clase="bg-[var(--relieve-fuerte)] text-texto-suave">
            <b className="text-texto">con {euros(p.pagaCon).replace(/,00$/, '')} €</b>
          </Chip>
        )}
        <button
          type="button"
          disabled={haciendo}
          onClick={sinAbrir(alListo)}
          className="inline-flex h-10 items-center gap-[6px] rounded-[12px] border border-[color-mix(in_srgb,var(--color-bien)_30%,transparent)] bg-bien-suave px-[14px] letra-[14px] font-extrabold text-bien disabled:opacity-60"
        >
          <IconoBien size={18} aria-hidden />
          Listo
        </button>
      </div>
    </Tarjeta>
  );
}

function TarjetaProgramada({
  p,
  minutos,
}: {
  readonly p: PedidoParaLlevar;
  readonly minutos: number;
}) {
  return (
    <Tarjeta p={p} clase="programado gap-e2">
      <Cabecera
        p={p}
        debajo={loDeDebajo(p, true)}
        derecha={
          <Chip icono={IconoReloj} clase="bg-info-suave text-info">
            Para las {laHora(p.paraLas ?? p.saleALas)}
          </Chip>
        }
      />
      <p className="letra-[13px] font-semibold text-texto-suave">
        Pasa sola a cocina a las <b className="text-texto">{cuandoPasaACocina(p, minutos)}</b>
      </p>
    </Tarjeta>
  );
}

function TarjetaQueEspera({
  p,
  haciendo,
  alEntregar,
  alCobrar,
}: {
  readonly p: PedidoParaLlevar;
  readonly haciendo: boolean;
  readonly alEntregar: () => void;
  readonly alCobrar: (() => void) | null;
}) {
  const forma =
    p.formaPrevista === null
      ? null
      : { efectivo: 'Efectivo', tarjeta: 'Tarjeta', bizum: 'Bizum' }[p.formaPrevista];
  return (
    <Tarjeta p={p} clase="">
      <Cabecera
        p={p}
        debajo={[comoSeLleva(p), p.pagada ? 'Pagado' : forma].filter((x) => x !== null).join(' · ')}
        derecha={
          <span className="letra-[15px] font-extrabold tabular-nums">
            {eurosConSimbolo(p.pagada ? p.totalCentimos : p.pendienteCentimos)}
          </span>
        }
      />
      <div className="flex items-center gap-e2">
        <Chip
          icono={p.como === 'domicilio' ? IconoMoto : IconoPersona}
          clase="bg-info-suave text-info"
          seMueve
        >
          {p.como === 'domicilio' ? 'Listo para salir' : 'Espera al cliente'}
        </Chip>
        <span aria-hidden className="flex-1" />
        {p.pagada ? (
          <button
            type="button"
            disabled={haciendo}
            onClick={sinAbrir(alEntregar)}
            className="inline-flex h-10 items-center gap-[6px] whitespace-nowrap rounded-[12px] border border-[color-mix(in_srgb,var(--color-bien)_30%,transparent)] bg-bien-suave px-[14px] letra-[14px] font-extrabold text-bien disabled:opacity-60"
          >
            <IconoBien size={18} aria-hidden />
            Entregado
          </button>
        ) : (
          <button
            type="button"
            disabled={haciendo || alCobrar === null}
            title={alCobrar === null ? 'Sin permiso para cobrar' : undefined}
            onClick={sinAbrir(alCobrar ?? (() => undefined))}
            className="inline-flex h-10 items-center gap-[6px] whitespace-nowrap rounded-[12px] px-[14px] letra-[14px] font-extrabold boton-naranja disabled:opacity-60"
          >
            Cobrar
          </button>
        )}
      </div>
    </Tarjeta>
  );
}

// ─── Los logos y las plataformas ────────────────────────────────────────────

/** Lo del local: la moto si se lleva, la bolsa si lo recogen (Richi, 11-dic). */
export function LogoDeLlevar({
  como,
  mini = false,
}: {
  readonly como: PedidoParaLlevar['como'];
  readonly mini?: boolean;
}) {
  const Dibujo = como === 'domicilio' ? IconoMoto : IconoParaLlevar;
  return (
    <span
      title={comoSeLleva({ como })}
      className={[
        'logo-del-local grid shrink-0 place-items-center shadow-[inset_0_0_0_1px_rgba(0,0,0,0.06)]',
        mini ? 'size-[26px] rounded-[8px]' : 'size-[38px] rounded-[11px]',
      ].join(' ')}
    >
      <Dibujo size={mini ? 15 : 21} aria-hidden strokeWidth={2.2} />
    </span>
  );
}

type Plataforma = 'uber_eats' | 'glovo' | 'just_eat';

const LAS_PLATAFORMAS: readonly { id: Plataforma; nombre: string }[] = [
  { id: 'uber_eats', nombre: 'Uber Eats' },
  { id: 'glovo', nombre: 'Glovo' },
  { id: 'just_eat', nombre: 'Just Eat' },
];

/** El logo de cada plataforma, en sus colores. */
export function LogoDePlataforma({
  id,
  tam = 34,
  apagado = false,
}: {
  readonly id: Plataforma;
  readonly tam?: number;
  readonly apagado?: boolean;
}) {
  const base = `grid shrink-0 place-items-center content-center text-center font-extrabold leading-[0.95] tracking-[-0.03em] shadow-[inset_0_0_0_1px_rgba(0,0,0,0.06)] ${apagado ? 'opacity-70 saturate-[0.55]' : ''}`;
  const estilo = { width: tam, height: tam, borderRadius: tam * 0.3 };
  if (id === 'uber_eats') {
    return (
      <span aria-hidden className={`logo-uber ${base}`} style={{ ...estilo, fontSize: tam * 0.3 }}>
        Uber<b>Eats</b>
      </span>
    );
  }
  if (id === 'glovo') {
    return (
      <span
        aria-hidden
        className={`logo-glovo ${base}`}
        style={{ ...estilo, fontSize: tam * 0.33 }}
      >
        glovo
      </span>
    );
  }
  return (
    <span
      aria-hidden
      className={`logo-just-eat ${base}`}
      style={{ ...estilo, fontSize: tam * 0.22 }}
    >
      <IconoInicio size={tam * 0.4} aria-hidden className="mb-[2px]" />
      Just Eat
    </span>
  );
}

/**
 * **Las plataformas, arriba** (maqueta): cada una con su estado. En M29 · 1 · 1 aún no se conecta
 * ninguna: «Próximamente», y en la caja llevan a Ajustes › Integraciones.
 */
function LasPlataformas({ alIr }: { readonly alIr: (() => void) | null }) {
  return (
    <>
      {LAS_PLATAFORMAS.map((pl) => {
        const dentro = (
          <>
            <LogoDePlataforma id={pl.id} apagado />
            <span className="text-left leading-[1.1]">
              <span className="block letra-[14px] font-bold">{pl.nombre}</span>
              <small className="block letra-[12px] font-semibold text-texto-tenue">
                Próximamente
              </small>
            </span>
          </>
        );
        const clase =
          'vidrio inline-flex h-11 items-center gap-[9px] whitespace-nowrap rounded-[14px] pl-1 pr-e3';
        return alIr === null ? (
          <span key={pl.id} className={clase}>
            {dentro}
          </span>
        ) : (
          <button
            key={pl.id}
            type="button"
            onClick={alIr}
            title="Ajustes › Integraciones"
            className={clase}
          >
            {dentro}
          </button>
        );
      })}
    </>
  );
}

/** En «Nuevos», mientras no haya plataformas: lo que llegará aquí. */
function SinPlataformas({ alIr }: { readonly alIr: (() => void) | null }) {
  return (
    <div className="relieve flex flex-col items-center gap-e2 rounded-[18px] px-e4 py-e4 text-center">
      <div className="flex gap-e2">
        {LAS_PLATAFORMAS.map((pl) => (
          <LogoDePlataforma key={pl.id} id={pl.id} tam={40} apagado={pl.id !== 'uber_eats'} />
        ))}
      </div>
      <b className="mt-1 letra-[15px] font-extrabold">Los pedidos de Uber Eats, aquí</b>
      <p className="letra-[13px] leading-[1.35] text-texto-suave">
        Muy pronto: entrarán solos, sonarán hasta que los aceptes e irán directos a cocina.
      </p>
      {alIr !== null && (
        <button
          type="button"
          onClick={alIr}
          className="rounded-[10px] px-e3 py-1 letra-[13.5px] font-bold text-[var(--naranja-letra)]"
        >
          Ajustes › Integraciones
        </button>
      )}
    </div>
  );
}

/** En el móvil y la tablet de pie, las tres columnas en pestañas (maqueta). */
function LasPestanas({
  pestana,
  lo,
  ahora,
  alCambiar,
}: {
  readonly pestana: 'nuevos' | 'curso' | 'hechos';
  readonly lo: LoDeLlevar | undefined;
  readonly ahora: number;
  readonly alCambiar: (nueva: 'nuevos' | 'curso' | 'hechos') => void;
}) {
  const columnas = lo === undefined ? null : lasColumnasDeLlevar(lo, ahora);
  return (
    <div
      role="tablist"
      aria-label="Para llevar"
      className="vidrio grid min-w-0 flex-1 grid-cols-3 gap-[3px] rounded-[16px] p-1"
    >
      {(
        [
          ['nuevos', 'Nuevos', columnas?.programados.length ?? 0],
          ['curso', 'En curso', columnas?.enCurso.length ?? 0],
          ['hechos', 'Acabados', columnas?.esperan.length ?? 0],
        ] as const
      ).map(([id, texto, n]) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={pestana === id}
          onClick={() => {
            alCambiar(id);
          }}
          className={[
            'inline-flex h-[42px] items-center justify-center gap-[6px] rounded-[12px] letra-[14px] font-bold',
            pestana === id ? 'vidrio-firme text-texto' : 'text-texto-suave',
          ].join(' ')}
        >
          {texto}
          {n > 0 && <Cuantos n={n} />}
        </button>
      ))}
    </div>
  );
}

// ─── El cobro ───────────────────────────────────────────────────────────────

/** El cobro de siempre (0144), empezando por cómo dijo que pagaría. */
function ElCobroDeLlevar({
  cuentaId,
  forma,
  alVolver,
  alAcabar,
  alDejarloEnLaCaja,
}: {
  readonly cuentaId: string;
  readonly forma: FormaDePago;
  readonly alVolver: () => void;
  readonly alAcabar: () => void;
  readonly alDejarloEnLaCaja: () => void;
}) {
  const mesa = usarLaMesa(cuentaId, usarAlSegundo());
  return (
    <Cobrar
      mesa={mesa.data}
      sinMandarAqui={0}
      formaDeEntrada={forma}
      textoDeAcabar="Listo · entregado"
      alVolver={alVolver}
      alAcabar={alAcabar}
      alDejarloEnLaCaja={alDejarloEnLaCaja}
    />
  );
}
