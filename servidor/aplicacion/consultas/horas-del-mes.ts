import { z } from 'zod';
import {
  comoVaConSuContrato,
  elMesPasado,
  esUnMes,
  mesEnLetra,
  minutosDeSegundos,
} from '@estook/dominio';
import { documentoDeLasHoras, type HorasDeUnaPersona } from '@estook/documentos';
import { elLocalDeLaSesion } from '../alta.ts';
import { consulta, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import { hacerElPdf, hechoEl, laMarcaDelLocal, type UnPdf } from '../documentos.ts';
import { hoyEnElLocal } from '../vacaciones.ts';
import { enHorasYMinutos } from './registro-de-jornada.ts';

/**
 * Las horas de cada persona en un mes, frente a su contrato (0204).
 *
 *   las_horas_del_mes    las de quien llevo, para Fichajes › Las horas del mes
 *   mis_horas_del_mes    las mías, para Mi ficha
 *   resumen_de_horas     el papel de una persona o los de todos, en PDF
 *
 * A quien trabaja a tiempo parcial se le entrega cada mes, con la nómina, el resumen de todas sus horas;
 * y a quien hace horas extraordinarias, el de esas (Estatuto de los Trabajadores, arts. 12.4.c y 35.5;
 * docs/legal/lo-investigado.md, D7). **Estook cuenta y no califica**: dice las horas y la diferencia, y
 * cuáles son extraordinarias o complementarias lo dice la gestoría.
 *
 * Tres cosas que se cuentan con cuidado:
 *
 *   · Un fichaje **sin cerrar no suma**: no se sabe a qué hora salió. Se dice cuántos hay.
 *   · Lo que pide su contrato son sus horas a la semana entre siete, por los días del mes **que
 *     estuvo en la empresa y no de vacaciones**: quien descansa quince días no debe quince días.
 *   · En el mes que corre, hasta hoy.
 */

const mes = z.string().refine(esUnMes, 'Un mes como 2026-11.');

export interface HorasDeUnMes {
  readonly personaId: string;
  readonly nombre: string;
  readonly apellidos: string | null;
  readonly rolNombre: string;
  readonly minutos: number;
  /** Fichajes sin cerrar de ese mes: no suman. */
  readonly sinCerrar: number;
  readonly horasSemanales: number | null;
  readonly diasDeVacaciones: number;
  /** Lo que pide su contrato ese mes, o nulo sin horas puestas. */
  readonly delContrato: number | null;
  /** Positivo, de más. Nulo sin horas puestas. */
  readonly diferencia: number | null;
  readonly semanas: readonly {
    readonly desde: string;
    readonly hasta: string;
    readonly minutos: number;
  }[];
}

export interface LasHorasDelMes {
  readonly mes: string;
  readonly mesPropuesto: string;
  readonly hoy: string;
  readonly personas: readonly HorasDeUnMes[];
}

const UN_DIA = 86_400_000;

function aMediodia(dia: string): number {
  return Date.parse(`${dia}T12:00:00Z`);
}

function masDias(dia: string, cuantos: number): string {
  return new Date(aMediodia(dia) + cuantos * UN_DIA).toISOString().slice(0, 10);
}

/** Los días de un tramo, contando los dos: del 1 al 1, uno. Cero si acaba antes de empezar. */
function losDias(desde: string, hasta: string): number {
  return Math.max(0, Math.round((aMediodia(hasta) - aMediodia(desde)) / UN_DIA) + 1);
}

function elUltimoDia(delMes: string): string {
  const [ano = 0, numero = 1] = delMes.split('-').map(Number);
  return new Date(Date.UTC(ano, numero, 0, 12)).toISOString().slice(0, 10);
}

/** Las semanas de un mes, de lunes a domingo, cortadas por el primer día y el último. */
export function lasSemanasDelMes(
  desde: string,
  hasta: string,
): { readonly desde: string; readonly hasta: string }[] {
  const semanas: { desde: string; hasta: string }[] = [];
  for (let dia = desde; dia <= hasta; ) {
    const deLaSemana = new Date(aMediodia(dia)).getUTCDay();
    const domingo = masDias(dia, deLaSemana === 0 ? 0 : 7 - deLaSemana);
    const fin = domingo < hasta ? domingo : hasta;
    semanas.push({ desde: dia, hasta: fin });
    dia = masDias(fin, 1);
  }
  return semanas;
}

/** Cuenta las horas de un mes: de una persona, o de todas las que lleva quien pregunta. */
async function contarLasHoras(
  contexto: Contexto,
  localId: string,
  elMes: string,
  hoy: string,
  personaId: string | null,
): Promise<HorasDeUnMes[]> {
  const primero = `${elMes}-01`;
  const ultimo = elUltimoDia(elMes);
  const hasta = ultimo < hoy ? ultimo : hoy;

  const gente = await contexto.sql<
    {
      persona_id: string;
      nombre: string;
      apellidos: string | null;
      rol_nombre: string;
      horas_semanales: string | null;
      incorporacion: string | null;
    }[]
  >`
    with equipo as (
      select distinct on (p.id) p.id, p.nombre, p.apellidos, r.nombre as rol_nombre, l.organizacion_id
        from estook.local l
        join estook.membresia m on m.organizacion_id = l.organizacion_id
         and (m.alcance = 'organizacion'
              or (m.alcance = 'area' and l.area_id = m.area_id)
              or (m.alcance = 'local' and l.id = m.local_id))
        join estook.persona p on p.id = m.persona_id
        join estook.rol r on r.codigo = m.rol
       where l.id = ${localId}::uuid
         -- Quien se fue a mitad de mes también tiene sus horas de ese mes.
         and (m.revocada_en is null or m.revocada_en >= ${primero}::date)
         and (p.id = ${personaId}::uuid
              or (${personaId}::uuid is null
                  and p.id in (select q.persona_id from estook.a_quien_lleva(${localId}::uuid) q)))
       order by p.id, r.amplitud desc
    )
    select e.id::text as persona_id, e.nombre, e.apellidos, e.rol_nombre,
           coalesce(re.horas_semanales, fl.horas_semanales)::text as horas_semanales,
           to_char(fl.incorporacion, 'YYYY-MM-DD') as incorporacion
      from equipo e
      left join estook.ficha_laboral fl
        on fl.persona_id = e.id and fl.organizacion_id = e.organizacion_id
      -- Las de su contrato **de ese mes**, no las de hoy.
      left join lateral (
        select r.horas_semanales from estook.retribucion r
         where r.persona_id = e.id
           and r.desde <= ${ultimo}::date
           and (r.hasta is null or r.hasta >= ${ultimo}::date)
           and (r.local_id is null or r.local_id = ${localId}::uuid)
         order by r.local_id nulls last, r.desde desc
         limit 1
      ) re on true
  `;

  const dias = await contexto.sql<
    { persona_id: string; dia: string; segundos: string; sin_cerrar: number }[]
  >`
    select f.persona_id::text as persona_id, to_char(f.fecha_operativa, 'YYYY-MM-DD') as dia,
           coalesce(sum(estook.segundos_trabajados(f, f.salio_en))
                      filter (where f.salio_en is not null), 0)::text as segundos,
           (count(*) filter (where f.salio_en is null))::int as sin_cerrar
      from estook.fichaje f
     where f.local_id = ${localId}::uuid
       and f.fecha_operativa between ${primero}::date and ${ultimo}::date
       and (${personaId}::uuid is null or f.persona_id = ${personaId}::uuid)
     group by f.persona_id, f.fecha_operativa
  `;
  const vacaciones = await contexto.sql<{ persona_id: string; desde: string; hasta: string }[]>`
    select persona_id::text as persona_id, to_char(desde, 'YYYY-MM-DD') as desde,
           to_char(hasta, 'YYYY-MM-DD') as hasta
      from estook.vacaciones_aprobadas(${localId}::uuid, ${primero}::date, ${ultimo}::date)
  `;

  return gente
    .map((g): HorasDeUnMes => {
      const suyos = dias.filter((d) => d.persona_id === g.persona_id);
      const segundosEntre = (a: string, b: string) =>
        suyos
          .filter((d) => d.dia >= a && d.dia <= b)
          .reduce((suma, d) => suma + Number(d.segundos), 0);
      const empieza =
        g.incorporacion !== null && g.incorporacion > primero ? g.incorporacion : primero;
      const deVacaciones = vacaciones
        .filter((v) => v.persona_id === g.persona_id)
        .reduce(
          (suma, v) =>
            suma +
            losDias(v.desde > empieza ? v.desde : empieza, v.hasta < hasta ? v.hasta : hasta),
          0,
        );
      const horasSemanales = g.horas_semanales === null ? null : Number(g.horas_semanales);
      const minutos = minutosDeSegundos(segundosEntre(primero, ultimo));
      const leTocan = losDias(empieza, hasta) - deVacaciones;
      // La misma cuenta que Fichajes. Con cero días que trabajar, su contrato no pide nada.
      const diferencia =
        horasSemanales === null || horasSemanales <= 0
          ? null
          : leTocan <= 0
            ? minutos
            : comoVaConSuContrato(minutos, horasSemanales, leTocan);
      return {
        personaId: g.persona_id,
        nombre: g.nombre,
        apellidos: g.apellidos,
        rolNombre: g.rol_nombre,
        minutos,
        sinCerrar: suyos.reduce((suma, d) => suma + d.sin_cerrar, 0),
        horasSemanales,
        diasDeVacaciones: deVacaciones,
        delContrato: diferencia === null ? null : minutos - diferencia,
        diferencia,
        semanas: lasSemanasDelMes(primero, ultimo).map((s) => ({
          ...s,
          minutos: minutosDeSegundos(segundosEntre(s.desde, s.hasta)),
        })),
      };
    })
    .sort((a, b) => b.minutos - a.minutos || a.nombre.localeCompare(b.nombre, 'es'));
}

const entradaDelMes = z.object({ mes: mes.optional() }).strict();
type EntradaDelMes = z.infer<typeof entradaDelMes>;

/** El mes que se pide, o el que acaba de terminar. Uno que no ha empezado no tiene horas. */
function queMes(pedido: string | undefined, hoy: string): string {
  if (pedido !== undefined && `${pedido}-01` > hoy) {
    throw new FalloDeAplicacion('faltan_datos', {
      campos: ['mes'],
      porque: 'Ese mes todavía no ha empezado.',
    });
  }
  return pedido ?? elMesPasado(hoy);
}

export const lasHorasDelMes = consulta<EntradaDelMes, LasHorasDelMes>({
  nombre: 'las_horas_del_mes',
  entrada: entradaDelMes,
  exige: 'app.equipo',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDeLaSesion(contexto);
    const hoy = await hoyEnElLocal(contexto, localId);
    const elMes = queMes(entrada.mes, hoy);
    return {
      mes: elMes,
      mesPropuesto: elMesPasado(hoy),
      hoy,
      personas: await contarLasHoras(contexto, localId, elMes, hoy, null),
    };
  },
});

export const misHorasDelMes = consulta<EntradaDelMes, LasHorasDelMes>({
  nombre: 'mis_horas_del_mes',
  entrada: entradaDelMes,

  async ejecutar(contexto, entrada) {
    if (!contexto.personaId) throw new FalloDeAplicacion('sin_sesion');
    const localId = elLocalDeLaSesion(contexto);
    const hoy = await hoyEnElLocal(contexto, localId);
    const elMes = queMes(entrada.mes, hoy);
    return {
      mes: elMes,
      mesPropuesto: elMesPasado(hoy),
      hoy,
      personas: await contarLasHoras(contexto, localId, elMes, hoy, contexto.personaId),
    };
  },
});

// ═══ El papel ═════════════════════════════════════════════════════════════════

export const entradaResumenDeHoras = z
  .object({
    mes,
    /** El de una persona. Sin esto, los de todas las que llevo, una hoja por persona. */
    persona_id: z.string().uuid().optional(),
  })
  .strict();
export type EntradaResumenDeHoras = z.infer<typeof entradaResumenDeHoras>;

/** «+4 h 44 min», «−21 min», «0 min». */
function conSigno(minutos: number): string {
  if (minutos === 0) return '0 min';
  return `${minutos > 0 ? '+' : '−'}${enHorasYMinutos(Math.abs(minutos))}`;
}

function suSemana(s: { readonly desde: string; readonly hasta: string }): string {
  const mesCorto = new Date(aMediodia(s.desde))
    .toLocaleDateString('es-ES', { month: 'short', timeZone: 'UTC' })
    .replace('.', '');
  const dia = (f: string) => String(Number(f.slice(8, 10)));
  return s.desde === s.hasta
    ? `${dia(s.desde)} ${mesCorto}`
    : `${dia(s.desde)} al ${dia(s.hasta)} ${mesCorto}`;
}

function paraElPapel(p: HorasDeUnMes): HorasDeUnaPersona {
  return {
    persona: `${p.nombre} ${p.apellidos ?? ''}`.trim(),
    puesto: p.rolNombre,
    semanas: p.semanas.map((s) => ({
      semana: suSemana(s),
      trabajado: s.minutos === 0 ? '0 h' : enHorasYMinutos(s.minutos),
    })),
    total: p.minutos === 0 ? '0 h' : enHorasYMinutos(p.minutos),
    contrato:
      p.horasSemanales === null || p.delContrato === null || p.diferencia === null
        ? null
        : {
            aLaSemana: `${p.horasSemanales.toLocaleString('es-ES')} h a la semana`,
            delMes: p.delContrato <= 0 ? '0 h' : enHorasYMinutos(p.delContrato),
            diferencia: conSigno(p.diferencia),
          },
    diasDeVacaciones: p.diasDeVacaciones,
    sinCerrar: p.sinCerrar,
  };
}

export const resumenDeHoras = consulta<EntradaResumenDeHoras, UnPdf>({
  nombre: 'resumen_de_horas',
  entrada: entradaResumenDeHoras,

  async ejecutar(contexto, entrada) {
    if (!contexto.personaId) throw new FalloDeAplicacion('sin_sesion');
    const localId = elLocalDeLaSesion(contexto);
    const personaId = entrada.persona_id ?? null;
    // El suyo lo saca cualquiera. El de otro, quien lleva a esa persona en Equipo.
    if (personaId !== contexto.personaId) {
      const puede = await contexto.sql<{ si: boolean }[]>`
        select estook.puede_ver('app.equipo', ${localId}::uuid)
               and (${personaId}::uuid is null
                    or ${personaId}::uuid in
                       (select q.persona_id from estook.a_quien_lleva(${localId}::uuid) q)) as si
      `;
      if (puede[0]?.si !== true) {
        throw new FalloDeAplicacion('sin_permiso', {
          porque: 'Solo sacas las horas de la gente que llevas, y las tuyas.',
        });
      }
    }
    if (contexto.pdf === null) throw new FalloDeAplicacion('pdf_sin_encender');

    const hoy = await hoyEnElLocal(contexto, localId);
    const elMes = queMes(entrada.mes, hoy);
    const todas = await contarLasHoras(contexto, localId, elMes, hoy, personaId);
    // En el de todos, sin hojas en blanco: quien no fichó y no tiene contrato no lleva papel.
    const conHoja =
      personaId === null
        ? todas
            .filter((p) => p.minutos > 0 || p.sinCerrar > 0 || p.horasSemanales !== null)
            .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
        : todas;
    if (conHoja.length === 0) {
      throw new FalloDeAplicacion('no_existe', { porque: 'Nadie fichó ese mes.' });
    }

    const marca = await laMarcaDelLocal(contexto, localId);
    const enLetra = mesEnLetra(elMes);
    const html = documentoDeLasHoras({
      marca,
      mes: `${enLetra.charAt(0).toUpperCase()}${enLetra.slice(1)}${elMes === hoy.slice(0, 7) ? ', hasta hoy' : ''}`,
      hechoEl: hechoEl(contexto.ahora, marca.zonaHoraria),
      personas: conHoja.map(paraElPapel),
    });
    return hacerElPdf(contexto, html, {
      nombre: `resumen-de-horas-${elMes}.pdf`,
      pie: `Resumen de horas · ${marca.nombreDelLocal} · ${enLetra}`,
    });
  },
});
