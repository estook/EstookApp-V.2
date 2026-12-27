import { useState } from 'react';
import { Aviso, Cargando, ErrorEnCristiano } from '@estook/ui';
import { IconoAnadir, IconoCamara, IconoEscanear } from '@estook/iconos';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { usarLoQueGasta } from '../ganchos/usarLoQueGasta.ts';
import { type FogonYYo } from '../fogon/contrato.ts';
import { usarLectura } from '../ganchos/usarLectura.ts';
import { usarRefrescarCompras } from '../ganchos/usarRefrescarCompras.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import { leerAMedias } from './aMedias.ts';
import { cuandoFue, cuandoSeDejo } from './cuandoFue.ts';
import {
  NOMBRE_DEL_PAPEL,
  cuantosProductos,
  type AQuienSeCompra,
  type MisPedidos,
  type PedidoEnLista,
} from './contrato.ts';
import { Bloque, CajaDeBuscar, MosaicoDe, Opcion, Pagina } from './piezas.tsx';
import { usarMiClaveDeAMedias } from './usarMiClaveDeAMedias.ts';
import { usarPorPasos } from '../ganchos/usarPorPasos.ts';

/** «llega hoy», «era para ayer», «sin fecha». */
function cuandoLlega(p: PedidoEnLista): string {
  if (p.llegaCuando === null) return 'sin fecha';
  return p.atrasado ? `era para ${p.llegaCuando}` : `llega ${p.llegaCuando}`;
}

/**
 * «¿Qué ha llegado?» (0199): **primero lo que se pidió con Estook**, para que nada entre dos veces;
 * si no, con una foto o a mano. Y lo que se dejó a medias, para seguir.
 */
export function QueHaLlegado() {
  const { parametros, ir, volver, deLaFactura } = usarPorPasos();
  const abiertos = usarLectura<MisPedidos>('mis_pedidos', { vista: 'abiertos', limite: '100' });
  const fogon = usarLectura<FogonYYo>('fogon_y_yo', {});
  const gasta = usarLoQueGasta();
  const clave = usarMiClaveDeAMedias();
  const aMedias = clave === null ? [] : leerAMedias(clave);

  const hoy = abiertos.data?.hoy ?? '';
  // Lo de hoy y lo retrasado, primero; después por el día en que llega, y al final lo que no lo dice.
  const orden = (p: PedidoEnLista) =>
    p.llegaEl === null ? '9' : p.llegaEl === hoy ? '0' : `1${p.llegaEl}`;
  const pedidos = (abiertos.data?.pedidos ?? [])
    .filter((p) => p.estado === 'enviado')
    .sort((a, b) => orden(a).localeCompare(orden(b)));

  return (
    <Pagina
      donde="Registrar compra"
      alVolver={() => {
        volver();
      }}
      titulo={
        deLaFactura === null ? '¿Qué ha llegado?' : `Registra el albarán ${deLaFactura.numero}`
      }
      {...(deLaFactura !== null
        ? { guia: 'Al registrarlo se une solo a su factura.' }
        : pedidos.length > 0
          ? { guia: 'Si lo pediste con Estook, está aquí.' }
          : {})}
    >
      {abiertos.isPending ? (
        <Cargando que="los pedidos que esperas" lineas={2} />
      ) : abiertos.isError ? (
        // Sin saber qué se espera, no se deja pensar que no hay nada: podría entrar dos veces.
        <Aviso tono="mal" titulo="No se ha podido leer lo que tienes pedido">
          Míralo en un momento antes de apuntar algo a mano: si lo pediste con Estook, se recibe
          desde su pedido.
        </Aviso>
      ) : (
        pedidos.map((p, i) => (
          <Opcion
            key={p.id}
            principal={i === 0 && p.llegaEl === hoy}
            mosaico={<MosaicoDe nombre={p.proveedor} />}
            titulo={p.proveedor}
            debajo={`Pedido ${String(p.numero)} · ${cuantosProductos(p.lineas)} · ${cuandoLlega(p)}`}
            alPulsar={() => {
              ir({ pedido: p.id, recibir: '1' });
            }}
          />
        ))
      )}

      {pedidos.length > 0 && (
        <h2 className="mt-e3 text-cuerpo font-semibold">No lo pedí con Estook</h2>
      )}
      {fogon.data?.habla === true && (
        <Opcion
          mosaico={
            <MosaicoDe color="naranja">
              <IconoCamara size={20} />
            </MosaicoDe>
          }
          titulo="Con una foto o un PDF"
          debajo={`Fogón lee el albarán o el tique entero · ${gasta('leer_albaran')}`}
          alPulsar={() => {
            ir({ registrar: 'foto' });
          }}
        />
      )}
      <Opcion
        mosaico={
          <MosaicoDe color="azul">
            <IconoEscanear size={20} />
          </MosaicoDe>
        }
        titulo="A mano"
        debajo="Buscas o escaneas cada producto."
        alPulsar={() => {
          // Es el albarán que esperaba una factura: ya se sabe de quién es (0199, 25).
          const prov = parametros.get('prov');
          ir({ registrar: 'mano', ...(prov === null || prov === '' ? {} : { de: prov }) });
        }}
      />

      {aMedias.length > 0 && (
        <>
          <h2 className="mt-e3 text-cuerpo font-semibold">La dejaste a medias</h2>
          {aMedias.slice(0, 3).map((c) => (
            <Opcion
              key={c.proveedorId}
              mosaico={<MosaicoDe nombre={c.proveedor} />}
              titulo={c.proveedor}
              debajo={`${cuandoSeDejo(c.en)} · ${cuantosProductos(c.lineas.length)}`}
              alPulsar={() => {
                ir({ registrar: 'mano', de: c.proveedorId });
              }}
            />
          ))}
        </>
      )}
    </Pagina>
  );
}

const sinAcentos = (t: string) =>
  t
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();

/** Sin buscar, los de las últimas compras: casi siempre es uno de ellos. */
const LOS_DE_SIEMPRE = 8;

/** «¿A quién se lo has comprado?»: los de siempre a un toque, y uno nuevo con solo su nombre. */
export function DeQuien({ como }: { readonly como: 'mano' }) {
  const { ir, volver } = usarPorPasos();
  return (
    <Pagina
      donde="Registrar a mano"
      alVolver={() => {
        volver({ registrar: 'que' });
      }}
      paso={[1, 2]}
      titulo="¿A quién se lo has comprado?"
    >
      <ListaDeProveedores
        alElegir={(p) => {
          ir({ registrar: como, de: p.id });
        }}
      />
    </Pagina>
  );
}

/**
 * Buscar a quién se le ha comprado: los de las últimas compras a un toque, y uno nuevo con solo
 * su nombre. La usan «A mano» y «Con una foto o un PDF», cuando el papel no dice de quién es.
 */
export function ListaDeProveedores({
  alElegir,
  textoDeEntrada = '',
}: {
  readonly alElegir: (proveedor: { readonly id: string; readonly nombre: string }) => void;
  readonly textoDeEntrada?: string;
}) {
  const { cliente } = usarSesion();
  const refrescar = usarRefrescarCompras();
  const consulta = usarLectura<AQuienSeCompra>('a_quien_se_compra', {});
  const [texto, setTexto] = useState(textoDeEntrada);
  const [creando, setCreando] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);

  const todos = consulta.data?.proveedores ?? [];
  const hoy = consulta.data?.hoy ?? '';
  const buscado = sinAcentos(texto);
  const salen =
    buscado === ''
      ? todos.slice(0, LOS_DE_SIEMPRE)
      : todos.filter((p) => sinAcentos(p.nombre).includes(buscado));
  const esUnoDeLosMios = todos.some((p) => sinAcentos(p.nombre) === buscado);

  async function crear() {
    setCreando(true);
    setError(null);
    const respuesta = await cliente.ejecutar<{ proveedorId: string; nombre: string }>(
      'crear_proveedor',
      {
        nombre: texto.trim(),
      },
    );
    setCreando(false);
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    void refrescar();
    alElegir({ id: respuesta.datos.proveedorId, nombre: respuesta.datos.nombre });
  }

  return (
    <>
      {error !== null && <ErrorEnCristiano error={error} />}
      <CajaDeBuscar etiqueta="Busca o escribe uno nuevo" valor={texto} alCambiar={setTexto} />
      {consulta.isPending ? (
        <Cargando que="tus proveedores" lineas={3} />
      ) : consulta.isError ? (
        <Aviso tono="mal" titulo="No se ha podido leer tus proveedores">
          Vuelve a intentarlo dentro de un momento.
        </Aviso>
      ) : (
        <>
          {salen.map((p) => (
            <Opcion
              key={p.id}
              mosaico={<MosaicoDe nombre={p.nombre} />}
              titulo={p.nombre}
              debajo={
                p.ultima === null
                  ? 'Sin compras todavía'
                  : `${cuandoFue(p.ultima.fecha, hoy)} · ${NOMBRE_DEL_PAPEL[p.ultima.papel].toLowerCase()}`
              }
              alPulsar={() => {
                alElegir(p);
              }}
            />
          ))}
          {buscado.length >= 2 && !esUnoDeLosMios && (
            <Opcion
              mosaico={
                <MosaicoDe color="naranja">
                  <IconoAnadir size={20} />
                </MosaicoDe>
              }
              titulo={`Añadir «${texto.trim()}»`}
              debajo="Proveedor nuevo. Lo demás lo completas cuando quieras."
              ocupada={creando}
              alPulsar={() => {
                void crear();
              }}
            />
          )}
          {todos.length === 0 && buscado === '' && (
            <Bloque>
              <p className="text-cuerpo text-texto-suave">Escribe el nombre de la tienda.</p>
            </Bloque>
          )}
        </>
      )}
    </>
  );
}
