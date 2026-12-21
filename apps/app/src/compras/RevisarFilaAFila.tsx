import { useEffect, useRef, useState, type ReactNode } from 'react';
import { centimos, desdeEuros, enEuros as enEurosDelDominio } from '@estook/dominio';
import { Cargando, clases } from '@estook/ui';
import {
  IconoAdelante,
  IconoAnadir,
  IconoAtencion,
  IconoBien,
  IconoBuscar,
  IconoCambiar,
  IconoCerrar,
  IconoFlechaAbajo,
  IconoFlechaDerecha,
  IconoFlechaIzquierda,
  IconoHecho,
} from '@estook/iconos';
import type { MisProductos, ProductoEnLista } from '../almacen/contrato.ts';
import type { AlbaranLeido } from '../fogon/contrato.ts';
import { usarLectura } from '../ganchos/usarLectura.ts';
import { enLetra } from './albaranDeFogon.ts';
import {
  comoProductoDeLaFila,
  comoVaElPrecio,
  conCuanto,
  conOtroProducto,
  cuantoAMano,
  cuantoEntra,
  elPrecioDelPapel,
  estaLista,
  laSiguienteUnidad,
  loQueEsElPapel,
  sePuedeDarPorBuena,
  traeCadaUna,
  type FilaDelAlbaran,
  type ProductoDeLaFila,
} from './filaDelAlbaran.ts';
import { BotonRedondo, Pagina, PieDeLaPagina } from './piezas.tsx';
import { DEL_PAPEL, POR_QUE, loQueDiceLaSuma } from './textosDeLaLectura.ts';
import { numeroEscrito } from './utilidades.ts';

/** De 25 en 25: un albarán de 200 productos se revisa por páginas. */
const FILAS_POR_PAGINA = 25;

type Vista = 'Por revisar' | 'Listos' | 'Todos';

const enEuros = (c: number): string => enEurosDelDominio(centimos(c));

/** «€/kg», «€/caja»: la primera palabra de la unidad. */
const porCada = (f: FilaDelAlbaran) => `€/${f.unidad?.nombre.split(' ')[0] ?? 'ud'}`;

/** Lo que dice el papel de esa línea: «10 KG». */
const loQuePone = (f: FilaDelAlbaran) =>
  [f.cantidadDelPapel === null ? '' : enLetra(f.cantidadDelPapel), f.unidadDelPapel.toUpperCase()]
    .join(' ')
    .trim();

/** Por qué hay que mirarla, antes de confirmarla. Nulo: nada que decir. */
function porQueMirarla(f: FilaDelAlbaran): string | null {
  if (f.dudas.includes('repetida')) return 'Sale dos veces en el papel. Mira que no sea la misma.';
  if (f.producto !== null && f.dudas.includes('producto')) {
    return 'Se parece, pero míralo: el nombre no es igual.';
  }
  const otra = f.dudas.find((d) => d !== 'producto' && d !== 'unidad' && POR_QUE[d] !== undefined);
  return otra === undefined ? null : (POR_QUE[otra] ?? null);
}

/**
 * «Revisa la compra» (0199, apartado 21; la maqueta aprobada `compras-revisar-fila-a-fila`): **una
 * fila por producto**. A la izquierda lo que pone el papel, que no se toca; en medio cuál es en tu
 * almacén; y a la derecha, «Es correcto», que se convierte en cuánto llega y a qué precio.
 *
 * «Siguiente» no se enciende hasta que cada fila tiene su producto, su cantidad y la cuenta en
 * orden (o se ha dicho que no se apunta). Las que Estook vio claras se dan por buenas de un toque.
 */
export function RevisarFilaAFila({
  leido,
  proveedor,
  filas,
  alCambiar,
  papelMirado,
  alMirarElPapel,
  alCrear,
  alVolver,
  alCambiarLasHojas,
  alSiguiente,
}: {
  readonly leido: AlbaranLeido;
  readonly proveedor: { readonly id: string; readonly nombre: string };
  readonly filas: readonly FilaDelAlbaran[];
  readonly alCambiar: (cambiar: (f: FilaDelAlbaran) => FilaDelAlbaran, clave?: string) => void;
  readonly papelMirado: boolean;
  readonly alMirarElPapel: () => void;
  /** Crear un producto nuevo desde esa fila, con la ventana de Almacén. */
  readonly alCrear: (clave: string) => void;
  readonly alVolver: () => void;
  readonly alCambiarLasHojas: () => void;
  readonly alSiguiente: () => void;
}) {
  const [vista, setVista] = useState<Vista>('Todos');
  const [pagina, setPagina] = useState(0);
  const [abierta, setAbierta] = useState<string | null>(null);

  const listas = filas.filter(estaLista).length;
  const faltan = filas.length - listas;
  const correctas = filas.filter(sePuedeDarPorBuena).length;
  const dudasDelPapel = leido.dudas ?? [];
  const dosPapeles = dudasDelPapel.includes('dos_papeles');
  const quedaElPapel = dudasDelPapel.length > 0 && !papelMirado && !dosPapeles;
  const puedeSeguir = faltan === 0 && !quedaElPapel && !dosPapeles;

  const enVista = filas.filter((f) =>
    vista === 'Todos' ? true : vista === 'Listos' ? estaLista(f) : !estaLista(f),
  );
  const paginas = Math.max(1, Math.ceil(enVista.length / FILAS_POR_PAGINA));
  const laPagina = Math.min(pagina, paginas - 1);
  const salen = enVista.slice(laPagina * FILAS_POR_PAGINA, (laPagina + 1) * FILAS_POR_PAGINA);
  const total = leido.lineas.reduce((s, l) => s + (l.importeCentimos ?? 0), 0);
  const conTotal = leido.lineas.some(
    (l) => l.importeCentimos !== null && l.importeCentimos !== undefined,
  );

  return (
    <Pagina
      donde="Registrar compra"
      alVolver={alVolver}
      paso={[2, 3]}
      ancha
      titulo={faltan === 0 ? 'Todo revisado' : 'Revisa la compra'}
      guia={
        <>
          {loQueEsElPapel(proveedor.nombre, leido)}
          {conTotal && <span className="tabular-nums"> · {enEuros(total)} € sin IVA</span>}
        </>
      }
      pie={
        <PieDeLaPagina
          titulo={`${String(listas)} de ${String(filas.length)} listos`}
          debajo={
            dosPapeles
              ? 'Son dos papeles distintos'
              : faltan > 0
                ? `${String(faltan)} por revisar`
                : quedaElPapel
                  ? 'Compara el papel antes de seguir'
                  : 'Ya puedes seguir'
          }
        >
          <BotonRedondo
            tono="principal"
            disabled={!puedeSeguir}
            icono={<IconoAdelante size={18} />}
            onClick={alSiguiente}
          >
            Siguiente
          </BotonRedondo>
        </PieDeLaPagina>
      }
    >
      {leido.suma === 'cuadra' && (
        <p className="flex items-center gap-e2 rounded-grande bg-bien-suave p-e3 text-cuerpo">
          <IconoBien size={18} className="shrink-0 text-bien" />
          Lo leído suma lo mismo que el papel.
        </p>
      )}
      {dosPapeles && (
        <AvisoNaranja
          boton={
            <BotonRedondo tono="principal" chico onClick={alCambiarLasHojas}>
              Cambiar las hojas
            </BotonRedondo>
          }
        >
          {DEL_PAPEL.dos_papeles}
        </AvisoNaranja>
      )}
      {quedaElPapel && (
        <AvisoNaranja
          boton={
            <BotonRedondo tono="principal" chico onClick={alMirarElPapel}>
              Ya lo he comparado
            </BotonRedondo>
          }
        >
          {dudasDelPapel.map((d) => (
            <span key={d} className="block">
              {d === 'suma' ? loQueDiceLaSuma(leido.diferenciaCentimos) : DEL_PAPEL[d]}
            </span>
          ))}
          <span className="block text-secundario font-normal text-texto-suave">
            Compara la lista con el papel: que estén todas y con sus cantidades.
          </span>
        </AvisoNaranja>
      )}

      <div className="flex flex-wrap items-center justify-between gap-e3">
        <div role="group" aria-label="Qué filas se ven" className="flex flex-wrap gap-e2">
          {(['Por revisar', 'Listos', 'Todos'] as const).map((v) => {
            const n = v === 'Todos' ? filas.length : v === 'Listos' ? listas : faltan;
            return (
              <button
                key={v}
                type="button"
                aria-pressed={vista === v}
                onClick={() => {
                  setVista(v);
                  setPagina(0);
                }}
                className={clases(
                  'min-h-[40px] rounded-redondo border px-[15px] text-[0.875rem] font-semibold',
                  vista === v
                    ? 'border-transparent bg-texto text-superficie'
                    : 'border-borde-fuerte/60 bg-superficie text-texto-suave hover:bg-fondo',
                )}
              >
                {v} <span className="tabular-nums opacity-65">{n}</span>
              </button>
            );
          })}
        </div>
        {correctas > 0 && (
          <BotonRedondo
            icono={<IconoHecho size={18} />}
            onClick={() => {
              alCambiar((f) => (sePuedeDarPorBuena(f) ? { ...f, confirmada: true } : f));
            }}
          >
            {correctas === 1
              ? 'Dar por buena la 1 correcta'
              : `Dar por buenas las ${String(correctas)} correctas`}
          </BotonRedondo>
        )}
      </div>
      <div
        role="progressbar"
        aria-label={`${String(listas)} de ${String(filas.length)} listos`}
        aria-valuemin={0}
        aria-valuemax={filas.length}
        aria-valuenow={listas}
        className="h-[6px] overflow-hidden rounded-[3px] bg-borde"
      >
        <i
          className="block h-full rounded-[3px] transition-[width] duration-[--rapido] [background:linear-gradient(90deg,#2fb36f,var(--color-bien))]"
          style={{ width: `${String(filas.length === 0 ? 0 : (listas / filas.length) * 100)}%` }}
        />
      </div>

      <div className="rounded-[22px] border border-borde bg-superficie px-[14px] py-e1 [box-shadow:var(--sombra-tarjeta)] md:px-[18px] md:pb-e1 md:pt-[10px]">
        <div
          aria-hidden
          className="hidden grid-cols-[1.05fr_1.3fr_1.25fr_0.85fr] gap-x-e4 pb-[6px] pt-e1 text-[0.78125rem] font-semibold text-texto-tenue md:grid"
        >
          <span>En el albarán</span>
          <span>En Estook</span>
          <span>Llega</span>
          <span className="text-right">Precio sin IVA</span>
        </div>
        {salen.length === 0 ? (
          <p className="py-[18px] text-center text-cuerpo text-texto-tenue">
            {vista === 'Listos' ? 'Aún no hay ninguno listo.' : 'No queda nada por revisar.'}
          </p>
        ) : (
          <ul aria-label="Lo que trae el papel">
            {salen.map((f) => (
              <UnaFila
                key={f.clave}
                f={f}
                proveedorId={proveedor.id}
                abierta={abierta === f.clave}
                alAbrir={(si) => {
                  setAbierta(si ? f.clave : null);
                }}
                alCambiar={(cambiar) => {
                  alCambiar(cambiar, f.clave);
                }}
                alCrear={() => {
                  setAbierta(null);
                  alCrear(f.clave);
                }}
              />
            ))}
          </ul>
        )}
      </div>
      {paginas > 1 && (
        <nav aria-label="Páginas" className="flex flex-wrap items-center gap-[6px]">
          <BotonDePagina
            etiqueta="Página anterior"
            disabled={laPagina === 0}
            alPulsar={() => {
              setPagina(laPagina - 1);
            }}
          >
            <IconoFlechaIzquierda size={18} />
          </BotonDePagina>
          {Array.from({ length: paginas }, (_, i) => (
            <BotonDePagina
              key={i}
              etiqueta={`Página ${String(i + 1)}`}
              puesta={i === laPagina}
              alPulsar={() => {
                setPagina(i);
              }}
            >
              {i + 1}
            </BotonDePagina>
          ))}
          <BotonDePagina
            etiqueta="Página siguiente"
            disabled={laPagina >= paginas - 1}
            alPulsar={() => {
              setPagina(laPagina + 1);
            }}
          >
            <IconoFlechaDerecha size={18} />
          </BotonDePagina>
          <small className="ml-auto text-secundario text-texto-tenue">
            De {FILAS_POR_PAGINA} en {FILAS_POR_PAGINA}
          </small>
        </nav>
      )}
    </Pagina>
  );
}

function AvisoNaranja({
  boton,
  children,
}: {
  readonly boton: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-e2 rounded-grande border border-atencion/40 bg-atencion-suave p-e3 text-cuerpo font-semibold">
      <p className="flex items-start gap-e2">
        <IconoAtencion size={18} className="mt-[2px] shrink-0 text-atencion" />
        <span className="min-w-0">{children}</span>
      </p>
      <div>{boton}</div>
    </div>
  );
}

function BotonDePagina({
  etiqueta,
  puesta = false,
  disabled = false,
  alPulsar,
  children,
}: {
  readonly etiqueta: string;
  readonly puesta?: boolean;
  readonly disabled?: boolean;
  readonly alPulsar: () => void;
  readonly children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={etiqueta}
      aria-pressed={puesta}
      disabled={disabled}
      onClick={alPulsar}
      className={clases(
        'inline-grid h-[40px] min-w-[40px] place-items-center rounded-[12px] border px-e2 font-semibold disabled:opacity-40',
        puesta
          ? 'border-transparent bg-texto text-superficie'
          : 'border-borde-fuerte/60 bg-superficie',
      )}
    >
      {children}
    </button>
  );
}

// ── Una fila ─────────────────────────────────────────────────────────────────

function UnaFila({
  f,
  proveedorId,
  abierta,
  alAbrir,
  alCambiar,
  alCrear,
}: {
  readonly f: FilaDelAlbaran;
  readonly proveedorId: string;
  readonly abierta: boolean;
  readonly alAbrir: (si: boolean) => void;
  readonly alCambiar: (cambiar: (f: FilaDelAlbaran) => FilaDelAlbaran) => void;
  readonly alCrear: () => void;
}) {
  const lista = estaLista(f);
  const delPapel = (
    <span className="order-0 col-span-2 min-w-0 md:order-none md:col-span-1">
      <span
        className={clases(
          'block break-words font-mono text-[0.84375rem] font-semibold leading-snug',
          f.quitada && 'line-through',
        )}
      >
        {f.texto}
      </span>
      <small className="mt-[2px] block text-[0.8125rem] tabular-nums text-texto-tenue">
        {f.quitada ? 'No se apunta' : loQuePone(f)}
      </small>
    </span>
  );

  if (f.quitada) {
    return (
      <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-e3 border-t border-borde py-e3 opacity-60 first:border-t-0">
        <span className="min-w-0 [&>span]:col-span-1">{delPapel}</span>
        <BotonRedondo
          tono="texto"
          chico
          onClick={() => {
            alCambiar((x) => ({ ...x, quitada: false }));
          }}
        >
          Deshacer
        </BotonRedondo>
      </li>
    );
  }

  // Con un precio escrito a mano también se avisa; solo el leído por la IA frena (`estaLista`).
  const cuadra = elPrecioDelPapel(f);
  const porque = f.confirmada ? null : porQueMirarla(f);
  const motivo =
    porque ??
    (cuadra !== null && f.confirmada && f.precio !== null && f.cuanto !== null
      ? `${enLetra(f.cuanto)} × ${enEuros(f.precio)} € no da los ${enEuros(f.importeDelPapel ?? 0)} € que pone el papel. ${f.precioAMano ? 'Lo has escrito tú: se apunta así.' : 'Mira el precio.'}`
      : null);

  return (
    <li
      className={clases(
        'grid grid-cols-[minmax(0,1fr)_auto] gap-x-[10px] gap-y-e2 border-t border-borde py-[14px] text-[0.90625rem] first:border-t-0',
        'md:grid-cols-[1.05fr_1.3fr_1.25fr_0.85fr] md:items-center md:gap-x-e4 md:py-e3',
      )}
      data-lista={lista ? 'si' : 'no'}
    >
      {delPapel}
      <div className="relative order-1 col-span-2 min-w-0 md:order-none md:col-span-1">
        <ElSelector f={f} abierta={abierta} alAbrir={alAbrir} />
        {abierta && (
          <Desplegable
            f={f}
            proveedorId={proveedorId}
            alCerrar={() => {
              alAbrir(false);
            }}
            alElegir={(p) => {
              alAbrir(false);
              alCambiar((x) => conOtroProducto(x, p));
            }}
            alCrear={alCrear}
            alQuitar={() => {
              alAbrir(false);
              alCambiar((x) => ({ ...x, quitada: true }));
            }}
          />
        )}
      </div>
      {f.producto === null ? (
        <span className="order-3 col-span-2 flex gap-e2 md:order-none [&>button]:flex-1 md:[&>button]:flex-none">
          <BotonNaranja icono={<IconoAnadir size={18} />} alPulsar={alCrear}>
            {f.nombrePropuesto === null ? 'Crear un producto' : `Crear «${f.nombrePropuesto}»`}
          </BotonNaranja>
        </span>
      ) : !f.confirmada ? (
        <span className="order-3 col-span-2 flex gap-e2 md:order-none [&>button]:flex-1 md:[&>button]:flex-none">
          <BotonNaranja
            icono={<IconoHecho size={18} />}
            etiqueta={`Es correcto: ${f.producto.nombre}`}
            alPulsar={() => {
              alCambiar((x) => ({ ...x, confirmada: true }));
            }}
          >
            Es correcto
          </BotonNaranja>
        </span>
      ) : (
        <>
          <Cantidad f={f} alCambiar={alCambiar} />
          <ElPrecio f={f} cuadra={cuadra} alCambiar={alCambiar} />
        </>
      )}
      {motivo !== null && (
        <p className="order-2 col-span-2 flex items-center gap-[6px] text-[0.8125rem] font-semibold text-atencion md:order-last md:col-span-3 md:col-start-2">
          <IconoAtencion size={16} className="shrink-0" />
          {motivo}
        </p>
      )}
    </li>
  );
}

function BotonNaranja({
  icono,
  etiqueta,
  alPulsar,
  children,
}: {
  readonly icono: ReactNode;
  readonly etiqueta?: string;
  readonly alPulsar: () => void;
  readonly children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={alPulsar}
      {...(etiqueta === undefined ? {} : { 'aria-label': etiqueta })}
      className="inline-flex min-h-[44px] items-center justify-center gap-e2 rounded-redondo border border-naranja bg-superficie px-[18px] text-[0.90625rem] font-semibold text-[color-mix(in_oklab,var(--color-naranja)_62%,var(--color-texto))] [[data-cocina=si]_&]:text-texto hover:bg-naranja-suave [&>svg]:text-naranja"
    >
      {icono}
      {children}
    </button>
  );
}

/** «En Estook»: el producto de tu almacén, que se despliega para cambiarlo. */
function ElSelector({
  f,
  abierta,
  alAbrir,
}: {
  readonly f: FilaDelAlbaran;
  readonly abierta: boolean;
  readonly alAbrir: (si: boolean) => void;
}) {
  const p = f.producto;
  return (
    <button
      type="button"
      aria-expanded={abierta}
      aria-label={
        p === null
          ? 'En Estook: no está en tu almacén. Búscalo o créalo'
          : `En Estook: ${p.nombre}. Cambiar`
      }
      onClick={() => {
        alAbrir(!abierta);
      }}
      className={clases(
        'flex min-h-[52px] w-full items-center gap-[10px] rounded-[14px] border py-[6px] pl-[13px] pr-[10px] text-left',
        p === null
          ? 'border-[1.5px] border-dashed border-atencion bg-atencion-suave'
          : f.confirmada
            ? 'border-borde-fuerte/60 bg-superficie'
            : 'border-atencion/60 bg-atencion-suave',
      )}
    >
      <span className="min-w-0 flex-1">
        <b
          className={clases(
            'flex flex-wrap items-center gap-e2 text-[0.90625rem] font-semibold leading-snug',
            p === null && 'text-atencion',
          )}
        >
          {p === null ? 'No está en tu almacén' : p.nombre}
          {f.nuevo && (
            <span className="rounded-redondo bg-bien-suave px-e2 text-[0.71875rem] font-semibold leading-[22px] text-bien">
              Nuevo
            </span>
          )}
        </b>
        <small className="block truncate text-[0.78125rem] text-texto-tenue">
          {p === null ? 'Búscalo o créalo' : (p.formato ?? `Por ${p.unidadDeUso}`)}
        </small>
      </span>
      {f.confirmada && <IconoHecho size={18} className="shrink-0 text-bien" />}
      <IconoFlechaAbajo size={18} className="shrink-0 text-texto-tenue" />
    </button>
  );
}

/** Buscar en tu almacén, crear uno nuevo o no apuntar la línea. */
function Desplegable({
  f,
  proveedorId,
  alCerrar,
  alElegir,
  alCrear,
  alQuitar,
}: {
  readonly f: FilaDelAlbaran;
  readonly proveedorId: string;
  readonly alCerrar: () => void;
  readonly alElegir: (p: ProductoDeLaFila) => void;
  readonly alCrear: () => void;
  readonly alQuitar: () => void;
}) {
  const caja = useRef<HTMLDivElement>(null);
  const [texto, setTexto] = useState('');
  const buscando = texto.trim().length >= 2;
  const consulta = usarLectura<MisProductos>(
    'mis_productos',
    { texto: texto.trim(), limite: '8' },
    buscando,
  );

  // Se cierra al tocar fuera o con Escape, como cualquier desplegable.
  useEffect(() => {
    const fuera = (e: PointerEvent) => {
      if (caja.current !== null && !caja.current.contains(e.target as Node)) alCerrar();
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') alCerrar();
    };
    document.addEventListener('pointerdown', fuera);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', fuera);
      document.removeEventListener('keydown', escape);
    };
  }, [alCerrar]);

  const esSuyo = (p: ProductoEnLista) => (p.proveedorId === proveedorId ? 1 : 0);
  const encontrados = buscando
    ? [...(consulta.data?.productos ?? [])]
        .sort((a, b) => esSuyo(b) - esSuyo(a))
        .map(comoProductoDeLaFila)
    : f.producto === null
      ? []
      : [f.producto];

  return (
    <div
      ref={caja}
      role="dialog"
      aria-label="Elige el producto"
      className="absolute left-0 top-[calc(100%+6px)] z-20 w-full rounded-[18px] border border-borde-fuerte/60 bg-superficie p-[10px] [box-shadow:0_18px_40px_-18px_rgb(0_0_0/0.35)] md:w-[max(100%,330px)]"
    >
      <label className="flex min-h-[44px] items-center gap-e2 rounded-[12px] border border-borde-fuerte/60 px-e3">
        <IconoBuscar size={18} className="shrink-0 text-texto-tenue" />
        <input
          autoFocus
          aria-label="Busca en tu almacén"
          placeholder="Busca en tu almacén"
          value={texto}
          onChange={(e) => {
            setTexto(e.currentTarget.value);
          }}
          className="h-[42px] min-w-0 flex-1 bg-transparent text-cuerpo outline-none"
        />
      </label>
      <div className="my-[6px] flex flex-col">
        {buscando && consulta.isPending && <Cargando que="los productos" lineas={2} />}
        {buscando && !consulta.isPending && encontrados.length === 0 && (
          <p className="px-[10px] py-e2 text-secundario text-texto-suave">
            No hay ninguno que se parezca a «{texto.trim()}».
          </p>
        )}
        {encontrados.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => {
              alElegir(p);
            }}
            className="flex min-h-[44px] items-center gap-[10px] rounded-[12px] px-[10px] py-[9px] text-left hover:bg-fondo"
          >
            <span className="min-w-0 flex-1">
              <b className="block truncate font-semibold">{p.nombre}</b>
              <small className="block truncate text-[0.78125rem] text-texto-tenue">
                {p.formato ?? `Por ${p.unidadDeUso}`}
              </small>
            </span>
            {f.producto?.id === p.id && <IconoHecho size={18} className="shrink-0 text-bien" />}
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={alCrear}
        className="flex min-h-[44px] w-full items-center gap-[10px] rounded-b-[12px] border-t border-borde px-[10px] py-[9px] text-left font-semibold text-[color-mix(in_oklab,var(--color-naranja)_62%,var(--color-texto))] [[data-cocina=si]_&]:text-texto hover:bg-fondo"
      >
        <IconoAnadir size={18} />
        Crear un producto nuevo
      </button>
      <button
        type="button"
        onClick={alQuitar}
        className="flex min-h-[44px] w-full items-center gap-[10px] rounded-[12px] px-[10px] py-[9px] text-left font-semibold text-texto-suave hover:bg-fondo"
      >
        <IconoCerrar size={18} />
        No apuntar esta línea
      </button>
    </div>
  );
}

/** Un número escrito, que se guarda al dejar de escribir. */
function CajaDeNumero({
  etiqueta,
  valor,
  ancho,
  mal = false,
  alCambiar,
  alDejar,
}: {
  readonly etiqueta: string;
  readonly valor: string;
  readonly ancho: string;
  readonly mal?: boolean;
  readonly alCambiar?: (escrito: string) => void;
  readonly alDejar?: (escrito: string) => void;
}) {
  const [escrito, setEscrito] = useState(valor);
  const [antes, setAntes] = useState(valor);
  // Si lo cambia otra cosa (la unidad, «Usar…»), se ve lo nuevo.
  if (valor !== antes) {
    setAntes(valor);
    setEscrito(valor);
  }
  return (
    <input
      aria-label={etiqueta}
      inputMode="decimal"
      value={escrito}
      onChange={(e) => {
        setEscrito(e.currentTarget.value);
        alCambiar?.(e.currentTarget.value);
      }}
      onBlur={() => {
        if (escrito !== valor) alDejar?.(escrito);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
      }}
      className={clases(
        'h-[42px] rounded-[12px] border bg-superficie px-[10px] text-right font-semibold tabular-nums',
        ancho,
        mal ? 'border-atencion bg-atencion-suave' : 'border-borde-fuerte/60',
      )}
    />
  );
}

/** Cuánto llega, en qué, y cómo queda el almacén. */
function Cantidad({
  f,
  alCambiar,
}: {
  readonly f: FilaDelAlbaran;
  readonly alCambiar: (cambiar: (f: FilaDelAlbaran) => FilaDelAlbaran) => void;
}) {
  const p = f.producto;
  if (p === null) return null;
  const entra = cuantoEntra(f);
  const nombreDelPapel = f.unidadDelPapel.trim().toLowerCase() || 'unidad';
  return (
    // En un móvil de 320 px, cuánto llega ocupa la fila y el precio baja: nada se corta.
    <span className="order-3 flex min-w-0 flex-col gap-1 max-[359px]:col-span-2 md:order-none">
      {/* Si la unidad no cabe al lado del número, baja: una unidad cortada se confunde. */}
      <span className="flex flex-wrap gap-[6px]">
        <CajaDeNumero
          etiqueta={`Cuánto llega de ${p.nombre}`}
          valor={f.cuanto === null ? '' : enLetra(f.cuanto)}
          ancho="w-[68px]"
          alCambiar={(escrito) => {
            alCambiar((x) => conCuanto(x, numeroEscrito(escrito)));
          }}
        />
        {f.faltaCuantoTrae ? (
          <span className="inline-flex h-[42px] items-center rounded-[12px] border border-borde-fuerte/60 bg-fondo px-[10px] text-[0.84375rem] font-semibold">
            {nombreDelPapel}
          </span>
        ) : (
          <button
            type="button"
            aria-label={`Unidad de ${p.nombre}: ${f.unidad?.nombre ?? ''}${f.unidades.length > 1 ? '. Cambiar' : ''}`}
            disabled={f.unidades.length < 2}
            onClick={() => {
              alCambiar(laSiguienteUnidad);
            }}
            className="inline-flex h-[42px] max-w-full shrink-0 items-center gap-[6px] whitespace-nowrap rounded-[12px] border border-borde-fuerte/60 bg-fondo px-[10px] text-[0.84375rem] font-semibold disabled:cursor-default"
          >
            <span className="truncate">{f.unidad?.nombre}</span>
            {f.unidades.length > 1 && (
              <IconoCambiar size={15} className="shrink-0 text-texto-tenue" />
            )}
          </button>
        )}
      </span>
      {f.faltaCuantoTrae ? (
        <span>
          <small className="mb-1 block text-[0.78125rem] font-semibold text-atencion">
            ¿Cuántos {p.unidadDeUso} trae cada {nombreDelPapel}?
          </small>
          <span className="flex flex-wrap gap-[6px]">
            {f.puedeTraer.map((n) => (
              <ChipDeRespuesta
                key={n}
                alPulsar={() => {
                  alCambiar((x) => traeCadaUna(x, n));
                }}
              >
                {enLetra(n)} {p.unidadDeUso}
              </ChipDeRespuesta>
            ))}
            <ChipDeRespuesta
              alPulsar={() => {
                alCambiar(cuantoAMano);
              }}
            >
              Otro
            </ChipDeRespuesta>
          </span>
        </span>
      ) : (
        <small className="text-[0.78125rem] tabular-nums text-texto-tenue">
          {entra === null
            ? `Escribe cuánto ha llegado`
            : `Había ${enLetra(p.hay ?? 0)} → ${enLetra((p.hay ?? 0) + entra)} ${p.unidadDeUso}`}
        </small>
      )}
    </span>
  );
}

function ChipDeRespuesta({
  alPulsar,
  children,
}: {
  readonly alPulsar: () => void;
  readonly children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={alPulsar}
      className="min-h-[34px] rounded-redondo border border-borde-fuerte/60 bg-superficie px-[11px] text-[0.8125rem] font-semibold hover:bg-fondo"
    >
      {children}
    </button>
  );
}

/** El precio, por la unidad elegida y editable: una IA puede leer un 7 donde pone un 1. */
function ElPrecio({
  f,
  cuadra,
  alCambiar,
}: {
  readonly f: FilaDelAlbaran;
  readonly cuadra: number | null;
  readonly alCambiar: (cambiar: (f: FilaDelAlbaran) => FilaDelAlbaran) => void;
}) {
  const p = f.producto;
  if (p === null) return null;
  if (f.faltaCuantoTrae) {
    return (
      <span className="order-3 self-start text-right max-[359px]:col-span-2 md:order-none md:self-center">
        <b className="block font-semibold tabular-nums">
          {f.precioDelPapel === null
            ? '—'
            : `${enEuros(f.precioDelPapel)} €/${f.unidadDelPapel.toLowerCase() || 'ud'}`}
        </b>
        <small className="block text-[0.78125rem] text-texto-tenue">
          Por {p.unidadDeUso}, al saber el peso
        </small>
      </span>
    );
  }
  const va = comoVaElPrecio(f);
  return (
    <span className="order-3 flex flex-col items-end gap-1 self-start text-right max-[359px]:col-span-2 md:order-none md:self-center">
      <span className="inline-flex items-center justify-end gap-[6px]">
        <CajaDeNumero
          etiqueta={`Precio de ${p.nombre}`}
          valor={f.precio === null ? '' : enEuros(f.precio)}
          ancho="w-[84px]"
          mal={cuadra !== null}
          alDejar={(escrito) => {
            const euros = numeroEscrito(escrito);
            alCambiar((x) => ({
              ...x,
              precio: euros === null ? null : desdeEuros(euros),
              precioAMano: true,
            }));
          }}
        />
        <small className="text-[0.78125rem] text-texto-tenue">{porCada(f)}</small>
      </span>
      {cuadra !== null ? (
        <BotonRedondo
          chico
          onClick={() => {
            alCambiar((x) => ({ ...x, precio: cuadra, precioUsado: true }));
          }}
        >
          Usar {enEuros(cuadra)} €
        </BotonRedondo>
      ) : (
        <small className="text-[0.78125rem] tabular-nums text-texto-tenue">
          {f.precioUsado === true ? (
            'Cuadra con el papel'
          ) : f.nuevo || va.antes === null ? (
            'Nuevo'
          ) : Math.abs(va.cambio ?? 0) < 1 ? (
            'Igual que antes'
          ) : (
            <>
              Antes {enEuros(va.antes)} €{' '}
              <b className={(va.cambio ?? 0) > 0 ? 'text-mal' : 'text-bien'}>
                {(va.cambio ?? 0) > 0 ? '+' : '−'}
                {Math.abs(va.cambio ?? 0)} %
              </b>
            </>
          )}
        </small>
      )}
    </span>
  );
}
