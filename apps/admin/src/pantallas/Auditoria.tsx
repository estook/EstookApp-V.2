import { useState, type ComponentType } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import {
  IconoAcuerdo,
  IconoCartera,
  IconoDocumento,
  IconoEquipo,
  IconoEtiqueta,
  IconoFogon,
  IconoLlave,
  type IconoProps,
} from '@estook/iconos';
import { Boton, Cargando, clases, ErrorEnCristiano, EstadoVacio } from '@estook/ui';
import { FalloDeLaApi } from '@estook/cliente-api';
import { Cabecera } from '../armazon/Cabecera.tsx';
import {
  comoSeLlamaElDia,
  laFrase,
  porDias,
  type FilaDeLaAuditoria,
  type LineaDelAdmin,
  type TemaDeLaAuditoria,
} from '../datos/auditoria.ts';
import { soloLaHora } from '../datos/cliente.ts';
import { usarSesion } from '../sesion/Sesion.tsx';

/**
 * Lo que se ha hecho en el admin (0041, entrega A1; el aspecto de hoy, de la 0245).
 *
 * Cada línea dice quién, qué, sobre quién, cuándo y por qué, **en una frase**, por días y con el
 * color de lo que es: esto se abre cuando algo no cuadra, y ahí nadie quiere traducir `dar_acceso` a
 * mano. Desde dónde se hizo sale al pasar por la hora. Se guarda lo mismo que siempre.
 *
 * De cincuenta en cincuenta y del más nuevo al más viejo: crece cada vez que alguien entra. El filtro
 * lo hace el servidor, por lo mismo (regla 51).
 */

interface Tanda {
  readonly lineas: readonly LineaDelAdmin[];
  readonly hayMas: boolean;
  readonly hoy?: string;
}

const FILTROS: readonly { readonly tema: TemaDeLaAuditoria | null; readonly nombre: string }[] = [
  { tema: null, nombre: 'Todo' },
  { tema: 'dinero', nombre: 'Dinero' },
  { tema: 'clientes', nombre: 'Clientes' },
  { tema: 'vendedores', nombre: 'Vendedores' },
  { tema: 'accesos', nombre: 'Accesos' },
];

/** El color de cada tema: el mismo siempre, para encontrarlo sin leer. */
const COLOR: Readonly<Record<TemaDeLaAuditoria | 'aviso', string>> = {
  dinero: 'bg-bien-suave text-bien',
  clientes: 'bg-[var(--tinte-violeta)] text-[var(--tinta-violeta)]',
  vendedores: 'bg-naranja-suave text-[var(--tinta-naranja)]',
  accesos: 'bg-info-suave text-info',
  aviso: 'bg-mal-suave text-mal',
};

const DIBUJO: Readonly<Record<TemaDeLaAuditoria, ComponentType<IconoProps>>> = {
  dinero: IconoCartera,
  clientes: IconoEquipo,
  vendedores: IconoAcuerdo,
  accesos: IconoLlave,
};
/** Las que se entienden mejor con otro dibujo que el de su tema. */
const SU_DIBUJO: Readonly<Record<string, ComponentType<IconoProps>>> = {
  crear_codigo: IconoEtiqueta,
  cerrar_codigo: IconoEtiqueta,
  cambiar_oferta: IconoEtiqueta,
  cambiar_descuento_general: IconoEtiqueta,
  encender_fogon: IconoFogon,
  apagar_fogon: IconoFogon,
  cumplir_condicion: IconoDocumento,
  quitar_condicion: IconoDocumento,
  guardar_el_productor: IconoDocumento,
  poner_la_empresa_de_pruebas: IconoDocumento,
  quitar_la_empresa_de_pruebas: IconoDocumento,
  pasar_a_real: IconoDocumento,
};
/** Las que quitan algo a alguien, en rojo. */
const QUITAN: ReadonlySet<string> = new Set(['cancelar_al_acabar', 'dar_de_baja', 'quitar_acceso']);

export function Auditoria() {
  const { cliente } = usarSesion();
  const [tema, setTema] = useState<TemaDeLaAuditoria | null>(null);

  const consulta = useInfiniteQuery({
    queryKey: ['admin_auditoria', tema],
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }): Promise<Tanda> => {
      const respuesta = await cliente.consultar<Tanda>('admin_auditoria', {
        ...(pageParam === null ? {} : { antesDe: pageParam }),
        ...(tema === null ? {} : { tema }),
      });
      if (!respuesta.ok) throw new FalloDeLaApi(respuesta.error);
      return respuesta.datos;
    },
    getNextPageParam: (ultima) =>
      ultima.hayMas ? (ultima.lineas[ultima.lineas.length - 1]?.id ?? null) : null,
  });

  const hoy = consulta.data?.pages[0]?.hoy;
  const dias = porDias(consulta.data?.pages.flatMap((tanda) => tanda.lineas) ?? []);

  return (
    <div className="flex flex-col gap-e5">
      <Cabecera
        titulo="Auditoría"
        frase="Todo lo que se hace en el admin. No se puede cambiar ni borrar."
      />

      <div role="group" aria-label="De qué" className="flex flex-wrap gap-e2">
        {FILTROS.map((f) => (
          <button
            key={f.nombre}
            type="button"
            aria-pressed={tema === f.tema}
            onClick={() => {
              setTema(f.tema);
            }}
            className={clases(
              'min-h-toque rounded-redondo border px-e4 font-semibold',
              tema === f.tema
                ? 'border-texto bg-texto text-superficie'
                : 'border-borde-fuerte bg-superficie hover:border-texto',
            )}
          >
            {f.nombre}
          </button>
        ))}
      </div>

      {consulta.isLoading ? (
        <Cargando que="Lo que se ha hecho" lineas={5} />
      ) : consulta.error instanceof FalloDeLaApi ? (
        <ErrorEnCristiano error={consulta.error.error} />
      ) : dias.length === 0 ? (
        <EstadoVacio
          dibujo="libro"
          titulo={tema === null ? 'Todavía no se ha hecho nada' : 'Nada de esto todavía'}
          frase={
            tema === null
              ? 'En cuanto alguien entre o dé un acceso, aparecerá aquí.'
              : 'En «Todo» está lo demás.'
          }
        />
      ) : (
        dias.map((d) => (
          <section
            key={d.dia}
            aria-labelledby={`dia-${d.dia}`}
            className="rounded-mayor border border-borde bg-superficie [box-shadow:var(--sombra-tarjeta)]"
          >
            <h2 id={`dia-${d.dia}`} className="px-e4 pt-[18px] pb-e2 font-semibold md:px-e5">
              {comoSeLlamaElDia(d.dia, hoy)}
            </h2>
            <ol>
              {d.filas.map((fila) => (
                <Fila key={fila.linea.id} fila={fila} />
              ))}
            </ol>
          </section>
        ))
      )}

      {consulta.hasNextPage && (
        <div className="flex justify-center">
          <Boton
            tono="secundario"
            cargando={consulta.isFetchingNextPage}
            textoCargando="Trayendo más"
            onClick={() => {
              void consulta.fetchNextPage();
            }}
          >
            Ver más
          </Boton>
        </div>
      )}
    </div>
  );
}

function Fila({ fila: { linea, juntas } }: { readonly fila: FilaDeLaAuditoria }) {
  const tema = linea.tema ?? 'clientes';
  const Dibujo = SU_DIBUJO[linea.accion] ?? DIBUJO[tema];
  return (
    <li className="grid grid-cols-[40px_minmax(0,1fr)_auto] items-center gap-x-e3 border-t border-borde px-e4 py-[14px] md:gap-x-e4 md:px-e5">
      <span
        aria-hidden
        className={clases(
          'grid size-10 place-items-center rounded-[13px]',
          COLOR[QUITAN.has(linea.accion) ? 'aviso' : tema],
        )}
      >
        <Dibujo size={20} />
      </span>
      <div className="min-w-0 [overflow-wrap:anywhere]">
        <p>
          <strong className="font-semibold">{linea.quien ?? 'La consola'}</strong>{' '}
          {laFrase(linea).map((trozo, i) =>
            typeof trozo === 'string' ? (
              trozo
            ) : (
              <strong key={`${String(i)}-${trozo.nombre}`} className="font-semibold">
                {trozo.nombre}
              </strong>
            ),
          )}
          {juntas.length > 1 && ` ${String(juntas.length)} veces`}
        </p>
        {linea.motivo !== null && (
          <p className="text-secundario text-texto-suave">Motivo: «{linea.motivo}»</p>
        )}
      </div>
      <LaHora juntas={juntas} />
    </li>
  );
}

/** La hora, y al pasar por ella, desde qué dirección. Si entró varias veces, todas sus horas. */
function LaHora({ juntas }: { readonly juntas: readonly LineaDelAdmin[] }) {
  const ultima = juntas[0];
  if (ultima === undefined) return null;
  const horas = new Map<string, string[]>();
  for (const l of juntas) {
    const desde = l.ip === null ? 'Sin dirección apuntada' : `Desde la dirección ${l.ip}`;
    horas.set(desde, [...(horas.get(desde) ?? []), soloLaHora(l.ocurridoEn)]);
  }
  const desdeDonde = [...horas].map(([desde, suyas]) =>
    juntas.length === 1 ? desde : `${desde}: ${suyas.join(', ')}`,
  );
  return (
    <div className="group relative self-start pt-[9px]">
      <button
        type="button"
        className="rounded-chico px-e1 text-secundario text-texto-suave tabular-nums hover:text-texto"
        aria-label={[soloLaHora(ultima.ocurridoEn), ...desdeDonde].join('. ')}
      >
        {soloLaHora(ultima.ocurridoEn)}
      </button>
      <ul
        aria-hidden
        className="pointer-events-none absolute top-0 right-full z-10 mr-e1 hidden w-max max-w-[min(300px,60vw)] flex-col gap-e1 rounded-medio border border-white/20 bg-[#111c1f] px-e3 py-e2 text-secundario text-white shadow-s3 group-focus-within:flex group-hover:flex"
      >
        {desdeDonde.map((linea) => (
          <li key={linea}>{linea}</li>
        ))}
      </ul>
    </div>
  );
}
