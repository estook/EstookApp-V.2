import { z } from 'zod';
import {
  CONSULTAS_DE_LA_TABLET,
  elPuestoEnCorto,
  nombrePropuesto,
  OPERACIONES_DE_LA_TABLET,
} from '@estook/dominio';
import { elLocalDeLaSesion, laOrganizacionDeLaSesion } from '../alta.ts';
import { elPlanDe } from '../appcc.ts';
import { elDiaDeHoy, hayCocina } from '../appcc-cocina.ts';
import { quienesPuedenRecibirConPermiso } from '../avisos.ts';
import {
  appccDelPedido,
  appccLoDeDentro,
  elAppccDeHoy,
  type AppccDeHoy,
} from '../consultas/appcc.ts';
import { appccLosAlergenos, appccParaLaCocina } from '../consultas/appcc-cocina.ts';
import {
  comando,
  FalloDeAplicacion,
  type Comando,
  type Consulta,
  type Contexto,
} from '../contrato.ts';
import { firmarLasFotos, laFirmada } from '../fotos-firmadas.ts';
import { comoSiFuera } from '../lo-que-avisa-el-reloj.ts';
import { enNombreDelSistema } from '../pago.ts';
import { huellaDeToken, tokenNuevo } from '../../dominio/secretos.ts';
import { laCuentaDejaFichar, quienEsElPin } from './aparato-para-fichar.ts';
import { elAparatoDeLaLlave, type AparatoDelTpv } from './aparatos.ts';
import {
  apuntarEnElAppcc,
  cerrarElAppcc,
  loQueSeHizoEnElAppcc,
  medirDeNuevo,
  ponerFotoDelAppcc,
  resolverElProblema,
  revisarElGenero,
} from './appcc.ts';
import {
  acabarElProceso,
  empezarUnProceso,
  etiquetar,
  volverAImprimirLaEtiqueta,
} from './appcc-cocina.ts';

/**
 * **El APPCC en la tablet de cocina** (0236, láminas 2, 7 y 18; 0238).
 *
 * No hay sesión de nadie: la tablet sabe de qué local es por su llave, enseña el día entero y cada uno toca
 * su cara. Lo que se apunta queda a su nombre y pasa **por sus permisos**, como si lo hiciera en su móvil.
 *
 * Solo se puede lo de la lista cerrada de abajo. **El PIN se pide en una sola cosa: dar por resuelto un
 * problema.** Configurar y aprobar el plan no se hacen aquí.
 */

const llave = z.string().trim().min(20).max(200);
const uuid = z.guid();

async function laTablet(contexto: Contexto, laLlave: string): Promise<AparatoDelTpv> {
  const aparato = await elAparatoDeLaLlave(contexto, laLlave, false, true);
  if (aparato.funcion !== 'appcc' && aparato.funcion !== 'cocina') {
    throw new FalloDeAplicacion('sin_permiso', { porque: 'Esto es de la tablet de cocina.' });
  }
  return aparato;
}

// ── Ponerla y quitarla ───────────────────────────────────────────────────────

async function apuntarElAparato(
  contexto: Contexto,
  localId: string,
  accion: 'vincular' | 'desvincular',
  terminalId: string,
  despues: { readonly nombre: string } | null,
): Promise<void> {
  await contexto.sql`
    select estook.anotar(
      ${laOrganizacionDeLaSesion(contexto)}::uuid, ${accion}, 'terminal', ${terminalId}, ${localId}::uuid,
      null, ${despues === null ? null : JSON.stringify({ ...despues, funcion: 'appcc' })}::text::jsonb, null
    )
  `;
}

/** Desde Configurar, en la propia tablet: la llave se queda en ella y quien la pone sale de su cuenta. */
export const ponerElAppccEnEstaTablet = comando<
  Record<string, never>,
  { readonly llave: string; readonly nombre: string }
>({
  nombre: 'poner_el_appcc_en_esta_tablet',
  entrada: z.object({}).strict(),
  exige: 'accion.configurar_appcc',
  conSecreto: true,

  async ejecutar(contexto) {
    const localId = elLocalDeLaSesion(contexto);
    if (!(await hayCocina(contexto)) || (await elPlanDe(contexto, localId)) === null) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'Primero termina de configurar el APPCC.',
      });
    }
    const laLlave = tokenNuevo();
    const hay = await contexto.sql<{ nombre: string }[]>`
      select nombre from estook.terminal where local_id = ${localId}::uuid and retirado_en is null
    `;
    const nombre = nombrePropuesto(
      'appcc',
      hay.map((t) => t.nombre),
    );
    const puestas = await contexto.sql<{ id: string }[]>`
      insert into estook.terminal (local_id, nombre, funcion, huella, creado_por, ultimo_latido_en)
      values (${localId}::uuid, ${nombre}, 'appcc', ${await huellaDeToken(laLlave)},
              ${contexto.personaId}::uuid, ${contexto.ahora.toISOString()}::timestamptz)
      returning id::text as id
    `;
    await apuntarElAparato(contexto, localId, 'vincular', puestas[0]?.id ?? '', { nombre });
    return { llave: laLlave, nombre };
  },
});

export const quitarLaTabletDelAppcc = comando<{ terminal_id: string }, { readonly quitada: true }>({
  nombre: 'quitar_la_tablet_del_appcc',
  entrada: z.object({ terminal_id: uuid }).strict(),
  exige: 'accion.configurar_appcc',

  async ejecutar(contexto, { terminal_id }) {
    const localId = elLocalDeLaSesion(contexto);
    const quitadas = await contexto.sql<{ id: string }[]>`
      update estook.terminal
         set retirado_en = ${contexto.ahora.toISOString()}::timestamptz,
             retirado_por = ${contexto.personaId}::uuid
       where id = ${terminal_id}::uuid and local_id = ${localId}::uuid
         and funcion = 'appcc' and retirado_en is null
      returning id::text as id
    `;
    if (quitadas[0] === undefined) throw new FalloDeAplicacion('no_existe');
    await apuntarElAparato(contexto, localId, 'desvincular', terminal_id, null);
    return { quitada: true };
  },
});

// ── Lo que enseña ────────────────────────────────────────────────────────────

export interface PersonaDeLaTablet {
  readonly personaId: string;
  readonly nombre: string;
  readonly rol: string;
  readonly foto: string | null;
  /** Ha fichado hoy: sale lo primero. */
  readonly fichado: boolean;
  /** Puede dar por resuelto un problema y cerrar el día. */
  readonly lleva: boolean;
}

export interface LaTabletDelAppcc {
  readonly aparato: { readonly nombre: string; readonly local: string };
  readonly personas: readonly PersonaDeLaTablet[];
  readonly hoy: AppccDeHoy;
}

async function quienesApuntan(
  contexto: Contexto,
  localId: string,
  dia: string | null,
): Promise<readonly PersonaDeLaTablet[]> {
  const pueden = await quienesPuedenRecibirConPermiso(contexto, localId, 'accion.apuntar_appcc');
  const llevan = new Set(
    (await quienesPuedenRecibirConPermiso(contexto, localId, 'accion.llevar_appcc')).map(
      (q) => q.personaId,
    ),
  );
  const suyos = await contexto.sql<
    { persona_id: string; asignado: boolean; fichado: boolean; foto_clave: string | null }[]
  >`
    select persona_id::text as persona_id, asignado, fichado, foto_clave
      from estook.appcc_las_caras(${localId}::uuid, ${dia}::date)
  `;
  const de = new Map(suyos.map((s) => [s.persona_id, s] as const));
  const apuntan = pueden.filter(
    (q) => llevan.has(q.personaId) || de.get(q.personaId)?.asignado === true,
  );
  const fotos = await firmarLasFotos(
    contexto,
    apuntan.map((q) => de.get(q.personaId)?.foto_clave ?? null),
  );
  return apuntan
    .map((q) => ({
      personaId: q.personaId,
      nombre: q.nombre,
      rol: elPuestoEnCorto(q.rol),
      foto: laFirmada(fotos, de.get(q.personaId)?.foto_clave),
      fichado: de.get(q.personaId)?.fichado === true,
      lleva: llevan.has(q.personaId),
    }))
    .sort(
      (a, b) => Number(b.fichado) - Number(a.fichado) || a.nombre.localeCompare(b.nombre, 'es'),
    );
}

export const laTabletDelAppcc = comando<{ llave: string }, LaTabletDelAppcc>({
  nombre: 'la_tablet_del_appcc',
  entrada: z.object({ llave }).strict(),
  sinSesion: true,
  sinRecordar: true,

  async ejecutar(contexto, entrada) {
    const aparato = await laTablet(contexto, entrada.llave);
    // Es de la pared, no de una persona: ve el día del local, sin costes ni nada de fuera del APPCC.
    return enNombreDelSistema(contexto, async () => {
      const hoy = await elAppccDeHoy(contexto, aparato.localId, {
        apunta: true,
        lleva: true,
        configura: false,
      });
      const plan = await elPlanDe(contexto, aparato.localId);
      await contexto.sql`
        update estook.terminal set ultimo_latido_en = ${contexto.ahora.toISOString()}::timestamptz
         where id = ${aparato.terminalId}::uuid
           and (ultimo_latido_en is null or ultimo_latido_en
                < ${contexto.ahora.toISOString()}::timestamptz - interval '10 minutes')
      `;
      return {
        aparato: { nombre: aparato.nombre, local: aparato.nombreDelLocal },
        personas: await quienesApuntan(
          contexto,
          aparato.localId,
          plan === null ? null : elDiaDeHoy(contexto, plan),
        ),
        hoy,
      };
    });
  },
});

// ── Lo que se hace, a nombre de quien toca su cara ───────────────────────────

/** Las dos formas del contrato, por igual: cada una mira su entrada antes de hacer nada. */
type UnaOperacion = Pick<
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- cada una tiene la suya, y la mira su esquema
  Comando<any, unknown> | Consulta<any, unknown>,
  'exige' | 'entrada' | 'ejecutar'
>;

const COMANDOS: Readonly<Record<(typeof OPERACIONES_DE_LA_TABLET)[number], UnaOperacion>> = {
  apuntar_en_el_appcc: apuntarEnElAppcc,
  lo_que_se_hizo_en_el_appcc: loQueSeHizoEnElAppcc,
  medir_de_nuevo: medirDeNuevo,
  resolver_el_problema: resolverElProblema,
  revisar_el_genero: revisarElGenero,
  cerrar_el_appcc: cerrarElAppcc,
  poner_foto_del_appcc: ponerFotoDelAppcc,
  empezar_un_proceso_del_appcc: empezarUnProceso,
  acabar_el_proceso_del_appcc: acabarElProceso,
  etiquetar_en_el_appcc: etiquetar,
  volver_a_imprimir_la_etiqueta: volverAImprimirLaEtiqueta,
};

const CONSULTAS: Readonly<Record<(typeof CONSULTAS_DE_LA_TABLET)[number], UnaOperacion>> = {
  appcc_lo_de_dentro: appccLoDeDentro,
  appcc_para_la_cocina: appccParaLaCocina,
  appcc_los_alergenos: appccLosAlergenos,
  appcc_del_pedido: appccDelPedido,
};

/** Como esa persona, si trabaja aquí y puede hacerlo: la tablet no da a nadie un permiso que no tenga. */
async function aNombreDe(
  contexto: Contexto,
  aparato: AparatoDelTpv,
  personaId: string,
  operacion: UnaOperacion,
  entrada: unknown,
  para: 'ver' | 'editar',
): Promise<unknown> {
  const validada = operacion.entrada.safeParse(entrada);
  if (!validada.success) {
    throw new FalloDeAplicacion('faltan_datos', {
      campos: validada.error.issues.map((i) => i.path.join('.')),
    });
  }
  return comoSiFuera(
    contexto,
    { personaId, organizacionId: aparato.organizacionId, localId: aparato.localId },
    async (suyo) => {
      const puede = await suyo.sql<{ si: boolean }[]>`
        select estook.apunta_en_el_appcc(${aparato.localId}::uuid)
               and case when ${para} = 'editar'
                        then estook.puede_editar(${operacion.exige ?? ''}, ${aparato.localId}::uuid)
                        else estook.puede_ver(${operacion.exige ?? ''}, ${aparato.localId}::uuid) end as si
      `;
      if (puede[0]?.si !== true) {
        throw new FalloDeAplicacion('sin_permiso', {
          porque: 'Eso lo hace quien lleva el APPCC del local.',
        });
      }
      return operacion.ejecutar(suyo, validada.data);
    },
  );
}

export const hacerEnLaTabletDelAppcc = comando<
  {
    llave: string;
    persona_id: string;
    operacion: (typeof OPERACIONES_DE_LA_TABLET)[number];
    entrada?: unknown;
    pin?: string | undefined;
  },
  unknown
>({
  nombre: 'hacer_en_la_tablet_del_appcc',
  entrada: z
    .object({
      llave,
      persona_id: uuid,
      operacion: z.enum(OPERACIONES_DE_LA_TABLET),
      entrada: z.unknown().optional(),
      pin: z.string().max(12).optional(),
    })
    .strict(),
  sinSesion: true,
  sinConexion: true,

  async ejecutar(contexto, e) {
    const aparato = await laTablet(contexto, e.llave);
    await laCuentaDejaFichar(contexto, aparato);
    if (e.operacion === 'resolver_el_problema') {
      if (e.pin === undefined || contexto.hechoHaceMs != null) {
        throw new FalloDeAplicacion('faltan_datos', { campos: ['pin'] });
      }
      const suyo = await quienEsElPin(contexto, aparato, e.pin);
      if (suyo !== e.persona_id) {
        throw new FalloDeAplicacion('sin_permiso', {
          porque: 'Ese PIN no es de quien has elegido.',
        });
      }
    }
    return aNombreDe(contexto, aparato, e.persona_id, COMANDOS[e.operacion], e.entrada, 'editar');
  },
});

export const verEnLaTabletDelAppcc = comando<
  {
    llave: string;
    persona_id: string;
    consulta: (typeof CONSULTAS_DE_LA_TABLET)[number];
    entrada?: unknown;
  },
  unknown
>({
  nombre: 'ver_en_la_tablet_del_appcc',
  entrada: z
    .object({
      llave,
      persona_id: uuid,
      consulta: z.enum(CONSULTAS_DE_LA_TABLET),
      entrada: z.unknown().optional(),
    })
    .strict(),
  sinSesion: true,
  sinRecordar: true,

  async ejecutar(contexto, e) {
    const aparato = await laTablet(contexto, e.llave);
    return aNombreDe(contexto, aparato, e.persona_id, CONSULTAS[e.consulta], e.entrada, 'ver');
  },
});
