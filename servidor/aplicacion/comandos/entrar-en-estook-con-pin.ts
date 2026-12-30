import { z } from 'zod';
import {
  ENTRAR_CON_PIN,
  codigoDeRegistro,
  esCodigoDeRegistro,
  pideElCodigoCadaVez,
} from '@estook/dominio';
import {
  confiarEnEsteAparato,
  hastaCuando,
  sePuedeEntrarConPin,
  susPines,
  susPuestos,
} from '../aparatos-de-confianza.ts';
import { comprobar, derivar, huellaDeToken, tokenNuevo } from '../../dominio/secretos.ts';
import { comando, FalloDeAplicacion, falloQueSeGuarda, type Contexto } from '../contrato.ts';
import { correoConElCodigoParaEntrar, correoDeSinCuenta, correoDeSinPin } from '../correos.ts';
import { enNombreDelSistema } from '../pago.ts';
import { abrirLaSesion, CODIGO_DE_MENTIRA, elAparato, type SalidaEntrar } from './entrar.ts';
import {
  comoEsaPersona,
  laDireccion,
  leCabeOtroCorreo,
  mandar,
  suNombre,
} from '../sin-haber-entrado.ts';

/**
 * **Entrar en Estook con el PIN** (0200, Richi, 19-dic).
 *
 *   pedir_codigo_para_entrar      en un aparato nuevo: el correo, y llega un código
 *   confirmar_codigo_para_entrar  el código: ese aparato queda confirmado, con su llave
 *   entrar_en_estook_con_pin      la llave y el PIN: dentro
 *
 * ── Por qué el código va **antes** que el PIN ────────────────────────────────
 *
 * Seis cifras se adivinan probando, y además se teclean delante de los compañeros. Con el
 * código delante, quien no abre ese correo no puede probar ni un PIN: ni adivinarlo, ni
 * gastarle los intentos a otro desde su casa para dejarle sin entrar.
 *
 * ── Diez intentos, y aparte de los del local ─────────────────────────────────
 *
 * Al décimo fallo el PIN deja de abrir Estook hasta sacar uno nuevo. **En Estook TPV y para
 * fichar sigue valiendo**: en servicio no se para a nadie (regla 8). El que se saque,
 * venga de donde venga, desbloquea (lo hace la base, 0173).
 *
 * ── A quién se le pide el código cada vez (0228) ─────────────────────────────
 *
 * A quien lleva algún local (o ve los datos de todos), aunque en otro sea camarero. Su llave
 * vale **para un inicio de sesión y diez minutos**, y se borra al usarla. Lo decide el
 * servidor al entrar, con todos sus puestos de ese momento: a quien ascienden hoy, la llave
 * que ya tenía deja de valerle hoy, y una app sin actualizar no puede saltárselo.
 *
 * ── Lo que no se dice ────────────────────────────────────────────────────────
 *
 * Si un correo existe. Pedir el código contesta lo mismo siempre, y tarda lo mismo: al que
 * no tiene cuenta, y al que no tiene PIN, les llega un correo que lo explica.
 */

const dentroDe = (contexto: Contexto, ms: number) =>
  new Date(contexto.ahora.getTime() + ms).toISOString();

const UN_DIA = 24 * 60 * 60_000;

// ── 1 · El código al correo ──────────────────────────────────────────────────

export const pedirCodigoParaEntrar = comando<
  { correo: string },
  { readonly peticion: string; readonly minutos: number }
>({
  nombre: 'pedir_codigo_para_entrar',
  entrada: z.object({ correo: z.string().trim().toLowerCase().check(z.email()).max(320) }).strict(),
  sinSesion: true,
  // Devuelve la petición, que hace falta para gastar el código: no se recuerda.
  conSecreto: true,

  async ejecutar(contexto, entrada) {
    if (!(await sePuedeEntrarConPin(contexto))) throw new FalloDeAplicacion('correo_no_sale');
    const desde = await laDireccion(contexto);
    const haceUnaHora = dentroDe(contexto, -60 * 60_000);

    // El tope de la dirección, **antes de buscar el correo**: salta igual exista o no.
    const [cuantos] = await enNombreDelSistema(
      contexto,
      () => contexto.sql<{ cuantos: number }[]>`
        select count(*)::int as cuantos from estook.codigo_para_entrar
         where desde = ${desde} and pedido_en > ${haceUnaHora}::timestamptz
      `,
    );
    if ((cuantos?.cuantos ?? 0) >= ENTRAR_CON_PIN.codigosPorHoraDesdeUnaDireccion) {
      throw new FalloDeAplicacion('demasiados_enlaces');
    }

    const [persona] = await contexto.sql<{ persona_id: string; activa: boolean }[]>`
      select persona_id::text as persona_id, activa from estook.persona_por_correo(${entrada.correo})
    `;
    const suya = persona?.activa === true ? persona.persona_id : null;
    await comoEsaPersona(contexto, suya);
    const conPin = suya !== null && (await susPines(contexto, suya, entrada.correo)).length > 0;
    await comoEsaPersona(contexto, null);

    const [yaLeHanLlegado] =
      suya === null
        ? []
        : await enNombreDelSistema(
            contexto,
            () => contexto.sql<{ cuantos: number }[]>`
              select count(*)::int as cuantos from estook.codigo_para_entrar
               where persona_id = ${suya}::uuid and pedido_en > ${haceUnaHora}::timestamptz
            `,
          );
    const leLlega =
      conPin && (yaLeHanLlegado?.cuantos ?? 0) < ENTRAR_CON_PIN.codigosPorHoraAUnaPersona;

    // Se hace siempre, haya a quién mandárselo o no: es lo que tarda.
    const codigo = codigoDeRegistro();
    const derivada = await derivar(codigo);
    const peticion = tokenNuevo();
    const huella = await huellaDeToken(peticion);
    await enNombreDelSistema(contexto, async () => {
      await contexto.sql`
        delete from estook.codigo_para_entrar
         where pedido_en < ${dentroDe(contexto, -UN_DIA)}::timestamptz
      `;
      await contexto.sql`
        insert into estook.codigo_para_entrar
          (persona_id, peticion, derivada, desde, pedido_en, caduca_en)
        values (
          ${leLlega ? suya : null}::uuid, ${huella}, ${leLlega ? derivada : null}, ${desde},
          ${contexto.ahora.toISOString()}::timestamptz,
          ${dentroDe(contexto, ENTRAR_CON_PIN.minutosDelCodigo * 60_000)}::timestamptz
        )
      `;
    });

    const loMismo = { peticion, minutos: ENTRAR_CON_PIN.minutosDelCodigo } as const;
    if (conPin && !leLlega) return loMismo;
    // Lo que no lleva código también llena un buzón: con su tope, y la pantalla dice lo mismo (0210).
    if (!conPin && !(await leCabeOtroCorreo(contexto, entrada.correo))) return loMismo;

    if (suya === null) {
      await mandar(contexto, correoDeSinCuenta(entrada.correo, 'entrar'), 'de «sin cuenta»');
      return loMismo;
    }
    await comoEsaPersona(contexto, suya);
    const nombre = await suNombre(contexto, suya);
    const puestos = await susPuestos(contexto, suya);
    await comoEsaPersona(contexto, null);
    await mandar(
      contexto,
      conPin
        ? correoConElCodigoParaEntrar(
            entrada.correo,
            nombre,
            codigo,
            ENTRAR_CON_PIN.minutosDelCodigo,
            pideElCodigoCadaVez(puestos),
          )
        : correoDeSinPin(entrada.correo, nombre, puestos.length > 0),
      'del código para entrar',
    );
    return loMismo;
  },
});

// ── 2 · El código, escrito ───────────────────────────────────────────────────

export const confirmarCodigoParaEntrar = comando<
  { peticion: string; codigo: string },
  { readonly llave: string; readonly nombre: string }
>({
  nombre: 'confirmar_codigo_para_entrar',
  entrada: z
    .object({
      peticion: z.string().trim().min(20).max(200),
      codigo: z.string().trim().min(1).max(12),
    })
    .strict(),
  sinSesion: true,
  // Devuelve la llave del aparato: no se recuerda.
  conSecreto: true,

  async ejecutar(contexto, entrada) {
    if (!(await sePuedeEntrarConPin(contexto))) {
      throw new FalloDeAplicacion('todavia_no_disponible');
    }
    const huella = await huellaDeToken(entrada.peticion);
    // `for update`: dos intentos a la vez se cuentan los dos.
    const [fila] = await enNombreDelSistema(
      contexto,
      () => contexto.sql<
        { id: string; persona_id: string | null; derivada: string | null; intentos: number }[]
      >`
        select id::text as id, persona_id::text as persona_id, derivada, intentos
          from estook.codigo_para_entrar
         where peticion = ${huella} and usado_en is null
           and caduca_en > ${contexto.ahora.toISOString()}::timestamptz
           for update
      `,
    );
    if (fila === undefined || fila.intentos >= ENTRAR_CON_PIN.intentosDelCodigo) {
      throw new FalloDeAplicacion('codigo_incorrecto', {
        porque: 'Ese código ya no vale. Pide otro.',
      });
    }

    // Sin nadie detrás se compara igual, y se contesta lo mismo.
    const cuadra = await comprobar(entrada.codigo, fila.derivada ?? CODIGO_DE_MENTIRA);
    const acierta =
      cuadra &&
      fila.persona_id !== null &&
      fila.derivada !== null &&
      esCodigoDeRegistro(entrada.codigo);
    await enNombreDelSistema(
      contexto,
      () => contexto.sql`
        update estook.codigo_para_entrar
           set intentos = intentos + 1,
               usado_en = case when ${acierta} then ${contexto.ahora.toISOString()}::timestamptz end
         where id = ${fila.id}::uuid
      `,
    );
    if (!acierta || fila.persona_id === null) {
      throw falloQueSeGuarda('codigo_incorrecto', {
        porque: 'Mira que sea el del último correo.',
      });
    }

    const llave = await confiarEnEsteAparato(contexto, fila.persona_id);
    await comoEsaPersona(contexto, fila.persona_id);
    const nombre = await suNombre(contexto, fila.persona_id);
    await comoEsaPersona(contexto, null);
    return { llave, nombre };
  },
});

// ── 3 · El PIN ───────────────────────────────────────────────────────────────

export interface EntradaEntrarConPin {
  readonly llave: string;
  readonly pin: string;
  readonly aparato?: z.infer<typeof elAparato> | undefined;
}

export const entrarEnEstookConPin = comando<
  EntradaEntrarConPin,
  /** Si la próxima vez hará falta otro código: la app olvida la llave, que ya no vale. */
  SalidaEntrar & { readonly codigoCadaVez: boolean }
>({
  nombre: 'entrar_en_estook_con_pin',
  entrada: z
    .object({
      llave: z.string().trim().min(20).max(200),
      pin: z.string().regex(/^[0-9]{6}$/),
      aparato: elAparato.optional(),
    })
    .strict(),
  sinSesion: true,
  // Devuelve el token de sesión: no se recuerda.
  conSecreto: true,

  async ejecutar(contexto, entrada) {
    if (!(await sePuedeEntrarConPin(contexto))) {
      throw new FalloDeAplicacion('todavia_no_disponible');
    }
    const huella = await huellaDeToken(entrada.llave);
    const [confiado] = await enNombreDelSistema(
      contexto,
      () => contexto.sql<{ id: string; persona_id: string; sin_estrenar: boolean }[]>`
        select id::text as id, persona_id::text as persona_id,
               usado_en is null and creado_en > ${dentroDe(
                 contexto,
                 -ENTRAR_CON_PIN.minutosDelCodigo * 60_000,
               )}::timestamptz as sin_estrenar
          from estook.aparato_de_confianza
         where huella = ${huella} and caduca_en > ${contexto.ahora.toISOString()}::timestamptz
      `,
    );
    if (confiado === undefined) throw new FalloDeAplicacion('aparato_sin_confirmar');
    const personaId = confiado.persona_id;

    await comoEsaPersona(contexto, personaId);
    const [persona] = await contexto.sql<{ correo: string | null; activa: boolean }[]>`
      select correo, activa from estook.persona where id = ${personaId}::uuid
    `;
    const puestos = await susPuestos(contexto, personaId);
    const suyos =
      persona === undefined || persona.correo === null
        ? []
        : await susPines(contexto, personaId, persona.correo);
    await comoEsaPersona(contexto, null);
    if (persona === undefined || !persona.activa || persona.correo === null) {
      throw new FalloDeAplicacion('aparato_sin_confirmar');
    }
    if (puestos.length === 0) throw new FalloDeAplicacion('sin_negocio');
    const codigoCadaVez = pideElCodigoCadaVez(puestos);
    if (codigoCadaVez && !confiado.sin_estrenar)
      throw new FalloDeAplicacion('aparato_sin_confirmar');

    // **La fila se coge antes de mirar el PIN**: mil intentos a la vez pasan de uno en uno,
    // y pasado el tope ya no se compara nada.
    const [cuenta] = await enNombreDelSistema(
      contexto,
      () => contexto.sql<{ intentos: number; bloqueada: boolean }[]>`
        insert into estook.entrada_con_pin (persona_id) values (${personaId}::uuid)
        on conflict (persona_id) do update set persona_id = excluded.persona_id
        returning intentos_fallidos::int as intentos, bloqueada_en is not null as bloqueada
      `,
    );
    if (cuenta?.bloqueada !== false) throw new FalloDeAplicacion('pin_bloqueado');

    // El de cualquiera de sus locales vale, y entra en ese.
    let elLocal: string | null = null;
    for (const suyo of suyos) {
      if ((await comprobar(entrada.pin, suyo.huella)) && elLocal === null) elLocal = suyo.localId;
    }

    if (elLocal === null) {
      const fallos = cuenta.intentos + 1;
      const quedan = ENTRAR_CON_PIN.intentos - fallos;
      await enNombreDelSistema(
        contexto,
        () => contexto.sql`
          update estook.entrada_con_pin
             set intentos_fallidos = ${fallos},
                 bloqueada_en = case when ${quedan <= 0}
                   then ${contexto.ahora.toISOString()}::timestamptz end
           where persona_id = ${personaId}::uuid
        `,
      );
      // Conservando la cuenta: si el fallo la deshiciera, el PIN no se bloquearía nunca.
      if (quedan <= 0) throw falloQueSeGuarda('pin_bloqueado');
      throw falloQueSeGuarda('pin_incorrecto', {
        quedan,
        porque: quedan === 1 ? 'Te queda 1 intento.' : `Te quedan ${String(quedan)} intentos.`,
      });
    }

    await enNombreDelSistema(
      contexto,
      () => contexto.sql`
        delete from estook.entrada_con_pin where persona_id = ${personaId}::uuid
      `,
    );
    // La llave de quien necesita código cada vez se gasta **antes** de abrir la sesión: de dos
    // a la vez con el mismo código, la segunda ya no la encuentra.
    if (codigoCadaVez) {
      const gastada = await enNombreDelSistema(
        contexto,
        () => contexto.sql<{ id: string }[]>`
          delete from estook.aparato_de_confianza where id = ${confiado.id}::uuid
          returning id::text as id
        `,
      );
      if (gastada.length === 0) throw new FalloDeAplicacion('aparato_sin_confirmar');
    }
    // Quien entra con PIN puede no tener contraseña, o tener una puesta por otro: no se le
    // pide cambiarla, que no es la que ha usado.
    const salida = await abrirLaSesion(
      contexto,
      { personaId, debeCambiarClave: false, localDelPin: elLocal },
      'pin',
      entrada.aparato,
    );
    // El aparato de «Mis aparatos», para olvidarlo al cerrar su sesión; y tres meses más.
    await enNombreDelSistema(
      contexto,
      () => contexto.sql`
        update estook.aparato_de_confianza c
           set usado_en = ${contexto.ahora.toISOString()}::timestamptz,
               caduca_en = ${hastaCuando(contexto)}::timestamptz,
               dispositivo_id = coalesce(
                 (select d.id from estook.dispositivo d
                   where d.persona_id = ${personaId}::uuid
                     and d.huella = ${entrada.aparato?.huella ?? null}
                     and d.revocado_en is null),
                 c.dispositivo_id)
         where c.id = ${confiado.id}::uuid
      `,
    );
    return { ...salida, codigoCadaVez };
  },
});
