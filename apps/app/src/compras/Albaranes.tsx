import { useState } from 'react';
import { NOMBRE_DE_LA_INCIDENCIA, centimos } from '@estook/dominio';
import { puedeEditar } from '@estook/permisos';
import {
  Aviso,
  Boton,
  Botones,
  Campo,
  CampoMoneda,
  Cargando,
  ErrorEnCristiano,
  Etiqueta,
  Hoja,
  PanelLateral,
} from '@estook/ui';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { usarAbiertoEnLaDireccion } from '../ganchos/usarAbiertoEnLaDireccion.ts';
import { usarPorPasos } from '../ganchos/usarPorPasos.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import { usarLectura } from '../ganchos/usarLectura.ts';
import { usarRefrescarCompras } from '../ganchos/usarRefrescarCompras.ts';
import { comoDinero, comoSeLeeLaFecha } from '../almacen/contrato.ts';
import { Cuantos, Dato } from './Comun.tsx';
import {
  NOMBRE_DEL_PAPEL,
  comoSeLeeElInstante,
  cuantosProductos,
  loQueLlego,
  type LineaDelAlbaran,
  type UnAlbaran,
} from './contrato.ts';

/**
 * Un albarán: qué llegó de cada cosa, contra lo que se pidió.
 *
 * Y el botón de devolver, que es donde se busca cuando al día siguiente se abre
 * una caja y el tomate está podrido: el albarán de ayer.
 */
export function FichaDeAlbaran({
  albaranId,
  alCerrar,
}: {
  readonly albaranId: string;
  readonly alCerrar: () => void;
}) {
  const { ir } = usarPorPasos();
  const factura = usarAbiertoEnLaDireccion('factura');
  const albaran = usarAbiertoEnLaDireccion('albaran');
  const consulta = usarLectura<UnAlbaran>('un_albaran', { albaran_id: albaranId });
  const [devolviendo, setDevolviendo] = useState(false);

  const datos = consulta.data;

  if (datos === undefined) {
    return (
      <PanelLateral abierta alCerrar={alCerrar} titulo="Albarán">
        {consulta.isError ? (
          <Aviso tono="mal" titulo="No he podido abrir este albarán">
            Puede que sea de otro local.
          </Aviso>
        ) : (
          <Cargando que="el albarán" lineas={4} />
        )}
      </PanelLateral>
    );
  }

  const a = datos.albaran;
  const esDevolucion = a.tipo === 'devolucion';
  const titulo = esDevolucion
    ? `Devolución a ${a.proveedor}`
    : `${NOMBRE_DEL_PAPEL[a.papel ?? 'albaran']} de ${a.proveedor}`;

  return (
    <PanelLateral abierta alCerrar={alCerrar} titulo={titulo}>
      <div className="flex flex-col gap-e4 pt-e3">
        <div className="flex flex-wrap gap-e2">
          {esDevolucion && <Etiqueta tono="info">devolución</Etiqueta>}
          {a.conIncidencias && <Etiqueta tono="atencion">con incidencias</Etiqueta>}
        </div>

        <dl className="flex flex-col">
          <Dato que="Número">{a.numero ?? 'Sin número'}</Dato>
          <Dato que="Fecha">{comoSeLeeLaFecha(a.fecha)}</Dato>
          <Dato que={esDevolucion ? 'Lo apuntó' : 'Lo recibió'}>
            {a.quienLoRecibio ?? 'Alguien que ya no está'}
            <span className="font-normal text-texto-suave">
              {' '}
              · {comoSeLeeElInstante(a.recibidoEn)}
            </span>
          </Dato>
          {a.pedidoId !== null && (
            <Dato que="Pedido">
              <button
                type="button"
                className="underline decoration-borde-fuerte underline-offset-2 hover:decoration-texto"
                onClick={() => {
                  if (a.pedidoId !== null) ir({ pedido: a.pedidoId });
                }}
              >
                Nº {a.numeroDePedido ?? ''}
              </button>
            </Dato>
          )}
          {/* Un tique no espera factura: solo se dice si la tiene. */}
          {datos.puedeVerPrecios && (a.papel !== 'tique' || a.facturaId !== null) && (
            <Dato que="Factura">
              {a.facturaId === null ? (
                'Todavía sin factura'
              ) : (
                <button
                  type="button"
                  className="underline decoration-borde-fuerte underline-offset-2 hover:decoration-texto"
                  onClick={() => {
                    if (a.facturaId !== null) factura.abrir(a.facturaId);
                  }}
                >
                  {a.facturaNumero ?? 'Ver la factura'}
                </button>
              )}
            </Dato>
          )}
          {/* La foto del papel, 3 meses (0176): cada hoja se abre aparte, con su enlace de un rato. */}
          {(datos.hojas ?? []).length > 0 && (
            <Dato que="La foto">
              <span className="flex flex-wrap gap-x-e3">
                {(datos.hojas ?? []).map((h) => (
                  <a
                    key={h.pagina}
                    href={h.enlace}
                    target="_blank"
                    rel="noreferrer"
                    className="underline decoration-borde-fuerte underline-offset-2 hover:decoration-texto"
                  >
                    {(datos.hojas ?? []).length === 1
                      ? 'Ver la foto del albarán'
                      : `Hoja ${String(h.pagina)}`}
                  </a>
                ))}
              </span>
              <span className="block font-normal text-texto-suave">
                Se guarda hasta el{' '}
                {comoSeLeeLaFecha((datos.hojas ?? [])[0]?.hasta.slice(0, 10) ?? '')}
              </span>
            </Dato>
          )}
        </dl>

        {a.notas !== null && (
          <p className="text-secundario">
            <span className="text-texto-suave">{esDevolucion ? 'Por qué: ' : 'Nota: '}</span>
            {a.notas}
          </p>
        )}

        <section className="flex flex-col gap-e2">
          <h3 className="text-seccion font-semibold">{cuantosProductos(datos.lineas.length)}</h3>
          <ul className="flex flex-col rounded-medio border border-borde">
            {datos.lineas.map((l) => {
              const facturado = l.importeFacturadoCentimos ?? null;
              const importe = l.importeCentimos ?? null;
              return (
                <li
                  key={l.id}
                  className="flex flex-col gap-e1 border-b border-borde p-e3 last:border-0"
                >
                  <span className="flex items-baseline justify-between gap-e3">
                    <span className="text-cuerpo font-medium">{l.producto}</span>
                    <span className="shrink-0 text-cuerpo">{loQueLlego(l)}</span>
                  </span>
                  {l.pedida !== null && !esDevolucion && (
                    <span className="text-secundario text-texto-suave">
                      Se pidieron {String(l.pedida).replace('.', ',')} ×{' '}
                      {l.formato ?? l.unidadDeUso}
                    </span>
                  )}
                  {l.incidencias.length > 0 && (
                    <span className="flex flex-wrap gap-e1">
                      {l.incidencias.map((cual) => (
                        <Etiqueta
                          key={cual}
                          tono={cual === 'sobra' || cual === 'no_pedido' ? 'info' : 'atencion'}
                        >
                          {NOMBRE_DE_LA_INCIDENCIA[cual]}
                        </Etiqueta>
                      ))}
                    </span>
                  )}
                  {(l.lote !== null || l.caducaEl !== null) && (
                    <span className="text-secundario text-texto-suave">
                      {l.lote === null ? '' : `Lote ${l.lote}`}
                      {l.lote !== null && l.caducaEl !== null ? ' · ' : ''}
                      {l.caducaEl === null ? '' : `caduca el ${comoSeLeeLaFecha(l.caducaEl)}`}
                    </span>
                  )}
                  {l.nota !== null && (
                    <span className="text-secundario text-texto-suave">{l.nota}</span>
                  )}
                  {datos.puedeVerPrecios && (
                    <span className="text-secundario tabular-nums">
                      {importe === null && facturado === null ? (
                        <span className="text-atencion">Sin precio: lo pondrá la factura</span>
                      ) : facturado !== null && facturado !== importe ? (
                        <>
                          <span className="text-texto-suave">Albarán {comoDinero(importe)} · </span>
                          factura {comoDinero(facturado)}
                        </>
                      ) : (
                        comoDinero(facturado ?? importe)
                      )}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
          {datos.puedeVerPrecios && a.totalCentimos !== undefined && (
            <p className="text-cuerpo">
              {esDevolucion ? 'Se espera que abonen ' : 'Suma '}
              <strong className="tabular-nums">{comoDinero(a.totalCentimos)}</strong> sin impuestos.
            </p>
          )}
        </section>

        {datos.puedeDevolver && (
          <div className="border-t border-borde pt-e3">
            <Boton
              tono="secundario"
              onClick={() => {
                setDevolviendo(true);
              }}
            >
              Devolver algo de esta compra
            </Boton>
          </div>
        )}
      </div>

      {devolviendo && (
        <Devolver
          datos={datos}
          alCerrar={() => {
            setDevolviendo(false);
          }}
          alHecho={(nuevoId) => {
            setDevolviendo(false);
            albaran.abrir(nuevoId);
          }}
        />
      )}
    </PanelLateral>
  );
}

const MOTIVOS_DE_DEVOLUCION = [
  'Ha llegado en mal estado',
  'Está caducado o a punto',
  'No es lo que se pidió',
] as const;

/**
 * Devolver al proveedor lo que se ve malo después de recibirlo.
 *
 * Es **un albarán al revés**: sale de cámara con su motivo, y el abono del
 * proveedor lo concilia igual que una factura concilia entregas. Lo que se
 * rechaza en la puerta no se devuelve aquí: no llegó a entrar.
 */
function Devolver({
  datos,
  alCerrar,
  alHecho,
}: {
  readonly datos: UnAlbaran;
  readonly alCerrar: () => void;
  readonly alHecho: (albaranId: string) => void;
}) {
  const { cliente, permisos } = usarSesion();
  const refrescar = usarRefrescarCompras();
  const editaPrecios = puedeEditar(permisos, 'dato.precio_de_compra');
  const entraron = datos.lineas.filter((l) => l.cantidad > 0);

  const [marcadas, setMarcadas] = useState<
    ReadonlyMap<string, { cuanto: number; importe: number | null }>
  >(new Map());
  const [motivo, setMotivo] = useState('');
  const [numero, setNumero] = useState('');
  const [devolviendo, setDevolviendo] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);

  /** Se devuelve en cajas si llegó en cajas; si no, en su unidad. */
  const enFormatos = (l: LineaDelAlbaran) => !l.pesoVariable && l.formatos !== null;
  const tope = (l: LineaDelAlbaran) => (enFormatos(l) ? (l.formatos ?? 0) : l.cantidad);

  function marcar(l: LineaDelAlbaran, puesta: boolean) {
    setMarcadas((antes) => {
      const nuevas = new Map(antes);
      if (puesta) nuevas.set(l.id, { cuanto: tope(l), importe: null });
      else nuevas.delete(l.id);
      return nuevas;
    });
  }

  async function devolver() {
    setDevolviendo(true);
    setError(null);
    const respuesta = await cliente.ejecutar<{ albaranId: string }>('devolver_al_proveedor', {
      proveedor_id: datos.albaran.proveedorId,
      motivo: motivo.trim(),
      ...(numero.trim() === '' ? {} : { numero: numero.trim() }),
      lineas: entraron
        .filter((l) => (marcadas.get(l.id)?.cuanto ?? 0) > 0)
        .map((l) => {
          const marcada = marcadas.get(l.id);
          const cuanto = marcada?.cuanto ?? 0;
          return {
            producto_id: l.productoId,
            ...(enFormatos(l) ? { formatos: cuanto } : { cantidad: cuanto }),
            ...(editaPrecios && marcada?.importe !== null && marcada?.importe !== undefined
              ? { importe_centimos: marcada.importe }
              : {}),
          };
        }),
    });
    setDevolviendo(false);
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    await refrescar();
    alHecho(respuesta.datos.albaranId);
  }

  const algoMarcado = [...marcadas.values()].some((m) => m.cuanto > 0);

  return (
    <Hoja
      abierta
      alCerrar={alCerrar}
      titulo={`Devolver a ${datos.albaran.proveedor}`}
      pie={
        <Botones>
          <Boton tono="texto" onClick={alCerrar}>
            Dejarlo
          </Boton>
          <Boton
            tono="principal"
            disabled={!algoMarcado || motivo.trim() === ''}
            cargando={devolviendo}
            textoCargando="Apuntando"
            onClick={() => {
              void devolver();
            }}
          >
            Apuntar la devolución
          </Boton>
        </Botones>
      }
    >
      <div className="flex flex-col gap-e4 pt-e3">
        {error !== null && <ErrorEnCristiano error={error} />}

        <section className="flex flex-col gap-e2">
          <h3 className="text-seccion font-semibold">¿Qué se devuelve?</h3>
          <ul className="flex flex-col gap-e2">
            {entraron.map((l) => {
              const marcada = marcadas.get(l.id);
              return (
                <li
                  key={l.id}
                  className="flex flex-col gap-e3 rounded-medio border border-borde p-e3"
                >
                  <label className="flex min-h-toque cursor-pointer items-center gap-e3">
                    <input
                      type="checkbox"
                      className="size-5 accent-naranja"
                      checked={marcada !== undefined}
                      onChange={(e) => {
                        marcar(l, e.currentTarget.checked);
                      }}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block text-cuerpo font-medium">{l.producto}</span>
                      <span className="block text-secundario text-texto-suave">
                        Llegó {loQueLlego(l)}
                      </span>
                    </span>
                  </label>
                  {marcada !== undefined && (
                    <div className="flex flex-wrap items-end gap-e3">
                      <Cuantos
                        etiqueta={`Cuánto de ${l.producto} se devuelve`}
                        valor={marcada.cuanto}
                        detras={enFormatos(l) ? (l.formato ?? l.unidadDeUso) : l.unidadDeUso}
                        alCambiar={(valor) => {
                          setMarcadas((antes) =>
                            new Map(antes).set(l.id, {
                              ...marcada,
                              cuanto: Math.min(valor, tope(l)),
                            }),
                          );
                        }}
                      />
                      {editaPrecios && (
                        <div className="w-[10rem]">
                          <CampoMoneda
                            etiqueta="Lo que tienen que abonar"
                            valor={marcada.importe === null ? null : centimos(marcada.importe)}
                            alCambiar={(valor) => {
                              setMarcadas((antes) =>
                                new Map(antes).set(l.id, { ...marcada, importe: valor }),
                              );
                            }}
                          />
                        </div>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>

        <section className="flex flex-col gap-e2">
          <Campo
            etiqueta="¿Por qué se devuelve?"
            obligatorio
            ayuda="Queda escrito en el albarán de devolución y en el libro de movimientos."
            value={motivo}
            onChange={(e) => {
              setMotivo(e.currentTarget.value);
            }}
          />
          <div className="flex flex-wrap gap-e1">
            {MOTIVOS_DE_DEVOLUCION.map((m) => (
              <Boton
                key={m}
                tono="texto"
                onClick={() => {
                  setMotivo(m);
                }}
              >
                {m}
              </Boton>
            ))}
          </div>
        </section>

        <Campo
          etiqueta="Número del papel de devolución"
          ayuda="Si el repartidor te deja uno. Si no, déjalo en blanco."
          value={numero}
          onChange={(e) => {
            setNumero(e.currentTarget.value);
          }}
        />
      </div>
    </Hoja>
  );
}
