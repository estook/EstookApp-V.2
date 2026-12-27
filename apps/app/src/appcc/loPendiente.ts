import {
  enGrados,
  estaBien,
  horaDeCorte,
  horaEnElLocal,
  jornadaDe,
  MINUTOS_PARA_VOLVER_A_MEDIR,
  NOMBRE_DE_LO_QUE_SE_HACE,
  type QueSeHaceConLaComida,
} from '@estook/dominio';
import type { Pendiente } from '../sinConexion/cola.ts';
import type { AppccDeHoy, PasoDelProblema, Problema, QuienLoHizo } from './contrato.ts';

/**
 * **Hoy, con lo apuntado en este móvil que aún no ha subido** (0236, «Sin internet» de la maqueta).
 *
 * Se calcula encima de lo último que contestó el servidor: así, sin señal, lo hecho sale hecho, con su hora y
 * «Por subir», y no se hace dos veces. Al subir, el servidor contesta lo mismo y esto ya no pinta nada.
 */

interface Cosa {
  readonly que: string;
  readonly equipo_id?: string;
  readonly zona_id?: string;
  readonly grados?: number | null;
  readonly bien?: boolean;
  readonly titulo?: string;
  readonly problema_id?: string;
}

/** Lo guardado de otro día no vale para hoy: lo de cada día vuelve a estar por hacer. */
function deHoy(datos: AppccDeHoy, ahora: Date): AppccDeHoy {
  const plan = datos.plan;
  if (plan === null) return datos;
  const dia = jornadaDe(ahora, plan.zonaHoraria, horaDeCorte(plan.corte));
  if (dia <= datos.dia) return datos;
  return {
    ...datos,
    dia,
    tareas: datos.tareas.map((t) => ({ ...t, hecha: false, hizo: null, bien: true })),
    pedidos: [],
    problemas: datos.problemas.filter((p) => p.resuelto === null),
    ayer: [],
    noSeAbre: false,
    cierre: null,
  };
}

export function conLoPendiente(
  servidor: AppccDeHoy,
  pendientes: readonly Pendiente[],
  yo: { readonly personaId: string; readonly nombre: string } | null,
  ahora: number,
): AppccDeHoy {
  let datos = deHoy(servidor, new Date(ahora));
  const plan = datos.plan;
  if (plan === null || yo === null) return datos;

  const medidas = new Set<string>();
  for (const p of pendientes) {
    const hecho = new Date(p.hechoEn);
    const dia = jornadaDe(hecho, plan.zonaHoraria, horaDeCorte(plan.corte));
    const hora = horaEnElLocal(hecho, plan.zonaHoraria);
    const hizo: QuienLoHizo = {
      personaId: yo.personaId,
      quien: yo.nombre,
      hora,
      tarde: false,
      porSubir: true,
    };
    const paso = (que: PasoDelProblema['que'], texto: string, grados: number | null = null) => ({
      que,
      texto,
      grados,
      personaId: yo.personaId,
      quien: yo.nombre,
      hora,
      dia,
    });
    const enElProblema = (id: string, cambia: (suyo: Problema) => Problema) => {
      datos = { ...datos, problemas: datos.problemas.map((x) => (x.id === id ? cambia(x) : x)) };
    };
    const abrir = (nuevo: Pick<Problema, 'id' | 'deQue' | 'titulo'> & Partial<Problema>) => {
      if (datos.problemas.some((x) => x.id === nuevo.id)) return;
      const medir = new Date(p.hechoEn + MINUTOS_PARA_VOLVER_A_MEDIR * 60_000);
      datos = {
        ...datos,
        problemas: [
          ...datos.problemas,
          {
            dia,
            equipoId: null,
            albaranId: null,
            grados: null,
            limite: null,
            personaId: yo.personaId,
            quien: yo.nombre,
            hora,
            abiertoEn: hecho.toISOString(),
            pasos: [],
            resuelto: null,
            medirEn:
              nuevo.deQue === 'equipo'
                ? { hora: horaEnElLocal(medir, plan.zonaHoraria), en: medir.toISOString() }
                : null,
            fotos: [],
            ...nuevo,
          },
        ],
      };
    };

    if (p.comando === 'apuntar_en_el_appcc') {
      for (const cosa of (p.entrada as { cosas: readonly Cosa[] }).cosas) {
        if (cosa.que === 'temperatura' && cosa.equipo_id !== undefined) {
          const equipo = datos.equipos.find((e) => e.id === cosa.equipo_id);
          const grados = cosa.grados ?? null;
          const bien =
            grados === null || equipo === undefined
              ? cosa.bien !== false
              : estaBien(grados, equipo.limite);
          if (dia === datos.dia) medidas.add(cosa.equipo_id);
          if (!bien && cosa.problema_id !== undefined) {
            abrir({
              id: cosa.problema_id,
              deQue: 'equipo',
              titulo:
                grados === null
                  ? `${equipo?.nombre ?? 'Un equipo'}, fuera de su temperatura`
                  : `${equipo?.nombre ?? 'Un equipo'} a ${enGrados(grados)}`,
              equipoId: cosa.equipo_id,
              grados,
              limite: equipo?.limite ?? null,
            });
          }
          datos = {
            ...datos,
            tareas: datos.tareas.map((t) =>
              t.tipo === 'temperaturas' &&
              t.equipos.includes(cosa.equipo_id ?? '') &&
              t.equipos.every((id) => medidas.has(id))
                ? { ...t, hecha: true, bien: t.bien && bien, hizo }
                : t,
            ),
          };
        } else if ((cosa.que === 'vistazo' || cosa.que === 'limpieza') && dia === datos.dia) {
          datos = {
            ...datos,
            tareas: datos.tareas.map((t) =>
              !t.hecha &&
              (cosa.que === 'vistazo'
                ? t.tipo === 'vistazo'
                : t.tipo === 'limpieza' && t.zonaId === cosa.zona_id)
                ? { ...t, hecha: true, bien: cosa.bien !== false, hizo }
                : t,
            ),
          };
        }
        if (cosa.que === 'vistazo' && cosa.bien === false && cosa.problema_id !== undefined) {
          const titulo = cosa.titulo ?? 'La cocina no está bien';
          abrir({ id: cosa.problema_id, titulo, deQue: 'limpieza' });
        }
        if (cosa.que === 'problema' && cosa.problema_id !== undefined) {
          const titulo = cosa.titulo ?? 'Un problema';
          abrir({ id: cosa.problema_id, titulo, deQue: 'otro' });
        }
      }
    } else if (p.comando === 'lo_que_se_hizo_en_el_appcc') {
      const e = p.entrada as {
        problema_id: string;
        causa?: string;
        nota?: string;
        comida?: QueSeHaceConLaComida;
      };
      enElProblema(e.problema_id, (suyo) => ({
        ...suyo,
        pasos: [
          ...suyo.pasos,
          ...(e.causa === undefined && e.nota === undefined
            ? []
            : [paso('causa', [e.causa, e.nota].filter((t) => t !== undefined).join(' · '))]),
          ...(e.comida === undefined ? [] : [paso('comida', NOMBRE_DE_LO_QUE_SE_HACE[e.comida])]),
        ],
      }));
    } else if (p.comando === 'medir_de_nuevo') {
      const e = p.entrada as { problema_id: string; grados?: number | null; bien?: boolean };
      enElProblema(e.problema_id, (suyo) => {
        const grados = e.grados ?? null;
        const bien =
          grados !== null && suyo.limite !== null ? estaBien(grados, suyo.limite) : e.bien === true;
        return {
          ...suyo,
          pasos: [
            ...suyo.pasos,
            paso('medida', grados === null ? 'Medida de nuevo' : enGrados(grados), grados),
          ],
          ...(bien
            ? {
                medirEn: null,
                resuelto: {
                  hora,
                  en: hecho.toISOString(),
                  minutos: Math.max(
                    0,
                    Math.trunc((p.hechoEn - Date.parse(suyo.abiertoEn)) / 60_000),
                  ),
                },
              }
            : {}),
        };
      });
    } else if (p.comando === 'revisar_el_genero') {
      const e = p.entrada as { albaran_id: string; como: string; grados?: number | null };
      datos = {
        ...datos,
        pedidos: datos.pedidos.map((x) =>
          x.albaranId !== e.albaran_id
            ? x
            : {
                ...x,
                estado: e.como === 'sin_revisar' ? 'sin_revisar' : 'revisado',
                bien: e.como !== 'mal',
                grados: e.grados ?? null,
                hizo,
              },
        ),
      };
    }
  }
  return datos;
}
