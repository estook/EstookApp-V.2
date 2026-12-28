import {
  COMO_ES_EL_PROCESO,
  comoAcabaElProceso,
  elAceiteEstaBien,
  elProblemaDelAceite,
  elProblemaDelProceso,
  CONTRA_EL_ANISAKIS,
  cuandoCaduca,
  enGrados,
  estaBien,
  fechaEnElLocal,
  fechaOperativa,
  horaDeCorte,
  horaEnElLocal,
  HORAS_CON_HUEVO_CRUDO,
  instanteEnElLocal,
  jornadaDe,
  MINUTOS_PARA_VOLVER_A_MEDIR,
  NOMBRE_DE_LO_QUE_SE_HACE,
  type ProcesoDelAppcc,
  type QueSeHaceConLaComida,
  type TipoDeEtiqueta,
} from '@estook/dominio';
import type { AppccDeHoy, PasoDelProblema, Problema, QuienLoHizo, UnProceso } from './contrato.ts';

/**
 * **Hoy, con lo apuntado en este móvil que aún no ha subido** (0236, «Sin internet» de la maqueta).
 *
 * Se calcula encima de lo último que contestó el servidor: así, sin señal, lo hecho sale hecho, con su hora y
 * «Por subir», y no se hace dos veces. Al subir, el servidor contesta lo mismo y esto ya no pinta nada.
 */

/** Lo guardado sin señal. En la tablet lo ha hecho cada uno, y por eso puede traer su cara. */
export interface LoGuardado {
  readonly comando: string;
  readonly entrada: unknown;
  readonly hechoEn: number;
  readonly yo?: { readonly personaId: string; readonly nombre: string };
}

interface Cosa {
  readonly que: string;
  readonly equipo_id?: string;
  readonly zona_id?: string;
  readonly freidora_id?: string;
  readonly aceite?: string;
  readonly polares?: number;
  readonly grados?: number | null;
  readonly bien?: boolean;
  readonly titulo?: string;
  readonly problema_id?: string;
}

interface EntradaDeEmpezar {
  readonly id: string;
  readonly que: ProcesoDelAppcc;
  readonly nombre: string;
  readonly elaboracion_id?: string;
  readonly plato_id?: string;
  readonly producto_id?: string;
  readonly lote_id?: string;
  readonly equipo_id?: string;
  readonly para_el?: string;
  readonly congelador?: number;
}

interface EntradaDeEtiquetar {
  readonly id: string;
  readonly tipo: TipoDeEtiqueta;
  readonly nombre: string;
  readonly codigo: string;
  readonly cantidad?: string | null;
  readonly dias?: number;
  readonly con_huevo_crudo?: boolean;
  readonly llego_el?: string | null;
  readonly alergenos?: readonly string[];
  readonly pegatinas: number;
}

/** Lo mismo que calcula el servidor al subir (`empezar_un_proceso_del_appcc`). */
function elProcesoEmpezado(
  e: EntradaDeEmpezar,
  datos: AppccDeHoy,
  hecho: Date,
  suyo: {
    readonly dia: string;
    readonly hora: string;
    readonly yo: { readonly personaId: string; readonly nombre: string };
  },
): UnProceso {
  const zona = datos.plan?.zonaHoraria ?? 'Europe/Madrid';
  const congelador = CONTRA_EL_ANISAKIS.find((c) => c.grados === e.congelador);
  const minutos =
    e.que === 'anisakis' ? (congelador?.horas ?? 24) * 60 : COMO_ES_EL_PROCESO[e.que].minutos;
  const hasta =
    e.que === 'descongelar'
      ? e.para_el === undefined
        ? cuandoCaduca(hecho, { dias: 1 }, zona)
        : instanteEnElLocal(fechaOperativa(e.para_el), '23:59', zona)
      : new Date(hecho.getTime() + (minutos ?? 60) * 60_000);
  return {
    id: e.id,
    dia: suyo.dia,
    que: e.que,
    nombre: e.nombre,
    limite: e.que === 'anisakis' ? (congelador?.grados ?? -20) : COMO_ES_EL_PROCESO[e.que].limite,
    elaboracionId: e.elaboracion_id ?? null,
    platoId: e.plato_id ?? null,
    productoId: e.producto_id ?? null,
    loteId: e.lote_id ?? null,
    donde: datos.equipos.find((x) => x.id === e.equipo_id)?.nombre ?? null,
    personaId: suyo.yo.personaId,
    quien: suyo.yo.nombre,
    hora: suyo.hora,
    empezoEn: hecho.toISOString(),
    hasta: hasta.toISOString(),
    fin: null,
    porSubir: true,
  };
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
    ...(datos.cocina == null
      ? {}
      : {
          cocina: {
            ...datos.cocina,
            procesos: datos.cocina.procesos.filter((p) => p.fin === null),
            etiquetas: [],
          },
        }),
  };
}

export function conLoPendiente(
  servidor: AppccDeHoy,
  pendientes: readonly LoGuardado[],
  dentro: { readonly personaId: string; readonly nombre: string } | null,
  ahora: number,
): AppccDeHoy {
  let datos = deHoy(servidor, new Date(ahora));
  const plan = datos.plan;
  if (plan === null) return datos;

  const medidas = new Set<string>();
  for (const p of pendientes) {
    const yo = p.yo ?? dentro;
    if (yo === null) continue;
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
    const resuelve = (texto: string) => (suyo: Problema) => ({
      ...suyo,
      pasos: [...suyo.pasos, paso('resuelto', texto)],
      medirEn: null,
      resuelto: {
        hora,
        en: hecho.toISOString(),
        minutos: Math.max(0, Math.trunc((p.hechoEn - Date.parse(suyo.abiertoEn)) / 60_000)),
      },
    });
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
        if (cosa.que === 'aceite' && dia === datos.dia) {
          datos = {
            ...datos,
            tareas: datos.tareas.map((t) =>
              t.tipo === 'aceite' && t.freidoraId === cosa.freidora_id
                ? { ...t, hecha: true, hizo }
                : t,
            ),
            ...(datos.cocina == null || cosa.aceite !== 'cambiado'
              ? {}
              : {
                  cocina: {
                    ...datos.cocina,
                    freidoras: datos.cocina.freidoras.map((f) =>
                      f.id === cosa.freidora_id ? { ...f, cambiadoEl: dia } : f,
                    ),
                  },
                }),
          };
        }
        if (cosa.que === 'aceite') {
          const suya =
            datos.cocina?.freidoras.find((f) => f.id === cosa.freidora_id)?.nombre ?? 'Freidora';
          if (cosa.aceite === 'cambiado') {
            // Con aceite nuevo, el problema del viejo queda resuelto solo, como en Estook.
            for (const x of datos.problemas) {
              if (x.deQue !== 'aceite' || x.resuelto !== null) continue;
              if (x.titulo.startsWith(`${suya}: `)) enElProblema(x.id, resuelve('Aceite cambiado'));
            }
          } else if (
            cosa.polares !== undefined &&
            cosa.problema_id !== undefined &&
            !elAceiteEstaBien(cosa.polares)
          ) {
            abrir({
              id: cosa.problema_id,
              deQue: 'aceite',
              titulo: elProblemaDelAceite(suya, cosa.polares),
            });
          }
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
    } else if (datos.cocina != null && p.comando === 'empezar_un_proceso_del_appcc') {
      const e = p.entrada as EntradaDeEmpezar;
      if (datos.cocina.procesos.some((x) => x.id === e.id)) continue;
      datos = {
        ...datos,
        cocina: {
          ...datos.cocina,
          procesos: [
            ...datos.cocina.procesos,
            elProcesoEmpezado(e, datos, hecho, { dia, hora, yo }),
          ],
        },
      };
    } else if (datos.cocina != null && p.comando === 'acabar_el_proceso_del_appcc') {
      const e = p.entrada as {
        proceso_id: string;
        grados?: number;
        quitar?: boolean;
        problema_id?: string;
      };
      const era = datos.cocina.procesos.find((x) => x.id === e.proceso_id && x.fin === null);
      if (
        era !== undefined &&
        e.quitar !== true &&
        e.problema_id !== undefined &&
        comoAcabaElProceso(
          { que: era.que, limite: era.limite, hasta: new Date(era.hasta) },
          e.grados ?? null,
          hecho,
        ) === 'mal'
      ) {
        abrir({
          id: e.problema_id,
          deQue: 'proceso',
          titulo: elProblemaDelProceso(era.que, era.nombre, e.grados ?? null),
          grados: e.grados ?? null,
          limite: era.limite,
        });
      }
      datos = {
        ...datos,
        cocina: {
          ...datos.cocina,
          procesos: datos.cocina.procesos.map((x) => {
            if (x.id !== e.proceso_id || x.fin !== null) return x;
            const grados = e.grados ?? null;
            const sale =
              e.quitar === true
                ? 'quitado'
                : comoAcabaElProceso(
                    { que: x.que, limite: x.limite, hasta: new Date(x.hasta) },
                    grados,
                    hecho,
                  );
            return sale === 'sigue'
              ? x
              : {
                  ...x,
                  porSubir: true,
                  fin: {
                    como: sale,
                    grados,
                    personaId: yo.personaId,
                    quien: yo.nombre,
                    hora,
                    minutos: Math.trunc((p.hechoEn - Date.parse(x.empezoEn)) / 60_000),
                  },
                };
          }),
        },
      };
    } else if (datos.cocina != null && p.comando === 'etiquetar_en_el_appcc') {
      const e = p.entrada as EntradaDeEtiquetar;
      if (dia !== datos.dia || datos.cocina.etiquetas.some((x) => x.id === e.id)) continue;
      const caduca = cuandoCaduca(
        hecho,
        e.con_huevo_crudo === true ? { horas: HORAS_CON_HUEVO_CRUDO } : { dias: e.dias ?? 0 },
        plan.zonaHoraria,
      );
      datos = {
        ...datos,
        cocina: {
          ...datos.cocina,
          etiquetas: [
            ...datos.cocina.etiquetas,
            {
              id: e.id,
              dia,
              tipo: e.tipo,
              nombre: e.nombre,
              codigo: e.codigo,
              cantidad: e.cantidad ?? null,
              alergenos: e.alergenos ?? [],
              limite: null,
              llegoEl: e.llego_el ?? null,
              hechoEn: hecho.toISOString(),
              hora,
              caducaEn: caduca.toISOString(),
              caducaEl: fechaEnElLocal(caduca, plan.zonaHoraria),
              conHora: e.con_huevo_crudo === true,
              pegatinas: e.pegatinas,
              personaId: yo.personaId,
              quien: yo.nombre,
              porSubir: true,
            },
          ],
        },
      };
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
