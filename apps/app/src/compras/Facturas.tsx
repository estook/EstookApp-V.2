import { useState } from 'react';
import { puedeEditar } from '@estook/permisos';
import { Aviso, Cargando, EstadoVacio, clases } from '@estook/ui';
import { IconoDocumento } from '@estook/iconos';
import { usarAbiertoEnLaDireccion } from '../ganchos/usarAbiertoEnLaDireccion.ts';
import { usarLectura } from '../ganchos/usarLectura.ts';
import { FACTURAS, usarPorPasos } from '../ganchos/usarPorPasos.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import { comoSeLeeLaFecha } from '../almacen/contrato.ts';
import { Filtros } from './Comun.tsx';
import type { FacturaEnLista, MisFacturas, SinFacturaTodavia } from './contrato.ts';
import { Bloque, BotonRedondo, Fila, Filas, MosaicoDe, Opcion, Pastilla } from './piezas.tsx';
import { enEur } from './utilidades.ts';

type Filtro = 'todas' | 'no_cuadran' | 'falta_albaran';
const DE_CUANTAS = 50;

/**
 * Compras · Facturas (M7; 0199, apartados 22 y 25; la maqueta aprobada, 4).
 *
 * «Y algo que casi ningún programa hace: **la factura del proveedor se concilia con sus
 *  albaranes**, con las diferencias señaladas» (Manifiesto 12).
 *
 * Lo primero, adjuntarla. Debajo, **de quién falta** la factura y las que ya están, con lo que dice
 * cada una. Solo la ve quien ve precios de compra: una factura es dinero entero.
 */
export function Facturas() {
  const { permisos } = usarSesion();
  const { ir } = usarPorPasos(FACTURAS);
  const puedeAdjuntar = puedeEditar(permisos, 'dato.precio_de_compra');
  const [filtro, setFiltro] = useState<Filtro>('todas');
  const [limite, setLimite] = useState(DE_CUANTAS);
  const lista = usarLectura<MisFacturas>('mis_facturas', { vista: filtro, limite: String(limite) });
  const datos = lista.data;
  const esperan = datos?.esperan ?? [];
  const hoy = datos?.hoy ?? '';

  return (
    <div className="flex flex-col gap-[14px]">
      {puedeAdjuntar && (
        <Opcion
          principal
          mosaico={
            <MosaicoDe color="naranja">
              <IconoDocumento size={20} />
            </MosaicoDe>
          }
          titulo="Adjuntar factura"
          debajo="El PDF o una foto. Estook busca qué compras cubre."
          alPulsar={() => {
            ir({ adjuntar: 'papel' });
          }}
        />
      )}
      {lista.isError ? (
        <Aviso tono="mal" titulo="No se ha podido leer las facturas">
          Vuelve a intentarlo dentro de un momento.
        </Aviso>
      ) : (
        // Las columnas, al ancho que hay: un proveedor de nombre largo no ensancha la pantalla.
        <div
          className={clases(
            'grid grid-cols-[minmax(0,1fr)] items-start gap-[14px]',
            esperan.length > 0 && 'lg:grid-cols-2',
          )}
        >
          {esperan.length > 0 && (
            <Bloque titulo="Sin factura todavía" junto="sin IVA">
              <Filas>
                {esperan.map((e) => (
                  <li key={e.proveedorId}>
                    <Fila
                      mosaico={<MosaicoDe nombre={e.proveedor} />}
                      titulo={e.proveedor}
                      debajo={loQueEspera(e, hoy)}
                      {...(puedeAdjuntar
                        ? {
                            alPulsar: () => {
                              ir({ adjuntar: 'papel', de: e.proveedorId });
                            },
                          }
                        : {})}
                    >
                      <b className="shrink-0 text-cuerpo font-semibold tabular-nums">
                        {enEur(e.sumaCentimos)}
                      </b>
                    </Fila>
                  </li>
                ))}
              </Filas>
            </Bloque>
          )}

          <Bloque titulo="Tus facturas" junto="sin IVA">
            <div className="flex flex-col gap-[6px] pt-e1">
              <Filtros
                enUnaFila
                titulo="Qué facturas ver"
                puesto={filtro}
                alElegir={(valor) => {
                  setFiltro(valor);
                  setLimite(DE_CUANTAS);
                }}
                opciones={[
                  { valor: 'todas', texto: 'Todas' },
                  {
                    valor: 'no_cuadran',
                    texto: 'No cuadran',
                    cuantos: datos?.cuantos.noCuadran ?? 0,
                  },
                  {
                    valor: 'falta_albaran',
                    texto: 'Falta un albarán',
                    cuantos: datos?.cuantos.faltaAlbaran ?? 0,
                  },
                ]}
              />
              {lista.isPending ? (
                <Cargando que="las facturas" lineas={3} />
              ) : (datos?.facturas.length ?? 0) === 0 ? (
                <EstadoVacio
                  compacto
                  dibujo={filtro === 'todas' ? 'facturas' : 'todo-en-orden'}
                  acento="var(--color-app-almacen)"
                  titulo={
                    filtro === 'todas'
                      ? 'Todavía no hay ninguna factura'
                      : filtro === 'no_cuadran'
                        ? 'Todas cuadran'
                        : 'No falta ningún albarán'
                  }
                  frase={
                    filtro === 'todas'
                      ? 'Con ella, Estook te dice si te cobran lo que llegó.'
                      : 'Nada pendiente por aquí.'
                  }
                  sinAccionPorque={
                    puedeAdjuntar || filtro !== 'todas' ? '' : 'Tu acceso las ve, no las adjunta.'
                  }
                />
              ) : (
                <Filas>
                  {datos?.facturas.map((f) => (
                    <li key={f.id}>
                      <UnaDeLasFacturas f={f} />
                    </li>
                  ))}
                </Filas>
              )}
              {datos?.hayMas === true && (
                <div className="flex justify-center">
                  <BotonRedondo
                    tono="texto"
                    onClick={() => {
                      setLimite((antes) => antes + DE_CUANTAS);
                    }}
                  >
                    Ver más
                  </BotonRedondo>
                </div>
              )}
            </div>
          </Bloque>
        </div>
      )}
    </div>
  );
}

/** «5 compras · desde el 2 dic», «1 compra · de hoy». */
function loQueEspera(e: SinFacturaTodavia, hoy: string): string {
  const cuantas = [
    ...(e.compras > 0 ? [`${String(e.compras)} ${e.compras === 1 ? 'compra' : 'compras'}`] : []),
    ...(e.devoluciones > 0
      ? [`${String(e.devoluciones)} ${e.devoluciones === 1 ? 'devolución' : 'devoluciones'}`]
      : []),
  ].join(' y ');
  const una = e.compras + e.devoluciones === 1;
  const cuando =
    e.desde === hoy ? 'de hoy' : `${una ? 'del' : 'desde el'} ${comoSeLeeLaFecha(e.desde)}`;
  return `${cuantas} · ${cuando}`;
}

function UnaDeLasFacturas({ f }: { readonly f: FacturaEnLista }) {
  const factura = usarAbiertoEnLaDireccion('factura');
  const esAbono = f.tipo === 'abono';
  const estado = f.comoVa;
  return (
    <Fila
      mosaico={<MosaicoDe nombre={f.proveedor} />}
      titulo={f.proveedor}
      debajo={`${esAbono ? 'Abono' : 'Factura'} ${f.numero} · ${comoSeLeeLaFecha(f.fecha)}`}
      etiquetas={
        <>
          {estado !== undefined && (
            <Pastilla tono={estado.tono}>
              {/* En la lista, sin su número: al abrirla se dice cuál. */}
              {estado.como === 'falta_albaran'
                ? estado.frase.replace(/: el .*$/, '')
                : estado.frase}
            </Pastilla>
          )}
          {typeof f.reclamadaEn === 'string' && estado?.como !== 'resuelta' && (
            <Pastilla>Reclamada</Pastilla>
          )}
        </>
      }
      alPulsar={() => {
        factura.abrir(f.id);
      }}
    >
      <b className="shrink-0 text-cuerpo font-semibold tabular-nums">
        {enEur(esAbono ? -f.baseCentimos : f.baseCentimos)}
      </b>
    </Fila>
  );
}
