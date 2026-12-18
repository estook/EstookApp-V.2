import { z } from 'zod';
import {
  TOPES_DE_LOS_MINUTOS_PARA_LA_CUENTA,
  TOPES_DE_LOS_MINUTOS_DE_LA_BEBIDA,
  TOPES_DE_LOS_MINUTOS_DE_ESPERA,
  TOPES_DE_LOS_MINUTOS_PARA_REVISAR,
  TOPES_DE_LOS_MINUTOS_DE_LA_CAMPANA,
  TOPES_DE_LOS_MINUTOS_PARA_MARCHAR,
} from '@estook/dominio';
import { tocarElServicio } from '../al-segundo.ts';
import { vistoElPedidoCancelado } from '../el-almacen-de-las-plataformas.ts';
import { comando, consulta, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import { laBarraDelLocal, laCocinaDelLocal, type SalidaLaCocina } from '../consultas/sala.ts';
import { losMinutosDeLlevar } from '../consultas/para-llevar.ts';
import { apuntarEnLaMesa, elLocalDelServicio, lasCuentas } from '../sala.ts';
import {
  comoSaleLaCocina,
  elAparatoDeLaLlave,
  soloEnLaCaja,
  type AparatoDelTpv,
  type ComoSaleLaCocina,
} from './aparatos.ts';
import { destacharEnElLocal, tacharEnElLocal, type DondeSeTacha } from './cocina.ts';
import { loDelLocalParaImprimir, type DondeSale } from '../impresion.ts';
import { losMinutosDeLaSala } from '../servido.ts';

/**
 * **La pantalla de cocina** (T4 · 1, decisión 0116; Anexo 3.2 y 3.4), **y la de barra** (T4 · 2,
 * 0117): la misma pantalla, con lo que prepara la barra. **No tiene operador**:
 * se vincula una vez y se queda encendida, sin PIN. No tiene sesión: **vale por su llave**,
 * como el aparato para fichar (0068), y la base la reconoce como la pantalla del local, con el
 * permiso de cocinar y ningún otro (0090).
 *
 *   la_pantalla_de_cocina   lo que hay que sacar y lo acabado, sin un importe
 *   tachar_en_la_pantalla   el plato sale (y otro toque, `destachar_en_la_pantalla`, vuelve)
 *   llamar_al_camarero      «Llamar a Lucía»: le sale en su comandero
 *
 * Son comandos, también el de leer: la llave va en el cuerpo, nunca en la dirección. No se
 * recuerdan: el estado de cada plato es la protección, como al fichar.
 */

const llave = z.string().trim().min(20).max(200);
const id = z.string().uuid();

/**
 * Hace `hacer` como la pantalla de esa llave, que tiene que ser una pantalla de cocina o de
 * barra viva; `donde` es lo que prepara.
 */
async function comoLaPantalla<T>(
  contexto: Contexto,
  laLlave: string,
  hacer: (aparato: AparatoDelTpv, donde: DondeSeTacha) => Promise<T>,
): Promise<T> {
  const aparato = await elAparatoDeLaLlave(contexto, laLlave);
  if (aparato.funcion !== 'cocina' && aparato.funcion !== 'barra') {
    throw new FalloDeAplicacion('sin_permiso', {
      porque: 'Esto es de la pantalla de cocina o de barra.',
    });
  }
  const donde: DondeSeTacha = aparato.funcion;
  // La base la reconoce solo dentro de esta transacción (`true`), y solo después de mirar
  // la llave. Al acabar bien se quita; si falla, la transacción entera se deshace con ella.
  await contexto.sql`select set_config('estook.pantalla_id', ${aparato.terminalId}, true)`;
  const hecho = await hacer(aparato, donde);
  await contexto.sql`select set_config('estook.pantalla_id', '', true)`;
  return hecho;
}

export interface LaPantallaDeCocina extends SalidaLaCocina {
  readonly aparato: { readonly nombre: string; readonly local: string };
  /** Qué prepara: la cocina o la barra (0117). Lo demás es igual. */
  readonly prepara: DondeSeTacha;
  /** Los minutos del semáforo y si suena, del local (Ajustes del TPV › Cocina y barra). */
  readonly ajustes: {
    readonly avisoMin: number;
    readonly tardeMin: number;
    readonly suena: boolean;
    /**
     * El tiempo de preparación (0181): la cocina empieza lo programado este tiempo antes de su hora.
     * Antes de la 0181, veinte minutos fijos.
     */
    readonly minutosDePreparacion: number;
  };
}

export const laPantallaDeCocina = comando<{ llave: string }, LaPantallaDeCocina>({
  nombre: 'la_pantalla_de_cocina',
  entrada: z.object({ llave }).strict(),
  sinSesion: true,
  sinRecordar: true,

  async ejecutar(contexto, entrada) {
    return comoLaPantalla(contexto, entrada.llave, async (aparato, donde) => {
      // La pantalla no lee personas: el nombre de quien lleva cada mesa, de pila, y el de quien
      // marca servido o cambia un plato (0132).
      const nombres = await contexto.sql<{ persona_id: string; nombre: string }[]>`
        select persona_id::text as persona_id, nombre
          from estook.los_nombres_de_la_sala(${aparato.localId}::uuid)
      `;
      const nombreDe = new Map(nombres.map((n) => [n.persona_id, n.nombre]));
      const [cocina, ajustes, deLlevar] = await Promise.all([
        donde === 'barra'
          ? laBarraDelLocal(contexto, aparato.localId, nombreDe)
          : laCocinaDelLocal(contexto, aparato.localId, nombreDe),
        contexto.sql<{ aviso_min: number; tarde_min: number; suena: boolean }[]>`
          select aviso_min, tarde_min, suena from estook.la_cocina_del_local(${aparato.localId}::uuid)
        `,
        losMinutosDeLlevar(contexto, aparato.localId),
      ]);
      const conNombre = (t: SalidaLaCocina['enMarcha'][number]) => ({
        ...t,
        camarero: t.camareroId === null ? null : (nombreDe.get(t.camareroId) ?? t.camarero),
      });
      const local = ajustes[0];
      return {
        aparato: { nombre: aparato.nombre, local: aparato.nombreDelLocal },
        prepara: donde,
        ajustes: {
          avisoMin: local?.aviso_min ?? 10,
          tardeMin: local?.tarde_min ?? 20,
          suena: local?.suena ?? true,
          minutosDePreparacion: deLlevar.preparacion,
        },
        enMarcha: cocina.enMarcha.map(conNombre),
        esperando: cocina.esperando.map(conNombre),
        fuera: cocina.fuera.map(conNombre),
      };
    });
  },
});

const entradaDelPlato = z.object({ llave, linea_id: id }).strict();

export const tacharEnLaPantalla = comando<
  z.infer<typeof entradaDelPlato>,
  { lineaId: string; paseFuera: boolean }
>({
  nombre: 'tachar_en_la_pantalla',
  entrada: entradaDelPlato,
  sinSesion: true,
  sinRecordar: true,

  async ejecutar(contexto, entrada) {
    return comoLaPantalla(contexto, entrada.llave, (aparato, donde) =>
      tacharEnElLocal(contexto, aparato.localId, entrada.linea_id, aparato.organizacionId, [donde]),
    );
  },
});

export const destacharEnLaPantalla = comando<z.infer<typeof entradaDelPlato>, { lineaId: string }>({
  nombre: 'destachar_en_la_pantalla',
  entrada: entradaDelPlato,
  sinSesion: true,
  sinRecordar: true,

  async ejecutar(contexto, entrada) {
    return comoLaPantalla(contexto, entrada.llave, (aparato, donde) =>
      destacharEnElLocal(contexto, aparato.localId, entrada.linea_id, aparato.organizacionId, [
        donde,
      ]),
    );
  },
});

const entradaLlamar = z.object({ llave, cuenta_id: id }).strict();

/**
 * **«OK, visto» en la pantalla de cocina** (0193): el pedido que canceló la plataforma deja de estar
 * en rojo en su sitio y pasa a Acabados. Lo mismo que `visto_el_pedido_cancelado`, con la llave.
 */
export const vistoElCanceladoEnLaPantalla = comando<
  z.infer<typeof entradaLlamar>,
  { visto: boolean }
>({
  nombre: 'visto_el_pedido_cancelado_en_la_pantalla',
  entrada: entradaLlamar,
  sinSesion: true,
  // Verlo dos veces es verlo.
  sinRecordar: true,

  async ejecutar(contexto, entrada) {
    return comoLaPantalla(contexto, entrada.llave, async (aparato) => {
      const visto = await vistoElPedidoCancelado(contexto, aparato.localId, entrada.cuenta_id);
      if (visto) await tocarElServicio(contexto, aparato.localId);
      return { visto };
    });
  },
});

export const llamarAlCamarero = comando<
  z.infer<typeof entradaLlamar>,
  { cuentaId: string; llamaEn: string }
>({
  nombre: 'llamar_al_camarero',
  entrada: entradaLlamar,
  sinSesion: true,
  // Llamar dos veces es llamar: se queda la última hora.
  sinRecordar: true,

  async ejecutar(contexto, entrada) {
    return comoLaPantalla(contexto, entrada.llave, async (aparato) => {
      const [cuenta] = await lasCuentas(contexto, aparato.localId, [entrada.cuenta_id]);
      if (cuenta === undefined || cuenta.liberada_en !== null || cuenta.anulada_en !== null) {
        throw new FalloDeAplicacion('no_existe', {
          porque: 'Esa mesa ya no está abierta en este local.',
        });
      }
      const ahora = contexto.ahora.toISOString();
      await contexto.sql`
        update estook.cuenta set cocina_llama_en = ${ahora}::timestamptz
         where id = ${cuenta.id}::uuid and local_id = ${aparato.localId}::uuid
      `;
      await apuntarEnLaMesa(
        contexto,
        'llamar_al_camarero',
        cuenta.id,
        aparato.localId,
        { aparato: aparato.nombre },
        aparato.organizacionId,
      );
      await tocarElServicio(contexto, aparato.localId);
      return { cuentaId: cuenta.id, llamaEn: ahora };
    });
  },
});

// ═══ Ajustes del TPV › Cocina y barra ═══════════════════════════════════════════

export interface LaCocinaYLaBarra {
  readonly avisoMin: number;
  readonly tardeMin: number;
  readonly suena: boolean;
  /** Dónde ve cada una lo suyo (T5 · 1, 0119): en su pantalla, en papel o en las dos. */
  readonly cocinaSaleEn: DondeSale;
  readonly barraSaleEn: DondeSale;
  /** Los camareros también marcan lo servido (0132). */
  readonly camarerosMarcan: boolean;
  /** Los minutos de «Cobro», antes «¿Cuenta?» (0131, 0132, 0163). */
  readonly minutosParaLaCuenta: number;
  /** Al abrir una mesa (0153): preguntar, o siempre por pases, o siempre todo junto. */
  readonly comoSaleLaCocina: ComoSaleLaCocina;
  /** A los cuántos minutos de salir un pase avisa de marchar el siguiente (0162); nulo, no avisa. */
  readonly minutosParaMarchar: number | null;
  /** Cuántos minutos lleva la campana lo que la cocina acaba de sacar (0163). */
  readonly minutosDeLaCampana: number;
  /** A los cuántos minutos se pone en rojo la bebida pedida y sin servir (0167). */
  readonly minutosDeLaBebida: number;
  /**
   * A los cuántos minutos se pone en rojo lo que la sala tiene que hacer y no hace (0169): sin pedir,
   * sin mandar, «Marchar» desde el aviso y la cuenta pedida sin cobrar.
   */
  readonly minutosDeEspera: number;
  /** A los cuántos minutos abierta va la mesa a «A revisar» (0170): 150 de fábrica. */
  readonly minutosParaRevisar: number;
}

async function losDeLaCocina(contexto: Contexto, localId: string): Promise<LaCocinaYLaBarra> {
  const [filas, local, comoSale, minutos] = await Promise.all([
    contexto.sql<
      {
        aviso_min: number;
        tarde_min: number;
        suena: boolean;
        camareros_marcan: boolean;
        minutos_para_la_cuenta: number;
      }[]
    >`
      select aviso_min, tarde_min, suena, camareros_marcan, minutos_para_la_cuenta
        from estook.la_cocina_del_local(${localId}::uuid)
    `,
    loDelLocalParaImprimir(contexto, localId),
    comoSaleLaCocina(contexto, localId),
    losMinutosDeLaSala(contexto, localId),
  ]);
  const fila = filas[0];
  if (fila === undefined || local === null) throw new FalloDeAplicacion('local_ajeno');
  return {
    avisoMin: fila.aviso_min,
    tardeMin: fila.tarde_min,
    suena: fila.suena,
    cocinaSaleEn: local.cocinaSaleEn,
    barraSaleEn: local.barraSaleEn,
    camarerosMarcan: fila.camareros_marcan,
    minutosParaLaCuenta: fila.minutos_para_la_cuenta,
    comoSaleLaCocina: comoSale,
    minutosParaMarchar: minutos.marchar,
    minutosDeLaCampana: minutos.campana,
    minutosDeLaBebida: minutos.bebida,
    minutosDeEspera: minutos.espera,
    minutosParaRevisar: minutos.revisar,
  };
}

/** **Los minutos del semáforo y el sonido** (Anexo 3.2, 11.13): en la caja, para todo el local. */
export const laCocinaYLaBarra = consulta<Record<string, never>, LaCocinaYLaBarra>({
  nombre: 'la_cocina_y_la_barra',
  entrada: z.object({}).strict(),
  exige: 'accion.ajustes_del_tpv',
  enElTpv: 'solo',
  enLosAparatos: ['caja'],

  async ejecutar(contexto) {
    return losDeLaCocina(contexto, elLocalDelServicio(contexto));
  },
});

const entradaCocinaYBarra = z
  .object({
    aviso_min: z.number().int().min(1).max(120),
    tarde_min: z.number().int().min(2).max(180),
    suena: z.boolean(),
    cocina_sale_en: z.enum(['pantalla', 'papel', 'las_dos']).optional(),
    barra_sale_en: z.enum(['pantalla', 'papel', 'las_dos']).optional(),
    /** Los camareros también marcan lo servido (0132). */
    camareros_marcan: z.boolean().optional(),
    minutos_para_la_cuenta: z
      .number()
      .int()
      .min(TOPES_DE_LOS_MINUTOS_PARA_LA_CUENTA.minimo)
      .max(TOPES_DE_LOS_MINUTOS_PARA_LA_CUENTA.maximo)
      .optional(),
    /** Al abrir una mesa (0153). Sin él (un TPV de antes), se queda como estaba. */
    como_sale_la_cocina: z.enum(['preguntar', 'pases', 'junto']).optional(),
    /**
     * Los minutos de «Marchar» (0162), en Ajustes › Colores; nulo, no avisa (0163). Sin él, se quedan
     * como estaban.
     */
    minutos_para_marchar: z
      .number()
      .int()
      .min(TOPES_DE_LOS_MINUTOS_PARA_MARCHAR.minimo)
      .max(TOPES_DE_LOS_MINUTOS_PARA_MARCHAR.maximo)
      .nullable()
      .optional(),
    /** Los minutos de la campana (0163), también en Colores. */
    minutos_de_la_campana: z
      .number()
      .int()
      .min(TOPES_DE_LOS_MINUTOS_DE_LA_CAMPANA.minimo)
      .max(TOPES_DE_LOS_MINUTOS_DE_LA_CAMPANA.maximo)
      .optional(),
    /** A los cuántos minutos avisa la bebida sin servir (0167), también en Colores. */
    minutos_de_la_bebida: z
      .number()
      .int()
      .min(TOPES_DE_LOS_MINUTOS_DE_LA_BEBIDA.minimo)
      .max(TOPES_DE_LOS_MINUTOS_DE_LA_BEBIDA.maximo)
      .optional(),
    /** Los minutos de espera (0169), también en Colores. Sin él, se quedan como estaban. */
    minutos_de_espera: z
      .number()
      .int()
      .min(TOPES_DE_LOS_MINUTOS_DE_ESPERA.minimo)
      .max(TOPES_DE_LOS_MINUTOS_DE_ESPERA.maximo)
      .optional(),
    /** A los cuántos minutos abierta va la mesa a «A revisar» (0170), también en Colores. */
    minutos_para_revisar: z
      .number()
      .int()
      .min(TOPES_DE_LOS_MINUTOS_PARA_REVISAR.minimo)
      .max(TOPES_DE_LOS_MINUTOS_PARA_REVISAR.maximo)
      .optional(),
  })
  .strict()
  .refine((e) => e.tarde_min > e.aviso_min, {
    message: 'El rojo va después del ámbar.',
    path: ['tarde_min'],
  });

export const guardarLaCocinaYLaBarra = comando<
  z.infer<typeof entradaCocinaYBarra>,
  LaCocinaYLaBarra
>({
  nombre: 'guardar_la_cocina_y_la_barra',
  entrada: entradaCocinaYBarra,
  exige: 'accion.ajustes_del_tpv',
  enElTpv: 'solo',
  enLosAparatos: ['caja'],

  async ejecutar(contexto, entrada) {
    soloEnLaCaja(contexto);
    const localId = elLocalDelServicio(contexto);
    // Por la función que mira el permiso (0114): el local solo lo escribe quien lleva Estook.
    await contexto.sql`
      select estook.cambiar_lo_del_tpv_del_local(
        ${localId}::uuid, null, null, null, null, null,
        ${entrada.aviso_min}::smallint, ${entrada.tarde_min}::smallint, ${entrada.suena},
        ${entrada.cocina_sale_en ?? null}, ${entrada.barra_sale_en ?? null},
        ${entrada.camareros_marcan ?? null}, ${entrada.minutos_para_la_cuenta ?? null}::smallint
      )
    `;
    if (entrada.como_sale_la_cocina !== undefined) {
      // En los ajustes del TPV, como el bloqueo: los cambia quien tiene `accion.ajustes_del_tpv`.
      await contexto.sql`
        insert into estook.ajustes_del_tpv (local_id, como_sale_la_cocina, cambiado_por, cambiado_en)
        values (${localId}::uuid, ${entrada.como_sale_la_cocina}, ${contexto.personaId}::uuid,
                ${contexto.ahora.toISOString()}::timestamptz)
        on conflict (local_id) do update
          set como_sale_la_cocina = excluded.como_sale_la_cocina,
              cambiado_por = excluded.cambiado_por,
              cambiado_en = excluded.cambiado_en
      `;
      await tocarElServicio(contexto, localId);
    }
    if (entrada.minutos_para_marchar !== undefined) {
      // También en los ajustes del TPV (0162): la sala lo coge en su siguiente vuelta.
      await contexto.sql`
        insert into estook.ajustes_del_tpv (local_id, minutos_para_marchar, cambiado_por, cambiado_en)
        values (${localId}::uuid, ${entrada.minutos_para_marchar}::smallint, ${contexto.personaId}::uuid,
                ${contexto.ahora.toISOString()}::timestamptz)
        on conflict (local_id) do update
          set minutos_para_marchar = excluded.minutos_para_marchar,
              cambiado_por = excluded.cambiado_por,
              cambiado_en = excluded.cambiado_en
      `;
      await tocarElServicio(contexto, localId);
    }
    if (entrada.minutos_de_la_campana !== undefined) {
      await contexto.sql`
        insert into estook.ajustes_del_tpv (local_id, minutos_de_la_campana, cambiado_por, cambiado_en)
        values (${localId}::uuid, ${entrada.minutos_de_la_campana}::smallint, ${contexto.personaId}::uuid,
                ${contexto.ahora.toISOString()}::timestamptz)
        on conflict (local_id) do update
          set minutos_de_la_campana = excluded.minutos_de_la_campana,
              cambiado_por = excluded.cambiado_por,
              cambiado_en = excluded.cambiado_en
      `;
      await tocarElServicio(contexto, localId);
    }
    if (entrada.minutos_de_la_bebida !== undefined) {
      await contexto.sql`
        insert into estook.ajustes_del_tpv (local_id, minutos_de_la_bebida, cambiado_por, cambiado_en)
        values (${localId}::uuid, ${entrada.minutos_de_la_bebida}::smallint, ${contexto.personaId}::uuid,
                ${contexto.ahora.toISOString()}::timestamptz)
        on conflict (local_id) do update
          set minutos_de_la_bebida = excluded.minutos_de_la_bebida,
              cambiado_por = excluded.cambiado_por,
              cambiado_en = excluded.cambiado_en
      `;
      await tocarElServicio(contexto, localId);
    }
    if (entrada.minutos_de_espera !== undefined) {
      await contexto.sql`
        insert into estook.ajustes_del_tpv (local_id, minutos_de_espera, cambiado_por, cambiado_en)
        values (${localId}::uuid, ${entrada.minutos_de_espera}::smallint, ${contexto.personaId}::uuid,
                ${contexto.ahora.toISOString()}::timestamptz)
        on conflict (local_id) do update
          set minutos_de_espera = excluded.minutos_de_espera,
              cambiado_por = excluded.cambiado_por,
              cambiado_en = excluded.cambiado_en
      `;
      await tocarElServicio(contexto, localId);
    }
    if (entrada.minutos_para_revisar !== undefined) {
      await contexto.sql`
        insert into estook.ajustes_del_tpv (local_id, minutos_para_revisar, cambiado_por, cambiado_en)
        values (${localId}::uuid, ${entrada.minutos_para_revisar}::smallint, ${contexto.personaId}::uuid,
                ${contexto.ahora.toISOString()}::timestamptz)
        on conflict (local_id) do update
          set minutos_para_revisar = excluded.minutos_para_revisar,
              cambiado_por = excluded.cambiado_por,
              cambiado_en = excluded.cambiado_en
      `;
      await tocarElServicio(contexto, localId);
    }
    return losDeLaCocina(contexto, localId);
  },
});
