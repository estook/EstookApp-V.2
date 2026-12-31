import { useEffect, useRef, type ReactNode } from 'react';
import { NOMBRE_DEL_MOTIVO_DE_NO_ENTREGAR } from '@estook/dominio';
import {
  IconoBien,
  IconoCajon,
  IconoCobrar,
  IconoModoCocina,
  IconoMoto,
  IconoMovil,
  IconoParaLlevar,
  IconoPrisa,
  IconoSinEmpezar as IconoEntregado,
  type Icono,
} from '@estook/iconos';
import { IMAGENES_DE_MARCA } from '@estook/ui';
import type { PedidoParaLlevar } from '../datos/tipos.ts';
import { losDeLaMesa } from '../envios/losEnvios.ts';
import { usarLosEnvios } from '../ganchos/usarLosEnvios.ts';
import { euros, eurosConSimbolo } from '../logica/texto.ts';
import {
  elTipo,
  laHoraDelResguardo,
  loDelTalon,
  loQueLlevaEnCorto,
  NOMBRE_DEL_TIPO,
  type Fase,
  type LaHoraDelResguardo,
  type TipoDePedido,
} from './lasFases.ts';
import { cuandoPasaACocina, elNombreDelPedido } from './logica.ts';
import { LO_QUE_DURA_NUEVO, LO_QUE_LATE, yaSeVe, type Apunte } from './loNuevo.ts';
import { PagoEnLaRecogida } from './LoDeGlovo.tsx';
import { EtiquetaOnline } from './LoOnline.tsx';

/**
 * **Cada pedido, un resguardo** (0253; maqueta aprobada el 30-dic): a la izquierda su talón, con el color de
 * lo que es (Rápida en violeta, lo que se recoge en azul, a domicilio en naranja, y cada plataforma con el
 * suyo) y el número que se canta; a la derecha, quién o a dónde, su hora y el botón de lo que toca.
 * Tocarlo abre su ventana, con todo lo demás.
 */

const DIBUJO_DEL_TIPO: Readonly<Record<'rapida' | 'recoge' | 'domicilio', Icono>> = {
  rapida: IconoPrisa,
  recoge: IconoParaLlevar,
  domicilio: IconoMoto,
};

const DIBUJO_DE_LA_FORMA = {
  efectivo: IconoCajon,
  tarjeta: IconoCobrar,
  bizum: IconoMovil,
} as const;
const NOMBRE_DE_LA_FORMA = { efectivo: 'Efectivo', tarjeta: 'Tarjeta', bizum: 'Bizum' } as const;

/** El logo de cada plataforma, en su talón: del color del talón, y por eso sin su cuadro. */
function LaMarca({ de }: { readonly de: 'uber_eats' | 'glovo' }) {
  return (
    <img
      src={de === 'glovo' ? IMAGENES_DE_MARCA.glovo : IMAGENES_DE_MARCA.uberEats}
      alt=""
      aria-hidden
      decoding="async"
      draggable={false}
      className="marca"
    />
  );
}

function ElTalon({
  p,
  tipo,
  conNuevo,
  fino = false,
}: {
  readonly p: PedidoParaLlevar;
  readonly tipo: TipoDePedido;
  readonly conNuevo: boolean;
  readonly fino?: boolean;
}) {
  const lo = loDelTalon(p);
  const deFuera = tipo === 'uber_eats' || tipo === 'glovo';
  const Dibujo = deFuera ? null : DIBUJO_DEL_TIPO[tipo];
  return (
    <span className={`talon de-${tipo}`}>
      {conNuevo && <span className="nuevecito">Nuevo</span>}
      {deFuera && <LaMarca de={tipo} />}
      {lo}
      {/* Sin número (apuntado sin internet, o de antes), el dibujo solo y más grande. */}
      {Dibujo !== null && (
        <Dibujo size={lo === null ? 24 : fino ? 14 : 18} aria-hidden strokeWidth={2.2} />
      )}
    </span>
  );
}

/** El número del día, o el dibujo, en pequeño: en las filas y en la cabecera de la ventana. */
export function ElNumero({
  tipo,
  numero,
  clase = 'numero-peq',
}: {
  readonly tipo: 'rapida' | 'recoge' | 'domicilio';
  readonly numero: number | null | undefined;
  readonly clase?: string;
}) {
  const Dibujo = DIBUJO_DEL_TIPO[tipo];
  return (
    <span className={`${clase} de-${tipo}`}>
      {numero ?? <Dibujo size={18} aria-hidden strokeWidth={2.2} />}
    </span>
  );
}

function Cuando({ hora }: { readonly hora: LaHoraDelResguardo }) {
  return (
    <span className={`cuando ${hora.tono === 'bien' ? '' : hora.tono}`}>
      {hora.que !== '' && <small>{hora.que} </small>}
      {hora.cual}
    </span>
  );
}

function sinAbrir(hacer: () => void) {
  return (evento: { stopPropagation: () => void }) => {
    evento.stopPropagation();
    hacer();
  };
}

/** Lo que vale y cómo lo paga, en dos líneas cortas junto al botón. */
function LoQueVale({ p }: { readonly p: PedidoParaLlevar }) {
  const forma = p.formaPrevista;
  const cobrando = !p.pagada && p.enLaWeb === 'cobrando';
  const Dibujo = p.pagada ? IconoBien : forma === null ? null : DIBUJO_DE_LA_FORMA[forma];
  const como = p.pagada
    ? p.enLaWeb === 'cobrado'
      ? 'Pagado online'
      : 'Pagado'
    : cobrando
      ? 'Cobrando…'
      : p.enLaWeb === 'no_ha_salido'
        ? 'Falta cobrarlo'
        : forma === null
          ? null
          : forma === 'efectivo' && p.pagaCon !== null
            ? `Con ${euros(p.pagaCon).replace(/,00$/, '')} €`
            : NOMBRE_DE_LA_FORMA[forma];
  return (
    <span className={`vale ${p.pagada ? 'pagado' : ''}`}>
      <b className="tabular-nums">
        {eurosConSimbolo(p.pagada ? p.totalCentimos : p.pendienteCentimos)}
      </b>
      {como !== null && (
        <small>
          {Dibujo !== null && <Dibujo size={15} aria-hidden />}
          {como}
        </small>
      )}
    </span>
  );
}

function LoQueLleva({ p }: { readonly p: PedidoParaLlevar }) {
  const { platos, mas, notas } = loQueLlevaEnCorto(p);
  return (
    <span className="vale platos">
      {platos.map((x, i) => (
        <b key={`${x.nombre}-${String(i)}`}>
          <i>{x.cantidad}</i>
          {x.nombre}
        </b>
      ))}
      {mas !== null && <small>{mas}</small>}
      {notas.map((n, i) => (
        <em key={`${n.texto}-${String(i)}`} className={n.alergia ? 'alergia' : undefined}>
          {n.texto}
        </em>
      ))}
    </span>
  );
}

/** Lo que se puede hacer con él. Nulo: no se puede aquí (sin permiso para cobrar). */
export interface LoQueSeHaceConEl {
  readonly alAbrir: (p: PedidoParaLlevar) => void;
  readonly alListo: (p: PedidoParaLlevar) => void;
  readonly alEntregar: (p: PedidoParaLlevar) => void;
  readonly alRecoger: (p: PedidoParaLlevar) => void;
  readonly alMasTiempo: (p: PedidoParaLlevar) => void;
  readonly alCobrar: ((p: PedidoParaLlevar) => void) | null;
  /** Lo del reparto (0255). Nulo: la API aún no lo sabe. */
  readonly reparto: LoDelReparto | null;
}

/** Lo que se hace con un pedido que lleva alguien del local (0255). */
export interface LoDelReparto {
  /** Nulo: el local no lo apunta, y se cobra como siempre. */
  readonly llevar: {
    /** En el comandero, «Lo llevo yo»; en la caja, «¿Quién lo lleva?». */
    readonly yo: boolean;
    /** Nulo: sin permiso para cobrar. */
    readonly alPulsar: ((p: PedidoParaLlevar) => void) | null;
  } | null;
  /** Nulo: lo anula quien puede devolver y anular una mesa. */
  readonly alAnular: ((p: PedidoParaLlevar) => void) | null;
  readonly alReenviar: (p: PedidoParaLlevar) => void;
  readonly alEntregado: (p: PedidoParaLlevar) => void;
  readonly alQueLoLleveOtro: (p: PedidoParaLlevar) => void;
  readonly alNoEstabaEntregado: (p: PedidoParaLlevar) => void;
}

/** El botón de lo que toca con lo que ya está listo: cobrarlo, entregarlo, o que se lo han llevado. */
export function ElBotonDeAcabados({
  p,
  haciendo,
  hacer,
  clase = '',
}: {
  readonly p: PedidoParaLlevar;
  readonly haciendo: boolean;
  readonly hacer: Pick<LoQueSeHaceConEl, 'alEntregar' | 'alRecoger' | 'alCobrar' | 'reparto'>;
  readonly clase?: string;
}) {
  const deFuera = (p.plataforma ?? null) !== null;
  const llevar = hacer.reparto?.llevar ?? null;
  if (!deFuera && p.como === 'domicilio' && llevar !== null) {
    // Va a la calle, pagado o no: alguien lo coge, y su ticket sale para la bolsa.
    const { alPulsar } = llevar;
    return (
      <button
        type="button"
        disabled={haciendo || alPulsar === null}
        title={alPulsar === null ? 'Sin permiso para cobrar' : undefined}
        aria-label={llevar.yo ? 'Lo llevo yo' : '¿Quién lo lleva?'}
        onClick={sinAbrir(() => alPulsar?.(p))}
        className={`boton-del-resguardo de-llevar ${clase}`}
      >
        {llevar.yo ? (
          <>
            <IconoMoto size={18} aria-hidden />
            Lo llevo yo
          </>
        ) : (
          <>
            <span className="entero">¿Quién lo lleva?</span>
            <span className="breve">¿Quién va?</span>
          </>
        )}
      </button>
    );
  }
  if (!deFuera && !p.pagada) {
    const { alCobrar } = hacer;
    return (
      <button
        type="button"
        disabled={haciendo || alCobrar === null || p.enLaWeb === 'cobrando'}
        title={
          alCobrar === null
            ? 'Sin permiso para cobrar'
            : p.enLaWeb === 'cobrando'
              ? 'Se está cobrando en la web'
              : undefined
        }
        onClick={sinAbrir(() => alCobrar?.(p))}
        className={`boton-del-resguardo de-cobrar ${clase}`}
      >
        Cobrar
      </button>
    );
  }
  return (
    <button
      type="button"
      disabled={haciendo}
      onClick={sinAbrir(() => {
        if (deFuera) hacer.alRecoger(p);
        else hacer.alEntregar(p);
      })}
      className={`boton-del-resguardo de-entregar ${clase}`}
    >
      <IconoEntregado size={18} aria-hidden />
      {deFuera && p.glovo?.quienLoLleva !== 'local' ? 'Recogido' : 'Entregado'}
    </button>
  );
}

/** Quién espera lo de una plataforma: en el sitio del precio, que aquí no se cobra. */
function AQuienEspera({ p }: { readonly p: PedidoParaLlevar }) {
  const quien = p.glovo?.quienLoLleva ?? 'glovo';
  return (
    <span className="vale">
      <small>
        {quien === 'cliente'
          ? 'Esperando al cliente'
          : quien === 'local'
            ? 'Listo para salir'
            : 'Esperando al repartidor'}
      </small>
    </span>
  );
}

/** Ha vuelto sin entregar (0255): se manda otra vez, o se anula. */
function LoDeLoQueVuelve({
  p,
  haciendo,
  reparto,
}: {
  readonly p: PedidoParaLlevar;
  readonly haciendo: boolean;
  readonly reparto: LoDelReparto;
}) {
  const { alAnular } = reparto;
  return (
    <div className="linea-3 con-dos">
      <button
        type="button"
        disabled={haciendo || alAnular === null || p.pagada}
        title={
          p.pagada
            ? 'Ya está pagado: se devuelve desde Tickets'
            : alAnular === null
              ? 'Lo anula un encargado'
              : undefined
        }
        onClick={sinAbrir(() => alAnular?.(p))}
        className="boton-del-resguardo de-gris"
      >
        Anular
      </button>
      <button
        type="button"
        disabled={haciendo}
        onClick={sinAbrir(() => {
          reparto.alReenviar(p);
        })}
        className="boton-del-resguardo de-cobrar"
      >
        Volver a enviarlo
      </button>
    </div>
  );
}

export function Resguardo({
  p,
  fase,
  ahora,
  ambar,
  preparacion,
  haciendo,
  apunte,
  fino = false,
  hacer,
}: {
  readonly p: PedidoParaLlevar;
  readonly fase: Fase;
  readonly ahora: number;
  readonly ambar: number;
  readonly preparacion: number;
  readonly haciendo: boolean;
  /** Si acaba de llegar y no se ha visto aquí (0253). */
  readonly apunte: Apunte | undefined;
  /** En una línea: con más de cinco en curso, lo que va después. */
  readonly fino?: boolean;
  readonly hacer: LoQueSeHaceConEl;
}) {
  const tipo = elTipo(p);
  // Recién mandado (0215): hasta que Estook contesta, la cocina aún no lo tiene.
  const enviando = losDeLaMesa(p.cuentaId, usarLosEnvios()).length > 0;
  const donde = useRef<HTMLElement>(null);
  const porVer = apunte?.visto === null;
  // Sus latidos y su minuto empiezan cuando sale de verdad en la pantalla, no al entrar.
  useEffect(() => {
    const caja = donde.current;
    if (!porVer || caja === null) return;
    const mirador = new IntersectionObserver(
      (vistos) => {
        if (vistos.some((v) => v.isIntersecting)) yaSeVe(p.cuentaId, Date.now());
      },
      { threshold: 0.4 },
    );
    mirador.observe(caja);
    return () => {
      mirador.disconnect();
    };
  }, [porVer, p.cuentaId]);
  const hace = apunte?.visto == null ? 0 : Date.now() - apunte.visto;
  const late = apunte?.late === true && apunte.visto !== null && hace < LO_QUE_LATE;
  const conNuevo = apunte?.nuevo === true && hace < LO_QUE_DURA_NUEVO;

  const aCasa = tipo === 'domicilio';
  const quien = aCasa
    ? (p.direccion ?? elNombreDelPedido(p))
    : p.nombre === null
      ? NOMBRE_DEL_TIPO[tipo]
      : elNombreDelPedido(p);
  const hora: LaHoraDelResguardo | null = enviando
    ? { que: '', cual: 'Enviando', tono: 'bien' }
    : laHoraDelResguardo(p, fase, ahora, ambar);
  const numero = loDelTalon(p);
  const etiqueta = [
    numero,
    NOMBRE_DEL_TIPO[tipo],
    p.puerta == null ? null : 'online',
    p.nombre === null ? null : elNombreDelPedido(p),
  ]
    .filter((x) => x !== null)
    .join(', ');
  const comun = {
    ref: donde,
    'aria-label': etiqueta,
    onClick: () => {
      hacer.alAbrir(p);
    },
  };
  /** El nombre es también un botón: con el teclado se llega a la ventana. */
  const elNombre = (clase: string) => (
    <button type="button" title={quien} className={`quien ${clase}`}>
      {quien}
    </button>
  );

  if (fino) {
    const notas = loQueLlevaEnCorto(p).notas;
    return (
      <article {...comun} className={`resguardo fino es-${tipo} ${late ? 'recien' : ''}`}>
        <ElTalon p={p} tipo={tipo} conNuevo={conNuevo} fino />
        <div className="resguardo-cuerpo">
          <div className="a-quien">
            {elNombre('nombre w-full')}
            {notas.length > 0 ? (
              notas.map((n, i) => (
                <em key={`${n.texto}-${String(i)}`} className={n.alergia ? 'alergia' : undefined}>
                  {n.texto}
                </em>
              ))
            ) : (
              <small>{p.unidades === 1 ? '1 plato' : `${String(p.unidades)} platos`}</small>
            )}
          </div>
          {hora !== null && <Cuando hora={hora} />}
          <button
            type="button"
            disabled={haciendo}
            aria-label="Listo"
            title="Listo"
            onClick={sinAbrir(() => {
              hacer.alListo(p);
            })}
            className="boton-del-resguardo de-cocina"
          >
            <IconoModoCocina size={18} aria-hidden />
          </button>
        </div>
      </article>
    );
  }

  const motivo = p.reparto?.noEntregado?.motivo ?? null;
  let abajo: ReactNode;
  if (motivo !== null && hacer.reparto !== null) {
    abajo = <LoDeLoQueVuelve p={p} haciendo={haciendo} reparto={hacer.reparto} />;
  } else if (fase === 'programado') {
    abajo = (
      <p className="linea-2">
        Pasa sola a cocina a las{' '}
        <b className="font-extrabold text-texto">{cuandoPasaACocina(p, preparacion)}</b>
      </p>
    );
  } else if (fase === 'curso') {
    abajo = (
      <>
        {p.glovo?.pagaElRepartidor === true && (
          <div className="mt-1 flex">
            <PagoEnLaRecogida />
          </div>
        )}
        <div className="linea-3">
          <LoQueLleva p={p} />
          {p.glovo?.masTiempo === true && (
            <button
              type="button"
              disabled={haciendo}
              onClick={sinAbrir(() => {
                hacer.alMasTiempo(p);
              })}
              title="Pedir 5 minutos más a Glovo"
              aria-label="Pedir 5 minutos más a Glovo"
              className="boton-del-resguardo de-mas-tiempo"
            >
              +5 min
            </button>
          )}
          <button
            type="button"
            disabled={haciendo}
            onClick={sinAbrir(() => {
              hacer.alListo(p);
            })}
            className="boton-del-resguardo de-cocina"
          >
            <IconoModoCocina size={18} aria-hidden />
            Listo
          </button>
        </div>
      </>
    );
  } else {
    abajo = (
      <>
        {p.glovo?.pagaElRepartidor === true && (
          <div className="mt-1 flex">
            <PagoEnLaRecogida />
          </div>
        )}
        <div className="linea-3">
          {(p.plataforma ?? null) === null ? <LoQueVale p={p} /> : <AQuienEspera p={p} />}
          <ElBotonDeAcabados p={p} haciendo={haciendo} hacer={hacer} />
        </div>
      </>
    );
  }

  return (
    <article
      {...comun}
      className={`resguardo es-${tipo} ${motivo === null ? '' : 'no-entregado'} ${late ? 'recien' : ''}`}
    >
      <ElTalon p={p} tipo={tipo} conNuevo={conNuevo} />
      <div className="resguardo-cuerpo">
        <div className="linea-1">
          {elNombre(aCasa ? '' : 'nombre')}
          {p.puerta != null && <EtiquetaOnline />}
          {(tipo === 'rapida' || tipo === 'recoge') && p.nombre !== null && p.puerta == null && (
            <small className={`tipo es-${tipo}`}>{NOMBRE_DEL_TIPO[tipo]}</small>
          )}
          {hora !== null && <Cuando hora={hora} />}
        </div>
        {motivo !== null && (
          <p className="linea-2">
            <b className="font-extrabold text-mal">
              No entregado: {NOMBRE_DEL_MOTIVO_DE_NO_ENTREGAR[motivo].toLowerCase()}
            </b>
          </p>
        )}
        {aCasa && motivo === null && (
          <p className="linea-2">
            {[p.piso, elNombreDelPedido(p)].filter((x) => x !== null && x !== '').join(' · ')}
          </p>
        )}
        {abajo}
      </div>
    </article>
  );
}
