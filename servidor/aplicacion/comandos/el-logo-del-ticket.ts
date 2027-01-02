import { z } from 'zod';
import {
  elAncho,
  elTicketDelLogoEnPapel,
  porQueNoSaleElLogo,
  leerElComo,
  SITIOS_DEL_LOGO,
  sonPuntosDelLogo,
  TAMANOS_DEL_LOGO,
  type CaminoDeLaImpresora,
  type LaEmpresaEnElPapel,
  type PorQueNoSaleElLogo,
  type PuntosDelLogo,
} from '@estook/dominio';
import { tocarLaCaja } from '../al-segundo.ts';
import { elLocalDeLaSesion, laOrganizacionDeLaSesion } from '../alta.ts';
import { comando, consulta, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import { elLogoGuardado, hayLogoDelTicket, type ElLogoGuardado } from '../el-logo-del-ticket.ts';
import { cuandoEnElLocal, dejarEnLaCola, loDelLocalParaImprimir } from '../impresion.ts';

/**
 * **Ajustes › Datos y marca › Logo en el ticket** (0277, 3; 0280).
 *
 *   el_logo_del_ticket            cómo está puesto, y por qué impresoras no sale
 *   guardar_el_logo_del_ticket    si sale, su tamaño, su sitio y sus puntos
 *   probar_el_logo_del_ticket     un papel de prueba por la impresora de la caja, sin guardarlo
 */

const puntos = z
  .object({ anchoEnBytes: z.number(), alto: z.number(), filas: z.string().max(30_000) })
  .strict()
  .refine((p): p is PuntosDelLogo => sonPuntosDelLogo(p), 'Ese logo no se puede imprimir.');

interface ImpresoraDeTickets {
  readonly id: string;
  readonly nombre: string;
  readonly anchoMm: number;
  /** Nulo si sale. */
  readonly porQueNo: PorQueNoSaleElLogo | null;
}

/** Las que sacan los tickets del local, en el orden en que se eligen. */
async function lasDeLosTickets(
  contexto: Contexto,
  localId: string,
): Promise<readonly ImpresoraDeTickets[]> {
  const filas = await contexto.sql<
    { id: string; nombre: string; ancho_mm: number; camino: CaminoDeLaImpresora; como: unknown }[]
  >`
    select i.id::text as id, i.nombre, i.ancho_mm, i.camino, i.como
      from estook.impresora i
     where i.local_id = ${localId}::uuid and i.retirada_en is null and i.clase = 'impresora'
       and ('caja' = any (i.imprime)
            or exists (select 1 from estook.terminal t
                        where t.imprime_en = i.id and t.retirado_en is null))
     order by not ('caja' = any (i.imprime)), i.creada_en
  `;
  return filas.map((f) => ({
    id: f.id,
    nombre: f.nombre,
    anchoMm: f.ancho_mm,
    porQueNo: porQueNoSaleElLogo(leerElComo(f.como), elAncho(f.ancho_mm), f.camino),
  }));
}

export interface ComoVaElLogoDelTicket extends ElLogoGuardado {
  /** Quién emite, para el ticket de ejemplo. Nulo si el local no factura todavía. */
  readonly empresa: LaEmpresaEnElPapel | null;
  /** El papel de la impresora de la caja: el que se enseña de entrada. */
  readonly papel: 58 | 80;
  readonly hayImpresora: boolean;
  /** Las que sacan el ticket y no el logo, y por qué. */
  readonly sinLogoEn: readonly { readonly nombre: string; readonly porque: PorQueNoSaleElLogo }[];
  /** Las que sí, para decirlo al lado. */
  readonly conLogoEn: readonly string[];
}

export const elLogoDelTicket = consulta<Record<string, never>, ComoVaElLogoDelTicket>({
  nombre: 'el_logo_del_ticket',
  entrada: z.object({}).strict(),
  exige: 'accion.ajustes_del_tpv',
  deEstookTpv: true,

  async ejecutar(contexto) {
    const localId = elLocalDeLaSesion(contexto);
    const guardado = await elLogoGuardado(contexto, localId);
    const impresoras = await lasDeLosTickets(contexto, localId);
    const [empresa] = await contexto.sql<LaEmpresaEnElPapel[]>`
      select coalesce(nullif(btrim(e.nombre_comercial), ''), l.nombre) as local, e.nombre, e.nif,
             e.calle || ' ' || e.numero || ', ' || e.codigo_postal || ' ' || e.municipio as domicilio
        from estook.local l join estook.empresa e on e.id = l.empresa_id
       where l.id = ${localId}::uuid
    `;
    return {
      puesto: guardado?.puesto === true,
      tamano: guardado?.tamano ?? 'mediano',
      sitio: guardado?.sitio ?? 'arriba',
      esElDeAntes: guardado?.esElDeAntes === true,
      hayLogo: guardado?.hayLogo === true,
      yaElegido: guardado?.yaElegido === true,
      empresa: empresa ?? null,
      papel: impresoras[0]?.anchoMm === 58 ? 58 : 80,
      hayImpresora: impresoras.length > 0,
      sinLogoEn: impresoras.flatMap((i) =>
        i.porQueNo === null ? [] : [{ nombre: i.nombre, porque: i.porQueNo }],
      ),
      conLogoEn: impresoras.filter((i) => i.porQueNo === null).map((i) => i.nombre),
    };
  },
});

const ESPERA_A_LA_BASE = 'Todavía no se puede poner. Prueba dentro de un rato.';

export const entradaGuardarElLogoDelTicket = z
  .object({
    puesto: z.boolean(),
    tamano: z.enum(TAMANOS_DEL_LOGO),
    sitio: z.enum(SITIOS_DEL_LOGO),
    para80: puntos.optional(),
    para58: puntos.optional(),
  })
  .strict()
  // Para quitarlo no hacen falta.
  .refine((e) => !e.puesto || (e.para80 !== undefined && e.para58 !== undefined), {
    message: 'Faltan los puntos del logo.',
  });

export const guardarElLogoDelTicket = comando<
  z.infer<typeof entradaGuardarElLogoDelTicket>,
  { guardado: true }
>({
  nombre: 'guardar_el_logo_del_ticket',
  entrada: entradaGuardarElLogoDelTicket,
  exige: 'accion.ajustes_del_tpv',
  deEstookTpv: true,

  async ejecutar(contexto, { puesto, tamano, sitio, para80, para58 }) {
    const localId = elLocalDeLaSesion(contexto);
    if (!(await hayLogoDelTicket(contexto))) {
      throw new FalloDeAplicacion('fallo_nuestro', { porque: ESPERA_A_LA_BASE });
    }
    const [local] = await contexto.sql<{ logo: string | null }[]>`
      select logo_clave as logo from estook.local where id = ${localId}::uuid
    `;
    if (puesto && local?.logo == null) {
      throw new FalloDeAplicacion('faltan_datos', { porque: 'Primero sube tu logo.' });
    }
    await contexto.sql`
      insert into estook.logo_del_ticket (local_id, puesto, tamano, sitio, para_80, para_58, de_logo)
      values (${localId}::uuid, ${puesto}, ${tamano}, ${sitio},
              ${para80 === undefined ? null : JSON.stringify(para80)}::text::jsonb,
              ${para58 === undefined ? null : JSON.stringify(para58)}::text::jsonb, ${local?.logo ?? null})
      on conflict (local_id) do update
         set puesto = excluded.puesto, tamano = excluded.tamano, sitio = excluded.sitio,
             para_80 = excluded.para_80, para_58 = excluded.para_58, de_logo = excluded.de_logo,
             version = gen_random_uuid(), actualizado_en = ${contexto.ahora.toISOString()}::timestamptz
    `;
    await contexto.sql`
      select estook.anotar(
        ${laOrganizacionDeLaSesion(contexto)}::uuid, 'cambiar', 'local', ${localId},
        ${localId}::uuid, null,
        ${JSON.stringify({ logo_en_el_ticket: puesto ? { tamano, sitio } : 'sin_logo' })}::text::jsonb, null
      )
    `;
    await tocarLaCaja(contexto, localId);
    return { guardado: true };
  },
});

export const entradaProbarElLogoDelTicket = z
  .object({ sitio: z.enum(SITIOS_DEL_LOGO), para80: puntos, para58: puntos })
  .strict();

export const probarElLogoDelTicket = comando<
  z.infer<typeof entradaProbarElLogoDelTicket>,
  { impresora: string }
>({
  nombre: 'probar_el_logo_del_ticket',
  entrada: entradaProbarElLogoDelTicket,
  exige: 'accion.ajustes_del_tpv',
  deEstookTpv: true,

  async ejecutar(contexto, logo) {
    const localId = elLocalDeLaSesion(contexto);
    const impresoras = await lasDeLosTickets(contexto, localId);
    if (impresoras.length === 0) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque:
          'Este local no tiene impresora de tickets. Se añade en la caja: Ajustes del TPV › Impresoras y cajón.',
      });
    }
    const impresora = impresoras.find((i) => i.porQueNo === null);
    if (impresora === undefined) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: `Por la impresora «${impresoras[0]?.nombre ?? ''}» no sale el logo.`,
      });
    }
    const local = await loDelLocalParaImprimir(contexto, localId);
    if (local === null) throw new FalloDeAplicacion('local_ajeno');
    await dejarEnLaCola(
      contexto,
      localId,
      impresora.id,
      'prueba',
      elTicketDelLogoEnPapel({
        local: local.nombre,
        cuando: cuandoEnElLocal(contexto.ahora, local.zonaHoraria),
        logo,
      }),
      null,
    );
    return { impresora: impresora.nombre };
  },
});
