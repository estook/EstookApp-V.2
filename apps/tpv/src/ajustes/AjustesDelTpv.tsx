import { useQuery } from '@tanstack/react-query';
import { puedeEditar } from '@estook/permisos';
import {
  IconoAtras,
  IconoColor,
  IconoDeclaracion,
  IconoDesvincular,
  IconoFlechaDerecha,
  IconoInfo,
} from '@estook/iconos';
import { usarSesion } from '../sesion/Sesion.tsx';
import { irA } from '../navegar.ts';
import { LosColoresDeLaSala } from './LosColoresDeLaSala.tsx';
import { LaBarraDeArriba } from '../inicio/LaBarraDeArriba.tsx';
import { FalloDeLaSala, usarAlSegundo, usarElPlano } from '../ganchos/usarLaSala.ts';
import { IconoEnSuColor, type Dibujo, type Tono } from '../iconos.tsx';
import type { LaBotonera, LosAparatos as LosAparatosDeLaApi } from '../datos/tipos.ts';
import { LosAparatos } from './LosAparatos.tsx';
import { PinYBloqueo } from './PinYBloqueo.tsx';
import { LasReservasEnAjustes } from './LasReservasEnAjustes.tsx';
import { usarLasReservas } from '../ganchos/usarLasReservas.ts';
import { CocinaYBarra } from './CocinaYBarra.tsx';
import { ElRepartoEnAjustes } from './ElRepartoEnAjustes.tsx';
import { LasIntegracionesEnAjustes } from './LasIntegracionesEnAjustes.tsx';
import { usarElReparto, usarLasIntegraciones } from '../ganchos/usarLoDeLlevar.ts';
import { ImpresorasYCajon } from './ImpresorasYCajon.tsx';
import { LaCajaEnAjustes, LosCobrosEnAjustes } from './LaCajaEnAjustes.tsx';
import { Productos } from '../productos/Productos.tsx';
import { LaDeclaracion } from './LaDeclaracion.tsx';
import { LaFacturacion } from './LaFacturacion.tsx';
import { ElegirElTema } from './ElegirElTema.tsx';
import { ElegirLaLetra } from './ElegirLaLetra.tsx';
import { Avatar } from '../inicio/Avatar.tsx';
import { LaBarraDeAbajo } from '../inicio/LaBarraDeAbajo.tsx';
import { usarLaFacturacionDelTpv } from '../ganchos/usarLaFacturacionDelTpv.ts';
import { usarLaCaja } from '../ganchos/usarLaCaja.ts';

/**
 * **Ajustes del TPV**, detrás del engranaje (la entrada nueva, maqueta 2; Anexo 11.13): todo lo
 * que no es del servicio, **en grupos y con su dibujo y su color**, y una línea que dice cómo
 * está cada cosa. Solo lo de vender: la carta, los precios y el equipo se cambian en Estook.
 * **Solo en la caja** (0115), y cada apartado solo a quien puede tocarlo.
 *
 * **Desde R3 (0133), como los ajustes del teléfono**: cada grupo es una lista de filas de una
 * línea, con su título grande y legible; dos columnas en la tablet y una en el móvil, sin
 * huecos. Desde el rediseño (0148), tres grupos: Tú, El local y El dinero.
 *
 * **Desde la Auditoría 3 (maqueta del 27-nov), por para qué sirve**: Tú; **El servicio** (lo que se toca
 * con el local abierto); **El dinero** (la caja, con las propinas, y la facturación); y **Los aparatos**
 * (aparatos, impresoras y el PIN, que se ajustan una vez). La declaración responsable, al pie: se mira
 * una vez, pero tiene que estar a mano de todos los de la caja.
 *
 * Lo que llega con su entrega (el datáfono) **no se enseña hasta que funcione**; la caja, desde R3 · 1 (0144); las
 * impresoras y el cajón, desde T5 · 1 (0119). «Editar sala» vive aquí, en «La sala y las mesas».
 *
 * **Desde el rediseño de cristal (0162, entrega 4), como la maqueta**: en la caja, la lista a la
 * izquierda —«Este aparato» arriba, los tres grupos con lo que dice cada uno en corto y, al pie,
 * Colores y Declaración— y lo elegido a la derecha; sin elegir nada, «Este aparato». Por debajo de
 * 1024 (la tablet de pie y el móvil), la lista y, al tocar, el apartado a todo el ancho con su
 * «Todos los ajustes». En el comandero, solo «Tu sesión». Lo que hace cada cosa, el de antes.
 */

interface Apartado {
  readonly id: string;
  readonly nombre: string;
  readonly dibujo: Dibujo;
  readonly tono: Tono;
  readonly grupo: (typeof GRUPOS)[number];
  /** A dónde lleva: la sala y los agotados son pantallas enteras. */
  readonly ir: string;
}

/**
 * **Los grupos, por para qué sirven** (la Auditoría 3, maqueta del 27-nov). Antes eran «El local», con
 * siete cosas mezcladas, y «El dinero», con los aparatos dentro. Cada uno con su línea pequeña.
 */
const GRUPOS = ['El servicio', 'El dinero', 'Los aparatos'] as const;
const DE_AQUI_DENTRO: readonly string[] = [
  'aparato',
  'productos',
  'cocina',
  'reservas',
  'integraciones',
  'reparto',
  'aparatos',
  'impresoras',
  'caja',
  'cobros',
  'pin',
  'facturacion',
  'declaracion',
  'colores',
];

function losApartados(permisos: Parameters<typeof puedeEditar>[0]): Apartado[] {
  const ajusta = puedeEditar(permisos, 'accion.ajustes_del_tpv');
  const vincula = puedeEditar(permisos, 'accion.vincular_aparatos');
  const agota = puedeEditar(permisos, 'accion.marcar_agotado');
  const factura = puedeEditar(permisos, 'accion.alta_de_facturacion');
  const todos: (Apartado & { readonly puede: boolean })[] = [
    // El servicio
    {
      id: 'agotados',
      nombre: 'Agotados',
      dibujo: 'agotado',
      tono: 'rojo',
      grupo: 'El servicio',
      ir: 'agotados',
      puede: agota,
    },
    {
      id: 'sala',
      nombre: 'La sala y las mesas',
      dibujo: 'sala',
      tono: 'verde',
      grupo: 'El servicio',
      ir: 'sala/editar',
      puede: ajusta,
    },
    {
      id: 'productos',
      nombre: 'Productos y precios',
      dibujo: 'producto',
      tono: 'naranja',
      grupo: 'El servicio',
      ir: 'ajustes/productos',
      puede: ajusta,
    },
    {
      id: 'cocina',
      nombre: 'Cocina y barra',
      dibujo: 'cocina',
      tono: 'ambar',
      grupo: 'El servicio',
      ir: 'ajustes/cocina',
      puede: ajusta,
    },
    // Las reservas (la Ampliación 5 · 1, 0153): apagadas de fábrica.
    {
      id: 'reservas',
      nombre: 'Reservas',
      dibujo: 'reservas',
      tono: 'azul',
      grupo: 'El servicio',
      ir: 'ajustes/reservas',
      puede: ajusta,
    },
    // Para llevar (M29 · 1 · 1, 0181): el tiempo de preparación y, cuando lleguen, Uber Eats y los demás.
    {
      id: 'integraciones',
      nombre: 'Integraciones',
      dibujo: 'integraciones',
      tono: 'verde',
      grupo: 'El servicio',
      ir: 'ajustes/integraciones',
      puede: ajusta,
    },
    // El reparto del local (0253): lo que se tarda en llegar a casa del cliente.
    {
      id: 'reparto',
      nombre: 'Reparto',
      dibujo: 'reparto',
      tono: 'naranja',
      grupo: 'El servicio',
      ir: 'ajustes/reparto',
      puede: ajusta,
    },
    // El dinero. La caja (R3 · 1, 0144): quién abre, el recuento, a ciegas, el fondo, las propinas
    // (0140) y las formas de pago.
    {
      id: 'caja',
      nombre: 'La caja',
      dibujo: 'caja',
      tono: 'verde',
      grupo: 'El dinero',
      ir: 'ajustes/caja',
      puede: ajusta,
    },
    // **Las formas de pago y las propinas, con su apartado** (Richi, 6-dic: «no veo el tema pagos,
    // si aceptar Bizum, cheques… ¿dónde está eso?»). Estaban dentro de «La caja», al fondo.
    {
      id: 'cobros',
      nombre: 'Formas de pago',
      dibujo: 'cobros',
      tono: 'azul',
      grupo: 'El dinero',
      ir: 'ajustes/cobros',
      puede: ajusta,
    },
    // Cómo factura el local (0127): quien hace el alta, como en Estook.
    {
      id: 'facturacion',
      nombre: 'Facturación',
      dibujo: 'documento',
      tono: 'naranja',
      grupo: 'El dinero',
      ir: 'ajustes/facturacion',
      puede: factura,
    },
    // Los aparatos
    {
      id: 'aparatos',
      nombre: 'Aparatos del local',
      dibujo: 'aparatos',
      tono: 'azul',
      grupo: 'Los aparatos',
      ir: 'ajustes/aparatos',
      puede: vincula,
    },
    {
      id: 'impresoras',
      nombre: 'Impresoras y cajón',
      dibujo: 'impresora',
      tono: 'naranja',
      grupo: 'Los aparatos',
      ir: 'ajustes/impresoras',
      puede: ajusta,
    },
    {
      id: 'pin',
      nombre: 'PIN y bloqueo',
      dibujo: 'candado',
      tono: 'gris',
      grupo: 'Los aparatos',
      ir: 'ajustes/pin',
      puede: ajusta,
    },
  ];
  return todos.filter((a) => a.puede).map(({ puede: _, ...a }) => a);
}

/**
 * La declaración responsable (0126), **para todos los de la caja**: la ley la pide a mano de quien usa
 * el programa, no solo de quien lo ajusta. Va al pie, no en un grupo: se mira una vez.
 */
const LA_DECLARACION: Apartado = {
  id: 'declaracion',
  nombre: 'Declaración responsable',
  dibujo: 'declaracion',
  tono: 'gris',
  grupo: 'El dinero',
  ir: 'ajustes/declaracion',
};

/**
 * **Los colores de la sala** (0148; con sus minutos desde el rediseño de cristal, 0162): para todos
 * los de la caja, al pie de la lista junto a la declaración (desde la entrega 4, solo ahí, como en
 * la maqueta). Los minutos, solo quien ajusta el TPV.
 */
const LOS_COLORES: Apartado = {
  id: 'colores',
  nombre: 'Colores',
  dibujo: 'colores',
  tono: 'naranja',
  grupo: 'El servicio',
  ir: 'ajustes/colores',
};

export function AjustesDelTpv({ direccion }: { readonly direccion: string }) {
  const { yo, aparato } = usarSesion();
  const apartados = losApartados(yo.permisos);
  const conLaDeclaracion = [...apartados, LA_DECLARACION, LOS_COLORES];
  const ajustaElTpv = puedeEditar(yo.permisos, 'accion.ajustes_del_tpv');
  const vincula = puedeEditar(yo.permisos, 'accion.vincular_aparatos');
  const elegido = direccion.split('/')[1];
  const resto = direccion.split('/').slice(2).join('/');
  // La sala y los agotados son pantallas enteras: aquí dentro, solo los demás.
  const puede = (id: string) =>
    DE_AQUI_DENTRO.includes(id) && (id === 'aparato' || conLaDeclaracion.some((a) => a.id === id));

  // **«Tu sesión», en todos los aparatos** (0143): cambiar de persona, el tema y la letra se
  // tocan también en el comandero; lo demás, solo en la caja (0115).
  if (
    aparato.funcion !== 'caja' ||
    (apartados.length === 0 && elegido !== 'declaracion' && elegido !== 'colores')
  ) {
    return (
      <div className="fondo-con-luz flex min-h-pantalla flex-col text-texto">
        <LaBarraDeArriba titulo="Ajustes" />
        <main className="flex w-full flex-1 justify-center p-[12px]">
          <section className="vidrio flex w-full max-w-[760px] flex-col gap-[16px] self-start rounded-[24px] px-[18px] py-[20px] md:px-[30px] md:py-[26px]">
            <TuSesion desvincular={false} />
            <div className="flex items-start gap-[10px] rounded-[16px] bg-[var(--info-tinte)] px-[16px] py-[14px] text-info">
              <IconoInfo size={20} className="mt-[1px] shrink-0" />
              <span className="flex min-w-0 flex-col gap-[2px]">
                <b className="letra-[14.5px] font-bold">
                  {aparato.funcion !== 'caja'
                    ? 'Lo demás, en la caja'
                    : 'Lo demás, quien lleva el local'}
                </b>
                <span className="letra-[13.5px] font-semibold">
                  {aparato.funcion !== 'caja'
                    ? 'La sala, los productos, las impresoras y los aparatos se ajustan en la caja.'
                    : 'La sala, los productos, las impresoras y los aparatos los ajusta quien lleva el local.'}
                </span>
              </span>
            </div>
            {/* La declaración, a mano de todos los de la caja, también de quien no ajusta nada. */}
            {aparato.funcion === 'caja' && <ElPie elegido={elegido} />}
            <LosColoresDeLaSala conMinutos={false} />
          </section>
        </main>
        <LaBarraDeAbajo />
      </div>
    );
  }

  // Sin elegir nada (o algo que no está), «Este aparato»: a la derecha desde 1024; por debajo (la
  // tablet de pie y el móvil), solo la lista, y lo elegido a todo el ancho con su «Todos los ajustes».
  const enLaLista = elegido === undefined || !puede(elegido);
  const loElegido = enLaLista ? 'aparato' : elegido;
  return (
    <div className="fondo-con-luz flex min-h-pantalla flex-col text-texto lg:h-pantalla lg:min-h-0">
      <LaBarraDeArriba titulo="Ajustes" />
      <div className="flex min-h-0 flex-1 flex-col p-[12px] lg:grid lg:grid-cols-[max(318px,calc(318px*var(--escala)))_minmax(0,1fr)] lg:gap-[12px]">
        <nav
          aria-label="Ajustes del TPV"
          className={[
            'vidrio flex flex-col gap-[4px] rounded-[24px] p-[10px] [scrollbar-width:thin] lg:min-h-0 lg:overflow-y-auto',
            enLaLista ? '' : 'max-lg:hidden',
          ].join(' ')}
        >
          <button
            type="button"
            aria-current={loElegido === 'aparato' ? 'page' : undefined}
            onClick={() => {
              irA('ajustes/aparato');
            }}
            className={[
              'flex w-full shrink-0 items-center gap-[11px] rounded-[16px] px-[10px] py-[8px] text-left',
              loElegido === 'aparato' ? 'lg:elegido-naranja relieve' : 'relieve',
            ].join(' ')}
          >
            <Avatar nombre={yo.nombre} lado={42} />
            <span className="flex min-w-0 flex-1 flex-col">
              <b className="letra-[15px] font-bold text-texto">{yo.nombre}</b>
              <span className="letra-[12.5px] font-semibold text-texto-tenue">
                Este aparato · {aparato.nombre}
              </span>
            </span>
            <IconoFlechaDerecha size={18} className="shrink-0 text-texto-tenue" />
          </button>
          {GRUPOS.map((grupo) => {
            // Los colores, al pie con la declaración (la maqueta del 4-dic), no también aquí.
            const suyos = apartados.filter((a) => a.grupo === grupo);
            if (suyos.length === 0) return null;
            return (
              <section key={grupo} aria-label={grupo} className="flex flex-col gap-[2px]">
                <h2 className="mx-[10px] mb-[2px] mt-[4px] letra-[12.5px] font-bold text-texto-tenue">
                  {grupo}
                </h2>
                {suyos.map((a) => (
                  <Fila key={a.id} apartado={a} elegido={loElegido} />
                ))}
              </section>
            );
          })}
          <div className="mt-auto pt-[6px]">
            <ElPie elegido={loElegido} />
          </div>
        </nav>
        <main
          className={[
            '@container vidrio flex min-w-0 flex-col rounded-[24px] px-[18px] py-[20px] [scrollbar-width:thin] md:px-[30px] md:py-[26px] lg:min-h-0 lg:overflow-y-auto',
            enLaLista ? 'max-lg:hidden' : '',
          ].join(' ')}
        >
          <button
            type="button"
            onClick={() => {
              irA('ajustes');
            }}
            className="mb-[14px] flex min-h-toque items-center gap-[8px] self-start rounded-[12px] pr-[10px] letra-[14.5px] font-bold text-texto-suave lg:hidden"
          >
            <IconoAtras size={20} />
            Todos los ajustes
          </button>
          {loElegido === 'aparato' ? (
            <TuSesion desvincular={vincula} />
          ) : loElegido === 'productos' ? (
            <Productos resto={resto} />
          ) : loElegido === 'pin' ? (
            <PinYBloqueo />
          ) : loElegido === 'cocina' ? (
            <CocinaYBarra />
          ) : loElegido === 'reservas' ? (
            <LasReservasEnAjustes />
          ) : loElegido === 'integraciones' ? (
            <LasIntegracionesEnAjustes />
          ) : loElegido === 'reparto' ? (
            <ElRepartoEnAjustes />
          ) : loElegido === 'impresoras' ? (
            <ImpresorasYCajon />
          ) : loElegido === 'caja' ? (
            <LaCajaEnAjustes />
          ) : loElegido === 'cobros' ? (
            <LosCobrosEnAjustes />
          ) : loElegido === 'facturacion' ? (
            <LaFacturacion />
          ) : loElegido === 'declaracion' ? (
            <LaDeclaracion />
          ) : loElegido === 'colores' ? (
            <LosColoresDeLaSala conMinutos={ajustaElTpv} />
          ) : (
            <LosAparatos resto={resto} />
          )}
        </main>
      </div>
      <LaBarraDeAbajo />
    </div>
  );
}

/**
 * El pie de la lista (maqueta del 4-dic): **Colores** y **Declaración**, a mano de todos y sin
 * ocupar un grupo.
 */
function ElPie({ elegido }: { readonly elegido: string | undefined }) {
  return (
    <div className="flex gap-[6px] border-t border-[var(--linea-vidrio)] pt-[6px]">
      {[LOS_COLORES, LA_DECLARACION].map((a) => {
        const Dibujo = a.id === 'declaracion' ? IconoDeclaracion : IconoColor;
        return (
          <button
            key={a.id}
            type="button"
            aria-current={elegido === a.id ? 'page' : undefined}
            onClick={() => {
              irA(a.ir);
            }}
            className={[
              'flex min-h-toque flex-1 items-center justify-center gap-[7px] whitespace-nowrap rounded-[11px] px-[9px] letra-[12.5px] font-bold',
              elegido === a.id ? 'elegido-naranja' : 'text-texto-suave',
            ].join(' ')}
          >
            <Dibujo size={16} className="shrink-0" />
            {a.id === 'declaracion' ? 'Declaración' : a.nombre}
          </button>
        );
      })}
    </div>
  );
}

/** Una fila de la lista: su dibujo, su nombre y, a la derecha, cómo está en corto. */
function Fila({
  apartado: a,
  elegido,
}: {
  readonly apartado: Apartado;
  readonly elegido: string | undefined;
}) {
  const puesto = elegido === a.id;
  return (
    <button
      type="button"
      aria-current={puesto ? 'page' : undefined}
      onClick={() => {
        irA(a.ir);
      }}
      className={[
        'flex min-h-[42px] w-full shrink-0 items-center gap-[11px] whitespace-nowrap rounded-[13px] px-[10px] text-left letra-[14.5px] font-semibold',
        puesto ? 'elegido-naranja' : 'active:bg-[var(--relieve)]',
      ].join(' ')}
    >
      <IconoEnSuColor dibujo={a.dibujo} tono={a.tono} lado={30} />
      <span className="text-texto">{a.nombre}</span>
      <span className="ml-auto pl-[6px] letra-[12.5px] font-semibold text-texto-tenue">
        <ComoEsta id={a.id} />
      </span>
      <IconoFlechaDerecha size={16} className="shrink-0 text-texto-tenue lg:hidden" />
    </button>
  );
}

/**
 * **Tu sesión** (el repaso del 8-nov, 0143), «Este aparato» en la caja: **cambiar de persona**
 * (vuelve al PIN y deja el aparato listo para el siguiente), **cómo se ve** —el tema y la letra de
 * este aparato— y, a quien vincula aparatos en la caja, **desvincular este aparato**, que lleva a
 * su ficha y pide confirmar allí.
 */
function TuSesion({ desvincular }: { readonly desvincular: boolean }) {
  const { yo, aparato, bloquear } = usarSesion();
  const titulo = aparato.funcion === 'caja' ? 'Este aparato' : 'Tu sesión';
  return (
    <section aria-labelledby="tu-sesion" className="flex flex-col gap-[16px]">
      <div>
        <h2 id="tu-sesion" className="letra-[28px] font-extrabold tracking-[-0.015em]">
          {titulo}
        </h2>
        <p className="mt-[4px] letra-[14px] font-semibold text-texto-tenue">
          {aparato.nombre} · {aparato.local.nombre}
        </p>
      </div>
      <div className="relieve flex flex-wrap items-center gap-x-[14px] gap-y-[10px] rounded-[18px] px-[18px] py-[12px]">
        <Avatar nombre={yo.nombre} lado={40} />
        <span className="flex min-w-[8rem] flex-1 flex-col">
          <b className="letra-[15px] font-semibold">{yo.nombre}</b>
          <span className="letra-[12.5px] font-semibold text-texto-tenue">Vuelve al PIN</span>
        </span>
        <button
          type="button"
          onClick={bloquear}
          className="relieve-fuerte min-h-toque shrink-0 whitespace-nowrap rounded-[11px] px-[14px] letra-[13.5px] font-bold"
        >
          Cambiar de persona
        </button>
      </div>
      <div className="relieve flex flex-col rounded-[18px]">
        <h3 className="px-[18px] pt-[13px] letra-[13px] font-bold text-texto-tenue">Cómo se ve</h3>
        <div className="flex flex-wrap items-center gap-x-[14px] gap-y-[8px] px-[18px] py-[10px]">
          <span id="el-tema" className="flex-1 whitespace-nowrap letra-[15px] font-semibold">
            Tema
          </span>
          <ElegirElTema etiquetadoPor="el-tema" />
        </div>
        <div className="flex flex-wrap items-center gap-x-[14px] gap-y-[8px] border-t border-[var(--linea-vidrio)] px-[18px] py-[10px]">
          <span id="la-letra" className="flex-1 whitespace-nowrap letra-[15px] font-semibold">
            Tamaño de letra
          </span>
          <ElegirLaLetra etiquetadoPor="la-letra" />
        </div>
      </div>
      {desvincular && (
        <div className="relieve flex flex-wrap items-center gap-x-[14px] gap-y-[6px] rounded-[18px] px-[18px] py-[12px]">
          <span className="flex min-w-[12rem] flex-1 flex-col">
            <b className="letra-[15px] font-semibold">Desvincular este aparato</b>
            <span className="letra-[12.5px] font-semibold text-texto-tenue">
              Para volver a usarlo hará falta un código nuevo
            </span>
          </span>
          <button
            type="button"
            onClick={() => {
              irA(`ajustes/aparatos/${aparato.terminalId}`);
            }}
            className="flex min-h-toque shrink-0 items-center gap-[8px] whitespace-nowrap px-[2px] letra-[14.5px] font-bold text-mal"
          >
            <IconoDesvincular size={18} />
            Desvincular
          </button>
        </div>
      )}
    </section>
  );
}

/** Cómo está cada cosa, en corto (maqueta del 4-dic): lo que cabe a la derecha de su fila. */
function ComoEsta({ id }: { readonly id: string }) {
  if (id === 'agotados') return <LosAgotadosDeHoy />;
  if (id === 'sala') return <LaSala />;
  if (id === 'productos') return <LosProductos />;
  if (id === 'reservas') return <ComoVanLasReservas />;
  if (id === 'integraciones') return <ElTiempoDePreparacion />;
  if (id === 'reparto') return <LoQueSeTardaEnLlegar />;
  if (id === 'aparatos') return <LosAparatosDelLocal />;
  if (id === 'impresoras') return <LasImpresorasDelLocal />;
  if (id === 'facturacion') return <ComoFacturaEnCorto />;
  if (id === 'pin') return <ElBloqueo />;
  if (id === 'cobros') return <LasFormasDePago />;
  return null;
}

/** El tiempo de preparación de lo de llevar (0181): de él sale la hora de cada pedido. */
function ElTiempoDePreparacion() {
  const minutos = usarLasIntegraciones().data?.minutosDePreparacion;
  if (minutos === undefined) return null;
  return <>{minutos} min</>;
}

/** Lo que se tarda en llegar a casa del cliente (0253). */
function LoQueSeTardaEnLlegar() {
  const minutos = usarElReparto().data?.minutosDeReparto;
  if (minutos == null) return null;
  return <>{minutos} min</>;
}

/** Cuántas formas de pago acepta el local: efectivo y tarjeta siempre, más Bizum y el cheque. */
function LasFormasDePago() {
  const caja = usarLaCaja();
  const a = caja.data?.ajustes;
  if (a === undefined) return null;
  return <>{2 + (a.conBizum ? 1 : 0) + (a.conCheque ? 1 : 0)}</>;
}

/** Cuántos productos tiene la botonera, si ya hay. */
function LosProductos() {
  const { cliente } = usarSesion();
  // La misma clave que Productos y precios: al entrar, ya está leída.
  const botonera = useQuery({
    queryKey: ['botonera'],
    queryFn: async () => {
      const respuesta = await cliente.consultar<LaBotonera>('la_botonera');
      if (!respuesta.ok) throw new FalloDeLaSala(respuesta.error);
      return respuesta.datos;
    },
  });
  const datos = botonera.data;
  if (datos === undefined || datos.camino === null) return null;
  return <>{datos.paginas.reduce((n, g) => n + g.botones.length, 0)}</>;
}

/** Cuántos platos están agotados; sin ninguno, nada. */
function LosAgotadosDeHoy() {
  const { cliente } = usarSesion();
  const platos = useQuery({
    queryKey: ['sala', 'los_agotados'],
    queryFn: async () => {
      const respuesta = await cliente.consultar<{
        platos: readonly { readonly nombre: string; readonly agotado: object | null }[];
      }>('los_agotados');
      if (!respuesta.ok) throw new FalloDeLaSala(respuesta.error);
      return respuesta.datos.platos;
    },
  });
  const agotados = (platos.data ?? []).filter((p) => p.agotado !== null).length;
  return agotados === 0 ? null : <>{agotados}</>;
}

function LaSala() {
  const conectado = usarAlSegundo();
  const plano = usarElPlano(conectado);
  const zonas = (plano.data?.zonas ?? []).filter((z) => z.mesas.length > 0 || z.cosas.length > 0);
  if (plano.data === undefined) return null;
  if (zonas.length === 0) return <>Sin dibujar</>;
  return <>{zonas.length === 1 ? '1 zona' : `${String(zonas.length)} zonas`}</>;
}

/** Cuántos aparatos valen ahora. */
function LosAparatosDelLocal() {
  const { cliente } = usarSesion();
  const aparatos = useQuery({
    queryKey: ['los_aparatos'],
    queryFn: async () => {
      const respuesta = await cliente.consultar<LosAparatosDeLaApi>('los_aparatos');
      if (!respuesta.ok) throw new FalloDeLaSala(respuesta.error);
      return respuesta.datos;
    },
  });
  if (aparatos.data === undefined) return null;
  return <>{aparatos.data.aparatos.filter((x) => x.vale).length}</>;
}

/** «1 aviso» si alguna se ha quedado sin papel o no responde; si no, cuántas hay. */
function LasImpresorasDelLocal() {
  const { cliente } = usarSesion();
  const lista = useQuery({
    queryKey: ['las_impresoras'],
    queryFn: async () => {
      const respuesta = await cliente.consultar<{
        impresoras: readonly { readonly tieneCajon: boolean; readonly estado: string }[];
      }>('las_impresoras');
      if (!respuesta.ok) throw new FalloDeLaSala(respuesta.error);
      return respuesta.datos;
    },
  });
  const impresoras = lista.data?.impresoras;
  if (impresoras === undefined || impresoras.length === 0) return null;
  const mal = impresoras.filter(
    (i) => i.estado === 'sin_papel' || i.estado === 'no_responde',
  ).length;
  if (mal > 0) return <>{mal === 1 ? '1 aviso' : `${String(mal)} avisos`}</>;
  return <>{impresoras.length}</>;
}

/** VERI*FACTU, NO VERI*FACTU o SII; sin el alta, dicho. */
function ComoFacturaEnCorto() {
  const lo = usarLaFacturacionDelTpv();
  if (lo.data === undefined) return null;
  const e = lo.data.empresa;
  if (e === null) return <>Sin alta</>;
  return (
    <>
      {e.modalidad === 'verifactu'
        ? 'VERI*FACTU'
        : e.modalidad === 'sin_envio'
          ? 'NO VERI*FACTU'
          : 'SII'}
    </>
  );
}

function ElBloqueo() {
  const { aparato } = usarSesion();
  return <>{aparato.bloqueo.minutos} min</>;
}

function ComoVanLasReservas() {
  const lo = usarLasReservas();
  if (lo.data === undefined) return null;
  return <>{lo.data.encendidas ? 'Encendidas' : 'Apagadas'}</>;
}
