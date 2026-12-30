import { z } from 'zod';
import type { Destino as ADonde } from '@estook/dominio';
import {
  comprobarContrasena,
  derivarContrasena,
  guardadaConPocasVueltas,
  huellaDeToken,
  tokenNuevo,
} from '../../dominio/secretos.ts';
import { decidirDestino } from '../acceso.ts';
import { comando, FalloDeAplicacion, falloQueSeGuarda, type Contexto } from '../contrato.ts';
import { deUnoEnUno } from '../los-intentos.ts';
import { enNombreDelSistema } from '../pago.ts';
import { comoEsaPersona } from '../sin-haber-entrado.ts';

/**
 * Entrar (M4).
 *
 * Con el correo y la contraseña. Hay otras dos puertas, cada una en su fichero: Google
 * (`entrar_con_google`) y, desde la 0200, **el PIN del local para la plantilla**
 * (`entrar-en-estook-con-pin.ts`); entre la 0109 y la 0200 el PIN fue solo para los
 * aparatos del local. Quien no tiene contraseña o la olvidó se la pone con un enlace al
 * correo (`pedir_enlace_de_contrasena`).
 *
 * ── Lo que sale de aqui ──────────────────────────────────────────────────────
 *
 * El token, y **a donde va**: las seis comprobaciones se hacen ya, en la misma
 * llamada. Asi la pantalla no tiene que encadenar «entra → pregunta a donde →
 * navega», que es donde se cuelan los parpadeos y las pantallas a medias.
 *
 * ── Las tres cosas que este fichero hace por seguridad y no se ven ───────────
 *
 * 1. **No dice si el correo existe.** Correo desconocido y contrasena mal dan
 *    exactamente el mismo error. Si no fuera asi, cualquiera podria averiguar
 *    quien trabaja donde probando direcciones, que en hosteleria, donde la gente
 *    cambia de sitio, es informacion que vale dinero.
 *
 * 2. **Tarda lo mismo acierte o falle.** Cuando el correo no existe se deriva
 *    igual contra una credencial de mentira. Sin eso, un correo desconocido
 *    contestaria en dos milisegundos y uno conocido en ciento cincuenta, y esa
 *    diferencia es toda la lista de clientes. **Y se para igual**: los fallos de un
 *    correo sin cuenta se cuentan como los demas (0200); si no, «demasiados intentos»
 *    solo saldria a los que existen.
 *
 * 3. **Cuenta los intentos en la base de datos, no en memoria.** «Bloqueo a los
 *    cinco intentos» (Manifiesto 28). En memoria no serviria de nada: las Edge
 *    Functions arrancan y mueren, y cada arranque empezaria a contar de cero.
 */

/** Lo que dura una sesion sin volver a entrar. */
const DIAS_DE_SESION = 30;

/**
 * Una derivada de mentira, con la forma exacta de una de verdad.
 *
 * Se comprueba contra ella cuando el correo no existe, para tardar lo mismo. El
 * valor no importa —nunca acertara— pero la **forma** si: si no cuadrara con lo
 * que espera `comprobar`, saldria por el atajo y no se gastaria el tiempo, que
 * es justo lo que hay que gastar.
 */
export const CREDENCIAL_DE_MENTIRA =
  'pbkdf2-sha256$600000$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';

/** Lo mismo para un código de un solo uso, que lleva menos vueltas: para tardar lo que el de verdad. */
export const CODIGO_DE_MENTIRA =
  'pbkdf2-sha256$210000$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';

/**
 * Lo que la aplicacion cuenta del aparato desde el que se entra (M5).
 *
 * ── Por que esto hacia falta ─────────────────────────────────────────────────
 *
 * Hasta M5, `estook.dispositivo` existia desde M1 y **no la escribia nadie**: 0
 * filas, 0 sesiones con dispositivo. Por eso «Mis dispositivos» acababa
 * enseñando el local de cada sesion en vez del aparato, y salian veintitres
 * filas identicas diciendo «Bar Centro».
 *
 * Y tiene consecuencia de seguridad, que es lo que lo hace urgente: **el caso
 * para el que existe esa pantalla es reconocer una sesion que no es tuya**, y
 * con todas las filas iguales no se puede.
 *
 * Lo dice la regla critica de M4 en el Plan: «la sesion se ata al **aparato**, no
 * al login: entrar dos veces desde el mismo movil no son dos filas».
 *
 * ── Que se guarda, y que no ──────────────────────────────────────────────────
 *
 * La huella es un identificador **opaco** que se guarda en el navegador, y el
 * nombre es lo que la persona reconoce: «Chrome en Android». Nunca el modelo, ni
 * el numero de serie, ni nada que identifique el aparato fisico: lo dice el
 * comentario de la columna desde M1 y sigue en pie.
 *
 * Y es **opcional**. Quien llame a la API a pelo sin mandarlo entra igual, con
 * su sesion sin dispositivo. Exigirlo seria convertir un dato de comodidad en un
 * requisito de acceso.
 */
export const elAparato = z
  .object({
    /** Opaco, y lo pone el navegador. Ni se interpreta ni se cruza con nada. */
    huella: z.string().trim().min(8).max(128),
    nombre: z.string().trim().min(1).max(80),
    tipo: z.enum(['movil', 'tablet', 'quiosco', 'escritorio']),
  })
  .strict();

export const entradaEntrar = z
  .object({
    correo: z.string().trim().toLowerCase().check(z.email()).max(320),
    contrasena: z.string().min(1).max(512),
    aparato: elAparato.optional(),
    /**
     * Para salir de la pantalla de fichar (19-oct): la llave del aparato del local. Solo
     * entra quien puede llevar ese local (`app.ajustes`), y entra en él.
     */
    llave_del_aparato: z.string().trim().min(20).max(200).optional(),
  })
  .strict();

export type EntradaEntrar = z.infer<typeof entradaEntrar>;

export interface SalidaEntrar {
  readonly token: string;
  readonly destino: ADonde;
  readonly organizacionId: string | null;
  readonly localId: string | null;
  readonly porque: string;
  /** Lo tiene activado: la sesion nace a medias hasta que escriba el codigo. */
  readonly faltaDobleFactor: boolean;
  /** Su organizacion lo exige y todavia no lo tiene. Entra, pero hay que montarlo. */
  readonly debeActivarDobleFactor: boolean;
  /** La puso otra persona: hay que cambiarla antes de tocar nada. */
  readonly debeCambiarClave: boolean;
  readonly organizaciones: readonly { readonly id: string; readonly nombre: string }[];
  readonly locales: readonly { readonly id: string; readonly nombre: string }[];
}

export const entrar = comando<EntradaEntrar, SalidaEntrar>({
  nombre: 'entrar',
  entrada: entradaEntrar,
  // La unica operacion de todo el catalogo que se puede llamar sin haber
  // entrado. Es, literalmente, la definicion de entrar.
  sinSesion: true,
  // Devuelve el token: no se recuerda. Ver `conSecreto` en el contrato.
  conSecreto: true,

  async ejecutar(contexto, entrada) {
    const quienEs = await porContrasena(contexto, entrada.correo, entrada.contrasena);
    const quien =
      entrada.llave_del_aparato === undefined
        ? quienEs
        : await quienSacaElAparato(contexto, quienEs, entrada.llave_del_aparato);

    return abrirLaSesion(contexto, quien, 'contrasena', entrada.aparato);
  },
});

/**
 * **Salir de la pantalla de fichar** (Richi, 19-oct: «si se elige un aparato para fichar
 * tienes la opción de volver a Estook, y el gerente debe escribir su contraseña»). La
 * tablet se queda en el local y la toca todo el mundo: sale solo quien puede llevar ese
 * local —el mismo permiso que ponerlo—, y entra **en ese local**. Se mira aquí, en el
 * servidor: esconder el botón no protegería nada.
 */
async function quienSacaElAparato(
  contexto: Contexto,
  quien: QuienEntra,
  laLlave: string,
): Promise<QuienEntra> {
  const aparatos = await contexto.sql<{ local_id: string }[]>`
    select local_id from estook.terminal_por_llave(${await huellaDeToken(laLlave)})
  `;
  const localId = aparatos[0]?.local_id;
  if (localId === undefined) throw new FalloDeAplicacion('aparato_retirado');
  // Con la identidad puesta, como al abrir la sesión: `entrar` corre sin sesión.
  await contexto.sql`select set_config('estook.persona_id', ${quien.personaId}, true)`;
  const niveles = await contexto.sql<{ nivel: string | null }[]>`
    select estook.nivel_de_permiso(${quien.personaId}::uuid, ${localId}::uuid, 'app.ajustes')::text as nivel
  `;
  if (niveles[0]?.nivel !== 'ver_y_editar') {
    throw new FalloDeAplicacion('sin_permiso', {
      porque: 'Solo quien lleva el local puede sacar este aparato de la pantalla de fichar.',
    });
  }
  return { ...quien, localDelPin: localId };
}

/**
 * Abrir la sesión de quien ya ha demostrado quién es: el destino, el segundo
 * factor, el aparato y la sesión, en ese orden.
 *
 * **Una sola, para las tres puertas** —contraseña o PIN, el código del correo al
 * crear la cuenta, y Google (0042)—. Si cada una abriera la sesión a su manera,
 * un día una se saltaría el segundo factor y nadie lo vería.
 */
export async function abrirLaSesion(
  contexto: Contexto,
  quien: QuienEntra,
  entroCon: 'contrasena' | 'pin' | 'google',
  aparato: z.infer<typeof elAparato> | undefined,
): Promise<SalidaEntrar> {
  // ── La sesion ────────────────────────────────────────────────────────────

  const token = tokenNuevo();
  const huella = await huellaDeToken(token);

  // El destino se decide **antes** de abrir la sesion, con la identidad ya
  // puesta por la transaccion... que todavia no lo esta, porque `entrar` corre
  // sin sesion. Asi que se declara a mano, solo para esta transaccion.
  await contexto.sql`select set_config('estook.persona_id', ${quien.personaId}, true)`;

  const destino = await decidirDestino(contexto, {
    organizacionId: null,
    localId: quien.localDelPin,
  });

  // ── Sin ningún negocio, no se entra en la app (entrega V, 23-sep) ─────────
  //
  // Lo vio Richi: entrando en la app con la cuenta que se creó **solo para el
  // admin**, se le pedía el código de su segundo factor y, después, una pantalla
  // de «tu cuenta no está asociada a ningún negocio». Parecía que las cuentas se
  // mezclaban. No se mezclaba nada —el segundo factor es de la persona, y esa
  // persona existe por el admin—, pero pedir un código para luego no dejar pasar
  // es el orden al revés, y abría una sesión que no servía para nada.
  //
  // Ahora se dice aquí, **antes del código y sin abrir sesión**, y con el camino:
  // si es la del admin, que entre por el admin. Solo lo lee quien ha acertado la
  // contraseña (o Google), así que no descubre a nadie qué correos existen.
  if (destino.organizaciones.length === 0) throw new FalloDeAplicacion('sin_negocio');

  const exigeDoble = await exigeDobleFactor(
    contexto,
    destino.organizaciones.map((o) => o.id),
  );
  const tieneDoble = await tieneDobleFactorConfirmado(contexto, quien.personaId);

  // ── Las dos preguntas del segundo factor, que NO son la misma ────────────
  //
  //   ¿hay que pedir un codigo ahora?   → lo tiene activado, lo exija o no
  //   ¿hay que activarlo?               → la organizacion lo exige y no lo tiene
  //
  // Quien lo activa por su cuenta tiene que pasarlo aunque su organizacion no
  // lo exija; si no, activarlo seria decorativo. Y a quien tiene que activarlo
  // y aun no lo ha hecho **se le deja entrar**: no podria activarlo desde
  // fuera, asi que exigirselo antes de entrar le dejaria fuera para siempre.
  //
  // **Salvo el del admin de Estook** (0138, lo vio Richi): quien lo tiene solo porque el admin lo exige no lo
  // necesita en la app si su empresa no lo pide. En el admin se le sigue pidiendo siempre (`admin.ts`).
  const soloPorElAdmin = tieneDoble && (await loTienePorElAdmin(contexto, quien.personaId));
  const faltaElCodigo = tieneDoble && (exigeDoble || !soloPorElAdmin);
  const debeActivarlo = exigeDoble && !tieneDoble;

  // ── El aparato, antes de abrir la sesión ─────────────────────────────────
  //
  // Se resuelve primero porque la sesión cuelga de él. Y se resuelve con la
  // identidad ya declarada un poco más arriba, así que la política de
  // `dispositivo` —«los tuyos siempre»— aplica y no hace falta comprobar de
  // quién es.
  //
  // Si no viene aparato, la sesión nace sin dispositivo, como todas las de M4.
  // No se inventa uno: un dispositivo sin huella no se podría reconocer la
  // próxima vez y sería una fila nueva en cada entrada, que es exactamente el
  // problema que esto viene a arreglar.
  let dispositivoId: string | null = null;
  if (aparato !== undefined) {
    const aparatos = await contexto.sql<{ reconocer_dispositivo: string | null }[]>`
      select estook.reconocer_dispositivo(
        ${quien.personaId}::uuid,
        ${aparato.huella},
        ${aparato.nombre},
        ${aparato.tipo}::estook.tipo_de_dispositivo,
        ${quien.localDelPin}::uuid
      ) as reconocer_dispositivo
    `;
    dispositivoId = aparatos[0]?.reconocer_dispositivo ?? null;
  }

  const filas = await contexto.sql<{ abrir_sesion: string }[]>`
    select estook.abrir_sesion(
      ${quien.personaId}::uuid,
      ${huella},
      ${entroCon},
      ${destino.organizacionId}::uuid,
      ${destino.localId}::uuid,
      ${!faltaElCodigo},
      ${DIAS_DE_SESION},
      ${dispositivoId}::uuid
    ) as abrir_sesion
  `;
  const sesionId = filas[0]?.abrir_sesion;
  if (sesionId === undefined) throw new FalloDeAplicacion('fallo_nuestro');

  if (destino.organizacionId !== null) {
    await contexto.sql`
      select estook.anotar(
        ${destino.organizacionId}::uuid, 'entrar', 'sesion', ${sesionId},
        ${destino.localId}::uuid, null,
        ${JSON.stringify({ con: entroCon })}::text::jsonb,
        null
      )
    `;
  }

  return {
    token,
    destino: destino.destino,
    organizacionId: destino.organizacionId,
    localId: destino.localId,
    porque: destino.porque,
    faltaDobleFactor: faltaElCodigo,
    debeActivarDobleFactor: debeActivarlo,
    debeCambiarClave: quien.debeCambiarClave,
    organizaciones: destino.organizaciones.map((o) => ({ id: o.id, nombre: o.nombre })),
    locales: destino.locales.map((l) => ({ id: l.id, nombre: l.nombre })),
  };
}

export interface QuienEntra {
  readonly personaId: string;
  readonly debeCambiarClave: boolean;
  /**
   * El local en el que entra, si ya se sabe: el del aparato de fichar del que sale el
   * gerente. Se llama así desde que se entraba con el PIN de un local (hasta la 0109).
   */
  readonly localDelPin: string | null;
}

/**
 * Comprobar correo y contraseña, con las tres cosas de seguridad de arriba.
 *
 * Exportada para `entrar_en_admin` (0041): el admin entra con la misma cuenta, y
 * dos copias de esto serían dos sitios donde un día uno deja de tardar lo mismo.
 */
export async function porContrasena(
  contexto: Contexto,
  correo: string,
  contrasena: string,
): Promise<QuienEntra> {
  await deUnoEnUno(contexto, 'contrasena', correo);
  const filas = await contexto.sql<
    {
      persona_id: string;
      derivada: string;
      bloqueada_hasta: Date | null;
      debe_cambiarla: boolean;
      persona_activa: boolean;
    }[]
  >`select * from estook.credencial_para_entrar(${correo})`;

  const fila = filas[0];

  // El correo no existe. Se deriva igual, para tardar lo mismo, y se contesta lo
  // mismo. Quien pregunta no puede saber cual de las dos cosas ha pasado.
  if (!fila) {
    await contarElFalloSinCuenta(contexto, correo, contrasena);
    throw falloQueSeGuarda('no_cuadra');
  }

  if (fila.bloqueada_hasta !== null && fila.bloqueada_hasta > contexto.ahora) {
    throw new FalloDeAplicacion('demasiados_intentos');
  }

  const acierta = await comprobarContrasena(contrasena, fila.derivada);
  await contexto.sql`select estook.anotar_intento_de_contrasena(${fila.persona_id}::uuid, ${acierta})`;

  // Ojo con el orden: el intento se anota **antes** de mirar si la persona esta
  // activa. Si no, a quien esta de baja se le podrian probar contrasenas sin
  // gastar intentos.
  // **Conservando el apunte de arriba**: si el fallo lo deshiciera, el bloqueo a
  // los cinco intentos no bloquearía nunca, y no bloqueaba (repaso de la 0042).
  if (!acierta) throw falloQueSeGuarda('no_cuadra');
  if (!fila.persona_activa) throw falloQueSeGuarda('no_cuadra');

  // Se sabe la contraseña solo ahora: si se guardó con menos vueltas de las de hoy, se guarda
  // otra vez con las de hoy (0208). Es la misma, y nadie tiene que cambiarla.
  if (guardadaConPocasVueltas(fila.derivada)) {
    const conLasDeHoy = await derivarContrasena(contrasena);
    await comoEsaPersona(contexto, fila.persona_id);
    await contexto.sql`
      update estook.credencial set derivada = ${conLasDeHoy}
       where persona_id = ${fila.persona_id}::uuid and derivada = ${fila.derivada}
    `;
    await comoEsaPersona(contexto, null);
  }

  return { personaId: fila.persona_id, debeCambiarClave: fila.debe_cambiarla, localDelPin: null };
}

/**
 * Un fallo con un correo **sin cuenta** (o sin contraseña), contado como los de quien la
 * tiene (0200): a los cinco, quince minutos parado. Se guarda la huella del correo, no el
 * correo, y se borra al día.
 */
async function contarElFalloSinCuenta(
  contexto: Contexto,
  correo: string,
  contrasena: string,
): Promise<void> {
  const hay = await contexto.sql<{ si: boolean }[]>`
    select to_regclass('estook.intento_sin_cuenta') is not null as si
  `;
  // La API va antes que la migración (lección 225): sin la tabla, como hasta ahora.
  if (hay[0]?.si !== true) {
    await comprobarContrasena(contrasena, CREDENCIAL_DE_MENTIRA);
    return;
  }
  const huella = await huellaDeToken(correo);
  const ahora = contexto.ahora.toISOString();
  const parado = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ si: boolean }[]>`
      select true as si from estook.intento_sin_cuenta
       where correo = ${huella} and bloqueado_hasta > ${ahora}::timestamptz
    `,
  );
  if (parado.length > 0) throw new FalloDeAplicacion('demasiados_intentos');

  await comprobarContrasena(contrasena, CREDENCIAL_DE_MENTIRA);
  await enNombreDelSistema(contexto, async () => {
    await contexto.sql`
      delete from estook.intento_sin_cuenta
       where ultimo_en < ${ahora}::timestamptz - interval '1 day'
    `;
    await contexto.sql`
      insert into estook.intento_sin_cuenta as i (correo, intentos_fallidos, ultimo_en)
      values (${huella}, 1, ${ahora}::timestamptz)
      on conflict (correo) do update
        set intentos_fallidos = least(i.intentos_fallidos + 1, 100),
            ultimo_en = excluded.ultimo_en,
            bloqueado_hasta = case
              when i.intentos_fallidos + 1 >= 5 then excluded.ultimo_en + interval '15 minutes'
              else i.bloqueado_hasta
            end
    `;
  });
}

async function exigeDobleFactor(contexto: Contexto, organizaciones: string[]): Promise<boolean> {
  if (organizaciones.length === 0) return false;

  // Si **alguna** de sus organizaciones lo exige, se exige. Con dos empresas y
  // una estricta, no puede entrar por la puerta floja y saltar luego a la otra.
  const filas = await contexto.sql<{ exige: boolean }[]>`
    select bool_or(o.exige_doble_factor) as exige
      from estook.organizacion o
     where o.id = any(${organizaciones}::uuid[])
  `;
  return filas[0]?.exige === true;
}

/** Si su doble factor se activó para el admin de Estook (0138). */
async function loTienePorElAdmin(contexto: Contexto, personaId: string): Promise<boolean> {
  const filas = await contexto.sql<{ por_el_admin: boolean }[]>`
    select por_el_admin from estook.doble_factor where persona_id = ${personaId}
  `;
  return filas[0]?.por_el_admin === true;
}

export async function tieneDobleFactorConfirmado(
  contexto: Contexto,
  personaId: string,
): Promise<boolean> {
  const filas = await contexto.sql<{ hay: boolean }[]>`
    select true as hay
      from estook.doble_factor
     where persona_id = ${personaId} and confirmado_en is not null
  `;
  return filas.length > 0;
}
