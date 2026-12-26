import { useState, type ReactNode } from 'react';
import { Aviso, Cargando, EstadoVacio, Segmentado, clases } from '@estook/ui';
import { IconoFlechaDerecha } from '@estook/iconos';
import { usarLectura } from '../ganchos/usarLectura.ts';
import { PRECIOS, usarPorPasos } from '../ganchos/usarPorPasos.ts';
import type { CompararPrecios } from './contrato.ts';
import { comoVaLoPactadoDicho } from './loPactado.ts';
import { Bloque, BotonRedondo, Fila, Filas, Pastilla } from './piezas.tsx';
import { enEurosRedondos } from './utilidades.ts';

/** Las primeras, que son las que más dinero mueven. El resto, si se piden. */
const DE_CUANTAS = 30;

const LISTAS = ['suben', 'bajan', 'ahorrar', 'pactados'] as const;
type Lista = (typeof LISTAS)[number];
const COMO_SE_LLAMA: Readonly<Record<Lista, string>> = {
  suben: 'Suben',
  bajan: 'Bajan',
  ahorrar: 'Dónde ahorrar',
  pactados: 'Pactados',
};

const VACIO: Readonly<Record<Lista, { readonly titulo: string; readonly frase: string }>> = {
  suben: {
    titulo: 'Nada ha subido este mes',
    frase: 'Al registrar una compra más cara, sale aquí con lo que cuesta al mes.',
  },
  bajan: {
    titulo: 'Nada ha bajado este mes',
    frase: 'Al registrar una compra más barata, sale aquí.',
  },
  ahorrar: {
    titulo: 'No hay nada más barato',
    frase: 'Se compara solo cuando dos proveedores tienen precio para el mismo producto.',
  },
  pactados: {
    titulo: 'No hay precios pactados',
    frase: 'Se pactan en la ficha de cada proveedor, en «Lo que te sirve».',
  },
};

/** Lo que va en una fila, sea de la lista que sea. */
interface UnaFila {
  readonly clave: string;
  readonly productoId: string;
  readonly producto: string;
  readonly lineas: readonly string[];
  readonly pastilla?: { readonly texto: string; readonly tono: 'bien' | 'mal' | 'neutro' };
  readonly alMes?: string | null;
}

/** «+39 €» o «−14 €». */
const conSigno = (c: number) => `${c < 0 ? '−' : '+'}${enEurosRedondos(c)}`;

function lasFilas(datos: CompararPrecios, lista: Lista): UnaFila[] {
  if (lista === 'suben' || lista === 'bajan') {
    return datos[lista].map((u) => ({
      clave: `${u.productoId}-${u.proveedorId}`,
      productoId: u.productoId,
      producto: u.producto,
      lineas: [u.proveedor, u.dePrecioAPrecio],
      pastilla: { texto: u.variacion, tono: lista === 'suben' ? 'mal' : 'bien' },
      alMes: u.alMesCentimos === null ? null : conSigno(u.alMesCentimos),
    }));
  }
  if (lista === 'ahorrar') {
    return datos.ahorrar.map((a) => ({
      clave: a.productoId,
      productoId: a.productoId,
      producto: a.producto,
      lineas: [`En ${a.mejor}, a ${a.mejorPorUnidad}`, `${a.actual}, ${a.actualPorUnidad}`],
      alMes:
        a.ahorroAlMesCentimos === null ? null : `${enEurosRedondos(a.ahorroAlMesCentimos)} menos`,
    }));
  }
  return datos.pactados.map((p) => ({
    clave: p.id,
    productoId: p.productoId,
    producto: p.producto,
    lineas: [p.proveedor, `Pactado a ${p.pactadoPorUnidad}`],
    pastilla: comoVaLoPactadoDicho(p),
  }));
}

/**
 * Compras · Precios (0199, apartado 26), como `docs/maquetas/compras-pedir-registrar-y-precios.html`.
 *
 * Qué sube, qué baja, dónde ahorrar y si te respetan lo pactado, **en euros al mes con lo que se
 * compra de verdad** y lo que más dinero mueve arriba. Cada fila abre la página del producto. La
 * lista que se mira va en la dirección: al volver del producto se está donde se estaba.
 */
export function Precios() {
  const { parametros, ir } = usarPorPasos(PRECIOS);
  const consulta = usarLectura<CompararPrecios>('comparar_precios');
  const [todas, setTodas] = useState(false);
  const lista = LISTAS.find((l) => l === parametros.get('ver')) ?? 'suben';

  if (consulta.isPending) {
    return (
      <div className="py-e6">
        <Cargando que="los precios" forma="lista" lineas={4} />
      </div>
    );
  }
  // Sin `resumen`, contesta todavía la API de antes: pasa unos minutos al actualizar Estook.
  const datos = consulta.data as (CompararPrecios & Partial<CompararPrecios>) | undefined;
  if (datos?.resumen === undefined) {
    return (
      <Aviso tono="mal" titulo="No se ha podido leer los precios">
        Vuelve a intentarlo dentro de un momento. Si sigue igual, avísanos.
      </Aviso>
    );
  }

  const { subidoAlMesCentimos: subido, ahorroAlMesCentimos: ahorro } = datos.resumen;
  const filas = lasFilas(datos, lista);
  const aLaVista = todas ? filas : filas.slice(0, DE_CUANTAS);

  return (
    <div className="flex flex-col gap-[14px]">
      <div className="grid grid-cols-2 gap-[10px]">
        <Cifra
          valor={subido === 0 ? '0 €' : conSigno(subido)}
          tono={subido === 0 ? 'neutro' : 'mal'}
        >
          al mes sin IVA, por lo que ha subido
        </Cifra>
        <Cifra valor={enEurosRedondos(ahorro)} tono={ahorro === 0 ? 'neutro' : 'bien'}>
          al mes sin IVA puedes ahorrar cambiando de proveedor
        </Cifra>
      </div>

      {/* En el móvil, las cuatro en una fila: cada una, lo que ocupa su nombre. */}
      <div className="max-lg:[&>div]:flex max-lg:[&_button]:flex-auto max-lg:[&_button]:px-[6px] max-lg:[&_button]:text-[0.8125rem]">
        <Segmentado
          etiqueta="Qué precios ver"
          valor={lista}
          opciones={LISTAS.map((valor) => ({ valor, texto: COMO_SE_LLAMA[valor] }))}
          alElegir={(valor) => {
            setTodas(false);
            ir({ ver: valor }, true);
          }}
        />
      </div>

      <Bloque>
        {filas.length === 0 ? (
          <EstadoVacio
            compacto
            dibujo="precios"
            acento="var(--color-app-almacen)"
            titulo={VACIO[lista].titulo}
            frase={VACIO[lista].frase}
            sinAccionPorque=""
          />
        ) : (
          <div className="-mt-[11px] flex flex-col gap-e3">
            <Filas>
              {aLaVista.map((f) => (
                <li key={f.clave}>
                  <Fila
                    titulo={f.producto}
                    debajo={f.lineas.map((linea) => (
                      <span key={linea} className="block">
                        {linea}
                      </span>
                    ))}
                    alPulsar={() => {
                      ir({ ver: lista, precio: f.productoId });
                    }}
                  >
                    <span className="flex shrink-0 flex-col items-end">
                      {f.pastilla !== undefined && (
                        <Pastilla tono={f.pastilla.tono}>{f.pastilla.texto}</Pastilla>
                      )}
                      {f.alMes !== undefined && f.alMes !== null && (
                        <>
                          <b className="mt-[3px] text-cuerpo font-semibold leading-snug tabular-nums">
                            {f.alMes}
                          </b>
                          <small className="text-secundario leading-snug text-texto-tenue">
                            al mes
                          </small>
                        </>
                      )}
                    </span>
                    <span aria-hidden className="shrink-0 text-texto-tenue">
                      <IconoFlechaDerecha size={17} />
                    </span>
                  </Fila>
                </li>
              ))}
            </Filas>
            {filas.length > aLaVista.length && (
              <BotonRedondo
                ancho
                onClick={() => {
                  setTodas(true);
                }}
              >
                Ver los {filas.length}
              </BotonRedondo>
            )}
          </div>
        )}
      </Bloque>
      {(lista === 'suben' || lista === 'bajan') && filas.length > 0 && (
        <p className="px-e1 text-secundario text-texto-tenue">
          Frente a hace un mes, y con lo que compras de cada uno.
        </p>
      )}
    </div>
  );
}

const COLOR = { neutro: '', mal: 'text-mal', bien: 'text-bien' } as const;

function Cifra({
  valor,
  tono,
  children,
}: {
  readonly valor: string;
  readonly tono: keyof typeof COLOR;
  readonly children: ReactNode;
}) {
  return (
    <div className="rounded-[18px] border border-borde bg-superficie p-[10px] lg:px-[14px] lg:py-e3">
      <b
        className={clases(
          'block text-[1.125rem] font-bold leading-[1.15] tabular-nums lg:text-[1.375rem]',
          COLOR[tono],
        )}
      >
        {valor}
      </b>
      <small className="block text-[0.75rem] leading-tight text-texto-tenue lg:text-secundario">
        {children}
      </small>
    </div>
  );
}
