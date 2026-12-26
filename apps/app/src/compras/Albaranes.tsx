import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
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
  Hoja,
  PanelLateral,
} from '@estook/ui';
import { IconoAnadir, IconoDescargar, IconoDocumento } from '@estook/iconos';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import {
  bajarElDocumento,
  compartirElDocumento,
  sabeCompartir,
  type UnDocumento,
} from '../documentos/BotonDelDocumento.tsx';
import { usarAbiertoEnLaDireccion } from '../ganchos/usarAbiertoEnLaDireccion.ts';
import { FACTURAS, usarPorPasos } from '../ganchos/usarPorPasos.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import { usarLectura } from '../ganchos/usarLectura.ts';
import { usarRefrescarCompras } from '../ganchos/usarRefrescarCompras.ts';
import { comoDinero, comoSeLeeLaFecha } from '../almacen/contrato.ts';
import { Cuantos } from './Comun.tsx';
import { diaYMes } from './cuandoFue.ts';
import { Bloque, BotonRedondo, Datos, Fila, Filas, Pastilla, UnDato } from './piezas.tsx';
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

  const navegar = useNavigate();
  const { permisos } = usarSesion();
  const puedeAdjuntar = puedeEditar(permisos, 'dato.precio_de_compra');
  const datos = consulta.data;

  if (datos === undefined) {
    return (
      <PanelLateral abierta alCerrar={alCerrar} titulo="Albarán">
        {consulta.isError ? (
          <Aviso tono="mal" titulo="No se ha podido abrir este albarán">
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

  const cuandoSeRegistro = typeof a.hora === 'string' ? a.hora : comoSeLeeElInstante(a.recibidoEn);
  const conFactura = a.facturaId !== null;
  const adjuntar = () => {
    void navegar(`${FACTURAS}?adjuntar=papel&de=${a.proveedorId}&compra=${a.id}`);
  };
  const hojas = datos.hojas ?? [];
  const nombreDelPapel = NOMBRE_DEL_PAPEL[a.papel ?? 'albaran'].toLowerCase();
  const estaFecha = diaYMes(a.fecha, a.fecha);
  const semana = new Date(`${a.fecha}T12:00:00Z`).toLocaleDateString('es-ES', {
    weekday: 'long',
    timeZone: 'UTC',
  });

  return (
    <PanelLateral abierta alCerrar={alCerrar} titulo={titulo}>
      <div className="flex flex-col gap-[14px] pt-e4">
        {/* Su factura, lo primero: un tique no la espera. */}
        {conFactura && datos.puedeVerPrecios ? (
          <BotonRedondo
            ancho
            icono={<IconoDocumento size={20} />}
            onClick={() => {
              if (a.facturaId !== null) factura.abrir(a.facturaId);
            }}
          >
            {esDevolucion ? 'Ver el abono' : 'Ver la factura'}
          </BotonRedondo>
        ) : (
          puedeAdjuntar &&
          datos.puedeVerPrecios &&
          a.papel !== 'tique' && (
            <BotonRedondo
              tono="principal"
              ancho
              icono={<IconoAnadir size={20} />}
              onClick={adjuntar}
            >
              {esDevolucion ? 'Adjuntar el abono' : 'Adjuntar factura'}
            </BotonRedondo>
          )
        )}

        <Bloque>
          <Datos>
            <UnDato que="Número">{a.numero ?? 'Sin número'}</UnDato>
            <UnDato que="Fecha">
              {semana.charAt(0).toUpperCase() + semana.slice(1)} {estaFecha}
            </UnDato>
            <UnDato que={esDevolucion ? 'La apuntó' : 'La registró'}>
              {a.quienLoRecibio ?? 'Alguien que ya no está'} · {cuandoSeRegistro}
            </UnDato>
            {a.pedidoId !== null && (
              <UnDato que="Pedido">
                <button
                  type="button"
                  className={ENLACE}
                  onClick={() => {
                    if (a.pedidoId !== null) ir({ pedido: a.pedidoId });
                  }}
                >
                  Nº {a.numeroDePedido ?? ''}
                </button>
              </UnDato>
            )}
            {/* Un tique no espera factura: solo se dice si la tiene. */}
            {datos.puedeVerPrecios && (a.papel !== 'tique' || conFactura) && (
              <UnDato
                que={esDevolucion ? 'Abono' : 'Factura'}
                {...(conFactura ? { debajo: 'Se guarda 6 años' } : {})}
              >
                {conFactura
                  ? (a.facturaNumero ?? 'Guardada')
                  : esDevolucion
                    ? 'Todavía sin abono'
                    : 'Todavía sin factura'}
              </UnDato>
            )}
            {/* La foto del papel, 3 meses (0176): cada hoja se abre aparte, con su enlace de un rato. */}
            {hojas.length > 0 && (
              <UnDato
                que="La foto"
                debajo={`Hasta el ${diaYMes(hojas[0]?.hasta.slice(0, 10) ?? a.fecha, a.fecha)}`}
              >
                <span className="flex flex-wrap justify-end gap-x-e3">
                  {hojas.map((h) => (
                    <a
                      key={h.pagina}
                      href={h.enlace}
                      target="_blank"
                      rel="noreferrer"
                      className={ENLACE}
                    >
                      {hojas.length === 1
                        ? `Ver la foto del ${nombreDelPapel}`
                        : `Hoja ${String(h.pagina)}`}
                    </a>
                  ))}
                </span>
              </UnDato>
            )}
            {a.notas !== null && <UnDato que={esDevolucion ? 'Por qué' : 'Nota'}>{a.notas}</UnDato>}
          </Datos>
        </Bloque>

        <Bloque titulo={cuantosProductos(datos.lineas.length)}>
          <Filas>
            {datos.lineas.map((l) => (
              <li key={l.id}>
                <UnaLinea l={l} esDevolucion={esDevolucion} conPrecios={datos.puedeVerPrecios} />
              </li>
            ))}
            {datos.puedeVerPrecios && a.totalCentimos !== undefined && (
              <li>
                <Fila titulo={esDevolucion ? 'Se espera que abonen' : 'Suma'} debajo="sin IVA">
                  <b className="shrink-0 text-cuerpo font-semibold tabular-nums">
                    {comoDinero(a.totalCentimos)}
                  </b>
                </Fila>
              </li>
            )}
          </Filas>
        </Bloque>

        <div className="flex flex-col gap-[10px]">
          {datos.puedeVerPrecios && <DescargarLaCompra albaranId={a.id} />}
          {datos.puedeDevolver && (
            <BotonRedondo
              ancho
              onClick={() => {
                setDevolviendo(true);
              }}
            >
              Devolver algo de esta compra
            </BotonRedondo>
          )}
        </div>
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

const ENLACE =
  'font-semibold underline decoration-borde-fuerte underline-offset-2 hover:decoration-texto';

/** Un producto: cuánto llegó, qué no cuadró y lo que costó. */
function UnaLinea({
  l,
  esDevolucion,
  conPrecios,
}: {
  readonly l: LineaDelAlbaran;
  readonly esDevolucion: boolean;
  readonly conPrecios: boolean;
}) {
  const facturado = l.importeFacturadoCentimos ?? null;
  const importe = l.importeCentimos ?? null;
  const corregido = facturado !== null && facturado !== importe;
  const debajo = [
    loQueLlego(l),
    ...(l.pedida !== null && !esDevolucion
      ? [`se pidieron ${String(l.pedida).replace('.', ',')} × ${l.formato ?? l.unidadDeUso}`]
      : []),
    ...(l.lote === null ? [] : [`lote ${l.lote}`]),
    ...(l.caducaEl === null ? [] : [`caduca el ${comoSeLeeLaFecha(l.caducaEl)}`]),
    ...(l.nota === null ? [] : [l.nota]),
    ...(conPrecios && corregido && importe !== null
      ? [`en el albarán, ${comoDinero(importe)}`]
      : []),
  ].join(' · ');
  return (
    <Fila
      titulo={l.producto}
      debajo={debajo}
      etiquetas={
        <>
          {l.incidencias.map((cual) => (
            <Pastilla
              key={cual}
              tono={cual === 'sobra' || cual === 'no_pedido' ? 'neutro' : 'atencion'}
            >
              {NOMBRE_DE_LA_INCIDENCIA[cual]}
            </Pastilla>
          ))}
          {conPrecios && importe === null && facturado === null && l.cantidad > 0 && (
            <Pastilla tono="atencion">Sin precio: lo pondrá la factura</Pastilla>
          )}
        </>
      }
    >
      {conPrecios && (importe !== null || facturado !== null) && (
        <b className="shrink-0 text-cuerpo font-semibold tabular-nums">
          {comoDinero(facturado ?? importe)}
        </b>
      )}
    </Fila>
  );
}

/** «Descargar en PDF»: los datos de la compra, 6 años, aunque su foto ya no esté (0199, 25). */
function DescargarLaCompra({ albaranId }: { readonly albaranId: string }) {
  const { cliente } = usarSesion();
  const [haciendo, setHaciendo] = useState(false);
  const [listo, setListo] = useState<File | null>(null);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  async function descargar() {
    setHaciendo(true);
    setError(null);
    const respuesta = await cliente.consultar<UnDocumento>('compra_en_pdf', {
      albaran_id: albaranId,
    });
    setHaciendo(false);
    if (respuesta.ok) setListo(bajarElDocumento(respuesta.datos));
    else setError(respuesta.error);
  }
  return (
    <>
      <BotonRedondo
        ancho
        icono={<IconoDescargar size={20} />}
        cargando={haciendo}
        onClick={() => {
          void descargar();
        }}
      >
        Descargar en PDF
      </BotonRedondo>
      {error !== null && <ErrorEnCristiano error={error} />}
      {listo !== null && (
        <p role="status" className="text-center text-secundario text-texto-suave">
          Descargado: {listo.name}
          {sabeCompartir(listo) && (
            <>
              {' · '}
              <button
                type="button"
                className={ENLACE}
                onClick={() => {
                  void compartirElDocumento(listo);
                }}
              >
                Compartir
              </button>
            </>
          )}
        </p>
      )}
    </>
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
