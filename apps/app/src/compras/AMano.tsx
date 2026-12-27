import { useRef, useState } from 'react';
import { puedeEditar } from '@estook/permisos';
import {
  Aviso,
  Boton,
  Botones,
  Campo,
  Cargando,
  ErrorEnCristiano,
  Hoja,
  Interruptor,
  Segmentado,
} from '@estook/ui';
import { IconoCerrar, IconoEditar, IconoHecho } from '@estook/iconos';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { NuevoProducto } from '../almacen/NuevoProducto.tsx';
import {
  comoDinero,
  conUnidadDeUso,
  type MisProductos,
  type ProductoEnLista,
} from '../almacen/contrato.ts';
import type { AlbaranYaRegistrado } from '../fogon/contrato.ts';
import { usarLectorDeMano } from '../ganchos/usarLectorDeMano.ts';
import { usarLectura } from '../ganchos/usarLectura.ts';
import { usarRefrescarCompras } from '../ganchos/usarRefrescarCompras.ts';
import { Escaner } from '../lector/Escaner.tsx';
import { pitar } from '../lector/pitar.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import { dejarAMedias, leerAMedias, quitarLaDeAMedias } from './aMedias.ts';
import { enLetra } from './albaranDeFogon.ts';
import { BuscarProducto } from './BuscarProducto.tsx';
import { cuandoFue } from './cuandoFue.ts';
import {
  NOMBRE_DEL_PAPEL,
  cuantosProductos,
  type AQuienSeCompra,
  type LoDeSiempre,
  type LoRecibido,
  type PapelDeCompra,
  type ProductoDeSiempre,
} from './contrato.ts';
import { Registrada, YaRegistrada } from './elFinal.tsx';
import { YaEstaba } from './YaEstaba.tsx';
import { usarLoYaContado } from '../ganchos/usarLoYaContado.ts';
import {
  comoCambia,
  comoSeManda,
  cuantoLlega,
  elDeAntes,
  loQueCobra,
  loQueEntra,
  loQueSuma,
  precioDeCada,
  type LineaAMano,
} from './lineaAMano.ts';
import {
  Bloque,
  BotonDeIcono,
  BotonMas,
  BotonRedondo,
  CajaDePrecio,
  Contador,
  Elegido,
  Fila,
  Filas,
  Pagina,
  Pastilla,
  PieDeLaPagina,
} from './piezas.tsx';
import { usarMiClaveDeAMedias } from './usarMiClaveDeAMedias.ts';
import { usarPorPasos } from '../ganchos/usarPorPasos.ts';

const DONDE = 'Registrar a mano';

/** «¿Qué has comprado?»: espera a saber quién es y lo que se le compra, y entonces empieza. */
export function AMano({ proveedorId }: { readonly proveedorId: string }) {
  const { volver } = usarPorPasos();
  const deSiempre = usarLectura<LoDeSiempre>('lo_de_siempre', { proveedor_id: proveedorId });
  const quienes = usarLectura<AQuienSeCompra>('a_quien_se_compra', {});

  if (deSiempre.data === undefined || quienes.data === undefined) {
    return (
      <Pagina
        donde={DONDE}
        alVolver={() => {
          volver({ registrar: 'mano' });
        }}
        paso={[2, 2]}
        titulo="¿Qué has comprado?"
      >
        {deSiempre.isError || quienes.isError ? (
          <Aviso tono="mal" titulo="No se ha podido abrir esta compra">
            Vuelve a intentarlo dentro de un momento.
          </Aviso>
        ) : (
          <Cargando que="lo que le compras" lineas={4} />
        )}
      </Pagina>
    );
  }
  const suya = quienes.data.proveedores.find((p) => p.id === proveedorId)?.ultima ?? null;
  return (
    <LaCompra
      deSiempre={deSiempre.data}
      hoy={quienes.data.hoy}
      // Con qué papel vino la última vez: casi siempre es el mismo. Una factura se apunta aparte.
      papelDeEntrada={suya?.papel === 'tique' ? 'tique' : 'albaran'}
    />
  );
}

function LaCompra({
  deSiempre,
  hoy,
  papelDeEntrada,
}: {
  readonly deSiempre: LoDeSiempre;
  readonly hoy: string;
  readonly papelDeEntrada: PapelDeCompra;
}) {
  const { proveedor } = deSiempre;
  const { cliente, permisos } = usarSesion();
  const { volver, deLaFactura } = usarPorPasos();
  const refrescar = usarRefrescarCompras();
  const editaPrecios = puedeEditar(permisos, 'dato.precio_de_compra');
  const clave = usarMiClaveDeAMedias();

  // Lo que se dejó a medias con este proveedor, si lo hay.
  const [deAntes] = useState(() =>
    clave === null ? undefined : leerAMedias(clave).find((c) => c.proveedorId === proveedor.id),
  );
  const [papel, setPapel] = useState<PapelDeCompra>(deAntes?.papel ?? papelDeEntrada);
  const [numero, setNumero] = useState(deAntes?.numero ?? deLaFactura?.numero ?? '');
  const [fecha, setFecha] = useState<string | null>(deAntes?.fecha ?? null);
  // Un tique trae los precios con IVA y un albarán sin él: es como vienen.
  const [conIva, setConIva] = useState(deAntes?.conIva ?? papelDeEntrada === 'tique');
  const [lineas, setLineas] = useState<readonly LineaAMano[]>(deAntes?.lineas ?? []);
  /** La que se está escribiendo. */
  const [abierta, setLaAbierta] = useState<LineaAMano | null>(null);
  /**
   * Lo mismo, **como está ahora mismo**. Con un lector se leen dos cajas antes de que conteste la
   * primera: si la segunda mirase lo que había al leerla, la primera se perdería sin decir nada.
   */
  const ahora = useRef({ lineas, abierta });
  function setAbierta(linea: LineaAMano | null) {
    ahora.current = { ...ahora.current, abierta: linea };
    setLaAbierta(linea);
  }
  const [conDetalle, setConDetalle] = useState(false);

  const [cambiandoElPapel, setCambiandoElPapel] = useState(false);
  const [escaneando, setEscaneando] = useState(false);
  const [creando, setCreando] = useState<{ nombre: string; codigo: string | null } | null>(null);
  const [registrando, setRegistrando] = useState(false);
  const [falta, setFalta] = useState<string | null>(null);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const contado = usarLoYaContado();
  const [yaEsta, setYaEsta] = useState<AlbaranYaRegistrado | null>(null);
  const [recibido, setRecibido] = useState<LoRecibido | null>(null);
  const tarjeta = useRef<HTMLDivElement>(null);

  // Para dar de alta un producto que no está: sus categorías y cómo se escriben aquí los precios.
  const paraElAlta = usarLectura<MisProductos>('mis_productos', { limite: '1' }, creando !== null);

  const escritoConIva = conIva && deSiempre.llevaIva;
  const enLaLista = new Set(lineas.map((l) => l.productoId));
  const { total, sinPrecio } = loQueSuma(lineas);
  const faltan = deSiempre.productos.filter(
    (p) => !enLaLista.has(p.id) && p.id !== abierta?.productoId,
  );

  /** Se guarda en el aparato a cada cambio: si se deja a medias, se sigue donde estaba. */
  function poner(
    nuevas: readonly LineaAMano[],
    que: { papel?: PapelDeCompra; numero?: string; fecha?: string | null; conIva?: boolean } = {},
  ) {
    ahora.current = { ...ahora.current, lineas: nuevas };
    setLineas(nuevas);
    if (clave === null) return;
    dejarAMedias(clave, {
      proveedorId: proveedor.id,
      proveedor: proveedor.nombre,
      papel,
      numero,
      fecha,
      conIva,
      ...que,
      lineas: nuevas,
      en: new Date(Date.now()).toISOString(),
    });
  }

  function abrir(linea: LineaAMano) {
    // Lo que se estaba escribiendo, si ya dice cuánto, entra: con el lector se pasa al siguiente
    // sin tocar la pantalla.
    const otra = ahora.current.abierta;
    if (otra !== null && otra.productoId !== linea.productoId && otra.cantidad > 0) ponerLa(otra);
    setFalta(null);
    setConDetalle(
      linea.lote !== '' || linea.caducaEl !== '' || linea.nota !== '' || linea.rechazada,
    );
    setAbierta(linea);
    requestAnimationFrame(() => {
      tarjeta.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
  }

  function ponerLa(linea: LineaAMano) {
    const hay = ahora.current.lineas;
    const ya = hay.some((l) => l.productoId === linea.productoId);
    poner(ya ? hay.map((l) => (l.productoId === linea.productoId ? linea : l)) : [linea, ...hay]);
  }

  function comoLinea(
    p: Pick<
      ProductoEnLista,
      'id' | 'nombre' | 'formato' | 'factor' | 'unidadDeUso' | 'pesoVariable' | 'ivaDeCompra'
    >,
    hay: number,
    antes: number | null,
  ): LineaAMano {
    return {
      productoId: p.id,
      nombre: p.nombre,
      formato: p.formato,
      factor: p.factor,
      unidadDeUso: p.unidadDeUso,
      pesoVariable: p.pesoVariable,
      iva: p.ivaDeCompra,
      hay,
      cantidad: 1,
      precio: null,
      antes,
      lote: '',
      caducaEl: '',
      nota: '',
      rechazada: false,
    };
  }

  function elegir(p: ProductoEnLista) {
    const ya = ahora.current.lineas.find((l) => l.productoId === p.id);
    if (ya !== undefined) {
      abrir(ya);
      return;
    }
    // La última vez **con este proveedor**: el precio de otro no dice si este ha subido.
    const suyo = deSiempre.productos.find((x) => x.id === p.id)?.precioCentimos;
    const antes = suyo ?? (p.proveedorId === proveedor.id ? (p.precioCentimos ?? null) : null);
    abrir(comoLinea(p, p.cantidad, antes));
  }

  function elegirDeSiempre(p: ProductoDeSiempre) {
    const cuantas = p.pesoVariable ? p.ultimaCantidad : p.ultimaCantidad / p.factor;
    abrir({
      ...comoLinea(p, p.hay, p.precioCentimos ?? null),
      // Lo que llegó la última vez, para no teclearlo: se ve, y se cambia si no es lo mismo.
      cantidad: Number(cuantas.toFixed(3)),
    });
  }

  async function alLeerUnCodigo(codigo: string) {
    setEscaneando(false);
    // El mismo que se está escribiendo, o uno ya añadido: uno más.
    const respuesta = await cliente.consultar<MisProductos>('mis_productos', {
      texto: codigo,
      limite: '5',
    });
    if (!respuesta.ok) {
      pitar(false);
      setError(respuesta.error);
      return;
    }
    const suyo = respuesta.datos.productos.find((p) => p.codigoDeBarras === codigo);
    if (suyo === undefined) {
      pitar(false);
      setCreando({ nombre: '', codigo });
      return;
    }
    pitar(true);
    const ya =
      ahora.current.abierta?.productoId === suyo.id
        ? ahora.current.abierta
        : ahora.current.lineas.find((l) => l.productoId === suyo.id);
    if (ya === undefined || ya.pesoVariable) elegir(suyo);
    else abrir({ ...ya, cantidad: Number((ya.cantidad + 1).toFixed(3)) });
  }
  usarLectorDeMano(
    (codigo) => void alLeerUnCodigo(codigo),
    !escaneando &&
      creando === null &&
      recibido === null &&
      yaEsta === null &&
      contado.pregunta === null,
  );

  async function alCrear(productoId: string) {
    setCreando(null);
    const respuesta = await cliente.consultar<{ producto: ProductoEnLista }>('un_producto', {
      producto_id: productoId,
    });
    void refrescar();
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    const p = respuesta.datos.producto;
    // Su precio se acaba de escribir en el alta: se trae puesto, en lo mismo en que se escribe aquí.
    const linea = comoLinea(p, p.cantidad, p.precioCentimos ?? null);
    abrir({ ...linea, precio: elDeAntes(linea, escritoConIva), antes: null });
  }

  async function registrar(repetido = false) {
    if (abierta !== null) {
      setFalta(`Añade ${abierta.nombre}, o déjalo, antes de registrar.`);
      tarjeta.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return;
    }
    setRegistrando(true);
    setError(null);
    const yaEstaban = await contado.mirar(
      lineas.map((l) => ({
        productoId: l.productoId,
        nombre: l.nombre,
        unidadDeUso: l.unidadDeUso,
        cuanto: l.rechazada ? 0 : l.pesoVariable ? l.cantidad : l.cantidad * l.factor,
      })),
      { fecha },
    );
    if (yaEstaban === null) {
      setRegistrando(false);
      return;
    }
    const respuesta = await cliente.ejecutar<LoRecibido>('recibir_albaran', {
      proveedor_id: proveedor.id,
      papel,
      ...(fecha === null || fecha === hoy ? {} : { fecha }),
      ...(numero.trim() === '' ? {} : { numero: numero.trim() }),
      ...(repetido ? { repetido: true } : {}),
      ...(deLaFactura === null ? {} : { de_la_factura: deLaFactura }),
      ...(yaEstaban.length === 0 ? {} : { ya_estaban: yaEstaban }),
      lineas: [...lineas].reverse().map((l) => comoSeManda(l, escritoConIva, editaPrecios)),
    });
    setRegistrando(false);
    if (!respuesta.ok) {
      const ya = respuesta.error.detalle?.['yaRegistrado'] as AlbaranYaRegistrado | undefined;
      if (respuesta.error.codigo === 'ya_registrado' && ya !== undefined) setYaEsta(ya);
      else {
        setYaEsta(null);
        setError(respuesta.error);
      }
      return;
    }
    if (clave !== null) quitarLaDeAMedias(clave, proveedor.id);
    setYaEsta(null);
    setRecibido(respuesta.datos);
    await refrescar();
  }

  if (recibido !== null) {
    return (
      <Registrada donde={DONDE} recibido={recibido} proveedorId={proveedor.id} papel={papel} />
    );
  }
  if (contado.pregunta !== null) {
    return (
      <YaEstaba
        donde={DONDE}
        proveedor={proveedor.nombre}
        pregunta={contado.pregunta}
        alVolver={contado.dejarlo}
        alGuardar={(ya) => {
          contado.contestar(ya);
          void registrar();
        }}
      />
    );
  }
  if (yaEsta !== null) {
    return (
      <YaRegistrada
        donde={DONDE}
        proveedor={proveedor.nombre}
        ya={yaEsta}
        ocupado={registrando}
        alVolver={() => {
          setYaEsta(null);
        }}
        alSeguir={() => {
          void registrar(true);
        }}
      />
    );
  }

  const cambio = abierta === null ? null : comoCambia(abierta, escritoConIva);
  const antes = abierta === null ? null : elDeAntes(abierta, escritoConIva);
  const yaEstaba = abierta !== null && enLaLista.has(abierta.productoId);

  return (
    <Pagina
      donde={DONDE}
      alVolver={() => {
        volver({ registrar: 'mano' });
      }}
      paso={[2, 2]}
      titulo="¿Qué has comprado?"
      pie={
        <PieDeLaPagina
          titulo={cuantosProductos(lineas.length)}
          {...(editaPrecios && lineas.length > 0
            ? {
                debajo: [
                  `${comoDinero(total)}${!deSiempre.llevaIva ? '' : escritoConIva ? ' con IVA' : ' sin IVA'}`,
                  ...(sinPrecio > 0 ? [`${String(sinPrecio)} sin precio`] : []),
                ].join(' · '),
              }
            : {})}
        >
          <BotonRedondo
            tono="principal"
            disabled={lineas.length === 0}
            cargando={registrando}
            onClick={() => {
              void registrar();
            }}
          >
            {registrando ? 'Registrando' : 'Registrar'}
          </BotonRedondo>
        </PieDeLaPagina>
      }
    >
      <div className="flex flex-wrap items-center gap-[10px]">
        <Elegido
          etiqueta={`Cambiar el papel: ${NOMBRE_DEL_PAPEL[papel]} de ${proveedor.nombre}`}
          alPulsar={() => {
            setCambiandoElPapel(true);
          }}
        >
          <span className="min-w-0 truncate">
            {NOMBRE_DEL_PAPEL[papel]}
            {numero.trim() === '' ? '' : ` ${numero.trim()}`} de {proveedor.nombre} ·{' '}
            {cuandoFue(fecha ?? hoy, hoy).toLowerCase()}
          </span>
          <IconoEditar size={16} className="shrink-0" />
        </Elegido>
        {editaPrecios && deSiempre.llevaIva && (
          <div className="max-sm:w-full">
            <Segmentado
              ancho
              etiqueta="Cómo vienen los precios"
              opciones={[
                { valor: 'sin', texto: 'Sin IVA' },
                { valor: 'con', texto: 'Con IVA' },
              ]}
              valor={conIva ? 'con' : 'sin'}
              alElegir={(v) => {
                setConIva(v === 'con');
                poner(lineas, { conIva: v === 'con' });
              }}
            />
          </div>
        )}
      </div>

      {error !== null && <ErrorEnCristiano error={error} />}

      <BuscarProducto
        primeroDe={proveedor.id}
        yaEstan={enLaLista}
        alElegir={elegir}
        alEscanear={() => {
          setEscaneando(true);
        }}
        alCrear={(nombre) => {
          setCreando({ nombre, codigo: null });
        }}
      />

      {abierta !== null && (
        <div ref={tarjeta} className="scroll-my-[120px]">
          <Bloque resaltado>
            <div className="flex items-center gap-e3">
              <span className="min-w-0 flex-1">
                <h2 className="text-[1.0625rem] font-semibold leading-snug">{abierta.nombre}</h2>
                <p className="text-secundario tabular-nums text-texto-tenue">
                  {[
                    ...(abierta.pesoVariable
                      ? [`En ${abierta.unidadDeUso}`]
                      : abierta.formato === null
                        ? []
                        : [abierta.formato]),
                    `quedan ${cuanto(abierta.hay, abierta.unidadDeUso)} → habrá\u00a0${cuanto(abierta.hay + loQueEntra(abierta), abierta.unidadDeUso)}`,
                  ].join(' · ')}
                </p>
              </span>
              <Contador
                de={`Cuántos de ${abierta.nombre}`}
                valor={abierta.cantidad === 0 ? null : abierta.cantidad}
                alCambiar={(n) => {
                  setAbierta({ ...abierta, cantidad: n ?? 0 });
                }}
              />
            </div>
            <div className="mt-e3 flex gap-[10px]">
              {editaPrecios && !abierta.rechazada && (
                <div className="min-w-0 flex-1">
                  <CajaDePrecio
                    etiqueta="Precio"
                    nombre={`Precio de cada ${precioDeCada(abierta)}`}
                    valor={abierta.precio}
                    alCambiar={(precio) => {
                      setAbierta({ ...abierta, precio });
                    }}
                  />
                </div>
              )}
              <div className="flex flex-1 [&>button]:min-h-[50px] [[data-cocina=si]_&>button]:min-h-toque">
                <BotonRedondo
                  tono="principal"
                  ancho
                  disabled={abierta.cantidad <= 0}
                  onClick={() => {
                    ponerLa(abierta);
                    setAbierta(null);
                    setFalta(null);
                  }}
                >
                  {yaEstaba ? 'Guardar' : 'Añadir'}
                  <IconoHecho size={18} />
                </BotonRedondo>
              </div>
            </div>
            {editaPrecios && antes !== null && !abierta.rechazada && (
              <div className="mt-e2 flex min-h-[28px] flex-wrap items-center gap-x-e2 text-secundario tabular-nums text-texto-tenue">
                <span>
                  La última vez, {comoDinero(antes)}
                  {cambio !== null && (
                    <>
                      {' · '}
                      <b
                        className={
                          cambio.sube ? 'font-semibold text-mal' : 'font-semibold text-bien'
                        }
                      >
                        {cambio.frase}
                      </b>
                    </>
                  )}
                </span>
                {abierta.precio === null && (
                  <BotonRedondo
                    tono="texto"
                    chico
                    onClick={() => {
                      setAbierta({ ...abierta, precio: antes });
                    }}
                  >
                    Vale lo mismo
                  </BotonRedondo>
                )}
              </div>
            )}
            {falta !== null && (
              <p role="alert" className="mt-e2 text-secundario font-semibold text-mal">
                {falta}
              </p>
            )}
            <div className="-mx-e4 -mb-e2 mt-e1 flex flex-wrap justify-between">
              <BotonRedondo
                tono="texto"
                chico
                aria-expanded={conDetalle}
                onClick={() => {
                  setConDetalle(!conDetalle);
                }}
              >
                {conDetalle ? 'Menos' : 'Lote y caducidad'}
              </BotonRedondo>
              <BotonRedondo
                tono="texto"
                chico
                onClick={() => {
                  setAbierta(null);
                  setFalta(null);
                }}
              >
                Dejarlo
              </BotonRedondo>
            </div>
            {conDetalle && (
              <ElDetalle
                linea={abierta}
                alCambiar={(que) => {
                  setAbierta({ ...abierta, ...que });
                }}
              />
            )}
          </Bloque>
        </div>
      )}

      {lineas.length > 0 && (
        <Bloque titulo="Añadidos" junto={lineas.length}>
          <Filas>
            {lineas.map((l) => {
              const importe = loQueCobra(l);
              return (
                <li key={l.productoId} className="flex items-center">
                  <span className="min-w-0 flex-1 px-e2 -mx-e2">
                    <Fila
                      titulo={l.nombre}
                      debajo={[
                        cuantoLlega(l),
                        ...(editaPrecios && l.precio !== null
                          ? [
                              l.pesoVariable
                                ? `${comoDinero(l.precio)}/${l.unidadDeUso}`
                                : `a ${comoDinero(l.precio)}`,
                            ]
                          : []),
                      ].join(' · ')}
                      {...(l.rechazada
                        ? { etiquetas: <Pastilla tono="mal">No se acepta</Pastilla> }
                        : {})}
                      alPulsar={() => {
                        abrir(l);
                      }}
                    >
                      {editaPrecios && !l.rechazada && (
                        <b className="shrink-0 text-cuerpo font-semibold tabular-nums">
                          {importe === null ? (
                            <span className="text-secundario font-medium text-atencion">
                              Sin precio
                            </span>
                          ) : (
                            comoDinero(importe)
                          )}
                        </b>
                      )}
                    </Fila>
                  </span>
                  <BotonDeIcono
                    etiqueta={`Quitar ${l.nombre}`}
                    alPulsar={() => {
                      poner(lineas.filter((x) => x.productoId !== l.productoId));
                    }}
                  >
                    <IconoCerrar size={18} />
                  </BotonDeIcono>
                </li>
              );
            })}
          </Filas>
        </Bloque>
      )}

      {faltan.length > 0 && (
        <Bloque titulo="Lo de siempre" junto={`en ${proveedor.nombre}`}>
          <Filas>
            {faltan.map((p) => {
              const linea = comoLinea(p, p.hay, p.precioCentimos ?? null);
              const precio = elDeAntes(linea, escritoConIva);
              return (
                <li key={p.id}>
                  <Fila
                    titulo={p.nombre}
                    debajo={[
                      p.pesoVariable ? null : p.formato,
                      precio === null
                        ? null
                        : `${comoDinero(precio)}${p.pesoVariable ? `/${p.unidadDeUso}` : ''}`,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  >
                    <BotonMas
                      etiqueta={`Añadir ${p.nombre}`}
                      alPulsar={() => {
                        elegirDeSiempre(p);
                      }}
                    />
                  </Fila>
                </li>
              );
            })}
          </Filas>
        </Bloque>
      )}

      {escaneando && (
        <Escaner
          titulo="Escanear lo que has comprado"
          alLeer={(codigo) => void alLeerUnCodigo(codigo)}
          alCerrar={() => {
            setEscaneando(false);
          }}
        />
      )}

      {creando !== null && paraElAlta.data !== undefined && (
        <NuevoProducto
          abierta
          loQueHayLoDiceLaCompra
          codigo={creando.codigo}
          nombreDeEntrada={creando.nombre}
          proveedorDeEntrada={proveedor.id}
          alCerrar={() => {
            setCreando(null);
          }}
          alCrear={(productoId) => {
            void alCrear(productoId);
          }}
          categorias={paraElAlta.data.categorias}
          proveedores={paraElAlta.data.proveedores}
          puedeVerPrecios={paraElAlta.data.puedeVerPrecios}
          preciosConIva={paraElAlta.data.preciosConIva}
          territorio={paraElAlta.data.territorio}
        />
      )}

      {cambiandoElPapel && (
        <ElPapel
          papel={papel}
          numero={numero}
          fecha={fecha ?? hoy}
          hoy={hoy}
          alCerrar={() => {
            setCambiandoElPapel(false);
          }}
          alGuardar={(que) => {
            // Cambiar de papel cambia cómo vienen los precios, si aún no hay ninguno escrito.
            const otroPapel = que.papel !== papel && lineas.every((l) => l.precio === null);
            const iva = otroPapel ? que.papel === 'tique' : conIva;
            const nueva = que.fecha === hoy ? null : que.fecha;
            setPapel(que.papel);
            setNumero(que.numero);
            setFecha(nueva);
            setConIva(iva);
            poner(lineas, { papel: que.papel, numero: que.numero, fecha: nueva, conIva: iva });
            setCambiandoElPapel(false);
          }}
        />
      )}
    </Pagina>
  );
}

/** Lo que no siempre hace falta: lote, caducidad, nota y que venga mal. */
function ElDetalle({
  linea,
  alCambiar,
}: {
  readonly linea: LineaAMano;
  readonly alCambiar: (que: Partial<LineaAMano>) => void;
}) {
  return (
    <div className="mt-e2 grid gap-e3 sm:grid-cols-2">
      <Campo
        etiqueta="Lote"
        value={linea.lote}
        onChange={(e) => {
          alCambiar({ lote: e.currentTarget.value });
        }}
      />
      <Campo
        etiqueta="Caduca el"
        tipo="fecha"
        value={linea.caducaEl}
        onChange={(e) => {
          alCambiar({ caducaEl: e.currentTarget.value });
        }}
      />
      <div className="flex flex-col gap-e3 sm:col-span-2">
        <Campo
          etiqueta="Nota"
          value={linea.nota}
          onChange={(e) => {
            alCambiar({ nota: e.currentTarget.value });
          }}
        />
        <Interruptor
          etiqueta="No se acepta"
          ayuda="Viene mal: se devuelve y no entra en el almacén."
          puesto={linea.rechazada}
          alCambiar={(rechazada) => {
            alCambiar({ rechazada });
          }}
        />
      </div>
    </div>
  );
}

/** Con qué papel ha venido, su número y de qué día es. */
export function ElPapel({
  papel,
  numero,
  fecha,
  hoy,
  alCerrar,
  alGuardar,
}: {
  readonly papel: PapelDeCompra;
  readonly numero: string;
  readonly fecha: string;
  readonly hoy: string;
  readonly alCerrar: () => void;
  readonly alGuardar: (que: { papel: PapelDeCompra; numero: string; fecha: string }) => void;
}) {
  const [cual, setCual] = useState(papel);
  const [suNumero, setSuNumero] = useState(numero);
  const [suFecha, setSuFecha] = useState(fecha);
  const vale = suFecha !== '' && suFecha <= hoy;
  return (
    <Hoja
      abierta
      alCerrar={alCerrar}
      titulo="El papel de esta compra"
      pie={
        <Botones>
          <Boton tono="texto" onClick={alCerrar}>
            Dejarlo
          </Boton>
          <Boton
            tono="principal"
            disabled={!vale}
            onClick={() => {
              alGuardar({ papel: cual, numero: suNumero, fecha: suFecha });
            }}
          >
            Guardar
          </Boton>
        </Botones>
      }
    >
      <div className="flex flex-col gap-e4 pt-e3">
        <Segmentado
          ancho
          etiqueta="Qué papel es"
          opciones={[
            { valor: 'albaran', texto: 'Albarán' },
            // Solo si lo es el papel leído: una factura suelta se adjunta en Facturas.
            ...(papel === 'factura' ? [{ valor: 'factura' as const, texto: 'Factura' }] : []),
            { valor: 'tique', texto: 'Tique' },
          ]}
          valor={cual}
          alElegir={setCual}
        />
        <p className="text-secundario text-texto-suave">
          {cual === 'tique'
            ? 'Un tique no espera factura.'
            : cual === 'factura'
              ? 'Se guarda sola en Facturas, 6 años.'
              : 'Se queda esperando la factura del proveedor.'}
        </p>
        <Campo
          etiqueta="Número"
          ayuda="Si lo trae."
          value={suNumero}
          onChange={(e) => {
            setSuNumero(e.currentTarget.value);
          }}
        />
        <Campo
          etiqueta="De qué día es"
          tipo="fecha"
          max={hoy}
          value={suFecha}
          {...(vale ? {} : { error: 'Ese día todavía no ha llegado.' })}
          onChange={(e) => {
            setSuFecha(e.currentTarget.value);
          }}
        />
      </div>
    </Hoja>
  );
}

/** «4», «3 kg», y nunca «5000 g»: de mil para arriba, en kilos o litros. */
function cuanto(n: number, unidad: string): string {
  return unidad === 'ud' || n === 0 ? enLetra(n) : conUnidadDeUso(n, unidad);
}
