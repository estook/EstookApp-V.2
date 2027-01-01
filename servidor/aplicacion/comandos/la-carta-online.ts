import { z } from 'zod';
import {
  DISENOS_DE_LA_CARTA,
  ENTIDADES_TRADUCIDAS,
  LENGUAS_A_TRADUCIR,
  LENGUAS_DE_LA_CARTA,
  TOPE_DE_LO_DE_LLEVAR,
  claveDelTexto,
  laLenguaQueSePropone,
  lasLenguasDe,
  loQueFaltaPorTraducir,
  losAjustesDeSerie,
  type AjustesDeLaCartaOnline,
  type EntidadTraducida,
  type LaCartaOnlineEntera,
  type LenguaDeLaCarta,
  type LenguaTraducida,
} from '@estook/dominio';
import { laOrganizacionDeLaSesion } from '../alta.ts';
import { loQueEnsenaElLocal, siReservaPorInternet } from '../consultas/carta.ts';
import { elLocalDeLaCarta, puedeEditarLaCarta } from '../consultas/mi-carta.ts';
import { comando, consulta, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import { hayPedidosOnlineEnLaBase } from '../el-envase.ts';
import { comoEstaFogon } from '../fogon.ts';
import { traducirLoQueFalta, type LoTraducido } from '../la-carta-traducida.ts';
import {
  LOCAL_SIN_DATOS,
  hayCartaOnlineEnLaBase,
  laCartaEntera,
  lasGuardadas,
  loQueSeTraduce,
  losAjustesDeLaCartaOnline,
  siEstaAbierto,
} from '../la-carta-online.ts';
import { siSePideOnline } from '../la-tienda-online.ts';
import { comoLista } from '../listas.ts';
import { enNombreDelSistema } from '../pago.ts';

/**
 * **Carta › Carta online › Tu QR y tu web** (M12; la 0185, apartado 6; la 0194; la maqueta aprobada el
 * 18-dic).
 *
 *   la_carta_online           lo que eligió el local, la carta entera para la vista previa y sus traducciones
 *   guardar_la_carta_online   el diseño, qué abre el QR, qué se enseña, los botones y Para llevar
 *   corregir_el_ingles        «La carta en inglés», «en catalán»… › Guardar: lo corregido, Fogón ya no lo toca
 *   traducir_la_carta         Fogón traduce lo que falta (también lo hace el reloj, cada hora)
 *
 * El QR y la dirección siguen donde estaban (`mi_local`, `TuCartaYSuQr`); la carta subida, también
 * (`subir_la_carta`, `TuCartaSubida`).
 */

async function anotarEnElLocal(
  contexto: Contexto,
  accion: string,
  localId: string,
  despues: unknown,
): Promise<void> {
  await contexto.sql`
    select estook.anotar(
      ${laOrganizacionDeLaSesion(contexto)}::uuid, ${accion}, 'local', ${localId},
      ${localId}::uuid, null, ${JSON.stringify(despues)}::text::jsonb, null
    )
  `;
}

/** La 0170 en la base; si no, lo que se le dice a quien guarda. */
async function laBaseEstaAlDia(contexto: Contexto): Promise<void> {
  if (!(await hayCartaOnlineEnLaBase(contexto))) {
    throw new FalloDeAplicacion('no_existe', {
      porque: 'La carta online todavía no está abierta en Estook. Prueba dentro de un rato.',
    });
  }
}

async function laDireccionDeLaCarta(contexto: Contexto, localId: string): Promise<string | null> {
  const filas = await contexto.sql<{ direccion: string | null }[]>`
    select direccion_de_la_carta as direccion from estook.local where id = ${localId}::uuid
  `;
  return filas[0]?.direccion ?? null;
}

export async function tieneCartaSubida(contexto: Contexto, localId: string): Promise<boolean> {
  const filas = await contexto.sql<{ paginas: number }[]>`
    select coalesce(array_length(carta_paginas, 1), 0)::int as paginas
      from estook.local where id = ${localId}::uuid
  `;
  return (filas[0]?.paginas ?? 0) > 0;
}

// ═══ La pantalla ══════════════════════════════════════════════════════════════

/** Un texto de la carta con su traducción, para «La carta en catalán», «en inglés»… */
export interface TextoTraducido {
  readonly entidad: EntidadTraducida;
  readonly entidadId: string;
  readonly campo: 'nombre' | 'descripcion';
  readonly es: string;
  /** Lo traducido. Se llama así desde que solo había inglés (0194), y las apps de antes lo leen. */
  readonly en: string | null;
  /** Una persona la dio por buena o la escribió. */
  readonly revisada: boolean;
  /** La escribió una persona: Fogón ya no la toca. */
  readonly corregida: boolean;
}

export interface LaTraduccion {
  readonly textos: readonly TextoTraducido[];
  /** Lo que Fogón todavía no ha traducido (o se cambió después). */
  readonly faltan: number;
}

export interface LaCartaOnlineDelLocal {
  /** La 0170 en la base: sin ella, la pantalla enseña lo de antes. */
  readonly abierta: boolean;
  readonly puedeEditar: boolean;
  readonly ajustes: AjustesDeLaCartaOnline;
  /** La carta entera, para que la vista previa aplique los ajustes mientras se cambian. */
  readonly carta: LaCartaOnlineEntera;
  readonly tieneCartaSubida: boolean;
  readonly ingles: LaTraduccion;
  /** Lo mismo en las demás lenguas que tiene puestas (0266). */
  readonly otras: Readonly<Partial<Record<LenguaTraducida, LaTraduccion>>>;
  /** La lengua que se le propone por dónde está; nula fuera de Cataluña, Baleares, Galicia y el País Vasco. */
  readonly propuesta: LenguaDeLaCarta | null;
  /** Si Fogón puede traducir ahora en este local. */
  readonly fogon: boolean;
}

export const laCartaOnlineDelLocal = consulta<Record<string, never>, LaCartaOnlineDelLocal>({
  nombre: 'la_carta_online',
  entrada: z.object({}).strict(),
  exige: 'app.carta',

  async ejecutar(contexto) {
    const localId = elLocalDeLaCarta(contexto);
    const [abierta, puedeEditar, direccion, subida, fogon] = await Promise.all([
      hayCartaOnlineEnLaBase(contexto),
      puedeEditarLaCarta(contexto, localId),
      laDireccionDeLaCarta(contexto, localId),
      tieneCartaSubida(contexto, localId),
      comoEstaFogon(contexto),
    ]);
    const ensena = direccion === null ? null : await loQueEnsenaElLocal(contexto, direccion);
    const [ajustes, reservar, pedir, abierto] = await Promise.all([
      losAjustesDeLaCartaOnline(contexto, localId, subida),
      direccion === null ? Promise.resolve(null) : siReservaPorInternet(contexto, direccion),
      direccion === null ? Promise.resolve(null) : siSePideOnline(contexto, direccion),
      siEstaAbierto(contexto, localId),
    ]);
    const leida = await laCartaEntera(
      contexto,
      localId,
      {
        ...(ensena?.local ?? LOCAL_SIN_DATOS),
        abierto,
        reservar,
        pedir,
      },
      ensena?.paginas ?? [],
    );
    const { textos, traducciones } = await loQueSeTraduce(contexto, localId, leida);
    const laTraduccionA = (lengua: LenguaTraducida): LaTraduccion => {
      const suyas = traducciones.get(lengua);
      return {
        textos: textos.map((t) => {
          const ya = suyas?.get(claveDelTexto(t));
          return {
            entidad: t.entidad,
            entidadId: t.entidadId,
            campo: t.campo,
            es: t.texto,
            en: ya?.texto ?? null,
            revisada: ya?.aprobada === true,
            corregida: ya !== undefined && !ya.propuesta_por_ia,
          };
        }),
        faltan: loQueFaltaPorTraducir(textos, lasGuardadas(traducciones, lengua)).length,
      };
    };
    const lenguas = lasLenguasDe(ajustes);
    const [donde] = await contexto.sql<{ codigo_postal: string | null }[]>`
      select codigo_postal from estook.local where id = ${localId}::uuid
    `;
    return {
      abierta,
      puedeEditar,
      ajustes,
      carta: leida.entera,
      tieneCartaSubida: subida,
      ingles: laTraduccionA('en'),
      otras: Object.fromEntries(
        LENGUAS_A_TRADUCIR.filter((l) => l !== 'en' && lenguas.includes(l)).map((l) => [
          l,
          laTraduccionA(l),
        ]),
      ),
      propuesta: laLenguaQueSePropone(donde?.codigo_postal ?? null),
      fogon: fogon.habla,
    };
  },
});

// ═══ Guardar ══════════════════════════════════════════════════════════════════

export const centimosDeLlevar = z.number().int().min(0).max(TOPE_DE_LO_DE_LLEVAR).nullable();

export const entradaGuardarLaCartaOnline = z
  .object({
    diseno: z.enum(DISENOS_DE_LA_CARTA),
    abre: z.enum(['estook', 'subida']),
    ocultas: z.array(z.guid()).max(300),
    menu_del_dia: z.boolean(),
    alergenos: z.boolean(),
    agotados: z.boolean(),
    idiomas: z.boolean(),
    boton_reservar: z.boolean(),
    boton_alergenos: z.boolean(),
    boton_llamar: z.boolean(),
    boton_web: z.boolean(),
    para_llevar: z.boolean(),
    envio_centimos: centimosDeLlevar,
    pedido_minimo_centimos: centimosDeLlevar,
    /** En qué idiomas sale, además del castellano (0265). Una app de antes no lo dice. */
    idiomas_elegidos: z.array(z.enum(LENGUAS_DE_LA_CARTA)).max(5).optional(),
  })
  .strict();

export type EntradaGuardarLaCartaOnline = z.infer<typeof entradaGuardarLaCartaOnline>;

export const guardarLaCartaOnline = comando<EntradaGuardarLaCartaOnline, AjustesDeLaCartaOnline>({
  nombre: 'guardar_la_carta_online',
  entrada: entradaGuardarLaCartaOnline,
  exige: 'app.carta',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDeLaCarta(contexto);
    await laBaseEstaAlDia(contexto);
    const subida = await tieneCartaSubida(contexto, localId);
    if (entrada.abre === 'subida' && !subida) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'Todavía no has subido tu carta. Súbela primero, en PDF o en fotos.',
      });
    }
    // Solo las secciones de este local: lo demás no se guarda.
    const deEsteLocal = await contexto.sql<{ id: string }[]>`
      select id::text as id from estook.seccion_de_carta
       where local_id = ${localId}::uuid
         and id = any (${comoLista(entrada.ocultas)}::text::uuid[])
    `;
    const ocultas = deEsteLocal.map((s) => s.id);
    // Como el sistema (0170): el permiso de la carta ya lo ha mirado el despachador.
    await enNombreDelSistema(
      contexto,
      () => contexto.sql`
        insert into estook.carta_online
          (local_id, organizacion_id, diseno, abre, ocultas, menu_del_dia, alergenos, agotados,
           idiomas, boton_reservar, boton_alergenos, boton_llamar, boton_web, para_llevar,
           envio_centimos, pedido_minimo_centimos, actualizado_en, actualizado_por)
        values
          (${localId}::uuid, ${laOrganizacionDeLaSesion(contexto)}::uuid, ${entrada.diseno},
           ${entrada.abre}, ${comoLista(ocultas)}::text::uuid[], ${entrada.menu_del_dia},
           ${entrada.alergenos}, ${entrada.agotados}, ${entrada.idiomas}, ${entrada.boton_reservar},
           ${entrada.boton_alergenos}, ${entrada.boton_llamar}, ${entrada.boton_web},
           ${entrada.para_llevar}, ${entrada.envio_centimos}, ${entrada.pedido_minimo_centimos},
           now(), ${contexto.personaId}::uuid)
        on conflict (local_id) do update set
          diseno = excluded.diseno, abre = excluded.abre, ocultas = excluded.ocultas,
          menu_del_dia = excluded.menu_del_dia, alergenos = excluded.alergenos,
          agotados = excluded.agotados, idiomas = excluded.idiomas,
          boton_reservar = excluded.boton_reservar, boton_alergenos = excluded.boton_alergenos,
          boton_llamar = excluded.boton_llamar, boton_web = excluded.boton_web,
          para_llevar = excluded.para_llevar, envio_centimos = excluded.envio_centimos,
          pedido_minimo_centimos = excluded.pedido_minimo_centimos,
          actualizado_en = now(), actualizado_por = excluded.actualizado_por
      `,
    );
    if (await hayPedidosOnlineEnLaBase(contexto)) {
      // Una app de antes solo sabe del inglés: lo pone o lo quita, y las demás se quedan como estén.
      const [antes] = await enNombreDelSistema(
        contexto,
        () => contexto.sql<{ elegidos: string[] | null }[]>`
          select idiomas_elegidos::text[] as elegidos
            from estook.carta_online where local_id = ${localId}::uuid
        `,
      );
      const pedidos = entrada.idiomas_elegidos ?? [
        ...(antes?.elegidos ?? []).filter((l) => l !== 'en'),
        ...(entrada.idiomas ? ['en'] : []),
      ];
      const elegidos = LENGUAS_A_TRADUCIR.filter((l) => pedidos.includes(l));
      await enNombreDelSistema(
        contexto,
        () => contexto.sql`
          update estook.carta_online
             set idiomas_elegidos = ${comoLista(elegidos)}::text::estook.idioma[],
                 idiomas = ${elegidos.includes('en')}
           where local_id = ${localId}::uuid
        `,
      );
    }
    const guardados = await losAjustesDeLaCartaOnline(contexto, localId, subida);
    await anotarEnElLocal(contexto, 'cambiar_la_carta_online', localId, guardados);
    return guardados;
  },
});

/**
 * **El envío y el pedido mínimo, desde Ajustes › Reparto del TPV** (0257): los mismos, y solo esos dos. El
 * permiso (`accion.ajustes_del_tpv`) lo ha mirado su comando. Lo demás de la carta online se queda como esté:
 * a quien nunca la ha tocado se le guarda la de serie, para que su QR siga abriendo lo que abría.
 */
export async function ponerElEnvioYElMinimo(
  contexto: Contexto,
  localId: string,
  envio: { readonly envioCentimos: number | null; readonly pedidoMinimoCentimos: number | null },
): Promise<void> {
  await laBaseEstaAlDia(contexto);
  const serie = losAjustesDeSerie(await tieneCartaSubida(contexto, localId));
  await enNombreDelSistema(
    contexto,
    () => contexto.sql`
      insert into estook.carta_online
        (local_id, organizacion_id, diseno, abre, envio_centimos, pedido_minimo_centimos,
         actualizado_en, actualizado_por)
      values
        (${localId}::uuid, ${laOrganizacionDeLaSesion(contexto)}::uuid, ${serie.diseno}, ${serie.abre},
         ${envio.envioCentimos}, ${envio.pedidoMinimoCentimos}, now(), ${contexto.personaId}::uuid)
      on conflict (local_id) do update set
        envio_centimos = excluded.envio_centimos,
        pedido_minimo_centimos = excluded.pedido_minimo_centimos,
        actualizado_en = now(), actualizado_por = excluded.actualizado_por
    `,
  );
  await anotarEnElLocal(contexto, 'cambiar_la_carta_online', localId, envio);
}

// ═══ Corregir la traducción ═══════════════════════════════════════════════════

export const entradaCorregirElIngles = z
  .object({
    /** A cuál. Una app de antes no lo dice: el inglés. */
    lengua: z.enum(LENGUAS_A_TRADUCIR).optional(),
    textos: z
      .array(
        z
          .object({
            entidad: z.enum(ENTIDADES_TRADUCIDAS),
            entidad_id: z.guid(),
            campo: z.enum(['nombre', 'descripcion']),
            en: z.string().trim().min(1).max(600),
          })
          .strict(),
      )
      .min(1)
      .max(400),
  })
  .strict();

export type EntradaCorregirElIngles = z.infer<typeof entradaCorregirElIngles>;

/**
 * «La carta en inglés», «en catalán»… › Guardar: **lo que se ve se da por bueno**. Lo que se cambió queda como de una
 * persona y Fogón ya no lo toca; lo que no, queda revisado. Solo textos de la carta de este local.
 */
export const corregirElIngles = comando<EntradaCorregirElIngles, { readonly guardados: number }>({
  nombre: 'corregir_el_ingles',
  entrada: entradaCorregirElIngles,
  exige: 'app.carta',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDeLaCarta(contexto);
    await laBaseEstaAlDia(contexto);
    const lengua = entrada.lengua ?? 'en';
    const { textos, traducciones } = await loQueSeTraduce(
      contexto,
      localId,
      await laCartaEntera(contexto, localId, LOCAL_SIN_DATOS, []),
    );
    const guardadas = traducciones.get(lengua);
    const deLaCarta = new Map(textos.map((t) => [claveDelTexto(t), t]));
    const filas = entrada.textos.flatMap((t) => {
      const clave = claveDelTexto({ entidad: t.entidad, entidadId: t.entidad_id, campo: t.campo });
      const suyo = deLaCarta.get(clave);
      if (suyo === undefined) return [];
      const antes = guardadas?.get(clave);
      // Sin cambiar lo que propuso Fogón, sigue siendo de Fogón (y revisado); cambiado, de una persona.
      const deFogon = antes !== undefined && antes.propuesta_por_ia && antes.texto === t.en;
      return [
        {
          entidad: t.entidad,
          entidad_id: t.entidad_id,
          campo: t.campo,
          texto: t.en,
          del_texto: suyo.texto,
          de_fogon: deFogon,
        },
      ];
    });
    if (filas.length === 0) {
      throw new FalloDeAplicacion('no_existe', {
        porque: 'Esos textos ya no están en tu carta. Vuelve a abrir la lista.',
      });
    }
    await enNombreDelSistema(
      contexto,
      () => contexto.sql`
        insert into estook.traduccion
          (organizacion_id, entidad, entidad_id, campo, idioma, texto, del_texto,
           propuesta_por_ia, aprobada, aprobada_por, aprobada_en)
        select ${laOrganizacionDeLaSesion(contexto)}::uuid, f.entidad, f.entidad_id::uuid, f.campo,
               ${lengua}::estook.idioma, f.texto, f.del_texto, f.de_fogon, true, ${contexto.personaId}::uuid, now()
          from jsonb_to_recordset(${JSON.stringify(filas)}::text::jsonb)
               as f(entidad text, entidad_id text, campo text, texto text, del_texto text,
                    de_fogon boolean)
        on conflict (entidad, entidad_id, campo, idioma) do update
           set texto = excluded.texto, del_texto = excluded.del_texto,
               propuesta_por_ia = excluded.propuesta_por_ia, aprobada = true,
               aprobada_por = excluded.aprobada_por, aprobada_en = excluded.aprobada_en
      `,
    );
    await anotarEnElLocal(contexto, 'corregir_el_ingles', localId, {
      lengua,
      textos: filas.length,
    });
    return { guardados: filas.length };
  },
});

export const traducirLaCarta = comando<Record<string, never>, LoTraducido>({
  nombre: 'traducir_la_carta',
  entrada: z.object({}).strict(),
  exige: 'app.carta',

  async ejecutar(contexto) {
    const localId = elLocalDeLaCarta(contexto);
    await laBaseEstaAlDia(contexto);
    return traducirLoQueFalta(contexto, localId, false);
  },
});
