import { z } from 'zod';
import {
  AVISAR_DESDE_DE_FABRICA,
  COMO_ES_LA_COMPARACION,
  DIAS_PARA_JUZGAR_LA_SEMANA,
  LO_QUE_SE_COMPARA,
  MINUTOS_SIN_NOTICIAS,
  PERIODOS_DEL_CENTRO,
  PERIODOS_PARA_COMPARAR,
  alCentimo,
  conUnDecimal,
  avisaDelDescuadre,
  comoEstaAbierto,
  desdeCuandoSeMiraLoNormal,
  diaDeLaSemana,
  elHorarioDeGoogle,
  elLunesDe,
  elMinutoDeLaJornada,
  fechaEnElLocal,
  fechaOperativa,
  frenteALoNormal,
  horaDeCorte,
  horaEnElLocal,
  jornadaDe,
  jornadasEntre,
  llegoTarde,
  loNormalDelPeriodo,
  loQueCuestanSusDias,
  losDiasQueSeComparan,
  masDias,
  esDeGestion,
  planPorCodigo,
  type CodigoDePlan,
  porQueNecesitaAtencion,
  porcentajeDe,
  type ComoEstaAhora,
  type FechaOperativa,
  type LoQueSeCompara,
  type PeriodoDelCentro,
  type PeriodoParaComparar,
  type TramoDelHorario,
  type UnaAtencion,
  type UnDiaDeVentas,
  type UnPorcentajeDeLaSemana,
} from '@estook/dominio';
import { LO_QUE_PIDE_EL_OBJETIVO, type Permiso } from '@estook/permisos';
import {
  hayCifrasGuardadas,
  juntarLosDias,
  lasCifrasDe,
  loDeCadaDia,
  loGuardadoDeCadaDia,
  losCuartosDeEsosDias,
  type LoDeUnDia,
} from '../cifras-del-dia.ts';
import { consulta, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import { elTipoDeLasSumas, elTipoDeRestauracion, type RelojYFiscoDelLocal } from '../desviacion.ts';
import { elMismoADosPrecios, type ElMismoADosPrecios } from '../el-mismo-producto.ts';
import { elGeneroDeCadaDia, type ElGeneroDeUnDia } from '../genero-del-dia.ts';
import { comoLista } from '../listas.ts';
import { losTotalesQueFaltanEnVarios } from '../los-totales-que-faltan.ts';
import { loQuePuedeEnVarios, type LoQuePuede } from '../lo-que-puede.ts';
import { enNombreDelSistema, laSuscripcionDe, paraElDominio } from '../pago.ts';
import {
  esUnaFalta,
  lasEntradasDelHorario,
  lasHorasDeVariosEquipos,
  losSueldosDeVariosLocales,
  type HorasDeUnDia,
} from './equipo.ts';
import { loQueMasHaSubido } from './precios-de-compra.ts';

/**
 * **El Centro de control** (decisión 0230): lo de todos los restaurantes de una persona, de una lectura.
 *
 *   mis_restaurantes        si va bien el grupo, a cuál hay que entrar y por qué, y cómo va cada uno
 *   comparar_restaurantes   una cifra de todos, con la media del grupo y la de cada uno
 *
 * **Cada restaurante, con lo que su puesto permite ahí**: se pregunta el permiso de cada cifra en cada local
 * y lo que no se puede ver no se lee. Y aunque se leyera, la base no lo daría: las tablas llevan sus reglas.
 *
 * Las cuentas son las de siempre: las ventas, las de Negocio (`cifras-del-dia.ts`); el género y el personal,
 * las del semáforo de los objetivos, solo con los días con su caja cerrada; quién falta, las del Resumen de
 * Equipo. Qué es lo normal y qué necesita atención lo dice el dominio (`centro-de-control.ts`).
 */

// ── Los restaurantes ────────────────────────────────────────────────────────

export interface UnLocalDelCentro extends RelojYFiscoDelLocal {
  readonly id: string;
  readonly nombre: string;
  readonly area: string | null;
  /** Su puesto ahí: «Area manager». Nulo si no se sabe. */
  readonly puesto: string | null;
  readonly rol: string | null;
  readonly tramos: readonly TramoDelHorario[];
  /** La jornada de hoy y el minuto que lleva, con su reloj. */
  readonly hoy: FechaOperativa;
  readonly minuto: number;
  /**
   * Su plan, y si es el de gestión (0232). Cada restaurante lleva el suyo (0286).
   */
  readonly plan: string | null;
  readonly enGestion: boolean;
}

/** Los suyos en la empresa en la que está. Con uno solo no hay Centro de control. */
export async function misLocalesDelCentro(
  contexto: Contexto,
): Promise<readonly UnLocalDelCentro[]> {
  const organizacionId = contexto.sesion?.organizacionId ?? null;
  if (organizacionId === null || contexto.personaId === null) {
    throw new FalloDeAplicacion('sin_sesion');
  }
  const filas = await contexto.sql<
    {
      id: string;
      nombre: string;
      area: string | null;
      rol: string | null;
      puesto: string | null;
      zona_horaria: string;
      corte: string;
      territorio: string;
      regimen: string;
      actividad: string | null;
      epigrafe: string | null;
      tramos: string | null;
    }[]
  >`
    select l.id::text as id, l.nombre, a.nombre as area, suyo.codigo as rol, suyo.nombre as puesto,
           l.zona_horaria, to_char(l.hora_de_corte, 'HH24:MI') as corte,
           l.territorio::text as territorio, l.regimen::text as regimen,
           l.actividad::text as actividad, l.epigrafe_iae as epigrafe,
           (to_jsonb(l) -> 'google_tramos')::text as tramos
      from estook.local l
      left join estook.area a on a.id = l.area_id
      left join lateral (
        select r.codigo, r.nombre
          from estook.membresia m join estook.rol r on r.codigo = m.rol
         where m.persona_id = ${contexto.personaId}::uuid and m.organizacion_id = l.organizacion_id
           and (m.alcance = 'organizacion' or (m.alcance = 'area' and m.area_id = l.area_id)
                or (m.alcance = 'local' and m.local_id = l.id))
           and (m.revocada_en is null or m.revocada_en > now())
         order by r.amplitud desc limit 1
      ) suyo on true
     where l.organizacion_id = ${organizacionId}::uuid
       and l.id in (select v.local_id from estook.locales_visibles() v)
       -- Uno cerrado no cuenta en las medias, tampoco mientras se mira lo suyo (0234).
       and l.activo
     order by l.nombre
  `;
  const suscripcion = await laSuscripcionDe(contexto, organizacionId);
  // Cada local con el suyo (0286). Si van todos en el mismo, no hay nada que leer de cada uno.
  const suyos = new Map<string, string | null>(
    suscripcion?.porPlan == null
      ? []
      : (
          await contexto.sql<{ id: string; plan: string | null }[]>`
            select id::text as id, plan from estook.local
             where organizacion_id = ${organizacionId}::uuid and activo
          `
        ).map((l) => [l.id, l.plan]),
  );
  return filas.map((f) => {
    const suPlan = (suyos.get(f.id) ?? suscripcion?.plan ?? null) as CodigoDePlan | null;
    const corte = horaDeCorte(f.corte);
    const tramos: unknown = f.tramos === null ? null : JSON.parse(f.tramos);
    return {
      id: f.id,
      nombre: f.nombre,
      area: f.area,
      rol: f.rol,
      puesto: f.puesto,
      zonaHoraria: f.zona_horaria,
      corte,
      territorio: f.territorio,
      regimen: f.regimen,
      actividad: f.actividad,
      epigrafe: f.epigrafe,
      tramos: Array.isArray(tramos) ? (tramos as TramoDelHorario[]) : [],
      hoy: jornadaDe(contexto.ahora, f.zona_horaria, corte),
      minuto: elMinutoDeLaJornada(contexto.ahora, f.zona_horaria, corte),
      plan: planPorCodigo(suPlan ?? '')?.nombre ?? null,
      enGestion:
        suscripcion !== null && esDeGestion({ ...paraElDominio(suscripcion), plan: suPlan }),
    };
  });
}

/** El IVA de restauración de cada local. Se pregunta una vez por cada régimen, y no por cada local. */
export async function losTiposDeRestauracion(
  contexto: Contexto,
  locales: readonly UnLocalDelCentro[],
): Promise<ReadonlyMap<string, number | null>> {
  const deCadaRegimen = new Map<string, number | null>();
  const salida = new Map<string, number | null>();
  for (const l of locales) {
    const clave = [l.territorio, l.regimen, l.actividad, l.epigrafe, l.hoy].join('|');
    let tipo = deCadaRegimen.get(clave);
    if (tipo === undefined) {
      tipo = await elTipoDeRestauracion(contexto, l, l.hoy);
      deCadaRegimen.set(clave, tipo);
    }
    salida.set(l.id, tipo);
  }
  return salida;
}

/** Las cifras de unos días juntos, sin IVA: el de lo que se cobró y, sin tickets, el del local. */
export function lasCifrasDeUnosDias(dias: readonly LoDeUnDia[], deLaCasa: number | null) {
  return lasCifrasDe(juntarLosDias(dias), elIvaDeUnosDias(dias, deLaCasa));
}

/** El IVA de lo vendido en unos días: el de sus documentos, y sin ellos, el de la casa. */
export function elIvaDeUnosDias(
  dias: readonly LoDeUnDia[],
  deLaCasa: number | null,
): number | null {
  return (
    elTipoDeLasSumas(
      dias.reduce((s, d) => s + d.ivaTotal, 0),
      dias.reduce((s, d) => s + d.ivaSin, 0),
    ) ?? deLaCasa
  );
}

/** Con su caja cerrada: un día sin cerrar no se sabe lo que vendió, y su género inflaría el porcentaje. */
export const conSuCaja = (d: LoDeUnDia) => d.cierre !== null;

const entre = (desde: string, hasta: string) => (d: { readonly dia: string }) =>
  d.dia >= desde && d.dia <= hasta;

/** Lo que cuesta el personal de un local en unos días, y cuántos hay sin sueldo puesto. */
export interface LoQueCuestaElPersonal {
  readonly coste: number;
  readonly sinSueldo: number;
}

/**
 * Lo fichado en varios locales y lo que cobra cada uno, para sumar después los días que hagan falta. Cada
 * día, con el sueldo de ese día (0213), y se redondea una vez por persona, como en Objetivos.
 */
export async function elPersonalDeVarios(
  contexto: Contexto,
  locales: readonly string[],
  desde: string,
  hasta: string,
): Promise<(localId: string, dias: ReadonlySet<string>) => LoQueCuestaElPersonal> {
  if (locales.length === 0) return () => ({ coste: 0, sinSueldo: 0 });
  const horas = await lasHorasDeVariosEquipos(contexto, locales, desde, hasta);
  const deCadaUno = new Map<string, Map<string, HorasDeUnDia[]>>();
  for (const h of horas) {
    const suyas = deCadaUno.get(h.localId) ?? new Map<string, HorasDeUnDia[]>();
    deCadaUno.set(h.localId, suyas);
    const lista = suyas.get(h.personaId);
    if (lista === undefined) suyas.set(h.personaId, [h]);
    else lista.push(h);
  }
  const sueldos = await losSueldosDeVariosLocales(
    contexto,
    locales,
    [...new Set(horas.map((h) => h.personaId))],
    desde,
    hasta,
  );
  return (localId, dias) => {
    let coste = 0;
    let sinSueldo = 0;
    for (const [personaId, suyas] of deCadaUno.get(localId) ?? []) {
      const esosDias = suyas.filter((h) => dias.has(h.fecha));
      if (esosDias.length === 0) continue;
      const cuesta = loQueCuestanSusDias(esosDias, sueldos.get(localId)?.get(personaId) ?? []);
      if (cuesta === null) sinSueldo += 1;
      else coste += cuesta;
    }
    return { coste, sinSueldo };
  };
}

/** El género y el personal que pide ver cada cifra, y lo demás del Resumen. */
export const LO_QUE_MIRA_EL_CENTRO: readonly Permiso[] = [
  ...new Set<Permiso>([
    ...LO_QUE_PIDE_EL_OBJETIVO.materia_prima,
    ...LO_QUE_PIDE_EL_OBJETIVO.personal,
    ...LO_QUE_PIDE_EL_OBJETIVO.merma,
    'accion.enviar_pedidos',
    'accion.llevar_appcc',
  ]),
];

export const queLoVea = (
  locales: readonly UnLocalDelCentro[],
  puede: ReadonlyMap<string, LoQuePuede>,
  permisos: readonly Permiso[],
) => locales.filter((l) => puede.get(l.id)?.verTodos(permisos) === true).map((l) => l.id);

/** Los objetivos de género y de personal de cada local, en puntos: 30 es el 30 %. */
export async function losObjetivosDeCadaUno(contexto: Contexto, locales: readonly string[]) {
  const filas = await contexto.sql<{ local_id: string; clave: string; valor: string }[]>`
    select local_id::text as local_id, clave::text as clave, valor::text as valor
      from estook.objetivo
     where local_id = any (${comoLista(locales)}::text::uuid[])
       and clave in ('materia_prima', 'personal') and hasta is null and valor is not null
  `;
  const de = new Map(filas.map((f) => [`${f.local_id}|${f.clave}`, Number(f.valor) * 100]));
  return (localId: string, clave: 'materia_prima' | 'personal'): number | null =>
    de.get(`${localId}|${clave}`) ?? null;
}

// ── El resumen ──────────────────────────────────────────────────────────────

export interface UnRestaurante {
  readonly id: string;
  readonly nombre: string;
  readonly area: string | null;
  readonly rol: string | null;
  readonly puesto: string | null;
  readonly ahora: ComoEstaAhora;
  /** Lo del periodo. Nulo si su puesto no ve las ventas de este restaurante. */
  readonly ventas: {
    /** Sin IVA, en céntimos. Nulo si no ha vendido nada o no se sabe. */
    readonly valor: number | null;
    readonly normal: number | null;
    /** En %, frente a lo suyo. Nulo si no ha abierto o aún no hay con qué comparar. */
    readonly cambio: number | null;
    /** Cerrado y sin vender: no cuenta para el grupo. */
    readonly sinAbrir: boolean;
  } | null;
  /** En puntos (31,3). Nulos si no se pueden ver o no se saben: lo dice `ve`. */
  readonly genero: number | null;
  readonly personal: number | null;
  readonly objetivoDeGenero: number | null;
  readonly objetivoDePersonal: number | null;
  readonly ve: { readonly genero: boolean; readonly personal: boolean };
  readonly avisos: number;
  /** Por qué necesita atención, de lo que más pesa a lo que menos. */
  readonly atencion: readonly UnaAtencion[];
  /** Su turno de hoy en este restaurante y el siguiente, para quien trabaja en varios. */
  readonly turnoDeHoy: { readonly entra: string; readonly sale: string } | null;
  readonly proximoTurno: { readonly dia: string; readonly entra: string } | null;
  readonly plan: string | null;
  readonly enGestion: boolean;
  /** Cuántos días están sin su total, de los que se reclaman. En los demás planes, cero. */
  readonly totalesQueFaltan: number;
  /** Si lleva el APPCC de este restaurante: con alguno, el Centro enseña el de todos (0239). */
  readonly llevaElAppcc: boolean;
}

export interface LaCifraDelGrupo {
  readonly valor: number;
  /** El de todos juntos, según lo que vende cada uno. Nulo si a alguno le falta. */
  readonly objetivo: number | null;
}

export interface SalidaMisRestaurantes {
  readonly hoy: string;
  /** La hora de los datos, «14:20». */
  readonly hora: string;
  readonly periodo: PeriodoDelCentro;
  /**
   * Con algún restaurante en el plan de gestión, «hoy» es ayer para todos: de él no se sabe nada hasta que
   * alguien pone su total, y dos columnas con días distintos no se pueden comparar (0232, lámina 13).
   */
  readonly deAyer: boolean;
  /** Y de cuántos se sabe ya lo que vendieron ayer. */
  readonly conElDeAyer: number;
  readonly grupo: {
    readonly ventas: { readonly valor: number; readonly cambio: number | null } | null;
    readonly genero: LaCifraDelGrupo | null;
    readonly personal: LaCifraDelGrupo | null;
    /** De qué días son el género y el personal: con la semana recién empezada, la anterior. */
    readonly de: 'esta_semana' | 'la_semana_pasada' | 'este_mes';
  };
  /** Primero los que necesitan atención; luego, por su nombre. */
  readonly restaurantes: readonly UnRestaurante[];
  /** Sin ningún restaurante todavía: a quién pedirlo. Con alguno, nulo. */
  readonly quienLleva: { readonly nombre: string; readonly correo: string } | null;
}

const entradaMisRestaurantes = z
  .object({ periodo: z.enum(PERIODOS_DEL_CENTRO).optional() })
  .strict();

export const misRestaurantes = consulta<
  z.infer<typeof entradaMisRestaurantes>,
  SalidaMisRestaurantes
>({
  nombre: 'mis_restaurantes',
  entrada: entradaMisRestaurantes,

  async ejecutar(contexto, entrada) {
    const periodo = entrada.periodo ?? 'hoy';
    const locales = await misLocalesDelCentro(contexto);
    const ids = locales.map((l) => l.id);
    const primero = locales[0];
    if (primero === undefined) return await sinRestaurantes(contexto, periodo);

    const puede = await loQuePuedeEnVarios(contexto, ids, LO_QUE_MIRA_EL_CENTRO);
    const venVentas = queLoVea(locales, puede, LO_QUE_PIDE_EL_OBJETIVO.ventas_semanales);
    const venGenero = queLoVea(locales, puede, LO_QUE_PIDE_EL_OBJETIVO.materia_prima);
    const venPersonal = queLoVea(locales, puede, LO_QUE_PIDE_EL_OBJETIVO.personal);
    const venEquipo = queLoVea(locales, puede, ['app.equipo']);

    // ── Qué días ──
    const hoys = locales.map((l) => l.hoy).sort();
    const hastaElMasNuevo = hoys.at(-1) ?? primero.hoy;
    const deGestion = locales.filter((l) => l.enGestion).map((l) => l.id);
    const deAyer = deGestion.length > 0;
    const empieza = (hoy: FechaOperativa): FechaOperativa =>
      periodo === 'hoy'
        ? deAyer
          ? masDias(hoy, -1)
          : hoy
        : periodo === 'semana'
          ? fechaOperativa(elLunesDe(hoy))
          : fechaOperativa(`${hoy.slice(0, 7)}-01`);
    const elPrimerHoy = hoys[0] ?? primero.hoy;
    const lunes = fechaOperativa(elLunesDe(elPrimerHoy));
    const lunesPasado = masDias(lunes, -7);
    const masAntiguo = [empieza(elPrimerHoy), lunesPasado].sort()[0] as FechaOperativa;
    const historia = desdeCuandoSeMiraLoNormal(masAntiguo);

    // ── Lo que se lee ──
    // Lo de una caja y sus mesas, solo de quien cobra con Estook TPV.
    const conCaja = venVentas.filter((id) => !deGestion.includes(id));
    const estado = await comoEstanAhora(contexto, locales, conCaja);
    const ventas = await loDeCadaDia(contexto, venVentas, historia, hastaElMasNuevo);
    const tipos = await losTiposDeRestauracion(
      contexto,
      locales.filter((l) => venVentas.includes(l.id)),
    );
    // Lo de cada hora, solo de los días iguales a hoy: con eso basta para «a esta hora».
    const cuartos = await losCuartosDeEsosDias(
      contexto,
      venVentas,
      jornadasEntre(historia, elPrimerHoy).filter((dia) =>
        locales.some((l) => diaDeLaSemana(l.hoy) === diaDeLaSemana(dia)),
      ),
    );
    const genero = await elGeneroDeCadaDia(contexto, venGenero, historia, hastaElMasNuevo);
    const personal = await elPersonalDeVarios(contexto, venPersonal, masAntiguo, hastaElMasNuevo);
    const objetivo = await losObjetivosDeCadaUno(contexto, venVentas);
    const avisos = await losAvisosSinLeer(contexto);
    const cajas = await lasCajasQueNoCuadran(contexto, locales, conCaja);
    const faltan = await losTotalesQueFaltanEnVarios(
      contexto,
      locales.filter((l) => l.enGestion && venVentas.includes(l.id)),
      ventas,
    );
    const equipos = await quienFaltaPorFichar(contexto, locales, venEquipo);
    const turnos = await misTurnos(contexto, locales);

    const porcentaje = (localId: string, dias: readonly LoDeUnDia[]) => {
      const cerrados = dias.filter(conSuCaja);
      // Sin ventas, el almacén no baja solo: el género es lo comprado, como en Cuentas.
      const suGenero = (d: LoDeUnDia) => {
        const suyo = genero.get(localId)?.get(d.dia);
        return (deGestion.includes(localId) ? suyo?.comprado : suyo?.gastado) ?? 0;
      };
      const vendido = lasCifrasDeUnosDias(cerrados, tipos.get(localId) ?? null).ventas ?? 0;
      return {
        dias: cerrados.length,
        vendido,
        genero: venGenero.includes(localId) ? cerrados.reduce((s, d) => s + suGenero(d), 0) : null,
        personal: venPersonal.includes(localId)
          ? personal(localId, new Set(cerrados.map((d) => d.dia))).coste
          : null,
      };
    };
    const enPuntos = (parte: number | null, vendido: number) =>
      parte === null || vendido <= 0 ? null : porcentajeDe(parte, vendido);

    // **La semana que se juzga, una para todos**: la de ahora si alguno ya tiene tres días cerrados.
    const deLocal = (id: string) => ventas.get(id) ?? [];
    const estaSemanaDice = venVentas.some(
      (id) =>
        deLocal(id).filter((d) => d.dia >= lunes && conSuCaja(d)).length >=
        DIAS_PARA_JUZGAR_LA_SEMANA,
    );
    const semana = estaSemanaDice
      ? { cual: 'esta' as const, desde: lunes, hasta: hastaElMasNuevo }
      : { cual: 'pasada' as const, desde: lunesPasado, hasta: masDias(lunes, -1) };
    const delMes = periodo === 'mes';

    const calculados = locales.map((l) => {
      const dias = deLocal(l.id);
      const deLaCasa = tipos.get(l.id) ?? null;
      const ahora = estado.get(l.id) ?? SIN_SABER;
      const lasVentas = venVentas.includes(l.id)
        ? lasVentasDe({
            local: l,
            dias,
            deLaCasa,
            ahora,
            desde: empieza(l.hoy),
            hasta: periodo === 'hoy' ? empieza(l.hoy) : l.hoy,
            cuartos: cuartos.get(l.id) ?? new Map<string, readonly number[]>(),
          })
        : null;
      const laSemana = porcentaje(l.id, dias.filter(entre(semana.desde, semana.hasta)));
      const antes = porcentaje(
        l.id,
        dias.filter(entre(desdeCuandoSeMiraLoNormal(semana.desde), masDias(semana.desde, -1))),
      );
      const seEnsena = delMes
        ? porcentaje(l.id, dias.filter(entre(empieza(l.hoy), l.hoy)))
        : laSemana;
      return { l, ahora, lasVentas, laSemana, antes, seEnsena };
    });

    // Lo que más ha subido de precio, solo de quien se ha pasado en género: leerlo de todos no hace falta.
    const suben = new Map<string, string | null>();
    const juzgar = (
      id: string,
      clave: 'materia_prima' | 'personal',
      c: (typeof calculados)[number],
    ): UnPorcentajeDeLaSemana | null => {
      const que = clave === 'materia_prima' ? 'genero' : 'personal';
      if (c.laSemana[que] === null || c.laSemana.dias < DIAS_PARA_JUZGAR_LA_SEMANA) return null;
      return {
        valor: enPuntos(c.laSemana[que], c.laSemana.vendido),
        objetivo: objetivo(id, clave),
        suMedia: que === 'genero' ? enPuntos(c.antes.genero, c.antes.vendido) : null,
        semana: semana.cual,
      };
    };
    const atencionDe = (c: (typeof calculados)[number]): readonly UnaAtencion[] =>
      porQueNecesitaAtencion({
        hoy: c.l.hoy,
        // Sin abrir o sin noticias, lo de hoy no dice nada todavía. En Gestión, nunca: se sabe al cerrar.
        ventas:
          c.l.enGestion ||
          c.lasVentas === null ||
          c.lasVentas.sinAbrir ||
          c.ahora.sinNoticiasDesde !== null
            ? null
            : { hoy: c.lasVentas.hoy, normal: c.lasVentas.normalDeHoy },
        genero: juzgar(c.l.id, 'materia_prima', c),
        personal: juzgar(c.l.id, 'personal', c),
        loQueMasSube: suben.get(c.l.id) ?? null,
        caja: cajas.get(c.l.id) ?? null,
        equipo: equipos.get(c.l.id) ?? null,
        totalesQueFaltan: faltan.get(c.l.id) ?? [],
      });
    for (const c of calculados) {
      if (puede.get(c.l.id)?.ver('accion.enviar_pedidos') !== true) continue;
      if (atencionDe(c).some((a) => a.motivo === 'genero')) {
        suben.set(c.l.id, await loQueMasHaSubido(contexto, c.l.id));
      }
    }

    const restaurantes = calculados
      .map((c): UnRestaurante => ({
        id: c.l.id,
        nombre: c.l.nombre,
        area: c.l.area,
        rol: c.l.rol,
        puesto: c.l.puesto,
        ahora: c.ahora,
        ventas:
          c.lasVentas === null
            ? null
            : {
                valor: c.lasVentas.valor,
                normal: c.lasVentas.normal,
                cambio: c.lasVentas.cambio,
                sinAbrir: c.lasVentas.sinAbrir,
              },
        genero: enPuntos(c.seEnsena.genero, c.seEnsena.vendido),
        personal: enPuntos(c.seEnsena.personal, c.seEnsena.vendido),
        objetivoDeGenero: venGenero.includes(c.l.id) ? objetivo(c.l.id, 'materia_prima') : null,
        objetivoDePersonal: venPersonal.includes(c.l.id) ? objetivo(c.l.id, 'personal') : null,
        ve: { genero: venGenero.includes(c.l.id), personal: venPersonal.includes(c.l.id) },
        avisos: avisos.get(c.l.id) ?? 0,
        atencion: atencionDe(c),
        turnoDeHoy: turnos.get(c.l.id)?.hoy ?? null,
        proximoTurno: turnos.get(c.l.id)?.proximo ?? null,
        plan: c.l.plan,
        enGestion: c.l.enGestion,
        totalesQueFaltan: faltan.get(c.l.id)?.length ?? 0,
        llevaElAppcc: puede.get(c.l.id)?.ver('accion.llevar_appcc') === true,
      }))
      .sort(
        (a, b) =>
          Number(b.atencion.length > 0) - Number(a.atencion.length > 0) ||
          a.nombre.localeCompare(b.nombre, 'es'),
      );

    return {
      quienLleva: null,
      hoy: primero.hoy,
      hora: horaEnElLocal(contexto.ahora, primero.zonaHoraria),
      periodo,
      deAyer,
      conElDeAyer: locales.filter(
        (l) =>
          !l.enGestion ||
          deLocal(l.id).some((d) => d.dia === masDias(l.hoy, -1) && (d.lineas > 0 || conSuCaja(d))),
      ).length,
      grupo: {
        ventas: lasVentasDelGrupo(calculados.flatMap((c) => c.lasVentas ?? [])),
        genero: lasDelGrupo(calculados, 'genero', (id) => objetivo(id, 'materia_prima')),
        personal: lasDelGrupo(calculados, 'personal', (id) => objetivo(id, 'personal')),
        de: delMes ? 'este_mes' : semana.cual === 'esta' ? 'esta_semana' : 'la_semana_pasada',
      },
      restaurantes,
    };
  },
});

async function sinRestaurantes(
  contexto: Contexto,
  periodo: PeriodoDelCentro,
): Promise<SalidaMisRestaurantes> {
  return {
    quienLleva: await quienLlevaLaCuenta(contexto),
    hoy: fechaEnElLocal(contexto.ahora, 'Europe/Madrid'),
    hora: horaEnElLocal(contexto.ahora, 'Europe/Madrid'),
    periodo,
    deAyer: false,
    conElDeAyer: 0,
    grupo: { ventas: null, genero: null, personal: null, de: 'esta_semana' },
    restaurantes: [],
  };
}

/**
 * Quien lleva la cuenta de su empresa: el nombre y el correo de quien le ha dado acceso, y nada más. Se lee
 * como el sistema porque quien no tiene ningún local todavía no ve a nadie, y solo de **su** empresa.
 */
async function quienLlevaLaCuenta(
  contexto: Contexto,
): Promise<SalidaMisRestaurantes['quienLleva']> {
  const organizacionId = contexto.sesion?.organizacionId ?? null;
  if (organizacionId === null) return null;
  const [quien] = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ nombre: string; correo: string }[]>`
      select p.nombre, p.correo from estook.membresia m
        join estook.persona p on p.id = m.persona_id
       where m.organizacion_id = ${organizacionId}::uuid and m.rol = 'direccion'
         and m.alcance = 'organizacion' and p.activa and p.correo is not null
         and p.id <> ${contexto.personaId}::uuid
         and (m.revocada_en is null or m.revocada_en > now())
       order by m.creado_en limit 1
    `,
  );
  return quien ?? null;
}

interface LasVentasDeUno {
  readonly valor: number | null;
  readonly normal: number | null;
  readonly cambio: number | null;
  readonly sinAbrir: boolean;
  readonly hoy: number | null;
  readonly normalDeHoy: number | null;
}

/** Lo vendido por un local en el periodo, frente a lo suyo de siempre. */
function lasVentasDe(a: {
  readonly local: UnLocalDelCentro;
  readonly dias: readonly LoDeUnDia[];
  readonly deLaCasa: number | null;
  readonly ahora: ComoEstaAhora;
  readonly desde: FechaOperativa;
  /** El último día que se suma: ayer, si se mira el de ayer. */
  readonly hasta: FechaOperativa;
  readonly cuartos: ReadonlyMap<string, readonly number[]>;
}): LasVentasDeUno {
  const { local, deLaCasa } = a;
  const conVentas: UnDiaDeVentas[] = a.dias.map((d) => {
    const ventas = lasCifrasDeUnosDias([d], deLaCasa).ventas ?? 0;
    const conIva = Math.max(0, d.cobrado - d.devuelto);
    // Lo de cada cuarto está con IVA: se le quita el mismo que al día entero.
    const sinSuIva = conIva === 0 ? 0 : ventas / conIva;
    return {
      dia: fechaOperativa(d.dia),
      ventas,
      porCuartos: a.cuartos.get(d.dia)?.map((c) => c * sinSuIva) ?? null,
    };
  });
  const delPeriodo = a.dias.filter(entre(a.desde, a.hasta));
  // Un día que no llega a hoy ya se sabe o no se sabe: sin su caja ni sus mesas, no es que vendiera cero.
  if (a.hasta < local.hoy || local.enGestion) {
    const sabidos = delPeriodo.filter((d) => d.lineas > 0 || conSuCaja(d));
    return {
      valor: sabidos.length === 0 ? null : (lasCifrasDeUnosDias(sabidos, deLaCasa).ventas ?? 0),
      normal: null,
      cambio: null,
      sinAbrir: false,
      hoy: null,
      normalDeHoy: null,
    };
  }
  const hoy = lasCifrasDeUnosDias(
    a.dias.filter((d) => d.dia === local.hoy),
    deLaCasa,
  );
  const minutoDeHoy = elMinutoDeLoQueSeSabe(local, a.ahora);
  const normalDe = (desde: FechaOperativa) =>
    loNormalDelPeriodo({
      // Un día sin ventas no se compara: estaba cerrado, o nadie apuntó su caja. El de hoy, sí.
      dias: jornadasEntre(desde, masDias(local.hoy, 1)).filter(
        (dia) => dia === local.hoy || conVentas.some((d) => d.dia === dia && d.ventas > 0),
      ),
      // Con su caja ya cerrada, o si solo se sabe el total, hoy es un día entero.
      hoy: hoy.origen === 'cierre' ? masDias(local.hoy, 1) : local.hoy,
      minutoDeHoy,
      historia: conVentas.filter((d) => d.dia < desde),
    });
  const valor = lasCifrasDeUnosDias(delPeriodo, deLaCasa).ventas;
  const sinAbrir = hoy.ventas === null && a.ahora.abierto !== true;
  const normal = normalDe(a.desde);
  const normalDeHoy = a.desde === local.hoy ? normal : normalDe(local.hoy);
  const seCompara = !(sinAbrir && a.desde === local.hoy) && a.ahora.sinNoticiasDesde === null;
  return {
    valor: valor ?? (sinAbrir ? null : 0),
    normal,
    cambio: seCompara ? frenteALoNormal(valor ?? 0, normal) : null,
    sinAbrir: sinAbrir && a.desde === local.hoy,
    hoy: hoy.ventas,
    normalDeHoy,
  };
}

/** Si su caja no manda nada, lo que se ve es de esa hora, y con esa hora se compara. */
function elMinutoDeLoQueSeSabe(local: UnLocalDelCentro, ahora: ComoEstaAhora): number {
  if (ahora.sinNoticiasDesde === null) return local.minuto;
  const [h = 0, m = 0] = ahora.sinNoticiasDesde.split(':').map(Number);
  const [ch = 0, cm = 0] = local.corte.split(':').map(Number);
  return (h * 60 + m - (ch * 60 + cm) + 24 * 60) % (24 * 60);
}

/** Lo del grupo: solo con los que han abierto, y se compara a los que tienen con qué. */
function lasVentasDelGrupo(
  deCadaUno: readonly LasVentasDeUno[],
): SalidaMisRestaurantes['grupo']['ventas'] {
  if (deCadaUno.length === 0) return null;
  const comparables = deCadaUno.filter((v) => !v.sinAbrir && v.normal !== null && v.normal > 0);
  return {
    valor: deCadaUno.reduce((s, v) => s + (v.valor ?? 0), 0),
    cambio:
      comparables.length === 0
        ? null
        : frenteALoNormal(
            comparables.reduce((s, v) => s + (v.valor ?? 0), 0),
            comparables.reduce((s, v) => s + (v.normal ?? 0), 0),
          ),
  };
}

function lasDelGrupo(
  deCadaUno: readonly {
    readonly l: UnLocalDelCentro;
    readonly seEnsena: {
      readonly vendido: number;
      readonly genero: number | null;
      readonly personal: number | null;
    };
  }[],
  que: 'genero' | 'personal',
  objetivoDe: (localId: string) => number | null,
): LaCifraDelGrupo | null {
  const suman = deCadaUno.flatMap((c) => {
    const parte = c.seEnsena[que];
    return parte === null || c.seEnsena.vendido <= 0
      ? []
      : [{ parte, vendido: c.seEnsena.vendido, objetivo: objetivoDe(c.l.id) }];
  });
  const vendido = suman.reduce((s, x) => s + x.vendido, 0);
  if (vendido <= 0) return null;
  const valor = porcentajeDe(
    suman.reduce((s, x) => s + x.parte, 0),
    vendido,
  );
  if (valor === null) return null;
  return {
    valor,
    objetivo: suman.some((x) => x.objetivo === null)
      ? null
      : conUnDecimal(suman.reduce((s, x) => s + (x.objetivo ?? 0) * x.vendido, 0) / vendido),
  };
}

// ── Cómo están ahora ────────────────────────────────────────────────────────

const SIN_SABER: ComoEstaAhora = {
  abierto: null,
  abreALas: null,
  mesas: null,
  sinNoticiasDesde: null,
};

/**
 * Si cada uno está abierto (con el horario de su ficha de Google, que es el único que tiene), cuántas mesas
 * tiene y si su caja sigue dando noticias. Una caja abierta o una mesa ocupada también dicen que está abierto.
 */
async function comoEstanAhora(
  contexto: Contexto,
  locales: readonly UnLocalDelCentro[],
  venVentas: readonly string[],
): Promise<ReadonlyMap<string, ComoEstaAhora>> {
  const mesas = await contexto.sql<{ local_id: string; mesas: number }[]>`
    select c.local_id::text as local_id, count(*)::int as mesas
      from estook.cuenta c
     where c.local_id = any (${comoLista(venVentas)}::text::uuid[])
       and c.tipo = 'mesa' and c.liberada_en is null and c.anulada_en is null and c.unida_a is null
       and c.abierta_en > ${contexto.ahora.toISOString()}::timestamptz - interval '1 day'
     group by c.local_id
  `;
  const mesasDe = new Map(mesas.map((m) => [m.local_id, m.mesas]));
  // Los aparatos solo los lee quien lleva los ajustes: aquí, la última vez que habló la caja de los
  // restaurantes cuyas ventas ya ve, y nada más.
  const cajas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ local_id: string; abierta: boolean; hablo_en: string | null }[]>`
      select l::text as local_id,
             exists (select 1 from estook.turno_de_caja t
                      where t.local_id = l and t.cerrada_en is null
                        and t.abierta_en > ${contexto.ahora.toISOString()}::timestamptz
                                             - interval '1 day') as abierta,
             (select to_char(max(a.ultimo_latido_en) at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
                from estook.terminal a
               where a.local_id = l and a.funcion = 'caja' and a.retirado_en is null) as hablo_en
        from unnest(${comoLista(venVentas)}::text::uuid[]) as l
    `,
  );
  const cajaDe = new Map(cajas.map((c) => [c.local_id, c]));
  return new Map(
    locales.map((l) => {
      const caja = cajaDe.get(l.id);
      const suyas = mesasDe.get(l.id) ?? 0;
      const callada =
        caja?.abierta === true &&
        caja.hablo_en !== null &&
        contexto.ahora.getTime() - Date.parse(caja.hablo_en) > MINUTOS_SIN_NOTICIAS * 60_000;
      const horario =
        l.tramos.length === 0
          ? null
          : comoEstaAbierto(
              elHorarioDeGoogle(l.tramos),
              diaDeLaSemana(fechaEnElLocal(contexto.ahora, l.zonaHoraria)),
              elMinutoDeLaJornada(contexto.ahora, l.zonaHoraria, horaDeCorte('00:00')),
            );
      const trabaja = suyas > 0 || caja?.abierta === true;
      const abierto = trabaja ? true : (horario?.abierto ?? null);
      return [
        l.id,
        {
          abierto,
          abreALas: abierto === true ? null : (horario?.hora ?? null),
          mesas: venVentas.includes(l.id) && suyas > 0 ? suyas : null,
          sinNoticiasDesde:
            callada && caja.hablo_en !== null
              ? horaEnElLocal(new Date(caja.hablo_en), l.zonaHoraria)
              : null,
        },
      ] as const;
    }),
  );
}

/** Los avisos sin leer de cada restaurante: son de cada uno, y la base solo da los suyos. */
async function losAvisosSinLeer(contexto: Contexto): Promise<ReadonlyMap<string, number>> {
  const filas = await contexto.sql<{ local_id: string; cuantos: number }[]>`
    select local_id::text as local_id, count(*)::int as cuantos from estook.aviso
     where persona_id = ${contexto.personaId} and leido_en is null and local_id is not null
     group by local_id
  `;
  return new Map(filas.map((f) => [f.local_id, f.cuantos]));
}

/**
 * La última caja de ayer o de hoy que no cuadró por más de lo que ese local dijo que avisara. La base solo
 * da las cajas de los restaurantes en que se puede ver la caja.
 */
async function lasCajasQueNoCuadran(
  contexto: Contexto,
  locales: readonly UnLocalDelCentro[],
  venVentas: readonly string[],
) {
  const filas = await contexto.sql<
    { local_id: string; fecha: string; diferencia: number; quien: string | null; cerrada: string }[]
  >`
    select distinct on (t.local_id) t.local_id::text as local_id,
           to_char(t.fecha_operativa, 'YYYY-MM-DD') as fecha, t.diferencia, p.nombre as quien,
           to_char(t.cerrada_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as cerrada
      from estook.turno_de_caja t
      left join estook.persona p on p.id = t.cerrada_por
     where t.local_id = any (${comoLista(venVentas)}::text::uuid[])
       and t.cerrada_en is not null and coalesce(t.diferencia, 0) <> 0
       and t.cerrada_en > ${contexto.ahora.toISOString()}::timestamptz - interval '3 days'
     order by t.local_id, abs(t.diferencia) desc
  `;
  const salida = new Map<
    string,
    { fecha: FechaOperativa; diferencia: number; quien: string | null; hora: string }
  >();
  if (filas.length === 0) return salida;
  // Desde cuánto avisa cada local es un ajuste de su TPV: solo la cifra, y solo de los que no cuadran.
  const desdeCuanto = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ local_id: string; avisar_desde: number }[]>`
      select local_id::text as local_id, avisar_desde from estook.ajustes_del_tpv
       where local_id = any (${comoLista(filas.map((f) => f.local_id))}::text::uuid[])
    `,
  );
  const suyo = new Map(desdeCuanto.map((d) => [d.local_id, d.avisar_desde]));
  for (const f of filas) {
    const local = locales.find((l) => l.id === f.local_id);
    if (local === undefined || f.fecha < masDias(local.hoy, -1)) continue;
    if (!avisaDelDescuadre(f.diferencia, suyo.get(f.local_id) ?? AVISAR_DESDE_DE_FABRICA)) continue;
    salida.set(f.local_id, {
      fecha: fechaOperativa(f.fecha),
      diferencia: f.diferencia,
      quien: f.quien,
      hora: horaEnElLocal(new Date(f.cerrada), local.zonaHoraria),
    });
  }
  return salida;
}

/** La gente del horario de hoy cuya hora ya ha pasado, y cuántos han fichado. Como el Resumen de Equipo. */
async function quienFaltaPorFichar(
  contexto: Contexto,
  locales: readonly UnLocalDelCentro[],
  venEquipo: readonly string[],
): Promise<ReadonlyMap<string, { esperados: number; fichados: number }>> {
  const conHorario = await contexto.sql<{ local_id: string }[]>`
    select distinct tp.local_id::text as local_id
      from estook.turno_publicado tp
      join estook.semana_de_horario s on s.id = tp.semana_id
     where tp.local_id = any (${comoLista(venEquipo)}::text::uuid[])
       and tp.tipo = 'trabajo' and s.publicada_en is not null
       and s.lunes between ${contexto.ahora.toISOString()}::timestamptz::date - 8
                       and ${contexto.ahora.toISOString()}::timestamptz::date + 1
       and tp.dia between ${contexto.ahora.toISOString()}::timestamptz::date - 1
                      and ${contexto.ahora.toISOString()}::timestamptz::date + 1
  `;
  const salida = new Map<string, { esperados: number; fichados: number }>();
  for (const { local_id } of conHorario) {
    const local = locales.find((l) => l.id === local_id);
    if (local === undefined) continue;
    const { margen, entradas } = await lasEntradasDelHorario(
      contexto,
      local.id,
      local.hoy,
      local.hoy,
    );
    // De cada uno, su última entrada: en un turno partido, el de la noche.
    const ultima = new Map(entradas.map((e) => [e.personaId, e]));
    const esperados = [...ultima.values()].filter(
      (e) =>
        e.vino ||
        (e.faltaJustificada === null &&
          (esUnaFalta(e) ||
            llegoTarde((contexto.ahora.getTime() - Date.parse(e.empieza)) / 60_000, margen))),
    );
    if (esperados.length > 0) {
      salida.set(local.id, {
        esperados: esperados.length,
        fichados: esperados.filter((e) => e.vino).length,
      });
    }
  }
  return salida;
}

/** Mi turno de hoy en cada restaurante y el siguiente, del horario publicado. */
async function misTurnos(contexto: Contexto, locales: readonly UnLocalDelCentro[]) {
  const hoys = locales.map((l) => l.hoy).sort();
  const filas = await contexto.sql<
    { local_id: string; dia: string; entra: string; sale: string }[]
  >`
    select tp.local_id::text as local_id, to_char(tp.dia, 'YYYY-MM-DD') as dia,
           to_char(tp.entra, 'HH24:MI') as entra, to_char(tp.sale, 'HH24:MI') as sale
      from estook.turno_publicado tp
      join estook.semana_de_horario s on s.id = tp.semana_id
     where tp.persona_id = ${contexto.personaId}::uuid
       and tp.local_id = any (${comoLista(locales.map((l) => l.id))}::text::uuid[])
       and tp.tipo = 'trabajo' and s.publicada_en is not null
       and tp.dia between ${hoys[0] ?? ''}::date and ${hoys[0] ?? ''}::date + 21
     order by tp.dia, tp.entra
  `;
  return new Map(
    locales.map((l) => {
      const suyos = filas.filter((f) => f.local_id === l.id);
      const deHoy = suyos.filter((f) => f.dia === l.hoy);
      const ahora = horaEnElLocal(contexto.ahora, l.zonaHoraria);
      // En un turno partido, el que toca: el primero que no ha acabado.
      const elDeHoy = deHoy.find((f) => f.sale > ahora || f.sale < f.entra) ?? deHoy.at(-1);
      const proximo = suyos.find((f) => f.dia > l.hoy);
      return [
        l.id,
        {
          hoy: elDeHoy === undefined ? null : { entra: elDeHoy.entra, sale: elDeHoy.sale },
          proximo: proximo === undefined ? null : { dia: proximo.dia, entra: proximo.entra },
        },
      ] as const;
    }),
  );
}

// ── Comparar ────────────────────────────────────────────────────────────────

const entradaComparar = z
  .object({
    que: z.enum(LO_QUE_SE_COMPARA).optional(),
    periodo: z.enum(PERIODOS_PARA_COMPARAR).optional(),
  })
  .strict();

export interface UnoComparado {
  readonly id: string;
  readonly nombre: string;
  /** En puntos o en céntimos, según lo que se compara. Nulo si no se sabe. */
  readonly valor: number | null;
  readonly suMedia: number | null;
  /** En puntos, o en % si son euros. Con su signo. */
  readonly cambio: number | null;
}

export interface SalidaComparar {
  /** Lo que esta persona puede comparar, en su orden. Lo que no puede ver no sale. */
  readonly sePuede: readonly LoQueSeCompara[];
  readonly que: LoQueSeCompara;
  readonly periodo: PeriodoParaComparar;
  readonly desde: string;
  readonly hasta: string;
  /** Con la semana recién empezada, los días son los de la anterior. */
  readonly laAnterior: boolean;
  readonly mediaDelGrupo: number | null;
  /** De más a menos. */
  readonly restaurantes: readonly UnoComparado[];
  /** Quedan días de atrás por sumar: los hace el reloj de noche, y lo que se ve es de los que hay. */
  readonly quedaPorSumar: boolean;
  /** Mirando el género: lo que uno compra más caro que otro, si es seguro que es lo mismo. */
  readonly mismoProducto: ElMismoADosPrecios | null;
}

/** Lo que pide cada comparación. Es lo de los objetivos, y el ticket, lo de las ventas. */
const LO_QUE_PIDE_COMPARAR: Readonly<Record<LoQueSeCompara, readonly Permiso[]>> = {
  genero: LO_QUE_PIDE_EL_OBJETIVO.materia_prima,
  ventas: LO_QUE_PIDE_EL_OBJETIVO.ventas_semanales,
  personal: LO_QUE_PIDE_EL_OBJETIVO.personal,
  genero_y_personal: LO_QUE_PIDE_EL_OBJETIVO.coste_primo,
  ticket: LO_QUE_PIDE_EL_OBJETIVO.ventas_semanales,
  merma: LO_QUE_PIDE_EL_OBJETIVO.merma,
};

/** Lo de más atrás que esto no se suma mientras alguien espera: lo deja hecho el reloj. */
const DIAS_QUE_SE_SUMAN_AL_MIRAR = 100;

export const compararRestaurantes = consulta<z.infer<typeof entradaComparar>, SalidaComparar>({
  nombre: 'comparar_restaurantes',
  entrada: entradaComparar,

  async ejecutar(contexto, entrada) {
    const locales = await misLocalesDelCentro(contexto);
    const puede = await loQuePuedeEnVarios(
      contexto,
      locales.map((l) => l.id),
      LO_QUE_MIRA_EL_CENTRO,
    );
    // Solo lo que se puede ver en dos o más: con uno no hay nada que comparar. Lo que deja cada mesa, solo de
    // quien cobra con Estook TPV: del total de un día no se saca (0232).
    const deCada = (que: LoQueSeCompara) =>
      queLoVea(
        que === 'ticket' ? locales.filter((l) => !l.enGestion) : locales,
        puede,
        LO_QUE_PIDE_COMPARAR[que],
      );
    const deGestion = new Set(locales.filter((l) => l.enGestion).map((l) => l.id));
    const sePuede = LO_QUE_SE_COMPARA.filter((que) => deCada(que).length > 1);
    const que = entrada.que ?? sePuede[0];
    const primero = locales[0];
    if (que === undefined || primero === undefined || !sePuede.includes(que)) {
      throw new FalloDeAplicacion('sin_permiso');
    }
    const periodo = entrada.periodo ?? 'semana';
    const suyos = locales.filter((l) => deCada(que).includes(l.id));
    const ids = suyos.map((l) => l.id);
    const hoy = locales.map((l) => l.hoy).sort()[0] ?? primero.hoy;
    const seSumaDesde = masDias(hoy, -DIAS_QUE_SE_SUMAN_AL_MIRAR);

    const deCajas = que !== 'ventas' && que !== 'ticket';
    const conVentas = que !== 'merma';
    let dias = losDiasQueSeComparan(periodo, hoy);
    let laAnterior = false;
    const leerVentas = async (desde: FechaOperativa) => {
      if (!conVentas) return new Map<string, readonly LoDeUnDia[]>();
      if (desde >= seSumaDesde) return loDeCadaDia(contexto, ids, desde, hoy);
      const atras = await loGuardadoDeCadaDia(contexto, ids, desde, masDias(seSumaDesde, -1));
      const cerca = await loDeCadaDia(contexto, ids, seSumaDesde, hoy);
      return new Map(
        ids.map((id) => [id, [...(atras.get(id)?.values() ?? []), ...(cerca.get(id) ?? [])]]),
      );
    };
    let ventas = await leerVentas(dias.antesDesde);
    if (
      periodo === 'semana' &&
      deCajas &&
      conVentas &&
      !ids.some(
        (id) =>
          (ventas.get(id) ?? []).filter((d) => d.dia >= dias.desde && conSuCaja(d)).length >=
          DIAS_PARA_JUZGAR_LA_SEMANA,
      )
    ) {
      // Con uno o dos días de caja, un porcentaje no dice nada: se compara la semana pasada, y se dice.
      laAnterior = true;
      dias = losDiasQueSeComparan('semana', masDias(dias.desde, -1));
      ventas = await leerVentas(dias.antesDesde);
    }
    const tipos = conVentas
      ? await losTiposDeRestauracion(contexto, suyos)
      : new Map<string, number | null>();
    const conGenero = que === 'genero' || que === 'genero_y_personal' || que === 'merma';
    const conPersonal = que === 'personal' || que === 'genero_y_personal';
    const genero = conGenero
      ? await elGeneroDeCadaDia(contexto, ids, dias.antesDesde, dias.hasta, seSumaDesde)
      : new Map<string, ReadonlyMap<string, ElGeneroDeUnDia>>();
    const personal = conPersonal
      ? await elPersonalDeVarios(contexto, ids, dias.antesDesde, dias.hasta)
      : null;

    /** Lo de arriba y lo de abajo de cada cifra, sin dividir: así se puede sumar el grupo. */
    const sumaDe = (id: string, desde: string, hasta: string) => {
      const suyas = (ventas.get(id) ?? []).filter(entre(desde, hasta));
      const delAlmacen = [...(genero.get(id) ?? [])]
        .filter(([dia]) => dia >= desde && dia <= hasta)
        .map(([dia, lo]) => ({ dia, ...lo }));
      if (que === 'merma') {
        return {
          arriba: delAlmacen.reduce((s, d) => s + d.merma, 0),
          abajo: delAlmacen.reduce((s, d) => s + d.comprado, 0),
        };
      }
      if (que === 'ventas') {
        return { arriba: lasCifrasDeUnosDias(suyas, tipos.get(id) ?? null).ventas ?? 0, abajo: 1 };
      }
      if (que === 'ticket') {
        const juntos = juntarLosDias(suyas);
        const conMesas = juntos.lineas > 0;
        return {
          arriba: conMesas
            ? Math.max(0, juntos.cobrado - juntos.devuelto)
            : (juntos.cierre?.total ?? 0),
          abajo: conMesas ? juntos.mesas : (juntos.cierre?.tickets ?? 0),
        };
      }
      const conCaja = suyas.filter(conSuCaja);
      const esosDias = new Set(conCaja.map((d) => d.dia));
      return {
        arriba:
          (conGenero
            ? delAlmacen
                .filter((d) => esosDias.has(d.dia))
                .reduce((s, d) => s + (deGestion.has(id) ? d.comprado : d.gastado), 0)
            : 0) + (personal === null ? 0 : personal(id, esosDias).coste),
        abajo: lasCifrasDeUnosDias(conCaja, tipos.get(id) ?? null).ventas ?? 0,
      };
    };
    const enPorcentaje = COMO_ES_LA_COMPARACION[que].enQue === 'porcentaje';
    const laCifra = (s: { arriba: number; abajo: number }): number | null => {
      if (s.abajo <= 0) return null;
      if (enPorcentaje) return porcentajeDe(s.arriba, s.abajo);
      return s.arriba <= 0 ? null : alCentimo(s.arriba / s.abajo);
    };

    const restaurantes = suyos
      .map((l): UnoComparado & { readonly suma: { arriba: number; abajo: number } } => {
        const suma = sumaDe(l.id, dias.desde, dias.hasta);
        const antes = sumaDe(l.id, dias.antesDesde, dias.antesHasta);
        const valor = laCifra(suma);
        const suMedia =
          que === 'ventas'
            ? lasVentasDeUnPeriodoIgual(antes.arriba, dias, ventas.get(l.id) ?? [])
            : laCifra(antes);
        return {
          id: l.id,
          nombre: l.nombre,
          valor,
          suMedia,
          cambio:
            valor === null || suMedia === null
              ? null
              : enPorcentaje
                ? conUnDecimal(valor - suMedia)
                : frenteALoNormal(valor, suMedia),
          suma,
        };
      })
      .sort((a, b) => (b.valor ?? -1) - (a.valor ?? -1) || a.nombre.localeCompare(b.nombre, 'es'));

    const conDato = restaurantes.filter((r) => r.valor !== null);
    return {
      sePuede,
      que,
      periodo,
      desde: dias.desde,
      hasta: dias.hasta,
      laAnterior,
      mediaDelGrupo:
        conDato.length === 0
          ? null
          : que === 'ventas'
            ? alCentimo(conDato.reduce((s, r) => s + (r.valor ?? 0), 0) / conDato.length)
            : laCifra({
                arriba: conDato.reduce((s, r) => s + r.suma.arriba, 0),
                abajo: conDato.reduce((s, r) => s + r.suma.abajo, 0),
              }),
      restaurantes: restaurantes.map(({ suma: _, ...r }) => r),
      mismoProducto:
        que === 'genero' ? await elMismoADosPrecios(contexto, suyos, dias.desde, dias.hasta) : null,
      quedaPorSumar:
        periodo === 'ano' && (await quedanDiasPorSumar(contexto, ids, dias.desde, seSumaDesde)),
    };
  },
});

/**
 * Lo que vendía de media en un trozo igual: si van cinco días de semana, lo de cinco días de las de antes,
 * de lunes a viernes. Nulo si entonces no vendía.
 */
function lasVentasDeUnPeriodoIgual(
  vendidoAntes: number,
  dias: ReturnType<typeof losDiasQueSeComparan>,
  suyas: readonly LoDeUnDia[],
): number | null {
  const conVentas = suyas.filter(
    (d) => d.dia >= dias.antesDesde && d.dia <= dias.antesHasta && (d.lineas > 0 || conSuCaja(d)),
  );
  if (vendidoAntes <= 0 || conVentas.length === 0) return null;
  const transcurridos = jornadasEntre(dias.desde, masDias(dias.hasta, 1)).length;
  if (dias.veces === 1) return vendidoAntes;
  // Cuánto pesan los días que van: de lunes a viernes, los lunes a viernes de antes.
  const cuentan = (d: LoDeUnDia) =>
    dias.veces === 8
      ? diaDeLaSemana(fechaOperativa(d.dia)) <= transcurridos
      : Number(d.dia.slice(8)) <= transcurridos;
  const total = conVentas.reduce((s, d) => s + loDelDia(d), 0);
  const deEsos = conVentas.filter(cuentan).reduce((s, d) => s + loDelDia(d), 0);
  const periodosConVentas = new Set(
    conVentas.map((d) => (dias.veces === 8 ? elLunesDe(d.dia) : d.dia.slice(0, 7))),
  ).size;
  return total <= 0 ? null : alCentimo((vendidoAntes * (deEsos / total)) / periodosConVentas);
}

const loDelDia = (d: LoDeUnDia): number =>
  d.lineas > 0 ? Math.max(0, d.cobrado - d.devuelto) : (d.cierre?.total ?? 0);

/** Si de este año falta algún día por sumar, contando desde que cada local está en Estook. */
async function quedanDiasPorSumar(
  contexto: Contexto,
  locales: readonly string[],
  desde: string,
  hasta: string,
): Promise<boolean> {
  if (!(await hayCifrasGuardadas(contexto))) return true;
  const [fila] = await contexto.sql<{ faltan: boolean }[]>`
    select exists (
      select 1 from estook.local l
       where l.id = any (${comoLista(locales)}::text::uuid[])
         and l.creado_en::date < ${hasta}::date
         and (select count(*) from estook.cifra_del_dia c
               where c.local_id = l.id and c.dia >= greatest(${desde}::date, l.creado_en::date)
                 and c.dia < ${hasta}::date)
             < ${hasta}::date - greatest(${desde}::date, l.creado_en::date)) as faltan
  `;
  return fila?.faltan === true;
}
