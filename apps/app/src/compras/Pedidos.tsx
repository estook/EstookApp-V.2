import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { puedeEditar } from '@estook/permisos';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { Aviso, Cargando, ErrorEnCristiano } from '@estook/ui';
import { usarLectura } from '../ganchos/usarLectura.ts';
import { EN_QUE_LOCAL, usarQueHacer } from '../ganchos/usarQueHacer.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import { cuantosProductos, type ComprasDeHoy, type MisAlbaranes } from './contrato.ts';
import { Bloque, BotonRedondo, Fila, Filas, MosaicoDe, Pastilla, VerTodo } from './piezas.tsx';
import { UnaCompra } from './TodoLoComprado.tsx';
import { usarPorPasos } from '../ganchos/usarPorPasos.ts';
import { usarPedirA } from '../ganchos/usarPedirA.ts';

/** Cuántas de las últimas se ven aquí: las de estos días. El resto, en «Ver todo». */
const LAS_ULTIMAS = 5;

type UnBorrador = ComprasDeHoy['borradores'][number];

/** «Marcos lo está rellenando», «Marcos ya lo ha rellenado». Nulo si no se le ha pedido a nadie. */
function quienLoRellena(b: UnBorrador | undefined): string | null {
  const ayuda = b?.rellena;
  if (ayuda === undefined || ayuda === null) return null;
  return `${ayuda.quien} ${ayuda.terminada ? 'ya lo ha rellenado' : 'lo está rellenando'}`;
}

/** Mientras alguien lo rellena no toca enviarlo: la etiqueta sale cuando ya se puede. */
function PorEnviar({ b }: { readonly b: UnBorrador | undefined }) {
  if (b?.rellena !== undefined && b.rellena !== null && !b.rellena.terminada) return null;
  return <Pastilla tono="atencion">Por enviar</Pastilla>;
}

/**
 * Compras · Pedidos (M7; así desde la 0199).
 *
 * Lo que se abre cada mañana: **a quién toca pedir**, **qué llega** y lo último que se ha comprado.
 * Los dos botones —«Hacer un pedido» y «Registrar compra»— van arriba, en las tres pestañas
 * (`Compras.tsx`), y la lista entera de pedidos y compras, en «Ver todo».
 */
export function Pedidos({ alElegirAQuien }: { readonly alElegirAQuien: () => void }) {
  const { permisos } = usarSesion();
  const puedeTocar = puedeEditar(permisos, 'app.almacen');
  // Recibir lo pedido es registrar la compra: quien ve sus precios (0199, apartado 21).
  const puedeRecibir = puedeTocar && puedeEditar(permisos, 'dato.precio_de_compra');
  const [parametros, ponerParametros] = useSearchParams();
  const { ir } = usarPorPasos();
  const pedirA = usarPedirA();
  /** El proveedor al que se le está abriendo su pedido. */
  const [abriendo, setAbriendo] = useState<string | null>(null);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);

  usarQueHacer('nuevo', () => {
    if (puedeTocar) alElegirAQuien();
  });

  async function pedir(proveedorId: string, porUnEnlace = false) {
    setAbriendo(proveedorId);
    setError(null);
    setError(await pedirA(proveedorId, { sustituye: porUnEnlace }));
    setAbriendo(null);
  }

  // `?pedir=<proveedor>`: «Hacer el pedido» desde Hoy, desde el Panel o desde la
  // ficha del proveedor. Abre su pedido, y el enlace no se queda en el historial: al
  // volver se está donde se estaba.
  const desdeFuera = parametros.get('pedir');
  // Un aviso del móvil de otro local (0199): primero se va a ese local, y entonces se abre.
  const cambiandoDeLocal = parametros.has(EN_QUE_LOCAL);
  useEffect(() => {
    if (desdeFuera === null || cambiandoDeLocal) return;
    if (puedeTocar && desdeFuera !== '') {
      void pedir(desdeFuera, true);
      return;
    }
    const limpios = new URLSearchParams(parametros);
    limpios.delete('pedir');
    ponerParametros(limpios, { replace: true });
    if (puedeTocar) alElegirAQuien();
    // Se dispara por lo que se pide, no por la identidad de las funciones.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [desdeFuera, cambiandoDeLocal]);

  const hoy = usarLectura<ComprasDeHoy>('compras_de_hoy');
  const ultimas = usarLectura<MisAlbaranes>('mis_albaranes', {
    vista: 'todos',
    limite: String(LAS_ULTIMAS),
  });

  const datos = hoy.data;
  if (hoy.isError) {
    return (
      <Aviso tono="mal" titulo="No se ha podido leer tus compras">
        Vuelve a intentarlo dentro de un momento. Si sigue igual, avísanos.
      </Aviso>
    );
  }
  if (datos === undefined || (desdeFuera !== null && error === null)) {
    return <Cargando que={desdeFuera === null ? 'tus compras' : 'el pedido'} lineas={5} />;
  }

  const tocaPedir = datos.tocaPedir.filter((t) => !t.yaPedido);
  // El borrador de quien toca hoy sale con su hora límite: aquí, los demás.
  const yaSalen = new Set(tocaPedir.map((t) => t.borradorId));
  const borradores = datos.borradores.filter((b) => !yaSalen.has(b.pedidoId));
  const abrir = (pedidoId: string) => {
    ir({ pedido: pedidoId });
  };
  const deHoy = datos.llegan.filter((l) => l.atrasado || l.llegaEl <= datos.hoy);
  const deManana = datos.llegan.filter((l) => !deHoy.includes(l));

  const loQueLlega = (cuales: ComprasDeHoy['llegan'], esHoy: boolean) => (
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
                    abrir(l.pedidoId);
                  },
                })}
          >
            {puedeRecibir && !esHoy && (
              <BotonRedondo
                aria-label={`Ver el pedido ${String(l.numero)} de ${l.proveedor}`}
                onClick={() => {
                  abrir(l.pedidoId);
                }}
              >
                Ver
              </BotonRedondo>
            )}
            {puedeRecibir && esHoy && (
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
      {error !== null && <ErrorEnCristiano error={error} />}
      <div className="grid items-stretch gap-e4 lg:grid-cols-2 [&>section]:min-w-0">
        <Bloque titulo="Toca pedir hoy">
          {tocaPedir.length === 0 && borradores.length === 0 ? (
            <p className="py-e2 text-cuerpo text-texto-suave">Hoy no toca pedir a nadie.</p>
          ) : (
            <Filas>
              {tocaPedir.map((t) => {
                const suyo = datos.borradores.find((b) => b.pedidoId === t.borradorId);
                const cuando = [
                  ...(t.pedirAntesDe === null ? [] : [`Antes de las ${t.pedirAntesDe}`]),
                  `${t.pedirAntesDe === null ? 'Llega' : 'llega'} ${t.llegaCuando}`,
                ].join(' · ');
                return (
                  <li key={t.proveedorId}>
                    <Fila
                      mosaico={<MosaicoDe nombre={t.proveedor} />}
                      titulo={t.proveedor}
                      debajo={quienLoRellena(suyo) ?? cuando}
                      {...(t.borradorId !== null
                        ? { etiquetas: <PorEnviar b={suyo} /> }
                        : t.productos === 0
                          ? { etiquetas: <Pastilla tono="bien">No te falta nada</Pastilla> }
                          : {})}
                    >
                      {puedeTocar && (
                        <BotonRedondo
                          aria-label={
                            t.borradorId === null
                              ? `Pedir a ${t.proveedor}`
                              : `Seguir el pedido a ${t.proveedor}`
                          }
                          disabled={abriendo !== null}
                          cargando={abriendo === t.proveedorId}
                          onClick={() => {
                            if (t.borradorId === null) void pedir(t.proveedorId);
                            else abrir(t.borradorId);
                          }}
                        >
                          {t.borradorId === null ? 'Pedir' : 'Seguir'}
                        </BotonRedondo>
                      )}
                    </Fila>
                  </li>
                );
              })}
              {borradores.map((b) => (
                <li key={b.pedidoId}>
                  <Fila
                    mosaico={<MosaicoDe nombre={b.proveedor} />}
                    titulo={b.proveedor}
                    debajo={
                      quienLoRellena(b) ??
                      `${cuantosProductos(b.lineas)}${b.quienLoHizo === null ? '' : ` · lo empezó ${b.quienLoHizo}`}`
                    }
                    etiquetas={<PorEnviar b={b} />}
                  >
                    <BotonRedondo
                      aria-label={`Seguir el pedido ${String(b.numero)} a ${b.proveedor}`}
                      onClick={() => {
                        abrir(b.pedidoId);
                      }}
                    >
                      Seguir
                    </BotonRedondo>
                  </Fila>
                </li>
              ))}
            </Filas>
          )}
        </Bloque>

        <Bloque titulo="Llega hoy">
          {deHoy.length > 0 ? (
            loQueLlega(deHoy, true)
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
              {loQueLlega(deManana, false)}
            </>
          )}
        </Bloque>
      </div>

      <Bloque
        titulo="Últimas compras"
        {...(ultimas.data?.puedeVerPrecios === true ? { junto: 'sin IVA' } : {})}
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
