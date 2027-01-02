import { z } from 'zod';
import { firmarLasFotos, laFirmada } from '../fotos-firmadas.ts';
import {
  esDeGestion,
  esPeriodoDelIndicador,
  llevaEstookTpv,
  type ComoEstaLaCuenta,
  type Destino as ADonde,
  type Idioma,
  type PeriodoDelIndicador,
} from '@estook/dominio';
import { esPermiso, type Nivel, type PermisosResueltos } from '@estook/permisos';
import type { Sql } from '../../infraestructura/postgres.ts';
import { decidirDestino, guardarContexto } from '../acceso.ts';
import { comoEstaAhora, laSuscripcionDelLocal, paraElDominio } from '../pago.ts';
import { consulta, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import { rolesQuePuedeDar } from '../jerarquia.ts';
import {
  loQueFaltaPorAceptar,
  NADA_POR_ACEPTAR,
  type LoQueFaltaPorAceptar,
} from '../las-condiciones.ts';
import { DIAS_QUE_SE_MIRAN } from '../lo-vendido.ts';

/**
 * Quien soy, donde estoy y que puedo (M4).
 *
 * **La consulta que la aplicacion hace primero, y la unica que necesita para
 * pintarse entera.** Junta en una respuesta lo que M3 pedia en dos y lo que M4
 * anade:
 *
 *   · quien eres, para la cabecera y el avatar
 *   · en que organizacion y en que local estas, para el selector y el color
 *   · a donde te lleva la resolucion de destino, si no estas en un local
 *   · **tus permisos sobre este local**, que es lo que reparte la rueda
 *
 * ── Por que en una y no en cuatro ────────────────────────────────────────────
 *
 * Porque las cuatro cosas se necesitan **a la vez y antes de pintar nada**. En
 * cuatro llamadas, la aplicacion pintaria la rueda vacia, luego con cuatro
 * sectores, luego con ocho; y en un movil con mala cobertura eso no son
 * milisegundos. B7 pide que la primera pantalla util llegue rapido, y encadenar
 * cuatro viajes de ida y vuelta es la forma mas segura de que no llegue.
 *
 * ── Y por que el local no viene del cliente ──────────────────────────────────
 *
 * Sale de la sesion. Si viniera en la peticion, cualquiera podria pedir los
 * permisos «sobre» un local ajeno; los recibiria vacios, porque las politicas de
 * M1 no fallan, pero estariamos comprobando lo mismo en dos sitios. El local en
 * el que se esta es una decision del servidor, y cambiarla es un comando.
 */
export interface QuienSoy {
  readonly personaId: string;
  readonly nombre: string;
  readonly apellidos: string | null;
  /** Su foto, firmada, si ha puesto una (la experiencia, 0083). */
  readonly foto: string | null;
  readonly correo: string;
  readonly idioma: Idioma;
  /** Para el control optimista al cambiar el idioma. */
  readonly version: number;

  readonly destino: ADonde;
  readonly porque: string;

  readonly organizacion: {
    readonly id: string;
    readonly nombre: string;
    readonly usaAreas: boolean;
    readonly estado: string;
    readonly exigeDobleFactor: boolean;
    /**
     * Se devuelve **el correo, no si lo hay**: lo lee solo quien puede cambiarlo,
     * porque la politica de M1 sobre `organizacion` ya filtra la fila entera.
     */
    readonly correoDeRecuperacion: string | null;
    /**
     * El alcance más amplio que tiene aquí. Lo necesita la pantalla para saber si
     * hay un consolidado al que volver, y sale de aquí y no de deducirlo en el
     * cliente: es la misma condición que la tercera comprobación de `aDondeEntra`,
     * y dos sitios que la calculen acabarán discrepando (regla 6).
     */
    readonly alcance: 'organizacion' | 'area' | 'local';
    /**
     * Lo que lleva de la empresa entera, **esté o no dentro de un restaurante** (0284): los permisos de abajo son
     * del local, y en el Centro de control no hay ninguno.
     */
    readonly laLlevo: boolean;
    readonly puedoInvitar: boolean;
    /** Se unió por correo y aún no ha dicho si quiere su PIN (0284): se le ofrece al entrar. */
    readonly faltaSuPin: boolean;
    /** Para el control optimista al cambiar lo que la organizacion exige. */
    readonly version: number;
  } | null;
  readonly local: {
    readonly id: string;
    readonly nombre: string;
    readonly codigo: string;
    readonly area: string | null;
    /** Su puesto en este local: el que más manda de los que tiene. */
    readonly puesto: { readonly rol: string; readonly nombre: string } | null;
    /**
     * La marca del local (M5). «Se aplican a la app y a todos los documentos»
     * (Manifiesto 8), y la cabecera cambia de color al cambiar de local, «para
     * que nadie apunte una merma en el local equivocado» (Manifiesto 31).
     *
     * Van aquí y no en una consulta aparte porque la cabecera se pinta en
     * **todas** las pantallas: una consulta más sería un viaje más antes de la
     * primera pantalla útil, que es justo lo que B7 no perdona.
     */
    readonly colorDeMarca: string | null;
    /**
     * Si ese color pinta la aplicación entera, y no solo la cabecera (0026).
     *
     * Viaja con `quien_soy` y no en una consulta aparte porque la aplicación lo
     * necesita **antes de pintar el primer píxel**: pedirlo después sería ver la
     * pantalla en naranja y verla cambiar de color medio segundo más tarde.
     */
    readonly colorEnLaApp: boolean;
    /**
     * El enlace al logo, **firmado y caduco**. Nunca se guarda: lo que guarda la
     * base de datos es la clave del objeto, y esto se pide cada vez.
     *
     * Nulo si no hay logo, o si no hay almacén montado. La cabecera enseña
     * entonces el logotipo de Estook, que es lo correcto y no un hueco roto.
     */
    readonly logo: string | null;
    /**
     * Su dirección de carta, para siempre: `estook.com/carta/<esto>`. La lleva el QR
     * que se imprime (0047), así que no cambia ni al renombrar el local.
     */
    readonly direccionDeLaCarta: string;
    /**
     * Si sirve menús (M10 · 2, 0103): nulo mientras no lo ha dicho. Con falso, Carta ›
     * Menús no sale en la barra ni en el menú; va aquí porque la barra se pinta antes
     * que cualquier pantalla.
     */
    readonly sirveMenus: boolean | null;
    /**
     * Si sus ventas ya restan solas del almacén (M20 · 1, 0149): algún cobro de Estook TPV ha
     * restado su escandallo en los últimos treinta días. Entonces «Sacar género» no ofrece
     * «Vendido a un cliente» ni «Gastado en cocina». Opcional: una API sin desplegar no lo trae.
     */
    readonly loVendidoBaja?: boolean;
    /** Cuándo se cerró en Estook (0234): se está mirando lo suyo, en solo lectura. Nulo si está abierto. */
    readonly cerradoEn?: string | null;
    /** Si falta contestar al aviso del cartel de los envases (0278). Una API de antes no lo dice. */
    readonly cartelDeEnvasesSinVer?: boolean;
  } | null;

  /** Para el selector: todo lo que alcanza. */
  readonly organizaciones: readonly { readonly id: string; readonly nombre: string }[];
  readonly locales: readonly {
    readonly id: string;
    readonly nombre: string;
    readonly organizacionId: string;
  }[];

  /** Vacio mientras no se esta dentro de un local: no hay sobre que resolverlos. */
  readonly permisos: PermisosResueltos;

  /**
   * Los roles que puede dar en esta organización: los que quedan por debajo del
   * suyo (0034). Sale de la base, que es la única que sabe la amplitud de cada
   * rol; la pantalla de invitar solo ofrece estos, y no un rol que va a decir que no.
   */
  readonly rolesQuePuedoDar: readonly string[];

  readonly debeCambiarClave: boolean;
  readonly faltaDobleFactor: boolean;
  readonly debeActivarDobleFactor: boolean;

  /**
   * Si esto es una visita de demostración (M5).
   *
   * **Sin esto, la aplicación no tenía forma de saberlo.** El despachador paraba
   * las escrituras —eso funcionaba— pero la pantalla enseñaba los mismos botones
   * de guardar que a un usuario de verdad, y quien pulsaba uno recibía un error
   * en la cara sin haber sido avisado de nada.
   *
   * «Se entra y se sale sin dejar rastro» es la promesa, y una promesa que el
   * visitante no ve no la ha recibido. Aquí se dice, la cabecera lo cuenta, y
   * hay un botón para irse.
   */
  readonly esDemostracion: boolean;

  /**
   * Cómo está la cuenta de la organización en la que está (0048), para el aviso de
   * arriba: un cobro fallido con los días que quedan, o solo lectura. Nulo sin
   * organización.
   */
  readonly cuenta: {
    readonly como: ComoEstaLaCuenta;
    readonly diasQuedan: number | null;
    /**
     * Si la lleva quien mira: «Plan y facturación», que es de la organización y no del
     * local. Por eso no sale de `permisos`, que son del local y están vacíos en la
     * vista de cadena, que es justo donde entra quien más paga.
     */
    readonly laLlevo: boolean;
    /** Si su plan lleva Estook TPV (0120): el botón de Ajustes, abierto o con candado. */
    readonly conEstookTpv: boolean;
    /** Si es del plan de gestión (0232): otro Panel, Cuentas en vez de Servicio y Negocio, y sin caja. */
    readonly enGestion: boolean;
    /** Si está en Pausa (0135): solo lectura porque lo ha pedido, no porque deba nada. */
    readonly enPausa: boolean;
  } | null;

  /**
   * Lo que recuerda su cuenta en todos sus aparatos (0084): el periodo que eligió en
   * cada widget y si ya vio el recorrido de la primera vez. Viaja aquí, y no en una
   * consulta aparte, porque el Panel lo necesita **antes** de pedir sus cifras: los
   * días de cada widget van en la pregunta.
   */
  readonly preferencias: {
    readonly periodos: Readonly<Record<string, PeriodoDelIndicador>>;
    readonly recorridoVisto: boolean;
  };

  /** Las condiciones que le faltan por aceptar (0278): al unirse al equipo, o por la empresa si han cambiado. */
  readonly condiciones: LoQueFaltaPorAceptar;
}

export const quienSoy = consulta<Record<string, never>, QuienSoy>({
  nombre: 'quien_soy',
  // Sin pagar también (0048): es de la persona, o hace falta para pagar o irse.
  sinPagar: true,
  entrada: z.object({}).strict(),
  // Se puede preguntar con la sesion a medias: es lo que la pantalla necesita
  // para saber que tiene que pedir el codigo, y a quien.
  aunSinDobleFactor: true,

  async ejecutar(contexto) {
    const { sql, sesion } = contexto;
    if (sesion === null) throw new FalloDeAplicacion('sin_sesion');

    const personas = await sql<
      {
        id: string;
        nombre: string;
        apellidos: string | null;
        correo: string;
        idioma: string;
        version: number;
        foto_clave: string | null;
      }[]
    >`
      select id, nombre, apellidos, correo, idioma::text as idioma, version, foto_clave
        from estook.persona where id = ${sesion.personaId}
    `;
    const persona = personas[0];
    if (!persona) throw new FalloDeAplicacion('sin_sesion');

    // Su cara (0083), firmada para unas horas: va en la barra de arriba y en el menú. Se
    // pide **ya**, en paralelo con lo de la base (las bases firmes, 0084): esperar al
    // almacén al final sumaba su viaje entero a cada arranque de la app.
    const fotoFirmada = firmarLasFotos(contexto, [persona.foto_clave]);

    // Las seis comprobaciones, otra vez. **Y esto es a proposito**: se rehacen en
    // cada peticion, no se guardan. Asi, si a alguien le cambian el rol, o su
    // organizacion cae en impago, la aplicacion se entera en la peticion
    // siguiente y no cuando vuelva a entrar. «Cambiar el rol de alguien surte
    // efecto en la peticion siguiente» (Auditoria, Parte 8).
    const destino = await decidirDestino(contexto, sesion);

    // **La sesión se pone al día si se ha quedado atrás** (0048). Quien entra sin
    // pagar abre la sesión sin local —va a elegir su plan—, y al pagar la decisión
    // ya le da su local, pero la sesión seguía sin él: la pantalla entraba al alta y
    // cada comando contestaba «hay que estar dentro de un local». Pasa también si el
    // aviso de Stripe llega antes que la persona. Solo rellena lo que falta, en la
    // misma organización: no cambia a nadie de sitio.
    if (
      sesion.localId === null &&
      destino.localId !== null &&
      destino.organizacionId !== null &&
      (sesion.organizacionId === null || sesion.organizacionId === destino.organizacionId)
    ) {
      await guardarContexto(contexto, destino.organizacionId, destino.localId);
    }

    const laSuya = destino.organizaciones.find((o) => o.id === destino.organizacionId);
    const organizacionId = destino.organizacionId;
    const localId = destino.localId;

    // **Todo a la vez** (las bases firmes, 0084). Son lecturas que no dependen unas de
    // otras, y `postgres` las manda seguidas por la misma conexión sin esperar a cada
    // respuesta: diez viajes en fila eran diez esperas antes de la primera pantalla.
    const [
      organizacion,
      local,
      permisos,
      dobleFactor,
      suscripcion,
      nivelDeFacturacion,
      rolesQuePuedoDar,
      preferencias,
      fotos,
    ] = await Promise.all([
      organizacionId === null
        ? null
        : leerOrganizacion(sql, organizacionId, laSuya?.alcance ?? 'local', sesion.personaId),
      localId === null ? null : leerLocal(contexto, localId, sesion.personaId),
      localId === null ? {} : leerPermisos(sql, sesion.personaId, localId),
      sql<{ confirmado: boolean }[]>`
        select confirmado_en is not null as confirmado
          from estook.doble_factor where persona_id = ${sesion.personaId}
      `,
      organizacionId === null ? null : laSuscripcionDelLocal(contexto, organizacionId, localId),
      organizacionId === null
        ? []
        : sql<{ nivel: string | null }[]>`
            select estook.nivel_de_permiso_en_organizacion(
              ${sesion.personaId}::uuid, ${organizacionId}::uuid, 'dato.facturacion'
            )::text as nivel
          `,
      organizacionId === null ? [] : rolesQuePuedeDar(sql, organizacionId, sesion.personaId),
      leerPreferencias(sql, sesion.personaId),
      fotoFirmada,
    ]);

    const loTiene = dobleFactor[0]?.confirmado === true;
    const laLlevo = nivelDeFacturacion[0]?.nivel === 'ver_y_editar';
    const cuenta =
      suscripcion === null
        ? null
        : {
            ...comoEstaAhora(suscripcion, contexto.ahora),
            laLlevo,
            conEstookTpv: llevaEstookTpv(paraElDominio(suscripcion)),
            enGestion: esDeGestion(paraElDominio(suscripcion)),
            enPausa: suscripcion.plan === 'pausa' && !suscripcion.deLaCasa,
          };

    const foto = laFirmada(fotos, persona.foto_clave);

    // A una visita de demostración no se le pide aceptar nada.
    const condiciones =
      organizacionId === null || sesion.esDemostracion
        ? NADA_POR_ACEPTAR
        : await loQueFaltaPorAceptar(contexto, sesion.personaId, organizacionId, laLlevo);

    return {
      personaId: persona.id,
      nombre: persona.nombre,
      apellidos: persona.apellidos,
      foto,
      correo: persona.correo,
      idioma: persona.idioma as Idioma,
      version: persona.version,

      destino: destino.destino,
      porque: destino.porque,

      organizacion,
      local,

      organizaciones: destino.organizaciones.map((o) => ({ id: o.id, nombre: o.nombre })),
      locales: destino.locales.map((l) => ({
        id: l.id,
        nombre: l.nombre,
        organizacionId: l.organizacionId,
      })),

      permisos,
      rolesQuePuedoDar,

      debeCambiarClave: sesion.debeCambiarClave,
      faltaDobleFactor: !sesion.dobleFactorSuperado,
      debeActivarDobleFactor: (organizacion?.exigeDobleFactor ?? false) && !loTiene,

      // Sale de la sesión, igual que la miran las puertas del despachador. No se
      // deduce de los datos: una organización de ejemplo mirada por su dueño de
      // verdad no es una demostración.
      esDemostracion: sesion.esDemostracion,
      cuenta,
      preferencias,
      condiciones,
    };
  },
});

/**
 * Lo que recuerda su cuenta en todos sus aparatos (0084 · 0066): el periodo de cada
 * widget y si ya vio el recorrido. Sin fila, lo de fábrica: nada elegido y sin ver.
 */
async function leerPreferencias(sql: Sql, personaId: string): Promise<QuienSoy['preferencias']> {
  const filas = await sql<{ periodos: unknown; recorrido_visto: boolean }[]>`
    select periodos, recorrido_visto_en is not null as recorrido_visto
      from estook.preferencias_de_persona where persona_id = ${personaId}
  `;
  const fila = filas[0];
  const periodos: Record<string, PeriodoDelIndicador> = {};
  if (fila !== undefined && typeof fila.periodos === 'object' && fila.periodos !== null) {
    // Lo que no sea un periodo de verdad se cae aquí y no en la pantalla.
    for (const [widget, dias] of Object.entries(fila.periodos as Record<string, unknown>)) {
      if (esPeriodoDelIndicador(dias)) periodos[widget] = dias;
    }
  }
  return { periodos, recorridoVisto: fila?.recorrido_visto === true };
}

async function leerOrganizacion(
  sql: Sql,
  id: string,
  alcance: 'organizacion' | 'area' | 'local',
  personaId: string,
): Promise<QuienSoy['organizacion']> {
  const filas = await sql<
    {
      id: string;
      nombre: string;
      usa_areas: boolean;
      estado: string | null;
      exige_doble_factor: boolean;
      correo_de_recuperacion: string | null;
      version: number;
      la_llevo: boolean;
      puedo_invitar: boolean;
      falta_su_pin: boolean;
    }[]
  >`
    select o.id, o.nombre, o.usa_areas, s.estado::text as estado,
           o.exige_doble_factor, o.correo_de_recuperacion, o.version,
           estook.nivel_de_permiso_en_organizacion(
             ${personaId}::uuid, o.id, 'app.ajustes') = 'ver_y_editar' as la_llevo,
           estook.nivel_de_permiso_en_organizacion(
             ${personaId}::uuid, o.id, 'accion.invitar_personas') = 'ver_y_editar' as puedo_invitar,
           -- Sin la 0222 no está la columna, y no se pregunta (lección 225).
           exists (
             select 1 from estook.membresia m
              where m.persona_id = ${personaId}::uuid and m.organizacion_id = o.id
                and to_jsonb(m) ->> 'falta_su_pin' = 'true'
                and (m.revocada_en is null or m.revocada_en > now())
           ) as falta_su_pin
      from estook.organizacion o
      left join estook.suscripcion s on s.organizacion_id = o.id
     where o.id = ${id}
  `;

  const fila = filas[0];
  if (!fila) return null;

  return {
    id: fila.id,
    nombre: fila.nombre,
    usaAreas: fila.usa_areas,
    estado: fila.estado ?? 'prueba',
    exigeDobleFactor: fila.exige_doble_factor,
    correoDeRecuperacion: fila.correo_de_recuperacion,
    alcance,
    version: fila.version,
    laLlevo: alcance === 'organizacion' && fila.la_llevo,
    puedoInvitar: alcance === 'organizacion' && fila.puedo_invitar,
    faltaSuPin: fila.falta_su_pin,
  };
}

/**
 * Cuánto vale un enlace al logo antes de caducar.
 *
 * Una hora como poco (se da el mismo mientras le quede eso, 0225). La cabecera se
 * pinta en cada pantalla, así que un enlace corto se rompería a media mañana; y uno
 * eterno no sería un enlace firmado, sería una dirección pública con pasos de más.
 */
const LO_QUE_DURA_EL_ENLACE = 3600;

async function leerLocal(
  contexto: Contexto,
  id: string,
  personaId: string,
): Promise<QuienSoy['local']> {
  const filas = await contexto.sql<
    {
      id: string;
      nombre: string;
      codigo: string;
      area: string | null;
      color_de_marca: string | null;
      color_en_la_app: boolean;
      logo_clave: string | null;
      direccion_de_la_carta: string;
      sirve_menus: boolean | null;
      lo_vendido_baja: boolean;
      cerrado_en: string | null;
      cartel_sin_ver: boolean;
      rol: string | null;
      puesto: string | null;
    }[]
  >`
    select l.id, l.nombre, l.codigo, a.nombre as area,
           l.color_de_marca, l.color_en_la_app, l.logo_clave, l.direccion_de_la_carta,
           l.sirve_menus,
           case when l.activo then null
                else coalesce(to_jsonb(l) ->> 'cerrado_en', to_jsonb(l) ->> 'actualizado_en') end as cerrado_en,
           -- Sin la 0219 no está la columna, y no se pregunta (lección 225).
           coalesce(to_jsonb(l) -> 'cartel_de_envases_visto_en' = 'null'::jsonb, false) as cartel_sin_ver,
           -- La misma pregunta que loVendidoBaja (lo-vendido.ts), en la misma lectura.
           exists (
             select 1 from estook.linea_bajada b
              where b.local_id = l.id and b.estado = 'bajada'
                and b.jornada > current_date - ${DIAS_QUE_SE_MIRAN + 7}::int
                and b.bajada_en > now() - make_interval(days => ${DIAS_QUE_SE_MIRAN})
           ) as lo_vendido_baja,
           suyo.codigo as rol, suyo.nombre as puesto
      from estook.local l
      left join estook.area a on a.id = l.area_id
      left join lateral (
        select r.codigo, r.nombre
          from estook.membresia m join estook.rol r on r.codigo = m.rol
         where m.persona_id = ${personaId}::uuid and m.organizacion_id = l.organizacion_id
           and (m.alcance = 'organizacion' or (m.alcance = 'area' and m.area_id = l.area_id)
                or (m.alcance = 'local' and m.local_id = l.id))
           and m.desde <= current_date
           and (m.hasta is null or m.hasta >= current_date)
           and (m.revocada_en is null or m.revocada_en > now())
         order by r.amplitud desc limit 1
      ) suyo on true
     where l.id = ${id}
  `;

  const fila = filas[0];
  if (!fila) return null;

  // Si el almacén no contesta, se enseña la marca sin logo en vez de romper la
  // pantalla entera. «Nunca un error rojo por algo que no lo es» (Auditoría,
  // parte 5): que un enlace no se pueda firmar no es un fallo del restaurante.
  const logo = laFirmada(
    await firmarLasFotos(contexto, [fila.logo_clave], LO_QUE_DURA_EL_ENLACE),
    fila.logo_clave,
  );

  return {
    id: fila.id,
    nombre: fila.nombre,
    codigo: fila.codigo,
    area: fila.area,
    puesto:
      fila.rol === null || fila.puesto === null ? null : { rol: fila.rol, nombre: fila.puesto },
    colorDeMarca: fila.color_de_marca,
    colorEnLaApp: fila.color_en_la_app,
    logo,
    direccionDeLaCarta: fila.direccion_de_la_carta,
    sirveMenus: fila.sirve_menus,
    loVendidoBaja: fila.lo_vendido_baja,
    cerradoEn: fila.cerrado_en,
    cartelDeEnvasesSinVer: fila.cartel_sin_ver,
  };
}

/**
 * Lo mismo que hace `mis_permisos`, y a proposito: es la misma consulta.
 *
 * «La matriz de permisos vive **solo** en la base de datos» (decision de M1). Se
 * pregunta permiso a permiso contra el catalogo, en vez de repetir la matriz aqui.
 */
export async function leerPermisos(
  sql: Sql,
  persona: string,
  local: string,
): Promise<PermisosResueltos> {
  const filas = await sql<{ codigo: string; nivel: string }[]>`
    select p.codigo,
           estook.nivel_de_permiso(${persona}::uuid, ${local}::uuid, p.codigo)::text as nivel
      from estook.permiso p
     order by p.codigo
  `;

  const resueltos: Record<string, Nivel> = {};
  for (const fila of filas) {
    // Los de `sin_acceso` no se envian: lo que no esta, no se tiene.
    if (fila.nivel === 'sin_acceso') continue;
    if (!esPermiso(fila.codigo)) continue;
    resueltos[fila.codigo] = fila.nivel as Nivel;
  }
  await sinElAppccSiNoLeToca(sql, local, resueltos);
  return resueltos;
}

/**
 * **Quien no tiene nada del APPCC asignado no lo ve** (0236): el permiso de apuntar lo da el puesto, y aquí se
 * quita si no lleva el APPCC ni tiene nada a su cargo. Lo que protege es la base (`apunta_en_el_appcc`); esto
 * es para no enseñar lo que no toca.
 */
export async function sinElAppccSiNoLeToca(
  sql: Sql,
  local: string,
  resueltos: Record<string, Nivel>,
): Promise<void> {
  if (resueltos['accion.apuntar_appcc'] === undefined) return;
  if (resueltos['accion.llevar_appcc'] !== undefined) return;
  const filas = await sql<{ toca: boolean }[]>`select estook.tengo_appcc(${local}::uuid) as toca`;
  if (filas[0]?.toca !== true) delete resueltos['accion.apuntar_appcc'];
}
