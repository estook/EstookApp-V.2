import { useEffect, useRef, useState } from 'react';
import {
  centimos,
  diaYMes,
  enEuros as enEurosDelDominio,
  fechaOperativa,
  masMeses,
} from '@estook/dominio';
import { Aviso, Cargando, ErrorEnCristiano, clases } from '@estook/ui';
import { IconoDocumento, IconoEditar, IconoHecho } from '@estook/iconos';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { NuevoProducto } from '../almacen/NuevoProducto.tsx';
import type { MisProductos, ProductoEnLista } from '../almacen/contrato.ts';
import type { AlbaranLeido, AlbaranYaRegistrado, FogonYYo } from '../fogon/contrato.ts';
import { usarLectura } from '../ganchos/usarLectura.ts';
import { usarPorPasos } from '../ganchos/usarPorPasos.ts';
import { usarRefrescarCompras } from '../ganchos/usarRefrescarCompras.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import { ElPapel } from './AMano.tsx';
import { ElProveedorDelPapel, type ElProveedor } from './ElProveedorDelPapel.tsx';
import { lasHojasDePaso, soltarLasHojas } from './hojasDePaso.ts';
import { LasHojas, type HojaDelPapel } from './LasHojas.tsx';
import { losOriginales, subirElPapel } from './papelDeFactura.ts';
import { RevisarFilaAFila } from './RevisarFilaAFila.tsx';
import type { AQuienSeCompra, LoRecibido, PapelDeCompra } from './contrato.ts';
import { Registrada, YaRegistrada } from './elFinal.tsx';
import { YaEstaba } from './YaEstaba.tsx';
import { usarLoYaContado } from '../ganchos/usarLoYaContado.ts';
import {
  comoProductoDeLaFila,
  comoVaElPrecio,
  conOtroProducto,
  laFila,
  loQueCobra,
  loQueEsElPapel,
  cuantoEntra,
  paraRegistrar,
  type FilaDelAlbaran,
} from './filaDelAlbaran.ts';
import { BotonRedondo, Pagina } from './piezas.tsx';

type Paso = 'hojas' | 'proveedor' | 'revisar' | 'confirmar';
const PASOS: readonly Paso[] = ['proveedor', 'revisar', 'confirmar'];
const DONDE = 'Registrar compra';

/**
 * «Con una foto o un PDF» (0199, apartado 21; la maqueta aprobada `compras-revisar-fila-a-fila`).
 *
 *   1. **Las hojas**: fotos y PDF, las que hagan falta, y «Enviar».
 *   2. **De quién es**: lo lee Estook del papel. Si es nuevo, se propone crearlo ya relleno.
 *   3. **La revisión, fila a fila**: cada línea con su producto, cuánto llega y a qué precio.
 *   4. **«¿Lo registro?»**, y la foto se guarda 3 meses con la compra.
 *
 * **Nada entra sin que una persona lo confirme**: la IA copia, Estook calcula y comprueba, y lo
 * que no cuadra se pregunta. Lo registra quien ve los precios de compra (el servidor lo exige).
 */
export function ConUnaFoto() {
  const { cliente } = usarSesion();
  const { parametros, ir, volver, deLaFactura } = usarPorPasos();
  const refrescar = usarRefrescarCompras();
  const fogon = usarLectura<FogonYYo>('fogon_y_yo', {});
  const deQuien = usarLectura<AQuienSeCompra>('a_quien_se_compra', {});
  const hoy = deQuien.data?.hoy ?? '';

  // Si se subió a Facturas y era un albarán, sus hojas vienen puestas (0199, 25).
  const [hojas, setHojas] = useState<readonly HojaDelPapel[]>(lasHojasDePaso);
  useEffect(soltarLasHojas, []);
  /** Si el papel es la factura: su fichero, ya subido. */
  const suFactura = useRef<string | null>(null);
  const [leyendo, setLeyendo] = useState(false);
  const leyendoAhora = useRef(0);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [leido, setLeido] = useState<AlbaranLeido | null>(null);
  const [proveedor, setProveedor] = useState<ElProveedor | null>(null);
  const [filas, setFilas] = useState<readonly FilaDelAlbaran[]>([]);
  const [papelMirado, setPapelMirado] = useState(false);
  const [papel, setPapel] = useState<PapelDeCompra>('albaran');
  const [numero, setNumero] = useState('');
  const [fecha, setFecha] = useState<string | null>(null);
  const [cambiandoElPapel, setCambiandoElPapel] = useState(false);
  const [creando, setCreando] = useState<string | null>(null);
  const paraElAlta = usarLectura<MisProductos>('mis_productos', { limite: '1' }, creando !== null);
  const [yaEsta, setYaEsta] = useState<{
    readonly cual: AlbaranYaRegistrado;
    readonly alRegistrar: boolean;
  } | null>(null);
  const [esOtro, setEsOtro] = useState(false);
  const [registrando, setRegistrando] = useState(false);
  const [recibido, setRecibido] = useState<LoRecibido | null>(null);
  const contado = usarLoYaContado();

  const pedido = parametros.get('paso') as Paso | null;
  const paso: Paso =
    leido === null || pedido === null || !PASOS.includes(pedido)
      ? 'hojas'
      : proveedor === null
        ? 'proveedor'
        : pedido === 'proveedor'
          ? 'revisar'
          : pedido;
  const irA = (cual: Paso) => {
    ir(cual === 'hojas' ? { registrar: 'foto' } : { registrar: 'foto', paso: cual });
  };
  const atras = () => {
    volver({ registrar: 'que' });
  };

  async function leer() {
    const esta = leyendoAhora.current + 1;
    leyendoAhora.current = esta;
    setLeyendo(true);
    setError(null);
    const fotos = hojas.map((h) => h.foto);
    const respuesta = await cliente.ejecutar<AlbaranLeido>('leer_albaran_con_fogon', {
      ...(fotos.length === 1 ? { foto: fotos[0] } : { fotos }),
    });
    // «Cancelar»: lo que llegue después no cambia nada.
    if (leyendoAhora.current !== esta) return;
    setLeyendo(false);
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    const l = respuesta.datos;
    const cuadra = l.suma === undefined || l.suma === 'cuadra';
    setLeido(l);
    setFilas(l.lineas.map((linea, i) => laFila(linea, `linea-${String(i)}`, cuadra)));
    setPapelMirado(false);
    setPapel(l.papel === 'tique' ? 'tique' : l.papel === 'factura' ? 'factura' : 'albaran');
    setNumero(l.numero ?? '');
    setFecha(l.fecha);
    setEsOtro(false);
    const seguro =
      l.proveedor?.como === 'seguro' && l.proveedor.id !== null && l.proveedor.nombre !== null
        ? { id: l.proveedor.id, nombre: l.proveedor.nombre }
        : null;
    setProveedor(seguro);
    setYaEsta(
      l.yaRegistrado === null || l.yaRegistrado === undefined
        ? null
        : { cual: l.yaRegistrado, alRegistrar: false },
    );
    irA(seguro === null ? 'proveedor' : 'revisar');
  }

  async function registrar(repetido = esOtro) {
    if (leido === null || proveedor === null) return;
    setRegistrando(true);
    setError(null);
    // Ha venido con su factura: se guarda tal como llegó, 6 años, y no hay que adjuntarla después.
    // Si no se puede subir, la compra entra igual: el papel se añade desde Facturas.
    const cobra = papel === 'factura' ? (leido.factura ?? null) : null;
    if (papel === 'factura' && suFactura.current === null) {
      const envioId = crypto.randomUUID();
      const fallo = await subirElPapel(cliente, envioId, losOriginales(hojas)).catch(() => true);
      if (fallo === null) suFactura.current = envioId;
    }
    const lineas = filas.flatMap((f) => {
      const linea = paraRegistrar(f);
      return linea === null ? [] : [linea];
    });
    const yaEstaban = await contado.mirar(
      filas.flatMap((f) => {
        const cuanto = cuantoEntra(f);
        return f.quitada || f.producto === null || cuanto === null
          ? []
          : [
              {
                productoId: f.producto.id,
                nombre: f.producto.nombre,
                unidadDeUso: f.producto.unidadDeUso,
                cuanto,
              },
            ];
      }),
      { fecha },
    );
    if (yaEstaban === null) {
      setRegistrando(false);
      return;
    }
    const respuesta = await cliente.ejecutar<LoRecibido>('recibir_albaran', {
      proveedor_id: proveedor.id,
      papel,
      ...(numero.trim() === '' ? {} : { numero: numero.trim() }),
      ...(fecha === null || fecha === hoy ? {} : { fecha }),
      ...(leido.lecturaId === null || leido.lecturaId === undefined
        ? {}
        : { lectura_id: leido.lecturaId }),
      ...(repetido ? { repetido: true } : {}),
      ...(papel === 'factura' && suFactura.current !== null ? { envio_id: suFactura.current } : {}),
      ...(cobra === null
        ? {}
        : {
            factura: {
              base_centimos: cobra.baseCentimos,
              total_centimos: cobra.totalCentimos,
              cargos_centimos: cobra.cargosCentimos,
            },
          }),
      ...(deLaFactura === null ? {} : { de_la_factura: deLaFactura }),
      ...(yaEstaban.length === 0 ? {} : { ya_estaban: yaEstaban }),
      lineas,
    });
    setRegistrando(false);
    if (!respuesta.ok) {
      const ya = respuesta.error.detalle?.['yaRegistrado'] as AlbaranYaRegistrado | undefined;
      if (respuesta.error.codigo === 'ya_registrado' && ya !== undefined) {
        setYaEsta({ cual: ya, alRegistrar: true });
        return;
      }
      setError(respuesta.error);
      return;
    }
    setRecibido(respuesta.datos);
    await refrescar();
  }

  async function alCrear(productoId: string) {
    const clave = creando;
    setCreando(null);
    const respuesta = await cliente.consultar<{ producto: ProductoEnLista }>('un_producto', {
      producto_id: productoId,
    });
    void refrescar();
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    const p = comoProductoDeLaFila(respuesta.datos.producto);
    setFilas((antes) => antes.map((f) => (f.clave === clave ? conOtroProducto(f, p, true) : f)));
  }

  // ── El final ───────────────────────────────────────────────────────────────
  if (recibido !== null && proveedor !== null) {
    return (
      <Registrada donde={DONDE} recibido={recibido} proveedorId={proveedor.id} papel={papel} />
    );
  }
  if (contado.pregunta !== null && proveedor !== null) {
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
  if (yaEsta !== null && paso !== 'hojas') {
    return (
      <YaRegistrada
        donde={DONDE}
        proveedor={proveedor?.nombre ?? ''}
        ya={yaEsta.cual}
        ocupado={registrando}
        alVolver={() => {
          setYaEsta(null);
          if (!yaEsta.alRegistrar) atras();
        }}
        alSeguir={() => {
          setEsOtro(true);
          setYaEsta(null);
          if (yaEsta.alRegistrar) void registrar(true);
        }}
      />
    );
  }

  // ── 1 · Las hojas, y mientras se leen ──────────────────────────────────────
  if (paso === 'hojas') {
    if (leyendo) {
      return (
        <Pagina
          donde={DONDE}
          alVolver={null}
          titulo="Leyendo el albarán…"
          guia={`${hojas.length === 1 ? '1 página' : `${String(hojas.length)} páginas`}. Aún no se ha guardado nada.`}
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
    if (fogon.isPending) {
      return (
        <Pagina donde={DONDE} alVolver={atras} titulo="Las hojas del albarán">
          <Cargando que="Fogón" lineas={2} />
        </Pagina>
      );
    }
    if (fogon.data?.habla !== true) {
      return (
        <Pagina donde={DONDE} alVolver={atras} titulo="Las hojas del albarán">
          <Aviso tono="info" titulo="Fogón no está disponible ahora">
            {fogon.data?.habla === false ? fogon.data.porque : 'Vuelve a intentarlo en un momento.'}{' '}
            Puedes apuntarlo a mano.
          </Aviso>
          <BotonRedondo
            tono="principal"
            ancho
            onClick={() => {
              ir({ registrar: 'mano' }, true);
            }}
          >
            Apuntarlo a mano
          </BotonRedondo>
        </Pagina>
      );
    }
    // Con el plan de gestión, las fotos del mes gastadas se dicen antes de hacer ninguna (0232, lámina 8).
    const fotos = fogon.data.queda.gestion?.fotos;
    if (fotos !== undefined && fotos.usadas >= fotos.de) {
      return (
        <Pagina donde={DONDE} alVolver={atras} titulo="Las hojas del albarán">
          <Aviso tono="info" titulo={`Ya has hecho las ${String(fotos.de)} fotos de este mes`}>
            {hoy === '' ? 'Vuelven el día 1.' : `Vuelven el ${elPrimeroDelQueViene(hoy)}.`}{' '}
            Mientras, los albaranes se apuntan a mano, sin límite.
          </Aviso>
          <BotonRedondo
            tono="principal"
            ancho
            onClick={() => {
              ir({ registrar: 'mano' }, true);
            }}
          >
            Apuntarlo a mano
          </BotonRedondo>
        </Pagina>
      );
    }
    return (
      <>
        {error !== null && (
          <div className="mx-auto mb-e3 w-full max-w-[680px]">
            <ErrorEnCristiano error={error} />
          </div>
        )}
        <LasHojas
          hojas={hojas}
          alCambiar={(nuevas) => {
            setHojas(nuevas);
            suFactura.current = null;
            // Otras hojas son otro papel: lo leído antes ya no vale.
            setLeido(null);
            setProveedor(null);
            setError(null);
          }}
          alEnviar={() => {
            void leer();
          }}
          alVolver={atras}
          yaLeido={leido !== null}
          alSeguirRevisando={() => {
            irA('revisar');
          }}
        />
      </>
    );
  }

  if (leido === null) return null;

  // ── 2 · De quién es el papel ───────────────────────────────────────────────
  if (paso === 'proveedor' || proveedor === null) {
    return (
      <ElProveedorDelPapel
        leido={
          leido.proveedor ?? {
            como: 'no_se_lee',
            id: null,
            nombre: null,
            delPapel: { nombre: null, nif: null, telefono: null, correo: null },
          }
        }
        alElegir={(p) => {
          setProveedor(p);
          irA('revisar');
        }}
        alVolver={atras}
      />
    );
  }

  // ── 3 · La revisión, fila a fila ───────────────────────────────────────────
  if (paso === 'revisar') {
    return (
      <>
        <RevisarFilaAFila
          leido={{ ...leido, papel, numero: numero.trim() === '' ? null : numero, fecha }}
          proveedor={proveedor}
          filas={filas}
          alCambiar={(cambiar, clave) => {
            setFilas((antes) =>
              antes.map((f) => (clave === undefined || f.clave === clave ? cambiar(f) : f)),
            );
          }}
          papelMirado={papelMirado}
          alMirarElPapel={() => {
            setPapelMirado(true);
          }}
          alCrear={setCreando}
          alVolver={atras}
          alCambiarLasHojas={() => {
            irA('hojas');
          }}
          alSiguiente={() => {
            irA('confirmar');
          }}
        />
        {creando !== null && paraElAlta.data !== undefined && (
          <NuevoProducto
            abierta
            loQueHayLoDiceLaCompra
            nombreDeEntrada={filas.find((f) => f.clave === creando)?.nombrePropuesto ?? ''}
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
      </>
    );
  }

  // ── 4 · ¿Lo registro? ──────────────────────────────────────────────────────
  const entran = filas.filter((f) => !f.quitada && f.producto !== null);
  const nuevos = entran.filter((f) => f.nuevo).length;
  const total = entran.reduce((s, f) => s + (loQueCobra(f) ?? 0), 0);
  const subidas = entran.filter((f) => (comoVaElPrecio(f).cambio ?? 0) >= 1).length;
  return (
    <Pagina
      donde={DONDE}
      alVolver={() => {
        volver({ registrar: 'foto', paso: 'revisar' });
      }}
      paso={[3, 3]}
      titulo="¿Lo registro?"
      guia={
        <span className="inline-flex flex-wrap items-center gap-x-e2">
          {loQueEsElPapel(proveedor.nombre, {
            ...leido,
            papel,
            numero: numero.trim() === '' ? null : numero,
            fecha,
          })}
          <button
            type="button"
            onClick={() => {
              setCambiandoElPapel(true);
            }}
            className="inline-flex min-h-toque items-center gap-e1 font-semibold text-[color-mix(in_oklab,var(--color-naranja)_62%,var(--color-texto))] [[data-cocina=si]_&]:text-texto"
          >
            <IconoEditar size={16} />
            Cambiar
          </button>
        </span>
      }
    >
      {error !== null && <ErrorEnCristiano error={error} />}
      {entran.length === 0 && (
        <Aviso tono="atencion" titulo="No entra ningún producto">
          Has quitado todas las líneas. Vuelve a la revisión para apuntar alguna.
        </Aviso>
      )}
      {/* En el móvil el total va arriba, a lo ancho: el dinero no se corta nunca. */}
      <div className="grid grid-cols-2 gap-[10px] sm:grid-cols-3">
        <Cifra numero={String(entran.length)}>productos entran en tu almacén</Cifra>
        <Cifra numero={`${enEuros(total)} €`} ancha>
          sin IVA
        </Cifra>
        <Cifra numero={String(subidas)}>
          {subidas === 1 ? 'ha subido de precio' : 'han subido de precio'}
        </Cifra>
      </div>
      {nuevos > 0 && (
        <p className="text-secundario text-texto-suave">
          {nuevos === 1 ? '1 producto es nuevo' : `${String(nuevos)} productos son nuevos`}: ya
          están en tu almacén.
        </p>
      )}
      <BotonRedondo
        tono="principal"
        ancho
        cargando={registrando}
        disabled={entran.length === 0}
        icono={<IconoHecho size={20} />}
        onClick={() => {
          void registrar();
        }}
      >
        {registrando ? 'Registrando' : 'Registrar la compra'}
      </BotonRedondo>
      {leido.lecturaId !== null && leido.lecturaId !== undefined && (
        <p className="text-center text-[0.84375rem] text-texto-suave">
          {papel === 'factura'
            ? 'La factura se guarda 6 años, en Facturas.'
            : `La foto del ${papel === 'tique' ? 'tique' : 'albarán'} se guarda 3 meses.`}
        </p>
      )}
      {cambiandoElPapel && hoy !== '' && (
        <ElPapel
          papel={papel}
          numero={numero}
          fecha={fecha ?? hoy}
          hoy={hoy}
          alCerrar={() => {
            setCambiandoElPapel(false);
          }}
          alGuardar={(que) => {
            setPapel(que.papel);
            setNumero(que.numero);
            setFecha(que.fecha);
            setEsOtro(false);
            setCambiandoElPapel(false);
          }}
        />
      )}
    </Pagina>
  );
}

/** «1 de enero»: el día en que vuelven las fotos. */
const elPrimeroDelQueViene = (hoy: string): string =>
  diaYMes(masMeses(fechaOperativa(`${hoy.slice(0, 7)}-01`), 1));

const enEuros = (c: number): string => enEurosDelDominio(centimos(c));

function Cifra({
  numero,
  ancha = false,
  children,
}: {
  readonly numero: string;
  /** En el móvil, a lo ancho y la primera. */
  readonly ancha?: boolean;
  readonly children: string;
}) {
  return (
    <div
      className={clases(
        'min-w-0 rounded-[18px] border border-borde bg-superficie p-e3 [box-shadow:var(--sombra-tarjeta)]',
        ancha && 'order-first col-span-2 sm:order-none sm:col-span-1',
      )}
    >
      <b className="block break-words text-[1.3125rem] font-bold tabular-nums">{numero}</b>
      <small className="block text-[0.8125rem] leading-snug text-texto-tenue">{children}</small>
    </div>
  );
}
