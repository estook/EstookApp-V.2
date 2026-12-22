import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { plural, type PorQueNoCuadra } from '@estook/dominio';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import {
  ErrorEnCristiano,
  FotoDeProducto,
  Hoja,
  clases,
  colorDe,
  enlaceEstable,
  fondoDegradado,
  inicialesDe,
  type NombreDeDegradado,
} from '@estook/ui';
import {
  IconoAlmacen,
  IconoAnadir,
  IconoAtencion,
  IconoBien,
  IconoCalendario,
  IconoCerrar,
  IconoDeshacer,
  IconoEditar,
  IconoEscandallos,
  IconoFlechaAbajo,
  IconoFlechaDerecha,
  IconoHecho,
  IconoHistorial,
  IconoReloj,
  IconoReparto,
  IconoSalir,
} from '@estook/iconos';
import { BotonRedondo, MosaicoDe, Opcion } from '../compras/piezas.tsx';
import { usarSesion } from '../sesion/Sesion.tsx';
import { usarLectura } from '../ganchos/usarLectura.ts';
import { CuantoHay } from './CuantoHay.tsx';
import { OpcionDeColor } from './OpcionDeColor.tsx';
import {
  comoConsta,
  elDiaDe,
  type LoQueNoCuadra,
  type ProductoQueNoCuadra,
} from './contratoDeLoQueNoCuadra.ts';

/**
 * «No cuadran» (0199, 27, la B; maqueta aprobada: `docs/maquetas/los-pasos-1-2-y-3.html`).
 *
 * Un producto en negativo no está agotado: falta algo por apuntar, o hay algo mal apuntado. Cada uno
 * dice **por qué** y trae **el botón que lo arregla**; contar es lo último, porque tapa el fallo y
 * vuelve a salir. La causa y si quien mira la puede arreglar las decide el servidor.
 */

/** Cuántos se ven antes de «Ver los 6». */
const A_LA_VISTA = 4;

type Causa = PorQueNoCuadra['que'];

const DE_CADA_CAUSA: Readonly<
  Record<
    Causa,
    {
      readonly icono: typeof IconoReparto;
      readonly degradado: NombreDeDegradado;
      readonly boton: string;
      readonly delBoton: typeof IconoReparto;
    }
  >
> = {
  pedido: {
    icono: IconoReparto,
    degradado: 'vacaciones',
    boton: 'Recibir el pedido',
    delBoton: IconoAlmacen,
  },
  salida: {
    icono: IconoSalir,
    degradado: 'formacion',
    boton: 'Anular esa salida',
    delBoton: IconoDeshacer,
  },
  escandallo: {
    icono: IconoEscandallos,
    degradado: 'contrato',
    boton: 'Revisar el escandallo',
    delBoton: IconoEditar,
  },
  compra: {
    icono: IconoCalendario,
    degradado: 'horas',
    boton: 'Registrar compra',
    delBoton: IconoAnadir,
  },
  nunca: {
    icono: IconoHistorial,
    degradado: 'fechas',
    boton: 'Contar lo que hay',
    delBoton: IconoHecho,
  },
  contado: {
    icono: IconoHecho,
    degradado: 'historial',
    boton: 'Contar lo que hay',
    delBoton: IconoHecho,
  },
};

/** En la lista, en pocas palabras. */
function enCorto(porQue: PorQueNoCuadra, unidad: string, hoy: string): string {
  switch (porQue.que) {
    case 'pedido':
      return `Pedido ${String(porQue.numero)} sin recibir`;
    case 'salida':
      return `Salida de ${comoConsta(porQue.cuanto, unidad)} ${elDiaDe(porQue.fecha, hoy)}`;
    case 'escandallo':
      return `Cada ración resta ${comoConsta(porQue.porRacion, unidad)}`;
    case 'compra':
      return `Hace ${plural(porQue.hace, 'día', 'días')} que no entra`;
    case 'nunca':
      return 'Nunca se ha contado';
    case 'contado':
      return porQue.yaCorregido === null ? 'Puede estar mal contado' : 'Falta contar lo que hay';
  }
}

/** En su ventana: qué ha pasado, y lo que ayuda a creérselo. */
function enSuVentana(
  porQue: PorQueNoCuadra,
  unidad: string,
  hoy: string,
): { readonly titulo: string; readonly debajo: string } {
  const cuanto = (n: number) => comoConsta(n, unidad);
  switch (porQue.que) {
    case 'pedido':
      return {
        titulo: `El pedido ${String(porQue.numero)} de ${porQue.proveedor} está sin recibir`,
        debajo: `Son ${cuanto(porQue.cuanto)}.${
          porQue.llegaba === null ? '' : ` Llegaba ${elDiaDe(porQue.llegaba, hoy)}.`
        }`,
      };
    case 'salida': {
      const dia = elDiaDe(porQue.fecha, hoy);
      return {
        titulo: `${dia.charAt(0).toUpperCase()}${dia.slice(1)} se apuntó una salida de ${cuanto(porQue.cuanto)}`,
        debajo: `${porQue.quien === null ? 'Se apuntó' : `La apuntó ${porQue.quien}`} a las ${porQue.hora}. ${
          porQue.loNormal === null
            ? `Constaban ${cuanto(porQue.habia)}.`
            : `Lo normal en este producto son ${cuanto(porQue.loNormal)}.`
        }`,
      };
    }
    case 'escandallo':
      return {
        titulo: `Cada ración de ${porQue.plato} resta ${cuanto(porQue.porRacion)}`,
        debajo:
          porQue.losDemas === null
            ? `Se han vendido ${plural(porQue.raciones, 'ración', 'raciones')}.`
            : porQue.losDemas[0] === porQue.losDemas[1]
              ? `El otro plato que lo lleva resta ${cuanto(porQue.losDemas[0])}.`
              : `Los demás platos que lo llevan restan entre ${cuanto(porQue.losDemas[0])} y ${cuanto(porQue.losDemas[1])}.`,
      };
    case 'compra':
      return {
        titulo: `Se compra cada ${plural(porQue.cadaCuantos, 'día', 'días')} y hace ${String(porQue.hace)} que no entra`,
        debajo: 'Puede que haya llegado sin registrarse.',
      };
    case 'nunca':
      return {
        titulo: 'Nunca se ha contado ni comprado en Estook',
        debajo: 'Solo consta lo que se ha vendido.',
      };
    case 'contado':
      return porQue.yaCorregido === null
        ? {
            titulo: 'Puede que el último recuento no fuera exacto',
            debajo: 'No hay pedidos sin recibir ni salidas raras.',
          }
        : {
            titulo: `El escandallo de ${porQue.yaCorregido} ya está corregido`,
            debajo: 'Lo vendido antes ya se restó de más. Falta contar lo que hay.',
          };
  }
}

export function NoCuadran({ alAbrirProducto }: { readonly alAbrirProducto: (id: string) => void }) {
  const consulta = usarLectura<LoQueNoCuadra>('lo_que_no_cuadra');
  const [todos, setTodos] = useState(false);
  // Se guarda el producto y no solo cuál: al cuadrar sale de la lista, y su ventana sigue abierta.
  const [abierto, setAbierto] = useState<ProductoQueNoCuadra | null>(null);
  const datos = consulta.data;
  // Sin respuesta (o con la API de antes) no se pinta un hueco: lo urgente sigue debajo.
  if (datos === undefined) return null;

  const { productos, hoy } = datos;
  const aLaVista = todos ? productos : productos.slice(0, A_LA_VISTA);

  return (
    <div className="flex flex-col gap-e3">
      {datos.sinContar > 0 && <TuPrimerInventario cuantos={datos.sinContar} />}
      {productos.length > 0 && (
        <section
          aria-labelledby="no-cuadran"
          className="overflow-hidden rounded-mayor border border-borde bg-superficie [box-shadow:var(--sombra-tarjeta)]"
        >
          <header
            className="relative flex items-center gap-[13px] overflow-hidden px-e4 py-[14px] text-white"
            style={fondoDegradado('incidencias')}
          >
            <Brillo />
            <span
              aria-hidden
              className="grid size-[46px] shrink-0 place-items-center rounded-[15px] bg-white/20"
            >
              <IconoAtencion size={25} />
            </span>
            <span className="relative min-w-0">
              <h2 id="no-cuadran" className="text-[1.0625rem] font-bold leading-tight">
                {productos.length === 1
                  ? '1 producto no cuadra'
                  : `${String(productos.length)} productos no cuadran`}
              </h2>
              <p className="text-secundario leading-snug">Se ha vendido más de lo que constaba</p>
            </span>
          </header>
          <ul className="flex flex-col divide-y divide-borde px-e4">
            {aLaVista.map((p) => (
              <li key={p.id}>
                <LaFila
                  producto={p}
                  hoy={hoy}
                  alAbrir={() => {
                    setAbierto(p);
                  }}
                />
              </li>
            ))}
          </ul>
          {productos.length > A_LA_VISTA && (
            <BotonDePlegar
              abierto={todos}
              alPulsar={() => {
                setTodos(!todos);
              }}
            >
              {todos ? 'Ver menos' : `Ver los ${String(productos.length)}`}
            </BotonDePlegar>
          )}
        </section>
      )}
      {abierto !== null && (
        <SuVentana
          producto={productos.find((p) => p.id === abierto.id) ?? abierto}
          datos={datos}
          alAbrirProducto={(id) => {
            setAbierto(null);
            alAbrirProducto(id);
          }}
          alCerrar={() => {
            setAbierto(null);
          }}
        />
      )}
    </div>
  );
}

/** La luz de la esquina de una franja de color. */
function Brillo() {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute -right-10 -top-[70px] size-[190px] rounded-redondo [background:radial-gradient(rgb(255_255_255/0.24),transparent_68%)]"
    />
  );
}

function BotonDePlegar({
  abierto,
  alPulsar,
  children,
}: {
  readonly abierto: boolean;
  readonly alPulsar: () => void;
  readonly children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-expanded={abierto}
      onClick={alPulsar}
      className="flex min-h-[46px] w-full items-center justify-center gap-[6px] text-[0.90625rem] font-semibold text-texto-suave hover:text-texto"
    >
      {children}
      <IconoFlechaAbajo size={18} className={clases(abierto && 'rotate-180')} />
    </button>
  );
}

function LaFila({
  producto,
  hoy,
  alAbrir,
}: {
  readonly producto: ProductoQueNoCuadra;
  readonly hoy: string;
  readonly alAbrir: () => void;
}) {
  const { porQue } = producto;
  const Icono = porQue === null ? IconoReloj : DE_CADA_CAUSA[porQue.que].icono;
  const dentro = (
    <>
      <FotoDeProducto
        nombre={producto.nombre}
        categoria={producto.categoria}
        enlace={producto.miniatura}
        lado={50}
      />
      <span className="min-w-0 flex-1">
        <b className="block text-cuerpo font-semibold leading-snug [overflow-wrap:anywhere]">
          {producto.nombre}
        </b>
        <small className="mt-[1px] flex items-start gap-[6px] text-secundario leading-snug text-texto-suave">
          <Icono size={16} aria-hidden className="mt-[2px] shrink-0" />
          {porQue === null
            ? 'Lo arregla quien lleva el almacén'
            : enCorto(porQue, producto.unidadDeUso, hoy)}
        </small>
      </span>
      <span className="shrink-0 whitespace-nowrap text-[1.0625rem] font-extrabold tabular-nums text-mal">
        {comoConsta(producto.hay, producto.unidadDeUso)}
      </span>
    </>
  );
  const como = 'flex w-full items-center gap-e3 py-[10px] text-left';
  if (porQue === null) return <div className={como}>{dentro}</div>;
  const { boton, delBoton: DelBoton } = DE_CADA_CAUSA[porQue.que];
  return (
    <button type="button" onClick={alAbrir} className={clases(como, 'group')}>
      {dentro}
      <span className="hidden min-h-[42px] min-w-[13.25rem] shrink-0 items-center justify-center gap-e2 whitespace-nowrap rounded-redondo border border-borde-fuerte/60 px-[15px] text-[0.875rem] font-semibold group-hover:bg-fondo lg:inline-flex">
        <DelBoton size={17} aria-hidden />
        {boton}
      </span>
      <span aria-hidden className="shrink-0 text-texto-tenue lg:hidden">
        <IconoFlechaDerecha size={20} />
      </span>
    </button>
  );
}

/** Un local que empieza: un aviso, y no cuarenta productos en rojo. */
function TuPrimerInventario({ cuantos }: { readonly cuantos: number }) {
  const navegar = useNavigate();
  return (
    <section
      aria-label="Haz tu primer inventario"
      className="relative overflow-hidden rounded-mayor p-e5 text-white [box-shadow:var(--sombra-tarjeta)]"
      style={fondoDegradado('historial')}
    >
      <Brillo />
      <h2 className="text-[1.375rem] font-bold leading-tight">Haz tu primer inventario</h2>
      <p className="mb-e4 mt-e1 text-cuerpo">
        Ya se vende y {String(cuantos)} productos no se han contado nunca.
      </p>
      <BotonRedondo
        icono={<IconoHecho size={18} />}
        onClick={() => {
          navegar('/almacen/movimientos/inventario');
        }}
      >
        Contar una zona
      </BotonRedondo>
    </section>
  );
}

// ── Su ventana ───────────────────────────────────────────────────────────────

type Paso = 'causa' | 'pregunta' | 'contar' | 'hecho';

function SuVentana({
  producto,
  datos,
  alAbrirProducto,
  alCerrar,
}: {
  readonly producto: ProductoQueNoCuadra;
  readonly datos: LoQueNoCuadra;
  readonly alAbrirProducto: (id: string) => void;
  readonly alCerrar: () => void;
}) {
  const { cliente } = usarSesion();
  const navegar = useNavigate();
  const cache = useQueryClient();
  const [paso, setPaso] = useState<Paso>('causa');
  const [otra, setOtra] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  /** Lo que se acaba de hacer, y lo que consta después. */
  const [hecho, setHecho] = useState<{ readonly que: string; readonly hay: number } | null>(null);

  const { porQue, unidadDeUso } = producto;
  const hay = hecho?.hay ?? producto.hay;
  const cuadra = hecho !== null && hecho.hay >= 0;

  async function arreglar(que: string, comando: string, cuerpo: Record<string, unknown>) {
    setGuardando(true);
    setError(null);
    const respuesta = await cliente.ejecutar<{ cantidad: number }>(comando, cuerpo);
    if (!respuesta.ok) {
      setGuardando(false);
      setError(respuesta.error);
      return;
    }
    await Promise.all(
      LO_QUE_HAY_QUE_VOLVER_A_LEER.map((clave) => cache.invalidateQueries({ queryKey: [clave] })),
    );
    setGuardando(false);
    setHecho({ que, hay: respuesta.datos.cantidad });
    // Si aún falta algo, la lista ya trae la causa siguiente: se queda en ella.
    setPaso(respuesta.datos.cantidad >= 0 ? 'hecho' : 'causa');
    setOtra(false);
  }

  // Quien registra compras contesta antes si ha llegado algo; a los demás se les pregunta al registrar.
  const alContar = () => {
    setPaso(datos.puedeRegistrarCompras && porQue?.que !== 'compra' ? 'pregunta' : 'contar');
  };
  const registrarUnaCompra = () => {
    navegar('/almacen/compras/pedidos?registrar=que');
  };

  function loSuyo(causa: PorQueNoCuadra) {
    switch (causa.que) {
      case 'pedido':
        navegar(`/almacen/compras/pedidos?pedido=${causa.pedidoId}&recibir=1`);
        return;
      case 'salida':
        void arreglar('Salida anulada', 'anular_movimiento', {
          movimiento_id: causa.movimientoId,
          motivo: 'Mal apuntada: el producto no cuadraba',
        });
        return;
      case 'escandallo':
        navegar(`/escandallos/escandallos/carta?ficha=plato.${causa.platoId}`);
        return;
      case 'compra':
        registrarUnaCompra();
        return;
      case 'nunca':
      case 'contado':
        alContar();
    }
  }

  const seCuenta = porQue?.que === 'nunca' || porQue?.que === 'contado';

  return (
    <Hoja
      abierta
      ajustada
      estrecha
      alCerrar={alCerrar}
      titulo={producto.nombre}
      cabecera={
        <LaCara producto={producto} hay={hay} despues={hecho !== null} alCerrar={alCerrar} />
      }
    >
      <div className="flex flex-col gap-e3 pt-e4 pb-[env(safe-area-inset-bottom)]">
        {error !== null && <ErrorEnCristiano error={error} />}

        {paso === 'causa' && (
          <>
            {hecho !== null && !cuadra && (
              <Linea icono={<IconoBien size={24} />} titulo={hecho.que}>
                Todavía falta algo más.
              </Linea>
            )}
            <LaCuenta producto={producto} hoy={datos.hoy} />
            {porQue !== null && (
              <>
                <LaCausa porQue={porQue} unidad={unidadDeUso} hoy={datos.hoy} />
                <BotonRedondo
                  tono="principal"
                  ancho
                  cargando={guardando}
                  icono={<IconoDelBoton causa={porQue.que} />}
                  onClick={() => {
                    loSuyo(porQue);
                  }}
                >
                  {DE_CADA_CAUSA[porQue.que].boton}
                </BotonRedondo>
              </>
            )}
            <BotonDePlegar
              abierto={otra}
              alPulsar={() => {
                setOtra(!otra);
              }}
            >
              Es otra cosa
            </BotonDePlegar>
            {otra && (
              <div className="-mt-e1 flex flex-col gap-[9px]">
                {datos.puedeRegistrarCompras && porQue?.que !== 'compra' && (
                  <Opcion
                    mosaico={
                      <MosaicoDe color="naranja">
                        <IconoAnadir size={20} />
                      </MosaicoDe>
                    }
                    titulo="Registrar una compra"
                    debajo="Llegó y no se apuntó"
                    alPulsar={registrarUnaCompra}
                  />
                )}
                {datos.puedeTocarEscandallos && porQue?.que !== 'escandallo' && (
                  <Opcion
                    mosaico={
                      <MosaicoDe color="verde">
                        <IconoEscandallos size={20} />
                      </MosaicoDe>
                    }
                    titulo="Revisar un escandallo"
                    debajo="Un plato gasta de más"
                    alPulsar={() => {
                      navegar('/escandallos/escandallos/carta');
                    }}
                  />
                )}
                <Opcion
                  mosaico={
                    <MosaicoDe color="morado">
                      <IconoHistorial size={20} />
                    </MosaicoDe>
                  }
                  titulo="Ver sus movimientos"
                  debajo="Y anular el que esté mal"
                  alPulsar={() => {
                    alAbrirProducto(producto.id);
                  }}
                />
                {datos.puedeContar && !seCuenta && (
                  <Opcion
                    mosaico={
                      <MosaicoDe color="azul">
                        <IconoHecho size={20} />
                      </MosaicoDe>
                    }
                    titulo="Contar lo que hay"
                    debajo="Lo último: si no es nada de lo anterior"
                    alPulsar={alContar}
                  />
                )}
              </div>
            )}
          </>
        )}

        {paso === 'pregunta' && (
          <>
            <div>
              <h3 className="text-[1.25rem] font-bold leading-tight">
                ¿Ha llegado algo sin registrar?
              </h3>
              <p className="mt-e1 text-cuerpo text-texto-suave">Así no cuenta dos veces.</p>
            </div>
            <OpcionDeColor
              degradado="horas"
              icono={<IconoReparto size={20} />}
              titulo="Sí, registrar la compra"
              debajo="Primero eso, y luego se cuenta"
              alPulsar={registrarUnaCompra}
            />
            <OpcionDeColor
              degradado="historial"
              icono={<IconoHecho size={20} />}
              titulo="No, contar lo que hay"
              debajo="Está todo registrado"
              alPulsar={() => {
                setPaso('contar');
              }}
            />
          </>
        )}

        {paso === 'contar' && (
          <CuantoHay
            nombre={producto.nombre}
            unidadDeUso={unidadDeUso}
            guardando={guardando}
            alGuardar={(cuanto) => {
              void arreglar('Contado', 'ajustar_stock', {
                producto_id: producto.id,
                hay: cuanto,
                motivo: 'Contado: no cuadraba',
              });
            }}
          />
        )}

        {paso === 'hecho' && hecho !== null && (
          <>
            <Linea icono={<IconoBien size={26} />} titulo={hecho.que}>
              Ya cuadra y sale de la lista.
            </Linea>
            <BotonRedondo tono="principal" ancho onClick={alCerrar}>
              Hecho
            </BotonRedondo>
          </>
        )}
      </div>
    </Hoja>
  );
}

const LO_QUE_HAY_QUE_VOLVER_A_LEER = [
  'lo_que_no_cuadra',
  'almacen_hoy',
  'mis_productos',
  'un_producto',
  'mis_movimientos',
  'un_indicador',
  'lo_de_hoy',
] as const;

/** La foto del producto arriba, con lo que consta: para saber cuál es sin leer. */
function LaCara({
  producto,
  hay,
  despues,
  alCerrar,
}: {
  readonly producto: ProductoQueNoCuadra;
  readonly hay: number;
  readonly despues: boolean;
  readonly alCerrar: () => void;
}) {
  const foto = enlaceEstable(producto.foto ?? producto.miniatura);
  const [sinFoto, setSinFoto] = useState(false);
  return (
    <header className="relative isolate flex h-[150px] shrink-0 items-end gap-e3 px-e4 py-[14px] text-white lg:px-e5">
      <span
        aria-hidden
        className="absolute inset-0 -z-20 grid place-items-center text-[54px] font-extrabold text-white/70"
        style={{
          background: `color-mix(in oklab, ${colorDe(producto.categoria ?? producto.nombre)} 60%, #10181b)`,
        }}
      >
        {foto === null || sinFoto ? (
          inicialesDe(producto.nombre)
        ) : (
          <img
            src={foto}
            alt=""
            onError={() => {
              setSinFoto(true);
            }}
            className="absolute inset-0 size-full object-cover"
          />
        )}
      </span>
      <span
        aria-hidden
        className="absolute inset-0 -z-10 [background:linear-gradient(0deg,rgb(6_12_14/0.94),rgb(6_12_14/0.45)_60%,rgb(6_12_14/0.15))]"
      />
      <span className="min-w-0 flex-1">
        <h2 className="line-clamp-2 text-[1.5rem] font-extrabold leading-[1.1] [overflow-wrap:anywhere]">
          {producto.nombre}
        </h2>
        <p className="mt-e1 text-secundario font-semibold">
          {despues ? 'Ahora constan' : 'Constan ahora mismo'}
        </p>
      </span>
      <span
        className="shrink-0 whitespace-nowrap rounded-[16px] px-[14px] py-[9px] text-[1.625rem] font-extrabold leading-none tabular-nums sm:text-[2rem]"
        style={fondoDegradado(hay < 0 ? 'incidencias' : 'contrato')}
      >
        {comoConsta(hay, producto.unidadDeUso)}
      </span>
      <button
        type="button"
        aria-label="Cerrar"
        onClick={alCerrar}
        className="absolute right-3 top-3 grid size-toque place-items-center rounded-redondo bg-[rgb(8_14_16/0.62)] text-white"
      >
        <IconoCerrar size={20} />
      </button>
    </header>
  );
}

const COMO_SE_CUENTA: Readonly<
  Record<
    ProductoQueNoCuadra['cuenta'][number]['que'],
    { readonly texto: string; readonly degradado: NombreDeDegradado }
  >
> = {
  contado: { texto: 'Contado', degradado: 'historial' },
  comprado: { texto: 'Entradas', degradado: 'vacaciones' },
  vendido: { texto: 'Vendido', degradado: 'horas' },
  sacado: { texto: 'Salidas a mano', degradado: 'formacion' },
  merma: { texto: 'Merma', degradado: 'incidencias' },
  ajustado: { texto: 'Corregido', degradado: 'fechas' },
};

/** De dónde sale lo que consta, en barras: lo que había, lo que entró y lo que salió. */
function LaCuenta({
  producto,
  hoy,
}: {
  readonly producto: ProductoQueNoCuadra;
  readonly hoy: string;
}) {
  const mayor = Math.max(...producto.cuenta.map((l) => Math.abs(l.cuanto)), 0);
  return (
    <ul aria-label="De dónde sale" className="flex flex-col gap-[9px]">
      {producto.cuenta.map((l) => {
        const como = COMO_SE_CUENTA[l.que];
        const ancho = mayor === 0 ? 0 : (Math.abs(l.cuanto) / mayor) * 100;
        return (
          <li key={l.que} className="grid grid-cols-[1fr_auto] items-baseline gap-x-e3 gap-y-[3px]">
            <span className="text-secundario">
              {l.que === 'contado'
                ? producto.contadoEl === null
                  ? 'Contado'
                  : `Contado ${elDiaDe(producto.contadoEl, hoy)}`
                : `${como.texto}${producto.contadoEl === null ? '' : ' desde entonces'}`}
            </span>
            <b className="text-secundario font-bold tabular-nums">
              {l.que === 'contado' && producto.contadoEl === null
                ? 'nunca'
                : comoConsta(
                    l.que === 'contado' ? l.cuanto : Math.abs(l.cuanto),
                    producto.unidadDeUso,
                  )}
            </b>
            <span
              aria-hidden
              className="col-span-full h-[10px] overflow-hidden rounded-[6px] bg-texto/10"
            >
              <span
                className="block h-full rounded-[6px]"
                style={{ ...fondoDegradado(como.degradado), width: `${ancho.toFixed(1)}%` }}
              />
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function IconoDelBoton({ causa }: { readonly causa: Causa }) {
  const Icono = DE_CADA_CAUSA[causa].delBoton;
  return <Icono size={20} />;
}

function LaCausa({
  porQue,
  unidad,
  hoy,
}: {
  readonly porQue: PorQueNoCuadra;
  readonly unidad: string;
  readonly hoy: string;
}) {
  const { icono: Icono, degradado } = DE_CADA_CAUSA[porQue.que];
  const { titulo, debajo } = enSuVentana(porQue, unidad, hoy);
  return (
    <div
      className="relative flex items-center gap-[13px] overflow-hidden rounded-[22px] px-e4 py-[14px] text-white"
      style={fondoDegradado(degradado)}
    >
      <Brillo />
      <span
        aria-hidden
        className="grid size-[46px] shrink-0 place-items-center rounded-[15px] bg-white/20"
      >
        <Icono size={25} />
      </span>
      <span className="relative min-w-0">
        <b className="block text-[1.0625rem] font-bold leading-tight [overflow-wrap:anywhere]">
          {titulo}
        </b>
        <span className="mt-[2px] block text-secundario leading-snug">{debajo}</span>
      </span>
    </div>
  );
}

function Linea({
  icono,
  titulo,
  children,
}: {
  readonly icono: ReactNode;
  readonly titulo: string;
  readonly children: ReactNode;
}) {
  return (
    <p
      role="status"
      className="flex items-center gap-[11px] rounded-[16px] bg-bien-suave px-[14px] py-[11px] text-secundario text-bien"
    >
      <span aria-hidden className="shrink-0">
        {icono}
      </span>
      <span>
        <b className="block font-bold">{titulo}</b>
        {children}
      </span>
    </p>
  );
}
