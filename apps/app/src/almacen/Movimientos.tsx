import { useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import {
  NOMBRE_CORTO_DEL_TRAMO,
  NOMBRE_DEL_TRAMO,
  TRAMOS_QUE_SE_MIRAN,
  desdeCuandoMira,
  type FechaOperativa,
  type TramoQueSeMira,
} from '@estook/dominio';
import { Aviso, Boton, Cargando, EstadoVacio, NadaConEso, Tarjeta } from '@estook/ui';
import {
  IconoCalendario,
  IconoEditar,
  IconoFlechaAbajo,
  IconoRejilla,
  IconoReparto,
  IconoSalir,
} from '@estook/iconos';
import { CajaDeBuscar } from '../compras/piezas.tsx';
import { usarEsMovil } from '../ganchos/usarEsMovil.ts';
import { usarLectura } from '../ganchos/usarLectura.ts';
import { usarListaLarga } from '../ganchos/usarListaLarga.ts';
import { usarQueEspere } from '../ganchos/usarQueEspere.ts';
import { comoSeLeeElDia, type MisMovimientos } from './contrato.ts';
import { agruparPorDia } from './elLibro.ts';
import { LineaDelLibro, Pastilla } from './piezasDelLibro.tsx';

/**
 * Almacén · Movimientos (M6½; sin las ventas desde la 0203).
 *
 * «El stock es un libro de movimientos» (regla 8), y aquí se lee: lo que entra, lo que sale, lo que se
 * tira y lo que se corrige, por día y con quién lo apuntó. El libro solo se añade: nada se cambia ni se
 * borra desde aquí, y lo mal apuntado se anula en la ficha del producto, que es lo que abre cada línea.
 *
 * **Lo que restan las ventas tiene su pestaña** (Richi, 19-dic: «hay que apartarlas, tapan todo lo
 * demás»). Con Estook TPV son cientos de líneas al día, y entre ellas no se veía lo que alguien hizo a
 * mano, que es lo que se viene a buscar.
 */

/** Los filtros: el `id` va en la dirección y el `tipo`, al servidor. */
const FILTROS = [
  { id: 'todo', nombre: 'Todo', tipo: undefined, icono: IconoRejilla },
  { id: 'entradas', nombre: 'Entradas', tipo: 'entrada', icono: IconoReparto },
  { id: 'salidas', nombre: 'Salidas', tipo: 'salida', icono: IconoSalir },
  // Lo corregido a mano y lo que corrigió un inventario, juntos: el servidor los suma.
  { id: 'ajustes', nombre: 'Ajustes', tipo: 'ajuste', icono: IconoEditar },
] as const;

export function Movimientos({
  alAbrirProducto,
}: {
  readonly alAbrirProducto: (id: string) => void;
}) {
  const navegar = useNavigate();
  const esMovil = usarEsMovil();
  const [texto, setTexto] = useState('');
  const [tramo, setTramo] = useState<TramoQueSeMira>('trimestre');
  /** El tramo siguiente, más largo: lo que ofrece el vacío. Ninguno si ya es el año. */
  const masAtras = TRAMOS_QUE_SE_MIRAN[TRAMOS_QUE_SE_MIRAN.indexOf(tramo) + 1];
  // Se busca en el servidor, en todo el tramo: se espera a que se deje de teclear.
  const buscado = usarQueEspere(texto, 300);

  // El filtro va en la dirección (`?tipo=entradas`), para que se pueda compartir y el botón de atrás lo
  // respete.
  const [parametros, ponerParametros] = useSearchParams();
  const pedido = parametros.get('tipo');
  const filtro = FILTROS.find((f) => f.id === pedido) ?? FILTROS[0];
  function filtrar(id: string) {
    const nuevos = new URLSearchParams(parametros);
    if (id === 'todo') nuevos.delete('tipo');
    else nuevos.set('tipo', id);
    ponerParametros(nuevos, { replace: true });
  }

  // La jornada de hoy la dice el servidor, nunca el navegador (regla 10): el primer viaje la trae, y con
  // ella se calcula desde cuándo se mira.
  const primero = usarLectura<MisMovimientos>('mis_movimientos', { limite: '1' }).data;
  const hoy = primero?.hoy ?? null;
  const consulta = usarListaLarga<MisMovimientos>(
    'mis_movimientos',
    {
      ...(filtro.tipo === undefined ? {} : { tipo: filtro.tipo }),
      // A la API de antes no se le manda, que no lo conoce: abajo se apartan igual.
      ...(primero?.sabeApartarLasVentas === true ? { sin_ventas: 'si' } : {}),
      ...(buscado.trim() === '' ? {} : { texto: buscado.trim() }),
      ...(hoy === null ? {} : { desde: desdeCuandoMira(tramo, hoy as FechaOperativa) }),
    },
    50,
    hoy !== null,
  );

  // Las direcciones de antes: «Ventas» era un filtro de esta lista.
  if (pedido === 'ventas') return <Navigate replace to="/almacen/movimientos/ventas" />;

  if (consulta.isPending || hoy === null) {
    return (
      <div className="py-e6">
        <Cargando que="los movimientos" forma="lista-foto" lineas={6} />
      </div>
    );
  }

  if (consulta.isError) {
    return (
      <Aviso tono="mal" titulo="No he podido leer los movimientos">
        Vuelve a intentarlo dentro de un momento.
      </Aviso>
    );
  }

  const lineas = consulta.data.pages
    .flatMap((p) => p.movimientos)
    .filter((m) => m.cobro === undefined);
  const porDia = agruparPorDia(lineas);

  return (
    <div className="flex flex-col gap-e4">
      <div className="flex flex-wrap items-center gap-[10px]">
        <div
          role="group"
          aria-label="Qué movimientos"
          className="flex max-w-full gap-[7px] overflow-x-auto [scrollbar-width:none] max-lg:-mx-e1 max-lg:w-full max-lg:px-e1"
        >
          {FILTROS.map(({ id, nombre, icono: Icono }) => (
            <Pastilla
              key={id}
              puesta={filtro.id === id}
              icono={<Icono size={17} aria-hidden className="max-lg:hidden" />}
              alPulsar={() => {
                filtrar(id);
              }}
            >
              {nombre}
            </Pastilla>
          ))}
        </div>
        <div className="min-w-0 flex-1 lg:min-w-[14rem]">
          <CajaDeBuscar
            etiqueta="Producto, persona o motivo"
            pista={esMovil ? 'Buscar' : 'Producto, persona o motivo'}
            valor={texto}
            alCambiar={setTexto}
          />
        </div>
        <HastaDonde tramo={tramo} alElegir={setTramo} />
      </div>

      {porDia.length === 0 ? (
        <Tarjeta>
          {buscado.trim() !== '' ? (
            // Lo buscado que no está: se ofrece borrarlo, no apuntar nada (V, punto 4).
            <NadaConEso
              buscado={buscado}
              frase="Prueba con menos letras, o mira más atrás."
              quitar="Borrar la búsqueda"
              alQuitar={() => {
                setTexto('');
              }}
            />
          ) : (
            <EstadoVacio
              compacto
              dibujo="libro"
              acento="var(--color-app-almacen)"
              titulo="Nada en este tramo"
              frase={`No hay movimientos en ${NOMBRE_DEL_TRAMO[tramo].toLowerCase()}. Lo que entra y lo que sale se apunta en cada producto.`}
              accion={
                <Boton
                  tono="secundario"
                  onClick={() => {
                    // Si se puede mirar más atrás, eso resuelve; si ya se mira el año, falta apuntar.
                    if (masAtras === undefined) navegar('/almacen/productos/todo');
                    else setTramo(masAtras);
                  }}
                >
                  {masAtras === undefined
                    ? 'Ir a Productos'
                    : `Mirar ${NOMBRE_DEL_TRAMO[masAtras].toLowerCase()}`}
                </Boton>
              }
            />
          )}
        </Tarjeta>
      ) : (
        porDia.map(([dia, delDia]) => (
          <section key={dia} className="flex flex-col gap-e1">
            <h2 className="text-secundario font-semibold text-texto-suave">
              {comoSeLeeElDia(dia, hoy)}
            </h2>
            <ul className="divide-y divide-borde rounded-mayor border border-borde bg-superficie px-e4 py-e1 [box-shadow:var(--sombra-tarjeta)]">
              {delDia.map((m) => (
                <li key={m.id}>
                  <LineaDelLibro
                    movimiento={m}
                    alAbrir={() => {
                      alAbrirProducto(m.productoId);
                    }}
                  />
                </li>
              ))}
            </ul>
          </section>
        ))
      )}

      {consulta.hasNextPage ? (
        <Boton
          tono="secundario"
          cargando={consulta.isFetchingNextPage}
          textoCargando="Trayendo"
          onClick={() => {
            void consulta.fetchNextPage();
          }}
        >
          Ver más
        </Boton>
      ) : (
        lineas.length > 0 && (
          <p className="text-secundario text-texto-suave">
            Eso es todo {NOMBRE_DEL_TRAMO[tramo].toLowerCase()}.
          </p>
        )
      )}
    </div>
  );
}

/** «3 meses»: hasta dónde se mira, en una pastilla que se despliega. */
function HastaDonde({
  tramo,
  alElegir,
}: {
  readonly tramo: TramoQueSeMira;
  readonly alElegir: (tramo: TramoQueSeMira) => void;
}) {
  return (
    <label className="relative inline-flex min-h-toque shrink-0 items-center rounded-redondo border border-borde-fuerte/60 bg-superficie text-secundario font-semibold text-texto hover:border-borde-fuerte">
      <span className="sr-only">Hasta dónde se mira</span>
      <IconoCalendario size={17} aria-hidden className="pointer-events-none absolute left-[14px]" />
      <select
        value={tramo}
        onChange={(e) => {
          alElegir(e.currentTarget.value as TramoQueSeMira);
        }}
        className="min-h-toque cursor-pointer appearance-none rounded-redondo bg-transparent pl-[38px] pr-[34px]"
      >
        {TRAMOS_QUE_SE_MIRAN.map((t) => (
          <option key={t} value={t} className="bg-superficie text-texto">
            {NOMBRE_CORTO_DEL_TRAMO[t]}
          </option>
        ))}
      </select>
      <IconoFlechaAbajo
        size={15}
        aria-hidden
        className="pointer-events-none absolute right-[13px] text-texto-suave"
      />
    </label>
  );
}
