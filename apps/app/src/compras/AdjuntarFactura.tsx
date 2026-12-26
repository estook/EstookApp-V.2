import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { HOJAS_POR_LECTURA, type DatoQueFalta, type FacturaRevisada } from '@estook/dominio';
import { Aviso, Cargando } from '@estook/ui';
import { IconoAnadir, IconoChat, IconoDocumento } from '@estook/iconos';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import type { FacturaLeida, FogonYYo } from '../fogon/contrato.ts';
import { usarLasHojasGuardadas } from '../ganchos/usarLasHojasGuardadas.ts';
import { usarLectura } from '../ganchos/usarLectura.ts';
import { FACTURAS, PEDIDOS, rutaDeLaQueFalta, usarPorPasos } from '../ganchos/usarPorPasos.ts';
import { usarRefrescarCompras } from '../ganchos/usarRefrescarCompras.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import type {
  AQuienSeCompra,
  FacturaYaGuardada,
  LoConciliado,
  ParaConciliar,
  UnaFactura,
} from './contrato.ts';
import { diaYMes } from './cuandoFue.ts';
import {
  comoSeMandaLaRevision,
  laCuenta,
  laRevisionDeEntrada,
  laRevisionGuardada,
  SIN_DATOS,
  type CuentaDeLaFactura,
  type DatosDeLaFactura,
  type Revision,
} from './cuentaDeLaFactura.ts';
import { Sello } from './elFinal.tsx';
import { ElPapelDeLaFactura } from './ElPapelDeLaFactura.tsx';
import { ElProveedorDelPapel, type ElProveedor } from './ElProveedorDelPapel.tsx';
import { dejarLasHojas } from './hojasDePaso.ts';
import type { HojaDelPapel } from './LasHojas.tsx';
import { LosDatosDeLaFactura } from './LosDatosDeLaFactura.tsx';
import {
  comoImagen,
  cuantasHojas,
  lasHojasQueSeLeen,
  subirElPapel,
  type FicheroDeLaFactura,
} from './papelDeFactura.ts';
import { BotonRedondo, MosaicoDe, Opcion, Pagina } from './piezas.tsx';
import { RevisarLaFactura } from './RevisarLaFactura.tsx';
import { enEur } from './utilidades.ts';
import { VerLaFactura } from './VerLaFactura.tsx';

type Paso = 'papel' | 'quien' | 'datos' | 'revisar';
const DONDE = 'Adjuntar factura';

/** Lo que se dice de lo que no se ha leído bien. */
function queMirar(f: FacturaRevisada): string | null {
  const NOMBRE: Readonly<Record<DatoQueFalta, string>> = {
    numero: 'su número',
    fecha: 'su fecha',
    base: 'la base',
  };
  if (f.faltan.length > 0) {
    const cuales = f.faltan.map((d) => NOMBRE[d]);
    const ultima = cuales.pop() ?? '';
    return `No se ha podido leer ${cuales.length === 0 ? ultima : `${cuales.join(', ')} ni ${ultima}`}. Míralo en el papel.`;
  }
  return f.suma ? null : 'La base y el IVA que he leído no dan el total. Mira los importes.';
}

/**
 * «Adjuntar factura» (0199, apartado 25; la maqueta aprobada `compras-la-factura-y-los-dias`).
 *
 *   1. **El papel**: el PDF o las fotos, y «Enviar». O escribir los datos, sin Fogón.
 *   2. **La revisión**: lo que cobra, contra lo registrado. Si cuadra, solo se guarda.
 *
 * De quién es lo lee Estook, y solo pregunta si no está seguro. Lo que no se ha leído bien se mira
 * antes de comparar. **El papel se sube tal como llegó**, y se guarda 6 años con la factura.
 */
export function AdjuntarFactura() {
  const { cliente } = usarSesion();
  const navegar = useNavigate();
  const { parametros, ir, volver } = usarPorPasos(FACTURAS);
  const refrescar = usarRefrescarCompras();
  const fogon = usarLectura<FogonYYo>('fogon_y_yo', {});
  const deQuien = usarLectura<AQuienSeCompra>('a_quien_se_compra', {});
  // Una factura lleva la fecha del calendario, no la de la jornada.
  const hoy = deQuien.data?.hoyDelCalendario ?? deQuien.data?.hoy ?? '';
  // Desde «Sin factura todavía» o desde una compra: se sabe de quién se espera.
  const [de] = useState(parametros.get('de'));
  const [desdeLaCompra] = useState(parametros.get('compra'));
  const elEsperado = deQuien.data?.proveedores.find((p) => p.id === de) ?? null;

  const [ficheros, setFicheros] = useState<readonly FicheroDeLaFactura[]>([]);
  const [leyendo, setLeyendo] = useState(false);
  const leyendoAhora = useRef(0);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [leida, setLeida] = useState<FacturaLeida | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [esOtroPapel, setEsOtroPapel] = useState(false);
  const [proveedor, setProveedor] = useState<ElProveedor | null>(null);
  const [datos, setDatos] = useState<DatosDeLaFactura | null>(null);
  const [tocada, setTocada] = useState<{ clave: string; revision: Revision } | null>(null);
  const [viendo, setViendo] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [ya, setYa] = useState<FacturaYaGuardada | null>(null);
  const [guardada, setGuardada] = useState<{
    readonly id: string;
    readonly cuenta: CuentaDeLaFactura;
    readonly sinSuPapel: boolean;
  } | null>(null);
  /** El papel ya subido: si no cambia, no se sube dos veces. */
  const subido = useRef<{
    envioId: string;
    cuales: readonly FicheroDeLaFactura[];
    listo: Promise<boolean>;
  } | null>(null);

  const para = usarLectura<ParaConciliar>(
    'para_conciliar',
    { proveedor_id: proveedor?.id ?? '' },
    proveedor !== null,
  );

  const pedido = parametros.get('adjuntar') as Paso | null;
  const paso: Paso =
    pedido === 'datos'
      ? 'datos'
      : pedido === 'quien' && leida !== null
        ? 'quien'
        : pedido === 'revisar' && datos !== null && proveedor !== null
          ? 'revisar'
          : 'papel';
  const irA = (cual: Paso, sustituye = false) => {
    ir({ adjuntar: cual }, sustituye);
  };
  const atras = () => {
    volver({});
  };

  /** Sube el papel tal como llegó. Falso si no se ha podido: se vuelve a intentar al guardar. */
  function subir(): Promise<boolean> {
    if (subido.current?.cuales !== ficheros) {
      const envioId = crypto.randomUUID();
      const este = {
        envioId,
        cuales: ficheros,
        listo: subirElPapel(cliente, envioId, ficheros).then(
          (fallo) => fallo === null,
          () => false,
        ),
      };
      subido.current = este;
      void este.listo.then((bien) => {
        if (!bien && subido.current === este) subido.current = null;
      });
    }
    return subido.current.listo;
  }

  /** Lo leído, listo para comparar: o se pregunta de quién es, o se miran los datos. */
  function seguirCon(l: FacturaLeida, elegido: ElProveedor | null) {
    const f = l.factura;
    const suyo =
      elegido ??
      (l.proveedor.como === 'seguro' && l.proveedor.id !== null && l.proveedor.nombre !== null
        ? { id: l.proveedor.id, nombre: l.proveedor.nombre }
        : elEsperado !== null &&
            (l.proveedor.como === 'no_se_lee' || l.proveedor.id === elEsperado.id)
          ? { id: elEsperado.id, nombre: elEsperado.nombre }
          : null);
    if (suyo === null) {
      irA('quien');
      return;
    }
    setProveedor(suyo);
    if (l.yaGuardada !== null && elegido === null) {
      setYa(l.yaGuardada);
      return;
    }
    const mirar = queMirar(f);
    setAviso(mirar);
    if (mirar !== null || f.numero === null || f.fecha === null || f.baseCentimos === null) {
      irA('datos', elegido !== null);
      return;
    }
    setDatos({
      esAbono: f.esAbono,
      numero: f.numero,
      fecha: f.fecha,
      venceEl: f.venceEl,
      baseCentimos: f.baseCentimos,
      totalCentimos: f.totalCentimos,
      cargosCentimos: losCargos(f),
    });
    irA('revisar', elegido !== null);
  }

  async function leer() {
    const esta = leyendoAhora.current + 1;
    leyendoAhora.current = esta;
    setLeyendo(true);
    setError(null);
    // Se guarda mientras se lee: al revisarla ya está subido.
    void subir();
    let respuesta;
    try {
      const fotos = await lasHojasQueSeLeen(ficheros);
      respuesta = await cliente.ejecutar<FacturaLeida>('leer_factura_con_fogon', { fotos });
    } catch {
      if (leyendoAhora.current === esta) {
        setLeyendo(false);
        setAviso('No se ha podido abrir sus hojas. Escribe los datos, y el papel se guarda igual.');
        irA('datos');
      }
      return;
    }
    // «Cancelar»: lo que llegue después no cambia nada.
    if (leyendoAhora.current !== esta) return;
    setLeyendo(false);
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    setLeida(respuesta.datos);
    setProveedor(null);
    setDatos(null);
    if (respuesta.datos.otroPapel !== null) setEsOtroPapel(true);
    else seguirCon(respuesta.datos, null);
  }

  const clave = JSON.stringify([proveedor?.id, datos]);
  const deEntrada = useMemo(
    () =>
      datos === null || para.data === undefined
        ? null
        : laRevisionDeEntrada(
            datos,
            leida?.factura.albaranes ?? [],
            leida?.factura.lineas ?? [],
            para.data.albaranes,
            desdeLaCompra,
            para.data.cobraronDeMas,
          ),
    [datos, para.data, leida, desdeLaCompra],
  );
  const revision = tocada?.clave === clave ? tocada.revision : deEntrada;

  async function guardar(despues?: (facturaId: string) => void) {
    if (datos === null || proveedor === null || revision === null || para.data === undefined)
      return;
    setGuardando(true);
    setError(null);
    // Sin su papel también se guarda: se puede añadir después desde su ficha, y se dice.
    const noHaSubido = ficheros.length > 0 && !(await subir());
    const respuesta = await cliente.ejecutar<LoConciliado>('registrar_factura', {
      proveedor_id: proveedor.id,
      tipo: datos.esAbono ? 'abono' : 'factura',
      numero: datos.numero,
      fecha: datos.fecha,
      // Si el papel no lo dice, sale de su forma de pago.
      ...(datos.venceEl === null ? {} : { vence_el: datos.venceEl }),
      base_centimos: datos.baseCentimos,
      total_centimos: datos.totalCentimos,
      cargos_centimos: datos.cargosCentimos,
      ...comoSeMandaLaRevision(revision, para.data.albaranes),
      ...(noHaSubido || subido.current === null ? {} : { envio_id: subido.current.envioId }),
    });
    setGuardando(false);
    if (!respuesta.ok) {
      const laQueEsta = respuesta.error.detalle?.['yaRegistrado'] as FacturaYaGuardada | undefined;
      if (respuesta.error.codigo === 'ya_registrado' && laQueEsta !== undefined) setYa(laQueEsta);
      else setError(respuesta.error);
      return;
    }
    const cuenta = laCuenta(datos, revision, para.data.albaranes, para.data);
    void refrescar();
    if (despues !== undefined) despues(respuesta.datos.facturaId);
    else setGuardada({ id: respuesta.datos.facturaId, cuenta, sinSuPapel: noHaSubido });
  }

  const registrarLaQueFalta = (facturaId: string, numero: string) => {
    void navegar(rutaDeLaQueFalta(facturaId, numero, proveedor?.id ?? ''));
  };
  const empezarOtra = () => {
    setFicheros([]);
    setLeida(null);
    setProveedor(null);
    setDatos(null);
    setTocada(null);
    setYa(null);
    setGuardada(null);
    setAviso(null);
    subido.current = null;
    irA('papel', true);
  };

  // ── El final ───────────────────────────────────────────────────────────────
  if (guardada !== null && proveedor !== null && datos !== null) {
    return (
      <Guardada
        proveedor={proveedor.nombre}
        datos={datos}
        cuenta={guardada.cuenta}
        sinSuPapel={guardada.sinSuPapel}
        alReclamar={() => {
          ir({ reclamar: guardada.id }, true);
        }}
        alRegistrar={(numero) => {
          registrarLaQueFalta(guardada.id, numero);
        }}
        alAcabar={() => {
          ir({}, true);
        }}
        alAdjuntarOtra={empezarOtra}
        alVerla={() => {
          ir({ factura: guardada.id }, true);
        }}
      />
    );
  }
  if (ya !== null) {
    return (
      <YaGuardada
        ya={ya}
        esAbono={datos?.esAbono ?? leida?.factura.esAbono ?? false}
        proveedor={proveedor?.nombre ?? ''}
        hoy={hoy}
        alVerla={() => {
          ir({ factura: ya.id }, true);
        }}
        alAdjuntarOtra={empezarOtra}
        alVolver={() => {
          setYa(null);
        }}
      />
    );
  }

  // ── 1 · El papel, y mientras se lee ────────────────────────────────────────
  if (paso === 'papel') {
    if (leyendo) {
      return (
        <Pagina
          donde={DONDE}
          alVolver={null}
          titulo="Leyendo la factura…"
          guia="Aún no se ha guardado nada."
          sello={
            <span className="grid size-[88px] place-items-center rounded-[24px] bg-naranja-suave text-naranja motion-safe:animate-pulse">
              <IconoDocumento size={44} />
            </span>
          }
        >
          <div className="flex justify-center">
            <BotonRedondo
              onClick={() => {
                leyendoAhora.current += 1;
                setLeyendo(false);
              }}
            >
              Cancelar
            </BotonRedondo>
          </div>
        </Pagina>
      );
    }
    if (esOtroPapel && leida !== null && leida.otroPapel !== null) {
      const cual = leida.otroPapel === 'albaran' ? 'un albarán' : 'un tique';
      return (
        <Pagina
          donde={DONDE}
          alVolver={() => {
            setEsOtroPapel(false);
          }}
          titulo={`Esto es ${cual}, no una factura`}
          guia="Se registra como compra, y su género entra en tu almacén."
        >
          <Opcion
            principal
            mosaico={
              <MosaicoDe color="naranja">
                <IconoAnadir size={20} />
              </MosaicoDe>
            }
            titulo="Registrarlo como compra"
            debajo={
              cuantasHojas(ficheros) > HOJAS_POR_LECTURA
                ? 'Es largo: se registra por partes.'
                : 'Con las mismas hojas, sin volver a subirlas.'
            }
            alPulsar={() => {
              void comoHojasDelAlbaran(ficheros).then((hojas) => {
                dejarLasHojas(hojas);
                void navegar(`${PEDIDOS}?registrar=foto`);
              });
            }}
          />
          <Opcion
            mosaico={
              <MosaicoDe color="azul">
                <IconoDocumento size={20} />
              </MosaicoDe>
            }
            titulo="Es una factura"
            debajo="Seguir y compararla con tus compras."
            alPulsar={() => {
              setEsOtroPapel(false);
              seguirCon(leida, null);
            }}
          />
        </Pagina>
      );
    }
    return (
      <>
        {error !== null && (
          <div className="mx-auto mb-e3 w-full max-w-[680px]">
            <Aviso tono="atencion" titulo="No la he podido leer">
              {error.quePasa} También puedes escribir los datos: el papel se guarda igual.{' '}
              <button
                type="button"
                className="min-h-toque font-semibold underline"
                onClick={() => {
                  setError(null);
                  irA('datos');
                }}
              >
                Escribir los datos
              </button>
            </Aviso>
          </div>
        )}
        <ElPapelDeLaFactura
          ficheros={ficheros}
          fogonLee={fogon.data?.habla === true}
          yaLeida={leida !== null}
          alCambiar={(nuevos) => {
            setFicheros(nuevos);
            // Otras hojas son otra factura: lo leído antes ya no vale.
            setLeida(null);
            setProveedor(null);
            setDatos(null);
            setError(null);
            setAviso(null);
          }}
          alEnviar={() => {
            void leer();
          }}
          alSeguir={() => {
            if (leida === null) return;
            if (datos !== null) irA('revisar');
            else seguirCon(leida, proveedor);
          }}
          alEscribir={() => {
            irA('datos');
          }}
          alVolver={atras}
        />
      </>
    );
  }

  // ── De quién es, si no está claro ──────────────────────────────────────────
  if (paso === 'quien' && leida !== null) {
    return (
      <ElProveedorDelPapel
        donde={DONDE}
        paso={[1, 2]}
        deQue="factura"
        leido={leida.proveedor}
        alElegir={(p) => {
          seguirCon(leida, p);
        }}
        alVolver={atras}
      />
    );
  }

  // ── Escribir los datos ─────────────────────────────────────────────────────
  if (paso === 'datos') {
    if (de !== null && deQuien.isPending) {
      return (
        <Pagina donde={DONDE} alVolver={atras} paso={[1, 2]} titulo="Los datos de la factura">
          <Cargando que="el proveedor" lineas={3} />
        </Pagina>
      );
    }
    const f = leida?.factura;
    return (
      <LosDatosDeLaFactura
        donde={DONDE}
        hoy={hoy}
        aviso={aviso}
        proveedor={
          proveedor ??
          (elEsperado === null ? null : { id: elEsperado.id, nombre: elEsperado.nombre })
        }
        datos={datos ?? (f === undefined ? SIN_DATOS : { ...f, cargosCentimos: losCargos(f) })}
        papel={{ ficheros, leido: leida !== null, alCambiar: setFicheros }}
        siguiente="Siguiente"
        alSeguir={(nuevos, suProveedor) => {
          setDatos(nuevos);
          setProveedor(suProveedor);
          setAviso(null);
          irA('revisar');
        }}
        alVolver={atras}
      />
    );
  }

  // ── 2 · Lo que cobra, contra lo registrado ─────────────────────────────────
  if (datos === null || proveedor === null) return null;
  if (para.data === undefined || revision === null) {
    return (
      <Pagina ancha donde={DONDE} alVolver={atras} paso={[2, 2]} titulo="Revisa la factura">
        {para.isError ? (
          <Aviso tono="mal" titulo="No se ha podido leer sus compras">
            Vuelve a intentarlo dentro de un momento.
          </Aviso>
        ) : (
          <Cargando que="sus compras" lineas={4} />
        )}
      </Pagina>
    );
  }
  const hojas = ficheros.map((x) => comoImagen(x.primera));
  return (
    <>
      <RevisarLaFactura
        donde={DONDE}
        paso={[2, 2]}
        proveedor={proveedor.nombre}
        datos={datos}
        hoy={hoy}
        revision={revision}
        compras={para.data.albaranes}
        contra={para.data}
        lineas={leida?.factura.lineas ?? []}
        hojas={hojas.length === 0 ? null : hojas}
        guardar={datos.esAbono ? 'Guardar el abono' : 'Guardar la factura'}
        guardando={guardando}
        error={error}
        alCambiar={(nueva) => {
          setTocada({ clave, revision: nueva });
        }}
        alCambiarLosDatos={() => {
          irA('datos');
        }}
        alVerLaFactura={
          ficheros.length === 0
            ? null
            : () => {
                setViendo(true);
              }
        }
        alRegistrarLaQueFalta={(numero) => {
          void guardar((facturaId) => {
            registrarLaQueFalta(facturaId, numero);
          });
        }}
        alGuardar={() => {
          void guardar();
        }}
        alVolver={atras}
      />
      {viendo && (
        <VerLoElegido
          titulo={`${datos.esAbono ? 'Abono' : 'Factura'} ${datos.numero}`}
          ficheros={ficheros}
          alCerrar={() => {
            setViendo(false);
          }}
        />
      )}
    </>
  );
}

const losCargos = (f: FacturaRevisada): number =>
  f.cargos.reduce((s, c) => s + c.importeCentimos, 0);

/** Las mismas hojas, para leerlas como albarán. Si no caben todas, ninguna: se elige qué parte. */
async function comoHojasDelAlbaran(
  ficheros: readonly FicheroDeLaFactura[],
): Promise<readonly HojaDelPapel[]> {
  if (cuantasHojas(ficheros) > HOJAS_POR_LECTURA) return [];
  const hojas: HojaDelPapel[] = [];
  for (const f of ficheros) {
    const pdf = f.fichero.name.toLowerCase().endsWith('.pdf') ? f.nombre : null;
    for (const [i, foto] of (await lasHojasQueSeLeen([f])).entries()) {
      hojas.push({ clave: `${f.clave}-${String(i)}`, foto, pdf, original: f });
    }
  }
  return hojas;
}

/** Las hojas de lo que se acaba de elegir, todas, sin subirlas ni bajarlas. */
function VerLoElegido({
  titulo,
  ficheros,
  alCerrar,
}: {
  readonly titulo: string;
  readonly ficheros: readonly FicheroDeLaFactura[];
  readonly alCerrar: () => void;
}) {
  const [hojas, setHojas] = useState<readonly string[] | null>(null);
  const pedidas = useRef(false);
  if (!pedidas.current) {
    pedidas.current = true;
    void lasHojasQueSeLeen(ficheros).then(
      (listas) => {
        setHojas(listas.map(comoImagen));
      },
      () => {
        setHojas(ficheros.map((f) => comoImagen(f.primera)));
      },
    );
  }
  return <VerLaFactura titulo={titulo} hojas={hojas} alCerrar={alCerrar} />;
}

/** «Factura guardada»: y lo que toca después, si toca algo (la maqueta aprobada, 8). */
function Guardada({
  proveedor,
  datos,
  cuenta,
  sinSuPapel,
  alReclamar,
  alRegistrar,
  alAcabar,
  alAdjuntarOtra,
  alVerla,
}: {
  readonly proveedor: string;
  readonly datos: DatosDeLaFactura;
  readonly cuenta: CuentaDeLaFactura;
  readonly sinSuPapel: boolean;
  readonly alReclamar: () => void;
  readonly alRegistrar: (numero: string) => void;
  readonly alAcabar: () => void;
  readonly alAdjuntarOtra: () => void;
  readonly alVerla: () => void;
}) {
  const falta = cuenta.faltan.find((a) => a.enLaFactura === null && !a.noHaLlegado);
  const reclama = cuenta.estado.reclamaCentimos;
  const algoMas = falta !== undefined || reclama > 0;
  return (
    <Pagina
      donde={DONDE}
      alVolver={null}
      sello={<Sello />}
      titulo={datos.esAbono ? 'Abono guardado' : 'Factura guardada'}
      guia={
        <>
          {proveedor} · {datos.numero}
          <br />
          {cuenta.estado.frase}
        </>
      }
    >
      {sinSuPapel && (
        <Aviso tono="atencion" titulo="Su papel no se ha podido guardar">
          Los datos sí. Añádelo desde su ficha en un rato.
        </Aviso>
      )}
      {falta !== undefined ? (
        <Opcion
          principal
          mosaico={
            <MosaicoDe color="naranja">
              <IconoAnadir size={20} />
            </MosaicoDe>
          }
          titulo={`Registrar el albarán ${falta.numero}`}
          debajo="Se une solo a esta factura."
          alPulsar={() => {
            alRegistrar(falta.numero);
          }}
        />
      ) : (
        reclama > 0 && (
          <Opcion
            principal
            mosaico={
              <MosaicoDe color="rojo">
                <IconoChat size={20} />
              </MosaicoDe>
            }
            titulo={`Reclamar los ${enEur(reclama)}`}
            debajo="Con el mensaje ya escrito."
            alPulsar={alReclamar}
          />
        )
      )}
      <div className="mt-e2 flex flex-col items-center gap-e2">
        <BotonRedondo tono={algoMas ? 'secundario' : 'principal'} onClick={alAcabar}>
          Hecho
        </BotonRedondo>
        <span className="flex flex-wrap justify-center">
          <BotonRedondo tono="texto" onClick={alAdjuntarOtra}>
            Adjuntar otra
          </BotonRedondo>
          <BotonRedondo tono="texto" onClick={alVerla}>
            {datos.esAbono ? 'Ver el abono' : 'Ver la factura'}
          </BotonRedondo>
        </span>
      </div>
    </Pagina>
  );
}

/** Dos veces, no (la maqueta aprobada, 11). */
function YaGuardada({
  ya,
  esAbono,
  proveedor,
  hoy,
  alVerla,
  alAdjuntarOtra,
  alVolver,
}: {
  readonly ya: FacturaYaGuardada;
  readonly esAbono: boolean;
  readonly proveedor: string;
  readonly hoy: string;
  readonly alVerla: () => void;
  readonly alAdjuntarOtra: () => void;
  readonly alVolver: () => void;
}) {
  return (
    <Pagina
      donde={DONDE}
      alVolver={alVolver}
      titulo={esAbono ? 'Este abono ya está guardado' : 'Esta factura ya está guardada'}
      guia="No se guarda otra vez."
    >
      <Aviso tono="atencion" titulo={`${proveedor} · ${ya.numero}`}>
        {ya.quien === null ? 'Se adjuntó' : `La adjuntó ${ya.quien}`} el{' '}
        {diaYMes(ya.fecha, hoy === '' ? ya.fecha : hoy)}.
      </Aviso>
      <BotonRedondo tono="principal" ancho onClick={alVerla}>
        Ver la que ya está
      </BotonRedondo>
      <BotonRedondo ancho onClick={alAdjuntarOtra}>
        Adjuntar otra
      </BotonRedondo>
    </Pagina>
  );
}

// ── Cambiar una ya guardada ──────────────────────────────────────────────────

/** «Cambiar qué compras cubre»: la misma revisión, tal como se dejó. */
export function CambiarLaFactura({ facturaId }: { readonly facturaId: string }) {
  const { ir, volver } = usarPorPasos(FACTURAS);
  const factura = usarLectura<UnaFactura>('una_factura', { factura_id: facturaId });
  const f = factura.data?.factura;
  const para = usarLectura<ParaConciliar>(
    'para_conciliar',
    { proveedor_id: f?.proveedorId ?? '', factura_id: facturaId },
    f !== undefined,
  );
  const alVolver = () => {
    volver({ factura: facturaId });
  };
  if (factura.data === undefined || para.data === undefined) {
    return (
      <Pagina ancha donde="Cambiar la factura" alVolver={alVolver} titulo="Revisa la factura">
        {factura.isError || para.isError ? (
          <Aviso tono="mal" titulo="No se ha podido abrir esta factura">
            Vuelve a intentarlo dentro de un momento.
          </Aviso>
        ) : (
          <Cargando que="la factura" lineas={4} />
        )}
      </Pagina>
    );
  }
  return (
    <LaQueSeCambia
      guardada={factura.data}
      para={para.data}
      alVolver={alVolver}
      alAcabar={() => {
        ir({ factura: facturaId }, true);
      }}
    />
  );
}

function LaQueSeCambia({
  guardada,
  para: deEntrada,
  alVolver,
  alAcabar,
}: {
  readonly guardada: UnaFactura;
  readonly para: ParaConciliar;
  readonly alVolver: () => void;
  readonly alAcabar: () => void;
}) {
  const { cliente } = usarSesion();
  const navegar = useNavigate();
  const refrescar = usarRefrescarCompras();
  const f = guardada.factura;
  const dias = usarLectura<AQuienSeCompra>('a_quien_se_compra', {}).data;
  const hoy = dias?.hoyDelCalendario ?? dias?.hoy ?? '';
  const [proveedor, setProveedor] = useState<ElProveedor>({
    id: f.proveedorId,
    nombre: f.proveedor,
  });
  const [datos, setDatos] = useState<DatosDeLaFactura>({
    esAbono: f.tipo === 'abono',
    numero: f.numero,
    fecha: f.fecha,
    venceEl: f.venceEl,
    baseCentimos: f.baseCentimos,
    totalCentimos: f.totalCentimos,
    cargosCentimos: f.cargosCentimos ?? 0,
  });
  const [losDatosHanCambiado, setLosDatosHanCambiado] = useState(false);
  const [revision, setRevision] = useState(() => laRevisionGuardada(guardada));
  const [escribiendo, setEscribiendo] = useState(false);
  const [viendo, setViendo] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const deOtro = usarLectura<ParaConciliar>(
    'para_conciliar',
    { proveedor_id: proveedor.id, factura_id: f.id },
    proveedor.id !== f.proveedorId,
  );
  const para = proveedor.id === f.proveedorId ? deEntrada : deOtro.data;
  const papel = usarLasHojasGuardadas(guardada.papel, true);

  if (escribiendo) {
    return (
      <LosDatosDeLaFactura
        donde="Cambiar la factura"
        datos={datos}
        proveedor={proveedor}
        hoy={hoy}
        siguiente="Listo"
        alSeguir={(nuevos, suProveedor) => {
          if (suProveedor.id !== proveedor.id) {
            // De otro proveedor: lo marcado no es suyo.
            setRevision({
              marcadas: new Set(),
              delPapel: [],
              correcciones: new Map(),
              elBueno: new Map(),
              arreglaA: null,
            });
          }
          setDatos(nuevos);
          setProveedor(suProveedor);
          setLosDatosHanCambiado(true);
          setEscribiendo(false);
        }}
        alVolver={() => {
          setEscribiendo(false);
        }}
      />
    );
  }

  async function guardar(despues: () => void) {
    if (para === undefined) return;
    setGuardando(true);
    setError(null);
    const respuesta = await cliente.ejecutar<LoConciliado>('conciliar_factura', {
      factura_id: f.id,
      ...comoSeMandaLaRevision(revision, para.albaranes),
      ...(losDatosHanCambiado
        ? {
            datos: {
              proveedor_id: proveedor.id,
              numero: datos.numero,
              fecha: datos.fecha,
              vence_el: datos.venceEl,
              base_centimos: datos.baseCentimos,
              total_centimos: datos.totalCentimos,
              cargos_centimos: datos.cargosCentimos,
            },
          }
        : {}),
    });
    setGuardando(false);
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    await refrescar();
    despues();
  }

  return (
    <>
      <RevisarLaFactura
        donde="Cambiar la factura"
        proveedor={proveedor.nombre}
        datos={datos}
        hoy={hoy === '' ? datos.fecha : hoy}
        revision={revision}
        compras={para?.albaranes ?? []}
        contra={para ?? { yaFacturados: [], cobraronDeMas: [] }}
        lineas={[]}
        hojas={papel.hojas}
        guardar="Guardar los cambios"
        guardando={guardando}
        error={error}
        alCambiar={setRevision}
        alCambiarLosDatos={() => {
          setEscribiendo(true);
        }}
        alVerLaFactura={
          guardada.papel.length === 0
            ? null
            : () => {
                setViendo(true);
              }
        }
        alRegistrarLaQueFalta={(numero) => {
          void guardar(() => {
            void navegar(rutaDeLaQueFalta(f.id, numero, proveedor.id));
          });
        }}
        alGuardar={() => {
          void guardar(alAcabar);
        }}
        alVolver={alVolver}
      />
      {viendo && (
        <VerLaFactura
          titulo={`${datos.esAbono ? 'Abono' : 'Factura'} ${datos.numero}`}
          hojas={papel.hojas}
          noSePueden={papel.noSePueden}
          originales={guardada.papel}
          alCerrar={() => {
            setViendo(false);
          }}
        />
      )}
    </>
  );
}
