import { useState } from 'react';
import { HOJAS_POR_LECTURA, centimos, comoSePide, porCantidad } from '@estook/dominio';
import { puedeEditar } from '@estook/permisos';
import { Aviso, Campo, Cargando, ErrorEnCristiano, Interruptor } from '@estook/ui';
import { IconoBorrar, IconoCamara, IconoEditar, IconoHecho, IconoMas } from '@estook/iconos';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { usarLoQueGasta } from '../ganchos/usarLoQueGasta.ts';
import { comoDinero, type MisProductos, type ProductoEnLista } from '../almacen/contrato.ts';
import type { FotoParaLeer } from '../almacen/reducirFoto.ts';
import { type AlbaranLeido, type AlbaranYaRegistrado, type FogonYYo } from '../fogon/contrato.ts';
import { FotoParaFogon } from '../fogon/FotoParaFogon.tsx';
import { AvisoDelBorrador } from '../fogon/PedirleAFogon.tsx';
import { usarLectorDeMano } from '../ganchos/usarLectorDeMano.ts';
import { usarLectura } from '../ganchos/usarLectura.ts';
import { usarRefrescarCompras } from '../ganchos/usarRefrescarCompras.ts';
import { Escaner } from '../lector/Escaner.tsx';
import { pitar } from '../lector/pitar.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import {
  conLaLeida,
  enLetra,
  lasQueNoSalen,
  tocada,
  vaMedida,
  type LineaAlRecibir,
} from './albaranDeFogon.ts';
import { BuscarProducto } from './BuscarProducto.tsx';
import { cuantosProductos, type LoRecibido, type UnPedido } from './contrato.ts';
import { Registrada, YaRegistrada } from './elFinal.tsx';
import { YaEstaba } from './YaEstaba.tsx';
import { usarLoYaContado } from '../ganchos/usarLoYaContado.ts';
import {
  Bloque,
  BotonDeIcono,
  BotonRedondo,
  CajaDePrecio,
  CajaDeTexto,
  Contador,
  Filas,
  MosaicoDe,
  Opcion,
  Pagina,
  Pastilla,
  PieDeLaPagina,
} from './piezas.tsx';
import { comoPorRevisar, laPregunta, yaClara, type PorRevisar } from './porRevisar.ts';
import { RevisarLoLeido } from './RevisarLoLeido.tsx';
import { usarPorPasos } from '../ganchos/usarPorPasos.ts';
import { numeroEscrito } from './utilidades.ts';

type Linea = LineaAlRecibir;

/** El paso va en la dirección (`?paso=`): el «atrás» del móvil vuelve uno. */
type Paso = 'pregunta' | 'foto' | 'kilos' | 'cambios';

function lineasDelPedido(pedido: UnPedido): Linea[] {
  return pedido.lineas.map((l) => ({
    clave: l.id,
    lineaDePedidoId: l.id,
    productoId: l.productoId,
    producto: l.producto,
    formato: l.formato,
    factor: l.factor,
    unidadDeUso: l.unidadDeUso,
    pesoVariable: l.pesoVariable,
    pedida: l.cantidad,
    formatos: l.cantidad,
    kilos: '',
    precio: l.precioCentimos ?? null,
    importe: null,
    rechazada: false,
    lote: '',
    caducaEl: '',
    nota: '',
    conDetalle: false,
  }));
}

/** Recibir un pedido (`?pedido=…&recibir=1`): se lee, y se mira que todavía se pueda. */
export function RecibirElPedido({ pedidoId }: { readonly pedidoId: string }) {
  const { ir, volver } = usarPorPasos();
  const consulta = usarLectura<UnPedido>('un_pedido', { pedido_id: pedidoId });
  // Al registrarlo, el pedido deja de estar abierto: lo que se empezó se queda como estaba.
  const [empezado, setEmpezado] = useState<UnPedido | null>(null);
  const datos = consulta.data;
  // Un borrador también llega: se pidió por teléfono.
  const abierto = datos?.pedido.estado === 'enviado' || datos?.pedido.estado === 'borrador';
  if (empezado === null && datos !== undefined && abierto && datos.puedeTocar) {
    setEmpezado(datos);
  }
  if (empezado !== null) return <Recibir pedido={empezado} proveedor={null} />;

  return (
    <Pagina
      donde="Registrar compra"
      alVolver={() => {
        volver({ registrar: 'que' });
      }}
      titulo={datos === undefined ? 'Recibir un pedido' : `Pedido ${String(datos.pedido.numero)}`}
    >
      {consulta.isError ? (
        <Aviso tono="mal" titulo="No se ha podido abrir este pedido">
          Puede que ya no esté, o que sea de otro local.
        </Aviso>
      ) : datos === undefined ? (
        <Cargando que="el pedido" lineas={4} />
      ) : (
        <>
          <Aviso
            tono="info"
            titulo={
              datos.pedido.estado === 'cancelado'
                ? 'Está cancelado'
                : abierto
                  ? 'No lo puedes recibir'
                  : 'Ya está registrado'
            }
          >
            {datos.proveedor.nombre} · {cuantosProductos(datos.lineas.length)}
          </Aviso>
          <BotonRedondo
            tono="principal"
            ancho
            onClick={() => {
              ir({ pedido: pedidoId }, true);
            }}
          >
            Ver el pedido
          </BotonRedondo>
        </>
      )}
    </Pagina>
  );
}

/**
 * Recibir lo que llega (M7; en páginas desde la 0199).
 *
 * «Al recibir, lo primero que pregunta es **"¿entero o con cambios?"**: entero son dos toques»
 * (Manifiesto 12). Y con cambios **solo se toca lo que no cuadra**: todo viene puesto como se pidió.
 *
 * ── Lo que no se puede suponer ───────────────────────────────────────────────
 *
 * El peso variable. «Se pide en piezas y entra en kilos reales» (Manifiesto 29): dos lubinas no
 * pesan lo mismo dos días seguidos, así que aunque haya llegado entero, **se pregunta lo que dice la
 * báscula**, y solo eso.
 *
 * ── Quien no ve precios también recibe ───────────────────────────────────────
 *
 * Un cocinero recibe el camión y no ve un precio: entra al que se esperaba, y el de verdad lo pondrá
 * la factura. No se le enseña ni se le pide ningún importe.
 */
function Recibir({
  pedido,
  proveedor,
}: {
  readonly pedido: UnPedido | null;
  /** Para lo que llega sin pedido. */
  readonly proveedor: { readonly id: string; readonly nombre: string } | null;
}) {
  const { cliente, permisos } = usarSesion();
  const gasta = usarLoQueGasta();
  const { parametros, ir, volver, deLaFactura } = usarPorPasos();
  const refrescar = usarRefrescarCompras();
  const editaPrecios = puedeEditar(permisos, 'dato.precio_de_compra');

  const proveedorId = pedido?.proveedor.id ?? proveedor?.id ?? '';
  const nombreDelProveedor = pedido?.proveedor.nombre ?? proveedor?.nombre ?? '';

  const elPaso = parametros.get('paso');
  const paso: Paso =
    elPaso === 'foto' || elPaso === 'kilos' || elPaso === 'cambios'
      ? elPaso
      : pedido === null
        ? 'foto'
        : 'pregunta';
  const irA = (cual: Paso) => {
    ir({
      ...(pedido === null
        ? { registrar: 'foto', de: proveedorId }
        : { pedido: pedido.pedido.id, recibir: '1' }),
      paso: cual,
    });
  };

  const [lineas, setLineas] = useState<Linea[]>(pedido === null ? [] : lineasDelPedido(pedido));
  const [numero, setNumero] = useState(deLaFactura?.numero ?? '');
  const [apuntando, setApuntando] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [falta, setFalta] = useState<string | null>(null);
  const [recibido, setRecibido] = useState<LoRecibido | null>(null);
  const contado = usarLoYaContado();
  /** Qué se estaba registrando al preguntar si ya estaba contado. */
  const [elEntero, setElEntero] = useState(false);
  const [loQueFalto, setLoQueFalto] = useState<{ productoId: string; cantidad: number }[]>([]);
  /**
   * El lector (entrega L): «recibir un pedido: escanear marca la línea del
   * albarán». Cada caja que se escanea marca su línea; así se ve de un vistazo
   * qué falta por llegar antes de firmar.
   */
  const [escaneando, setEscaneando] = useState(false);
  const [escaneadas, setEscaneadas] = useState<ReadonlySet<string>>(new Set());
  const [ultimoLeido, setUltimoLeido] = useState<string | null>(null);
  /**
   * La foto del albarán (Fogón 1 · 2, 0098): lo leído rellena las líneas, y se marca lo
   * que ha tocado Fogón y lo del pedido que no sale en la foto, para revisarlo.
   */
  const fogon = usarLectura<FogonYYo>('fogon_y_yo', {});
  const conFogon = fogon.data?.habla === true;
  const [deFogon, setDeFogon] = useState<ReadonlySet<string>>(new Set());
  const [leidoPorFogon, setLeidoPorFogon] = useState<AlbaranLeido | null>(null);
  /** Lo leído que no está claro: hasta contestarlo, no se puede apuntar (0199, apartado 18). */
  const [porRevisar, setPorRevisar] = useState<readonly PorRevisar[]>([]);
  const [papelMirado, setPapelMirado] = useState(false);
  const noSalen = lasQueNoSalen(lineas, deFogon, porRevisar);
  const quedaPorRevisar =
    porRevisar.length > 0 || ((leidoPorFogon?.dudas ?? []).length > 0 && !papelMirado);
  /**
   * Esa compra ya está apuntada: se enseña, y seguir lo decide una persona. `alSeguir` dice qué se
   * estaba registrando; nulo si se ha visto al leer la foto, antes de registrar nada.
   */
  const [yaEsta, setYaEsta] = useState<{
    readonly cual: AlbaranYaRegistrado;
    readonly alSeguir: { readonly entero: boolean } | null;
  } | null>(null);
  const [esOtroAlbaran, setEsOtroAlbaran] = useState(false);

  const irALaLinea = (clave: string) => {
    document.getElementById(`linea-${clave}`)?.scrollIntoView({ block: 'center' });
  };

  async function marcarLaLinea(codigo: string) {
    const respuesta = await cliente.consultar<MisProductos>('mis_productos', {
      texto: codigo,
      limite: '5',
    });
    const suyo = respuesta.ok
      ? respuesta.datos.productos.find((p) => p.codigoDeBarras === codigo)
      : undefined;
    const linea = suyo === undefined ? undefined : lineas.find((l) => l.productoId === suyo.id);
    if (linea === undefined) {
      pitar(false);
      setUltimoLeido(
        suyo === undefined
          ? `El ${codigo} no es de ningún producto de tu almacén.`
          : `${suyo.nombre} no está en este pedido.`,
      );
      return;
    }
    pitar(true);
    setEscaneadas((antes) => new Set([...antes, linea.clave]));
    setUltimoLeido(`${linea.producto} · marcado`);
    irALaLinea(linea.clave);
  }

  usarLectorDeMano(
    (codigo) => void marcarLaLinea(codigo),
    paso === 'cambios' &&
      !escaneando &&
      recibido === null &&
      yaEsta === null &&
      contado.pregunta === null,
  );

  const aPeso = lineas.filter((l) => l.pesoVariable && l.lineaDePedidoId !== null);

  function cambiar(clave: string, que: Partial<Linea>) {
    setFalta(null);
    setLineas((antes) => antes.map((l) => (l.clave === clave ? tocada(l, que) : l)));
  }

  function paraMandar(l: Linea) {
    const base = {
      ...(l.lineaDePedidoId === null ? {} : { linea_de_pedido_id: l.lineaDePedidoId }),
      producto_id: l.productoId,
      ...(l.rechazada ? { rechazada: true } : {}),
      ...(l.nota.trim() === '' ? {} : { nota: l.nota.trim() }),
      ...(l.lote.trim() === '' ? {} : { lote: l.lote.trim() }),
      ...(l.caducaEl === '' ? {} : { caduca_el: l.caducaEl }),
      ...(l.leido === undefined
        ? {}
        : {
            leido: {
              texto: l.leido.texto,
              unidad: l.leido.unidad,
              por_unidad: l.leido.porUnidad,
            },
          }),
    };
    if (vaMedida(l)) {
      const cantidad = numeroEscrito(l.kilos);
      return {
        ...base,
        cantidad,
        ...(l.pesoVariable || cantidad === null ? {} : { formatos: cantidad / l.factor }),
        ...(editaPrecios && l.importe !== null ? { importe_centimos: l.importe } : {}),
      };
    }
    return {
      ...base,
      formatos: l.formatos,
      ...(editaPrecios && (l.precio !== null || l.sinCargo === true)
        ? { precio_centimos: l.precio }
        : {}),
      // Lo que cobra la línea entera, si es lo que pone el papel: manda sobre el precio.
      ...(editaPrecios && l.importe !== null ? { importe_centimos: l.importe } : {}),
    };
  }

  /** Lo que el pedido tenía y no ha entrado: para pedirlo otra vez de un toque. */
  function calcularLoQueFalto(entero: boolean) {
    if (pedido === null || entero) return [];
    return lineas
      .filter((l) => l.pedida !== null && l.lineaDePedidoId !== null)
      .map((l) => {
        const pedida = l.pedida ?? 0;
        const noLlego = l.rechazada
          ? pedida
          : l.pesoVariable
            ? numeroEscrito(l.kilos) === 0
              ? pedida
              : 0
            : Math.max(
                0,
                pedida - (vaMedida(l) ? (numeroEscrito(l.kilos) ?? 0) / l.factor : l.formatos),
              );
        return { productoId: l.productoId, cantidad: noLlego };
      })
      .filter((f) => f.cantidad > 0);
  }

  async function apuntar(entero: boolean, esOtra = esOtroAlbaran) {
    const conKilos = entero ? aPeso : lineas.filter(vaMedida);
    const sinKilos = conKilos.filter((l) => !l.rechazada && numeroEscrito(l.kilos) === null);
    if (sinKilos.length > 0) {
      setFalta(
        `Dime cuánto ha llegado de verdad de ${sinKilos.map((l) => l.producto).join(', ')}: va a peso. Si no ha llegado nada, pon 0.`,
      );
      return;
    }
    if (!entero && lineas.length === 0) {
      setFalta('Añade lo que ha llegado.');
      return;
    }

    setApuntando(true);
    setError(null);
    const yaEstaban = await contado.mirar(
      lineas.map((l) => ({
        productoId: l.productoId,
        nombre: l.producto,
        unidadDeUso: l.unidadDeUso,
        cuanto: vaMedida(l)
          ? (numeroEscrito(l.kilos) ?? 0)
          : l.rechazada
            ? 0
            : (entero ? (l.pedida ?? 0) : l.formatos) * l.factor,
      })),
      pedido === null ? {} : { pedidoId: pedido.pedido.id },
    );
    if (yaEstaban === null) {
      setElEntero(entero);
      setApuntando(false);
      return;
    }
    const respuesta = await cliente.ejecutar<LoRecibido>('recibir_albaran', {
      ...(pedido === null ? { proveedor_id: proveedorId } : { pedido_id: pedido.pedido.id }),
      entero,
      ...(esOtra ? { repetido: true } : {}),
      ...(deLaFactura === null ? {} : { de_la_factura: deLaFactura }),
      ...(yaEstaban.length === 0 ? {} : { ya_estaban: yaEstaban }),
      ...(numero.trim() === '' ? {} : { numero: numero.trim() }),
      ...(entero
        ? aPeso.length === 0
          ? {}
          : { lineas: aPeso.map(paraMandar) }
        : { lineas: lineas.map(paraMandar) }),
    });
    setApuntando(false);

    if (!respuesta.ok) {
      const ya = respuesta.error.detalle?.['yaRegistrado'] as AlbaranYaRegistrado | undefined;
      if (respuesta.error.codigo === 'ya_registrado' && ya !== undefined) {
        setYaEsta({ cual: ya, alSeguir: { entero } });
        return;
      }
      setYaEsta(null);
      setError(respuesta.error);
      return;
    }
    setLoQueFalto(calcularLoQueFalto(entero));
    setRecibido(respuesta.datos);
    await refrescar();
  }

  async function leerElAlbaran(hojas: readonly FotoParaLeer[]) {
    const respuesta = await cliente.ejecutar<AlbaranLeido>('leer_albaran_con_fogon', {
      ...(pedido === null ? { proveedor_id: proveedorId } : { pedido_id: pedido.pedido.id }),
      ...(hojas.length === 1 ? { foto: hojas[0] } : { fotos: hojas }),
    });
    if (!respuesta.ok) return respuesta.error;
    const leido = respuesta.datos;
    const cuadra = leido.suma === undefined || leido.suma === 'cuadra';
    ponerLoClaro(leido.lineas.map((l, i) => comoPorRevisar(l, `fogon-${String(i)}`, cuadra)));
    setLeidoPorFogon(leido);
    if (numero.trim() === '' && leido.numero !== null) setNumero(leido.numero);
    setFalta(null);
    const ya = leido.yaRegistrado ?? null;
    setYaEsta(ya === null ? null : { cual: ya, alSeguir: null });
    irA('cambios');
    return null;
  }

  /** Lo que ya no tiene nada que preguntar, a la lista; lo demás, a «Revisa estos». */
  function ponerLoClaro(leidas: readonly PorRevisar[]) {
    const puestas = new Set(deFogon);
    const quedan: PorRevisar[] = [];
    let deja: Linea[] = lineas;
    for (const p of leidas) {
      const sale =
        laPregunta(p) === null
          ? conLaLeida(deja, puestas, yaClara(p), p.clave, editaPrecios)
          : null;
      if (sale === null) {
        quedan.push(p);
        continue;
      }
      deja = sale.lineas;
      puestas.add(sale.puesta);
    }
    setLineas(deja);
    setDeFogon(puestas);
    setPorRevisar(quedan);
  }

  function anadir(producto: ProductoEnLista) {
    setFalta(null);
    const ya = lineas.find((l) => l.productoId === producto.id);
    if (ya !== undefined) {
      irALaLinea(ya.clave);
      return;
    }
    setLineas((antes) => [
      ...antes,
      {
        clave: `extra-${producto.id}`,
        lineaDePedidoId: null,
        productoId: producto.id,
        producto: producto.nombre,
        formato: producto.formato,
        factor: producto.factor,
        unidadDeUso: producto.unidadDeUso,
        pesoVariable: producto.pesoVariable,
        pedida: null,
        formatos: 1,
        kilos: '',
        precio: producto.precioCentimos ?? null,
        importe: null,
        rechazada: false,
        lote: '',
        caducaEl: '',
        nota: '',
        conDetalle: false,
      },
    ]);
  }

  const donde =
    pedido === null
      ? `Lo que llega de ${nombreDelProveedor}`
      : `${nombreDelProveedor} · pedido ${String(pedido.pedido.numero)}`;

  if (recibido !== null) {
    return (
      <Registrada
        donde={donde}
        recibido={recibido}
        proveedorId={proveedorId}
        loQueFalto={loQueFalto}
      />
    );
  }
  if (contado.pregunta !== null) {
    return (
      <YaEstaba
        donde={donde}
        proveedor={nombreDelProveedor}
        pregunta={contado.pregunta}
        alVolver={contado.dejarlo}
        alGuardar={(ya) => {
          contado.contestar(ya);
          void apuntar(elEntero);
        }}
      />
    );
  }
  if (yaEsta !== null) {
    return (
      <YaRegistrada
        donde={donde}
        proveedor={nombreDelProveedor}
        ya={yaEsta.cual}
        ocupado={apuntando}
        alVolver={() => {
          setYaEsta(null);
        }}
        alSeguir={() => {
          setEsOtroAlbaran(true);
          if (yaEsta.alSeguir === null) setYaEsta(null);
          else void apuntar(yaEsta.alSeguir.entero, true);
        }}
      />
    );
  }

  const avisos = (
    <>
      {error !== null && <ErrorEnCristiano error={error} />}
      {falta !== null && (
        <Aviso tono="atencion" titulo="Falta un dato">
          {falta}
        </Aviso>
      )}
    </>
  );
  const elNumero = (
    <CajaDeTexto
      etiqueta="Nº del albarán"
      detras="si lo trae"
      valor={numero}
      alCambiar={(valor) => {
        setNumero(valor);
        setEsOtroAlbaran(false);
      }}
    />
  );
  const volverUnPaso = () => {
    setFalta(null);
    volver(
      pedido === null
        ? { registrar: 'foto' }
        : paso === 'pregunta'
          ? { registrar: 'que' }
          : { pedido: pedido.pedido.id, recibir: '1' },
    );
  };

  // ── ¿Ha llegado entero? ────────────────────────────────────────────────────
  if (paso === 'pregunta' && pedido !== null) {
    return (
      <Pagina
        donde="Registrar compra"
        alVolver={volverUnPaso}
        titulo="¿Ha llegado entero?"
        guia={`${nombreDelProveedor} · pedido ${String(pedido.pedido.numero)} · ${cuantosProductos(pedido.lineas.length)}`}
      >
        {avisos}
        <Opcion
          principal
          mosaico={
            <MosaicoDe color="verde">
              <IconoHecho size={20} />
            </MosaicoDe>
          }
          titulo="Sí, entero"
          debajo={
            apuntando
              ? 'Registrando…'
              : aPeso.length > 0
                ? 'Solo falta lo que ha pesado.'
                : 'Entra todo lo que pediste.'
          }
          ocupada={apuntando}
          alPulsar={() => {
            if (aPeso.length > 0) irA('kilos');
            else void apuntar(true);
          }}
        />
        {conFogon && (
          <Opcion
            mosaico={
              <MosaicoDe color="naranja">
                <IconoCamara size={20} />
              </MosaicoDe>
            }
            titulo="Con una foto del albarán"
            debajo={
              leidoPorFogon === null
                ? `Fogón lo compara con lo que pediste · ${gasta('leer_albaran')}`
                : 'Ya está leído: sigue revisándolo.'
            }
            disabled={apuntando}
            alPulsar={() => {
              irA(leidoPorFogon === null ? 'foto' : 'cambios');
            }}
          />
        )}
        <Opcion
          mosaico={
            <MosaicoDe color="rojo">
              <IconoEditar size={20} />
            </MosaicoDe>
          }
          titulo="Con cambios"
          debajo="Falta algo, sobra o viene mal."
          disabled={apuntando}
          alPulsar={() => {
            irA('cambios');
          }}
        />
        <div className="mt-e1">{elNumero}</div>
      </Pagina>
    );
  }

  // ── Con una foto, lo lee Fogón (0098) ──────────────────────────────────────
  if (paso === 'foto') {
    return (
      <Pagina
        donde={donde}
        alVolver={volverUnPaso}
        titulo="La foto del albarán"
        guia="Fogón rellena lo que ha llegado y tú lo revisas."
      >
        {avisos}
        {leidoPorFogon !== null ? (
          <Opcion
            principal
            mosaico={
              <MosaicoDe color="verde">
                <IconoHecho size={20} />
              </MosaicoDe>
            }
            titulo="Ya está leído"
            debajo="Sigue revisándolo."
            alPulsar={() => {
              irA('cambios');
            }}
          />
        ) : fogon.isPending ? (
          <Cargando que="Fogón" lineas={2} />
        ) : conFogon ? (
          <FotoParaFogon
            titulo="¿Te lo lee Fogón?"
            ayuda="Que se vea entero y sin sombras. También vale su PDF."
            boton="Foto del albarán"
            gasta="leer_albaran"
            alLeer={(foto) => leerElAlbaran([foto])}
            hojas={{
              boton: 'PDF o varias fotos',
              tope: HOJAS_POR_LECTURA,
              alLeer: leerElAlbaran,
            }}
          />
        ) : (
          <Aviso tono="info" titulo="Fogón no está disponible ahora">
            Puedes apuntarlo a mano.
          </Aviso>
        )}
      </Pagina>
    );
  }

  // ── Entero, pero con lo que va a peso ──────────────────────────────────────
  if (paso === 'kilos') {
    return (
      <Pagina
        donde={donde}
        alVolver={volverUnPaso}
        titulo="¿Cuánto ha pesado?"
        guia="Lo demás entra como lo pediste."
        pie={
          <PieDeLaPagina titulo={cuantosProductos(lineas.length)}>
            <BotonRedondo
              tono="principal"
              cargando={apuntando}
              onClick={() => {
                void apuntar(true);
              }}
            >
              {apuntando ? 'Registrando' : 'Registrar'}
            </BotonRedondo>
          </PieDeLaPagina>
        }
      >
        {avisos}
        <Bloque>
          <Filas>
            {aPeso.map((l) => (
              <li key={l.clave} className="py-[11px] first:pt-0 last:pb-0">
                <div className="flex items-center gap-e3">
                  <span className="min-w-0 flex-1">
                    <b className="block text-cuerpo font-semibold">{l.producto}</b>
                    <small className="block text-secundario text-texto-tenue">
                      En {l.unidadDeUso} · pediste{' '}
                      {comoSePide(l.pedida ?? 0, l.formato, l.factor, l.unidadDeUso)}
                    </small>
                  </span>
                  <Contador
                    de={`Cuánto ha llegado de ${l.producto}, en ${l.unidadDeUso}`}
                    valor={numeroEscrito(l.kilos)}
                    alCambiar={(n) => {
                      cambiar(l.clave, { kilos: n === null ? '' : enLetra(n) });
                    }}
                  />
                </div>
                {editaPrecios && (
                  <div className="mt-e2">
                    <CajaDePrecio
                      etiqueta="Lo que cobra, sin IVA"
                      nombre={`Lo que cobra ${l.producto}, sin IVA`}
                      valor={l.importe}
                      alCambiar={(importe) => {
                        cambiar(l.clave, { importe });
                      }}
                    />
                  </div>
                )}
              </li>
            ))}
          </Filas>
        </Bloque>
      </Pagina>
    );
  }

  // ── Con cambios: solo se toca lo que no cuadra ─────────────────────────────
  const cambios = lineas.filter(haCambiado).length;
  const importes = lineas.map(loQueCobraLaLinea);
  const suma = importes.reduce<number>((s, i) => s + (i ?? 0), 0);
  const sinPrecio = importes.filter((i) => i === null).length;
  return (
    <Pagina
      donde={donde}
      alVolver={volverUnPaso}
      titulo={pedido === null ? '¿Está todo bien?' : '¿Qué ha cambiado?'}
      guia={
        pedido === null
          ? 'Cambia lo que no haya llegado como dice el papel.'
          : 'Toca solo lo que no ha llegado como lo pediste.'
      }
      pie={
        <PieDeLaPagina
          titulo={
            pedido === null
              ? cuantosProductos(lineas.length)
              : cambios === 0
                ? 'Sin cambios'
                : cambios === 1
                  ? '1 cambio'
                  : `${String(cambios)} cambios`
          }
          {...(editaPrecios
            ? {
                debajo: `${comoDinero(suma)} sin IVA${sinPrecio > 0 ? ` · ${String(sinPrecio)} sin precio` : ''}`,
              }
            : {})}
        >
          <BotonRedondo
            tono="principal"
            cargando={apuntando}
            disabled={quedaPorRevisar || lineas.length === 0}
            onClick={() => {
              void apuntar(false);
            }}
          >
            {apuntando ? 'Registrando' : 'Registrar'}
          </BotonRedondo>
        </PieDeLaPagina>
      }
    >
      {avisos}
      {leidoPorFogon !== null && (
        <div className="flex flex-col gap-e3">
          <AvisoDelBorrador />
          {leidoPorFogon.otroProveedor !== null && (
            <Aviso tono="atencion" titulo="¿Es de otro proveedor?">
              El papel dice «{leidoPorFogon.otroProveedor}». Mira que sea el albarán de{' '}
              {nombreDelProveedor}.
            </Aviso>
          )}
          <RevisarLoLeido
            leido={leidoPorFogon}
            papelMirado={papelMirado}
            alMirarElPapel={() => {
              setPapelMirado(true);
            }}
            porRevisar={porRevisar}
            proveedorId={proveedorId}
            alContestar={(p) => {
              ponerLoClaro(porRevisar.map((x) => (x.clave === p.clave ? p : x)));
            }}
            alQuitar={(clave) => {
              setPorRevisar(porRevisar.filter((x) => x.clave !== clave));
            }}
          />
        </div>
      )}

      <BuscarProducto
        primeroDe={proveedorId}
        yaEstan={new Set(lineas.map((l) => l.productoId))}
        alElegir={anadir}
        alEscanear={() => {
          setEscaneando(true);
        }}
      />
      {(escaneadas.size > 0 || ultimoLeido !== null) && (
        <p aria-live="polite" className="text-secundario text-texto-suave">
          {escaneadas.size === 0
            ? ultimoLeido
            : `${String(escaneadas.size)} de ${String(lineas.length)} marcadas${ultimoLeido === null ? '' : ` · ${ultimoLeido}`}`}
        </p>
      )}
      {escaneando && (
        <Escaner
          titulo="Escanear lo que llega"
          seguido
          ultimo={ultimoLeido}
          alLeer={(codigo) => void marcarLaLinea(codigo)}
          alCerrar={() => {
            setEscaneando(false);
          }}
        />
      )}

      {lineas.length > 0 && (
        <Bloque>
          <Filas>
            {lineas.map((l) => (
              <UnaLinea
                key={l.clave}
                l={l}
                conPedido={pedido !== null}
                editaPrecios={editaPrecios}
                escaneada={escaneadas.has(l.clave)}
                leidaPorFogon={deFogon.has(l.clave)}
                noSaleEnLaFoto={noSalen.has(l.clave)}
                alCambiar={(que) => {
                  cambiar(l.clave, que);
                }}
                alQuitar={() => {
                  setLineas((antes) => antes.filter((x) => x.clave !== l.clave));
                }}
              />
            ))}
          </Filas>
        </Bloque>
      )}
      {elNumero}
    </Pagina>
  );
}

/** Lo que cobra una línea, sin IVA. Nulo: sin precio. */
function loQueCobraLaLinea(l: Linea): number | null {
  if (l.rechazada || l.sinCargo === true) return 0;
  if (l.importe !== null) return l.importe;
  if (l.precio === null) return null;
  const formatos = vaMedida(l) ? (numeroEscrito(l.kilos) ?? 0) / l.factor : l.formatos;
  return porCantidad(centimos(l.precio), formatos);
}

/** Cuántos formatos faltan (en negativo) o sobran. Nulo en lo que va a peso: no se cuenta en cajas. */
function diferencia(l: Linea): number | null {
  if (l.pedida === null || l.pesoVariable || l.rechazada) return null;
  const llegan = vaMedida(l) ? (numeroEscrito(l.kilos) ?? 0) / l.factor : l.formatos;
  return Number((llegan - l.pedida).toFixed(3));
}

const haCambiado = (l: Linea): boolean =>
  l.rechazada || l.pedida === null || (diferencia(l) ?? 0) !== 0;

/** Una línea: su nombre, cuántos, y lo demás detrás de «…». */
function UnaLinea({
  l,
  conPedido,
  editaPrecios,
  escaneada,
  leidaPorFogon,
  noSaleEnLaFoto,
  alCambiar,
  alQuitar,
}: {
  readonly l: Linea;
  readonly conPedido: boolean;
  readonly editaPrecios: boolean;
  readonly escaneada: boolean;
  readonly leidaPorFogon: boolean;
  readonly noSaleEnLaFoto: boolean;
  readonly alCambiar: (que: Partial<Linea>) => void;
  readonly alQuitar: () => void;
}) {
  const medida = vaMedida(l);
  const va = diferencia(l);
  const pidio =
    l.pedida === null
      ? conPedido
        ? 'sin pedir'
        : null
      : `pediste ${l.pesoVariable ? comoSePide(l.pedida, l.formato, l.factor, l.unidadDeUso) : enLetra(l.pedida)}`;
  return (
    <li id={`linea-${l.clave}`} className="py-e3 first:pt-0 last:pb-0">
      <div className="flex items-center gap-e2">
        <span className="min-w-0 flex-1">
          <b className="block text-cuerpo font-semibold leading-snug">{l.producto}</b>
          <small className="block text-secundario leading-snug text-texto-tenue">
            {[medida ? `En ${l.unidadDeUso}` : (l.formato ?? l.unidadDeUso), pidio]
              .filter(Boolean)
              .join(' · ')}
          </small>
          {l.leido !== undefined && (
            <small className="block break-words font-mono text-secundario text-texto-suave">
              {l.leido.texto}
              {l.leido.delPapel !== null &&
                ` · ${enLetra(l.leido.delPapel)} ${l.leido.unidad.toUpperCase()}`}
            </small>
          )}
          <span className="mt-[6px] flex flex-wrap gap-e1 empty:hidden">
            {l.rechazada && <Pastilla tono="mal">No se acepta</Pastilla>}
            {va !== null && va < 0 && <Pastilla tono="atencion">Falta {enLetra(-va)}</Pastilla>}
            {va !== null && va > 0 && <Pastilla>{enLetra(va)} de más</Pastilla>}
            {conPedido && l.pedida === null && !l.rechazada && <Pastilla>De más</Pastilla>}
            {escaneada && <Pastilla tono="bien">Escaneado</Pastilla>}
            {leidaPorFogon && <Pastilla>Leído por Fogón</Pastilla>}
            {noSaleEnLaFoto && <Pastilla tono="atencion">No sale en la foto</Pastilla>}
          </span>
        </span>
        {l.rechazada ? (
          <b className="shrink-0 text-cuerpo font-semibold">No entra</b>
        ) : (
          <Contador
            de={
              medida
                ? `Cuánto ha llegado de ${l.producto}, en ${l.unidadDeUso}`
                : `Cuántos de ${l.producto} han llegado`
            }
            valor={medida ? numeroEscrito(l.kilos) : l.formatos}
            alCambiar={(n) => {
              alCambiar(medida ? { kilos: n === null ? '' : enLetra(n) } : { formatos: n ?? 0 });
            }}
          />
        )}
        <BotonDeIcono
          etiqueta={`Más de ${l.producto}`}
          abierto={l.conDetalle}
          alPulsar={() => {
            alCambiar({ conDetalle: !l.conDetalle });
          }}
        >
          <IconoMas size={18} />
        </BotonDeIcono>
      </div>

      {/* En lo que va a peso, lo que cobra es lo que dice a cuánto sale el kilo: va a la vista. */}
      {editaPrecios && medida && !l.rechazada && (
        <div className="mt-e2">
          <CajaDePrecio
            etiqueta="Lo que cobra, sin IVA"
            nombre={`Lo que cobra ${l.producto}, sin IVA`}
            valor={l.importe}
            alCambiar={(importe) => {
              alCambiar({ importe });
            }}
          />
        </div>
      )}

      {l.conDetalle && (
        <div className="mt-e3 flex flex-col gap-e3 anima-desplegar">
          {editaPrecios && !medida && !l.rechazada && (
            <CajaDePrecio
              etiqueta="Precio, sin IVA"
              nombre={`Precio de cada ${(l.formato ?? l.unidadDeUso).toLowerCase()}, sin IVA`}
              valor={l.precio}
              alCambiar={(precio) => {
                alCambiar({ precio });
              }}
            />
          )}
          <Interruptor
            etiqueta="No se acepta"
            ayuda="Viene mal: se devuelve y no entra en el almacén."
            puesto={l.rechazada}
            alCambiar={(rechazada) => {
              alCambiar({ rechazada });
            }}
          />
          <div className="grid gap-e3 sm:grid-cols-2">
            <Campo
              etiqueta="Lote"
              value={l.lote}
              onChange={(e) => {
                alCambiar({ lote: e.currentTarget.value });
              }}
            />
            <Campo
              etiqueta="Caduca el"
              tipo="fecha"
              value={l.caducaEl}
              onChange={(e) => {
                alCambiar({ caducaEl: e.currentTarget.value });
              }}
            />
          </div>
          <Campo
            etiqueta="Nota"
            value={l.nota}
            onChange={(e) => {
              alCambiar({ nota: e.currentTarget.value });
            }}
          />
          {l.lineaDePedidoId === null && (
            <div>
              <BotonRedondo tono="texto" chico icono={<IconoBorrar size={16} />} onClick={alQuitar}>
                Quitar de la lista
              </BotonRedondo>
            </div>
          )}
        </div>
      )}
    </li>
  );
}
