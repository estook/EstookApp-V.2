import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { centimos, conSimbolo, type CifrasDeUnVendedor } from '@estook/dominio';
import { FalloDeLaApi } from '@estook/cliente-api';
import { IconoEtiqueta, IconoAnadir, IconoNegocio } from '@estook/iconos';
import {
  Avatar,
  Boton,
  Cargando,
  ErrorEnCristiano,
  EstadoVacio,
  Etiqueta,
  clases,
} from '@estook/ui';
import { Cabecera } from '../armazon/Cabecera.tsx';
import { Carta, Pestanas, Flecha } from '../armazon/piezas.tsx';
import { clientes, type LosVendedores, type VendedorEnLista } from '../datos/vendedores.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import { CodigoNuevo } from './vendedores/CodigoNuevo.tsx';
import { NuevoVendedor } from './vendedores/DatosDelVendedor.tsx';
import { FichaDelVendedor, Vacia, type PestanaDeLaFicha } from './vendedores/FichaDelVendedor.tsx';
import { ListaDeCodigos } from './vendedores/FilaDeCodigo.tsx';
import { HojaDelCodigo } from './vendedores/HojaDelCodigo.tsx';

/**
 * Los vendedores (A3 · 0076; con el aspecto y los códigos de la 0245, en la 0247).
 *
 * «El vendedor no se ocupa de nada, solo trae el cliente; nosotros vemos con qué vendedor ha venido»
 * (Richi). Así que esto es **nuestro**: quién trae clientes, la ficha de cada uno a pantalla entera y sus
 * códigos. Los que llegan solos van los últimos de la lista, para comparar.
 */

type Vista =
  | { readonly que: 'vendedores' }
  | { readonly que: 'codigos'; readonly abierto?: string | null }
  | { readonly que: 'nuevo' }
  | {
      readonly que: 'ficha';
      readonly id: string;
      readonly pestana: PestanaDeLaFicha;
      readonly abierto?: string | null;
    }
  | { readonly que: 'codigo'; readonly de: string | null };

const PESTANAS = [
  { id: 'vendedores', nombre: 'Vendedores' },
  { id: 'codigos', nombre: 'Todos los códigos' },
] as const;

export function Vendedores({ alVerLosDeLaWeb }: { readonly alVerLosDeLaWeb: () => void }) {
  const { cliente } = usarSesion();
  const cache = useQueryClient();
  const [vista, setVista] = useState<Vista>({ que: 'vendedores' });

  const consulta = useQuery({
    queryKey: ['admin_los_vendedores'],
    // Se vuelve a leer al entrar: un cliente que se registra con un código no avisa
    // aquí, y unas cifras de hace un rato dirían que no ha traído a nadie.
    staleTime: 0,
    queryFn: async () => {
      const respuesta = await cliente.consultar<LosVendedores>('admin_los_vendedores');
      if (!respuesta.ok) throw new FalloDeLaApi(respuesta.error);
      return respuesta.datos;
    },
  });

  function ir(a: Vista) {
    setVista(a);
    window.scrollTo(0, 0);
  }
  async function alCambiar() {
    await Promise.all([
      cache.invalidateQueries({ queryKey: ['admin_un_vendedor'] }),
      cache.invalidateQueries({ queryKey: ['admin_los_vendedores'] }),
      cache.invalidateQueries({ queryKey: ['admin_auditoria'] }),
    ]);
  }

  const datos = consulta.data;

  if (vista.que === 'nuevo') {
    return (
      <NuevoVendedor
        alVolver={() => {
          ir({ que: 'vendedores' });
        }}
        alCrear={async (id) => {
          await alCambiar();
          ir({ que: 'ficha', id, pestana: 'codigos' });
        }}
      />
    );
  }
  if (vista.que === 'ficha') {
    return (
      <FichaDelVendedor
        key={vista.id}
        vendedorId={vista.id}
        pestana={vista.pestana}
        alCambiarPestana={(pestana) => {
          setVista({ ...vista, pestana });
        }}
        codigoAbierto={vista.abierto ?? null}
        alAbrirCodigo={(abierto) => {
          setVista({ ...vista, abierto });
        }}
        alVolver={() => {
          ir({ que: 'vendedores' });
        }}
        alGenerar={() => {
          ir({ que: 'codigo', de: vista.id });
        }}
        alCambiar={alCambiar}
      />
    );
  }
  if (vista.que === 'codigo' && datos !== undefined) {
    const { de } = vista;
    return (
      <CodigoNuevo
        vendedores={datos.vendedores}
        de={de}
        alVolver={() => {
          ir(de === null ? { que: 'codigos' } : { que: 'ficha', id: de, pestana: 'codigos' });
        }}
        alGenerar={async (id, abierto) => {
          await alCambiar();
          ir(
            de === null
              ? { que: 'codigos', abierto }
              : { que: 'ficha', id, pestana: 'codigos', abierto },
          );
        }}
      />
    );
  }

  const enCodigos = vista.que === 'codigos';
  const generar = (
    <Boton
      tono="principal"
      icono={<IconoEtiqueta size={20} />}
      onClick={() => {
        ir({ que: 'codigo', de: null });
      }}
    >
      Generar un código
    </Boton>
  );
  const nuevo = (
    <Boton
      tono="principal"
      icono={<IconoAnadir size={20} />}
      onClick={() => {
        ir({ que: 'nuevo' });
      }}
    >
      Nuevo vendedor
    </Boton>
  );
  const hayQuienVenda = datos?.vendedores.some((v) => v.bajaEn === null) ?? false;
  const traidos = datos?.vendedores.reduce((suma, v) => suma + v.cifras.traidos, 0) ?? 0;
  const codigos = (datos?.vendedores ?? [])
    .flatMap((v) => v.codigos.map((codigo) => ({ codigo, vendedor: v })))
    .sort(
      (a, b) =>
        Number(a.codigo.cerradoEn !== null) - Number(b.codigo.cerradoEn !== null) ||
        b.codigo.creadoEn.localeCompare(a.codigo.creadoEn),
    );
  const abierto = enCodigos ? codigos.find((c) => c.codigo.id === vista.abierto) : undefined;

  return (
    <div className="flex flex-col gap-e5">
      <Cabecera
        titulo="Vendedores"
        frase={
          enCodigos
            ? 'Cada código es de un vendedor. Con descuento o sin él, se sabe quién trajo a cada cliente'
            : datos !== undefined && datos.vendedores.length > 0
              ? `${clientes(traidos)} con vendedor · ${String(datos.sinVendedor)} de la web`
              : undefined
        }
      >
        {(!enCodigos || hayQuienVenda) && (
          <div className="flex flex-col max-[860px]:w-full">{enCodigos ? generar : nuevo}</div>
        )}
      </Cabecera>

      <Pestanas
        de="Vendedores"
        pestanas={PESTANAS}
        activa={enCodigos ? 'codigos' : 'vendedores'}
        alElegir={(que) => {
          setVista({ que });
        }}
      />

      {datos === undefined ? (
        consulta.error instanceof FalloDeLaApi ? (
          <ErrorEnCristiano error={consulta.error.error} />
        ) : (
          <Cargando que="los vendedores" lineas={4} />
        )
      ) : datos.vendedores.length === 0 ? (
        <EstadoVacio
          titulo="Todavía no hay vendedores"
          frase="Cada vendedor tiene sus códigos, con su enlace y su QR. Quien se registra con uno queda apuntado como suyo."
          dibujo="equipo"
        />
      ) : enCodigos ? (
        codigos.length === 0 ? (
          <Vacia
            titulo="Todavía no hay códigos"
            frase="Con descuento o sin él: así se sabe quién ha traído a cada cliente."
          />
        ) : (
          <Carta>
            <ListaDeCodigos
              codigos={codigos.map((c) => ({ codigo: c.codigo, de: c.vendedor.nombre }))}
              alAbrir={(id) => {
                setVista({ que: 'codigos', abierto: id });
              }}
            />
          </Carta>
        )
      ) : (
        <Carta titulo="Quién trae clientes">
          <QuienTrae
            vendedores={datos.vendedores}
            deLaWeb={datos.deLaWeb}
            sinVendedor={datos.sinVendedor}
            alAbrir={(id) => {
              ir({ que: 'ficha', id, pestana: 'clientes' });
            }}
            alVerLosDeLaWeb={alVerLosDeLaWeb}
          />
        </Carta>
      )}

      {abierto !== undefined && (
        <HojaDelCodigo
          codigo={abierto.codigo}
          vendedor={abierto.vendedor}
          alCerrar={() => {
            setVista({ que: 'codigos' });
          }}
          alHecho={alCambiar}
        />
      )}
    </div>
  );
}

// ── Quién trae clientes ─────────────────────────────────────────────────────

const COLUMNAS =
  'grid w-full grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-x-[14px] gap-y-[10px] px-[18px] min-[861px]:px-e5 ' +
  'min-[1001px]:grid-cols-[44px_minmax(180px,1.6fr)_minmax(110px,1fr)_minmax(80px,0.8fr)_minmax(100px,0.8fr)_20px] min-[1001px]:gap-e4';

function QuienTrae({
  vendedores,
  deLaWeb,
  sinVendedor,
  alAbrir,
  alVerLosDeLaWeb,
}: {
  readonly vendedores: readonly VendedorEnLista[];
  readonly deLaWeb: CifrasDeUnVendedor | undefined;
  readonly sinVendedor: number;
  readonly alAbrir: (id: string) => void;
  readonly alVerLosDeLaWeb: () => void;
}) {
  return (
    <>
      <div
        aria-hidden
        className={clases(
          COLUMNAS,
          'pb-[10px] text-secundario font-semibold text-texto-suave max-[1000px]:hidden',
        )}
      >
        <span />
        <span>Vendedor y sus códigos</span>
        <span>Clientes que pagan</span>
        <span className="text-right">Este mes</span>
        <span className="text-right">Dejan al mes</span>
      </div>
      <ul className="divide-y divide-borde border-t border-borde">
        {vendedores.map((v) => {
          const vivos = v.codigos.filter((c) => c.cerradoEn === null).map((c) => c.codigo);
          return (
            <Fila
              key={v.id}
              nombre={v.nombre}
              etiqueta={v.bajaEn === null ? undefined : 'De baja'}
              bajo={vivos.length === 0 ? 'Sin códigos abiertos' : losCodigos(vivos)}
              dibujo={<Avatar nombre={v.nombre} tamano={44} />}
              cifras={v.cifras}
              alAbrir={() => {
                alAbrir(v.id);
              }}
            />
          );
        })}
        <Fila
          nombre="De la web"
          bajo="Llegaron solos, sin vendedor"
          dibujo={
            <span
              aria-hidden
              className="grid size-[44px] place-items-center rounded-[14px] bg-info-suave text-info"
            >
              <IconoNegocio size={22} />
            </span>
          }
          cifras={deLaWeb}
          total={sinVendedor}
          alAbrir={alVerLosDeLaWeb}
        />
      </ul>
    </>
  );
}

/** Los dos primeros y cuántos más: con diez códigos la fila se hacía un párrafo. */
function losCodigos(codigos: readonly string[]): string {
  const [uno = '', dos, ...mas] = codigos;
  if (dos === undefined) return uno;
  return mas.length === 0 ? `${uno} · ${dos}` : `${uno} · ${dos} y ${String(mas.length)} más`;
}

function Fila({
  nombre,
  etiqueta,
  bajo,
  dibujo,
  cifras: c,
  total = c?.traidos ?? 0,
  alAbrir,
}: {
  readonly nombre: string;
  readonly etiqueta?: string | undefined;
  readonly bajo: string;
  readonly dibujo: React.ReactNode;
  /** Falta en los de la web con la API de antes. */
  readonly cifras: CifrasDeUnVendedor | undefined;
  readonly total?: number;
  readonly alAbrir: () => void;
}) {
  const pagan = c === undefined ? String(total) : `${String(c.pagando)} de ${String(total)}`;
  return (
    <li>
      <button
        type="button"
        onClick={alAbrir}
        aria-label={`Abrir ${nombre}`}
        className={clases(COLUMNAS, 'py-e4 text-left hover:bg-fondo')}
      >
        {dibujo}
        <span className="min-w-0 font-semibold break-words">
          {nombre} {etiqueta !== undefined && <Etiqueta tono="neutro">{etiqueta}</Etiqueta>}
          <span className="block text-secundario font-normal text-texto-suave">{bajo}</span>
        </span>
        <span className="tabular-nums max-[1000px]:col-start-2 max-[1000px]:row-start-2">
          {pagan}
          <span className="text-secundario text-texto-suave min-[1001px]:hidden">
            {' '}
            pagan{c !== undefined && c.esteMes > 0 ? ` · ${String(c.esteMes)} este mes` : ''}
          </span>
        </span>
        <span className="text-right tabular-nums max-[1000px]:hidden">{c?.esteMes ?? '—'}</span>
        <span className="text-right font-semibold whitespace-nowrap text-bien tabular-nums">
          {c === undefined ? '—' : conSimbolo(centimos(c.alMes))}
          <span className="block text-secundario font-normal text-texto-suave min-[1001px]:hidden">
            al mes
          </span>
        </span>
        <span className="max-[1000px]:hidden">
          <Flecha />
        </span>
      </button>
    </li>
  );
}
