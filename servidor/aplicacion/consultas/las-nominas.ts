import { z } from 'zod';
import { elMesPasado, fechaOperativa } from '@estook/dominio';
import { elLocalDeLaSesion, laOrganizacionDeLaSesion } from '../alta.ts';
import { consulta, type Contexto } from '../contrato.ts';
import { conLosPasos } from '../vacaciones.ts';
import { elReloj } from './equipo.ts';

/**
 * Equipo › Nóminas (la Ampliación 3 · 2, decisión 0153; la maqueta, pestaña 3).
 *
 * **Mes a mes, qué nómina tiene cada uno y a quién le falta.** Lo que se lista lo deciden las
 * políticas de la 0127: las nóminas de quien lleva los datos del equipo, y la suya. «Le falta» es a
 * **todo el equipo** que ya trabajaba ese mes, también a quien no tiene la ficha rellena y a uno mismo
 * (0204); menos a quien se ha dicho que no lleva nómina.
 */

export interface NominaDelEquipo {
  readonly documentoId: string;
  readonly personaId: string;
  readonly nombre: string;
  readonly apellidos: string | null;
  readonly brutoCentimos: number | null;
  readonly netoCentimos: number | null;
  readonly subidaEn: string;
  readonly mime: string;
}

export interface QuienLlevaNomina {
  readonly personaId: string;
  readonly nombre: string;
  readonly apellidos: string | null;
  readonly rolNombre: string;
  readonly sinFicha: boolean;
}

export interface UnMesDeNominas {
  /** «AAAA-MM». */
  readonly mes: string;
  readonly nominas: readonly NominaDelEquipo[];
  readonly faltan: readonly QuienLlevaNomina[];
}

export interface LasNominasDelEquipo {
  readonly meses: readonly UnMesDeNominas[];
  /** El mes que se propone al subir: el que acaba de terminar. */
  readonly mesPropuesto: string;
  /** A quién se le puede subir una nómina: su gente y él mismo. */
  readonly equipo: readonly QuienLlevaNomina[];
  /** De esos, quién no lleva nómina: no sale como que le falta. */
  readonly noLlevan: readonly string[];
}

/** Los meses que se enseñan: el pasado siempre, y los que tengan nóminas, hasta seis. */
const MESES_A_LA_VISTA = 6;

async function hoyDelLocal(contexto: Contexto, localId: string): Promise<string> {
  const reloj = await elReloj(contexto, localId);
  return fechaOperativa(reloj.jornada);
}

export const lasNominasDelEquipo = consulta<Record<string, never>, LasNominasDelEquipo>({
  nombre: 'las_nominas_del_equipo',
  entrada: z.object({}).strict(),
  exige: 'dato.datos_del_equipo',

  async ejecutar(contexto) {
    const organizacionId = laOrganizacionDeLaSesion(contexto);
    const localId = elLocalDeLaSesion(contexto);
    const hoy = await hoyDelLocal(contexto, localId);
    const mesPropuesto = elMesPasado(hoy);

    const filas = await contexto.sql<
      {
        id: string;
        persona_id: string;
        nombre: string;
        apellidos: string | null;
        mes: string;
        bruto_centimos: string | null;
        neto_centimos: string | null;
        subida_en: string;
        mime: string;
      }[]
    >`
      select d.id::text as id, d.persona_id::text as persona_id, p.nombre, p.apellidos,
             to_char(d.mes, 'YYYY-MM') as mes,
             d.bruto_centimos::text as bruto_centimos, d.neto_centimos::text as neto_centimos,
             to_char(d.subido_en, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as subida_en, d.mime
        from estook.documento_de_persona d
        join estook.persona p on p.id = d.persona_id
       where d.organizacion_id = ${organizacionId}
         and d.tipo = 'nomina'
         and d.mes >= (${`${mesPropuesto}-01`}::date - interval '12 months')
       order by d.mes desc, p.nombre, p.apellidos, d.subido_en desc
    `;

    // Todo el equipo cuyas nóminas lleva, y desde cuándo está: a quien le puede faltar una.
    const alDia = await conLosPasos(contexto);
    const equipo = await contexto.sql<
      {
        persona_id: string;
        nombre: string;
        apellidos: string | null;
        rol_nombre: string;
        sin_ficha: boolean;
        desde: string;
      }[]
    >`
      select distinct on (p.nombre, p.apellidos, p.id)
             p.id::text as persona_id, p.nombre, p.apellidos, r.nombre as rol_nombre,
             f.persona_id is null as sin_ficha,
             to_char(coalesce(f.incorporacion,
                              min(m.desde) over (partition by p.id)), 'YYYY-MM-DD') as desde
        from estook.membresia m
        join estook.persona p on p.id = m.persona_id
        join estook.rol r on r.codigo = m.rol
        left join estook.ficha_laboral f
          on f.persona_id = p.id and f.organizacion_id = m.organizacion_id
       where m.organizacion_id = ${organizacionId}
         and p.activa
         and (m.revocada_en is null or m.revocada_en > now())
         and ((${alDia} and p.id = ${contexto.personaId}::uuid)
              or (estook.la_lleva(p.id, ${organizacionId}::uuid, 'dato.datos_del_equipo', true)
                  and estook.manda_mas_que(p.id, ${organizacionId}::uuid)))
       order by p.nombre, p.apellidos, p.id, r.amplitud desc
    `;
    const sinNomina = alDia
      ? await contexto.sql<{ persona_id: string }[]>`
          select persona_id::text as persona_id from estook.sin_nomina
           where organizacion_id = ${organizacionId}
        `
      : [];
    const noLlevan = new Set(sinNomina.map((s) => s.persona_id));
    const comoSale = (p: (typeof equipo)[number]): QuienLlevaNomina => ({
      personaId: p.persona_id,
      nombre: p.nombre,
      apellidos: p.apellidos,
      rolNombre: p.rol_nombre,
      sinFicha: p.sin_ficha,
    });

    const meses = [...new Set([mesPropuesto, ...filas.map((f) => f.mes)])]
      .sort()
      .reverse()
      .slice(0, MESES_A_LA_VISTA);

    return {
      mesPropuesto,
      equipo: equipo.map(comoSale),
      noLlevan: [...noLlevan],
      meses: meses.map((mes) => {
        const delMes = filas.filter((f) => f.mes === mes);
        const tienen = new Set(delMes.map((f) => f.persona_id));
        // Ya estaba antes de acabar el mes: le toca nómina.
        const finDelMes = `${mes}-31`;
        return {
          mes,
          nominas: delMes.map((f) => ({
            documentoId: f.id,
            personaId: f.persona_id,
            nombre: f.nombre,
            apellidos: f.apellidos,
            brutoCentimos: f.bruto_centimos === null ? null : Number(f.bruto_centimos),
            netoCentimos: f.neto_centimos === null ? null : Number(f.neto_centimos),
            subidaEn: f.subida_en,
            mime: f.mime,
          })),
          faltan: equipo
            .filter(
              (p) =>
                !tienen.has(p.persona_id) && !noLlevan.has(p.persona_id) && p.desde <= finDelMes,
            )
            .map(comoSale),
        };
      }),
    };
  },
});
