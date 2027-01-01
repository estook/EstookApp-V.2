import { useState } from 'react';
import { Aviso, Cargando, EstadoVacio } from '@estook/ui';
import { IconoFlechaDerecha, IconoFlechaIzquierda } from '@estook/iconos';
import { comoDinero } from '../almacen/contrato.ts';
import { usarAbiertoEnLaDireccion } from '../ganchos/usarAbiertoEnLaDireccion.ts';
import { usarLectura } from '../ganchos/usarLectura.ts';
import { Filtros } from './Comun.tsx';
import { cuandoFue, elDia } from './cuandoFue.ts';
import { enEur } from './utilidades.ts';
import {
  comoSeLlamaElPapel,
  cuantosProductos,
  type AlbaranEnLista,
  type AQuienSeCompra,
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

/** «2026-12» y cuántos meses más: «2027-01». */
function otroMes(mes: string, cuantos: number): string {
  const [ano = 2000, numero = 1] = mes.split('-').map(Number);
  const cuenta = ano * 12 + (numero - 1) + cuantos;
  return `${String(Math.floor(cuenta / 12))}-${String((cuenta % 12) + 1).padStart(2, '0')}`;
}

/** «Diciembre de 2026». */
function elMes(mes: string): string {
  const texto = new Date(`${mes}-15T12:00:00Z`).toLocaleDateString('es-ES', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/**
 * «Todo lo pedido y lo comprado» (0199, apartados 22 y 25): lo comprado, **un mes cada vez y por
 * días**, con lo que sumó cada uno. Los pedidos que aún no han llegado, como estaban.
 */
export function TodoLoComprado({ ver }: { readonly ver: LoQueSeVe }) {
  const { parametros, ir, volver } = usarPorPasos();
  const [cuantas, setCuantas] = useState(DE_CUANTOS);
  const sonPedidos = ver === 'abiertos' || ver === 'cancelados';

  // El mes va en la dirección: al volver de una ficha se sigue en el mismo.
  const elegido = /^\d{4}-(0[1-9]|1[0-2])$/.exec(parametros.get('mes') ?? '')?.[0] ?? null;
  const reloj = usarLectura<AQuienSeCompra>('a_quien_se_compra', {});
  // El día del calendario, como la lista: de madrugada la jornada aún es la de ayer, y el día 1 se abría
  // el mes anterior, sin lo de hoy.
  const deHoy = reloj.data?.hoyDelCalendario ?? reloj.data?.hoy;
  const mes = elegido ?? deHoy?.slice(0, 7) ?? null;
  const compras = usarLectura<MisAlbaranes>(
    'mis_albaranes',
    { vista: sonPedidos ? 'todos' : COMO_LO_PIDE_LA_API[ver], mes: mes ?? '' },
    mes !== null,
  );
  const pedidos = usarLectura<MisPedidos>('mis_pedidos', {
    vista: ver === 'cancelados' ? 'cancelados' : 'abiertos',
    limite: String(sonPedidos ? cuantas : DE_CUANTOS),
  });
  const delMes = compras.data?.mes;
  const irAlMes = (cual: string) => {
    ir({ ver, mes: cual }, true);
  };

  const conPrecios = compras.data?.puedeVerPrecios === true;
  const deCompras = compras.data?.cuantos;
  const dePedidos = pedidos.data?.cuantos;
  const hoy = compras.data?.hoy ?? deHoy ?? '';
  const lista = sonPedidos ? pedidos : compras;
  const hayMas = lista.data?.hayMas === true;
  const filas = sonPedidos ? pedidos.data?.pedidos.length : compras.data?.albaranes.length;
  // Un mes sin compras no es no haber comprado nunca.
  const nunca = (delMes?.primero ?? null) === null;
  const [titulo, frase] =
    ver === 'todo' && !nunca
      ? (['Nada por aquí este mes', 'Con las flechas cambias de mes.'] as const)
      : CUANDO_NO_HAY[ver];

  return (
    <Pagina
      ancha
      donde="Compras"
      alVolver={() => {
        volver();
      }}
      titulo="Todo lo pedido y lo comprado"
    >
      {!sonPedidos && mes !== null && <ElMesQueSeVe mes={mes} delMes={delMes} alElegir={irAlMes} />}
      <Filtros
        enUnaFila
        titulo="Qué ver"
        puesto={ver}
        alElegir={(valor) => {
          setCuantas(DE_CUANTOS);
          ir({ ver: valor, ...(elegido === null ? {} : { mes: elegido }) }, true);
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
        <Aviso tono="mal" titulo="No se ha podido leer esta lista">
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
      ) : sonPedidos ? (
        <Bloque
          {...(pedidos.data?.pedidos.some((p) => p.totalCentimos !== undefined) === true
            ? { titulo: 'Pedidos', junto: 'sin IVA' }
            : {})}
        >
          <Filas>
            {pedidos.data?.pedidos.map((p) => (
              <li key={p.id}>
                <UnPedidoDeLaLista p={p} />
              </li>
            ))}
          </Filas>
        </Bloque>
      ) : (
        porDias(compras.data?.albaranes ?? []).map(([fecha, suyas]) => (
          <UnDia key={fecha} fecha={fecha} suyas={suyas} hoy={hoy} conPrecios={conPrecios} />
        ))
      )}

      {hayMas && sonPedidos && (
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

/** Las compras, por su día. Vienen ya de la más nueva a la más vieja. */
function porDias(
  compras: readonly AlbaranEnLista[],
): readonly (readonly [string, readonly AlbaranEnLista[]])[] {
  const dias = new Map<string, AlbaranEnLista[]>();
  for (const a of compras) dias.set(a.fecha, [...(dias.get(a.fecha) ?? []), a]);
  return [...dias];
}

/** «‹ Diciembre de 2026 ›  23 compras · 4.218,60 € sin IVA». */
function ElMesQueSeVe({
  mes,
  delMes,
  alElegir,
}: {
  readonly mes: string;
  readonly delMes: MisAlbaranes['mes'];
  readonly alElegir: (mes: string) => void;
}) {
  const boton =
    'grid size-toque shrink-0 place-items-center rounded-redondo border border-borde-fuerte/60 bg-superficie text-texto-suave hover:bg-fondo hover:text-texto disabled:opacity-40';
  const primero = delMes?.primero ?? null;
  return (
    <div className="flex flex-wrap items-center gap-[6px]">
      <button
        type="button"
        aria-label="El mes anterior"
        disabled={primero === null || mes <= primero}
        onClick={() => {
          alElegir(otroMes(mes, -1));
        }}
        className={boton}
      >
        <IconoFlechaIzquierda size={20} />
      </button>
      <h2
        aria-live="polite"
        className="min-w-0 flex-1 text-center text-[1rem] font-bold lg:min-w-[11rem] lg:flex-none"
      >
        {elMes(mes)}
      </h2>
      <button
        type="button"
        aria-label="El mes siguiente"
        disabled={delMes === undefined || mes >= delMes.ultimo}
        onClick={() => {
          alElegir(otroMes(mes, 1));
        }}
        className={boton}
      >
        <IconoFlechaDerecha size={20} />
      </button>
      {delMes !== undefined && (
        <small className="w-full text-center text-[0.875rem] tabular-nums text-texto-suave lg:ml-auto lg:w-auto">
          {delMes.compras === 1 ? '1 compra' : `${String(delMes.compras)} compras`}
          {delMes.sumaCentimos === undefined ? '' : ` · ${enEur(delMes.sumaCentimos)} sin IVA`}
        </small>
      )}
    </div>
  );
}

/** Un día, con lo que sumó, y sus compras. */
function UnDia({
  fecha,
  suyas,
  hoy,
  conPrecios,
}: {
  readonly fecha: string;
  readonly suyas: readonly AlbaranEnLista[];
  readonly hoy: string;
  readonly conPrecios: boolean;
}) {
  const { dia, resto } = elDia(fecha, hoy);
  const suma = suyas.reduce(
    (s, a) => s + (a.tipo === 'devolucion' ? -1 : 1) * (a.totalCentimos ?? 0),
    0,
  );
  return (
    <section aria-label={`${dia}, ${resto}`}>
      <div className="mx-e1 mb-[8px] mt-[6px] flex items-baseline gap-e2">
        <h3 className="text-[1rem] font-bold">{dia}</h3>
        <small className="min-w-0 truncate text-[0.84375rem] text-texto-tenue">{resto}</small>
        {conPrecios && (
          <b className="ml-auto shrink-0 text-[0.875rem] font-semibold tabular-nums text-texto-suave">
            {enEur(suma)}
          </b>
        )}
      </div>
      <Bloque>
        <Filas>
          {suyas.map((a) => (
            <li key={a.id}>
              <UnaDelDia
                a={a}
                // Dos del mismo proveedor el mismo día se distinguen por su hora.
                conHora={suyas.filter((b) => b.proveedorId === a.proveedorId).length > 1}
                conPrecios={conPrecios}
              />
            </li>
          ))}
        </Filas>
      </Bloque>
    </section>
  );
}

/** «entrecot, pollo y 3 más». */
function loQueTrae(a: AlbaranEnLista): string | null {
  const nombres = (a.trae ?? []).map((n) =>
    // «Leche entera» en una frase va en minúscula; «IPA de barril» se queda.
    /^\p{Lu}\p{Ll}/u.test(n) ? n.charAt(0).toLowerCase() + n.slice(1) : n,
  );
  if (nombres.length === 0) return null;
  const mas = a.lineas - nombres.length;
  if (mas > 0) return `${nombres.join(', ')} y ${String(mas)}\u00a0más`;
  return nombres.join(' y ');
}

function UnaDelDia({
  a,
  conHora,
  conPrecios,
}: {
  readonly a: AlbaranEnLista;
  readonly conHora: boolean;
  readonly conPrecios: boolean;
}) {
  const albaran = usarAbiertoEnLaDireccion('albaran');
  const devolucion = a.tipo === 'devolucion';
  const trae = loQueTrae(a);
  const faltanPrecios = a.sinValorar ?? 0;
  return (
    <Fila
      mosaico={<MosaicoDe nombre={a.proveedor} />}
      titulo={`${a.proveedor}${conHora && typeof a.hora === 'string' ? ` · ${a.hora}` : ''}`}
      debajo={[
        devolucion
          ? `Devolución${a.numero === null ? '' : ` ${a.numero}`}`
          : comoSeLlamaElPapel(a.papel, a.numero),
        ...(trae === null ? [] : [trae]),
      ].join(' · ')}
      etiquetas={
        <>
          {a.conIncidencias && (
            <Pastilla tono="atencion">
              {a.falto === true ? 'Faltó algo' : 'Con incidencias'}
            </Pastilla>
          )}
          {devolucion && <Pastilla>Devolución</Pastilla>}
          {conPrecios && a.facturaId !== null && (
            <Pastilla tono="bien">{devolucion ? 'Con abono' : 'Con factura'}</Pastilla>
          )}
          {a.papel === 'tique' && a.facturaId === null && <Pastilla>Tique</Pastilla>}
          {conPrecios && a.papel !== 'tique' && a.facturaId === null && (
            <Pastilla tono="atencion">{devolucion ? 'Sin abono' : 'Sin factura'}</Pastilla>
          )}
          {conPrecios && faltanPrecios > 0 && (
            <Pastilla tono="atencion">
              {faltanPrecios === 1 ? '1 sin precio' : `${String(faltanPrecios)} sin precio`}
            </Pastilla>
          )}
        </>
      }
      alPulsar={() => {
        albaran.abrir(a.id);
      }}
    >
      {conPrecios && (
        <b className="shrink-0 text-cuerpo font-semibold tabular-nums">
          {enEur((devolucion ? -1 : 1) * (a.totalCentimos ?? 0))}
        </b>
      )}
    </Fila>
  );
}

/** Una compra en una lista: «Carnes Aranda · Ayer · albarán 8812 · 212,40 €». Abre su ficha. */
export function UnaCompra({
  a,
  hoy,
  conPrecios,
}: {
  readonly a: AlbaranEnLista;
  readonly hoy: string;
  readonly conPrecios: boolean;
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
      ].join(' · ')}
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
  const { ir } = usarPorPasos();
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
        ir({ pedido: p.id });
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
