import { useState } from 'react';
import { puedeEditar } from '@estook/permisos';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { Aviso, Cargando, ErrorEnCristiano } from '@estook/ui';
import { IconoAdelante, IconoFlechaAbajo } from '@estook/iconos';
import { comoSeLeeLaFecha } from '../almacen/contrato.ts';
import { comoPorcentaje } from '../escandallos/contrato.ts';
import { usarLectura } from '../ganchos/usarLectura.ts';
import { usarPedirA } from '../ganchos/usarPedirA.ts';
import { PRECIOS, usarPorPasos } from '../ganchos/usarPorPasos.ts';
import { usarRefrescarCompras } from '../ganchos/usarRefrescarCompras.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import type { UnoPactado, UnPrecioDeCompra } from './contrato.ts';
import { GraficaDelPrecio } from './GraficaDelPrecio.tsx';
import { hayHistoria } from './graficaDelPrecio.ts';
import { comoVaLoPactadoDicho } from './loPactado.ts';
import { Bloque, BotonRedondo, Fila, Filas, Pagina, Pastilla } from './piezas.tsx';
import { enEur, enEurosRedondos } from './utilidades.ts';

/** Los platos que se enseñan de entrada: los que más lo notan. */
const PLATOS_A_LA_VISTA = 6;

/**
 * Un producto en Precios (0199, apartado 26): lo que te ha cobrado cada proveedor en seis meses,
 * quién lo deja más barato, con su «Pedirle», y cuánto lo notan los platos que lo llevan.
 */
export function UnPrecio({ productoId }: { readonly productoId: string }) {
  const { parametros, volver } = usarPorPasos(PRECIOS);
  const ficha = usarLectura<UnPrecioDeCompra>('un_precio_de_compra', { producto_id: productoId });
  const ver = parametros.get('ver');
  const atras = () => {
    volver(ver === null ? {} : { ver });
  };

  if (ficha.data === undefined) {
    return (
      <Pagina donde="Precios" alVolver={atras} ancha titulo="Un producto">
        {ficha.isError ? (
          <Aviso tono="mal" titulo="No se ha podido leer este precio">
            Puede que el producto esté desactivado. Si no es eso, vuelve a intentarlo dentro de un
            momento.
          </Aviso>
        ) : (
          <Cargando que="su precio" lineas={5} />
        )}
      </Pagina>
    );
  }
  return <LaFicha datos={ficha.data} alVolver={atras} />;
}

function LaFicha({
  datos,
  alVolver,
}: {
  readonly datos: UnPrecioDeCompra;
  readonly alVolver: () => void;
}) {
  const { actual, grafica } = datos;
  const dibujables = grafica.lineas.filter((l) => l.euros.some((v) => v !== null));
  return (
    <Pagina
      donde="Precios"
      alVolver={alVolver}
      ancha
      titulo={datos.producto.nombre}
      guia={
        actual === null
          ? 'Todavía sin precio de compra.'
          : `${actual.proveedor} · ${actual.costePorUnidad} sin IVA`
      }
      {...(actual === null || actual.variacion === null
        ? {}
        : {
            aLaDerecha: (
              <Pastilla tono={actual.sube ? 'mal' : 'bien'}>{actual.variacion} en un mes</Pastilla>
            ),
          })}
    >
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-[14px] lg:grid-cols-2">
        <Bloque titulo="Lo que te han cobrado" junto={`€/${grafica.unidad} sin IVA, seis meses`}>
          {hayHistoria(dibujables) ? (
            <GraficaDelPrecio
              producto={datos.producto.nombre}
              unidad={grafica.unidad}
              meses={grafica.meses}
              lineas={dibujables}
            />
          ) : (
            <p className="py-e2 text-secundario text-texto-suave">
              {datos.historia.length === 0
                ? 'Nadie te lo ha cobrado todavía.'
                : 'Con la compra del mes que viene empieza su gráfica.'}
            </p>
          )}
          {datos.historia.length > 0 && <CadaPrecio historia={datos.historia} />}
        </Bloque>

        <div className="flex min-w-0 flex-col gap-[14px]">
          <MasBarato datos={datos} />
          {datos.pactados.length > 0 && <LoPactado pactados={datos.pactados} />}
          {datos.platos !== null && <LosPlatos platos={datos.platos} />}
        </div>
      </div>
    </Pagina>
  );
}

/** Los números de la gráfica, escritos: con qué caja, y desde qué día. */
function CadaPrecio({ historia }: { readonly historia: UnPrecioDeCompra['historia'] }) {
  return (
    <details className="group mt-e2 border-t border-borde pt-e1">
      <summary className="-mb-e2 flex min-h-toque cursor-pointer list-none items-center justify-between text-secundario font-semibold text-texto-suave hover:text-texto [&::-webkit-details-marker]:hidden">
        Cada precio
        <IconoFlechaAbajo
          size={18}
          className="transition-transform duration-[--rapido] group-open:rotate-180"
        />
      </summary>
      <div className="pt-e2">
        <Filas>
          {historia.map((h) => (
            <li key={`${h.desde}-${h.proveedor}-${String(h.precioCentimos)}`}>
              <Fila
                titulo={h.proveedor}
                debajo={`Desde el ${comoSeLeeLaFecha(h.desde)} · ${enEur(h.precioCentimos)}${h.formato === null ? '' : `, ${h.formato.toLowerCase()}`}`}
              >
                <b className="shrink-0 text-cuerpo font-semibold tabular-nums">
                  {h.costePorUnidad}
                </b>
              </Fila>
            </li>
          ))}
        </Filas>
      </div>
    </details>
  );
}

/** Quién lo deja más barato que a quien se le compra, y pedírselo. */
function MasBarato({ datos }: { readonly datos: UnPrecioDeCompra }) {
  const { permisos } = usarSesion();
  const pedirA = usarPedirA();
  const [pidiendo, setPidiendo] = useState<string | null>(null);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const puedePedir = puedeEditar(permisos, 'accion.enviar_pedidos');
  const { actual, masBaratos, cuantosLoVenden } = datos;

  return (
    <Bloque titulo="Más barato" junto="sin IVA">
      {error !== null && <ErrorEnCristiano error={error} />}
      {masBaratos.length === 0 ? (
        <p className="pb-e1 text-secundario text-texto-suave">
          {actual === null || cuantosLoVenden === 0
            ? 'Cuando un proveedor te lo venda, se compara solo.'
            : cuantosLoVenden === 1
              ? `Solo tienes precio de ${actual.proveedor}. Si otro te da uno, ponlo en su ficha y se compara solo.`
              : 'Nadie te lo deja más barato con un precio de los últimos seis meses.'}
        </p>
      ) : (
        <Filas>
          {masBaratos.map((m) => (
            <li key={m.proveedorId}>
              <Fila
                titulo={m.proveedor}
                debajo={
                  m.ahorroAlMesCentimos === null
                    ? m.costePorUnidad
                    : `${m.costePorUnidad} · ${enEurosRedondos(m.ahorroAlMesCentimos)} menos al mes`
                }
              >
                {puedePedir && (
                  <BotonRedondo
                    chico
                    cargando={pidiendo === m.proveedorId}
                    disabled={pidiendo !== null}
                    aria-label={`Pedirle a ${m.proveedor}`}
                    onClick={() => {
                      setPidiendo(m.proveedorId);
                      setError(null);
                      void pedirA(m.proveedorId, {
                        conEste: { productoId: datos.producto.id, cantidad: datos.paraPedir },
                      }).then((fallo) => {
                        setPidiendo(null);
                        setError(fallo);
                      });
                    }}
                  >
                    Pedirle
                  </BotonRedondo>
                )}
              </Fila>
            </li>
          ))}
        </Filas>
      )}
    </Bloque>
  );
}

/** Lo que se pactó, si lo respetan, y dejar de pactarlo. */
function LoPactado({ pactados }: { readonly pactados: readonly UnoPactado[] }) {
  const { cliente, permisos } = usarSesion();
  const refrescar = usarRefrescarCompras();
  const [quitando, setQuitando] = useState<string | null>(null);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);

  async function quitar(id: string) {
    setQuitando(id);
    setError(null);
    const respuesta = await cliente.ejecutar('dejar_de_pactar', { pactado_id: id });
    if (respuesta.ok) await refrescar();
    else setError(respuesta.error);
    setQuitando(null);
  }

  return (
    <Bloque titulo="Pactado" junto="sin IVA">
      {error !== null && <ErrorEnCristiano error={error} />}
      <Filas>
        {pactados.map((p) => {
          const pastilla = comoVaLoPactadoDicho(p);
          return (
            <li key={p.id}>
              <Fila
                titulo={p.proveedor}
                debajo={`A ${p.pactadoPorUnidad}${p.hasta === null ? '' : `, hasta el ${comoSeLeeLaFecha(p.hasta)}`}`}
                etiquetas={<Pastilla tono={pastilla.tono}>{pastilla.texto}</Pastilla>}
              >
                {puedeEditar(permisos, 'dato.precio_de_compra') && (
                  <BotonRedondo
                    chico
                    tono="texto"
                    cargando={quitando === p.id}
                    onClick={() => {
                      void quitar(p.id);
                    }}
                  >
                    Quitar lo pactado
                  </BotonRedondo>
                )}
              </Fila>
            </li>
          );
        })}
      </Filas>
    </Bloque>
  );
}

/** Lo que cuesta de cada venta cada plato, con el precio de hace un mes y con el de hoy. */
function LosPlatos({ platos }: { readonly platos: NonNullable<UnPrecioDeCompra['platos']> }) {
  const [todos, setTodos] = useState(false);
  const aLaVista = todos ? platos : platos.slice(0, PLATOS_A_LA_VISTA);
  return (
    <Bloque
      titulo="Platos que lo llevan"
      {...(platos.length === 0 ? {} : { junto: 'lo que cuesta de cada venta' })}
    >
      {platos.length === 0 ? (
        <p className="pb-e1 text-secundario text-texto-suave">
          Ningún plato lo lleva en su escandallo.
        </p>
      ) : (
        <Filas>
          {aLaVista.map((p) => (
            <li key={p.id}>
              <Fila titulo={p.nombre}>
                <span className="flex shrink-0 items-center gap-e2 text-cuerpo tabular-nums">
                  {p.antes !== null && p.ahora !== null && seNota(p.antes, p.ahora) && (
                    <>
                      <span className="text-texto-tenue">{comoPorcentaje(p.antes)}</span>
                      <IconoAdelante size={16} className="text-texto-tenue" />
                    </>
                  )}
                  <b className="font-semibold">
                    {p.ahora === null ? 'Sin calcular' : comoPorcentaje(p.ahora)}
                  </b>
                </span>
              </Fila>
            </li>
          ))}
        </Filas>
      )}
      {platos.length > aLaVista.length && (
        <div className="pt-e2">
          <BotonRedondo
            ancho
            onClick={() => {
              setTodos(true);
            }}
          >
            Ver los {platos.length}
          </BotonRedondo>
        </div>
      )}
    </Bloque>
  );
}

/** Si al escribirlos son distintos: «28 % → 28 %» no dice nada. */
const seNota = (antes: number, ahora: number) => comoPorcentaje(antes) !== comoPorcentaje(ahora);
