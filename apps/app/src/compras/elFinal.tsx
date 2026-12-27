import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { NOMBRE_DE_LA_INCIDENCIA } from '@estook/dominio';
import { Aviso, ErrorEnCristiano } from '@estook/ui';
import { IconoDinero, IconoDocumento, IconoHecho, IconoReparto } from '@estook/iconos';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { RevisionDelGenero } from '../appcc/RevisionDelGenero.tsx';
import type { AlbaranYaRegistrado } from '../fogon/contrato.ts';
import { usarRefrescarCompras } from '../ganchos/usarRefrescarCompras.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import { comoSeLeeLaFecha } from '../almacen/contrato.ts';
import { cuantosProductos, type LoRecibido, type PapelDeCompra } from './contrato.ts';
import {
  Bloque,
  BotonRedondo,
  Fila,
  Filas,
  MosaicoDe,
  Opcion,
  Pagina,
  Pastilla,
} from './piezas.tsx';
import { FACTURAS, PRECIOS, usarPorPasos } from '../ganchos/usarPorPasos.ts';

/** Ya está apuntada: se enseña, y seguir lo decide una persona (0199, apartados 15 y 20). */
export function YaRegistrada({
  donde,
  proveedor,
  ya,
  ocupado = false,
  alVolver,
  alSeguir,
}: {
  readonly donde: string;
  readonly proveedor: string;
  readonly ya: AlbaranYaRegistrado;
  readonly ocupado?: boolean;
  readonly alVolver: () => void;
  readonly alSeguir: () => void;
}) {
  const { ir } = usarPorPasos();
  return (
    <Pagina donde={donde} alVolver={alVolver} titulo="No la apunto otra vez">
      <Aviso tono="atencion" titulo="Esta compra ya está registrada">
        {proveedor}
        {ya.numero === '' ? ', con los mismos productos' : ` · ${ya.numero}`} ·{' '}
        {ya.quien === null ? 'registrada' : `la registró ${ya.quien}`} ·{' '}
        {comoSeLeeLaFecha(ya.fecha)}
      </Aviso>
      <p className="text-cuerpo text-texto-suave">
        Si entrara dos veces, tu almacén diría que tienes el doble.
      </p>
      <BotonRedondo
        tono="principal"
        ancho
        onClick={() => {
          ir({ albaran: ya.id });
        }}
      >
        Ver la que ya está
      </BotonRedondo>
      <BotonRedondo ancho cargando={ocupado} onClick={alSeguir}>
        Es otra, seguir
      </BotonRedondo>
    </Pagina>
  );
}

/** Registrada: qué ha pasado con los precios, qué no ha cuadrado y qué faltó. */
export function Registrada({
  donde,
  recibido,
  proveedorId,
  papel = 'albaran',
  loQueFalto = [],
}: {
  readonly donde: string;
  readonly recibido: LoRecibido;
  readonly proveedorId: string;
  /** Con qué papel ha venido: un tique no espera factura. */
  readonly papel?: PapelDeCompra;
  readonly loQueFalto?: readonly { readonly productoId: string; readonly cantidad: number }[];
}) {
  const navegar = useNavigate();
  const { ir } = usarPorPasos();
  const { cliente } = usarSesion();
  const refrescar = usarRefrescarCompras();
  const [pidiendo, setPidiendo] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);

  const precios = recibido.precios ?? [];
  const subidas = precios.filter((p) => p.frase.startsWith('Ha subido'));
  const bajadas = precios.filter((p) => p.frase.startsWith('Ha bajado'));
  const incidencias = recibido.incidencias;

  async function pedirLoQueFalto() {
    setPidiendo(true);
    const respuesta = await cliente.ejecutar<{ pedidoId: string }>('crear_pedido', {
      proveedor_id: proveedorId,
      lineas: loQueFalto.map((f) => ({ producto_id: f.productoId, cantidad: f.cantidad })),
    });
    setPidiendo(false);
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    await refrescar();
    ir({ pedido: respuesta.datos.pedidoId }, true);
  }

  const losPrecios = (cuales: typeof precios, como: 'subido' | 'bajado') => {
    const primero = cuales[0];
    if (primero === undefined) return null;
    const frase = primero.frase.charAt(0).toLowerCase() + primero.frase.slice(1);
    return (
      <Opcion
        mosaico={
          <MosaicoDe color={como === 'subido' ? 'rojo' : 'verde'}>
            <IconoDinero size={20} />
          </MosaicoDe>
        }
        titulo={
          cuales.length === 1
            ? `1 producto ha ${como}`
            : `${String(cuales.length)} productos han ${como}`
        }
        debajo={`${primero.producto}: ${frase} Míralo en Precios.`}
        alPulsar={() => {
          void navegar(`${PRECIOS}?ver=${como === 'subido' ? 'suben' : 'bajan'}`);
        }}
      />
    );
  };

  return (
    <Pagina
      donde={donde}
      alVolver={null}
      sello={<Sello />}
      titulo="Compra registrada"
      guia="Tu almacén ya está al día."
    >
      {error !== null && <ErrorEnCristiano error={error} />}
      {losPrecios(subidas, 'subido')}
      {losPrecios(bajadas, 'bajado')}

      {(recibido.avisos ?? []).map((aviso) => (
        <Aviso key={aviso} tono="atencion" titulo="Por encima de lo pactado">
          {aviso}
        </Aviso>
      ))}

      {incidencias.length > 0 && (
        <Bloque titulo="Lo que no ha cuadrado">
          <Filas>
            {incidencias.map((i) => (
              <li key={i.producto}>
                <Fila titulo={i.producto}>
                  <span className="flex flex-wrap justify-end gap-e1">
                    {i.incidencias.map((cual) => (
                      <Pastilla
                        key={cual}
                        tono={cual === 'sobra' || cual === 'no_pedido' ? 'neutro' : 'atencion'}
                      >
                        {NOMBRE_DE_LA_INCIDENCIA[cual]}
                      </Pastilla>
                    ))}
                  </span>
                </Fila>
              </li>
            ))}
          </Filas>
        </Bloque>
      )}

      {loQueFalto.length > 0 && (
        <Opcion
          mosaico={
            <MosaicoDe color="naranja">
              <IconoReparto size={20} />
            </MosaicoDe>
          }
          titulo="Pedir lo que faltó"
          debajo={`${cuantosProductos(loQueFalto.length)}, en un pedido nuevo.`}
          ocupada={pidiendo}
          alPulsar={() => {
            void pedirLoQueFalto();
          }}
        />
      )}

      <RevisionDelGenero albaranId={recibido.albaranId} />

      {/* Su factura: ya está, o se adjunta cuando llegue. Sin precios no se dice nada de ella. */}
      {recibido.factura?.como === 'guardada' ? (
        <Aviso tono="bien" titulo="Su factura ya está guardada">
          La has registrado con ella. Está en Facturas, 6 años.
        </Aviso>
      ) : recibido.factura?.como === 'unida' ? (
        <Opcion
          mosaico={
            <MosaicoDe color="verde">
              <IconoHecho size={20} />
            </MosaicoDe>
          }
          titulo={`Unida a la factura ${recibido.factura.numero}`}
          debajo="La estaba esperando. Mira si ahora cuadra."
          alPulsar={() => {
            void navegar(`${FACTURAS}?factura=${recibido.factura?.id ?? ''}`);
          }}
        />
      ) : (
        papel === 'albaran' &&
        recibido.totalCentimos !== undefined && (
          <Opcion
            mosaico={
              <MosaicoDe color="azul">
                <IconoDocumento size={20} />
              </MosaicoDe>
            }
            titulo="Adjuntar su factura"
            debajo="Si ya la tienes. Si no, cuando te la manden."
            alPulsar={() => {
              void navegar(
                `${FACTURAS}?adjuntar=papel&de=${proveedorId}&compra=${recibido.albaranId}`,
              );
            }}
          />
        )
      )}

      <div className="mt-e2 flex flex-col items-center gap-e2">
        <BotonRedondo
          tono="principal"
          onClick={() => {
            ir({}, true);
          }}
        >
          Hecho
        </BotonRedondo>
        <span className="flex flex-wrap justify-center">
          <BotonRedondo
            tono="texto"
            onClick={() => {
              ir({ registrar: 'que' }, true);
            }}
          >
            Registrar otra
          </BotonRedondo>
          <BotonRedondo
            tono="texto"
            onClick={() => {
              ir({ albaran: recibido.albaranId }, true);
            }}
          >
            Ver la compra
          </BotonRedondo>
        </span>
      </div>
    </Pagina>
  );
}

/** El tic verde, grande. */
export function Sello() {
  return (
    <span
      aria-hidden
      className="grid size-[74px] place-items-center rounded-[24px] text-white shadow-[0_18px_34px_-16px_rgb(24_118_72/0.9)]"
      style={{ background: 'linear-gradient(145deg, #47b87c, #187648)' }}
    >
      <IconoHecho size={34} />
    </span>
  );
}
