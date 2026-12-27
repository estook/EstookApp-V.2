import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { ClienteApi } from '@estook/cliente-api';
import { COMO_ES_EL_PROCESO, horaEnElLocal, type ProcesoDelAppcc } from '@estook/dominio';
import { Avatar, Cargando, Hoja, IMAGENES_DE_MARCA, usarElReloj } from '@estook/ui';
import { IconoAnadir, IconoCubiertos, IconoLuna, IconoSinConexion, IconoSol } from '@estook/iconos';
import { AbrirLaCocina } from '../AbrirLaCocina.tsx';
import { MedirDeNuevo, QueHaPasado } from '../AlgoVaMal.tsx';
import { CerrarElDia, DarPorResuelto } from '../CerrarElDia.tsx';
import {
  comoVaElDia,
  deAbrir,
  elDeAhora,
  elPedidoEsta,
  laPastillaDelProceso,
  lasEtiquetasDeHoy,
  loDelAceite,
  loQueLeFalta,
  loQueQueda,
  loQueSeEmpieza,
  losAbiertos,
  losEnMarcha,
  losEquiposDe,
  TIPO_DEL_PROCESO,
  vaPorHoras,
} from '../comoSeDice.ts';
import type {
  AppccDeHoy,
  PedidoDeHoy,
  PersonaDeLaTablet,
  Problema,
  TareaDeHoy,
  UnaFreidora,
  UnProceso,
} from '../contrato.ts';
import { ElAceite } from '../ElAceite.tsx';
import { Etiquetar } from '../Etiquetar.tsx';
import { AcabarElProceso, EmpezarUnProceso } from '../LoQueLlevaSuTiempo.tsx';
import { LosAlergenos } from '../LosAlergenos.tsx';
import { MedirUno } from '../MedirUno.tsx';
import { PantallaDeUnTiron, type ComoVaElPaso } from '../piezas.tsx';
import {
  ProveedorDeLaPuerta,
  usarHacerEnElAppcc,
  type CaraDeProps,
  type LaPuertaDelAppcc,
} from '../puerta.tsx';
import { RevisarElGenero } from '../RevisarElGenero.tsx';
import { sacarDeLaCola } from './laCola.ts';
import { LimpiezaDeLaTablet } from './LimpiezaDeLaTablet.tsx';
import {
  CabeceraDeLaTablet,
  Casilla,
  ColumnaDelDia,
  FONDO_DE_LA_TABLET,
  QuienYHora,
} from './piezasDeLaTablet.tsx';
import { PedirElPin, QuienEres } from './QuienEres.tsx';
import { TemperaturasDeLaTablet } from './TemperaturasDeLaTablet.tsx';
import { usarLaTablet } from './usarLaTablet.ts';

/**
 * **El APPCC en la tablet de cocina** (0236, láminas 2, 7 y 18; 0238): el día en tres columnas, siempre a la
 * vista. Se toca lo que toca, se toca la cara y se apunta. Sin PIN, menos para dar por resuelto un problema.
 *
 * Es la misma en una tablet para ella sola y dentro de la pantalla de cocina de Estook TPV.
 */

type LoQueSeHace =
  | { readonly que: 'abrir'; readonly tareas: readonly TareaDeHoy[] }
  | { readonly que: 'limpieza' }
  | { readonly que: 'genero'; readonly pedido: PedidoDeHoy }
  | { readonly que: 'contar'; readonly problema: Problema }
  | { readonly que: 'medir'; readonly problema: Problema }
  | { readonly que: 'resolver'; readonly problema: Problema }
  | { readonly que: 'cerrar' }
  | { readonly que: 'medir_uno' }
  | { readonly que: 'empezar'; readonly proceso: ProcesoDelAppcc }
  | { readonly que: 'acabar'; readonly proceso: UnProceso }
  | { readonly que: 'etiquetar'; readonly proceso: UnProceso | null }
  | { readonly que: 'aceite'; readonly freidora: UnaFreidora }
  | { readonly que: 'alergenos' }
  | { readonly que: 'algo_va_mal'; readonly id: string };

const TITULO: Readonly<Record<LoQueSeHace['que'], readonly [string, string]>> = {
  abrir: ['Abrir la cocina', '¿Quién abre la cocina?'],
  limpieza: ['Limpieza del cierre', '¿Quién limpia?'],
  genero: ['Pedido recibido', '¿Quién lo revisa?'],
  contar: ['Qué ha pasado', '¿Quién lo cuenta?'],
  medir: ['Medir de nuevo', '¿Quién mide?'],
  resolver: ['Ya está resuelto', '¿Quién lo da por resuelto?'],
  cerrar: ['Cerrar el día', '¿Quién cierra el día?'],
  medir_uno: ['Una temperatura', '¿Quién mide?'],
  empezar: ['Empezar', '¿Quién lo hace?'],
  acabar: ['Acabar', '¿Quién lo mira?'],
  etiquetar: ['Etiquetar', '¿Quién etiqueta?'],
  aceite: ['Aceite', '¿Quién mira el aceite?'],
  alergenos: ['Alérgenos', '¿Quién lo mira?'],
  algo_va_mal: ['Algo va mal', '¿Quién lo ha visto?'],
};

/** Lo que tarda en volver sola al día si nadie toca nada. */
const VUELVE_SOLA_MS = 60_000;

export function LaTabletDelAppcc({
  cliente,
  llave,
  tema,
  alSalir,
  hayAlgoNuevo = null,
  alQuitarla,
}: {
  readonly cliente: ClienteApi;
  readonly llave: string;
  /** El oscuro de donde está: en la app es uno y en Estook TPV, otro. */
  readonly tema: 'oscuro' | 'tpv';
  /** En la pantalla de cocina de Estook TPV, volver a las comandas. */
  readonly alSalir?: () => void;
  /** «Mesa 4»: ha entrado algo en la cocina mientras se apunta. */
  readonly hayAlgoNuevo?: string | null;
  /** La han quitado desde Estook. */
  readonly alQuitarla?: () => void;
}) {
  const { datos, hoy, conInternet, esperan, noSubieron, fallo, quitada, leerComo, apuntarComo } =
    usarLaTablet(cliente, llave);
  const ahora = usarElReloj(1_000);
  const [quien, setQuien] = useState<PersonaDeLaTablet | null>(null);
  const [haciendo, setHaciendo] = useState<LoQueSeHace | null>(null);
  const [apuntando, setApuntando] = useState(false);
  const [pidiendoPin, setPidiendoPin] = useState<{
    readonly alTenerlo: (pin: string | null) => void;
  } | null>(null);

  // Siempre oscura: es una pantalla de cocina, encendida todo el día.
  useEffect(() => {
    const raiz = document.documentElement;
    const antes = raiz.dataset['tema'];
    raiz.dataset['tema'] = tema;
    return () => {
      if (antes === undefined) delete raiz.dataset['tema'];
      else raiz.dataset['tema'] = antes;
    };
  }, [tema]);

  useEffect(() => {
    if (quitada) alQuitarla?.();
  }, [quitada, alQuitarla]);

  const volver = useCallback(() => {
    setHaciendo(null);
    setQuien(null);
    setApuntando(false);
    setPidiendoPin((antes) => {
      antes?.alTenerlo(null);
      return null;
    });
  }, []);

  // Sin nadie delante, vuelve al día: el siguiente no apunta con la cara del de antes.
  const ocupada = haciendo !== null || apuntando;
  const ultimoToque = useRef(Date.now());
  useEffect(() => {
    const tocar = () => {
      ultimoToque.current = Date.now();
    };
    tocar();
    if (!ocupada) return undefined;
    window.addEventListener('pointerdown', tocar, true);
    window.addEventListener('keydown', tocar, true);
    const cada = setInterval(() => {
      if (Date.now() - ultimoToque.current >= VUELVE_SOLA_MS) volver();
    }, 2_000);
    return () => {
      clearInterval(cada);
      window.removeEventListener('pointerdown', tocar, true);
      window.removeEventListener('keydown', tocar, true);
    };
  }, [ocupada, volver]);

  const personas = useMemo(() => datos?.personas ?? [], [datos]);
  const LaCara = useMemo(() => {
    const fotos = new Map(personas.map((p) => [p.personaId, p.foto] as const));
    return function LaCara({ nombre, personaId = null, tamano = 32 }: CaraDeProps) {
      return (
        <Avatar
          nombre={nombre}
          tamano={tamano}
          foto={personaId === null ? null : (fotos.get(personaId) ?? null)}
        />
      );
    };
  }, [personas]);

  const puerta = useMemo<LaPuertaDelAppcc>(
    () => ({
      yo: quien === null ? null : { personaId: quien.personaId, nombre: quien.nombre },
      CaraDe: LaCara,
      leer: (consulta, parametros) =>
        quien === null
          ? Promise.reject(new Error('sin_permiso'))
          : leerComo(quien, consulta, parametros),
      apuntar: (operacion, entrada, que) =>
        quien === null
          ? Promise.resolve({
              tipo: 'error',
              error: {
                codigo: 'sin_permiso',
                quePasa: 'Falta decir quién apunta.',
                queSePuedeHacer: 'Vuelve atrás y toca tu nombre.',
                boton: null,
              },
            })
          : apuntarComo(
              quien,
              operacion,
              entrada,
              que,
              () =>
                new Promise((alTenerlo) => {
                  setPidiendoPin({ alTenerlo });
                }),
            ),
    }),
    [quien, LaCara, leerComo, apuntarComo],
  );

  const zona = hoy?.plan?.zonaHoraria ?? 'Europe/Madrid';
  const hora = horaEnElLocal(new Date(ahora), zona);
  const tenerElPin = (pin: string | null) => {
    pidiendoPin?.alTenerlo(pin);
    setPidiendoPin(null);
  };

  let dentro: ReactNode;
  if (hoy === undefined || datos === undefined) {
    dentro =
      fallo === null ? (
        <main className="grid flex-1 place-items-center">
          <Cargando que="el APPCC" />
        </main>
      ) : (
        <Mensaje titulo={fallo.quePasa} frase={fallo.queSePuedeHacer} />
      );
  } else if (hoy.plan === null) {
    dentro = (
      <Mensaje
        titulo="El APPCC no está configurado"
        frase="Lo configura en Estook quien lleva el local."
      />
    );
  } else if (haciendo !== null && quien === null) {
    const [titulo, pregunta] = TITULO[haciendo.que];
    dentro = (
      <QuienEres
        titulo={titulo}
        pregunta={pregunta}
        hora={hora}
        personas={personas}
        soloQuienLleva={haciendo.que === 'cerrar' || haciendo.que === 'resolver'}
        alElegir={setQuien}
        alVolver={volver}
      />
    );
  } else {
    dentro = (
      <LoDeHoy
        datos={hoy}
        haciendo={quien === null ? null : haciendo}
        arriba={{
          hora,
          alVolver: volver,
          quien,
          alCambiarQuien: () => {
            setQuien(null);
          },
        }}
        ahora={ahora}
        apuntando={apuntando}
        aviso={
          <>
            {hayAlgoNuevo !== null && alSalir !== undefined && (
              <Aviso
                texto={`Ha entrado en la cocina: ${hayAlgoNuevo}`}
                boton="Ver las comandas"
                alPulsar={alSalir}
              />
            )}
            {!conInternet ? (
              <Aviso
                icono={<IconoSinConexion size={20} />}
                texto={
                  esperan === 0
                    ? 'Sin internet. Se puede seguir apuntando'
                    : `Sin internet. ${esperan === 1 ? 'Una cosa guardada' : `${String(esperan)} cosas guardadas`}: sube sola al volver`
                }
              />
            ) : null}
            {noSubieron.map((c) => (
              <Aviso
                key={c.id}
                texto={`${c.que}, de ${c.nombre.split(' ')[0] ?? ''}: no se ha apuntado. ${c.porque ?? ''}`}
                boton="Visto"
                alPulsar={() => {
                  sacarDeLaCola(c.id);
                }}
              />
            ))}
          </>
        }
        alHacer={(que) => {
          setApuntando(false);
          setHaciendo(que);
        }}
        alApuntar={setApuntando}
        alSeguir={setHaciendo}
        alAcabar={volver}
        {...(alSalir === undefined ? {} : { alSalir })}
      />
    );
  }

  return (
    <ProveedorDeLaPuerta value={puerta}>
      <div
        className="flex min-h-dvh flex-col text-white"
        style={{ background: FONDO_DE_LA_TABLET }}
      >
        {dentro}
      </div>
      {pidiendoPin !== null && quien !== null && (
        <Hoja
          abierta
          titulo="PIN"
          alCerrar={() => {
            tenerElPin(null);
          }}
        >
          <PedirElPin
            nombre={quien.nombre}
            alTenerlo={tenerElPin}
            alDejarlo={() => {
              tenerElPin(null);
            }}
          />
        </Hoja>
      )}
    </ProveedorDeLaPuerta>
  );
}

function Mensaje({ titulo, frase }: { readonly titulo: string; readonly frase: string }) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-[10px] p-[28px] text-center">
      <h1 className="text-balance text-[1.75rem] font-extrabold">{titulo}</h1>
      <p className="max-w-[32rem] text-[1.0625rem] text-[#c3cfd2]">{frase}</p>
    </main>
  );
}

function Aviso({
  icono,
  texto,
  boton,
  alPulsar,
}: {
  readonly icono?: ReactNode;
  readonly texto: string;
  readonly boton?: string;
  readonly alPulsar?: () => void;
}) {
  return (
    <p
      role="status"
      className="flex flex-wrap items-center gap-[12px] rounded-[18px] border border-[#f59a3c] bg-[#2b2115] px-[16px] py-[10px] text-[1rem] font-semibold"
    >
      {icono}
      <span className="min-w-0 flex-1 basis-[220px]">{texto}</span>
      {boton !== undefined && (
        <button
          type="button"
          onClick={alPulsar}
          className="min-h-toque rounded-redondo bg-[#fff1dd] px-[20px] font-bold text-[#5e3500]"
        >
          {boton}
        </button>
      )}
    </p>
  );
}

// ── El día y lo que se está haciendo ─────────────────────────────────────────

function LoDeHoy({
  datos,
  haciendo,
  arriba,
  ahora,
  apuntando,
  aviso,
  alHacer,
  alApuntar,
  alSeguir,
  alAcabar,
  alSalir,
}: {
  readonly datos: AppccDeHoy;
  readonly haciendo: LoQueSeHace | null;
  readonly arriba: Parameters<typeof LimpiezaDeLaTablet>[0]['arriba'];
  readonly ahora: number;
  readonly apuntando: boolean;
  readonly aviso: ReactNode;
  readonly alHacer: (que: LoQueSeHace) => void;
  readonly alApuntar: (si: boolean) => void;
  /** Otro paso de lo mismo, con la misma persona. */
  readonly alSeguir: (que: LoQueSeHace) => void;
  readonly alAcabar: () => void;
  readonly alSalir?: () => void;
}) {
  const { hacer } = usarHacerEnElAppcc();

  // Las dos que en la tablet son suyas, a pantalla entera.
  if (haciendo?.que === 'limpieza') {
    return (
      <LimpiezaDeLaTablet
        datos={datos}
        arriba={arriba}
        alAcabar={alAcabar}
        alIrMal={() => {
          alSeguir({ que: 'algo_va_mal', id: crypto.randomUUID() });
        }}
      />
    );
  }
  const deFrio =
    haciendo?.que === 'abrir' && datos.plan?.apuntaTemperaturas === true
      ? haciendo.tareas.flatMap((t) =>
          t.tipo === 'temperaturas' ? losEquiposDe(datos, t.equipos) : [],
        )
      : [];
  if (haciendo?.que === 'abrir' && deFrio.length > 0) {
    const quedan = haciendo.tareas.filter((t) => t.tipo !== 'temperaturas');
    return (
      <TemperaturasDeLaTablet
        equipos={deFrio}
        arriba={arriba}
        alAcabar={() => {
          if (quedan.length > 0) alSeguir({ que: 'abrir', tareas: quedan });
          else alAcabar();
        }}
      />
    );
  }

  return (
    <>
      {apuntando ? (
        <LoQueSeApunta
          datos={datos}
          hora={arriba.hora}
          alHacer={alHacer}
          alVolver={() => {
            alApuntar(false);
          }}
        />
      ) : (
        <>
          <CabeceraDeLaTablet
            titulo="APPCC"
            hora={arriba.hora}
            alVolver={alSalir}
            volverA="Volver a las comandas"
            marca={
              <img
                src={IMAGENES_DE_MARCA.simbolo}
                alt=""
                className="h-[30px] w-auto max-[479px]:hidden"
              />
            }
          >
            <button
              type="button"
              onClick={() => {
                alApuntar(true);
              }}
              className="flex min-h-[48px] items-center gap-[10px] rounded-redondo bg-[linear-gradient(180deg,#ff922b,#ff7a00)] px-[22px] text-[1rem] font-bold text-[#111c1f] hover:brightness-105 max-[379px]:px-[14px]"
            >
              <IconoAnadir size={20} /> <span className="max-[379px]:sr-only">Apuntar</span>
            </button>
          </CabeceraDeLaTablet>
          <main className="flex flex-1 flex-col gap-[16px] p-[20px]">
            {aviso}
            <LosProblemasDeLaTablet datos={datos} alHacer={alHacer} />
            <ElRecorrido datos={datos} ahora={ahora} alHacer={alHacer} />
          </main>
        </>
      )}

      {haciendo?.que === 'abrir' && (
        <AbrirLaCocina datos={datos} tareas={haciendo.tareas} alCerrar={alAcabar} />
      )}
      {haciendo?.que === 'genero' && haciendo.pedido.albaranId !== null && (
        <RevisarElGenero
          albaranId={haciendo.pedido.albaranId}
          proveedor={haciendo.pedido.proveedor}
          pideNumero={datos.plan?.apuntaTemperaturas === true}
          alAcabar={alAcabar}
        />
      )}
      {haciendo?.que === 'contar' && (
        <QueHaPasado problema={elDeAhora(haciendo.problema, datos)} alAcabar={alAcabar} />
      )}
      {haciendo?.que === 'medir' && (
        <MedirDeNuevo
          problema={elDeAhora(haciendo.problema, datos)}
          bajoCero={(haciendo.problema.limite ?? 0) < 0}
          alAcabar={alAcabar}
        />
      )}
      {haciendo?.que === 'resolver' && (
        <DarPorResuelto problema={haciendo.problema} alAcabar={alAcabar} />
      )}
      {haciendo?.que === 'cerrar' && (
        <CerrarElDia
          datos={datos}
          alCerrar={alAcabar}
          alResolver={(problema) => {
            alSeguir(
              problema.deQue === 'equipo'
                ? { que: 'medir', problema }
                : { que: 'resolver', problema },
            );
          }}
        />
      )}
      {haciendo?.que === 'medir_uno' && <MedirUno datos={datos} alCerrar={alAcabar} />}
      {haciendo?.que === 'empezar' && (
        <EmpezarUnProceso datos={datos} que={haciendo.proceso} alCerrar={alAcabar} />
      )}
      {haciendo?.que === 'acabar' && (
        <AcabarElProceso
          proceso={haciendo.proceso}
          alCerrar={alAcabar}
          alEtiquetar={(proceso) => {
            alSeguir({ que: 'etiquetar', proceso });
          }}
        />
      )}
      {haciendo?.que === 'etiquetar' && (
        <Etiquetar datos={datos} proceso={haciendo.proceso} alCerrar={alAcabar} />
      )}
      {haciendo?.que === 'aceite' && (
        <ElAceite freidora={haciendo.freidora} hoy={datos.dia} alCerrar={alAcabar} />
      )}
      {haciendo?.que === 'alergenos' && (
        <PantallaDeUnTiron nombre="Alérgenos" paso={[1, 1]} alCerrar={alAcabar} pie={null}>
          <LosAlergenos />
        </PantallaDeUnTiron>
      )}
      {haciendo?.que === 'algo_va_mal' && (
        <QueHaPasado
          problema={{
            id: haciendo.id,
            deQue: 'otro',
            nombre: 'Algo va mal',
            hora: null,
            grados: null,
            limite: null,
            equipoId: null,
          }}
          antes={async (causa) =>
            (await hacer(
              'apuntar_en_el_appcc',
              { cosas: [{ que: 'problema', titulo: causa, problema_id: haciendo.id }] },
              `APPCC · ${causa}`,
            )) !== null
          }
          alAcabar={alAcabar}
        />
      )}
    </>
  );
}

/** Lo que está mal, arriba del todo y en rojo, con lo que falta. */
function LosProblemasDeLaTablet({
  datos,
  alHacer,
}: {
  readonly datos: AppccDeHoy;
  readonly alHacer: (que: LoQueSeHace) => void;
}) {
  const abiertos = losAbiertos(datos);
  if (abiertos.length === 0) return null;
  return (
    <ul className="grid grid-cols-1 gap-[12px] min-[900px]:grid-cols-2">
      {abiertos.map((p) => {
        const contado = p.pasos.some((s) => ['causa', 'comida', 'para_manana'].includes(s.que));
        const que = !contado ? 'contar' : p.deQue === 'equipo' ? 'medir' : 'resolver';
        return (
          <li key={p.id}>
            <Casilla
              como="falta"
              tipo="mal"
              titulo={p.titulo}
              debajo={contado ? loQueLeFalta(p) : 'Falta decir qué ha pasado'}
              aLaDerecha={
                <span className="shrink-0 rounded-redondo bg-white px-[16px] py-[10px] text-[1rem] font-bold text-[#7c1a12]">
                  {que === 'contar' ? 'Contarlo' : que === 'medir' ? 'Medir' : 'Resuelto'}
                </span>
              }
              alPulsar={() => {
                alHacer({ que, problema: p });
              }}
            />
          </li>
        );
      })}
    </ul>
  );
}

interface UnPaso {
  readonly clave: string;
  readonly hecho: boolean;
  /** Lo que está en marcha se ve en naranja, aunque no sea lo siguiente. */
  readonly enMarcha?: boolean;
  readonly pintar: (como: ComoVaElPaso) => ReactNode;
}

/** Apertura, Servicio y Cierre, uno al lado del otro: lo que toca, en su orden. */
function ElRecorrido({
  datos,
  ahora,
  alHacer,
}: {
  readonly datos: AppccDeHoy;
  readonly ahora: number;
  readonly alHacer: (que: LoQueSeHace) => void;
}) {
  if (datos.noSeAbre) {
    return <Mensaje titulo="Hoy no se abre" frase="No hay nada que apuntar." />;
  }
  const vistazo = datos.tareas.find((t) => t.tipo === 'vistazo');
  const apertura: readonly UnPaso[] = datos.tareas.filter(deAbrir).map((t) => {
    const cuantos = t.tipo === 'temperaturas' ? t.equipos.length : 0;
    const deCocina = t.tipo === 'temperaturas' && t.sitio === 'cocina';
    return {
      clave: t.clave,
      hecho: t.hecha,
      pintar: (como) => (
        <Casilla
          como={t.hecha && !t.bien ? 'falta' : como}
          tipo={t.tipo === 'temperaturas' ? 'frio' : 'limpio'}
          titulo={t.tipo === 'vistazo' ? 'Limpieza y plagas' : deCocina ? 'Cocina' : 'Barra'}
          debajo={
            t.tipo === 'vistazo'
              ? t.hecha
                ? t.bien
                  ? 'Bien'
                  : 'Algo iba mal'
                : 'Un vistazo'
              : `${String(cuantos)} ${cuantos === 1 ? 'equipo' : 'equipos'}`
          }
          aLaDerecha={t.hizo === null ? undefined : <QuienYHora hizo={t.hizo} />}
          alPulsar={
            t.hecha
              ? undefined
              : () => {
                  // Quien mira las neveras de la cocina echa el vistazo de paso.
                  const conVistazo = deCocina && vistazo !== undefined && !vistazo.hecha;
                  alHacer({ que: 'abrir', tareas: conVistazo ? [t, vistazo] : [t] });
                }
          }
        />
      ),
    };
  });

  const llegados = datos.pedidos.filter((p) => p.estado !== 'por_llegar');
  const porRevisar = llegados.filter((p) => p.estado === 'por_revisar');
  const revisados = llegados.filter(elPedidoEsta);
  const porLlegar = datos.pedidos.length - llegados.length;
  const elUltimo = revisados.findLast((p) => p.hizo !== null)?.hizo ?? null;
  const etiquetas = lasEtiquetasDeHoy(datos);
  const recibidos = `${String(revisados.length)} ${revisados.length === 1 ? 'recibido' : 'recibidos'}`;
  const servicio: readonly UnPaso[] = [
    ...(porRevisar.length === 0
      ? [
          {
            clave: 'pedidos',
            hecho: revisados.length > 0 && porLlegar === 0,
            pintar: (como: ComoVaElPaso) => (
              <Casilla
                como={como}
                tipo="genero"
                titulo="Pedidos"
                debajo={
                  porLlegar > 0
                    ? [
                        ...(revisados.length > 0 ? [recibidos] : []),
                        `${String(porLlegar)} por llegar`,
                      ].join(' · ')
                    : revisados.length > 0
                      ? recibidos
                      : 'Hoy no llega nada'
                }
                aLaDerecha={elUltimo === null ? undefined : <QuienYHora hizo={elUltimo} />}
              />
            ),
          },
        ]
      : porRevisar.map((p) => ({
          clave: p.clave,
          hecho: false,
          pintar: (como: ComoVaElPaso) => (
            <Casilla
              como={como}
              tipo="genero"
              titulo={p.proveedor}
              debajo={p.hora === null ? 'Por revisar' : `Llegó a las ${p.hora} · por revisar`}
              alPulsar={
                p.albaranId === null
                  ? undefined
                  : () => {
                      alHacer({ que: 'genero', pedido: p });
                    }
              }
            />
          ),
        }))),
    ...losEnMarcha(datos).map((p) => ({
      clave: p.id,
      hecho: false,
      enMarcha: true,
      pintar: () => (
        <Casilla
          como={vaPorHoras(p.que) && loQueQueda(p, ahora) < 0 ? 'falta' : 'ahora'}
          tipo={TIPO_DEL_PROCESO[p.que]}
          titulo={p.nombre}
          debajo={COMO_ES_EL_PROCESO[p.que].enMarcha}
          aLaDerecha={
            <span className="shrink-0 text-[1.375rem] font-extrabold tabular-nums text-[#ffb45e]">
              {laPastillaDelProceso(p, datos.dia, ahora)}
            </span>
          }
          alPulsar={() => {
            alHacer({ que: 'acabar', proceso: p });
          }}
        />
      ),
    })),
    ...(datos.cocina == null
      ? []
      : [
          {
            clave: 'etiquetas',
            hecho: etiquetas.cuantas > 0,
            pintar: (como: ComoVaElPaso) => (
              <Casilla
                como={como === 'ahora' ? 'luego' : como}
                tipo="etiqueta"
                titulo="Etiquetas"
                debajo={
                  etiquetas.cuantas === 0 ? 'Ninguna hoy' : `${String(etiquetas.cuantas)} hoy`
                }
                aLaDerecha={
                  etiquetas.ultima === null ? undefined : (
                    <QuienYHora hizo={{ ...etiquetas.ultima, tarde: false }} />
                  )
                }
                alPulsar={() => {
                  alHacer({ que: 'etiquetar', proceso: null });
                }}
              />
            ),
          },
        ]),
  ];

  const zonas = datos.tareas.filter((t) => t.tipo === 'limpieza');
  const limpias = zonas.filter((t) => t.hecha);
  const { hechos, de } = comoVaElDia(datos);
  const cierre: readonly UnPaso[] = [
    ...datos.tareas.flatMap((t): readonly UnPaso[] => {
      if (t.tipo !== 'aceite') return [];
      const freidora = datos.cocina?.freidoras.find((f) => f.id === t.freidoraId);
      if (freidora === undefined) return [];
      return [
        {
          clave: t.clave,
          hecho: t.hecha,
          pintar: (como) => (
            <Casilla
              como={como}
              tipo="aceite"
              titulo={freidora.nombre}
              debajo={loDelAceite(freidora, datos.dia)}
              aLaDerecha={t.hizo === null ? undefined : <QuienYHora hizo={t.hizo} />}
              alPulsar={() => {
                alHacer({ que: 'aceite', freidora });
              }}
            />
          ),
        },
      ];
    }),
    ...(zonas.length === 0
      ? []
      : [
          {
            clave: 'limpieza',
            hecho: limpias.length === zonas.length,
            pintar: (como: ComoVaElPaso) => {
              const ultima = limpias.findLast((t) => t.hizo !== null)?.hizo ?? null;
              return (
                <Casilla
                  como={como}
                  tipo="limpio"
                  titulo="Limpieza"
                  debajo={
                    limpias.length === 0
                      ? `${String(zonas.length)} ${zonas.length === 1 ? 'zona' : 'zonas'}`
                      : `${String(limpias.length)} de ${String(zonas.length)}`
                  }
                  aLaDerecha={
                    como === 'hecho' && ultima !== null ? <QuienYHora hizo={ultima} /> : undefined
                  }
                  alPulsar={() => {
                    alHacer({ que: 'limpieza' });
                  }}
                />
              );
            },
          },
        ]),
    {
      clave: 'cierre',
      hecho: datos.cierre !== null,
      pintar: (como) => (
        <Casilla
          como={como}
          tipo="sanidad"
          titulo={datos.cierre === null ? 'Cerrar el día' : 'Día cerrado'}
          debajo={
            datos.cierre !== null || datos.plan?.cierraA == null
              ? `${String(hechos)} de ${String(de)}`
              : `A las ${datos.plan.cierraA}`
          }
          aLaDerecha={datos.cierre === null ? undefined : <QuienYHora hizo={datos.cierre} />}
          alPulsar={
            datos.cierre === null
              ? () => {
                  alHacer({ que: 'cerrar' });
                }
              : undefined
          }
        />
      ),
    },
  ];

  // Lo siguiente de cada día es uno solo: el primero sin hacer.
  const elPrimero = [...apertura, ...servicio, ...cierre].find(
    (p) => !p.hecho && p.clave !== 'etiquetas' && (p.clave !== 'pedidos' || porRevisar.length > 0),
  )?.clave;
  const enColumna = (pasos: readonly UnPaso[]) =>
    pasos.map((p) => {
      const como: ComoVaElPaso = p.hecho
        ? 'hecho'
        : p.enMarcha === true || p.clave === elPrimero
          ? 'ahora'
          : 'luego';
      return { clave: p.clave, como, dentro: p.pintar(como) };
    });

  return (
    <div className="grid grid-cols-1 items-start gap-x-[22px] gap-y-[28px] min-[900px]:grid-cols-3">
      <ColumnaDelDia icono={<IconoSol size={24} />} titulo="Apertura" pasos={enColumna(apertura)} />
      <ColumnaDelDia
        icono={<IconoCubiertos size={24} />}
        titulo="Servicio"
        pasos={enColumna(servicio)}
      />
      <ColumnaDelDia icono={<IconoLuna size={24} />} titulo="Cierre" pasos={enColumna(cierre)} />
    </div>
  );
}

/** «Apuntar»: lo que no tiene hora. */
function LoQueSeApunta({
  datos,
  hora,
  alHacer,
  alVolver,
}: {
  readonly datos: AppccDeHoy;
  readonly hora: string;
  readonly alHacer: (que: LoQueSeHace) => void;
  readonly alVolver: () => void;
}) {
  const cocina = datos.cocina ?? null;
  const cosas: readonly {
    readonly tipo: Parameters<typeof Casilla>[0]['tipo'];
    readonly titulo: string;
    readonly debajo: string;
    readonly que: LoQueSeHace;
  }[] = [
    ...(cocina === null
      ? []
      : loQueSeEmpieza(cocina.hace).map((q) => ({
          tipo: TIPO_DEL_PROCESO[q.que],
          titulo: q.titulo,
          debajo: q.debajo,
          que: { que: 'empezar', proceso: q.que } as const,
        }))),
    ...(cocina === null
      ? []
      : [
          {
            tipo: 'etiqueta' as const,
            titulo: 'Etiqueta',
            debajo: 'De lo que se hace, se abre o se congela',
            que: { que: 'etiquetar', proceso: null } as const,
          },
          ...cocina.freidoras.map((f) => ({
            tipo: 'aceite' as const,
            titulo: cocina.freidoras.length === 1 ? 'Aceite' : `Aceite: ${f.nombre}`,
            debajo: loDelAceite(f, datos.dia),
            que: { que: 'aceite', freidora: f } as const,
          })),
          {
            tipo: 'alergeno' as const,
            titulo: 'Alérgenos',
            debajo: 'Qué lleva cada plato',
            que: { que: 'alergenos' } as const,
          },
        ]),
    ...(datos.equipos.length === 0
      ? []
      : [
          {
            tipo: 'frio' as const,
            titulo: 'Una temperatura',
            debajo: 'Una nevera o un congelador',
            que: { que: 'medir_uno' } as const,
          },
        ]),
    {
      tipo: 'mal',
      titulo: 'Algo va mal',
      debajo: 'Una avería, una plaga o alguien enfermo',
      que: { que: 'algo_va_mal', id: crypto.randomUUID() },
    },
  ];
  return (
    <>
      <CabeceraDeLaTablet titulo="Apuntar" hora={hora} alVolver={alVolver} />
      <main className="p-[20px]">
        <ul className="grid grid-cols-1 gap-[14px] min-[700px]:grid-cols-2">
          {cosas.map((c) => (
            <li key={c.titulo} className="flex min-h-[104px]">
              <Casilla
                como="luego"
                tipo={c.tipo}
                titulo={c.titulo}
                debajo={c.debajo}
                alPulsar={() => {
                  alHacer(c.que);
                }}
              />
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}
