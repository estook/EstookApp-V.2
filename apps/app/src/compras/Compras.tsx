import { puedeEditar, puedeVer } from '@estook/permisos';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { IconoAnadir, IconoDinero, IconoFlechaDerecha, IconoReparto } from '@estook/iconos';
import { Tarjeta, EstadoVacio, clases } from '@estook/ui';
import { usarAbiertoEnLaDireccion } from '../ganchos/usarAbiertoEnLaDireccion.ts';
import { EN_QUE_LOCAL } from '../ganchos/usarQueHacer.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import { FichaDeAlbaran } from './Albaranes.tsx';
import { AMano } from './AMano.tsx';
import { AdjuntarFactura, CambiarLaFactura } from './AdjuntarFactura.tsx';
import { Facturas } from './Facturas.tsx';
import { FichaDeFactura } from './FichaDeFactura.tsx';
import { ReclamarLaFactura } from './ReclamarLaFactura.tsx';
import { AQuienLePides } from './AQuienLePides.tsx';
import { ElPedido } from './ElPedido.tsx';
import { Pedidos } from './Pedidos.tsx';
import { BotonRedondo, BotonesDeLaCabecera } from './piezas.tsx';
import { Precios } from './Precios.tsx';
import { FichaDeProveedor, Proveedores } from './Proveedores.tsx';
import { DeQuien, QueHaLlegado } from './QueHaLlegado.tsx';
import { RecibirElPedido } from './Recibir.tsx';
import { ConUnaFoto } from './ConUnaFoto.tsx';
import { TodoLoComprado, loQueSeVe } from './TodoLoComprado.tsx';
import { usarPedirA } from '../ganchos/usarPedirA.ts';
import { usarPorPasos } from '../ganchos/usarPorPasos.ts';

/**
 * Almacén · Compras (M7).
 *
 * «¿Qué pido, qué ha llegado y a qué precio?» **Tres vistas** desde la experiencia
 * (0083), en el orden del día de un bar —se pide, llega y se paga; y a quién—:
 *
 * | Vista           | Qué contesta                                                       |
 * | --------------- | ------------------------------------------------------------------ |
 * | **Pedidos**     | ¿A quién le toca pedir hoy, qué llega y qué ha llegado ya?         |
 * | **Facturas**    | ¿Me cobran lo que ha llegado?                                      |
 * | **Proveedores** | ¿Quién me sirve, cuándo reparte, cómo se le pide y a qué precio?   |
 *
 * Eran cinco (Albaranes y Precios aparte) y Richi lo dijo claro: «demasiadas, y no
 * tiene sentido el orden». Lo que ha llegado está en Pedidos, porque ahí acaba un
 * pedido; los precios, plegados encima de los proveedores.
 *
 * ── Los dos botones, en las tres pestañas (0199) ─────────────────────────────
 *
 * «Hacer un pedido» y «Registrar compra» van junto al título. Registrar es **una
 * página por pasos**, y sus pasos van en la dirección (`?registrar=que|mano|foto`,
 * con `&de=<proveedor>`, o `?pedido=…&recibir=1`): el «atrás» del móvil vuelve uno.
 * «Todo lo pedido y lo comprado» es otra, con `?ver=`. Y **un pedido, otra** (0199, 24):
 * `?pedido=…`, desde donde sea, abre `ElPedido`, que se guarda solo. En Facturas, igual (0199, 25):
 * `?adjuntar=papel|quien|datos|revisar`, `?cambiar=<factura>` y `?reclamar=<factura>`.
 *
 * ── Las fichas se abren desde la dirección ───────────────────────────────────
 *
 * Un pedido se abre desde su lista, desde «Hoy», desde el widget del Panel y desde
 * su entrega en el Calendario. Por eso las fichas viven aquí y no dentro de cada
 * vista, y se abren con `?albaran=`, `?factura=` o `?proveedor=`: da igual en qué
 * vista se esté, y el botón de atrás las cierra.
 */
export function Compras({ vista }: { readonly vista: string }) {
  const { permisos } = usarSesion();
  const pedido = usarAbiertoEnLaDireccion('pedido');
  const albaran = usarAbiertoEnLaDireccion('albaran');
  const factura = usarAbiertoEnLaDireccion('factura');
  const proveedor = usarAbiertoEnLaDireccion('proveedor');

  const [parametros] = useSearchParams();
  const { ir } = usarPorPasos();
  const pedirA = usarPedirA();
  const [eligiendoAQuien, setEligiendoAQuien] = useState(false);

  const conPrecios = puedeVer(permisos, 'dato.precio_de_compra');
  // Aquí solo entra quien lleva las compras (0199, 23); un pedido suelto, el que han pedido rellenar.
  const puedeTocar = puedeEditar(permisos, 'accion.enviar_pedidos');
  // Registrar una compra, quien ve sus precios: vienen en el papel (0199, apartado 21).
  const puedeRegistrar = puedeTocar && puedeEditar(permisos, 'dato.precio_de_compra');

  // ── Las páginas por pasos: ocupan la pantalla entera ───────────────────────
  if (pedido.abierto !== null && parametros.get('recibir') === '1' && puedeRegistrar) {
    return <RecibirElPedido key={pedido.abierto} pedidoId={pedido.abierto} />;
  }
  // `?hacer=recibir` es de las acciones y de los avisos de antes: es «¿Qué ha llegado?».
  const registrar =
    parametros.get('registrar') ??
    (parametros.get('hacer') === 'recibir' && !parametros.has(EN_QUE_LOCAL) ? 'que' : null);
  if (vista === 'pedidos' && puedeRegistrar && registrar !== null) {
    const de = parametros.get('de');
    if (registrar === 'mano') {
      return de === null ? <DeQuien key="mano" como="mano" /> : <AMano key={de} proveedorId={de} />;
    }
    // Sin elegir proveedor antes: lo lee Estook del papel (0199, apartado 21).
    if (registrar === 'foto') return <ConUnaFoto key="foto" />;
    return <QueHaLlegado />;
  }
  // La factura, igual (0199, 25). `?hacer=nueva` es de las acciones y de los enlaces de antes.
  if (vista === 'facturas' && puedeEditar(permisos, 'dato.precio_de_compra')) {
    const cambiar = parametros.get('cambiar');
    if (cambiar !== null) return <CambiarLaFactura key={cambiar} facturaId={cambiar} />;
    const reclamar = parametros.get('reclamar');
    if (reclamar !== null) return <ReclamarLaFactura key={reclamar} facturaId={reclamar} />;
    if (
      parametros.has('adjuntar') ||
      (parametros.get('hacer') === 'nueva' && !parametros.has(EN_QUE_LOCAL))
    ) {
      return <AdjuntarFactura key="adjuntar" />;
    }
  }
  const ver = vista === 'pedidos' ? loQueSeVe(parametros.get('ver')) : null;

  return (
    <>
      {pedido.abierto !== null && <ElPedido key={pedido.abierto} pedidoId={pedido.abierto} />}
      {puedeTocar && ver === null && pedido.abierto === null && (
        <BotonesDeLaCabecera>
          <BotonRedondo
            icono={<IconoReparto size={20} />}
            onClick={() => {
              setEligiendoAQuien(true);
            }}
          >
            Hacer un pedido
          </BotonRedondo>
          {puedeRegistrar && (
            <BotonRedondo
              tono="principal"
              icono={<IconoAnadir size={20} />}
              onClick={() => {
                ir({ registrar: 'que' });
              }}
            >
              Registrar compra
            </BotonRedondo>
          )}
        </BotonesDeLaCabecera>
      )}
      {pedido.abierto === null && ver !== null && <TodoLoComprado ver={ver} />}
      {pedido.abierto === null && vista === 'pedidos' && ver === null && (
        <Pedidos
          alElegirAQuien={() => {
            setEligiendoAQuien(true);
          }}
        />
      )}
      {pedido.abierto === null && vista === 'proveedores' && (
        <div className="flex flex-col gap-e4">
          {/* Los precios, con quien los pone (0083): eran una pestaña aparte. */}
          {conPrecios && <LosPrecios />}
          <Proveedores />
        </div>
      )}
      {pedido.abierto === null &&
        vista === 'facturas' &&
        (conPrecios ? (
          <Facturas />
        ) : (
          // La factura es dinero entero. A quien no ve precios no se le enseña la
          // pantalla vacía como si no hubiera: se le dice por qué no la ve, y quién sí.
          <Tarjeta titulo="Facturas">
            <EstadoVacio
              dibujo="candado"
              titulo="Esto es cosa de quien ve los precios"
              frase="Las facturas las llevan los jefes y los gerentes."
              sinAccionPorque="Tu acceso no incluye los precios de compra."
            />
          </Tarjeta>
        ))}

      {eligiendoAQuien && (
        <AQuienLePides
          alElegir={async (proveedorId) => {
            const fallo = await pedirA(proveedorId);
            if (fallo === null) setEligiendoAQuien(false);
            return fallo;
          }}
          alCerrar={() => {
            setEligiendoAQuien(false);
          }}
        />
      )}

      {albaran.abierto !== null && (
        <FichaDeAlbaran
          key={albaran.abierto}
          albaranId={albaran.abierto}
          alCerrar={albaran.cerrar}
        />
      )}
      {factura.abierto !== null && conPrecios && (
        <FichaDeFactura
          key={factura.abierto}
          facturaId={factura.abierto}
          alCerrar={factura.cerrar}
        />
      )}
      {proveedor.abierto !== null && (
        <FichaDeProveedor
          key={proveedor.abierto}
          proveedorId={proveedor.abierto}
          alCerrar={proveedor.cerrar}
        />
      )}
    </>
  );
}

/**
 * Los precios, plegados encima de los proveedores (la experiencia, 0083).
 *
 * «Quién te lo deja mejor, qué ha subido y lo pactado» se mira una vez a la semana:
 * no merece una pestaña, pero sí estar a mano donde están quienes ponen los precios.
 * Se abre solo si se llega con `?ver=precios` (lo que era `/compras/precios`).
 */
function LosPrecios() {
  const [parametros] = useSearchParams();
  const [abiertos, setAbiertos] = useState(parametros.get('ver') === 'precios');
  return (
    <section className="overflow-hidden rounded-mayor border border-borde bg-superficie [background-image:var(--relleno-tarjeta)] [box-shadow:var(--sombra-tarjeta)]">
      <button
        type="button"
        aria-expanded={abiertos}
        onClick={() => {
          setAbiertos((antes) => !antes);
        }}
        className="flex w-full items-center gap-e3 px-e4 py-e3 text-left hover:bg-fondo/50"
      >
        <span
          aria-hidden
          className="grid size-10 shrink-0 place-items-center rounded-grande text-white"
          style={{
            background:
              'linear-gradient(140deg, color-mix(in srgb, var(--color-app-almacen) 92%, white), color-mix(in srgb, var(--color-app-almacen) 70%, black))',
          }}
        >
          <IconoDinero size={18} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-cuerpo font-semibold">Precios</span>
          <span className="block truncate text-secundario text-texto-suave">
            Quién te lo deja mejor, qué ha subido y lo pactado
          </span>
        </span>
        <span
          aria-hidden
          className={clases(
            'shrink-0 text-texto-tenue transition-transform duration-[--normal]',
            abiertos && 'rotate-90',
          )}
        >
          <IconoFlechaDerecha size={18} />
        </span>
      </button>
      {abiertos && (
        <div className="border-t border-borde p-e4 anima-desplegar">
          <Precios />
        </div>
      )}
    </section>
  );
}
