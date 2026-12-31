import { useState, type ReactNode } from 'react';
import { sinAcentos } from '@estook/dominio';
import {
  Aviso,
  Boton,
  Cargando,
  EstadoVacio,
  FotoDeProducto,
  LogoDePlataforma,
  NadaConEso,
  Segmentado,
  Tarjeta,
  clases,
  fondoDegradado,
  type NombreDeDegradado,
} from '@estook/ui';
import {
  IconoAlmacen,
  IconoCoctel,
  IconoCubiertos,
  IconoDeshacer,
  IconoFlechaAbajo,
  IconoCobrar,
} from '@estook/iconos';
import { CajaDeBuscar } from '../compras/piezas.tsx';
import { usarLectura } from '../ganchos/usarLectura.ts';
import { usarListaLarga } from '../ganchos/usarListaLarga.ts';
import { usarQueEspere } from '../ganchos/usarQueEspere.ts';
import {
  comoDinero,
  comoSeLeeElDia,
  conUnidadDeUso,
  type MisMovimientos,
  type MovimientoDelLibro,
  type ProductoQueSeHaIdo,
  type VentasDelAlmacen,
} from './contrato.ts';
import { agruparPorDia, laHora } from './elLibro.ts';
import { PastillaQueSeToca } from '../piezas/pastillas.tsx';

/**
 * Almacén · Movimientos · **Ventas** (0203): lo que han restado las ventas de Estook TPV.
 *
 * «Por producto», una fila por producto —4,2 l de aceite en 63 platos— en vez de 63 líneas, y al
 * tocarla, en cuáles. «Por cobro», cada mesa con lo que restó. Son las mismas líneas del libro, leídas
 * de dos maneras: aquí no se cambia nada.
 */

const PERIODOS = [
  { valor: 'hoy', texto: 'Hoy', dicho: 'hoy' },
  { valor: 'ayer', texto: 'Ayer', dicho: 'ayer' },
  { valor: 'semana', texto: 'Semana', dicho: 'en los últimos 7 días' },
  { valor: 'mes', texto: 'Mes', dicho: 'en los últimos 30 días' },
] as const;
type Cuando = (typeof PERIODOS)[number]['valor'];

const cuantos = (n: number, uno: string, varios: string) =>
  `${n.toLocaleString('es-ES')} ${n === 1 ? uno : varios}`;

export function Ventas({ alAbrirProducto }: { readonly alAbrirProducto: (id: string) => void }) {
  const [cuando, setCuando] = useState<Cuando>('hoy');
  const [modo, setModo] = useState<'producto' | 'cobro'>('producto');
  const [texto, setTexto] = useState('');
  const buscado = usarQueEspere(texto, 300);
  const consulta = usarLectura<VentasDelAlmacen>('ventas_del_almacen', { cuando }, true, true);
  const datos = consulta.data;
  const dicho = PERIODOS.find((p) => p.valor === cuando)?.dicho ?? '';

  return (
    <div className="flex flex-col gap-e4">
      <div className="flex flex-wrap items-center gap-e3">
        <div className="max-lg:w-full">
          <Segmentado
            etiqueta="De cuándo"
            ancho
            opciones={PERIODOS}
            valor={cuando}
            alElegir={setCuando}
          />
        </div>
        <div className="min-w-0 flex-1 lg:max-w-[22rem]">
          <CajaDeBuscar etiqueta="Buscar un producto" valor={texto} alCambiar={setTexto} />
        </div>
      </div>

      {consulta.isPending ? (
        <Cargando que="lo que se ha vendido" forma="lista-foto" lineas={6} />
      ) : datos === undefined ? (
        // La API de antes no las suma por producto: se enseñan por cobro, que es lo que había.
        <PorCobro texto={buscado} alAbrirProducto={alAbrirProducto} />
      ) : datos.productos.length === 0 ? (
        <Tarjeta>
          <EstadoVacio
            compacto
            dibujo="libro"
            acento="var(--color-app-almacen)"
            titulo={`Nada ${dicho}`}
            frase="Aquí sale lo que resta cada plato que se cobra en Estook TPV, si tiene su escandallo."
          />
        </Tarjeta>
      ) : (
        <>
          <ElTotal datos={datos} dicho={dicho} />
          <div role="group" aria-label="Cómo verlo" className="flex gap-e2">
            <PastillaQueSeToca
              puesta={modo === 'producto'}
              icono={<IconoAlmacen size={17} aria-hidden />}
              alPulsar={() => {
                setModo('producto');
              }}
            >
              Por producto
            </PastillaQueSeToca>
            <PastillaQueSeToca
              puesta={modo === 'cobro'}
              icono={<IconoCobrar size={17} aria-hidden />}
              alPulsar={() => {
                setModo('cobro');
              }}
            >
              Por cobro
            </PastillaQueSeToca>
          </div>
          {modo === 'producto' ? (
            <PorProducto
              productos={datos.productos}
              texto={texto}
              alBorrar={() => {
                setTexto('');
              }}
              alAbrirProducto={alAbrirProducto}
            />
          ) : (
            <PorCobro
              desde={datos.desde}
              hasta={datos.hasta}
              texto={buscado}
              alAbrirProducto={alAbrirProducto}
            />
          )}
        </>
      )}
    </div>
  );
}

/** Lo que han costado las ventas del periodo; sin precios, en cuántos platos se han ido. */
function ElTotal({ datos, dicho }: { readonly datos: VentasDelAlmacen; readonly dicho: string }) {
  const productos = cuantos(datos.productos.length, 'producto', 'productos');
  const platos = `en ${cuantos(datos.platos, 'plato', 'platos')} ${dicho}`;
  return (
    <section
      className="relative flex items-center gap-[13px] overflow-hidden rounded-[22px] px-e4 py-[13px] text-white [box-shadow:var(--sombra-tarjeta)]"
      style={fondoDegradado('horas')}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute -right-10 -top-[70px] size-[190px] rounded-redondo [background:radial-gradient(rgb(255_255_255/0.24),transparent_68%)]"
      />
      <span
        aria-hidden
        className="grid size-[44px] shrink-0 place-items-center rounded-[14px] bg-white/20"
      >
        <IconoCubiertos size={24} />
      </span>
      <span className="relative min-w-0">
        <b className="block text-[1.3125rem] font-bold leading-tight tabular-nums">
          {datos.puedeVerPrecios
            ? `${comoDinero(datos.productos.reduce((s, p) => s + (p.valorCentimos ?? 0), 0))} de género, sin IVA`
            : productos}
        </b>
        <small className="block text-secundario leading-snug tabular-nums">
          {datos.puedeVerPrecios ? `${platos} · ${productos}` : platos}
        </small>
      </span>
    </section>
  );
}

const LISTA =
  'divide-y divide-borde rounded-mayor border border-borde bg-superficie px-e4 py-e1 [box-shadow:var(--sombra-tarjeta)]';

/** Una fila que se abre: lo de dentro sale debajo, en su recuadro. */
function FilaQueSeAbre({
  delante,
  titulo,
  debajo,
  detras,
  children,
}: {
  readonly delante: ReactNode;
  readonly titulo: string;
  readonly debajo: ReactNode;
  readonly detras: ReactNode;
  readonly children: () => ReactNode;
}) {
  const [abierta, setAbierta] = useState(false);
  return (
    <li>
      <button
        type="button"
        aria-expanded={abierta}
        onClick={() => {
          setAbierta(!abierta);
        }}
        className="-mx-e2 flex w-[calc(100%+var(--spacing-e2)*2)] items-center gap-e3 rounded-[14px] px-e2 py-[10px] text-left hover:bg-fondo"
      >
        {delante}
        <span className="min-w-0 flex-1">
          <b className="block text-[0.9375rem] font-semibold leading-snug">{titulo}</b>
          {debajo}
        </span>
        <span className="shrink-0 text-right">{detras}</span>
        <IconoFlechaAbajo
          size={18}
          aria-hidden
          className={clases(
            'shrink-0 text-texto-suave transition-transform',
            abierta && 'rotate-180',
          )}
        />
      </button>
      {abierta && (
        <ul className="mb-[10px] divide-y divide-borde rounded-[16px] bg-fondo px-[14px] py-e1">
          {children()}
        </ul>
      )}
    </li>
  );
}

function PorProducto({
  productos,
  texto,
  alBorrar,
  alAbrirProducto,
}: {
  readonly productos: readonly ProductoQueSeHaIdo[];
  readonly texto: string;
  readonly alBorrar: () => void;
  readonly alAbrirProducto: (id: string) => void;
}) {
  const buscado = sinAcentos(texto.trim());
  const estos = productos.filter((p) => sinAcentos(p.nombre).includes(buscado));
  if (estos.length === 0) {
    return (
      <Tarjeta>
        <NadaConEso
          buscado={texto}
          frase="De ese producto no se ha vendido nada en estos días."
          quitar="Borrar la búsqueda"
          alQuitar={alBorrar}
        />
      </Tarjeta>
    );
  }
  // La barra, contra lo que más: en dinero para quien ve precios, y si no, en platos.
  const cuanto = (p: ProductoQueSeHaIdo) =>
    p.valorCentimos === undefined ? p.vendidos : (p.valorCentimos ?? 0);
  const tope = Math.max(1, ...productos.map(cuanto));
  return (
    <ul className={LISTA} aria-label="Lo vendido, por producto">
      {estos.map((p) => (
        <FilaQueSeAbre
          key={p.id}
          delante={
            <FotoDeProducto
              nombre={p.nombre}
              categoria={p.categoria}
              enlace={p.miniatura}
              lado={48}
            />
          }
          titulo={p.nombre}
          debajo={
            <>
              <small className="block text-secundario leading-snug tabular-nums text-texto-suave">
                {p.unidadDeUso === 'ud' && p.cantidad === p.vendidos
                  ? cuantos(p.vendidos, 'vendida', 'vendidas')
                  : `en ${cuantos(p.vendidos, 'plato', 'platos')}`}
              </small>
              <span
                aria-hidden
                className="mt-[6px] block h-2 overflow-hidden rounded-[5px] bg-texto/10"
              >
                <span
                  className="block h-full rounded-[5px] bg-[linear-gradient(90deg,#ffab2e,#ff7a00)]"
                  style={{ width: `${String(Math.max(2, (cuanto(p) / tope) * 100))}%` }}
                />
              </span>
            </>
          }
          detras={
            <>
              <b className="block whitespace-nowrap text-[1.0625rem] font-bold tabular-nums">
                {conUnidadDeUso(p.cantidad, p.unidadDeUso)}
              </b>
              {p.valorCentimos !== undefined && (
                <small className="block text-secundario leading-snug tabular-nums text-texto-suave">
                  {p.valorCentimos === null ? 'sin precio' : comoDinero(p.valorCentimos)}
                </small>
              )}
            </>
          }
        >
          {() => (
            <>
              {p.platos.map((x) => (
                <li key={x.platoId ?? x.nombre} className="flex items-center gap-e3 py-e2">
                  <FotoDeProducto
                    nombre={x.nombre}
                    categoria={null}
                    enlace={x.miniatura}
                    lado={38}
                  />
                  <span className="min-w-0 flex-1">
                    <b className="block text-[0.9375rem] font-semibold leading-snug">{x.nombre}</b>
                    <small className="block text-secundario leading-snug tabular-nums text-texto-suave">
                      {cuantos(x.vendidos, 'vendido', 'vendidos')}
                    </small>
                  </span>
                  <b className="shrink-0 whitespace-nowrap text-[0.9375rem] font-bold tabular-nums">
                    {conUnidadDeUso(x.cantidad, p.unidadDeUso)}
                  </b>
                </li>
              ))}
              <li>
                <button
                  type="button"
                  onClick={() => {
                    alAbrirProducto(p.id);
                  }}
                  className="min-h-toque w-full text-secundario font-semibold text-texto-suave hover:text-texto"
                >
                  Ver el producto
                </button>
              </li>
            </>
          )}
        </FilaQueSeAbre>
      ))}
    </ul>
  );
}

/** Cada cobro, con lo que restó. Llegan seguidas: se apuntan a la vez y con la hora del cobro. */
function juntarPorCobro(lineas: readonly MovimientoDelLibro[]): MovimientoDelLibro[][] {
  const cobros: MovimientoDelLibro[][] = [];
  for (const linea of lineas) {
    const ultimo = cobros.at(-1);
    if (ultimo?.[0]?.cobro === linea.cobro && ultimo?.[0]?.motivo === linea.motivo) {
      ultimo.push(linea);
    } else cobros.push([linea]);
  }
  return cobros;
}

function PorCobro({
  desde,
  hasta,
  texto,
  alAbrirProducto,
}: {
  /** Sin ellos, lo último: es lo que se mira si la API no sabe sumar por producto. */
  readonly desde?: string;
  readonly hasta?: string;
  readonly texto: string;
  readonly alAbrirProducto: (id: string) => void;
}) {
  const consulta = usarListaLarga<MisMovimientos>(
    'mis_movimientos',
    {
      tipo: 'venta',
      ...(desde === undefined ? {} : { desde }),
      ...(hasta === undefined ? {} : { hasta }),
      ...(texto.trim() === '' ? {} : { texto: texto.trim() }),
    },
    100,
  );
  if (consulta.isPending) return <Cargando que="los cobros" forma="lista" lineas={6} />;
  if (consulta.isError) {
    return (
      <Aviso tono="mal" titulo="No se ha podido leer los cobros">
        Vuelve a intentarlo dentro de un momento.
      </Aviso>
    );
  }
  // Lo vendido a mano, sin cobro, es una salida y está en Movimientos.
  const lineas = consulta.data.pages
    .flatMap((p) => p.movimientos)
    .filter((m) => m.cobro !== undefined);
  const hoy = consulta.data.pages[0]?.hoy ?? '';
  if (lineas.length === 0) {
    return <p className="text-secundario text-texto-suave">Ningún cobro con eso.</p>;
  }
  return (
    <>
      {agruparPorDia(lineas).map(([dia, delDia]) => (
        <section key={dia} className="flex flex-col gap-e1">
          {(desde === undefined || desde !== hasta) && (
            <h2 className="text-secundario font-semibold text-texto-suave">
              {comoSeLeeElDia(dia, hoy)}
            </h2>
          )}
          <ul className={LISTA} aria-label="Lo vendido, por cobro">
            {juntarPorCobro(delDia).map((suyas) => (
              <UnCobro key={suyas[0]?.id} lineas={suyas} alAbrirProducto={alAbrirProducto} />
            ))}
          </ul>
        </section>
      ))}
      {consulta.hasNextPage && (
        <Boton
          tono="secundario"
          cargando={consulta.isFetchingNextPage}
          textoCargando="Trayendo"
          onClick={() => {
            void consulta.fetchNextPage();
          }}
        >
          Ver más
        </Boton>
      )}
    </>
  );
}

/** De dónde es: lo que vuelve, una plataforma, la barra o una mesa. */
function deDonde(titulo: string, vuelve: boolean) {
  const plataforma = /^(uber|glovo|just eat)/i.exec(titulo)?.[1]?.toLowerCase();
  if (plataforma !== undefined && !vuelve) {
    const id = plataforma === 'uber' ? 'uber_eats' : plataforma === 'glovo' ? 'glovo' : 'just_eat';
    return <LogoDePlataforma id={id} tam={42} />;
  }
  const [Icono, degradado]: [typeof IconoCoctel, NombreDeDegradado] = vuelve
    ? [IconoDeshacer, 'fechas']
    : /barra/i.test(titulo)
      ? [IconoCoctel, 'vacaciones']
      : [IconoCubiertos, 'vacaciones'];
  return (
    <span
      aria-hidden
      className="grid size-[42px] shrink-0 place-items-center rounded-[13px] text-white"
      style={fondoDegradado(degradado)}
    >
      <Icono size={21} />
    </span>
  );
}

function UnCobro({
  lineas,
  alAbrirProducto,
}: {
  readonly lineas: readonly MovimientoDelLibro[];
  readonly alAbrirProducto: (id: string) => void;
}) {
  const primera = lineas[0];
  if (primera === undefined) return null;
  const vuelve = primera.cantidad > 0;
  const titulo = (primera.motivo ?? 'Vendido').replace(/^Vendido · /, '');
  const conValor = lineas.every((l) => l.valorCentimos !== undefined);
  const valor = lineas.reduce((s, l) => s + (l.valorCentimos ?? 0), 0);
  return (
    <FilaQueSeAbre
      delante={deDonde(titulo, vuelve)}
      titulo={titulo}
      debajo={
        <small className="block text-secundario leading-snug tabular-nums text-texto-suave">
          {[
            laHora(primera.ocurrioEn),
            cuantos(lineas.length, 'producto', 'productos'),
            primera.quien,
          ]
            .filter((x) => x !== null)
            .join(' · ')}
        </small>
      }
      detras={
        conValor && (
          <b
            className={clases(
              'whitespace-nowrap text-[0.9375rem] font-bold tabular-nums',
              vuelve && 'text-bien',
            )}
          >
            {vuelve ? '+' : ''}
            {comoDinero(valor)}
          </b>
        )
      }
    >
      {() =>
        lineas.map((m) => (
          <li key={m.id}>
            <button
              type="button"
              onClick={() => {
                alAbrirProducto(m.productoId);
              }}
              className="flex min-h-toque w-full items-center gap-e3 py-e2 text-left"
            >
              <FotoDeProducto
                nombre={m.producto}
                categoria={m.categoria ?? null}
                enlace={m.miniatura}
                lado={36}
              />
              <b className="min-w-0 flex-1 text-[0.9375rem] font-semibold leading-snug">
                {m.producto}
              </b>
              <b
                className={clases(
                  'shrink-0 whitespace-nowrap text-[0.9375rem] font-bold tabular-nums',
                  vuelve && 'text-bien',
                )}
              >
                {vuelve ? '+' : '−'}
                {conUnidadDeUso(Math.abs(m.cantidad), m.unidadDeUso)}
              </b>
            </button>
          </li>
        ))
      }
    </FilaQueSeAbre>
  );
}
