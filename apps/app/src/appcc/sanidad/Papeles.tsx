import { useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  BotonDelAppcc,
  CaraDe,
  DeDonde,
  FilaDelControl,
  FlechaDeSeguir,
  Heroe,
  Nota,
  PastillaDelAppcc,
  TarjetaDeFilas,
  usarHacerEnElAppcc,
  type TipoDeControl,
} from '@estook/appcc';
import {
  COMO_ES_EL_PAPEL,
  LAS_INSTRUCCIONES,
  type ComoEstaElPapel,
  type InstruccionDelAppcc,
  type PapelDelAppcc,
} from '@estook/dominio';
import {
  IconoAbrirFuera,
  IconoAnadir,
  IconoAtencion,
  IconoCamara,
  IconoHecho,
  IconoReloj,
} from '@estook/iconos';
import { Cargando, ErrorEnCristiano, Hoja } from '@estook/ui';
import { usarLectura } from '../../ganchos/usarLectura.ts';
import { EnGrande } from '../Hoy.tsx';
import type { LosPapelesDelAppcc, UnaPersona, UnoDelLocal, UnPapel } from './contrato.ts';
import { ElPlan } from './ElPlan.tsx';
import { diaCorto, diaLargo } from './losDias.ts';
import { PonerUnPapel, type LoQueSePone } from './PonerUnPapel.tsx';
import { UnaInstruccion } from './UnaInstruccion.tsx';

/** Los papeles (0236, láminas 10 y 13): lo que falta y lo que caduca, arriba; los del local y los del equipo. */

export const TIPO_DEL_PAPEL: Readonly<Record<PapelDelAppcc, TipoDeControl>> = {
  registro_sanitario: 'sanidad',
  plagas: 'plaga',
  aceite_usado: 'aceite',
  termometro: 'frio',
  limpieza: 'jabon',
  anisakis: 'pescado',
  agua: 'frio',
  formacion: 'formacion',
  formacion_appcc: 'formacion',
  otro: 'papel',
};

export function Papeles() {
  const lectura = usarLectura<LosPapelesDelAppcc>('appcc_los_papeles');
  const [parametros] = useSearchParams();
  const datos = lectura.data;
  if (datos === undefined) {
    return lectura.isError ? (
      <EnGrande
        tipo="nube"
        titulo="No se han podido cargar los papeles"
        frase="Los que ya están guardados siguen en su sitio."
        boton={{
          nombre: 'Volver a intentarlo',
          alPulsar: () => {
            void lectura.refetch();
          },
        }}
      />
    ) : (
      <Cargando que="los papeles" lineas={6} />
    );
  }
  if (!datos.listo) {
    return (
      <EnGrande
        tipo="sanidad"
        titulo="Los papeles llegan enseguida"
        frase="Se están preparando en este local. Prueba dentro de un rato."
      />
    );
  }
  return parametros.get('ver') === 'plan' ? <ElPlan /> : <LaLista datos={datos} />;
}

/** Algo que falta o que caduca, para decirlo arriba. */
interface LoQueMirar {
  readonly clave: string;
  readonly titulo: string;
  readonly debajo: string;
  readonly estado: ComoEstaElPapel;
  readonly alPulsar: () => void;
}

function LaLista({ datos }: { readonly datos: LosPapelesDelAppcc }) {
  const navegar = useNavigate();
  const { hoy, plan } = datos;
  const [papel, setPapel] = useState<PapelDelAppcc | null>(null);
  const [persona, setPersona] = useState<string | null>(null);
  const [poniendo, setPoniendo] = useState<LoQueSePone | null>(null);
  const [leyendo, setLeyendo] = useState<InstruccionDelAppcc | null>(null);

  const elPapel = datos.delLocal.find((p) => p.que === papel) ?? null;
  const laPersona = datos.delEquipo.find((p) => p.personaId === persona) ?? null;

  const mirar: readonly LoQueMirar[] = [
    ...datos.delLocal.map((p) => ({
      clave: p.que,
      titulo: COMO_ES_EL_PAPEL[p.que].nombre,
      debajo:
        p.papeles[0] === undefined
          ? COMO_ES_EL_PAPEL[p.que].sinPoner
          : `${p.que === 'termometro' ? 'La última' : 'El último'}, el ${diaLargo(p.papeles[0].fecha, hoy)}`,
      estado: p.estado,
      alPulsar: () => {
        setPapel(p.que);
      },
    })),
    ...datos.delEquipo.map((p) => ({
      clave: p.personaId,
      titulo: `Formación de ${p.nombre}`,
      debajo: p.desde === null ? 'Sin su formación' : `Empezó el ${diaLargo(p.desde, hoy)}`,
      estado: p.estado,
      alPulsar: () => {
        setPersona(p.personaId);
      },
    })),
  ];
  const faltan = mirar.filter((m) => m.estado.como === 'falta' || m.estado.como === 'caducado');
  const caducan = mirar
    .filter((m) => m.estado.como === 'caduca')
    .sort((a, b) => losDiasDe(a.estado) - losDiasDe(b.estado));
  const guardados =
    datos.delLocal.reduce((s, p) => s + p.papeles.length, 0) +
    datos.delEquipo.reduce((s, p) => s + p.papeles.length, 0);

  return (
    <div className="flex flex-col gap-[14px] lg:gap-e4">
      <div className="grid gap-[12px] md:auto-cols-fr md:grid-flow-col lg:gap-e4">
        <DeArriba tono="mal" cuales={faltan} arriba="Falta" />
        <DeArriba
          tono="atento"
          cuales={caducan}
          arriba={
            caducan[0] === undefined ? '' : `Caduca en ${enDias(losDiasDe(caducan[0].estado))}`
          }
        />
        <Heroe
          tono="hecho"
          className="md:min-h-[106px]"
          arriba="Guardados"
          titulo={`${String(guardados)} ${guardados === 1 ? 'papel' : 'papeles'}`}
          debajo={
            faltan.length + caducan.length === 0 ? 'Todo al día' : 'A mano para una inspección'
          }
        />
      </div>

      <div className="grid gap-[14px] lg:grid-cols-2 lg:items-start lg:gap-e4">
        <Lista
          titulo="Del local"
          junto={
            datos.puede.pone ? (
              <BotonDelAppcc
                tono="blanco"
                icono={<IconoAnadir size={18} />}
                onClick={() => {
                  setPoniendo({ que: null, persona: null });
                }}
              >
                Guardar un papel
              </BotonDelAppcc>
            ) : null
          }
        >
          {plan !== null && (
            <FilaDelControl
              tipo="papel"
              titulo="El plan de autocontrol"
              debajo={`Versión ${String(plan.version)}${plan.quien === null ? '' : ` · lo aprobó ${plan.quien}`}`}
              aLaDerecha={
                plan.hayQueRevisarlo ? (
                  <PastillaDelAppcc tono="ojo" icono={<IconoReloj size={14} />}>
                    Por revisar
                  </PastillaDelAppcc>
                ) : (
                  <AlDia />
                )
              }
              alPulsar={() => {
                void navegar('/servicio/appcc/papeles?ver=plan');
              }}
            />
          )}
          {datos.delLocal.map((p) => (
            <FilaDelControl
              key={p.que}
              tipo={TIPO_DEL_PAPEL[p.que]}
              titulo={COMO_ES_EL_PAPEL[p.que].nombre}
              debajo={loQueDiceElPapel(p, hoy)}
              aLaDerecha={<ComoEsta estado={p.estado} />}
              alPulsar={() => {
                setPapel(p.que);
              }}
            />
          ))}
        </Lista>

        <Lista
          titulo="Del equipo"
          junto={
            <span className="text-[0.8125rem] text-texto-suave">
              {String(datos.delEquipo.length)}{' '}
              {datos.delEquipo.length === 1 ? 'persona' : 'personas'}
            </span>
          }
        >
          {datos.delEquipo.map((p) => (
            <FilaDelControl
              key={p.personaId}
              delante={<CaraDe nombre={p.nombre} personaId={p.personaId} tamano={42} />}
              titulo={p.nombre}
              debajo={loQueDiceLaPersona(p, hoy)}
              aLaDerecha={
                p.estado.como === 'al_dia' && p.porLeer.length > 0 ? (
                  <PastillaDelAppcc tono="ojo" icono={<IconoReloj size={14} />}>
                    {String(p.porLeer.length)} por leer
                  </PastillaDelAppcc>
                ) : (
                  <ComoEsta estado={p.estado} />
                )
              }
              alPulsar={() => {
                setPersona(p.personaId);
              }}
            />
          ))}
          <p className="flex items-start gap-[9px] bg-info-suave px-[14px] py-[12px] text-[0.84375rem] font-semibold text-info">
            El carné de manipulador ya no existe. Lo que se pide es formación.
          </p>
        </Lista>
      </div>

      {elPapel !== null && poniendo === null && (
        <LosDeUnTipo
          de={elPapel}
          hoy={hoy}
          pone={datos.puede.pone}
          alPoner={() => {
            setPoniendo({ que: elPapel.que, persona: null });
          }}
          alCerrar={() => {
            setPapel(null);
          }}
        />
      )}
      {laPersona !== null && poniendo === null && leyendo === null && (
        <DeUnaPersona
          persona={laPersona}
          hoy={hoy}
          pone={datos.puede.pone}
          alPoner={(que) => {
            setPoniendo({ que, persona: laPersona.personaId });
          }}
          alLeer={setLeyendo}
          alCerrar={() => {
            setPersona(null);
          }}
        />
      )}
      {poniendo !== null && (
        <PonerUnPapel
          queSePone={poniendo}
          hoy={hoy}
          equipo={datos.delEquipo}
          alCerrar={() => {
            setPoniendo(null);
            setPapel(null);
          }}
        />
      )}
      {leyendo !== null && (
        <UnaInstruccion
          instruccion={leyendo}
          alCerrar={() => {
            setLeyendo(null);
          }}
        />
      )}
    </div>
  );
}

const losDiasDe = (e: ComoEstaElPapel) =>
  e.como === 'caduca' || e.como === 'caducado' ? e.dias : 0;
const enDias = (dias: number) =>
  dias === 0 ? 'menos de un día' : `${String(dias)} ${dias === 1 ? 'día' : 'días'}`;

function DeArriba({
  tono,
  arriba,
  cuales,
}: {
  readonly tono: 'mal' | 'atento';
  readonly arriba: string;
  readonly cuales: readonly LoQueMirar[];
}) {
  const [primero] = cuales;
  if (primero === undefined) return null;
  return (
    <button type="button" className="text-left" onClick={primero.alPulsar}>
      <Heroe
        tono={tono}
        className="h-full md:min-h-[106px]"
        arriba={primero.estado.como === 'caducado' ? 'Caducado' : arriba}
        titulo={primero.titulo}
        debajo={
          cuales.length === 1 ? primero.debajo : `Y ${String(cuales.length - 1)} más en la lista`
        }
      />
    </button>
  );
}

function Lista({
  titulo,
  junto,
  children,
}: {
  readonly titulo: string;
  readonly junto: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <section aria-label={titulo}>
      <TarjetaDeFilas>
        <header className="flex min-h-[60px] items-center justify-between gap-[10px] px-[14px] py-[6px]">
          <h2 className="text-[1.0625rem] font-extrabold">{titulo}</h2>
          {junto}
        </header>
        {children}
      </TarjetaDeFilas>
    </section>
  );
}

const AlDia = () => (
  <PastillaDelAppcc tono="bien" icono={<IconoHecho size={14} />}>
    Al día
  </PastillaDelAppcc>
);

export function ComoEsta({ estado }: { readonly estado: ComoEstaElPapel }) {
  switch (estado.como) {
    case 'al_dia':
      return <AlDia />;
    case 'caduca':
      return (
        <PastillaDelAppcc tono="ojo" icono={<IconoReloj size={14} />}>
          {estado.dias === 0 ? 'Hoy' : enDias(estado.dias)}
        </PastillaDelAppcc>
      );
    case 'caducado':
      return (
        <PastillaDelAppcc tono="mal" icono={<IconoAtencion size={14} />}>
          Caducado
        </PastillaDelAppcc>
      );
    case 'falta':
      return (
        <PastillaDelAppcc tono="mal" icono={<IconoAtencion size={14} />}>
          Falta
        </PastillaDelAppcc>
      );
    case 'sin_poner':
      return <PastillaDelAppcc tono="nada">Sin poner</PastillaDelAppcc>;
  }
}

function loQueDiceElPapel(p: UnoDelLocal, hoy: string): string {
  const [ultimo] = p.papeles;
  const como = COMO_ES_EL_PAPEL[p.que];
  if (ultimo === undefined) return como.sinPoner;
  if (como.varios && p.papeles.length > 1) {
    return `${String(p.papeles.length)} ${p.que === 'limpieza' ? 'productos' : 'papeles'}`;
  }
  return deUnPapel(ultimo, hoy);
}

/** «Control Levante · 3 nov 2026», «40 litros · 18 dic». */
const deUnPapel = (p: UnPapel, hoy: string) =>
  [p.de, p.detalle, diaCorto(p.fecha, hoy)].filter((t) => t !== null).join(' · ');

function loQueDiceLaPersona(p: UnaPersona, hoy: string): string {
  const tiene = p.papeles.map((x) => x.que);
  if (tiene.length === 0) {
    return p.desde === null ? 'Sin su formación' : `Empezó el ${diaLargo(p.desde, hoy)}`;
  }
  const cual =
    tiene.includes('formacion') && tiene.includes('formacion_appcc')
      ? 'Formación y APPCC'
      : tiene.includes('formacion_appcc')
        ? 'Formación en APPCC'
        : 'Formación';
  const [falta] = p.porLeer;
  if (falta !== undefined) return `${cual} · falta leer «${LAS_INSTRUCCIONES[falta].nombre}»`;
  return p.llevaElPlan && !tiene.includes('formacion_appcc')
    ? `${cual} · lleva el plan, sin la de APPCC`
    : cual;
}

// ── Al tocar una fila ────────────────────────────────────────────────────────

function UnaFilaDePapel({
  papel,
  hoy,
  pone,
}: {
  readonly papel: UnPapel;
  readonly hoy: string;
  readonly pone: boolean;
}) {
  const { hacer, haciendo, error } = usarHacerEnElAppcc();
  const [seguro, setSeguro] = useState(false);
  return (
    <div>
      {error !== null && <ErrorEnCristiano error={error} />}
      <FilaDelControl
        tipo={TIPO_DEL_PAPEL[papel.que]}
        titulo={papel.de ?? COMO_ES_EL_PAPEL[papel.que].nombre}
        debajo={[
          diaLargo(papel.fecha, hoy),
          papel.detalle,
          papel.caducaEl === null ? null : `caduca el ${diaLargo(papel.caducaEl, hoy)}`,
          papel.enlace === null ? 'sin fichero' : null,
        ]
          .filter((t) => t !== null)
          .join(' · ')}
        aLaDerecha={
          papel.enlace !== null && (
            <a
              href={papel.enlace}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-toque shrink-0 items-center gap-[6px] rounded-redondo border border-borde-fuerte/60 px-[14px] text-secundario font-bold"
            >
              <IconoAbrirFuera size={16} /> Ver
            </a>
          )
        }
      />
      {pone && (
        <div className="flex items-center justify-end gap-[14px] px-[14px] pb-[8px] text-secundario">
          {seguro ? (
            <>
              <span className="mr-auto text-texto-suave">Queda apuntado quién lo quita.</span>
              <button
                type="button"
                className="min-h-toque font-semibold"
                onClick={() => {
                  setSeguro(false);
                }}
              >
                Dejarlo
              </button>
              <button
                type="button"
                disabled={haciendo}
                className="min-h-toque font-bold text-mal"
                onClick={() => {
                  void hacer(
                    'quitar_papel_del_appcc',
                    { papel_id: papel.id },
                    'APPCC · Quitar papel',
                  );
                }}
              >
                Sí, quitarlo
              </button>
            </>
          ) : (
            <button
              type="button"
              className="min-h-toque font-semibold text-texto-suave underline-offset-4 hover:underline"
              onClick={() => {
                setSeguro(true);
              }}
            >
              Quitar
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function LosDeUnTipo({
  de,
  hoy,
  pone,
  alPoner,
  alCerrar,
}: {
  readonly de: UnoDelLocal;
  readonly hoy: string;
  readonly pone: boolean;
  readonly alPoner: () => void;
  readonly alCerrar: () => void;
}) {
  const como = COMO_ES_EL_PAPEL[de.que];
  return (
    <Hoja abierta alCerrar={alCerrar} titulo={como.nombre} ajustada estrecha>
      <div className="flex flex-col gap-[14px] pt-e4">
        {de.papeles.length === 0 ? (
          <Nota>{como.sinPoner}</Nota>
        ) : (
          <TarjetaDeFilas>
            {de.papeles.map((p) => (
              <UnaFilaDePapel key={p.id} papel={p} hoy={hoy} pone={pone} />
            ))}
          </TarjetaDeFilas>
        )}
        <div className="text-[0.84375rem] text-texto-suave">
          <DeDonde sale={como.sale}>{como.norma}</DeDonde>
        </div>
        {pone && (
          <BotonDelAppcc alto icono={<IconoCamara size={24} />} onClick={alPoner}>
            {de.papeles.length === 0
              ? 'Guardar el papel'
              : como.varios
                ? 'Guardar otro'
                : 'Guardar uno nuevo'}
          </BotonDelAppcc>
        )}
      </div>
    </Hoja>
  );
}

function DeUnaPersona({
  persona,
  hoy,
  pone,
  alPoner,
  alLeer,
  alCerrar,
}: {
  readonly persona: UnaPersona;
  readonly hoy: string;
  readonly pone: boolean;
  readonly alPoner: (que: PapelDelAppcc) => void;
  readonly alLeer: (que: InstruccionDelAppcc) => void;
  readonly alCerrar: () => void;
}) {
  const tieneAppcc = persona.papeles.some((p) => p.que === 'formacion_appcc');
  return (
    <Hoja abierta alCerrar={alCerrar} titulo={persona.nombre} ajustada estrecha>
      <div className="flex flex-col gap-[14px] pt-e4">
        {persona.papeles.length === 0 ? (
          <Nota tono="ambar">
            Falta su formación en higiene. Vale la que dé el propio local, si queda por escrito.
          </Nota>
        ) : (
          <TarjetaDeFilas>
            {persona.papeles.map((p) => (
              <UnaFilaDePapel key={p.id} papel={p} hoy={hoy} pone={pone} />
            ))}
          </TarjetaDeFilas>
        )}
        {pone && (
          <BotonDelAppcc
            alto
            icono={<IconoCamara size={24} />}
            onClick={() => {
              alPoner('formacion');
            }}
          >
            Guardar su formación
          </BotonDelAppcc>
        )}
        {pone && persona.llevaElPlan && !tieneAppcc && (
          <BotonDelAppcc
            medio
            tono="blanco"
            onClick={() => {
              alPoner('formacion_appcc');
            }}
          >
            Guardar la de APPCC
          </BotonDelAppcc>
        )}
        <div className="text-[0.84375rem] text-texto-suave">
          <DeDonde sale="ley">{COMO_ES_EL_PAPEL.formacion.norma}</DeDonde>
        </div>
        {persona.porLeer.length > 0 && (
          <TarjetaDeFilas>
            <h3 className="px-[14px] py-[12px] text-[0.9375rem] font-extrabold">Por leer</h3>
            {persona.porLeer.map((i) => (
              <FilaDelControl
                key={i}
                tipo="papel"
                titulo={LAS_INSTRUCCIONES[i].nombre}
                debajo={`Le sale en Hoy · ${String(LAS_INSTRUCCIONES[i].segundos)} segundos`}
                aLaDerecha={<FlechaDeSeguir />}
                alPulsar={() => {
                  alLeer(i);
                }}
              />
            ))}
          </TarjetaDeFilas>
        )}
      </div>
    </Hoja>
  );
}
