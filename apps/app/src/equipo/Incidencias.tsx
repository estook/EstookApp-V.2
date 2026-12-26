import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  NOMBRE_DEL_GRUPO_DE_INCIDENCIAS,
  cuantasPorGrupo,
  esGrupoDeIncidencias,
  grupoDeLaIncidencia,
} from '@estook/dominio';
import { Aviso, Boton, Cargando, EstadoVacio, Tarjeta } from '@estook/ui';
import { IconoEquipo, IconoPersona, IconoRejilla, IconoReloj, IconoTarda } from '@estook/iconos';
import { usarLectura } from '../ganchos/usarLectura.ts';
import { usarPersonaAbierta } from '../ganchos/usarPersonaAbierta.ts';
import { DONDE_ESTA_EL_HORARIO } from '../horario/contrato.ts';
import { CabeceraDeDentro } from '../piezas/deColor.tsx';
import {
  FilaDePastillas,
  PastillaQueSeDespliega,
  PastillaQueSeToca,
} from '../piezas/pastillas.tsx';
import { FichaDePersona } from './FichaDePersona.tsx';
import type { LasIncidencias, UnaIncidencia } from './contrato.ts';
import { ElegirElPeriodo } from './ElegirElPeriodo.tsx';
import { esUnPeriodo } from './elPeriodo.ts';
import { Justificar, ListaPorDias } from './ListaDeIncidencias.tsx';

/**
 * Equipo › Fichajes › Incidencias (repaso del 9-oct, decisión 0081; dentro de Fichajes desde la 0204).
 *
 * «Si un día un trabajador no ficha y no está justificado no hay sitio donde lo
 * muestre.» Aquí está **cada falta, cada retraso y cada fichaje raro**, del más nuevo
 * al más viejo y agrupado por días, con lo que se puede hacer con cada uno:
 *
 *   · **Justificar** una falta o un retraso (estaba de baja, cambió el turno, avisó):
 *     deja de contar en todas partes y se queda a la vista con quién lo dijo.
 *   · **Abrir** el fichaje raro en la ficha de la persona, donde se corrige.
 *   · **Está bien**, para lo fichado sin conexión.
 *
 * Una lista y tres filtros —quién, cuándo y de qué tipo—, que van en la dirección: se llega con ellos
 * puestos desde las cifras y desde la ficha de cada uno. Todo sale del **horario publicado**: sin él,
 * no hay faltas que contar, y se dice.
 */
const TIPOS = [
  { id: 'todas', nombre: 'Todas', icono: IconoRejilla },
  { id: 'faltas', nombre: NOMBRE_DEL_GRUPO_DE_INCIDENCIAS.faltas, icono: IconoPersona },
  { id: 'retrasos', nombre: NOMBRE_DEL_GRUPO_DE_INCIDENCIAS.retrasos, icono: IconoTarda },
  { id: 'fichajes', nombre: NOMBRE_DEL_GRUPO_DE_INCIDENCIAS.fichajes, icono: IconoReloj },
] as const;

export function Incidencias() {
  const navegar = useNavigate();
  const persona = usarPersonaAbierta();
  const [parametros, ponerParametros] = useSearchParams();
  const de = parametros.get('de') ?? '';
  const tipo = parametros.get('tipo');
  const grupo = esGrupoDeIncidencias(tipo) ? tipo : null;
  const pedido = parametros.get('periodo');
  const periodo = esUnPeriodo(pedido) ? pedido : '30';
  const [justificando, setJustificando] = useState<UnaIncidencia | null>(null);
  const [noticia, setNoticia] = useState<string | null>(null);

  function poner(clave: string, valor: string | null) {
    const nuevos = new URLSearchParams(parametros);
    if (valor === null) nuevos.delete(clave);
    else nuevos.set(clave, valor);
    ponerParametros(nuevos, { replace: true });
  }

  // Las de todos, y aquí se deja solo a quien se mire: así se sabe quién tiene alguna.
  const datos = usarLectura<LasIncidencias>('las_incidencias', { periodo });
  const lo = datos.data;
  const suyas = (lo?.incidencias ?? []).filter((i) => de === '' || i.personaId === de);
  const cuentas = cuantasPorGrupo(
    suyas.map((i) => ({ tipo: i.tipo, justificada: i.justificacion !== null })),
  );
  const lista = suyas.filter((i) => grupo === null || grupoDeLaIncidencia(i.tipo) === grupo);
  const gente = new Map(
    (lo?.incidencias ?? []).map((i) => [i.personaId, `${i.nombre} ${i.apellidos ?? ''}`.trim()]),
  );
  // Se llega desde su ficha aunque en estos días no tenga ninguna.
  if (de !== '' && !gente.has(de)) gente.set(de, 'Solo una persona');

  return (
    <div className="flex flex-col gap-e4">
      <CabeceraDeDentro
        titulo="Incidencias"
        aDonde="Fichajes"
        alVolver={() => {
          void navegar(`/equipo/fichajes${periodo === '30' ? '' : `?periodo=${periodo}`}`);
        }}
        {...(lo === undefined
          ? {}
          : {
              debajo:
                cuentas.todas === 0
                  ? 'Todas resueltas'
                  : `${String(cuentas.todas)} sin resolver · desde el ${fechaCorta(lo.desde)}`,
            })}
      />

      <div className="flex flex-wrap items-center gap-[10px]">
        <div className="flex w-full gap-[10px] lg:w-auto [&>:first-child]:min-w-0 [&>:first-child]:flex-1">
          <PastillaQueSeDespliega
            etiqueta="De quién"
            icono={<IconoEquipo size={17} />}
            valor={de}
            opciones={[
              { valor: '', texto: 'Todo el equipo' },
              ...[...gente]
                .sort((a, b) => a[1].localeCompare(b[1], 'es'))
                .map(([valor, texto]) => ({ valor, texto })),
            ]}
            ancha
            alElegir={(id) => {
              poner('de', id === '' ? null : id);
            }}
          />
          <ElegirElPeriodo
            periodo={periodo}
            alElegir={(p) => {
              poner('periodo', p === '30' ? null : p);
            }}
          />
        </div>
        <FilaDePastillas etiqueta="De qué tipo">
          {TIPOS.map(({ id, nombre, icono: Icono }) => (
            <PastillaQueSeToca
              key={id}
              puesta={(grupo ?? 'todas') === id}
              icono={<Icono size={17} aria-hidden className="max-lg:hidden" />}
              alPulsar={() => {
                poner('tipo', id === 'todas' ? null : id);
              }}
            >
              {nombre}
              {lo !== undefined && <b className="tabular-nums">{cuentas[id]}</b>}
            </PastillaQueSeToca>
          ))}
        </FilaDePastillas>
      </div>

      {noticia !== null && (
        <Aviso
          tono="bien"
          titulo={noticia}
          esNoticia
          alCerrar={() => {
            setNoticia(null);
          }}
        >
          Queda guardado con tu nombre.
        </Aviso>
      )}

      {datos.isError ? (
        <Aviso tono="mal" titulo="No se ha podido leer las incidencias">
          Vuelve a intentarlo dentro de un momento.
        </Aviso>
      ) : lo === undefined ? (
        <Cargando que="las incidencias" forma="lista-cara" lineas={4} />
      ) : (
        <>
          {/* Con la lista vacía lo dice el vacío, con su botón: dos veces sería ruido. */}
          {!lo.hayHorarioPublicado && lista.length > 0 && (
            <Aviso
              tono="info"
              titulo="Sin horario publicado en estos días"
              accion={<IrAlHorario />}
            >
              Las faltas y los retrasos se cuentan con el horario publicado.
            </Aviso>
          )}
          {lista.length === 0 ? (
            <Tarjeta>
              <EstadoVacio
                compacto
                dibujo="todo-en-orden"
                acento="var(--color-app-equipo)"
                titulo={
                  grupo === null
                    ? 'Nada que mirar'
                    : `Ninguna en ${NOMBRE_DEL_GRUPO_DE_INCIDENCIAS[grupo].toLowerCase()}`
                }
                frase={
                  lo.hayHorarioPublicado
                    ? 'Todos vinieron a su turno y ficharon bien.'
                    : 'Cuando publiques el horario, aquí sale quién no vino o llegó tarde.'
                }
                {...(lo.hayHorarioPublicado ? {} : { accion: <IrAlHorario /> })}
              />
            </Tarjeta>
          ) : (
            <ListaPorDias
              incidencias={lista}
              hoy={lo.hasta}
              puedeJustificar={lo.puedeJustificar}
              alJustificar={setJustificando}
              alAbrir={(i) => {
                persona.abrir(i.personaId);
              }}
              alHecho={setNoticia}
            />
          )}
        </>
      )}

      {justificando !== null && (
        <Justificar
          incidencia={justificando}
          alCerrar={() => {
            setJustificando(null);
          }}
          alHecho={() => {
            setJustificando(null);
            setNoticia('Justificada');
          }}
        />
      )}

      <FichaDePersona personaId={persona.abierta} alCerrar={persona.cerrar} />
    </div>
  );
}

function IrAlHorario() {
  const navegar = useNavigate();
  return (
    <Boton
      tono="secundario"
      onClick={() => {
        void navegar(DONDE_ESTA_EL_HORARIO);
      }}
    >
      Ir al horario
    </Boton>
  );
}

/** «6 oct». */
function fechaCorta(fecha: string): string {
  return new Date(`${fecha}T12:00:00Z`).toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'short',
  });
}
