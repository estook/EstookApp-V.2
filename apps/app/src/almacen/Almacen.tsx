import { Suspense, lazy } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Navigate, useNavigate } from 'react-router-dom';
import { puedeVer } from '@estook/permisos';
import { Cargando } from '@estook/ui';
import { usarAbiertoEnLaDireccion } from '../ganchos/usarAbiertoEnLaDireccion.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import { Resumen } from './Resumen.tsx';
import { Productos } from './Productos.tsx';
import { usarSinCabecera } from '../ganchos/laCabecera.ts';
import { usarLasVistasConAlgo } from '../ganchos/usarLasVistasConAlgo.ts';
import type { MisProductos } from './contrato.ts';

/**
 * La app de Almacén (M6).
 *
 * «El corazón. Lo que la app sabe que hay y lo que no. **Todas las demás leen de
 *  aquí**» (Manifiesto 12).
 *
 * ── Los cinco destinos, y por qué son estos ──────────────────────────────────
 *
 * Hasta M6½ las pestañas eran `Hoy · Productos · Pedidos · Más`, y **dos de las
 * cuatro no llevaban a ningún sitio**: «Pedidos» es M7 y enseñaba un cartel, y
 * «Más» era el cajón donde vivía Proveedores. La barra de navegación principal de
 * la app, en el aparato donde de verdad se usa Estook, con la mitad de los
 * botones vacíos.
 *
 * Ahora los cuatro contestan una pregunta y los cuatro funcionan:
 *
 * | Destino         | Su pregunta                                       |
 * | --------------- | ------------------------------------------------- |
 * | **Resumen**     | ¿Qué tengo que atender y cómo va?                 |
 * | **Productos**   | ¿Qué hay en cámara, cuánto cuesta y cuánto dura?  |
 * | **Movimientos** | ¿Qué ha entrado, qué ha salido y quién lo apuntó? |
 * | **Compras**     | ¿Qué pido, qué ha llegado y a qué precio?         |
 * | **Mermas**      | ¿Qué se ha tirado, cuánto ha costado y por qué?   |
 *
 * («Resumen» se llamaba «Hoy» hasta la entrega V, 0045; y las mermas fueron una
 * vista de Movimientos desde M6½ hasta el 26-sep, cuando salieron a la vista, 0051.)
 *
 * Y sobreviven a M7 y M8 sin volver a inventar un «Más»: los pedidos y las
 * facturas son **vistas de Compras**, y los recuentos y las mermas serán vistas
 * de Movimientos. Un destino nuevo por módulo es lo que llena una barra de cuatro
 * posiciones en dos módulos.
 *
 * ── La ficha se abre sin salir de la lista ───────────────────────────────────
 *
 * «La ficha se abre en panel lateral derecho **sin tapar la lista**» (B5), y en
 * móvil como una hoja. Por eso el producto abierto vive aquí y no dentro de cada
 * destino: se puede abrir desde los cuatro, y se cierra volviendo al mismo sitio.
 *
 * Y desde M7 vive **en la dirección**, `?producto=…`, no en un estado: la
 * caducidad de un lote en el Calendario lleva a su producto, la ficha de un
 * proveedor abre lo que te sirve, y la comparativa de precios abre el aceite.
 * Cuatro sitios que no están unos dentro de otros; con la dirección, ninguno
 * tiene que saber de los demás, y el botón de atrás del móvil cierra la ficha.
 *
 * ── Y dos cosas se cargan aparte ─────────────────────────────────────────────
 *
 * `FichaDeProducto` son **1.300 líneas** con sus tres hojas —apuntar entrada,
 * apuntar salida, ajustar la cámara—, y no hace falta hasta que alguien abre un
 * producto. `Movimientos` es un destino de cuatro, así que tres de cada cuatro
 * veces no se pinta. Las dos van detrás de un `lazy`, igual que la gráfica desde
 * M3 y por la misma razón: lo que el usuario nota es el tiempo, y bajar código que
 * no se va a pintar es tiempo.
 *
 * No es un apaño para cuadrar el presupuesto de tamaño —que «se mide y se
 * informa», no bloquea— sino lo que dice B7: **un módulo que no cumple su
 * presupuesto de velocidad no está terminado**, y abrir una app tiene 200 ms.
 */
const FichaDeProducto = lazy(async () => {
  const modulo = await import('./FichaDeProducto.tsx');
  return { default: modulo.FichaDeProducto };
});

const Movimientos = lazy(async () => {
  const modulo = await import('./Movimientos.tsx');
  return { default: modulo.Movimientos };
});

/**
 * Las mermas, aparte del resto de Movimientos.
 *
 * Es el quinto destino desde el 26-sep (antes, una vista de Movimientos): la merma
 * es una salida de género con motivo, pero la pantalla no se parece: lleva sus totales por partida, sus
 * filtros y su exportación. Cargarla con el libro sería bajar todo eso para
 * quien solo quiere ver lo que entró ayer.
 */
const Mermas = lazy(async () => {
  const modulo = await import('./Mermas.tsx');
  return { default: modulo.Mermas };
});

/**
 * El recuento, aparte también.
 *
 * Es la vista que menos se abre —se cuenta la cámara una vez al mes— y la que más
 * trae consigo: la lista entera con una casilla por producto y el lector del
 * fichero. Bajarla con el libro sería pagarla trescientas veces para usarla una.
 */
const Inventario = lazy(async () => {
  const modulo = await import('./Inventario.tsx');
  return { default: modulo.Inventario };
});

/**
 * El valor del almacén en cualquier fecha (M8 · 0078): una vista de Productos que
 * solo abre quien ve precios, así que no se baja con la lista.
 */
const ValorDelAlmacen = lazy(async () => {
  const modulo = await import('./ValorDelAlmacen.tsx');
  return { default: modulo.ValorDelAlmacen };
});

/**
 * El consumo (M8 · 0079, «Desviación» hasta el 9-oct): el food cost real y lo gastado
 * de verdad. La abre quien cierra inventarios, pocas veces: aparte.
 */
const Consumo = lazy(async () => {
  const modulo = await import('./Consumo.tsx');
  return { default: modulo.Consumo };
});

/**
 * Compras (M7), aparte de todo lo demás.
 *
 * Son cinco vistas con sus fichas —pedidos, recibir, albaranes, facturas,
 * proveedores y precios— y quien abre Almacén para ver lo que hay no tiene por
 * qué bajarse la conciliación de facturas. Se carga al entrar en Compras.
 */
const Compras = lazy(async () => {
  const modulo = await import('../compras/Compras.tsx');
  return { default: modulo.Compras };
});
const FichaDePedido = lazy(async () => {
  const modulo = await import('../compras/FichaDePedido.tsx');
  return { default: modulo.FichaDePedido };
});

export function Almacen({ destino, vista }: { readonly destino: string; readonly vista: string }) {
  const { cliente, permisos } = usarSesion();
  const llevaLasCompras = puedeVer(permisos, 'accion.enviar_pedidos');
  const producto = usarAbiertoEnLaDireccion('producto');
  const productoAbierto = producto.abierto;
  const setProductoAbierto = producto.abrir;

  // Las categorías y los proveedores los necesitan la ficha y el alta, y salen
  // de la misma consulta que la lista para no pedirlos dos veces.
  const contexto = useQuery({
    queryKey: ['mis_productos', '', '', false],
    queryFn: async (): Promise<MisProductos> => {
      const respuesta = await cliente.consultar<MisProductos>('mis_productos', {});
      if (!respuesta.ok) throw new Error(respuesta.error.codigo);
      return respuesta.datos;
    },
  });

  // «Sin precio», «Congelados» y «Desactivados», solo si tienen algo. Lo dice esta
  // pantalla y no la lista, que se desmonta al pasar a «Valor» (repaso del 10-oct).
  const enLasVistas = contexto.data?.cuantosEnLasVistas;
  usarLasVistasConAlgo(
    destino !== 'productos' || enLasVistas === undefined
      ? null
      : [
          ...(enLasVistas.sinPrecio > 0 ? ['sin-precio'] : []),
          ...(enLasVistas.congelados > 0 ? ['congelados'] : []),
          ...(enLasVistas.desactivados > 0 ? ['desactivados'] : []),
        ],
  );

  return (
    <>
      {destino === 'resumen' && <Resumen alAbrirProducto={setProductoAbierto} />}
      {destino === 'productos' && vista !== 'valor' && (
        <Productos vista={vista} alAbrirProducto={setProductoAbierto} />
      )}
      {destino === 'productos' && vista === 'valor' && (
        <Suspense fallback={<Cargando que="lo que vale tu almacén" forma="cifra" alto />}>
          <ValorDelAlmacen alAbrirProducto={setProductoAbierto} />
        </Suspense>
      )}
      {destino === 'movimientos' && vista !== 'inventario' && vista !== 'consumo' && (
        <Suspense fallback={<Cargando que="el libro de movimientos" forma="lista" lineas={6} />}>
          <Movimientos alAbrirProducto={setProductoAbierto} />
        </Suspense>
      )}
      {destino === 'mermas' && (
        <Suspense fallback={<Cargando que="las mermas" forma="lista-foto" lineas={5} />}>
          <Mermas alAbrirProducto={setProductoAbierto} />
        </Suspense>
      )}
      {destino === 'movimientos' && vista === 'inventario' && (
        <Suspense fallback={<Cargando que="el inventario" forma="lista" lineas={4} />}>
          <Inventario />
        </Suspense>
      )}
      {destino === 'movimientos' && vista === 'consumo' && (
        <Suspense fallback={<Cargando que="lo gastado de verdad" forma="cifra" alto />}>
          <Consumo />
        </Suspense>
      )}
      {destino === 'compras' && !llevaLasCompras && (
        <ElPedidoQueMeHanPedido alAbrirProducto={setProductoAbierto} />
      )}
      {destino === 'compras' && llevaLasCompras && (
        <Suspense fallback={<Cargando que="las compras" forma="lista-cara" lineas={4} />}>
          <Compras vista={vista} />
        </Suspense>
      )}

      {/*
        La ficha solo se monta cuando hay un producto abierto: asi el `lazy` no se
        descarga al entrar en Almacén, sino al abrir el primero. Y no se pierde
        nada por esperar, porque abrir una ficha ya trae su propia consulta.
      */}
      {productoAbierto !== null && (
        <Suspense fallback={<Cargando que="la ficha" />}>
          <FichaDeProducto
            key={productoAbierto}
            productoId={productoAbierto}
            alCerrar={producto.cerrar}
            categorias={contexto.data?.categorias ?? []}
            proveedores={contexto.data?.proveedores ?? []}
          />
        </Suspense>
      )}
    </>
  );
}

/**
 * Compras, para quien no las lleva (0199, 23): **no la ve**. La única puerta es el pedido que le han
 * pedido rellenar, que abre desde el chat o la campana; al cerrarlo está en el Resumen. Cualquier
 * otra dirección de Compras lleva al Resumen, y lo mismo lo niega el servidor.
 */
function ElPedidoQueMeHanPedido({
  alAbrirProducto,
}: {
  readonly alAbrirProducto: (id: string) => void;
}) {
  const navegar = useNavigate();
  const pedido = usarAbiertoEnLaDireccion('pedido');
  usarSinCabecera();
  if (pedido.abierto === null) return <Navigate to="/almacen/resumen" replace />;
  return (
    <>
      <Resumen alAbrirProducto={alAbrirProducto} />
      <Suspense fallback={null}>
        <FichaDePedido
          key={pedido.abierto}
          pedidoId={pedido.abierto}
          alCerrar={() => {
            navegar('/almacen/resumen', { replace: true });
          }}
        />
      </Suspense>
    </>
  );
}
