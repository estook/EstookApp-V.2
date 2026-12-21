import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { puedeEditar } from '@estook/permisos';
import { Aviso, Cargando } from '@estook/ui';
import { usarAbiertoEnLaDireccion } from '../ganchos/usarAbiertoEnLaDireccion.ts';
import { usarLectura } from '../ganchos/usarLectura.ts';
import { usarQueHacer } from '../ganchos/usarQueHacer.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import { cuantosProductos, type ComprasDeHoy, type MisAlbaranes } from './contrato.ts';
import { Bloque, BotonRedondo, Fila, Filas, MosaicoDe, Pastilla, VerTodo } from './piezas.tsx';
import { UnaCompra } from './TodoLoComprado.tsx';
import { usarPorPasos } from '../ganchos/usarPorPasos.ts';

/** Cuántas de las últimas se ven aquí: las de estos días. El resto, en «Ver todo». */
const LAS_ULTIMAS = 5;

/**
 * Compras · Pedidos (M7; así desde la 0199).
 *
 * Lo que se abre cada mañana: **a quién toca pedir**, **qué llega** y lo último que se ha comprado.
 * Los dos botones —«Hacer un pedido» y «Registrar compra»— van arriba, en las tres pestañas
 * (`Compras.tsx`), y la lista entera de pedidos y compras, en «Ver todo».
 */
export function Pedidos({ alPedirA }: { readonly alPedirA: (proveedorId: string) => void }) {
  const { permisos } = usarSesion();
  const puedeTocar = puedeEditar(permisos, 'app.almacen');
  // Recibir lo pedido es registrar la compra: quien ve sus precios (0199, apartado 21).
  const puedeRecibir = puedeTocar && puedeEditar(permisos, 'dato.precio_de_compra');
  const [parametros, ponerParametros] = useSearchParams();
  const { ir } = usarPorPasos();
  const pedido = usarAbiertoEnLaDireccion('pedido');

  usarQueHacer('nuevo', () => {
    if (puedeTocar) alPedirA('');
  });

  // `?pedir=<proveedor>`: «Hacer el pedido» desde Hoy, desde el Panel o desde la
  // ficha del proveedor. Se abre una vez y se quita de la dirección, igual que
  // `?hacer=`, para que recargar no lo vuelva a abrir.
  const pedirA = parametros.get('pedir');
  useEffect(() => {
    if (pedirA === null) return;
    if (puedeTocar) alPedirA(pedirA);
    const limpios = new URLSearchParams(parametros);
    limpios.delete('pedir');
    ponerParametros(limpios, { replace: true });
    // Se dispara por lo que se pide, no por la identidad de las funciones.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pedirA]);

  const hoy = usarLectura<ComprasDeHoy>('compras_de_hoy');
  const ultimas = usarLectura<MisAlbaranes>('mis_albaranes', {
    vista: 'todos',
    limite: String(LAS_ULTIMAS),
  });

  const datos = hoy.data;
  if (hoy.isError) {
    return (
      <Aviso tono="mal" titulo="No he podido leer tus compras">
        Vuelve a intentarlo dentro de un momento. Si sigue igual, avísanos.
      </Aviso>
    );
  }
  if (datos === undefined) return <Cargando que="tus compras" lineas={5} />;

  const tocaPedir = datos.tocaPedir.filter((t) => !t.yaPedido);
  // El borrador de quien toca hoy sale con su hora límite: aquí, los demás.
  const yaSalen = new Set(tocaPedir.map((t) => t.borradorId));
  const borradores = datos.borradores.filter((b) => !yaSalen.has(b.pedidoId));
  const deHoy = datos.llegan.filter((l) => l.atrasado || l.llegaEl <= datos.hoy);
  const deManana = datos.llegan.filter((l) => !deHoy.includes(l));

  const loQueLlega = (cuales: ComprasDeHoy['llegan']) => (
    <Filas>
      {cuales.map((l) => (
        <li key={l.pedidoId}>
          <Fila
            mosaico={<MosaicoDe nombre={l.proveedor} />}
            titulo={l.proveedor}
            debajo={`Pedido ${String(l.numero)} · ${l.atrasado ? `era para ${l.llegaCuando}` : cuantosProductos(l.lineas)}`}
            {...(l.atrasado ? { etiquetas: <Pastilla tono="mal">Retrasado</Pastilla> } : {})}
            {...(puedeRecibir
              ? {}
              : {
                  alPulsar: () => {
                    pedido.abrir(l.pedidoId);
                  },
                })}
          >
            {puedeRecibir && (
              <BotonRedondo
                aria-label={`Recibir el pedido ${String(l.numero)} de ${l.proveedor}`}
                onClick={() => {
                  ir({ pedido: l.pedidoId, recibir: '1' });
                }}
              >
                Recibir
              </BotonRedondo>
            )}
          </Fila>
        </li>
      ))}
    </Filas>
  );

  return (
    <div className="flex flex-col gap-e4">
      <div className="grid items-stretch gap-e4 lg:grid-cols-2 [&>section]:min-w-0">
        <Bloque titulo="Toca pedir hoy">
          {tocaPedir.length === 0 && borradores.length === 0 ? (
            <p className="py-e2 text-cuerpo text-texto-suave">Hoy no toca pedir a nadie.</p>
          ) : (
            <Filas>
              {tocaPedir.map((t) => (
                <li key={t.proveedorId}>
                  <Fila
                    mosaico={<MosaicoDe nombre={t.proveedor} />}
                    titulo={t.proveedor}
                    debajo={[
                      ...(t.pedirAntesDe === null ? [] : [`Antes de las ${t.pedirAntesDe}`]),
                      `${t.pedirAntesDe === null ? 'Llega' : 'llega'} ${t.llegaCuando}`,
                    ].join(' · ')}
                    {...(t.borradorId !== null
                      ? { etiquetas: <Pastilla tono="atencion">Sin enviar</Pastilla> }
                      : t.productos === 0
                        ? { etiquetas: <Pastilla tono="bien">No te falta nada</Pastilla> }
                        : {})}
                  >
                    {puedeTocar && (
                      <BotonRedondo
                        aria-label={`${t.borradorId === null ? 'Pedir' : 'Abrir el pedido'} a ${t.proveedor}`}
                        onClick={() => {
                          if (t.borradorId === null) alPedirA(t.proveedorId);
                          else pedido.abrir(t.borradorId);
                        }}
                      >
                        {t.borradorId === null ? 'Pedir' : 'Abrir'}
                      </BotonRedondo>
                    )}
                  </Fila>
                </li>
              ))}
              {borradores.map((b) => (
                <li key={b.pedidoId}>
                  <Fila
                    mosaico={<MosaicoDe nombre={b.proveedor} />}
                    titulo={b.proveedor}
                    debajo={`${cuantosProductos(b.lineas)}${b.quienLoHizo === null ? '' : ` · lo preparó ${b.quienLoHizo}`}`}
                    etiquetas={<Pastilla tono="atencion">Sin enviar</Pastilla>}
                  >
                    <BotonRedondo
                      aria-label={`Abrir el pedido ${String(b.numero)} de ${b.proveedor}`}
                      onClick={() => {
                        pedido.abrir(b.pedidoId);
                      }}
                    >
                      Abrir
                    </BotonRedondo>
                  </Fila>
                </li>
              ))}
            </Filas>
          )}
        </Bloque>

        <Bloque titulo="Llega hoy">
          {deHoy.length > 0 ? (
            loQueLlega(deHoy)
          ) : (
            <p className="py-e2 text-cuerpo text-texto-suave">
              Hoy no esperas nada.
              {deManana.length === 0 &&
                datos.proximo !== undefined &&
                datos.proximo !== null &&
                ` Lo próximo, ${datos.proximo.proveedor}: ${datos.proximo.llegaCuando}.`}
            </p>
          )}
          {deManana.length > 0 && (
            <>
              <h3 className="mb-[6px] mt-e4 text-secundario font-semibold text-texto-suave">
                Mañana
              </h3>
              {loQueLlega(deManana)}
            </>
          )}
        </Bloque>
      </div>

      <Bloque
        titulo="Últimas compras"
        aLaDerecha={
          <VerTodo
            alPulsar={() => {
              ir({ ver: 'todo' });
            }}
          />
        }
      >
        {ultimas.isPending ? (
          <Cargando que="tus últimas compras" lineas={3} />
        ) : ultimas.isError ? (
          <p className="py-e2 text-cuerpo text-texto-suave">
            No las he podido leer. Vuelve a intentarlo dentro de un momento.
          </p>
        ) : ultimas.data.albaranes.length === 0 ? (
          <p className="py-e2 text-cuerpo text-texto-suave">
            Todavía no has registrado ninguna compra.
          </p>
        ) : (
          <Filas>
            {ultimas.data.albaranes.map((a) => (
              <li key={a.id}>
                <UnaCompra a={a} hoy={datos.hoy} conPrecios={ultimas.data.puedeVerPrecios} />
              </li>
            ))}
          </Filas>
        )}
      </Bloque>
    </div>
  );
}
