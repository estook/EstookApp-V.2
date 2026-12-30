import { z } from 'zod';
import type { FormaEnLaPuerta } from '@estook/dominio';
import { lasFormasDelLocal, losAjustesDeLaCaja } from '../caja.ts';
import { consulta, FalloDeAplicacion } from '../contrato.ts';
import { laGenteDelReparto, type LoQueLlevaUnaPersona } from '../el-reparto.ts';
import { enNombreDelSistema } from '../pago.ts';
import { elLocalDelServicio } from '../sala.ts';
import { loDeLlevar, type PedidoParaLlevar } from './para-llevar.ts';

/**
 * **El reparto del local** (0253, 0255), en el móvil de quien reparte y en «¿Quién lo lleva?».
 *
 *   mi_reparto        lo suyo y lo que está para salir. Nada más: ni ventas, ni la caja, ni lo de otros
 *   quien_lo_lleva    a quién se le puede dar un pedido: quien ha fichado, y los demás que pueden cobrar
 */

export interface MiReparto {
  readonly nombre: string;
  readonly local: {
    readonly nombre: string;
    /** Para «Llamar al local». Nulo si el local no lo ha puesto. */
    readonly telefono: string | null;
    /** Dónde está, para que el mapa no abra la calle de otra ciudad. */
    readonly poblacion: string | null;
  };
  /** Si el local lo tiene encendido. Lo que ya está en la calle acaba igual. */
  readonly apuntaElReparto: boolean;
  /** Las que tiene encendidas el local, para «Paga de otra forma». */
  readonly formas: readonly FormaEnLaPuerta[];
  /** Lo que lleva de la caja: su cambio y lo cobrado. Nulo: nada. */
  readonly lleva: LoQueLlevaUnaPersona | null;
  /** Lo suyo, en la calle: lo que antes hay que entregar, primero. */
  readonly enLaCalle: readonly PedidoParaLlevar[];
  /** Lo que trae de vuelta, hasta que la caja diga qué hacer con ello. */
  readonly devuelve: readonly PedidoParaLlevar[];
  /** Lo que está para salir y nadie ha cogido. */
  readonly listos: readonly PedidoParaLlevar[];
  readonly enCocina: readonly PedidoParaLlevar[];
  readonly leidoEn: string;
}

export const miReparto = consulta<Record<string, never>, MiReparto>({
  nombre: 'mi_reparto',
  entrada: z.object({}).strict(),
  exige: 'accion.cobrar',
  enElTpv: 'solo',
  enElReparto: true,

  async ejecutar(contexto) {
    const localId = elLocalDelServicio(contexto);
    const yo = contexto.personaId;
    if (yo === null) throw new FalloDeAplicacion('sin_sesion');
    const [tablero, gente, ajustes, personas, locales] = await Promise.all([
      loDeLlevar.ejecutar(contexto, {}),
      laGenteDelReparto(contexto, localId, { personaId: yo }),
      losAjustesDeLaCaja(contexto, localId),
      contexto.sql<{ nombre: string }[]>`
        select split_part(btrim(nombre), ' ', 1) as nombre from estook.persona where id = ${yo}::uuid
      `,
      // Como sistema: solo el nombre y el teléfono de su local, que también salen en la carta.
      enNombreDelSistema(
        contexto,
        () => contexto.sql<{ nombre: string; telefono: string | null; poblacion: string | null }[]>`
          select nombre, poblacion, coalesce(to_jsonb(l) ->> 'telefono', to_jsonb(l) ->> 'google_telefono') as telefono
            from estook.local l where id = ${localId}::uuid
        `,
      ),
    ]);
    const todos = [...tablero.listos, ...tablero.enMarcha].filter(
      (p) => p.plataforma === null && p.como === 'domicilio',
    );
    const porSuHora = (a: PedidoParaLlevar, b: PedidoParaLlevar) =>
      a.llegaALas.localeCompare(b.llegaALas);
    const mios = todos.filter((p) => p.reparto?.personaId === yo);
    // **Quien ficha la salida deja de ver las calles** (0256): el móvil que solo reparte no se bloquea solo,
    // y muchas veces es el suyo. Con un pedido o dinero encima, sigue hasta que lo entregue.
    if (
      contexto.sesion?.aparato?.funcion === 'reparto' &&
      gente.length === 0 &&
      mios.length === 0
    ) {
      const [fichado] = await contexto.sql<{ si: boolean }[]>`
        select exists (select 1 from estook.fichaje
                        where persona_id = ${yo}::uuid and local_id = ${localId}::uuid
                          and salio_en is null) as si
      `;
      if (fichado?.si !== true) throw new FalloDeAplicacion('sin_sesion');
    }
    const sinCoger = todos.filter((p) => p.reparto === null);
    const encendidas = lasFormasDelLocal(ajustes);
    return {
      nombre: personas[0]?.nombre ?? '',
      local: {
        nombre: locales[0]?.nombre ?? '',
        telefono: locales[0]?.telefono ?? null,
        poblacion: locales[0]?.poblacion ?? null,
      },
      apuntaElReparto: tablero.apuntaElReparto,
      formas: (['efectivo', 'tarjeta', 'bizum'] as const).filter((f) => encendidas.includes(f)),
      lleva: gente[0] ?? null,
      enLaCalle: mios.filter((p) => p.reparto?.noEntregado === null).sort(porSuHora),
      devuelve: mios.filter((p) => (p.reparto?.noEntregado ?? null) !== null).sort(porSuHora),
      listos: sinCoger.filter((p) => p.listo).sort(porSuHora),
      // Lo programado para más tarde no está en la cocina todavía: se ve cuando le toque.
      enCocina: sinCoger.filter((p) => !p.listo).sort(porSuHora),
      leidoEn: tablero.leidoEn,
    };
  },
});

export interface QuienLoPuedeLlevar {
  readonly personaId: string;
  readonly nombre: string;
  /** Ha fichado y sigue en el local. */
  readonly haFichado: boolean;
  /** Cuántos pedidos tiene ya en la calle. */
  readonly enLaCalle: number;
  /** Lo que ya lleva encima de la caja, para saber si le llega el cambio. */
  readonly lleva: number;
  /** Tiene un móvil que solo reparte (0256): lo que se le da le sale en él. */
  readonly conSuMovil: boolean;
}

export const quienLoLleva = consulta<
  Record<string, never>,
  { readonly personas: readonly QuienLoPuedeLlevar[] }
>({
  nombre: 'quien_lo_lleva',
  entrada: z.object({}).strict(),
  exige: 'accion.cobrar',
  enElTpv: 'solo',
  enLosAparatos: ['caja', 'comandero'],

  async ejecutar(contexto) {
    const localId = elLocalDelServicio(contexto);
    const [personas, gente, moviles] = await Promise.all([
      contexto.sql<{ id: string; nombre: string; ha_fichado: boolean }[]>`
        select p.id::text as id, p.nombre,
               exists (select 1 from estook.fichaje f
                        where f.persona_id = p.id and f.local_id = ${localId}::uuid
                          and f.salio_en is null) as ha_fichado
          from estook.persona p
         where p.activa and p.id in (select estook.quien_lleva_el_servicio(${localId}::uuid))
           and estook.nivel_de_permiso(p.id, ${localId}::uuid, 'accion.cobrar') = 'ver_y_editar'
         order by p.nombre
      `,
      laGenteDelReparto(contexto, localId),
      // Como sistema: quien da un pedido no tiene por qué ver los aparatos. Solo de quién son estos.
      enNombreDelSistema(
        contexto,
        () => contexto.sql<{ persona_id: string }[]>`
          select persona_id::text as persona_id from estook.terminal
           where local_id = ${localId}::uuid and funcion = 'reparto' and retirado_en is null
        `,
      ),
    ]);
    return {
      personas: personas.map((p) => {
        const suya = gente.find((g) => g.personaId === p.id);
        return {
          personaId: p.id,
          nombre: p.nombre,
          haFichado: p.ha_fichado,
          enLaCalle: suya?.enLaCalle ?? 0,
          lleva: suya?.tieneQueEntregar ?? 0,
          conSuMovil: moviles.some((m) => m.persona_id === p.id),
        };
      }),
    };
  },
});
