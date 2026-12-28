import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BotonDelAppcc,
  comoVaElDia,
  cuantasTocan,
  deAbrir,
  deQuienEs,
  Heroe,
  laPastillaDelProceso,
  losAbiertos,
  losEnMarcha,
  loQueLeFalta,
  loQueQueda,
  MosaicoDelControl,
  TIPO_DEL_PROCESO,
  type AppccDeHoy,
  type TareaDeHoy,
  type TipoDeControl,
  type UnProceso,
} from '@estook/appcc';
import {
  LAS_INSTRUCCIONES,
  loQueSigue,
  loQueSigueEnFrase,
  NOMBRE_DEL_ESTADO_DEL_DIA,
  type EstadoDelDia,
} from '@estook/dominio';
import {
  IconoAtencion,
  IconoCerrar,
  IconoHecho,
  IconoInspeccion,
  IconoReloj,
  IconoReproducir,
  IconoTermometro,
} from '@estook/iconos';
import { Cargando, clases, usarElReloj } from '@estook/ui';
import type { AppccEnElPanel } from '../../appcc/sanidad/contrato.ts';
import { usarElAppccDelPanel } from '../../ganchos/usarElAppccDelPanel.ts';
import { Silueta, Tarjeta } from './piezas.tsx';

/**
 * El APPCC, en el Panel (0236, lámina 19): lo que falta hoy, lo que va mal y la semana, sin entrar. Cambia
 * solo según el momento, y cada uno ve lo suyo.
 */

const HOY = '/servicio/appcc/hoy';

const Icono = () => (
  <span className="grid size-full place-items-center rounded-medio bg-[linear-gradient(145deg,#14a0a2,#0a5c5f)] text-white">
    <IconoInspeccion />
  </span>
);

export function ElAppccEnElPanel() {
  const { hoy, semana, papeles, isError, refetch } = usarElAppccDelPanel();
  const navegar = useNavigate();
  const conMal = hoy !== undefined && hoy.plan !== null && losAbiertos(hoy).length > 0;
  return (
    <Tarjeta
      titulo="APPCC"
      icono={<Icono />}
      ir={HOY}
      leyendo={{ isError, refetch }}
      className={clases(conMal && 'border-2 border-mal/50')}
    >
      {hoy === undefined ? (
        <Cargando que="el APPCC de hoy" lineas={3} forma="cifra" />
      ) : hoy.plan === null ? (
        <Silueta
          icono={<IconoInspeccion />}
          paso={
            hoy.listo && hoy.puede.configura ? { texto: 'Revisar y empezar', ir: HOY } : undefined
          }
        >
          {hoy.puede.configura
            ? 'Las temperaturas, la limpieza y los pedidos de cada día. Estook ya lo ha propuesto.'
            : 'Lo prepara quien dirige el local.'}
        </Silueta>
      ) : (
        <div className="flex flex-1 flex-col gap-[14px]">
          <LoDeAhora
            hoy={hoy}
            alIr={(donde) => {
              void navegar(donde);
            }}
          />
          <LasFilas hoy={hoy} papeles={papeles} />
          {hoy.puede.lleva && semana.length > 0 && <LaSemana semana={semana} hoy={hoy.dia} />}
        </div>
      )}
    </Tarjeta>
  );
}

const deCuantos = (cuantos: number, de: number) => `${String(cuantos)} de ${String(de)}`;

function LoDeAhora({
  hoy,
  alIr,
}: {
  readonly hoy: AppccDeHoy;
  readonly alIr: (donde: string) => void;
}) {
  const { hechos, de } = comoVaElDia(hoy);
  const [abierto] = losAbiertos(hoy);
  if (abierto !== undefined) {
    const deEquipo = abierto.deQue === 'equipo';
    return (
      <Heroe
        tono="mal"
        className="!p-[16px] [&_h2]:text-[1.25rem]"
        arriba={abierto.dia < hoy.dia ? 'Pendiente de antes' : `Desde las ${abierto.hora}`}
        titulo={abierto.grados === null ? deQuienEs(abierto, hoy) : abierto.titulo}
        debajo={loQueLeFalta(abierto)}
      >
        <BotonDelAppcc
          medio
          tono="blanco"
          icono={deEquipo ? <IconoTermometro size={20} /> : <IconoHecho size={20} />}
          onClick={() => {
            alIr(deEquipo ? `${HOY}?hacer=medir-ahora` : HOY);
          }}
        >
          {deEquipo ? 'Medir ahora' : 'Ver qué falta'}
        </BotonDelAppcc>
      </Heroe>
    );
  }
  if (hoy.noSeAbre && hechos === 0) {
    return <Anillo hechos={0} de={0} titulo="Hoy no se abre" debajo="Nada que apuntar" />;
  }
  if (hechos === de) {
    return (
      <Heroe
        tono="hecho"
        className="!p-[16px]"
        titulo={
          <span className="flex items-center gap-[14px]">
            <span
              aria-hidden
              className="grid size-[54px] shrink-0 place-items-center rounded-redondo bg-white text-[#137247]"
            >
              <IconoHecho size={30} />
            </span>
            <span className="text-[1.25rem]">
              {hoy.puede.lleva ? 'Todo hecho' : 'Todo lo tuyo, hecho'}
              {de > 0 && (
                <span className="mt-[2px] block text-[0.90625rem] font-medium tracking-normal text-white/90">
                  {deCuantos(hechos, de)}
                </span>
              )}
            </span>
          </span>
        }
      />
    );
  }

  const deLaManana = hoy.tareas.filter(deAbrir);
  const porAbrir = deLaManana.filter((t) => !t.hecha);
  if (hoy.puede.lleva) {
    if (porAbrir.length > 0) {
      return (
        <>
          <Anillo
            hechos={hechos}
            de={de}
            titulo={
              porAbrir.length === deLaManana.length
                ? 'Toca abrir la cocina'
                : 'Falta acabar de abrir'
            }
            debajo={loQueSeAbre(hoy, porAbrir)}
          />
          <BotonDelAppcc
            medio
            icono={<IconoReproducir size={20} />}
            onClick={() => {
              alIr(`${HOY}?hacer=abrir-la-cocina`);
            }}
          >
            {porAbrir.length === deLaManana.length ? 'Empezar' : 'Seguir'}
          </BotonDelAppcc>
        </>
      );
    }
    return (
      <Anillo
        hechos={hechos}
        de={de}
        titulo="Al día"
        debajo={loQueSigueEnFrase(
          loQueSigue({
            tareas: hoy.tareas,
            pedidos: hoy.pedidos,
            hora: hoy.hora,
            abreA: hoy.plan?.abreA ?? null,
            corte: hoy.plan?.corte ?? '05:00',
          }),
        )}
      />
    );
  }
  const quedan = de - hechos;
  return (
    <>
      <Anillo
        hechos={hechos}
        de={de}
        titulo={hechos === 0 ? cuantasTocan(quedan) : cuantasQuedan(quedan)}
        debajo={porAbrir.length > 0 ? 'Al abrir la cocina' : 'Al cerrar la cocina'}
      />
      {porAbrir.length > 0 && (
        <BotonDelAppcc
          medio
          icono={<IconoReproducir size={20} />}
          onClick={() => {
            alIr(`${HOY}?hacer=abrir-la-cocina`);
          }}
        >
          Empezar
        </BotonDelAppcc>
      )}
    </>
  );
}

/** «Te queda una», «Te quedan dos». */
const cuantasQuedan = (n: number) =>
  cuantasTocan(n)
    .replace('toca una cosa', 'queda una')
    .replace('tocan', 'quedan')
    .replace(' cosas', '');

/** «5 equipos y un vistazo». */
function loQueSeAbre(hoy: AppccDeHoy, tareas: readonly TareaDeHoy[]): string {
  const equipos = tareas.reduce(
    (suma, t) => suma + (t.tipo === 'temperaturas' ? t.equipos.length : 0),
    0,
  );
  const partes = [
    ...(equipos === 0 ? [] : [`${String(equipos)} ${equipos === 1 ? 'equipo' : 'equipos'}`]),
    ...(tareas.some((t) => t.tipo === 'vistazo') ? ['un vistazo'] : []),
  ];
  return partes.join(' y ') || `Desde las ${hoy.plan?.abreA ?? hoy.hora}`;
}

function Anillo({
  hechos,
  de,
  titulo,
  debajo,
}: {
  readonly hechos: number;
  readonly de: number;
  readonly titulo: string;
  readonly debajo: string;
}) {
  const RADIO = 37;
  const largo = 2 * Math.PI * RADIO;
  return (
    <div className="flex items-center gap-[18px] px-[4px]">
      <span className="relative grid size-[86px] shrink-0 place-items-center">
        <svg viewBox="0 0 86 86" aria-hidden className="absolute inset-0 -rotate-90">
          <circle cx="43" cy="43" r={RADIO} fill="none" strokeWidth="11" className="stroke-borde" />
          {hechos > 0 && de > 0 && (
            <circle
              cx="43"
              cy="43"
              r={RADIO}
              fill="none"
              stroke="#0f8b8d"
              strokeWidth="11"
              strokeLinecap="round"
              strokeDasharray={`${String((largo * hechos) / de)} ${String(largo)}`}
            />
          )}
        </svg>
        <span className="text-center leading-none">
          <b className="block text-[1.5rem] font-extrabold tabular-nums">{String(hechos)}</b>
          <small className="text-[0.75rem] font-semibold text-texto-suave">de {String(de)}</small>
        </span>
      </span>
      <span className="min-w-0">
        <b className="block text-balance text-[1.1875rem] font-extrabold leading-tight">{titulo}</b>
        <small className="mt-[3px] block text-[0.875rem] leading-snug text-texto-suave">
          {debajo}
        </small>
      </span>
    </div>
  );
}

// ── Las filas ────────────────────────────────────────────────────────────────

interface UnaFila {
  readonly clave: string;
  readonly tipo: TipoDeControl;
  readonly nombre: string;
  readonly dice: string;
  readonly como: 'bien' | 'ojo' | 'mal' | 'info' | 'nada';
}

const TONO = {
  bien: 'text-bien',
  ojo: 'text-atencion',
  mal: 'text-mal',
  info: 'text-info',
  nada: 'text-texto-suave',
} as const;
const SU_ICONO: Readonly<Record<UnaFila['como'], ReactNode>> = {
  bien: <IconoHecho size={16} />,
  ojo: <IconoReloj size={16} />,
  mal: <IconoAtencion size={16} />,
  info: <IconoReloj size={16} />,
  nada: null,
};
/** Las que caben sin que el widget crezca más que los de su fila. */
const CUANTAS = 3;

function LasFilas({
  hoy,
  papeles,
}: {
  readonly hoy: AppccDeHoy;
  readonly papeles: AppccEnElPanel['papeles'];
}) {
  const ahora = usarElReloj(10_000);
  const filas = [
    ...lasPrimeras(hoy),
    ...(hoy.puede.lleva ? lasDeQuienLoLleva(hoy, papeles, ahora) : lasSuyas(hoy)),
  ].slice(0, CUANTAS);
  if (filas.length === 0) return null;
  return (
    <ul className="flex flex-col gap-[10px]">
      {filas.map((f) => (
        <li key={f.clave} className="flex min-h-[36px] items-center gap-[11px]">
          <MosaicoDelControl tipo={f.tipo} tamano={32} />
          <span className="min-w-0 flex-1 truncate text-[0.9375rem] font-semibold">{f.nombre}</span>
          <b
            className={clases(
              'inline-flex shrink-0 items-center gap-[5px] text-[0.875rem] font-bold tabular-nums',
              TONO[f.como],
            )}
          >
            {SU_ICONO[f.como]}
            {f.dice}
          </b>
        </li>
      ))}
    </ul>
  );
}

/** Lo que no puede esperar: un producto que se está retirando y una instrucción sin leer. */
function lasPrimeras(hoy: AppccDeHoy): readonly UnaFila[] {
  return [
    ...(hoy.retiradas ?? []).slice(0, 1).map((r) => ({
      clave: r.id,
      tipo: 'mal' as const,
      nombre: `Retirar ${r.nombre}`,
      dice: 'A medias',
      como: 'mal' as const,
    })),
    ...(hoy.porLeer ?? []).slice(0, 1).map((i) => ({
      clave: i,
      tipo: 'papel' as const,
      nombre: LAS_INSTRUCCIONES[i].nombre,
      dice: 'Por leer',
      como: 'ojo' as const,
    })),
  ];
}

function lasDeQuienLoLleva(
  hoy: AppccDeHoy,
  papeles: AppccEnElPanel['papeles'],
  ahora: number,
): readonly UnaFila[] {
  const { hechos, de } = comoVaElDia(hoy);
  const temperaturas = hoy.tareas.filter((t) => t.tipo === 'temperaturas');
  const medidos = new Set(temperaturas.filter((t) => t.hecha).flatMap((t) => t.equipos));
  const conMal = losAbiertos(hoy).filter((p) => p.equipoId !== null && medidos.has(p.equipoId));
  const cuantos = temperaturas.reduce((suma, t) => suma + t.equipos.length, 0);
  const bien = medidos.size - conMal.length;
  const porRevisar = hoy.pedidos.filter((p) => p.estado === 'por_revisar').length;
  const porLlegar = hoy.pedidos.filter((p) => p.estado === 'por_llegar').length;
  const zonas = hoy.tareas.filter((t) => t.tipo === 'limpieza');
  const limpias = zonas.filter((t) => t.hecha).length;
  const todo = hechos === de && losAbiertos(hoy).length === 0;

  const deHoy: readonly UnaFila[] = [
    ...(medidos.size === 0
      ? []
      : [
          {
            clave: 'neveras',
            tipo: 'frio' as const,
            nombre: 'Neveras',
            dice: deCuantos(bien, cuantos),
            como: conMal.length > 0 ? ('mal' as const) : ('bien' as const),
          },
        ]),
    ...losEnMarcha(hoy)
      .slice(0, 1)
      .map((p) => delProceso(p, hoy.dia, ahora)),
    ...(porRevisar > 0
      ? [
          {
            clave: 'pedidos',
            tipo: 'genero' as const,
            nombre: 'Pedidos',
            dice: `${String(porRevisar)} por revisar`,
            como: 'ojo' as const,
          },
        ]
      : porLlegar > 0
        ? [
            {
              clave: 'pedidos',
              tipo: 'genero' as const,
              nombre: 'Hoy llegan',
              dice: `${String(porLlegar)} ${porLlegar === 1 ? 'pedido' : 'pedidos'}`,
              como: 'nada' as const,
            },
          ]
        : []),
    ...(limpias === 0
      ? []
      : [
          {
            clave: 'limpieza',
            tipo: 'limpio' as const,
            nombre: 'Limpieza',
            dice: limpias === zonas.length ? 'Hecha' : deCuantos(limpias, zonas.length),
            como: limpias === zonas.length ? ('bien' as const) : ('nada' as const),
          },
        ]),
  ];
  const losPapeles: readonly UnaFila[] =
    papeles === null
      ? []
      : [
          {
            clave: 'papeles',
            tipo: 'papel',
            nombre: 'Papeles',
            dice:
              papeles.faltan > 0
                ? `${papeles.faltan === 1 ? 'Falta' : 'Faltan'} ${String(papeles.faltan)}`
                : papeles.caducan > 0
                  ? `${String(papeles.caducan)} ${papeles.caducan === 1 ? 'caduca' : 'caducan'} pronto`
                  : 'Al día',
            como: papeles.faltan > 0 ? 'mal' : papeles.caducan > 0 ? 'ojo' : 'bien',
          },
        ];
  // Con el día acabado, lo que queda por mirar son los papeles; mientras, van detrás de lo de hoy.
  return todo
    ? [
        ...losPapeles,
        {
          clave: 'sanidad',
          tipo: 'sanidad',
          nombre: 'Cierre del día',
          dice: hoy.cierre === null ? 'Falta cerrarlo' : hoy.cierre.hora,
          como: hoy.cierre === null ? 'ojo' : 'bien',
        },
        ...losEnMarcha(hoy)
          .slice(0, 1)
          .map((p) => delProceso(p, hoy.dia, ahora)),
      ]
    : [...deHoy, ...losPapeles];
}

function delProceso(p: UnProceso, dia: string, ahora: number): UnaFila {
  const pasado = loQueQueda(p, ahora) < 0;
  const como = {
    enfriar: 'enfriando',
    recalentar: 'recalentando',
    descongelar: 'descongelando',
    anisakis: 'congelando',
  };
  return {
    clave: p.id,
    tipo: TIPO_DEL_PROCESO[p.que],
    nombre: `${p.nombre}, ${como[p.que]}`,
    dice: laPastillaDelProceso(p, dia, ahora),
    como: pasado && (p.que === 'enfriar' || p.que === 'recalentar') ? 'mal' : 'info',
  };
}

/** Lo de quien solo apunta: sus tareas, una a una. */
function lasSuyas(hoy: AppccDeHoy): readonly UnaFila[] {
  const porRevisar = hoy.pedidos.filter((p) => p.estado === 'por_revisar');
  return [
    ...porRevisar.map((p) => ({
      clave: p.clave,
      tipo: 'genero' as const,
      nombre: p.proveedor,
      dice: 'Por revisar',
      como: 'ojo' as const,
    })),
    ...[...hoy.tareas]
      .sort((a, b) => Number(a.hecha) - Number(b.hecha))
      .map((t) => {
        const [tipo, nombre] = deQueEs(t, hoy);
        return {
          clave: t.clave,
          tipo,
          nombre,
          dice: t.hecha ? (t.hizo?.hora ?? 'Hecho') : 'Falta',
          como: t.hecha ? ('bien' as const) : ('nada' as const),
        };
      }),
  ];
}

function deQueEs(t: TareaDeHoy, hoy: AppccDeHoy): readonly [TipoDeControl, string] {
  switch (t.tipo) {
    case 'temperaturas':
      return ['frio', 'Neveras'];
    case 'vistazo':
      return ['limpio', 'Un vistazo a la cocina'];
    case 'limpieza':
      return ['limpio', hoy.zonas.find((z) => z.id === t.zonaId)?.nombre ?? 'Limpieza'];
    case 'aceite':
      return [
        'aceite',
        hoy.cocina?.freidoras.find((f) => f.id === t.freidoraId)?.nombre ?? 'Freidora',
      ];
  }
}

// ── La semana ────────────────────────────────────────────────────────────────

const SE_VE: Readonly<Partial<Record<EstadoDelDia, readonly [string, ReactNode]>>> = {
  hecho: ['bg-bien-suave text-bien', <IconoHecho key="i" size={16} />],
  tarde: ['bg-atencion-suave text-atencion', <IconoReloj key="i" size={15} />],
  problema: ['bg-mal-suave text-mal', <IconoAtencion key="i" size={15} />],
  no_registrado: ['bg-mal text-white', <IconoCerrar key="i" size={15} />],
};

function LaSemana({
  semana,
  hoy,
}: {
  readonly semana: AppccEnElPanel['semana'];
  readonly hoy: string;
}) {
  return (
    <ol
      aria-label="Esta semana"
      className="mt-auto grid grid-cols-7 gap-[4px] border-t border-borde pt-[12px]"
    >
      {semana.map(({ dia, estado }, i) => {
        const [como, dentro] = SE_VE[estado] ?? [
          dia === hoy ? '' : 'bg-borde/60 text-texto-suave',
          dia === hoy ? null : (
            <span key="i" className="block h-[2px] w-[9px] rounded-redondo bg-current" />
          ),
        ];
        return (
          <li key={dia} className="flex flex-col items-center gap-[6px]">
            <span aria-hidden className="text-[0.75rem] font-bold text-texto-suave">
              {'LMXJVSD'.charAt(i)}
            </span>
            <span
              role="img"
              aria-label={`${new Date(`${dia}T12:00:00Z`).toLocaleDateString('es-ES', { weekday: 'long', timeZone: 'UTC' })}: ${NOMBRE_DEL_ESTADO_DEL_DIA[estado]}`}
              className={clases(
                'grid size-[27px] place-items-center rounded-[9px]',
                como,
                dia === hoy && 'border-2 border-[#0f8b8d]',
              )}
            >
              {dentro}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
