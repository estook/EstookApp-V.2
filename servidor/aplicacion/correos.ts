import {
  MINUTOS_DEL_CODIGO_DE_REGISTRO,
  type CifraDelCorreo,
  type CorreoDeLaCuenta,
} from '@estook/dominio';
import type { CorreoParaMandar } from '../infraestructura/correo.ts';

/**
 * Los correos que manda Estook al crear una cuenta (0042).
 *
 * Cortos, en español de España y sin nada que pinchar salvo lo imprescindible: un
 * correo con un código no necesita botones, y un enlace que «confirma tu cuenta»
 * es la forma exacta que tiene un correo falso. Se dice **qué hacer si no lo has
 * pedido tú**, que es lo primero que se pregunta quien lo recibe sin esperarlo.
 */

/** Lo que se mete en el HTML se escapa: un nombre es texto de otra persona. */
function escapar(texto: string): string {
  return texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * El logo de arriba, en todos los de Estook (0278). **Un PNG de la web y no un SVG**, que casi ningún programa de
 * correo pinta, y al doble de como se ve, para las pantallas finas. Quien no cargue las imágenes lee «Estook». Lo
 * saca `herramientas/iconos-de-marca.mjs`.
 */
const EL_LOGO =
  '<p style="margin:0 0 26px;font-size:20px;font-weight:700"><img src="https://estook.com/marca/estook-logo-correo.png" ' +
  'width="132" height="28" alt="Estook" style="display:block;width:132px;height:auto;border:0"></p>';

/** `pie`: lo que va detrás de «estook.com», ya en HTML. */
function envolver(parrafos: readonly string[], pie = ''): string {
  // Una tabla no puede ir dentro de un párrafo: el programa de correo lo rompería.
  const cuerpo = parrafos
    .map((p) =>
      p.startsWith('<table')
        ? `<div style="margin:0 0 16px">${p}</div>`
        : `<p style="margin:0 0 16px">${p}</p>`,
    )
    .join('');
  return [
    '<!doctype html><html lang="es"><body style="margin:0;padding:24px;background:#f5f3ef;',
    'font-family:Montserrat,Helvetica,Arial,sans-serif;color:#1d2a2e;font-size:16px;line-height:1.5">',
    '<div style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:12px;padding:32px">',
    EL_LOGO,
    cuerpo,
    `<p style="margin:24px 0 0;color:#6b7478;font-size:13px">Estook · <a href="https://estook.com/" style="color:inherit">estook.com</a>${pie}</p>`,
    '</div></body></html>',
  ].join('');
}

export function correoConElCodigo(para: string, nombre: string, codigo: string): CorreoParaMandar {
  const saludo = `Hola, ${nombre}:`;
  const texto = [
    saludo,
    '',
    `Tu código para crear tu cuenta de Estook es ${codigo}.`,
    `Vale durante ${MINUTOS_DEL_CODIGO_DE_REGISTRO} minutos.`,
    '',
    'Si no has sido tú, no hagas nada: sin este código no se crea ninguna cuenta.',
  ].join('\n');

  return {
    para,
    asunto: `${codigo} es tu código de Estook`,
    texto,
    html: envolver([
      escapar(saludo),
      'Tu código para crear tu cuenta de Estook es:',
      `<span style="font-size:32px;font-weight:700;letter-spacing:.2em">${codigo}</span>`,
      `Vale durante ${MINUTOS_DEL_CODIGO_DE_REGISTRO} minutos.`,
      'Si no has sido tú, no hagas nada: sin este código no se crea ninguna cuenta.',
    ]),
  };
}

/**
 * **La bienvenida**, al crear la cuenta (0278): que ya la tiene, con qué correo entra y el botón. Lo legal, al final
 * y en pequeño: los tres textos, sin contar lo aceptado.
 */
export function correoDeBienvenida(
  para: string,
  nombre: string,
  negocio: string,
): CorreoParaMandar {
  const legales = [
    ['Condiciones de uso', 'https://estook.com/condiciones/'],
    ['Contrato de datos', 'https://estook.com/contrato-de-datos/'],
    ['Privacidad', 'https://estook.com/privacidad/'],
  ] as const;
  const saludo = `Hola, ${nombre}:`;
  const entra = 'Entra cuando quieras con este correo:';
  const ayuda = 'Si necesitas algo, contesta a este correo.';
  return {
    para,
    asunto: 'Ya tienes tu cuenta de Estook',
    texto: [
      saludo,
      `Ya tienes tu cuenta, con el negocio ${negocio}.`,
      `${entra} https://estook.com/app/`,
      ayuda,
      legales.map(([que, donde]) => `${que}: ${donde}`).join('\n'),
    ].join('\n\n'),
    html: envolver(
      [
        escapar(saludo),
        `Ya tienes tu cuenta, con el negocio <strong>${escapar(negocio)}</strong>.`,
        escapar(entra),
        botonDelEnlace('https://estook.com/app/', 'Entrar en Estook'),
        escapar(ayuda),
      ],
      `<br>${legales.map(([que, donde]) => `<a href="${donde}" style="color:inherit">${que}</a>`).join(' · ')}`,
    ),
  };
}

/**
 * A quien intenta crear una cuenta con un correo que **ya tiene** una.
 *
 * La pantalla contesta exactamente lo mismo que si no la tuviera («te hemos
 * mandado un código»), para que nadie pueda averiguar qué correos usan Estook
 * probando direcciones. Quien de verdad es el dueño del correo se entera aquí.
 */
export function correoDeYaTienesCuenta(para: string): CorreoParaMandar {
  const texto = [
    'Hola:',
    '',
    'Alguien ha intentado crear una cuenta de Estook con este correo, pero ya tienes una.',
    'Entra en https://estook.com/app/ con tu correo y tu contraseña, o con Google.',
    '',
    'Si no has sido tú, no hagas nada: no se ha creado nada ni se ha cambiado tu cuenta.',
  ].join('\n');

  return {
    para,
    asunto: 'Ya tienes una cuenta de Estook',
    texto,
    html: envolver([
      'Hola:',
      'Alguien ha intentado crear una cuenta de Estook con este correo, pero <strong>ya tienes una</strong>.',
      'Entra en <a href="https://estook.com/app/">estook.com/app</a> con tu correo y tu contraseña, o con Google.',
      'Si no has sido tú, no hagas nada: no se ha creado nada ni se ha cambiado tu cuenta.',
    ]),
  };
}

/**
 * Los correos del pago (0048): el de cada día de impago, el de solo lectura y el de
 * fin de prueba. El texto lo escribe el dominio (`elCorreoDeHoy`); aquí se pinta, con
 * lo que va entre dos asteriscos en negrita y un enlace a Ajustes → Suscripción.
 */
export function correoDeLaCuenta(para: string, correo: CorreoDeLaCuenta): CorreoParaMandar {
  const enlace = 'https://estook.com/app/#/ajustes/suscripcion';
  const sinMarcas = (texto: string) => texto.replace(/\*\*(.+?)\*\*/g, '$1');
  const conNegrita = (texto: string) =>
    escapar(texto).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');

  return {
    para,
    asunto: correo.asunto,
    texto: [...correo.parrafos.map(sinMarcas), enlace].join('\n\n'),
    html: envolver([
      ...correo.parrafos.map(conNegrita),
      `<a href="${enlace}" style="display:inline-block;background:#ff7a00;color:#1d2a2e;font-weight:700;text-decoration:none;padding:12px 20px;border-radius:10px">Ir a mi suscripción</a>`,
    ]),
  };
}

// ── A2 · Cambiar el correo de acceso, con doble confirmación (0041) ─────────

/** El enlace de la app para confirmar o parar el cambio: el token va tras la almohadilla. */
export function enlaceDelCambioDeCorreo(que: 'confirmar' | 'parar', token: string): string {
  return `https://estook.com/app/#/correo?${que}=${encodeURIComponent(token)}`;
}

/** Al correo **nuevo**: confirmarlo es lo que lo cambia. */
export function correoParaConfirmarElNuevo(
  para: string,
  nombre: string,
  enlace: string,
): CorreoParaMandar {
  const saludo = `Hola, ${nombre}:`;
  const frase =
    'Estook va a cambiar el correo con el que entras a este. Para que el cambio se haga, confírmalo desde aquí en las próximas 24 horas.';
  return {
    para,
    asunto: 'Confirma tu nuevo correo de Estook',
    texto: [saludo, '', frase, '', enlace, '', 'Si no lo has pedido tú, no hagas nada.'].join('\n'),
    html: envolver([
      escapar(saludo),
      escapar(frase),
      `<a href="${escapar(enlace)}" style="display:inline-block;background:#ff7a00;color:#1d2a2e;font-weight:700;text-decoration:none;padding:12px 20px;border-radius:10px">Confirmar el correo</a>`,
      'Si no lo has pedido tú, no hagas nada.',
    ]),
  };
}

/** Al correo **de ahora**: el aviso, y un enlace para pararlo si no ha sido quien entra. */
export function correoDeAvisoAlDeAhora(
  para: string,
  nombre: string,
  nuevo: string,
  enlace: string,
): CorreoParaMandar {
  const saludo = `Hola, ${nombre}:`;
  const frase = `Nos han pedido cambiar el correo con el que entras en Estook a ${nuevo}. Si lo has pedido tú, no hagas nada. Si no, páralo desde aquí: tu cuenta se queda como está.`;
  return {
    para,
    asunto: 'Van a cambiar tu correo de Estook',
    texto: [saludo, '', frase, '', enlace].join('\n'),
    html: envolver([
      escapar(saludo),
      escapar(frase),
      `<a href="${escapar(enlace)}" style="display:inline-block;background:#1d2a2e;color:#ffffff;font-weight:700;text-decoration:none;padding:12px 20px;border-radius:10px">No he sido yo: pararlo</a>`,
    ]),
  };
}

// ── El PIN y la contraseña (0109) ──────────────────────────────────────────

/** El enlace de la app para ponerse la contraseña o sacar el PIN: el token, tras la almohadilla. */
export function enlaceDeAcceso(que: 'contrasena' | 'pin' | 'invitacion', token: string): string {
  return `https://estook.com/app/#/correo?${que}=${encodeURIComponent(token)}`;
}

function botonDelEnlace(enlace: string, texto: string): string {
  return `<a href="${escapar(enlace)}" style="display:inline-block;background:#ff7a00;color:#1d2a2e;font-weight:700;text-decoration:none;padding:12px 20px;border-radius:10px">${escapar(texto)}</a>`;
}

/** «He olvidado mi contraseña», o ponerse la primera: el enlace, de un uso. */
export function correoConElEnlaceDeLaContrasena(
  para: string,
  nombre: string,
  enlace: string,
  minutos: number,
  yaTeniaUna: boolean,
): CorreoParaMandar {
  const saludo = nombre === '' ? 'Hola:' : `Hola, ${nombre}:`;
  const frase = yaTeniaUna
    ? 'Nos has pedido cambiar tu contraseña de Estook. Ponte una nueva desde aquí:'
    : 'Nos has pedido ponerte una contraseña para entrar en Estook. Póntela desde aquí:';
  const vale = `El enlace sirve una vez y vale durante ${String(minutos)} minutos. Al ponerla, se cierran las sesiones que tuvieras abiertas.`;
  const siNo = 'Si no has sido tú, no hagas nada: tu contraseña no cambia.';
  return {
    para,
    asunto: yaTeniaUna ? 'Tu contraseña nueva de Estook' : 'Ponte tu contraseña de Estook',
    texto: [saludo, '', frase, '', enlace, '', vale, '', siNo].join('\n'),
    html: envolver([
      escapar(saludo),
      escapar(frase),
      botonDelEnlace(enlace, 'Poner mi contraseña'),
      escapar(vale),
      escapar(siNo),
    ]),
  };
}

/**
 * Otra empresa le ha dado acceso, y su contraseña se la había puesto la primera (0221): esa ya no vale.
 * Sin enlace que caduque: puede leerlo mañana, y poner la suya desde la pantalla de entrar.
 */
export function correoDeOtraEmpresa(para: string): CorreoParaMandar {
  const lineas = [
    'Hola:',
    'Otro negocio te ha dado acceso en Estook. Tu cuenta es la misma, y con ella entras en los dos.',
    'La contraseña que tenías te la puso el primero. Para que solo la sepas tú, ha dejado de valer.',
    'Pon la tuya: en la pantalla de entrar, toca «He olvidado mi contraseña».',
  ];
  return {
    para,
    asunto: 'Pon tu contraseña de Estook',
    texto: [...lineas, 'https://estook.com/app/'].join('\n\n'),
    html: envolver([
      ...lineas.map(escapar),
      botonDelEnlace('https://estook.com/app/', 'Ir a Estook'),
    ]),
  };
}

/** «Bar Puerto», «Bar Puerto y Bar Playa», «Bar Puerto, Bar Playa y 3 más». */
function losLocalesEnUnaLinea(locales: readonly string[]): string {
  if (locales.length > 4) {
    return `${locales.slice(0, 3).join(', ')} y ${String(locales.length - 3)} más`;
  }
  const ultimo = locales.at(-1) ?? '';
  return locales.length < 2 ? ultimo : `${locales.slice(0, -1).join(', ')} y ${ultimo}`;
}

/** Quién invita, a qué y con qué puesto (0284). El enlace es lo único que se pulsa, y abrirlo no acepta nada. */
export function correoDeInvitacion(la: {
  readonly para: string;
  readonly nombre: string;
  readonly deQuien: string;
  readonly negocio: string;
  readonly puesto: string;
  readonly locales: readonly string[];
  readonly enlace: string;
  readonly dias: number;
}): CorreoParaMandar {
  const saludo = `Hola, ${la.nombre}:`;
  const frase = `${la.deQuien} te invita a llevar ${la.negocio} en Estook.`;
  const puesto =
    la.locales.length === 0
      ? `Tu puesto: ${la.puesto}.`
      : `Tu puesto: ${la.puesto}, en ${losLocalesEnUnaLinea(la.locales)}.`;
  const vale = `El enlace sirve una vez y vale ${String(la.dias)} días.`;
  const siNo = `Si no conoces a ${la.deQuien}, no hagas nada: sin aceptar no se crea ninguna cuenta.`;
  return {
    para: la.para,
    asunto: `${la.deQuien} te invita a llevar ${la.negocio} en Estook`,
    texto: [saludo, frase, puesto, la.enlace, vale, siNo].join('\n\n'),
    html: envolver([
      escapar(saludo),
      `<strong>${escapar(la.deQuien)}</strong> te invita a llevar <strong>${escapar(la.negocio)}</strong> en Estook.`,
      escapar(puesto),
      botonDelEnlace(la.enlace, 'Ver la invitación'),
      escapar(vale),
      escapar(siNo),
    ]),
  };
}

/** A los propietarios que ya estaban, cuando otro acepta (0284). */
export function correoDeOtroPropietario(
  para: string,
  nombre: string,
  nuevo: { readonly nombre: string; readonly correo: string; readonly negocio: string },
): CorreoParaMandar {
  const lineas = [
    `Hola, ${nombre}:`,
    `${nuevo.nombre} (${nuevo.correo}) ya lleva ${nuevo.negocio} en Estook como propietario: ve y cambia lo mismo que tú, también el plan y los pagos.`,
    'Si no lo esperabas, quítale el acceso en Ajustes › Empresa y seguridad › Propietarios y managers.',
  ];
  return {
    para,
    asunto: `${nuevo.nombre} ya lleva ${nuevo.negocio} en Estook`,
    texto: [...lineas, 'https://estook.com/app/#/ajustes/organizacion'].join('\n\n'),
    html: envolver([
      ...lineas.map(escapar),
      botonDelEnlace('https://estook.com/app/#/ajustes/organizacion', 'Ver quién lo lleva'),
    ]),
  };
}

/**
 * A quien pide recuperar la contraseña con un correo **que no tiene cuenta**.
 *
 * La pantalla dice lo mismo que si la tuviera, para que nadie averigüe qué correos usan
 * Estook; quien de verdad es el dueño del correo se entera aquí (como `correoDeYaTienesCuenta`).
 */
export function correoDeSinCuenta(
  para: string,
  que: 'contrasena' | 'pin' | 'entrar',
): CorreoParaMandar {
  const loPedido = {
    contrasena: 'recuperar la contraseña de Estook',
    pin: 'un PIN nuevo de Estook',
    entrar: 'entrar en Estook',
  }[que];
  const frase = `Alguien ha pedido ${loPedido} con este correo, pero no hay ninguna cuenta con él.`;
  const otra =
    'Si trabajas en un local con Estook, a lo mejor te dieron de alta con otro correo: pregúntaselo a quien lo lleva. Y si quieres crear tu cuenta, es en estook.com/app.';
  const siNo = 'Si no has sido tú, no hagas nada.';
  return {
    para,
    asunto: 'No hay ninguna cuenta de Estook con este correo',
    texto: ['Hola:', '', frase, otra, '', siNo].join('\n'),
    html: envolver(['Hola:', escapar(frase), escapar(otra), escapar(siNo)]),
  };
}

/**
 * «He olvidado mi PIN». Pedido en un aparato del local, el enlace de ese local; pedido en la
 * puerta de Estook (0200), uno por cada local donde trabaja: el PIN es de cada local.
 */
export function correoConElEnlaceDelPin(
  para: string,
  nombre: string,
  enlaces: readonly { readonly local: string; readonly enlace: string }[],
  minutos: number,
): CorreoParaMandar {
  const saludo = nombre === '' ? 'Hola:' : `Hola, ${nombre}:`;
  const uno = enlaces.length === 1 ? enlaces[0] : undefined;
  const frase =
    uno !== undefined
      ? `Nos has pedido un PIN nuevo de ${uno.local}. Ábrelo desde aquí:`
      : 'Nos has pedido un PIN nuevo. Elige el local:';
  const vale = `Sirve una vez y vale durante ${String(minutos)} minutos. Al sacar el nuevo, el de antes deja de valer en ese local.`;
  const siNo = 'Si no has sido tú, no hagas nada: tu PIN no cambia.';
  return {
    para,
    asunto: uno !== undefined ? `Tu PIN nuevo de ${uno.local}` : 'Tu PIN nuevo de Estook',
    texto: [
      saludo,
      '',
      frase,
      '',
      ...enlaces.map((e) => (uno !== undefined ? e.enlace : `${e.local}: ${e.enlace}`)),
      '',
      vale,
      '',
      siNo,
    ].join('\n'),
    html: envolver([
      escapar(saludo),
      escapar(frase),
      ...enlaces.map((e) =>
        botonDelEnlace(e.enlace, uno !== undefined ? 'Ver mi PIN nuevo' : `PIN de ${e.local}`),
      ),
      escapar(vale),
      escapar(siNo),
    ]),
  };
}

// ── Entrar con PIN (0200) ───────────────────────────────────────────────────

/**
 * El código que se escribe antes del PIN: la primera vez en cada aparato o, a quien lleva algún
 * local, cada vez que entra (0228). Aquí se le dice cuál de las dos es la suya; la pantalla no
 * puede, que diría qué correos existen.
 */
export function correoConElCodigoParaEntrar(
  para: string,
  nombre: string,
  codigo: string,
  minutos: number,
  cadaVez: boolean,
): CorreoParaMandar {
  const saludo = nombre === '' ? 'Hola:' : `Hola, ${nombre}:`;
  const frase = 'Tu código para entrar en Estook es:';
  const vale =
    `Vale durante ${String(minutos)} minutos. Escríbelo y después teclea tu PIN. ` +
    (cadaVez
      ? 'Por tu puesto, te llegará uno cada vez que entres con tu PIN: desde tu cuenta se ven los datos del local.'
      : 'En ese aparato no te lo volveremos a pedir: la próxima vez, solo tu PIN.');
  const siNo =
    'Si no has sido tú, no se lo des a nadie: sin este código y sin tu PIN no se puede entrar.';
  return {
    para,
    asunto: `${codigo} es tu código para entrar en Estook`,
    texto: [saludo, '', `${frase} ${codigo}`, vale, '', siNo].join('\n'),
    html: envolver([
      escapar(saludo),
      escapar(frase),
      `<span style="font-size:32px;font-weight:700;letter-spacing:.2em">${codigo}</span>`,
      escapar(vale),
      escapar(siNo),
    ]),
  };
}

/**
 * A quien ha pedido entrar con PIN y **no tiene ninguno** (0228). La pantalla dice lo mismo que a
 * todos, para no decir qué correos existen; cómo entrar se lo dice este correo.
 */
export function correoDeSinPin(para: string, nombre: string, trabaja: boolean): CorreoParaMandar {
  const saludo = nombre === '' ? 'Hola:' : `Hola, ${nombre}:`;
  const frase = trabaja
    ? 'Has pedido entrar en Estook con tu PIN, pero todavía no tienes ninguno.'
    : 'Has pedido entrar en Estook con tu PIN, pero ahora mismo no trabajas en ningún local, y el PIN es de cada local.';
  const como = trabaja
    ? 'Para tener uno, ve a https://estook.com/app/, elige «PIN» y después «He olvidado mi PIN». También puedes entrar ya con tu contraseña o con Google.'
    : 'Si crees que es un error, díselo a quien lleva tu local. En https://estook.com/app/ también puedes entrar con tu contraseña o con Google.';
  const siNo = 'Si no has sido tú, no hagas nada: nadie ha entrado.';
  return {
    para,
    asunto: trabaja
      ? 'Todavía no tienes un PIN en Estook'
      : 'Ahora mismo no tienes ningún PIN en Estook',
    texto: [saludo, '', frase, '', como, '', siNo].join('\n'),
    html: envolver([
      escapar(saludo),
      escapar(frase),
      escapar(como).replace(
        'https://estook.com/app/',
        '<a href="https://estook.com/app/">estook.com/app</a>',
      ),
      escapar(siNo),
    ]),
  };
}

// ── R · El correo de un aviso (0052) ────────────────────────────────────────

export interface AvisoParaElCorreo {
  readonly titulo: string;
  readonly detalle: string | null;
  /** A dónde lleva dentro de la app: `/almacen/compras/pedidos?pedido=…`. */
  readonly ir: string | null;
  /** Las cifras de un informe (R2 · 0053): van en una tabla, encima de las frases. */
  readonly cifras?: readonly CifraDelCorreo[] | null;
  /**
   * Si es un correo de repuesto (repaso del 10-oct): el horario, que llega por correo a
   * quien no tiene Estook en el móvil aunque no lo encendiera. El pie lo dice así.
   */
  readonly deRepuesto?: boolean;
}

/**
 * La tabla de cifras de un informe, **con estilos en línea**: los programas de
 * correo quitan las hojas de estilo. El color solo acompaña a la flecha, nunca la
 * sustituye (B8): «+12 %» se lee igual sin él.
 */
function tablaDeCifras(cifras: readonly CifraDelCorreo[]): string {
  const filas = cifras
    .map((cifra) => {
      const color =
        cifra.bueno === true ? '#1f7a4d' : cifra.bueno === false ? '#b3261e' : '#6b7478';
      const cambio =
        cifra.cambio === null
          ? ''
          : `<span style="color:${color};font-size:13px;font-weight:600">${escapar(cifra.cambio)}</span>`;
      return [
        '<tr>',
        `<td style="padding:8px 0;border-bottom:1px solid #ece9e3">${escapar(cifra.nombre)}</td>`,
        `<td style="padding:8px 0;border-bottom:1px solid #ece9e3;text-align:right;font-weight:700;white-space:nowrap">${escapar(cifra.valor)}</td>`,
        `<td style="padding:8px 0 8px 12px;border-bottom:1px solid #ece9e3;text-align:right;white-space:nowrap">${cambio}</td>`,
        '</tr>',
      ].join('');
    })
    .join('');
  return `<table role="presentation" style="width:100%;border-collapse:collapse;font-size:15px">${filas}</table>`;
}

/**
 * Un aviso que alguien ha pedido recibir también por correo (0017, regla 1).
 *
 * Lo mismo que dice la campana, con un botón que lleva a resolverlo (regla 4: un
 * aviso siempre dice qué hacer) y, abajo, **cómo dejar de recibirlo**, que es lo
 * primero que busca quien recibe un correo que no esperaba.
 */
/**
 * El correo del chat (C2 · 0075): a quien no tiene el móvil puesto, sus privados y lo
 * que le nombra, sin leer, uno al día como mucho. **Sin el texto de los mensajes**, y
 * abajo cómo cambiarlo: poner el móvil, y entonces le suena ahí en vez de esto.
 */
export function correoDelChatParaMandar(
  para: string,
  dice: { readonly titulo: string; readonly detalle: string },
): CorreoParaMandar {
  const enlace = 'https://estook.com/app/#/chat';
  const ajustes = 'https://estook.com/app/#/ajustes/avisos';
  return {
    para,
    asunto: dice.titulo,
    texto: [
      'Hola:',
      '',
      dice.titulo,
      dice.detalle,
      '',
      `Ábrelo en Estook: ${enlace}`,
      '',
      `Te llega porque no tienes los avisos del móvil puestos. Si los pones, te suena en el móvil y deja de llegarte esto: ${ajustes}`,
    ].join('\n'),
    html: envolver([
      'Hola:',
      `<strong>${escapar(dice.titulo)}</strong>`,
      escapar(dice.detalle),
      `<a href="${enlace}" style="display:inline-block;background:#ff7a00;color:#1d2a2e;font-weight:700;text-decoration:none;padding:12px 20px;border-radius:10px">Abrir el chat</a>`,
      `<span style="color:#6b7478;font-size:13px">Te llega porque no tienes los avisos del móvil puestos. Si los pones en <a href="${ajustes}" style="color:#6b7478">Ajustes → Avisos</a>, te suena en el móvil y deja de llegarte esto.</span>`,
    ]),
  };
}

/**
 * El correo de cada lunes con las cifras de la semana, a cada admin (A4 · 0077, 4A).
 * Las cifras y las frases las escribe el dominio (`elCorreoDeLaSemana`); aquí se
 * pintan, con un botón al admin, donde está todo lo demás.
 */
export function correoDeVentasParaMandar(
  para: string,
  nombre: string,
  semana: {
    readonly asunto: string;
    readonly cifras: readonly CifraDelCorreo[];
    readonly frases: readonly string[];
  },
): CorreoParaMandar {
  const enlace = 'https://estook.com/admin/';
  const saludo = `Hola, ${nombre}:`;
  return {
    para,
    asunto: semana.asunto,
    texto: [
      saludo,
      '',
      'Así ha ido la semana de lunes a domingo:',
      ...semana.cifras.map(
        (c) => `· ${c.nombre}: ${c.valor}${c.cambio === null ? '' : ` (${c.cambio})`}`,
      ),
      '',
      ...semana.frases,
      '',
      `Todo, en el admin: ${enlace}`,
      '',
      'Te llega porque eres administrador de Estook.',
    ].join('\n'),
    html: envolver([
      escapar(saludo),
      'Así ha ido la semana de lunes a domingo:',
      tablaDeCifras(semana.cifras),
      ...semana.frases.map(escapar),
      `<a href="${enlace}" style="display:inline-block;background:#ff7a00;color:#1d2a2e;font-weight:700;text-decoration:none;padding:12px 20px;border-radius:10px">Abrir el admin</a>`,
      '<span style="color:#6b7478;font-size:13px">Te llega porque eres administrador de Estook.</span>',
    ]),
  };
}

export function correoDeUnAviso(para: string, aviso: AvisoParaElCorreo): CorreoParaMandar {
  const enlace = `https://estook.com/app/#${aviso.ir ?? '/'}`;
  const ajustes = 'https://estook.com/app/#/ajustes/avisos';
  const cifras = aviso.cifras ?? [];
  const texto = [
    'Hola:',
    '',
    aviso.titulo,
    ...cifras.map((c) => `· ${c.nombre}: ${c.valor}${c.cambio === null ? '' : ` (${c.cambio})`}`),
    ...(aviso.detalle === null ? [] : [aviso.detalle]),
    '',
    `Míralo en Estook: ${enlace}`,
    '',
    aviso.deRepuesto === true
      ? `Te llega por correo porque no te ha llegado en el móvil. Se cambia en Ajustes → Avisos: ${ajustes}`
      : `Te llega porque lo tienes encendido en Ajustes → Avisos: ${ajustes}`,
  ].join('\n');

  return {
    para,
    asunto: aviso.titulo,
    texto,
    html: envolver([
      'Hola:',
      `<strong>${escapar(aviso.titulo)}</strong>`,
      ...(cifras.length === 0 ? [] : [tablaDeCifras(cifras)]),
      ...(aviso.detalle === null ? [] : [escapar(aviso.detalle)]),
      `<a href="${escapar(enlace)}" style="display:inline-block;background:#ff7a00;color:#1d2a2e;font-weight:700;text-decoration:none;padding:12px 20px;border-radius:10px">Verlo en Estook</a>`,
      aviso.deRepuesto === true
        ? `<span style="color:#6b7478;font-size:13px">Te llega por correo porque no te ha llegado en el móvil. Se cambia en <a href="${ajustes}" style="color:#6b7478">Ajustes → Avisos</a>.</span>`
        : `<span style="color:#6b7478;font-size:13px">Te llega porque lo tienes encendido en <a href="${ajustes}" style="color:#6b7478">Ajustes → Avisos</a>. Desde ahí lo apagas.</span>`,
    ]),
  };
}

/**
 * **La factura, a quien la ha pedido** (0137; lo investigado, A8: por correo, si el cliente lo
 * elige). Sale a nombre del local, que es quien factura, y Estook solo la hace.
 */
/**
 * **La factura que pidió el cliente no ha pasado en Hacienda** (0141): se entera por aquí, porque ya no
 * está mirando la página. Sin repetir sus datos: solo el enlace para volver a escribirlos.
 */
export function correoDeLaFacturaNoAceptada(
  para: string,
  local: string,
  enlace: string,
): CorreoParaMandar {
  const texto = [
    'Hola:',
    '',
    `Hacienda no ha aceptado los datos que se dieron para tu factura de ${local}.`,
    '',
    `Puedes escribirlos otra vez aquí: ${enlace}`,
    '',
    `Si tienes cualquier duda, pregunta en ${local}.`,
  ].join('\n');
  return {
    para,
    asunto: `Tu factura de ${local}: revisa los datos`,
    texto,
    html: envolver([
      'Hola:',
      `Hacienda no ha aceptado los datos que se dieron para tu factura de ${escapar(local)}.`,
      `<a href="${escapar(enlace)}">Escríbelos otra vez</a>.`,
      `Si tienes cualquier duda, pregunta en ${escapar(local)}.`,
    ]),
  };
}

/**
 * Lo del trimestre, a la gestoría (0243). Dice de quién es y a quién contestar: el correo sale de Estook, y la
 * gestoría tiene que saber que es de su cliente.
 */
export function correoParaLaGestoria(
  para: string,
  que: {
    readonly local: string;
    /** «4.º trimestre de 2026». */
    readonly trimestre: string;
    readonly quien: string;
    readonly suCorreo: string | null;
    readonly adjunto: { readonly nombre: string; readonly base64: string };
  },
): CorreoParaMandar {
  const responder =
    que.suCorreo === null
      ? `Si tienes cualquier duda, pregunta a ${que.quien}, de ${que.local}.`
      : `Si tienes cualquier duda, escribe a ${que.quien}: ${que.suCorreo}.`;
  const loQueVa = `Van adjuntos los datos del ${que.trimestre} de ${que.local}, preparados con Estook.`;
  const revisar = 'Si hay algo que revisar, está dicho dentro.';
  return {
    para,
    asunto: `${que.local} · ${que.trimestre}`,
    texto: ['Hola:', '', loQueVa, revisar, '', responder].join('\n'),
    html: envolver(['Hola:', escapar(loQueVa), revisar, escapar(responder)]),
    adjuntos: [que.adjunto],
  };
}

export function correoConElDocumento(
  para: string,
  local: string,
  numero: string,
  adjunto: { readonly nombre: string; readonly base64: string },
): CorreoParaMandar {
  const texto = [
    'Hola:',
    '',
    `Te mandamos adjunto el documento ${numero} de ${local}.`,
    '',
    `Si tienes cualquier duda, pregunta en ${local}: es quien lo ha emitido.`,
  ].join('\n');
  return {
    para,
    asunto: `${numero} · ${local}`,
    texto,
    html: envolver([
      'Hola:',
      `Te mandamos adjunto el documento <strong>${escapar(numero)}</strong> de ${escapar(local)}.`,
      `Si tienes cualquier duda, pregunta en ${escapar(local)}: es quien lo ha emitido.`,
    ]),
    adjuntos: [adjunto],
  };
}
