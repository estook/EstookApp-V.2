import { z } from 'zod';
import {
  alergenosDeLaReceta,
  ALERGENOS,
  COMO_ES_EL_PROCESO,
  comoAcabaElProceso,
  CONTRA_EL_ANISAKIS,
  cuandoCaduca,
  DIAS_COMO_MUCHO_DESCONGELADO,
  DIAS_DE_LA_MUESTRA,
  elProblemaDelProceso,
  enSuOrden,
  esAlergeno,
  fechaEnElLocal,
  fechaOperativa,
  GRADOS_CON_HUEVO_CRUDO,
  HORAS_CON_HUEVO_CRUDO,
  IDIOMAS_DE_PEGATINAS,
  instanteEnElLocal,
  laEtiquetaEnPapel,
  laEtiquetaEscrita,
  lasPegatinasEnPapel,
  leerElComo,
  losProductosDeLaReceta,
  MINUTOS_DE_AVISO_DEL_PROCESO,
  PROCESOS_DEL_APPCC,
  TAMANOS_DE_PEGATINA,
  TIPOS_DE_ETIQUETA,
  type LineaDelEscandallo,
  type ProcesoDelAppcc,
} from '@estook/dominio';
import { elLocalDeLaSesion, laOrganizacionDeLaSesion } from '../alta.ts';
import {
  abrirProblema,
  cuandoSeHizo,
  elPlanOFallo,
  soloQuienApunta,
  type ElPlan,
} from '../appcc.ts';
import { hayCocina, lasEtiquetas, type UnaEtiqueta } from '../appcc-cocina.ts';
import { losAlergenosDeLosPlatos } from '../appcc-alergenos.ts';
import { comando, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import { elLibroDelLocal, type ElLibro } from '../escandallos.ts';
import { dejarEnLaCola } from '../impresion.ts';
import { hayPuertasEnLaBase } from '../las-puertas.ts';
import { comoLista } from '../listas.ts';
import { enNombreDelSistema } from '../pago.ts';
import { congelar, descongelar } from './lotes.ts';

/**
 * La cocina en el APPCC (0238): lo que lleva su tiempo, las etiquetas y los alérgenos revisados.
 *
 * **Etiquetar es registrar**: la etiqueta es el apunte de lo elaborado, lo abierto y lo congelado, y no se
 * apunta dos veces. Los procesos y las etiquetas los numera quien los apunta, para poder seguir sin internet.
 */

const uuid = z.guid();
const nombre = z.string().trim().min(1).max(120);
const dia = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha se escribe así: 2026-12-27.');

async function elPlanConCocina(contexto: Contexto, localId: string): Promise<ElPlan> {
  await soloQuienApunta(contexto, localId);
  const plan = await elPlanOFallo(contexto, localId);
  if (!(await hayCocina(contexto))) {
    throw new FalloDeAplicacion('fallo_nuestro', {
      porque: 'Esto todavía no está listo en este local. Prueba dentro de un rato.',
    });
  }
  return plan;
}

const deQueEs = {
  elaboracion_id: uuid.optional(),
  plato_id: uuid.optional(),
  producto_id: uuid.optional(),
  lote_id: uuid.optional(),
};
type DeQueEs = {
  readonly elaboracion_id?: string | undefined;
  readonly plato_id?: string | undefined;
  readonly producto_id?: string | undefined;
  readonly lote_id?: string | undefined;
};

/** Que la ficha, el plato, el producto y el lote sean de este local. */
async function queSeanDeAqui(contexto: Contexto, localId: string, de: DeQueEs): Promise<void> {
  const filas = await contexto.sql<{ bien: boolean }[]>`
    select (${de.elaboracion_id ?? null}::uuid is null or exists (
              select 1 from estook.elaboracion
               where id = ${de.elaboracion_id ?? null}::uuid and local_id = ${localId}::uuid))
       and (${de.plato_id ?? null}::uuid is null or exists (
              select 1 from estook.plato
               where id = ${de.plato_id ?? null}::uuid and local_id = ${localId}::uuid))
       and (${de.producto_id ?? null}::uuid is null or exists (
              select 1 from estook.producto
               where id = ${de.producto_id ?? null}::uuid and local_id = ${localId}::uuid))
       and (${de.lote_id ?? null}::uuid is null or exists (
              select 1 from estook.lote
               where id = ${de.lote_id ?? null}::uuid and local_id = ${localId}::uuid
                 and producto_id is not distinct from ${de.producto_id ?? null}::uuid)) as bien
  `;
  if (filas[0]?.bien !== true) {
    throw new FalloDeAplicacion('no_existe', { porque: 'Eso no es de este local.' });
  }
}

// ── Empezar ──────────────────────────────────────────────────────────────────

export const entradaEmpezarUnProceso = z
  .object({
    /** Lo pone quien lo empieza: sin internet se puede acabar lo que aún no ha subido. */
    id: uuid,
    que: z.enum(PROCESOS_DEL_APPCC),
    nombre,
    ...deQueEs,
    equipo_id: uuid.optional(),
    /** Descongelar: el día que estará. Sin él, mañana. */
    para_el: dia.optional(),
    /** Contra el anisakis: a cuántos grados está el congelador. */
    congelador: z.union([z.literal(-20), z.literal(-35)]).optional(),
  })
  .strict();

type EntradaEmpezarUnProceso = z.infer<typeof entradaEmpezarUnProceso>;

export const empezarUnProceso = comando<
  EntradaEmpezarUnProceso,
  { readonly id: string; readonly hasta: string }
>({
  nombre: 'empezar_un_proceso_del_appcc',
  entrada: entradaEmpezarUnProceso,
  exige: 'accion.apuntar_appcc',
  sinConexion: true,

  async ejecutar(contexto, entrada) {
    const localId = elLocalDeLaSesion(contexto);
    const plan = await elPlanConCocina(contexto, localId);
    await queSeanDeAqui(contexto, localId, entrada);
    const cuando = cuandoSeHizo(contexto, plan);
    const como = COMO_ES_EL_PROCESO[entrada.que];
    if (
      entrada.equipo_id !== undefined &&
      !plan.equipos.some((e) => e.id === entrada.equipo_id && e.hasta === null)
    ) {
      throw new FalloDeAplicacion('no_existe', { porque: 'Ese equipo no es de este local.' });
    }

    let hasta: Date;
    let limite = como.limite;
    if (entrada.que === 'descongelar') {
      const hoy = fechaEnElLocal(cuando.hechoEn, plan.zonaHoraria);
      const manana = cuandoCaduca(cuando.hechoEn, { dias: 1 }, plan.zonaHoraria);
      hasta =
        entrada.para_el === undefined
          ? manana
          : instanteEnElLocal(fechaOperativa(entrada.para_el), '23:59', plan.zonaHoraria);
      if (
        (entrada.para_el !== undefined && entrada.para_el < hoy) ||
        hasta <= cuando.hechoEn ||
        hasta.getTime() - cuando.hechoEn.getTime() > DIAS_COMO_MUCHO_DESCONGELADO * 86_400_000
      ) {
        throw new FalloDeAplicacion('faltan_datos', {
          campos: ['para_el'],
          porque: 'Pon un día de hoy a una semana.',
        });
      }
    } else {
      const congelador =
        CONTRA_EL_ANISAKIS.find((c) => c.grados === entrada.congelador) ?? CONTRA_EL_ANISAKIS[0];
      if (entrada.que === 'anisakis') limite = congelador.grados;
      const minutos = entrada.que === 'anisakis' ? congelador.horas * 60 : (como.minutos ?? 60);
      hasta = new Date(cuando.hechoEn.getTime() + minutos * 60_000);
    }

    await contexto.sql`
      insert into estook.appcc_proceso (
        id, local_id, dia, que, nombre, elaboracion_id, plato_id, producto_id, lote_id, equipo_id,
        limite, hasta, persona_id, empezo_en
      ) values (
        ${entrada.id}::uuid, ${localId}::uuid, ${cuando.dia}::date, ${entrada.que}, ${entrada.nombre},
        ${entrada.elaboracion_id ?? null}::uuid, ${entrada.plato_id ?? null}::uuid,
        ${entrada.producto_id ?? null}::uuid, ${entrada.lote_id ?? null}::uuid,
        ${entrada.equipo_id ?? null}::uuid, ${limite}::numeric, ${hasta.toISOString()}::timestamptz,
        ${contexto.personaId}::uuid, ${cuando.hechoEn.toISOString()}::timestamptz
      )
    `;

    // El aviso, a quien lo empieza: un rato antes de que se pase; contra el anisakis, al cumplirse.
    const avisa =
      entrada.que === 'descongelar'
        ? null
        : new Date(
            hasta.getTime() -
              (entrada.que === 'anisakis' ? 0 : MINUTOS_DE_AVISO_DEL_PROCESO * 60_000),
          );
    if (avisa !== null && avisa > contexto.ahora) {
      await enNombreDelSistema(
        contexto,
        () => contexto.sql`
          insert into estook.al_movil_programado (local_id, persona_id, tipo, clave, cuando)
          values (${localId}::uuid, ${contexto.personaId}::uuid, 'appcc.tiempo', ${entrada.id},
                  ${avisa.toISOString()}::timestamptz)
          on conflict (tipo, clave) do nothing
        `,
      );
    }
    return { id: entrada.id, hasta: hasta.toISOString() };
  },
});

// ── Acabar ───────────────────────────────────────────────────────────────────

export const entradaAcabarElProceso = z
  .object({
    proceso_id: uuid,
    grados: z.number().min(-60).max(150).optional(),
    /** Se empezó por error, o no se llegó a hacer. */
    quitar: z.boolean().optional(),
    problema_id: uuid.optional(),
  })
  .strict();

type EntradaAcabarElProceso = z.infer<typeof entradaAcabarElProceso>;

export const acabarElProceso = comando<
  EntradaAcabarElProceso,
  { readonly como: 'bien' | 'mal' | 'quitado'; readonly problemaId: string | null }
>({
  nombre: 'acabar_el_proceso_del_appcc',
  entrada: entradaAcabarElProceso,
  exige: 'accion.apuntar_appcc',
  sinConexion: true,

  async ejecutar(contexto, entrada) {
    const localId = elLocalDeLaSesion(contexto);
    const organizacionId = laOrganizacionDeLaSesion(contexto);
    const plan = await elPlanConCocina(contexto, localId);
    const cuando = cuandoSeHizo(contexto, plan);
    // Dos personas midiendo lo mismo a la vez: vale la primera.
    await contexto.sql`select pg_advisory_xact_lock(hashtext(${`appcc-proceso:${entrada.proceso_id}`}))`;
    const filas = await contexto.sql<
      {
        que: ProcesoDelAppcc;
        nombre: string;
        limite: string | null;
        hasta: string;
        acabado: boolean;
      }[]
    >`
      select p.que, p.nombre, p.limite::text as limite,
             to_char(p.hasta at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as hasta,
             exists (select 1 from estook.appcc_proceso_fin f where f.proceso_id = p.id) as acabado
        from estook.appcc_proceso p
       where p.id = ${entrada.proceso_id}::uuid and p.local_id = ${localId}::uuid
    `;
    const proceso = filas[0];
    if (proceso === undefined) {
      throw new FalloDeAplicacion('no_existe', { porque: 'Eso no está en marcha en este local.' });
    }
    if (proceso.acabado) {
      throw new FalloDeAplicacion('ya_hecho', { porque: 'Eso ya está acabado.' });
    }
    const limite = proceso.limite === null ? null : Number(proceso.limite);
    const grados = entrada.grados === undefined ? null : Number(entrada.grados.toFixed(1));
    const mide = COMO_ES_EL_PROCESO[proceso.que].tieneQue !== null;
    if (entrada.quitar !== true && mide && grados === null) {
      throw new FalloDeAplicacion('faltan_datos', {
        campos: ['grados'],
        porque: 'Falta la temperatura.',
      });
    }
    const sale =
      entrada.quitar === true
        ? 'quitado'
        : comoAcabaElProceso(
            { que: proceso.que, limite, hasta: new Date(proceso.hasta) },
            grados,
            cuando.hechoEn,
          );
    if (sale === 'sigue') {
      throw new FalloDeAplicacion('faltan_datos', {
        porque:
          proceso.que === 'anisakis'
            ? 'Todavía no lleva su tiempo en el congelador.'
            : proceso.que === 'enfriar'
              ? 'Todavía no ha bajado de 10 °C, y le queda tiempo.'
              : 'Todavía no ha llegado a 74 °C, y le queda tiempo.',
      });
    }
    await contexto.sql`
      insert into estook.appcc_proceso_fin (proceso_id, local_id, como, grados, persona_id, hecho_en)
      values (${entrada.proceso_id}::uuid, ${localId}::uuid, ${sale}, ${grados}::numeric,
              ${contexto.personaId}::uuid, ${cuando.hechoEn.toISOString()}::timestamptz)
    `;
    await enNombreDelSistema(
      contexto,
      () => contexto.sql`
        update estook.al_movil_programado set hecho_en = now()
         where tipo = 'appcc.tiempo' and clave = ${entrada.proceso_id} and hecho_en is null
      `,
    );
    let problemaId: string | null = null;
    if (sale === 'mal') {
      problemaId = await abrirProblema(contexto, { organizacionId, localId }, cuando, {
        id: entrada.problema_id ?? crypto.randomUUID(),
        deQue: 'proceso',
        titulo: elProblemaDelProceso(proceso.que, proceso.nombre, grados),
        procesoId: entrada.proceso_id,
        grados,
        limite,
      });
    }
    return { como: sale, problemaId };
  },
});

// ── Etiquetar ────────────────────────────────────────────────────────────────

export const entradaEtiquetar = z
  .object({
    id: uuid,
    tipo: z.enum(TIPOS_DE_ETIQUETA),
    nombre,
    ...deQueEs,
    proceso_id: uuid.optional(),
    codigo: z
      .string()
      .trim()
      .min(1)
      .max(64)
      .regex(/^[^\n\r\t]+$/),
    cantidad: z.string().trim().min(1).max(40).nullable().optional(),
    /** Cuánto dura: días enteros. Con huevo crudo no se dice: 24 horas, por ley. */
    dias: z.number().int().min(0).max(1095).optional(),
    con_huevo_crudo: z.boolean().optional(),
    llego_el: dia.nullable().optional(),
    /** Sin ficha, lo que diga quien etiqueta. */
    alergenos: z.array(z.enum(ALERGENOS)).max(ALERGENOS.length).optional(),
    pegatinas: z.number().int().min(0).max(60),
    /** Es el lote entero: se congela o se descongela también en el Almacén. */
    lote_entero: z.boolean().optional(),
  })
  .strict()
  .refine((e) => e.con_huevo_crudo === true || e.dias !== undefined, {
    message: 'Falta decir cuánto dura.',
    path: ['dias'],
  });

type EntradaEtiquetar = z.infer<typeof entradaEtiquetar>;

/** Lo que lleva, y de qué: lo dice la ficha del plato o de la elaboración, o el producto. */
function loQueLleva(
  libro: ElLibro,
  e: DeQueEs & { readonly alergenos?: readonly string[] | undefined },
  delPlato: readonly string[],
): { readonly alergenos: readonly string[]; readonly productos: readonly string[] } {
  const producto = e.producto_id === undefined ? undefined : libro.productos.get(e.producto_id);
  if (producto !== undefined) {
    return { alergenos: enSuOrden(producto.alergenos.filter(esAlergeno)), productos: [] };
  }
  const receta =
    e.elaboracion_id !== undefined
      ? libro.recetaDeLaElaboracion.get(e.elaboracion_id)
      : e.plato_id !== undefined
        ? libro.recetaDelPlato.get(e.plato_id)
        : undefined;
  const lineas: readonly LineaDelEscandallo[] = receta?.lineas ?? [];
  return {
    alergenos: enSuOrden(
      [
        ...alergenosDeLaReceta(lineas, libro.libro),
        ...delPlato,
        // Lo que añade quien etiqueta se suma: nunca quita lo que dice la ficha.
        ...(e.alergenos ?? []),
      ].filter(esAlergeno),
    ),
    productos: losProductosDeLaReceta(lineas, libro.libro).map((p) => p.id),
  };
}

export interface PorDondeSale {
  readonly id: string;
  readonly nombre: string;
  readonly deQue: 'pegatinas' | 'tickets';
}

/** La de pegatinas; sin ella, la que ya imprime las comandas; y si no, la de la caja. */
export async function laImpresoraDeEtiquetas(
  contexto: Contexto,
  localId: string,
): Promise<(PorDondeSale & { readonly como: unknown }) | null> {
  const filas = await contexto.sql<
    { id: string; nombre: string; imprime: string; como: unknown }[]
  >`
    select id::text as id, nombre, to_json(imprime)::text as imprime, como
      from estook.impresora
     where local_id = ${localId}::uuid and retirada_en is null and imprime <> '{}'
     order by case when 'etiquetas' = any (imprime) then 0 when 'cocina' = any (imprime) then 1
                   when 'barra' = any (imprime) then 2 else 3 end, creada_en
     limit 1
  `;
  const fila = filas[0];
  if (fila === undefined) return null;
  const pegatinas = leerElComo(fila.como).pegatina !== undefined;
  return {
    id: fila.id,
    nombre: fila.nombre,
    deQue: pegatinas ? 'pegatinas' : 'tickets',
    como: fila.como,
  };
}

async function imprimirLaEtiqueta(
  contexto: Contexto,
  localId: string,
  plan: ElPlan,
  etiqueta: UnaEtiqueta,
  cuantas: number,
): Promise<PorDondeSale | null> {
  const impresora = cuantas === 0 ? null : await laImpresoraDeEtiquetas(contexto, localId);
  if (impresora === null) return null;
  const locales = await contexto.sql<{ nombre: string }[]>`
    select nombre from estook.local where id = ${localId}::uuid
  `;
  const escrita = laEtiquetaEscrita(
    {
      tipo: etiqueta.tipo,
      nombre: etiqueta.nombre,
      local: locales[0]?.nombre ?? '',
      hechoEn: new Date(etiqueta.hechoEn),
      caducaEn: new Date(etiqueta.caducaEn),
      conHora: etiqueta.conHora,
      llegoEl: etiqueta.llegoEl === null ? null : fechaOperativa(etiqueta.llegoEl),
      quien: etiqueta.quien ?? '',
      alergenos: etiqueta.alergenos,
      codigo: etiqueta.codigo,
      limite: etiqueta.limite,
    },
    plan.zonaHoraria,
  );
  const como = leerElComo(impresora.como);
  const tamano = como.pegatina ?? TAMANOS_DE_PEGATINA[0];
  const papel =
    impresora.deQue === 'pegatinas' && tamano !== undefined
      ? lasPegatinasEnPapel({ escrita, ...tamano, cuantas })
      : laEtiquetaEnPapel(escrita, cuantas);
  // Una de pegatinas sin su tamaño no sabe sacar un ticket: no se le manda.
  if (
    impresora.deQue === 'tickets' &&
    (IDIOMAS_DE_PEGATINAS as readonly string[]).includes(como.idioma)
  ) {
    return null;
  }
  await dejarEnLaCola(contexto, localId, impresora.id, 'etiqueta', papel, null);
  return { id: impresora.id, nombre: impresora.nombre, deQue: impresora.deQue };
}

export interface SalidaEtiquetar {
  readonly id: string;
  /** Nulo: no hay impresora, o se pidieron cero. Se copia a mano o se imprime desde el ordenador. */
  readonly salePor: PorDondeSale | null;
}

export const etiquetar = comando<EntradaEtiquetar, SalidaEtiquetar>({
  nombre: 'etiquetar_en_el_appcc',
  entrada: entradaEtiquetar,
  exige: 'accion.apuntar_appcc',
  sinConexion: true,

  async ejecutar(contexto, entrada) {
    const localId = elLocalDeLaSesion(contexto);
    const plan = await elPlanConCocina(contexto, localId);
    await queSeanDeAqui(contexto, localId, entrada);
    const cuando = cuandoSeHizo(contexto, plan);
    const conHuevo = entrada.tipo === 'elaborado' && entrada.con_huevo_crudo === true;
    // La muestra se guarda siete días como poco: lo dice la ley, no quien la guarda.
    const dias =
      entrada.tipo === 'muestra'
        ? Math.max(DIAS_DE_LA_MUESTRA, entrada.dias ?? 0)
        : (entrada.dias ?? 0);
    if (entrada.tipo === 'descongelado' && dias > DIAS_COMO_MUCHO_DESCONGELADO) {
      throw new FalloDeAplicacion('faltan_datos', {
        campos: ['dias'],
        porque: 'Lo descongelado se gasta pronto: una semana como mucho.',
      });
    }
    const caduca = cuandoCaduca(
      cuando.hechoEn,
      conHuevo ? { horas: HORAS_CON_HUEVO_CRUDO } : { dias },
      plan.zonaHoraria,
    );
    if (entrada.proceso_id !== undefined) {
      const suyo = await contexto.sql<{ hay: boolean }[]>`
        select exists (select 1 from estook.appcc_proceso
                        where id = ${entrada.proceso_id}::uuid and local_id = ${localId}::uuid) as hay
      `;
      if (suyo[0]?.hay !== true) throw new FalloDeAplicacion('no_existe');
    }

    const libro = await elLibroDelLocal(contexto, localId, false);
    const delPlato =
      entrada.plato_id === undefined
        ? []
        : ((
            await contexto.sql<{ alergenos: string[] }[]>`
              select alergenos from estook.plato where id = ${entrada.plato_id}::uuid
            `
          )[0]?.alergenos ?? []);
    const lleva = loQueLleva(libro, entrada, delPlato);
    const limite = conHuevo ? GRADOS_CON_HUEVO_CRUDO : entrada.tipo === 'muestra' ? 4 : null;

    await contexto.sql`
      insert into estook.appcc_etiqueta (
        id, local_id, dia, tipo, nombre, elaboracion_id, plato_id, producto_id, lote_id, proceso_id,
        codigo, cantidad, alergenos, limite, llego_el, hecho_en, caduca_en, con_hora, pegatinas,
        persona_id
      ) values (
        ${entrada.id}::uuid, ${localId}::uuid, ${cuando.dia}::date, ${entrada.tipo}, ${entrada.nombre},
        ${entrada.elaboracion_id ?? null}::uuid, ${entrada.plato_id ?? null}::uuid,
        ${entrada.producto_id ?? null}::uuid, ${entrada.lote_id ?? null}::uuid,
        ${entrada.proceso_id ?? null}::uuid, ${entrada.codigo}, ${entrada.cantidad ?? null},
        ${comoLista(lleva.alergenos)}::text::text[], ${limite}::numeric,
        ${entrada.llego_el ?? null}::date, ${cuando.hechoEn.toISOString()}::timestamptz,
        ${caduca.toISOString()}::timestamptz, ${conHuevo}, ${entrada.pegatinas},
        ${contexto.personaId}::uuid
      )
    `;

    // De qué se hizo: los lotes que había de lo que lleva. El de un producto, el suyo.
    if (entrada.lote_id !== undefined && entrada.producto_id !== undefined) {
      await contexto.sql`
        insert into estook.appcc_etiqueta_lote (etiqueta_id, local_id, producto_id, lote_id)
        values (${entrada.id}::uuid, ${localId}::uuid, ${entrada.producto_id}::uuid,
                ${entrada.lote_id}::uuid)
      `;
    } else if (lleva.productos.length > 0) {
      await contexto.sql`
        insert into estook.appcc_etiqueta_lote (etiqueta_id, local_id, producto_id, lote_id)
        select ${entrada.id}::uuid, l.local_id, l.producto_id, l.id
          from estook.lote l
         where l.local_id = ${localId}::uuid
           and l.producto_id = any (${comoLista(lleva.productos)}::text::uuid[])
           and l.retirado_en is null and l.congelado_el is null
           and (l.queda is null or l.queda > 0) and l.recibido_el <= ${cuando.dia}::date
      `;
    }

    await congelarEnElAlmacen(contexto, localId, entrada, caduca, plan);

    const [etiqueta] = await lasEtiquetas(contexto, localId, plan, { id: entrada.id });
    // Lo que sube tarde ya no se imprime: quien lo hizo lo copió a mano.
    const aTiempo = (contexto.hechoHaceMs ?? 0) < 10 * 60_000;
    const salePor =
      etiqueta === undefined || !aTiempo
        ? null
        : await imprimirLaEtiqueta(contexto, localId, plan, etiqueta, entrada.pegatinas);
    return { id: entrada.id, salePor };
  },
});

/** El lote entero que se congela o se descongela lo dice también en el Almacén, si quien etiqueta lo lleva. */
async function congelarEnElAlmacen(
  contexto: Contexto,
  localId: string,
  e: EntradaEtiquetar,
  caduca: Date,
  plan: ElPlan,
): Promise<void> {
  if (e.lote_entero !== true || e.lote_id === undefined || e.producto_id === undefined) return;
  if (e.tipo !== 'congelado' && e.tipo !== 'descongelado') return;
  const filas = await contexto.sql<{ puede: boolean; congelado: boolean }[]>`
    select estook.puede_editar('app.almacen', ${localId}::uuid) as puede,
           congelado_el is not null as congelado
      from estook.lote where id = ${e.lote_id}::uuid and retirado_en is null
  `;
  const lote = filas[0];
  if (lote?.puede !== true || lote.congelado === (e.tipo === 'congelado')) return;
  if (e.tipo === 'congelado') {
    await congelar.ejecutar(contexto, { producto_id: e.producto_id, lote_id: e.lote_id });
  } else {
    await descongelar.ejecutar(contexto, {
      lote_id: e.lote_id,
      caduca_el: fechaEnElLocal(caduca, plan.zonaHoraria),
    });
  }
}

export const volverAImprimirLaEtiqueta = comando<
  { etiqueta_id: string; pegatinas: number },
  { readonly salePor: PorDondeSale | null }
>({
  nombre: 'volver_a_imprimir_la_etiqueta',
  entrada: z.object({ etiqueta_id: uuid, pegatinas: z.number().int().min(1).max(60) }).strict(),
  exige: 'accion.apuntar_appcc',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDeLaSesion(contexto);
    const plan = await elPlanConCocina(contexto, localId);
    const [etiqueta] = await lasEtiquetas(contexto, localId, plan, { id: entrada.etiqueta_id });
    if (etiqueta === undefined) throw new FalloDeAplicacion('no_existe');
    return {
      salePor: await imprimirLaEtiqueta(contexto, localId, plan, etiqueta, entrada.pegatinas),
    };
  },
});

// ── Los alérgenos, revisados ─────────────────────────────────────────────────

export const entradaRevisarLosAlergenos = z
  .object({
    platos: z
      .array(
        z
          .object({
            plato_id: uuid,
            /** Las trazas son voluntarias: solo las pone quien sabe que puede haberlas. */
            trazas: z.array(z.enum(ALERGENOS)).max(ALERGENOS.length),
          })
          .strict(),
      )
      .min(1)
      .max(600),
  })
  .strict();

type EntradaRevisarLosAlergenos = z.infer<typeof entradaRevisarLosAlergenos>;

export const revisarLosAlergenos = comando<
  EntradaRevisarLosAlergenos,
  { readonly revisados: number }
>({
  nombre: 'revisar_los_alergenos',
  entrada: entradaRevisarLosAlergenos,
  exige: 'accion.llevar_appcc',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDeLaSesion(contexto);
    await elPlanConCocina(contexto, localId);
    const platos = new Map(
      (await losAlergenosDeLosPlatos(contexto, localId)).map((p) => [p.id, p] as const),
    );
    for (const p of entrada.platos) {
      const plato = platos.get(p.plato_id);
      if (plato === undefined) {
        throw new FalloDeAplicacion('no_existe', { porque: 'Ese plato ya no está en la carta.' });
      }
      // Lo que lleva no es una traza: si se marcó de más, se queda con que lo lleva.
      const trazas = enSuOrden(p.trazas.filter((t) => !plato.alergenos.includes(t)));
      await contexto.sql`
        insert into estook.appcc_plato_revisado (
          local_id, plato_id, alergenos, trazas, lleva, persona_id, revisado_en
        ) values (
          ${localId}::uuid, ${p.plato_id}::uuid, ${comoLista(plato.alergenos)}::text::text[],
          ${comoLista(trazas)}::text::text[], ${JSON.stringify(plato.lleva)}::text::jsonb,
          ${contexto.personaId}::uuid, ${contexto.ahora.toISOString()}::timestamptz
        )
      `;
    }
    // **Revisado y sin ninguno es «No lleva ninguno»** (0275): ya lo ha dicho alguien, y la carta no lo vuelve a
    // preguntar. Como el sistema, porque quien lleva el APPCC puede no editar la carta, y solo de este local.
    const sinNinguno = entrada.platos
      .map((p) => p.plato_id)
      .filter((id) => platos.get(id)?.alergenos.length === 0);
    if (sinNinguno.length > 0 && (await hayPuertasEnLaBase(contexto))) {
      await enNombreDelSistema(
        contexto,
        () => contexto.sql`
          update estook.plato set sin_alergenos = true
           where local_id = ${localId}::uuid and id = any (${sinNinguno}::uuid[])
             and cardinality(alergenos) = 0 and not sin_alergenos
        `,
      );
    }
    return { revisados: entrada.platos.length };
  },
});
