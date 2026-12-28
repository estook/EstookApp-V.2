import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BotonDelAppcc,
  DeDonde,
  Elegible,
  FilaDelControl,
  Heroe,
  MosaicoDelControl,
  Nota,
  PantallaDeUnTiron,
  TarjetaDeFilas,
  usarHacerEnElAppcc,
} from '@estook/appcc';
import {
  enumerar,
  laNormaDelPeligro,
  LO_QUE_HACE_EL_LOCAL,
  LO_QUE_LLEVA_EL_PLATO,
  LO_QUE_PIDE_EL_PELIGRO,
  LOS_SIETE_PASOS,
  NOMBRE_DE_DONDE_SALE,
  NOMBRE_DE_LO_QUE_HACE,
  NOMBRE_DEL_PASO,
  type LineaDelPlan,
  type PasoDelPlan,
  type UnCambioDelPlan,
} from '@estook/dominio';
import {
  IconoAdelante,
  IconoAtras,
  IconoDescargar,
  IconoFlechaAbajo,
  IconoHecho,
} from '@estook/iconos';
import { Cargando, clases, ErrorEnCristiano } from '@estook/ui';
import { usarLectura } from '../../ganchos/usarLectura.ts';
import { EnGrande } from '../EnGrande.tsx';
import { usarBajar } from '../../ganchos/usarBajar.ts';
import type { ElPlanParaLeer } from './contrato.ts';
import { diaLargo } from './losDias.ts';

/** El plan escrito (0236, lámina 13): los siete pasos, y lo que ha cambiado desde que se aprobó. */
export function ElPlan() {
  const lectura = usarLectura<ElPlanParaLeer>('appcc_el_plan');
  const navegar = useNavigate();
  const { bajar, bajando, bajado, error } = usarBajar();
  const [paso, setPaso] = useState<PasoDelPlan | null>('peligros');
  const [cambiando, setCambiando] = useState(false);
  const plan = lectura.data;
  const elElegido = paso ?? 'peligros';

  if (plan === undefined) {
    return lectura.isError ? (
      <EnGrande
        tipo="nube"
        titulo="No se ha podido cargar el plan"
        frase="El que está aprobado sigue valiendo."
        boton={{
          nombre: 'Volver a intentarlo',
          alPulsar: () => {
            void lectura.refetch();
          },
        }}
      />
    ) : (
      <Cargando que="el plan" lineas={6} />
    );
  }
  const [primero] = plan.cambios;
  const hayQueRevisarlo = primero !== undefined || plan.sinPeligros;

  return (
    <div className="flex flex-col gap-[14px] lg:gap-e4">
      <button
        type="button"
        onClick={() => {
          void navegar('/servicio/appcc/papeles');
        }}
        className="inline-flex min-h-toque items-center gap-[7px] self-start font-bold"
      >
        <IconoAtras size={19} /> Papeles
      </button>
      {error !== null && <ErrorEnCristiano error={error} />}
      {bajado !== null && <Nota>Descargado: {bajado}</Nota>}

      <Heroe
        titulo={
          <span className="flex flex-wrap items-center justify-between gap-[12px]">
            <span className="min-w-[14rem] flex-1">
              El plan de autocontrol
              <span className="mt-[3px] block text-[0.90625rem] font-medium tracking-normal text-white/90">
                Versión {String(plan.version)}
                {plan.quien === null ? '' : ` · lo aprobó ${plan.quien}`} el {diaLargo(plan.dia)}
              </span>
            </span>
            <BotonDelAppcc
              tono="blanco"
              icono={<IconoDescargar size={20} />}
              cargando={bajando !== null}
              onClick={() => {
                const hoy = new Date(Date.now()).toISOString().slice(0, 10);
                void bajar('appcc_para_sanidad_en_pdf', {
                  desde: hoy,
                  hasta: hoy,
                  solo_el_plan: 'si',
                });
              }}
            >
              PDF
            </BotonDelAppcc>
          </span>
        }
      />

      {hayQueRevisarlo && (
        <section
          aria-label="Hay que revisarlo"
          className="flex flex-wrap items-center gap-[13px] rounded-[20px] border-2 border-atencion/50 bg-atencion-suave/50 px-[14px] py-[12px]"
        >
          <MosaicoDelControl tipo="mal" />
          <span className="min-w-[12rem] flex-1">
            <b className="block text-[0.96875rem] font-bold">Hay que revisarlo</b>
            <small className="block text-[0.84375rem] text-texto-suave">
              {primero === undefined
                ? 'Falta aprobar sus peligros y puntos críticos'
                : plan.cambios.length === 1
                  ? `${primero.plato}: ${loQueLleva(primero)}`
                  : `${primero.plato} y ${String(plan.cambios.length - 1)} más han cambiado la carta`}
            </small>
          </span>
          {plan.puedeAprobar ? (
            <span className="max-md:w-full [&>button]:max-md:w-full">
              <BotonDelAppcc
                onClick={() => {
                  setCambiando(true);
                }}
              >
                {primero === undefined ? 'Aprobar el plan' : 'Ver el cambio'}
              </BotonDelAppcc>
            </span>
          ) : (
            <small className="text-texto-suave">Lo aprueba quien dirige el local.</small>
          )}
        </section>
      )}

      {/* En el ordenador, los pasos a un lado; en el móvil, cada uno se abre donde está. */}
      <div className="hidden gap-e4 lg:grid lg:grid-cols-[17rem_minmax(0,1fr)] lg:items-start">
        <nav
          aria-label="Los siete pasos"
          className="flex flex-col gap-[4px] rounded-[20px] border border-borde bg-superficie p-[8px] [box-shadow:var(--sombra-tarjeta)]"
        >
          {LOS_SIETE_PASOS.map((p, i) => (
            <button
              key={p}
              type="button"
              aria-current={p === elElegido ? 'true' : undefined}
              onClick={() => {
                setPaso(p);
              }}
              className={clases(
                'flex min-h-[48px] items-center gap-[11px] rounded-[14px] px-[11px] text-left text-[0.9375rem] font-semibold',
                p === elElegido
                  ? 'bg-[color-mix(in_srgb,var(--color-app-servicio)_14%,var(--color-superficie))] text-[color-mix(in_oklab,var(--color-app-servicio)_70%,var(--color-texto))]'
                  : 'hover:bg-fondo',
              )}
            >
              <Numero n={i + 1} encendido={p === elElegido} />
              {NOMBRE_DEL_PASO[p][0]}
            </button>
          ))}
        </nav>
        <ElPaso paso={elElegido} lineas={plan.pasos[elElegido]} />
      </div>
      <div className="flex flex-col gap-[10px] lg:hidden">
        {LOS_SIETE_PASOS.map((p, i) => (
          <section
            key={p}
            className="overflow-hidden rounded-[20px] border border-borde bg-superficie [box-shadow:var(--sombra-tarjeta)]"
          >
            <button
              type="button"
              aria-expanded={p === paso}
              onClick={() => {
                setPaso(p === paso ? null : p);
              }}
              className="flex min-h-[56px] w-full items-center gap-[11px] px-[13px] text-left text-[0.96875rem] font-bold"
            >
              <Numero n={i + 1} encendido={p === paso} />
              <span className="flex-1">{NOMBRE_DEL_PASO[p][0]}</span>
              <IconoFlechaAbajo size={18} className={clases(p === paso && 'rotate-180')} />
            </button>
            {p === paso && (
              <div className="border-t border-borde [&>*+*]:border-t [&>*+*]:border-borde">
                <p className="px-[14px] py-[10px] text-[0.84375rem] text-texto-suave">
                  {NOMBRE_DEL_PASO[p][1]}
                </p>
                {plan.pasos[p].map((l) => (
                  <Linea key={l.clave} linea={l} />
                ))}
              </div>
            )}
          </section>
        ))}
      </div>

      {cambiando && (
        <LoQueCambia
          plan={plan}
          alCerrar={() => {
            setCambiando(false);
          }}
        />
      )}
    </div>
  );
}

const loQueLleva = (c: UnCambioDelPlan) =>
  enumerar(c.peligros.map((p) => LO_QUE_LLEVA_EL_PLATO[p]));

function Numero({ n, encendido }: { readonly n: number; readonly encendido: boolean }) {
  return (
    <span
      aria-hidden
      className={clases(
        'grid size-[28px] shrink-0 place-items-center rounded-redondo text-[0.8125rem] font-extrabold',
        encendido ? 'bg-[#0b6b6e] text-white' : 'bg-borde/70 text-texto-suave',
      )}
    >
      {String(n)}
    </span>
  );
}

function ElPaso({
  paso,
  lineas,
}: {
  readonly paso: PasoDelPlan;
  readonly lineas: readonly LineaDelPlan[];
}) {
  return (
    <TarjetaDeFilas>
      <header className="px-[16px] py-[13px]">
        <h2 className="text-[1.0625rem] font-extrabold">{NOMBRE_DEL_PASO[paso][0]}</h2>
        <p className="text-[0.84375rem] text-texto-suave">{NOMBRE_DEL_PASO[paso][1]}</p>
      </header>
      {lineas.map((l) => (
        <Linea key={l.clave} linea={l} />
      ))}
    </TarjetaDeFilas>
  );
}

const COLOR_DE_DONDE = {
  ley: 'bg-[#111c1f]',
  guia: 'bg-[#1f5a85]',
  consejo: 'bg-[#5b4aa8]',
  local: 'bg-[#5b4aa8]',
} as const;

/** Una línea del plan. De dónde sale va siempre a la vista; la norma, debajo. */
function Linea({ linea: l }: { readonly linea: LineaDelPlan }) {
  const etiqueta = (
    <span
      title={l.norma}
      className={clases(
        'shrink-0 rounded-[7px] px-[8px] py-[3px] text-[0.75rem] font-bold text-white dark:ring-1 dark:ring-white/25',
        COLOR_DE_DONDE[l.sale],
      )}
    >
      {NOMBRE_DE_DONDE_SALE[l.sale]}
    </span>
  );
  return (
    <FilaDelControl
      tipo={l.dibujo}
      titulo={l.titulo}
      debajo={
        <>
          {l.debajo}
          <span className="mt-[2px] block text-[0.75rem] text-texto-tenue">{l.norma}</span>
          {/* En lo estrecho, lo que se hace y de dónde sale van debajo: a un lado no caben. */}
          <span className="mt-[6px] flex flex-wrap items-center gap-[8px] xl:hidden">
            {l.como !== null && (
              <b className="text-[0.84375rem] font-semibold text-texto">{l.como}</b>
            )}
            {etiqueta}
          </span>
        </>
      }
      aLaDerecha={
        <span className="hidden max-w-[52%] items-center gap-[12px] text-right text-[0.875rem] font-semibold xl:flex">
          {l.como}
          {etiqueta}
        </span>
      }
    />
  );
}

/** Lo que cambia en el plan, plato a plato (lámina 13): se aprueba, o se dice que ese plato no lo lleva. */
function LoQueCambia({
  plan,
  alCerrar,
}: {
  readonly plan: ElPlanParaLeer;
  readonly alCerrar: () => void;
}) {
  const { hacer, haciendo, error } = usarHacerEnElAppcc();
  const [cual, setCual] = useState(0);
  const [cambiandoAlgo, setCambiandoAlgo] = useState(false);
  const [noLleva, setNoLleva] = useState<ReadonlySet<string>>(new Set());
  const cambio = plan.cambios[cual];
  const ultimo = cual >= plan.cambios.length - 1;
  const siguiente = String(plan.version + 1);

  async function aprobar() {
    const hecho = await hacer(
      'aprobar_los_cambios_del_appcc',
      {
        version: plan.version,
        no_llevan: plan.cambios
          .filter((c) => noLleva.has(c.plato))
          .flatMap((c) => c.peligros.map((peligro) => ({ plato: c.plato, peligro }))),
      },
      'APPCC · Aprobar el plan',
    );
    if (hecho !== null) alCerrar();
  }

  const seAprueba = (
    <BotonDelAppcc
      alto
      icono={ultimo ? <IconoHecho size={26} /> : <IconoAdelante size={26} />}
      cargando={haciendo}
      onClick={() => {
        if (ultimo) void aprobar();
        else {
          setCual(cual + 1);
          setCambiandoAlgo(false);
        }
      }}
    >
      {ultimo ? `Aprobar versión ${siguiente}` : 'Siguiente'}
    </BotonDelAppcc>
  );

  if (cambio === undefined) {
    return (
      <PantallaDeUnTiron
        nombre="Aprobar el plan"
        paso={[1, 1]}
        titulo="El plan, con sus peligros"
        guia="Estook lo ha escrito con la carta y con lo que se controla en este local. Léelo antes de aprobarlo."
        alCerrar={alCerrar}
        pie={seAprueba}
      >
        {error !== null && <ErrorEnCristiano error={error} />}
        <TarjetaDeFilas>
          {plan.pasos.peligros.map((l) => (
            <Linea key={l.clave} linea={l} />
          ))}
        </TarjetaDeFilas>
      </PantallaDeUnTiron>
    );
  }

  const descartado = noLleva.has(cambio.plato);
  const [principal] = cambio.peligros;
  const pasaAControlar = LO_QUE_HACE_EL_LOCAL.filter((h) => plan.pasaAHacer.includes(h));
  return (
    <PantallaDeUnTiron
      nombre="Lo que cambia en el plan"
      paso={[cual + 1, plan.cambios.length]}
      titulo={cambio.plato}
      guia={
        descartado
          ? 'No cambia nada: queda dicho que no lo lleva.'
          : `${enMayuscula(loQueLleva(cambio))}. Esto cambia en el plan.`
      }
      alCerrar={alCerrar}
      {...(cual === 0
        ? {}
        : {
            alVolver: () => {
              setCual(cual - 1);
              setCambiandoAlgo(false);
            },
          })}
      pie={
        <>
          {seAprueba}
          {!cambiandoAlgo && (
            <button
              type="button"
              className="min-h-toque font-bold"
              onClick={() => {
                setCambiandoAlgo(true);
              }}
            >
              Cambiar algo
            </button>
          )}
        </>
      }
    >
      {error !== null && <ErrorEnCristiano error={error} />}
      {cambiandoAlgo && (
        <div role="radiogroup" aria-label={cambio.plato} className="flex flex-col gap-[10px]">
          <Elegible
            elegida={!descartado}
            titulo={`Sí, ${loQueLleva(cambio)}`}
            alPulsar={() => {
              setNoLleva(new Set([...noLleva].filter((p) => p !== cambio.plato)));
            }}
          />
          <Elegible
            elegida={descartado}
            titulo="No, este plato no"
            debajo="Estook lo ha supuesto por el nombre. No lo vuelve a preguntar."
            alPulsar={() => {
              setNoLleva(new Set([...noLleva, cambio.plato]));
            }}
          />
        </div>
      )}
      {!descartado && (
        <>
          <TarjetaDeFilas>
            {cambio.peligros.flatMap((p) =>
              (LO_QUE_PIDE_EL_PELIGRO[p] ?? []).map((x) => (
                <FilaDelControl
                  key={`${p}·${x.titulo}`}
                  tipo={x.dibujo}
                  titulo={x.titulo}
                  debajo={x.debajo}
                />
              )),
            )}
          </TarjetaDeFilas>
          {principal !== undefined && (
            <div className="text-[0.90625rem]">
              <DeDonde sale="ley">{laNormaDelPeligro(principal)}</DeDonde>
            </div>
          )}
          {ultimo && pasaAControlar.length > 0 && (
            <Nota tono="azul">
              Al aprobarlo, el local pasa a controlar esto:{' '}
              {enumerar(
                pasaAControlar.map((h) => NOMBRE_DE_LO_QUE_HACE[h].toLocaleLowerCase('es')),
              )}
              .
            </Nota>
          )}
        </>
      )}
    </PantallaDeUnTiron>
  );
}

const enMayuscula = (t: string) => t.charAt(0).toLocaleUpperCase('es') + t.slice(1);
