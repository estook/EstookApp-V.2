import { z } from 'zod';
import {
  cantidad,
  conUnidad,
  INSTRUCCIONES_DEL_APPCC,
  losPeligros,
  loQueHaCambiadoEnElPlan,
  loQuePasaAHacer,
  PAPELES_DEL_APPCC,
  PASOS_DE_LA_RETIRADA,
  PELIGROS_DEL_APPCC,
  QUIEN_AVISA_DE_LA_RETIRADA,
  sinAcentos,
  type InstruccionDelAppcc,
  type PapelDelAppcc,
  type PasoDeLaRetirada,
} from '@estook/dominio';
import {
  claveDelPapelDelAppcc,
  TIPOS_DEL_PAPEL_DEL_APPCC,
  TOPE_DEL_PAPEL_DEL_APPCC,
} from '../../infraestructura/almacen.ts';
import { elProductoBloqueado, loQueHay } from '../almacen.ts';
import { elLocalDeLaSesion, laOrganizacionDeLaSesion } from '../alta.ts';
import { elDiaDeHoy } from '../appcc-cocina.ts';
import {
  haySanidad,
  loAprobado,
  loQueSabe,
  type NoLleva,
  type LoQueSeSabiaAlRetirar,
} from '../appcc-sanidad.ts';
import { elPlanOFallo, soloQuienApunta } from '../appcc.ts';
import { comando, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import { decodificar, esDeVerdadDeEseTipo } from '../ficheros.ts';
import { elFogonDeLaSesion, leerElJson, pedirAFogon, type LoQueQueda } from '../fogon.ts';
import {
  elDiaDelPapel,
  FORMA_DEL_PAPEL,
  papelCopiado,
  REGLAS_DEL_PAPEL,
  TOKENS_DEL_PAPEL,
} from '../leer-papel.ts';
import { comoLista } from '../listas.ts';
import { elLoteEntero, elRepasoDe, laRetiradaOFallo } from '../consultas/appcc-sanidad.ts';
import { marcarAgotado } from './agotados.ts';
import { foto, laFoto, noLoHaLeido } from './fogon-lee.ts';
import { apuntarUnaMerma } from './merma.ts';
import { devolverAlProveedor } from './recibir.ts';

/**
 * Lo que se guarda del APPCC para Sanidad (0239): los papeles, lo leído, los cambios del plan, el repaso del
 * mes y la retirada de un producto.
 */

const uuid = z.string().uuid();
const elDia = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'El día se escribe así: 2026-12-04.');

async function queYaEste(contexto: Contexto): Promise<void> {
  if (!(await haySanidad(contexto))) {
    throw new FalloDeAplicacion('fallo_nuestro', {
      porque: 'Esto se está preparando en este local. Prueba dentro de un rato.',
    });
  }
}

// ── Los papeles ──────────────────────────────────────────────────────────────

export const entradaGuardarPapelDelAppcc = z
  .object({
    /** Lo pone quien lo guarda, para que dos toques no dejen dos. */
    id: uuid,
    que: z.enum(PAPELES_DEL_APPCC),
    persona_id: uuid.nullable().optional(),
    de: z.string().trim().min(1).max(120).nullable().optional(),
    fecha: elDia,
    caduca_el: elDia.nullable().optional(),
    detalle: z.string().trim().min(1).max(200).nullable().optional(),
    fichero: z
      .object({
        tipo: z.enum(['application/pdf', 'image/jpeg', 'image/png', 'image/webp']),
        base64: z.string().min(16).max(14_000_000),
      })
      .strict()
      .nullable()
      .optional(),
  })
  .strict()
  .refine((e) => ['formacion', 'formacion_appcc'].includes(e.que) === (e.persona_id != null), {
    message: 'La formación es de una persona, y lo demás es del local.',
    path: ['persona_id'],
  })
  .refine((e) => e.caduca_el == null || e.caduca_el >= e.fecha, {
    message: 'La fecha de caducidad es anterior a la del papel.',
    path: ['caduca_el'],
  });

type EntradaGuardarPapelDelAppcc = z.infer<typeof entradaGuardarPapelDelAppcc>;

export const guardarPapelDelAppcc = comando<EntradaGuardarPapelDelAppcc, { readonly id: string }>({
  nombre: 'guardar_papel_del_appcc',
  entrada: entradaGuardarPapelDelAppcc,
  exige: 'accion.llevar_appcc',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDeLaSesion(contexto);
    await queYaEste(contexto);
    const plan = await elPlanOFallo(contexto, localId);
    if (entrada.fecha > elDiaDeHoy(contexto, plan)) {
      throw new FalloDeAplicacion('faltan_datos', {
        campos: ['fecha'],
        porque: 'Esa fecha todavía no ha llegado. Mira la del papel.',
      });
    }
    if (entrada.persona_id != null) {
      const trabaja = await contexto.sql<{ si: boolean }[]>`
        select exists (select 1 from estook.appcc_el_equipo(${localId}::uuid) e
                        where e.persona_id = ${entrada.persona_id}::uuid) as si
      `;
      if (trabaja[0]?.si !== true) {
        throw new FalloDeAplicacion('no_existe', {
          porque: 'Esa persona no trabaja en este local.',
        });
      }
    }
    const fichero = entrada.fichero ?? null;
    let clave: string | null = null;
    let bytes: Uint8Array | null = null;
    if (fichero !== null) {
      bytes = decodificar(fichero.base64, 'fichero');
      const extension = TIPOS_DEL_PAPEL_DEL_APPCC[fichero.tipo];
      if (extension === undefined || !esDeVerdadDeEseTipo(bytes, fichero.tipo)) {
        throw new FalloDeAplicacion('faltan_datos', {
          campos: ['fichero'],
          porque: 'Eso no es un PDF ni una foto.',
        });
      }
      if (bytes.byteLength > TOPE_DEL_PAPEL_DEL_APPCC) {
        throw new FalloDeAplicacion('faltan_datos', {
          campos: ['fichero'],
          porque: 'Ese fichero pesa más de 10 MB. Prueba con una foto.',
        });
      }
      if (contexto.almacen === null) {
        throw new FalloDeAplicacion('fallo_nuestro', {
          porque: 'Ahora mismo no se pueden guardar ficheros. Vuelve a intentarlo en un rato.',
        });
      }
      clave = claveDelPapelDelAppcc(localId, entrada.id, extension);
    }
    // La fila antes que el fichero: si la base no lo admite, no queda nada suelto en el almacén.
    await contexto.sql`
      insert into estook.appcc_papel (
        id, local_id, que, persona_id, de, fecha, caduca_el, detalle, clave, tipo, puesto_por, puesto_en
      ) values (
        ${entrada.id}::uuid, ${localId}::uuid, ${entrada.que}, ${entrada.persona_id ?? null}::uuid,
        ${entrada.de ?? null}, ${entrada.fecha}::date, ${entrada.caduca_el ?? null}::date,
        ${entrada.detalle ?? null}, ${clave}, ${fichero?.tipo ?? null}, ${contexto.personaId}::uuid,
        ${contexto.ahora.toISOString()}::timestamptz
      )
    `;
    if (clave !== null && bytes !== null && fichero !== null) {
      await contexto.almacen?.guardar(clave, bytes, fichero.tipo);
    }
    return { id: entrada.id };
  },
});

export const entradaQuitarPapelDelAppcc = z.object({ papel_id: uuid }).strict();

/** Se quita de la lista y queda quién lo quitó. El fichero no se borra. */
export const quitarPapelDelAppcc = comando<{ papel_id: string }, { readonly quitado: true }>({
  nombre: 'quitar_papel_del_appcc',
  entrada: entradaQuitarPapelDelAppcc,
  exige: 'accion.llevar_appcc',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDeLaSesion(contexto);
    await queYaEste(contexto);
    const quitados = await contexto.sql<{ id: string }[]>`
      update estook.appcc_papel
         set quitado_por = ${contexto.personaId}::uuid,
             quitado_en = ${contexto.ahora.toISOString()}::timestamptz
       where id = ${entrada.papel_id}::uuid and local_id = ${localId}::uuid and quitado_en is null
       returning id::text as id
    `;
    if (quitados.length === 0) {
      throw new FalloDeAplicacion('no_existe', { porque: 'Ese papel ya no está.' });
    }
    return { quitado: true };
  },
});

export interface PapelLeido {
  readonly que: PapelDelAppcc;
  readonly de: string | null;
  readonly fecha: string | null;
  readonly caducaEl: string | null;
  readonly detalle: string | null;
  /** De quién es la formación, si su nombre es el de alguien del equipo. */
  readonly personaId: string | null;
  readonly persona: string | null;
  readonly queda: LoQueQueda;
}

export const entradaLeerPapelDelAppcc = z.object({ fotos: z.array(foto).min(1).max(2) }).strict();

type EntradaLeerPapelDelAppcc = z.infer<typeof entradaLeerPapelDelAppcc>;

/** Fogón dice qué papel es. **No guarda nada**: la pantalla lo enseña y una persona dice si es correcto. */
export const leerPapelDelAppccConFogon = comando<EntradaLeerPapelDelAppcc, PapelLeido>({
  nombre: 'leer_papel_del_appcc_con_fogon',
  entrada: entradaLeerPapelDelAppcc,
  exige: 'accion.llevar_appcc',

  async ejecutar(contexto, entrada) {
    // Sin la 0202 la base no apunta esta lectura: mejor decirlo que gastar y fallar.
    await queYaEste(contexto);
    const localId = elLocalDeLaSesion(contexto);
    const fogon = await elFogonDeLaSesion(contexto);
    const contesta = await pedirAFogon(
      contexto,
      fogon,
      'leer_papel',
      {
        reglas: REGLAS_DEL_PAPEL,
        resumen: '',
        mensajes: [{ rol: 'user', texto: '¿Qué papel es? Copia lo que se pide.' }],
        hastaTokens: TOKENS_DEL_PAPEL,
        forma: FORMA_DEL_PAPEL,
        fotos: entrada.fotos.map(laFoto),
      },
      {
        donde: 'servicio/appcc',
        // Sin nombres: el registro de Fogón se lee en la administración.
        pregunta: 'Un papel del APPCC',
        sello: { localId: fogon.localId, hojas: entrada.fotos.length },
      },
    );
    const copiado = papelCopiado.safeParse(leerElJson(contesta.texto));
    if (!copiado.success) noLoHaLeido('este papel');
    const p = copiado.data;
    const oNada = (texto: string, tope: number) => texto.trim().slice(0, tope) || null;
    const fecha = elDiaDelPapel(p.fecha);
    const caduca = elDiaDelPapel(p.caduca);
    const deUnaPersona = p.que === 'formacion' || p.que === 'formacion_appcc';
    const equipo = deUnaPersona
      ? await contexto.sql<{ persona_id: string; nombre: string }[]>`
          select persona_id::text as persona_id, nombre from estook.appcc_el_equipo(${localId}::uuid)
        `
      : [];
    // Con el nombre de Estook entero dentro del papel, y si solo encaja una persona.
    const enElPapel = new Set(
      sinAcentos(p.persona)
        .toLowerCase()
        .split(/[^a-zñ]+/),
    );
    const encajan = equipo.filter((e) =>
      sinAcentos(e.nombre)
        .toLowerCase()
        .split(/[^a-zñ]+/)
        .filter((t) => t.length > 1)
        .every((t) => enElPapel.has(t)),
    );
    const suya = encajan.length === 1 ? encajan[0] : undefined;
    return {
      que: p.que,
      de: oNada(p.de, 120),
      fecha,
      caducaEl: caduca !== null && (fecha === null || caduca >= fecha) ? caduca : null,
      detalle: oNada(p.detalle, 200),
      personaId: suya?.persona_id ?? null,
      persona: deUnaPersona ? oNada(p.persona, 120) : null,
      queda: contesta.queda,
    };
  },
});

// ── Las instrucciones ────────────────────────────────────────────────────────

export const entradaHeLeidoLaInstruccion = z
  .object({ instruccion: z.enum(INSTRUCCIONES_DEL_APPCC) })
  .strict();

export const heLeidoLaInstruccion = comando<
  { instruccion: InstruccionDelAppcc },
  { readonly leida: true }
>({
  nombre: 'he_leido_la_instruccion',
  entrada: entradaHeLeidoLaInstruccion,
  exige: 'accion.apuntar_appcc',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDeLaSesion(contexto);
    await soloQuienApunta(contexto, localId);
    await queYaEste(contexto);
    await contexto.sql`
      insert into estook.appcc_leido (local_id, persona_id, instruccion, leido_en)
      values (${localId}::uuid, ${contexto.personaId}::uuid, ${entrada.instruccion},
              ${contexto.ahora.toISOString()}::timestamptz)
      on conflict do nothing
    `;
    return { leida: true };
  },
});

// ── Los cambios del plan ─────────────────────────────────────────────────────

export const entradaAprobarLosCambios = z
  .object({
    /** La que se estaba mirando: si alguien ha aprobado otra entretanto, se vuelve a mirar. */
    version: z.number().int().min(1),
    /** «El tartar de tomate no lleva pescado». */
    no_llevan: z
      .array(
        z
          .object({
            plato: z.string().trim().min(1).max(200),
            peligro: z.enum(PELIGROS_DEL_APPCC),
          })
          .strict(),
      )
      .max(200)
      .optional(),
  })
  .strict();

type EntradaAprobarLosCambios = z.infer<typeof entradaAprobarLosCambios>;

export const aprobarLosCambiosDelAppcc = comando<
  EntradaAprobarLosCambios,
  { readonly version: number }
>({
  nombre: 'aprobar_los_cambios_del_appcc',
  entrada: entradaAprobarLosCambios,
  exige: 'accion.configurar_appcc',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDeLaSesion(contexto);
    const organizacionId = laOrganizacionDeLaSesion(contexto);
    await queYaEste(contexto);
    await contexto.sql`select pg_advisory_xact_lock(hashtext(${`appcc:${localId}`}))`;
    const plan = await elPlanOFallo(contexto, localId);
    if (plan.version !== entrada.version) {
      throw new FalloDeAplicacion('ya_hecho', {
        porque: 'Alguien ha aprobado el plan mientras lo mirabas. Ábrelo otra vez.',
      });
    }
    const aprobado = await loAprobado(contexto, localId);
    const noLlevan: NoLleva[] = [...(aprobado?.noLlevan ?? [])];
    for (const n of entrada.no_llevan ?? []) {
      if (!noLlevan.some((x) => x.plato === n.plato && x.peligro === n.peligro)) noLlevan.push(n);
    }
    const sabe = await loQueSabe(contexto, localId, plan, noLlevan);
    const cambios = loQueHaCambiadoEnElPlan(aprobado?.peligros ?? null, losPeligros(sabe));
    const hace = loQuePasaAHacer(plan.hace, cambios);
    const version = plan.version + 1;
    const ahora = contexto.ahora.toISOString();
    await contexto.sql`
      update estook.appcc_plan
         set hace = ${comoLista(hace)}::text::text[], version = ${version},
             aprobado_por = ${contexto.personaId}::uuid, aprobado_en = ${ahora}::timestamptz
       where local_id = ${localId}::uuid
    `;
    const vivos = <C extends { readonly hasta: string | null }>(cosas: readonly C[]) =>
      cosas.filter((c) => c.hasta === null);
    const contenido = {
      forma: plan.forma,
      apuntaTemperaturas: plan.apuntaTemperaturas,
      hace,
      abreA: plan.abreA,
      cierraA: plan.cierraA,
      noAbreLos: plan.noAbreLos,
      equipos: vivos(plan.equipos),
      zonas: vivos(plan.zonas),
      encargados: plan.encargados,
      freidoras: vivos(plan.freidoras),
      peligros: losPeligros({ ...sabe, hace }),
      noLlevan,
    };
    await contexto.sql`
      insert into estook.appcc_plan_aprobado (local_id, version, contenido, aprobado_por, aprobado_en)
      values (${localId}::uuid, ${version}, ${JSON.stringify(contenido)}::text::jsonb,
              ${contexto.personaId}::uuid, ${ahora}::timestamptz)
    `;
    await contexto.sql`
      select estook.anotar(
        ${organizacionId}::uuid, 'cambiar', 'appcc_plan', ${localId}, ${localId}::uuid,
        ${JSON.stringify({ version: plan.version })}::text::jsonb,
        ${JSON.stringify({ version, platos: cambios.map((c) => c.plato).slice(0, 20) })}::text::jsonb,
        null
      )
    `;
    return { version };
  },
});

// ── El repaso del mes ────────────────────────────────────────────────────────

export const entradaRepasarElMes = z
  .object({ mes: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'El mes se escribe así: 2026-12.') })
  .strict();

export const repasarElMesDelAppcc = comando<{ mes: string }, { readonly repasado: true }>({
  nombre: 'repasar_el_mes_del_appcc',
  entrada: entradaRepasarElMes,
  exige: 'accion.llevar_appcc',

  async ejecutar(contexto, { mes }) {
    const localId = elLocalDeLaSesion(contexto);
    await queYaEste(contexto);
    const plan = await elPlanOFallo(contexto, localId);
    const repaso = await elRepasoDe(contexto, localId, plan, mes);
    if (!repaso.sePuede) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'El mes se repasa en su última semana o cuando ha acabado.',
      });
    }
    const puestos = await contexto.sql<{ mes: string }[]>`
      insert into estook.appcc_repaso (local_id, mes, contenido, persona_id, hecho_en)
      values (${localId}::uuid, ${`${mes}-01`}::date, ${JSON.stringify(repaso)}::text::jsonb,
              ${contexto.personaId}::uuid, ${contexto.ahora.toISOString()}::timestamptz)
      on conflict do nothing
      returning mes::text as mes
    `;
    if (puestos.length === 0) {
      throw new FalloDeAplicacion('ya_hecho', { porque: 'Ese mes ya está repasado.' });
    }
    return { repasado: true };
  },
});

// ── Retirar un producto ──────────────────────────────────────────────────────

export const entradaRetirarUnProducto = z
  .object({
    id: uuid,
    lotes: z.array(uuid).min(1).max(60),
    aviso: z.enum(QUIEN_AVISA_DE_LA_RETIRADA),
  })
  .strict();

type EntradaRetirarUnProducto = z.infer<typeof entradaRetirarUnProducto>;

export const retirarUnProducto = comando<EntradaRetirarUnProducto, { readonly id: string }>({
  nombre: 'retirar_un_producto',
  entrada: entradaRetirarUnProducto,
  exige: 'accion.llevar_appcc',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDeLaSesion(contexto);
    await queYaEste(contexto);
    const plan = await elPlanOFallo(contexto, localId);
    await contexto.sql`select pg_advisory_xact_lock(hashtext(${`appcc-retirada:${localId}`}))`;
    const lote = await elLoteEntero(contexto, localId, plan, entrada.lotes);
    if (lote.retirada !== null) {
      throw new FalloDeAplicacion('ya_hecho', { porque: 'Ese lote ya se está retirando.' });
    }
    const contenido: LoQueSeSabiaAlRetirar = {
      albaran: lote.albaran,
      llegoEn: lote.llegada.dia,
      llego: lote.llegada.cantidad,
      queda: lote.queda,
      unidad: lote.unidad,
      hecho: lote.hecho
        .filter((h) => h.vale)
        .map((h) => (h.cantidad === null ? h.nombre : `${h.cantidad} de ${h.nombre}`)),
      platos: lote.platos.map(({ platoId, nombre, servidos }) => ({ platoId, nombre, servidos })),
      desde: lote.desde,
      hasta: lote.hasta,
    };
    await contexto.sql`
      insert into estook.appcc_retirada (
        id, local_id, dia, producto_id, nombre, codigo, proveedor, aviso, lotes, contenido, abierta_por,
        abierta_en
      ) values (
        ${entrada.id}::uuid, ${localId}::uuid, ${elDiaDeHoy(contexto, plan)}::date,
        ${lote.lotes[0]?.productoId ?? null}::uuid, ${lote.producto.slice(0, 120)}, ${lote.codigo},
        ${lote.proveedor}, ${entrada.aviso}, ${comoLista(entrada.lotes)}::text::uuid[],
        ${JSON.stringify(contenido)}::text::jsonb, ${contexto.personaId}::uuid,
        ${contexto.ahora.toISOString()}::timestamptz
      )
    `;
    return { id: entrada.id };
  },
});

export const entradaPasoDeLaRetirada = z
  .object({
    retirada_id: uuid,
    paso: z.enum(PASOS_DE_LA_RETIRADA),
    como: z.enum(['hecho', 'no_hace_falta', 'devuelto', 'destruido']),
    texto: z.string().trim().min(1).max(400).optional(),
    /** Los que se marcan agotados. Solo al quitarlo de la venta. */
    platos: z.array(uuid).max(200).optional(),
  })
  .strict()
  .refine(
    (e) =>
      e.paso === 'destino' ? e.como !== 'hecho' : e.como === 'hecho' || e.como === 'no_hace_falta',
    { message: 'Así no se acaba ese paso.', path: ['como'] },
  );

type EntradaPasoDeLaRetirada = z.infer<typeof entradaPasoDeLaRetirada>;

export const pasoDeLaRetirada = comando<
  EntradaPasoDeLaRetirada,
  { readonly paso: PasoDeLaRetirada; readonly texto: string | null }
>({
  nombre: 'paso_de_la_retirada',
  entrada: entradaPasoDeLaRetirada,
  exige: 'accion.llevar_appcc',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDeLaSesion(contexto);
    await queYaEste(contexto);
    await contexto.sql`select pg_advisory_xact_lock(hashtext(${`appcc-retirada:${localId}`}))`;
    const retirada = await laRetiradaOFallo(contexto, localId, entrada.retirada_id);
    if (retirada.pasos.some((p) => p.paso === entrada.paso)) {
      throw new FalloDeAplicacion('ya_hecho', { porque: 'Ese paso ya está hecho.' });
    }
    if (entrada.paso === 'expediente' && retirada.pasos.length < PASOS_DE_LA_RETIRADA.length - 1) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'Antes de guardar el expediente hay que acabar los otros pasos.',
      });
    }
    const puede = async (permiso: string) => {
      const filas = await contexto.sql<{ si: boolean }[]>`
        select estook.puede_editar(${permiso}, ${localId}::uuid) as si
      `;
      return filas[0]?.si === true;
    };
    let texto = entrada.texto ?? null;

    if (entrada.paso === 'venta' && entrada.como === 'hecho') {
      const suyos = new Set(retirada.contenido.platos.flatMap((p) => p.platoId ?? []));
      const platos = [...new Set(entrada.platos ?? [])].filter((id) => suyos.has(id));
      if (platos.length > 0) {
        if (!(await puede('accion.marcar_agotado'))) {
          throw new FalloDeAplicacion('sin_permiso', {
            porque: 'No puedes quitar platos de la venta: pídeselo a quien lleva la carta.',
          });
        }
        for (const id of platos) {
          await marcarAgotado.ejecutar(contexto, { plato_id: id, hasta: 'sin_fecha' });
        }
        texto ??= `${String(platos.length)} ${platos.length === 1 ? 'plato' : 'platos'} fuera de la carta`;
      }
    }

    if (entrada.paso === 'apartar' && entrada.como === 'hecho' && texto === null) {
      const { queda, unidad, hecho } = retirada.contenido;
      texto =
        [
          ...(queda === null || queda === 0 ? [] : [conUnidad(cantidad(queda), unidad)]),
          ...hecho,
        ].join(' y ') || null;
      if (texto !== null) texto = `${texto}, con su etiqueta`.slice(0, 400);
    }

    if (entrada.paso === 'destino' && entrada.como !== 'no_hace_falta') {
      const bajado = await sacarloDelAlmacen(contexto, localId, retirada, entrada.como, {
        almacen: await puede('app.almacen'),
        precios: await puede('dato.precio_de_compra'),
      });
      texto ??= bajado;
    }

    await contexto.sql`
      insert into estook.appcc_retirada_paso (
        retirada_id, local_id, paso, como, texto, persona_id, hecho_en
      ) values (
        ${retirada.id}::uuid, ${localId}::uuid, ${entrada.paso}, ${entrada.como}, ${texto},
        ${contexto.personaId}::uuid, ${contexto.ahora.toISOString()}::timestamptz
      )
    `;
    return { paso: entrada.paso, texto };
  },
});

/**
 * Lo que queda de esos lotes sale del Almacén: como devolución al proveedor, o como merma si se destruye. **De
 * esos lotes y no del que antes caduca.** Sin permiso para el Almacén, el paso queda apuntado y se dice.
 */
async function sacarloDelAlmacen(
  contexto: Contexto,
  localId: string,
  retirada: Awaited<ReturnType<typeof laRetiradaOFallo>>,
  como: 'hecho' | 'devuelto' | 'destruido' | 'no_hace_falta',
  puede: { readonly almacen: boolean; readonly precios: boolean },
): Promise<string | null> {
  if (!puede.almacen || (como === 'devuelto' && !puede.precios)) {
    return `${como === 'devuelto' ? 'Devuelto' : 'Destruido'}. Falta bajarlo del Almacén`;
  }
  const lotes = await contexto.sql<
    { id: string; producto_id: string; queda: string | null; proveedor_id: string | null }[]
  >`
    select l.id::text as id, l.producto_id::text as producto_id, l.queda::text as queda,
           (select a.proveedor_id::text from estook.linea_de_albaran la
              join estook.albaran a on a.id = la.albaran_id
             where la.lote_id = l.id order by la.id limit 1) as proveedor_id
      from estook.lote l
     where l.id = any (${comoLista(retirada.lotes)}::text::uuid[]) and l.local_id = ${localId}::uuid
       and l.retirado_en is null
     order by l.id
  `;
  const motivo = `Producto retirado${retirada.codigo === null ? '' : `, lote ${retirada.codigo}`}`;
  let sacado = 0;
  let sinProveedor = false;
  const lineas: { producto_id: string; cantidad: number; lote_id: string; proveedor: string }[] =
    [];
  for (const l of lotes) {
    const producto = await elProductoBloqueado(contexto, l.producto_id);
    const hay = await loQueHay(contexto, producto.id);
    const cuanto = Math.min(
      l.queda === null ? 0 : Number(l.queda),
      Math.max(0, hay.cantidad - lineas.reduce((s, x) => s + x.cantidad, 0)),
    );
    if (cuanto <= 0) continue;
    if (como === 'devuelto') {
      if (l.proveedor_id === null) {
        sinProveedor = true;
        continue;
      }
      lineas.push({
        producto_id: l.producto_id,
        cantidad: cuanto,
        lote_id: l.id,
        proveedor: l.proveedor_id,
      });
    } else {
      await apuntarUnaMerma(contexto, producto, {
        cuanto,
        motivo: 'mal_estado',
        detalle: motivo,
        costeMilesimas: hay.coste,
        origen: 'a_mano',
        loteId: l.id,
      });
    }
    sacado += cuanto;
  }
  for (const proveedor of new Set(lineas.map((l) => l.proveedor))) {
    await devolverAlProveedor.ejecutar(contexto, {
      proveedor_id: proveedor,
      motivo,
      lineas: lineas
        .filter((l) => l.proveedor === proveedor)
        .map((l) => ({ producto_id: l.producto_id, cantidad: l.cantidad, lote_id: l.lote_id })),
    });
  }
  if (sinProveedor) return 'Devuelto. Falta bajarlo del Almacén: no consta quién lo trajo';
  if (sacado === 0) return null;
  const dice = conUnidad(cantidad(sacado), retirada.contenido.unidad);
  return como === 'devuelto'
    ? `${dice} devueltos${retirada.proveedor === null ? '' : ` a ${retirada.proveedor}`}`
    : `${dice} a la basura`;
}
