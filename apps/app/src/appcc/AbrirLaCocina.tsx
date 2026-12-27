import { useState } from 'react';
import { COMO_SE_GUARDA, elLimiteDe, enGrados, type ElLimite } from '@estook/dominio';
import { ErrorEnCristiano } from '@estook/ui';
import { IconoAdelante, IconoAtencion, IconoHecho } from '@estook/iconos';
import type { AppccDeHoy, EquipoDeFrio, TareaDeHoy } from './contrato.ts';
import { losEquiposDe, oMenos, tipoDelEquipo } from './comoSeDice.ts';
import { losGrados } from './losGrados.ts';
import { QueHaPasado, type ElProblemaDeAhora } from './AlgoVaMal.tsx';
import {
  BotonDelAppcc,
  DeDonde,
  Elegible,
  FilaDelControl,
  PantallaDeUnTiron,
  Porque,
  TarjetaDeFilas,
  VisorYTeclado,
} from './piezas.tsx';
import { usarHacerEnElAppcc } from '../ganchos/usarHacerEnElAppcc.ts';

/**
 * Abrir la cocina (0236, lámina 1): las neveras y un vistazo, de un tirón. «Todo bien» o «Algo va mal».
 *
 * Con las temperaturas apuntadas, cada equipo pide su número, y se suben juntos al acabar: la pantalla no
 * espera a internet entre una nevera y otra. Si se cierra a medias, lo escrito se guarda.
 */

type Paso =
  | { readonly tipo: 'mirar'; readonly equipos: readonly EquipoDeFrio[] }
  | { readonly tipo: 'numero'; readonly equipo: EquipoDeFrio; readonly ultimo: boolean }
  | { readonly tipo: 'vistazo' };

interface Cosa {
  readonly que: 'temperatura' | 'vistazo';
  readonly [mas: string]: unknown;
}

const EN_LETRA = ['', '', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve'];

function laPregunta(equipos: readonly EquipoDeFrio[]): string {
  if (equipos.length === 1) return `¿${equipos[0]?.nombre ?? ''}: está en su temperatura?`;
  return `¿Los ${EN_LETRA[equipos.length] ?? String(equipos.length)} están en su temperatura?`;
}

/** De dónde sale el límite de cada uno, sin repetir la misma norma. */
function DeDondeSalen({ equipos }: { readonly equipos: readonly EquipoDeFrio[] }) {
  const leyes = new Map<string, { limite: ElLimite; equipos: string[] }>();
  const delLocal: string[] = [];
  for (const e of equipos) {
    const ley = elLimiteDe(e.guarda);
    if (ley === null) delLocal.push(e.nombre);
    else {
      const clave = `${ley.norma}|${String(ley.maximo)}|${ley.por}`;
      const suya = leyes.get(clave) ?? { limite: ley, equipos: [] };
      suya.equipos.push(e.nombre);
      leyes.set(clave, suya);
    }
  }
  return (
    <Porque titulo="De dónde salen estos límites">
      {[...leyes.values()].map(({ limite, equipos: suyos }) => (
        <DeDonde key={`${limite.norma}${limite.por}`} sale="ley">
          {suyos.join(', ')}: {enGrados(limite.maximo)} por{' '}
          {COMO_SE_GUARDA[limite.por].nombre.toLocaleLowerCase('es')}. {limite.norma}.
        </DeDonde>
      ))}
      {delLocal.length > 0 && (
        <DeDonde sale="local">
          {delLocal.join(', ')}: la ley no pone uno; manda lo que diga el envase.
        </DeDonde>
      )}
      {equipos.some((e) => e.motivo !== null) && (
        <span>
          {equipos
            .filter((e) => e.motivo !== null)
            .map((e) => `${e.nombre}: ${e.motivo ?? ''}`)
            .join(' · ')}
        </span>
      )}
    </Porque>
  );
}

const LO_QUE_SE_MIRA = [
  { tipo: 'limpio', titulo: 'Superficies y utensilios', debajo: 'Limpios y secos' },
  { tipo: 'plaga', titulo: 'Suelo, rincones y almacén', debajo: 'Sin insectos ni roedores' },
  { tipo: 'jabon', titulo: 'Lavamanos', debajo: 'Con jabón y papel' },
] as const;

export function AbrirLaCocina({
  datos,
  tareas,
  alCerrar,
}: {
  readonly datos: AppccDeHoy;
  /** Las que se hacen de un tirón: todas las de abrir, o solo la que se ha pulsado. */
  readonly tareas: readonly TareaDeHoy[];
  readonly alCerrar: () => void;
}) {
  const { hacer, haciendo, error } = usarHacerEnElAppcc();
  // Los pasos se deciden al empezar: lo que se va guardando no los cambia a mitad.
  const [pasos] = useState<readonly Paso[]>(() =>
    tareas.flatMap((t): Paso[] => {
      if (t.tipo === 'vistazo') return [{ tipo: 'vistazo' }];
      if (t.tipo !== 'temperaturas') return [];
      const equipos = losEquiposDe(datos, t.equipos);
      return datos.plan?.apuntaTemperaturas === true
        ? equipos.map((equipo, i) => ({
            tipo: 'numero',
            equipo,
            ultimo: i === equipos.length - 1,
          }))
        : [{ tipo: 'mirar', equipos }];
    }),
  );
  const [cual, setCual] = useState(0);
  const [escrito, setEscrito] = useState('');
  const [guardados, setGuardados] = useState<readonly Cosa[]>([]);
  const [mirando, setMirando] = useState<'elegir' | null>(null);
  const [marcados, setMarcados] = useState<readonly string[]>([]);
  /** Los que están mal y aún no tienen su número. */
  const [malos, setMalos] = useState<readonly EquipoDeFrio[]>([]);
  const [problema, setProblema] = useState<ElProblemaDeAhora | null>(null);
  const [delVistazo, setDelVistazo] = useState<string | null>(null);

  const paso = pasos[cual];
  const total = pasos.length;
  const posicion = [Math.min(cual + 1, total), total] as const;

  function siguiente() {
    setEscrito('');
    setMirando(null);
    setMarcados([]);
    setProblema(null);
    setDelVistazo(null);
    if (cual + 1 >= total) alCerrar();
    else setCual(cual + 1);
  }

  const subir = (cosas: readonly Cosa[]) =>
    hacer('apuntar_en_el_appcc', { cosas }, 'APPCC · Abrir la cocina');

  function salir() {
    // Lo que ya se había escrito no se pierde por cerrar a medias.
    if (guardados.length > 0) void subir(guardados);
    alCerrar();
  }

  if (paso === undefined) return null;

  // ── Un problema a mitad: se cuenta, y se sigue por donde iba ───────────────
  if (problema !== null) {
    return (
      <QueHaPasado
        key={problema.id}
        problema={problema}
        alAcabar={() => {
          if (malos.length > 0) {
            setProblema(null);
            setEscrito('');
          } else siguiente();
        }}
      />
    );
  }
  if (delVistazo !== null) {
    return (
      <QueHaPasado
        problema={{
          id: delVistazo,
          deQue: 'limpieza',
          nombre: 'La cocina no está bien',
          hora: null,
          grados: null,
          limite: null,
          equipoId: null,
        }}
        antes={async (causa) =>
          (await subir([
            { que: 'vistazo', bien: false, titulo: causa, problema_id: delVistazo },
          ])) !== null
        }
        alAcabar={siguiente}
      />
    );
  }

  // ── El número de uno que está mal ──────────────────────────────────────────
  const malo = malos[0];
  const conNumero = malo ?? (paso.tipo === 'numero' ? paso.equipo : null);
  if (conNumero !== null) {
    const grados = losGrados(escrito);
    const alta = grados !== null && grados > conNumero.limite;
    const esElUltimo = paso.tipo === 'numero' && paso.ultimo;
    const conSuProblema = async (numero: number | null) => {
      const id = crypto.randomUUID();
      const hecho = await subir([
        ...guardados,
        {
          que: 'temperatura',
          equipo_id: conNumero.id,
          ...(numero === null ? { bien: false } : { grados: numero }),
          problema_id: id,
        },
      ]);
      if (hecho === null) return;
      setGuardados([]);
      setMalos(malos.slice(1));
      setProblema({
        id,
        deQue: 'equipo',
        nombre: conNumero.nombre,
        hora: null,
        grados: numero,
        limite: conNumero.limite,
        equipoId: conNumero.id,
      });
    };
    return (
      <PantallaDeUnTiron
        nombre="Temperaturas"
        paso={posicion}
        titulo={malo === undefined ? 'Temperaturas' : '¿Cuánto marca?'}
        guia="Mira el visor y pon lo que marca."
        alCerrar={salir}
        pie={
          <>
            <BotonDelAppcc
              alto
              tono={alta ? 'naranja' : 'verde'}
              icono={alta ? <IconoAtencion size={26} /> : <IconoHecho size={26} />}
              cargando={haciendo}
              disabled={grados === null}
              onClick={() => {
                if (grados === null) return;
                if (alta) {
                  void conSuProblema(grados);
                  return;
                }
                const cosas: readonly Cosa[] = [
                  ...guardados,
                  { que: 'temperatura', equipo_id: conNumero.id, grados },
                ];
                if (malo !== undefined || esElUltimo) {
                  void (async () => {
                    if ((await subir(cosas)) === null) return;
                    setGuardados([]);
                    const quedan = malos.slice(1);
                    setMalos(quedan);
                    setEscrito('');
                    if (quedan.length === 0) siguiente();
                  })();
                } else {
                  setGuardados(cosas);
                  siguiente();
                }
              }}
            >
              {alta
                ? '¿Qué ha pasado?'
                : malo !== undefined || esElUltimo
                  ? 'Guardar'
                  : 'Siguiente'}
            </BotonDelAppcc>
            <BotonDelAppcc
              tono="blanco"
              medio
              disabled={haciendo}
              onClick={() => {
                void conSuProblema(null);
              }}
            >
              No marca nada
            </BotonDelAppcc>
          </>
        }
      >
        {error !== null && <ErrorEnCristiano error={error} />}
        <VisorYTeclado
          titulo={conNumero.nombre}
          limite={conNumero.limite}
          escrito={escrito}
          bajoCero={conNumero.limite < 0}
          alEscribir={setEscrito}
        />
      </PantallaDeUnTiron>
    );
  }

  // ── Mirar los visores, sin escribirlos ─────────────────────────────────────
  if (paso.tipo === 'mirar') {
    if (mirando === 'elegir') {
      return (
        <PantallaDeUnTiron
          nombre="Qué equipo está mal"
          paso={posicion}
          titulo="¿Cuál no está bien?"
          guia="Los demás quedan como que están en su temperatura."
          alCerrar={salir}
          alVolver={() => {
            setMirando(null);
          }}
          pie={
            <BotonDelAppcc
              alto
              icono={<IconoAdelante size={26} />}
              cargando={haciendo}
              disabled={marcados.length === 0}
              onClick={() => {
                // Los que están bien se apuntan ya; los que no, cada uno con su número.
                setGuardados(
                  paso.equipos
                    .filter((e) => !marcados.includes(e.id))
                    .map((e) => ({ que: 'temperatura', equipo_id: e.id, bien: true })),
                );
                setMalos(paso.equipos.filter((e) => marcados.includes(e.id)));
              }}
            >
              Seguir
            </BotonDelAppcc>
          }
        >
          {paso.equipos.map((e) => (
            <Elegible
              key={e.id}
              varias
              tipo={tipoDelEquipo(e)}
              elegida={marcados.includes(e.id)}
              titulo={e.nombre}
              debajo={oMenos(e.limite)}
              alPulsar={() => {
                setMarcados(
                  marcados.includes(e.id)
                    ? marcados.filter((x) => x !== e.id)
                    : [...marcados, e.id],
                );
              }}
            />
          ))}
        </PantallaDeUnTiron>
      );
    }
    return (
      <PantallaDeUnTiron
        nombre="Las neveras"
        paso={posicion}
        titulo={laPregunta(paso.equipos)}
        guia="Mira el visor de cada uno."
        alCerrar={salir}
        pie={
          <DosBotones
            haciendo={haciendo}
            alEstarBien={() => {
              void (async () => {
                const hecho = await subir(
                  paso.equipos.map((e) => ({ que: 'temperatura', equipo_id: e.id, bien: true })),
                );
                if (hecho !== null) siguiente();
              })();
            }}
            alEstarMal={() => {
              if (paso.equipos.length === 1) setMalos(paso.equipos);
              else setMirando('elegir');
            }}
          />
        }
      >
        {error !== null && <ErrorEnCristiano error={error} />}
        <TarjetaDeFilas>
          {paso.equipos.map((e) => (
            <FilaDelControl
              key={e.id}
              tipo={tipoDelEquipo(e)}
              titulo={e.nombre}
              debajo={oMenos(e.limite)}
            />
          ))}
        </TarjetaDeFilas>
        <DeDondeSalen equipos={paso.equipos} />
      </PantallaDeUnTiron>
    );
  }

  // ── Un vistazo a la cocina ─────────────────────────────────────────────────
  return (
    <PantallaDeUnTiron
      nombre="La cocina"
      paso={posicion}
      titulo="¿La cocina está limpia y sin plagas?"
      guia="Un vistazo antes de empezar."
      alCerrar={salir}
      pie={
        <DosBotones
          haciendo={haciendo}
          alEstarBien={() => {
            void (async () => {
              if ((await subir([{ que: 'vistazo', bien: true }])) !== null) siguiente();
            })();
          }}
          alEstarMal={() => {
            setDelVistazo(crypto.randomUUID());
          }}
        />
      }
    >
      {error !== null && <ErrorEnCristiano error={error} />}
      <TarjetaDeFilas>
        {LO_QUE_SE_MIRA.map((m) => (
          <FilaDelControl key={m.titulo} {...m} />
        ))}
      </TarjetaDeFilas>
    </PantallaDeUnTiron>
  );
}

function DosBotones({
  haciendo,
  alEstarBien,
  alEstarMal,
}: {
  readonly haciendo: boolean;
  readonly alEstarBien: () => void;
  readonly alEstarMal: () => void;
}) {
  return (
    <>
      <BotonDelAppcc
        alto
        tono="verde"
        icono={<IconoHecho size={26} />}
        cargando={haciendo}
        onClick={alEstarBien}
      >
        Todo bien
      </BotonDelAppcc>
      <BotonDelAppcc
        alto
        tono="rojo"
        icono={<IconoAtencion size={26} />}
        disabled={haciendo}
        onClick={alEstarMal}
      >
        Algo va mal
      </BotonDelAppcc>
    </>
  );
}
