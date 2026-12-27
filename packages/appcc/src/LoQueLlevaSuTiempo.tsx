import { useState, type ReactNode } from 'react';
import {
  COMO_ES_EL_PROCESO,
  comoAcabaElProceso,
  comoReloj,
  CONTRA_EL_ANISAKIS,
  cuantoTiempo,
  enGrados,
  masDias,
  fechaOperativa,
  type ProcesoDelAppcc,
} from '@estook/dominio';
import { Cargando, clases, ErrorEnCristiano, usarElReloj } from '@estook/ui';
import {
  IconoAtencion,
  IconoBuscar,
  IconoCongelado,
  IconoEtiqueta,
  IconoHecho,
  IconoPescado,
  IconoReloj,
  IconoReproducir,
  IconoTermometro,
} from '@estook/iconos';
import { QueHaPasado } from './AlgoVaMal.tsx';
import {
  cuandoToca,
  elProcesoSeLlama,
  laPastillaDelProceso,
  loQueLeFaltaAlProceso,
  loQueQueda,
  losEnMarcha,
  TIPO_DEL_PROCESO,
  vaPorHoras,
} from './comoSeDice.ts';
import type { AppccDeHoy, LoDeLaCocina, UnProceso, ElProblemaDeAhora } from './contrato.ts';
import { losGrados } from './losGrados.ts';
import {
  BotonDelAppcc,
  DeDonde,
  Elegible,
  FilaDelControl,
  Momento,
  Nota,
  PantallaDeUnTiron,
  PastillaDelAppcc,
  Porque,
  TarjetaDeFilas,
  VisorYTeclado,
} from './piezas.tsx';
import { usarHacerEnElAppcc, usarLeer } from './puerta.tsx';

/**
 * Enfriar, recalentar, descongelar y congelar contra el anisakis (0236, lámina 4; 0238).
 *
 * **Estook lleva el tiempo**: solo se apunta el principio y el final. Los límites y los tiempos son los de la
 * ley, y salen del dominio con su artículo.
 */

/** Lo que se elige: una elaboración, un plato, un producto o lo que se escriba. */
export interface LoElegido {
  readonly clave: string;
  readonly nombre: string;
  readonly debajo: string | null;
  readonly manda: {
    readonly elaboracion_id?: string;
    readonly plato_id?: string;
    readonly producto_id?: string;
    readonly lote_id?: string;
  };
}

const diaCorto = (dia: string) =>
  new Date(`${dia}T12:00:00Z`).toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });

/** De qué se puede empezar cada cosa: lo de los Escandallos y la Carta, o los productos del Almacén. */
function loQueSePuede(que: ProcesoDelAppcc, de: LoDeLaCocina): readonly LoElegido[] {
  if (que === 'enfriar' || que === 'recalentar') {
    return de.elaboraciones.map((e) => ({
      clave: e.clave,
      nombre: e.nombre,
      debajo: e.cuando,
      manda: {
        ...(e.elaboracionId === null ? {} : { elaboracion_id: e.elaboracionId }),
        ...(e.platoId === null ? {} : { plato_id: e.platoId }),
      },
    }));
  }
  const suyos =
    que === 'anisakis'
      ? de.productos.filter((p) => p.alergenos.some((a) => a === 'pescado' || a === 'moluscos'))
      : de.productos;
  return suyos
    .map((p) => ({
      p,
      lote: p.lotes.find((l) => l.congelado === (que === 'descongelar')) ?? null,
    }))
    .sort((a, b) => Number(b.lote !== null) - Number(a.lote !== null))
    .map(({ p, lote }) => ({
      clave: p.id,
      nombre: p.nombre,
      debajo:
        lote === null
          ? null
          : [
              que === 'descongelar'
                ? `Congelado, llegó el ${diaCorto(lote.llegoEl)}`
                : `Llegó el ${diaCorto(lote.llegoEl)}`,
              ...(lote.codigo === null ? [] : [`lote ${lote.codigo}`]),
            ].join(' · '),
      manda: { producto_id: p.id, ...(lote === null ? {} : { lote_id: lote.id }) },
    }));
}

const enLlano = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

const A_LA_VISTA = 3;

/** Lo que se suele hacer, a la vista; lo demás, buscando o escribiéndolo. */
export function ElegirQueEs({
  lista,
  elegido,
  tipo,
  otra,
  sinDibujo = false,
  alElegir,
}: {
  readonly lista: readonly LoElegido[];
  readonly elegido: LoElegido | null;
  readonly tipo: 'calor' | 'helado' | 'pescado';
  readonly otra: string;
  readonly sinDibujo?: boolean;
  readonly alElegir: (cual: LoElegido) => void;
}) {
  const conocidos = lista.filter((x) => x.debajo !== null).slice(0, A_LA_VISTA);
  const [buscando, setBuscando] = useState(conocidos.length === 0);
  const [escrito, setEscrito] = useState('');
  const busca = enLlano(escrito.trim());
  const salen = (
    busca === '' ? lista : lista.filter((x) => enLlano(x.nombre).includes(busca))
  ).slice(0, 8);
  const nuevo = escrito.trim();
  const yaEsta = lista.some((x) => enLlano(x.nombre) === busca);
  const una = (x: LoElegido) => (
    <Elegible
      key={x.clave}
      {...(sinDibujo ? {} : { tipo })}
      elegida={elegido?.clave === x.clave}
      titulo={x.nombre}
      {...(x.debajo === null ? {} : { debajo: x.debajo })}
      alPulsar={() => {
        alElegir(x);
      }}
    />
  );
  if (!buscando) {
    return (
      <div role="radiogroup" aria-label="Qué es" className="flex flex-col gap-[14px]">
        {conocidos.map(una)}
        {elegido !== null && !conocidos.some((x) => x.clave === elegido.clave) && una(elegido)}
        <Elegible
          {...(sinDibujo ? { icono: <IconoBuscar size={20} /> } : { tipo: 'sanidad' as const })}
          elegida={false}
          titulo={otra}
          alPulsar={() => {
            setBuscando(true);
          }}
        />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-[12px]">
      <label className="flex min-h-[52px] items-center gap-[10px] rounded-redondo border border-borde-fuerte/60 bg-superficie px-[16px]">
        <IconoBuscar size={20} className="shrink-0 text-texto-suave" />
        <input
          autoFocus={conocidos.length > 0}
          aria-label="Buscar o escribir qué es"
          placeholder="Buscar o escribir qué es"
          value={escrito}
          maxLength={120}
          onChange={(e) => {
            setEscrito(e.currentTarget.value);
          }}
          className="min-w-0 flex-1 bg-transparent text-cuerpo outline-none"
        />
      </label>
      <div role="radiogroup" aria-label="Qué es" className="flex flex-col gap-[10px]">
        {nuevo !== '' &&
          !yaEsta &&
          una({ clave: `nombre:${busca}`, nombre: nuevo, debajo: 'Con ese nombre', manda: {} })}
        {salen.map(una)}
      </div>
    </div>
  );
}

export function EmpezarUnProceso({
  datos,
  que,
  alCerrar,
}: {
  readonly datos: AppccDeHoy;
  readonly que: ProcesoDelAppcc;
  readonly alCerrar: () => void;
}) {
  const como = COMO_ES_EL_PROCESO[que];
  const { hacer, haciendo, error } = usarHacerEnElAppcc();
  const lectura = usarLeer<LoDeLaCocina>('appcc_para_la_cocina');
  const [elegido, setElegido] = useState<LoElegido | null>(null);
  const [cuando, setCuando] = useState(1);
  const neveras = datos.equipos.filter((e) => e.limite >= 0);
  const [donde, setDonde] = useState<string | null>(
    neveras.length === 1 ? (neveras[0]?.id ?? null) : null,
  );
  const [congelador, setCongelador] = useState<number>(CONTRA_EL_ANISAKIS[0].grados);

  const lista = lectura.data === undefined ? [] : loQueSePuede(que, lectura.data);
  const hoy = fechaOperativa(datos.dia);

  async function empezar() {
    if (elegido === null) return;
    const hecho = await hacer(
      'empezar_un_proceso_del_appcc',
      {
        id: crypto.randomUUID(),
        que,
        nombre: elegido.nombre,
        ...elegido.manda,
        ...(que === 'descongelar'
          ? { para_el: masDias(hoy, cuando), ...(donde === null ? {} : { equipo_id: donde }) }
          : {}),
        ...(que === 'anisakis' ? { congelador } : {}),
      },
      `APPCC · ${como.nombre}: ${elegido.nombre}`,
    );
    if (hecho !== null) alCerrar();
  }

  return (
    <PantallaDeUnTiron
      nombre={como.nombre}
      paso={[1, 1]}
      titulo={como.nombre}
      guia={como.guia}
      alCerrar={alCerrar}
      pie={
        <BotonDelAppcc
          alto
          icono={<IconoReproducir size={24} />}
          cargando={haciendo}
          disabled={elegido === null}
          onClick={() => {
            void empezar();
          }}
        >
          {que === 'descongelar' ? 'Empezar a descongelar' : 'Empezar a contar'}
        </BotonDelAppcc>
      }
    >
      {error !== null && <ErrorEnCristiano error={error} />}
      {lectura.isLoading ? (
        <Cargando que="lo que se hace en la cocina" />
      ) : (
        <ElegirQueEs
          lista={lista}
          elegido={elegido}
          tipo={que === 'anisakis' ? 'pescado' : que === 'descongelar' ? 'helado' : 'calor'}
          otra={que === 'enfriar' || que === 'recalentar' ? 'Otra elaboración' : 'Otro producto'}
          alElegir={setElegido}
        />
      )}
      {que === 'descongelar' && (
        <>
          <Fichas
            titulo="Estará"
            icono={<IconoReloj size={20} />}
            elegida={String(cuando)}
            opciones={[0, 1, 2, 3].map((d) => ({
              id: String(d),
              nombre: cuandoToca(masDias(hoy, d), hoy),
            }))}
            alElegir={(d) => {
              setCuando(Number(d));
            }}
          />
          {neveras.length > 1 && (
            <Fichas
              titulo="En qué nevera"
              icono={<IconoCongelado size={20} />}
              elegida={donde}
              opciones={neveras.map((n) => ({ id: n.id, nombre: n.nombre }))}
              alElegir={setDonde}
            />
          )}
        </>
      )}
      {que === 'anisakis' && (
        <Fichas
          titulo="El congelador está a"
          icono={<IconoPescado size={20} />}
          elegida={String(congelador)}
          opciones={CONTRA_EL_ANISAKIS.map((c) => ({
            id: String(c.grados),
            nombre: `${enGrados(c.grados)} · ${String(c.horas)} horas`,
          }))}
          alElegir={(g) => {
            setCongelador(Number(g));
          }}
        />
      )}
      <Porque titulo={como.enCorto}>
        <span>{como.porque}</span>
        <DeDonde sale={como.sale}>{como.norma}.</DeDonde>
      </Porque>
    </PantallaDeUnTiron>
  );
}

/** Unas pocas opciones en fila. */
export function Fichas({
  titulo,
  icono,
  opciones,
  elegida,
  alElegir,
}: {
  readonly titulo: string;
  readonly icono: ReactNode;
  readonly opciones: readonly { readonly id: string; readonly nombre: string }[];
  readonly elegida: string | null;
  readonly alElegir: (id: string) => void;
}) {
  return (
    <section className="flex flex-col gap-[10px]">
      <Momento icono={icono} titulo={titulo} />
      <div role="radiogroup" aria-label={titulo} className="flex flex-wrap gap-[8px]">
        {opciones.map((o) => (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={elegida === o.id}
            onClick={() => {
              alElegir(o.id);
            }}
            className={clases(
              'min-h-[48px] rounded-redondo px-[16px] text-[0.90625rem] font-bold',
              elegida === o.id
                ? 'bg-[linear-gradient(180deg,#14a0a2,#0a6163)] text-white'
                : 'border border-borde-fuerte/60 bg-superficie',
            )}
          >
            {o.nombre}
          </button>
        ))}
      </div>
    </section>
  );
}

// ── En marcha ────────────────────────────────────────────────────────────────

/** El tiempo que queda, en redondo: el que más prisa corre, arriba y en grande. */
function ElCirculo({ proceso, ahora }: { readonly proceso: UnProceso; readonly ahora: number }) {
  const total = Date.parse(proceso.hasta) - Date.parse(proceso.empezoEn);
  const queda = loQueQueda(proceso, ahora);
  const parte =
    total <= 0 ? 0 : Math.max(0, Math.min(1, (Date.parse(proceso.hasta) - ahora) / total));
  const pasado = queda < 0;
  const R = 100;
  const largo = 2 * Math.PI * R;
  return (
    <span
      role="img"
      aria-label={pasado ? `Se ha pasado ${cuantoTiempo(-queda)}` : `Quedan ${cuantoTiempo(queda)}`}
      className="relative mx-auto grid size-[218px] place-items-center"
    >
      <svg viewBox="0 0 218 218" aria-hidden className="absolute inset-0 -rotate-90">
        <circle cx="109" cy="109" r={R} fill="none" strokeWidth="18" className="stroke-borde" />
        {!pasado && (
          <circle
            cx="109"
            cy="109"
            r={R}
            fill="none"
            strokeWidth="18"
            strokeLinecap="round"
            stroke="#0f8b8d"
            strokeDasharray={`${String(largo * parte)} ${String(largo)}`}
          />
        )}
        {pasado && <circle cx="109" cy="109" r={R} fill="none" strokeWidth="18" stroke="#c4372b" />}
      </svg>
      <span className="text-center">
        <b className="block text-[2.875rem] font-extrabold leading-none tracking-[-0.04em] tabular-nums">
          {comoReloj(Math.abs(queda))}
        </b>
        <small className="mt-[6px] block text-[0.875rem] font-semibold text-texto-suave">
          {pasado ? 'de más' : 'quedan'}
        </small>
      </span>
    </span>
  );
}

const horaDe = (en: string, zona: string) =>
  new Date(en).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', timeZone: zona });

export function LoEnMarcha({
  datos,
  alAcabar,
}: {
  readonly datos: AppccDeHoy;
  readonly alAcabar: (proceso: UnProceso) => void;
}) {
  const ahora = usarElReloj(10_000);
  const todos = losEnMarcha(datos);
  const primero = todos.find((p) => vaPorHoras(p.que));
  const demas = todos.filter((p) => p !== primero);
  const zona = datos.plan?.zonaHoraria ?? 'Europe/Madrid';
  if (todos.length === 0) return null;
  return (
    <section className="flex flex-col gap-[14px]">
      {primero !== undefined && (
        <div className="flex flex-col gap-[14px] rounded-[24px] border border-borde bg-superficie p-[16px] text-center [box-shadow:var(--sombra-tarjeta)]">
          <h2 className="text-balance text-[1.1875rem] font-bold">{primero.nombre}</h2>
          <ElCirculo proceso={primero} ahora={ahora} />
          <p className="text-[0.9375rem] text-texto-suave">
            {loQueQueda(primero, ahora) < 0
              ? `Tenía que ${primero.que === 'enfriar' ? 'bajar de 10 °C' : 'llegar a 74 °C'} antes de las ${horaDe(primero.hasta, zona)}`
              : `Tiene que ${primero.que === 'enfriar' ? 'bajar de 10 °C' : 'llegar a 74 °C'} antes de las ${horaDe(primero.hasta, zona)}`}
          </p>
          <BotonDelAppcc
            alto
            icono={<IconoTermometro size={24} />}
            onClick={() => {
              alAcabar(primero);
            }}
          >
            {primero.que === 'enfriar' ? 'Ya está frío' : 'Ya está caliente'}
          </BotonDelAppcc>
        </div>
      )}
      {demas.length > 0 && (
        <>
          <Momento
            icono={<IconoReloj size={20} />}
            titulo={primero === undefined ? 'En marcha' : 'También en marcha'}
          />
          <TarjetaDeFilas>
            {demas.map((p) => (
              <FilaDeUnProceso
                key={p.id}
                proceso={p}
                datos={datos}
                ahora={ahora}
                alAcabar={alAcabar}
              />
            ))}
          </TarjetaDeFilas>
        </>
      )}
    </section>
  );
}

export function FilaDeUnProceso({
  proceso: p,
  datos,
  ahora,
  alAcabar,
}: {
  readonly proceso: UnProceso;
  readonly datos: AppccDeHoy;
  readonly ahora: number;
  readonly alAcabar: (proceso: UnProceso) => void;
}) {
  const pasado = vaPorHoras(p.que) && loQueQueda(p, ahora) < 0;
  return (
    <FilaDelControl
      tipo={TIPO_DEL_PROCESO[p.que]}
      titulo={elProcesoSeLlama(p)}
      debajo={loQueLeFaltaAlProceso(p, ahora)}
      aLaDerecha={
        <PastillaDelAppcc
          tono={pasado ? 'malSuave' : 'teal'}
          icono={p.que === 'descongelar' ? <IconoCongelado size={15} /> : <IconoReloj size={15} />}
        >
          {laPastillaDelProceso(p, datos.dia, ahora)}
        </PastillaDelAppcc>
      }
      alPulsar={() => {
        alAcabar(p);
      }}
    />
  );
}

// ── Acabar ───────────────────────────────────────────────────────────────────

export function AcabarElProceso({
  proceso: p,
  alCerrar,
  alEtiquetar,
}: {
  readonly proceso: UnProceso;
  readonly alCerrar: () => void;
  /** Lo que se guarda para otro día se etiqueta: es el paso siguiente. */
  readonly alEtiquetar: (proceso: UnProceso) => void;
}) {
  const como = COMO_ES_EL_PROCESO[p.que];
  const ahora = usarElReloj(10_000);
  const { hacer, haciendo, error } = usarHacerEnElAppcc();
  const [escrito, setEscrito] = useState('');
  const [quitando, setQuitando] = useState(false);
  const [problema, setProblema] = useState<ElProblemaDeAhora | null>(null);
  const mide = como.tieneQue !== null;
  const grados = losGrados(escrito);
  const lleva = Math.max(0, Math.trunc((ahora - Date.parse(p.empezoEn)) / 60_000));
  const sale =
    mide && grados === null
      ? null
      : comoAcabaElProceso(
          { que: p.que, limite: p.limite, hasta: new Date(p.hasta) },
          grados,
          new Date(ahora),
        );
  const seEtiqueta = p.que === 'enfriar' || p.que === 'descongelar';

  if (problema !== null) return <QueHaPasado problema={problema} alAcabar={alCerrar} />;

  async function guardar(quitar: boolean) {
    const id = crypto.randomUUID();
    const hecho = await hacer<{ readonly como: 'bien' | 'mal' | 'quitado' }>(
      'acabar_el_proceso_del_appcc',
      {
        proceso_id: p.id,
        ...(quitar ? { quitar: true } : grados === null ? {} : { grados }),
        ...(quitar ? {} : { problema_id: id }),
      },
      `APPCC · ${elProcesoSeLlama(p)}`,
    );
    if (hecho === null) return;
    if (quitar) {
      alCerrar();
      return;
    }
    // Lo que manda es lo que ha dicho Estook: entre medir y guardar se ha podido pasar el tiempo.
    if ((hecho.datos?.como ?? sale) === 'mal') {
      setProblema({
        id,
        deQue: 'proceso',
        nombre: p.nombre,
        hora: null,
        grados,
        limite: p.limite,
        equipoId: null,
      });
      return;
    }
    if (seEtiqueta) alEtiquetar(p);
    else alCerrar();
  }

  if (quitando) {
    return (
      <PantallaDeUnTiron
        nombre="Quitarlo"
        paso={[1, 1]}
        titulo="¿Se empezó por error?"
        guia={elProcesoSeLlama(p)}
        alCerrar={alCerrar}
        alVolver={() => {
          setQuitando(false);
        }}
        pie={
          <BotonDelAppcc
            alto
            tono="rojo"
            cargando={haciendo}
            onClick={() => {
              void guardar(true);
            }}
          >
            Quitarlo
          </BotonDelAppcc>
        }
      >
        {error !== null && <ErrorEnCristiano error={error} />}
        <Nota>En el historial queda que se empezó y que se quitó, con tu nombre.</Nota>
      </PantallaDeUnTiron>
    );
  }

  return (
    <PantallaDeUnTiron
      nombre={elProcesoSeLlama(p)}
      paso={[1, 1]}
      titulo={p.nombre}
      guia={
        mide
          ? 'Pincha en el centro y pon lo que marca.'
          : p.que === 'descongelar'
            ? 'Mira que esté blando también por dentro.'
            : `Lleva ${cuantoTiempo(lleva)} en el congelador.`
      }
      alCerrar={alCerrar}
      pie={
        <>
          {sale === 'sigue' ? (
            <>
              <Nota tono="ambar" icono={<IconoReloj size={18} />}>
                {p.que === 'anisakis'
                  ? `Todavía le faltan ${cuantoTiempo(loQueQueda(p, ahora))}.`
                  : `Todavía no. Le quedan ${cuantoTiempo(loQueQueda(p, ahora))} para ${p.que === 'enfriar' ? 'bajar de 10 °C' : 'llegar a 74 °C'}.`}
              </Nota>
              <BotonDelAppcc alto tono="blanco" onClick={alCerrar}>
                {p.que === 'enfriar'
                  ? 'Sigue enfriando'
                  : p.que === 'recalentar'
                    ? 'Sigue al fuego'
                    : 'Sigue en el congelador'}
              </BotonDelAppcc>
            </>
          ) : (
            <BotonDelAppcc
              alto
              tono={sale === 'mal' ? 'naranja' : 'verde'}
              icono={
                sale === 'mal' ? (
                  <IconoAtencion size={26} />
                ) : seEtiqueta ? (
                  <IconoEtiqueta size={24} />
                ) : (
                  <IconoHecho size={26} />
                )
              }
              cargando={haciendo}
              disabled={sale === null}
              onClick={() => {
                void guardar(false);
              }}
            >
              {sale === 'mal' ? '¿Qué ha pasado?' : seEtiqueta ? 'Guardar y etiquetar' : 'Guardar'}
            </BotonDelAppcc>
          )}
          <button
            type="button"
            onClick={() => {
              setQuitando(true);
            }}
            className="min-h-toque self-center px-e3 text-[0.875rem] font-semibold text-texto-suave underline-offset-4 hover:underline"
          >
            Se empezó por error
          </button>
        </>
      }
    >
      {error !== null && <ErrorEnCristiano error={error} />}
      {mide ? (
        <VisorYTeclado
          titulo={`${p.que === 'enfriar' ? 'Enfriado' : 'Recalentado'} en ${cuantoTiempo(lleva)}`}
          limite={p.limite}
          tieneQue={como.tieneQue}
          escrito={escrito}
          bajoCero={false}
          alEscribir={setEscrito}
        />
      ) : (
        <TarjetaDeFilas>
          <FilaDelControl
            tipo={TIPO_DEL_PROCESO[p.que]}
            titulo={p.nombre}
            debajo={`Empezó ${p.quien === null ? '' : `${p.quien}, `}a las ${p.hora}`}
          />
        </TarjetaDeFilas>
      )}
      {p.que === 'recalentar' && (
        <Nota>Lo que sobre se tira: no se vuelve a guardar ni a calentar.</Nota>
      )}
      <Porque titulo={como.enCorto}>
        <span>{como.porque}</span>
        <DeDonde sale={como.sale}>{como.norma}.</DeDonde>
      </Porque>
    </PantallaDeUnTiron>
  );
}
