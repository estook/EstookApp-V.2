import { useState } from 'react';
import { Aviso, Cargando, EstadoVacio } from '@estook/ui';
import { comoDinero } from '../almacen/contrato.ts';
import { usarAbiertoEnLaDireccion } from '../ganchos/usarAbiertoEnLaDireccion.ts';
import { usarLectura } from '../ganchos/usarLectura.ts';
import { Filtros } from './Comun.tsx';
import { cuandoFue } from './cuandoFue.ts';
import {
  comoSeLlamaElPapel,
  cuantosProductos,
  type AlbaranEnLista,
  type MisAlbaranes,
  type MisPedidos,
  type PedidoEnLista,
} from './contrato.ts';
import { Bloque, BotonRedondo, Fila, Filas, MosaicoDe, Pagina, Pastilla } from './piezas.tsx';
import { usarPorPasos } from '../ganchos/usarPorPasos.ts';

/** Lo que se puede mirar aquí, y cómo va en la dirección (`?ver=`). */
const LO_QUE_SE_VE = [
  'todo',
  'sin-factura',
  'incidencias',
  'devoluciones',
  'abiertos',
  'cancelados',
] as const;
type LoQueSeVe = (typeof LO_QUE_SE_VE)[number];

/** `?ver=llegado` es de los enlaces de antes: lleva a lo mismo que «Compras». */
export function loQueSeVe(ver: string | null): LoQueSeVe | null {
  if (ver === 'llegado') return 'todo';
  return LO_QUE_SE_VE.find((v) => v === ver) ?? null;
}

const COMO_LO_PIDE_LA_API = {
  todo: 'todos',
  'sin-factura': 'sin_factura',
  incidencias: 'con_incidencias',
  devoluciones: 'devoluciones',
} as const;

const CUANDO_NO_HAY: Readonly<Record<LoQueSeVe, readonly [string, string]>> = {
  todo: ['Todavía no has registrado ninguna compra', 'Cada compra que registres queda aquí.'],
  'sin-factura': ['Todas tus compras tienen su factura', 'Nada pendiente por aquí.'],
  incidencias: ['Todo ha llegado como lo pediste', 'Nada pendiente por aquí.'],
  devoluciones: ['Ninguna devolución', 'Se devuelve desde la compra en que llegó.'],
  abiertos: ['No hay pedidos abiertos', 'Los que hagas salen aquí hasta que llegan.'],
  cancelados: ['Ningún pedido cancelado', 'Los que canceles salen aquí, con quién lo hizo.'],
};

/** Cada cuántos se traen. «Ver más» suma otros tantos. */
const DE_CUANTOS = 50;

/** «Todo lo pedido y lo comprado» (0199): lo que era la lista de Pedidos y la de albaranes. */
export function TodoLoComprado({ ver }: { readonly ver: LoQueSeVe }) {
  const { ir, volver } = usarPorPasos();
  const [cuantas, setCuantas] = useState(DE_CUANTOS);
  const sonPedidos = ver === 'abiertos' || ver === 'cancelados';

  const compras = usarLectura<MisAlbaranes>('mis_albaranes', {
    vista: sonPedidos ? 'todos' : COMO_LO_PIDE_LA_API[ver],
    limite: String(sonPedidos ? DE_CUANTOS : cuantas),
  });
  const pedidos = usarLectura<MisPedidos>('mis_pedidos', {
    vista: ver === 'cancelados' ? 'cancelados' : 'abiertos',
    limite: String(sonPedidos ? cuantas : DE_CUANTOS),
  });

  const conPrecios = compras.data?.puedeVerPrecios === true;
  const deCompras = compras.data?.cuantos;
  const dePedidos = pedidos.data?.cuantos;
  const hoy = pedidos.data?.hoy ?? '';
  const lista = sonPedidos ? pedidos : compras;
  const hayMas = lista.data?.hayMas === true;
  const filas = sonPedidos ? pedidos.data?.pedidos.length : compras.data?.albaranes.length;
  const [titulo, frase] = CUANDO_NO_HAY[ver];

  return (
    <Pagina
      ancha
      donde="Compras"
      alVolver={() => {
        volver();
      }}
      titulo="Todo lo pedido y lo comprado"
    >
      <Filtros
        titulo="Qué ver"
        puesto={ver}
        alElegir={(valor) => {
          setCuantas(DE_CUANTOS);
          ir({ ver: valor }, true);
        }}
        opciones={[
          { valor: 'todo', texto: 'Compras' },
          ...(conPrecios
            ? [
                {
                  valor: 'sin-factura' as const,
                  texto: 'Sin factura',
                  cuantos: deCompras?.sinFactura ?? 0,
                },
              ]
            : []),
          {
            valor: 'incidencias',
            texto: 'Con incidencias',
            cuantos: deCompras?.conIncidencias ?? 0,
          },
          { valor: 'devoluciones', texto: 'Devoluciones' },
          {
            valor: 'abiertos',
            texto: 'Pedidos abiertos',
            cuantos: (dePedidos?.enviados ?? 0) + (dePedidos?.borradores ?? 0),
          },
          { valor: 'cancelados', texto: 'Cancelados' },
        ]}
      />

      {lista.isPending ? (
        <Cargando que={sonPedidos ? 'tus pedidos' : 'tus compras'} lineas={4} />
      ) : lista.isError ? (
        <Aviso tono="mal" titulo="No he podido leer esta lista">
          Vuelve a intentarlo dentro de un momento.
        </Aviso>
      ) : filas === 0 ? (
        <Bloque>
          <EstadoVacio
            compacto
            dibujo={sonPedidos ? 'pedidos' : 'albaranes'}
            acento="var(--color-app-almacen)"
            titulo={titulo}
            frase={frase}
          />
        </Bloque>
      ) : (
        <Bloque>
          <Filas>
            {sonPedidos
              ? pedidos.data?.pedidos.map((p) => (
                  <li key={p.id}>
                    <UnPedidoDeLaLista p={p} />
                  </li>
                ))
              : compras.data?.albaranes.map((a) => (
                  <li key={a.id}>
                    <UnaCompra a={a} hoy={hoy} conPrecios={conPrecios} conEtiquetas />
                  </li>
                ))}
          </Filas>
        </Bloque>
      )}

      {hayMas && (
        <div className="flex justify-center">
          <BotonRedondo
            tono="texto"
            onClick={() => {
              setCuantas((antes) => antes + DE_CUANTOS);
            }}
          >
            Ver más
          </BotonRedondo>
        </div>
      )}
    </Pagina>
  );
}

/** Una compra en una lista: «Carnes Aranda · Ayer · albarán 8812 · 212,40 €». Abre su ficha. */
export function UnaCompra({
  a,
  hoy,
  conPrecios,
  conEtiquetas = false,
}: {
  readonly a: AlbaranEnLista;
  readonly hoy: string;
  readonly conPrecios: boolean;
  readonly conEtiquetas?: boolean;
}) {
  const albaran = usarAbiertoEnLaDireccion('albaran');
  const devolucion = a.tipo === 'devolucion';
  const papel = comoSeLlamaElPapel(a.papel, a.numero);
  const faltanPrecios = a.sinValorar ?? 0;
  return (
    <Fila
      mosaico={<MosaicoDe nombre={a.proveedor} />}
      titulo={a.proveedor}
      debajo={[
        cuandoFue(a.fecha, hoy),
        devolucion ? 'devolución' : papel.charAt(0).toLowerCase() + papel.slice(1),
        ...(conEtiquetas && a.numeroDePedido !== null
          ? [`pedido ${String(a.numeroDePedido)}`]
          : []),
      ].join(' · ')}
      {...(conEtiquetas
        ? {
            etiquetas: (
              <>
                {a.conIncidencias && (
                  <Pastilla tono="atencion">
                    {a.falto === true ? 'Faltó algo' : 'Con incidencias'}
                  </Pastilla>
                )}
                {devolucion && <Pastilla>Devolución</Pastilla>}
                {conPrecios && a.facturaId !== null && <Pastilla tono="bien">Con factura</Pastilla>}
                {a.papel === 'tique' && a.facturaId === null && <Pastilla>Tique</Pastilla>}
                {conPrecios && a.papel !== 'tique' && a.facturaId === null && (
                  <Pastilla>Sin factura</Pastilla>
                )}
              </>
            ),
          }
        : {})}
      alPulsar={() => {
        albaran.abrir(a.id);
      }}
    >
      {conPrecios && (
        <span className="shrink-0 text-right">
          <b className="block text-cuerpo font-semibold tabular-nums">
            {devolucion ? '−' : ''}
            {comoDinero(a.totalCentimos)}
          </b>
          {faltanPrecios > 0 && (
            <small className="block text-secundario text-atencion">
              {faltanPrecios === 1 ? '1 sin precio' : `${String(faltanPrecios)} sin precio`}
            </small>
          )}
        </span>
      )}
    </Fila>
  );
}

function UnPedidoDeLaLista({ p }: { readonly p: PedidoEnLista }) {
  const pedido = usarAbiertoEnLaDireccion('pedido');
  return (
    <Fila
      mosaico={<MosaicoDe nombre={p.proveedor} />}
      titulo={p.proveedor}
      debajo={[
        `Pedido ${String(p.numero)}`,
        cuantosProductos(p.lineas),
        ...(p.estado === 'enviado'
          ? [
              p.llegaCuando === null
                ? 'sin fecha'
                : `${p.atrasado ? 'era para' : 'llega'} ${p.llegaCuando}`,
            ]
          : []),
      ].join(' · ')}
      etiquetas={
        p.atrasado ? (
          <Pastilla tono="mal">Retrasado</Pastilla>
        ) : p.estado === 'borrador' ? (
          <Pastilla tono="atencion">Sin enviar</Pastilla>
        ) : p.estado === 'cancelado' ? (
          <Pastilla>Cancelado</Pastilla>
        ) : (
          <Pastilla tono="bien">Enviado</Pastilla>
        )
      }
      alPulsar={() => {
        pedido.abrir(p.id);
      }}
    >
      {p.totalCentimos !== undefined && (
        <span className="shrink-0 text-right">
          <b className="block text-cuerpo font-semibold tabular-nums">
            {comoDinero(p.totalCentimos)}
          </b>
          {(p.sinPrecio ?? 0) > 0 && (
            <small className="block text-secundario text-texto-tenue">
              {String(p.sinPrecio)} sin precio
            </small>
          )}
        </span>
      )}
    </Fila>
  );
}
