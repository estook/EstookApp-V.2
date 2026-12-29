import { centimos, conSimbolo, elMesEnLetra, enMinuscula } from '@estook/dominio';

/**
 * Lo que se ha hecho en el admin, dicho en una frase (0245).
 *
 * Hasta la 0245 solo tenían frase seis acciones y las demás salían con su nombre de dentro: «Ada ver
 * lo cobrado». Aquí están todas, y `auditoria.prueba.ts` lee los comandos del servidor: **una acción
 * nueva sin frase es un rojo**. Los nombres propios van aparte del texto, para pintarlos en negrita.
 */

export type TemaDeLaAuditoria = 'dinero' | 'clientes' | 'vendedores' | 'accesos';

export interface LineaDelAdmin {
  readonly id: string;
  readonly ocurridoEn: string;
  readonly quien: string | null;
  readonly accion: string;
  readonly entidad: string;
  readonly entidadId: string | null;
  /** Falta si la API es de antes de la 0245: se pinta igual, sin su color. */
  readonly tema?: TemaDeLaAuditoria;
  readonly sobreQuien: string | null;
  readonly antes: Record<string, unknown> | null;
  readonly despues: Record<string, unknown> | null;
  readonly motivo: string | null;
  readonly ip: string | null;
}

/** Un trozo de la frase: el texto, o un nombre propio. */
export type Trozo = string | { readonly nombre: string };

const n = (nombre: string): Trozo => ({ nombre });
const texto = (valor: unknown): string | null =>
  typeof valor === 'string' && valor.trim() !== '' ? valor : null;
const numero = (valor: unknown): number | null => (typeof valor === 'number' ? valor : null);
const cuantos = (cuantas: number, uno: string, varios: string): string =>
  `${String(cuantas)} ${cuantas === 1 ? uno : varios}`;

type Frase = (linea: LineaDelAdmin) => readonly Trozo[];

/** Sobre quién fue, o cómo decirlo si ya no se puede leer su nombre. */
const deQuien = (linea: LineaDelAdmin, siNoEsta: string): Trozo =>
  linea.sobreQuien === null ? siNoEsta : n(linea.sobreQuien);
const elCliente = (linea: LineaDelAdmin) => deQuien(linea, 'un cliente');
const elVendedor = (linea: LineaDelAdmin) => deQuien(linea, 'un vendedor');
const laPersona = (linea: LineaDelAdmin) => deQuien(linea, 'alguien');

const DATOS_DE_CONTACTO: readonly (readonly [string, string])[] = [
  ['responsable', 'el responsable'],
  ['telefono', 'el teléfono'],
  ['correo', 'el correo'],
  ['tipo', 'el tipo de negocio'],
];

/** «el teléfono y el correo»: lo que de verdad ha cambiado al guardar una ficha. */
function loQueCambia({ antes, despues }: LineaDelAdmin): string {
  const cambian = DATOS_DE_CONTACTO.filter(
    ([clave]) => (antes?.[clave] ?? null) !== (despues?.[clave] ?? null),
  ).map(([, nombre]) => nombre);
  if (cambian.length === 0) return 'los datos';
  return cambian.length === 1
    ? (cambian[0] ?? '')
    : `${cambian.slice(0, -1).join(', ')} y ${cambian.at(-1) ?? ''}`;
}

const editar: Frase = (l) => {
  const nombreNuevo = texto(l.despues?.['nombre']);
  const nombreViejo = texto(l.antes?.['nombre']);
  if (nombreNuevo !== null && nombreViejo !== null && nombreNuevo !== nombreViejo) {
    return ['cambió el nombre de ', n(nombreViejo), ' a ', n(nombreNuevo)];
  }
  return [`cambió ${loQueCambia(l)} de `, l.entidad === 'vendedor' ? elVendedor(l) : elCliente(l)];
};

/** «noviembre de 2026: 155,40 €». */
function losGastosDe(l: LineaDelAdmin): readonly Trozo[] {
  const total = numero(l.despues?.['total']);
  return [
    elMesEnLetra(texto(l.despues?.['mes']) ?? '2026-12'),
    total === null ? '' : `: ${conSimbolo(centimos(total))}`,
  ];
}

const fogon =
  (verbo: string): Frase =>
  (l) => [`${verbo} Fogón para `, l.entidad === 'cliente' ? elCliente(l) : 'todos'];

/** Los de antes de la 0247 apuntaban solo el descuento; los de ahora, la oferta en palabras. */
function laOferta(despues: LineaDelAdmin['despues']): string {
  const oferta = texto(despues?.['oferta']);
  if (oferta === null) return elDescuento(despues?.['descuento']);
  return oferta === 'Sin descuento' ? ', sin descuento' : `: ${enMinuscula(oferta)}`;
}

function elDescuento(descuento: unknown): string {
  const cuanto = numero(descuento) ?? 0;
  if (cuanto === 0) return ', sin descuento';
  if (cuanto === 100) return ', con el primer mes gratis';
  return `: ${String(cuanto)} % menos el primer mes`;
}

export const FRASES: Readonly<Record<string, Frase>> = {
  // ── Accesos ────────────────────────────────────────────────────────────────
  entrar: () => ['entró en el admin'],
  dar_acceso: (l) => [
    'dio acceso total a ',
    laPersona(l),
    l.despues?.['personaNueva'] === true ? ', con cuenta nueva' : '',
  ],
  quitar_acceso: (l) => ['quitó el acceso a ', laPersona(l)],
  // Los dos rescates de `bd:dar-admin`, que solo hace la consola.
  poner_clave_nueva: (l) => ['le puso una contraseña de un solo uso a ', laPersona(l)],
  quitar_segundo_factor: (l) => [
    'le quitó el segundo factor a ',
    laPersona(l),
    ', para volver a montarlo',
  ],

  // ── Dinero ─────────────────────────────────────────────────────────────────
  ver_lo_cobrado: () => ['miró lo cobrado'],
  cambiar_oferta: (l) => [
    l.despues?.['activa'] === true
      ? `encendió la oferta de prueba, con ${cuantos(numero(l.despues['dias']) ?? 0, 'día', 'días')}`
      : 'apagó la oferta de prueba',
  ],
  cambiar_descuento_general: (l) => {
    if (l.despues?.['activo'] !== true) return ['apagó el descuento para todos'];
    const oferta = texto(l.despues['oferta']);
    const hasta = texto(l.despues['hasta']);
    return [
      l.antes?.['activo'] === true
        ? 'cambió el descuento para todos'
        : 'encendió el descuento para todos',
      oferta === null ? '' : `: ${enMinuscula(oferta)}`,
      hasta === null ? '' : `, hasta el ${comoSeLlamaElDia(hasta, undefined)}`,
    ];
  },
  cumplir_condicion: (l) => [
    `dio por cumplida la condición ${l.entidadId ?? ''} de las once para facturar`,
  ],
  quitar_condicion: (l) => [`quitó la condición ${l.entidadId ?? ''} de las once para facturar`],
  guardar_el_productor: (l) => [
    l.despues?.['firmada'] === true
      ? 'guardó los datos de quien hace Estook, con la declaración firmada'
      : 'guardó los datos de quien hace Estook, para la facturación',
  ],
  poner_la_empresa_de_pruebas: (l) => [
    'puso la empresa de pruebas en ',
    deQuien(l, 'un local de la casa'),
  ],
  quitar_la_empresa_de_pruebas: (l) => [
    'quitó la empresa de pruebas de ',
    deQuien(l, 'un local de la casa'),
  ],
  pasar_a_real: (l) => ['pasó a real la facturación de ', deQuien(l, 'una empresa')],

  // ── Clientes ───────────────────────────────────────────────────────────────
  editar,
  anotar: (l) => ['escribió una nota en ', elCliente(l)],
  alargar_la_prueba: (l) => [
    `dio ${cuantos(numero(l.despues?.['dias']) ?? 0, 'día', 'días')} más de prueba a `,
    elCliente(l),
  ],
  de_la_casa: (l) => ['puso ', elCliente(l), ' como cuenta de la casa: no se le cobra'],
  deja_de_ser_de_la_casa: (l) => ['quitó ', elCliente(l), ' de las cuentas de la casa'],
  cancelar_al_acabar: (l) => ['canceló ', elCliente(l), ' para cuando acabe lo pagado'],
  reanudar: (l) => ['deshizo la cancelación de ', elCliente(l)],
  pedir_cambio_de_correo: (l) => {
    const nuevo = texto(l.despues?.['correo']);
    return [
      'pidió cambiar un correo de acceso de ',
      elCliente(l),
      ...(nuevo === null ? [] : [' a ', n(nuevo)]),
    ];
  },
  confirmar_los_gastos: (l) => ['confirmó los gastos de ', ...losGastosDe(l)],
  guardar_los_gastos: (l) => ['escribió los gastos de ', ...losGastosDe(l)],
  exportar: (l) => [
    'exportó la lista de clientes: ',
    cuantos(numero(l.despues?.['cuantos']) ?? 0, 'cliente', 'clientes'),
  ],
  calcular_el_uso: () => ['volvió a calcular la actividad de los clientes'],
  encender_fogon: fogon('encendió'),
  apagar_fogon: fogon('apagó'),

  // ── Vendedores ─────────────────────────────────────────────────────────────
  crear: (l) => {
    const comision = texto(l.despues?.['comision']);
    return [
      'dio de alta a ',
      elVendedor(l),
      ' entre los vendedores',
      comision === null ? '' : `, con ${enMinuscula(comision)}`,
    ];
  },
  cambiar_la_comision: (l) => {
    const antes = texto(l.antes?.['comision']);
    return [
      antes === null ? 'puso la comisión de ' : 'cambió la comisión de ',
      elVendedor(l),
      `: ${enMinuscula(texto(l.despues?.['comision']) ?? '')}`,
      antes === null ? '' : `. Antes, ${enMinuscula(antes)}`,
    ];
  },
  subir_el_contrato: (l) => ['subió el contrato de la comisión de ', elVendedor(l)],
  ver_el_contrato: (l) => ['abrió el contrato de la comisión de ', elVendedor(l)],
  apuntar_el_pago: (l) => {
    const total = numero(l.despues?.['total']);
    return [
      'apuntó el pago de ',
      elMesEnLetra(texto(l.despues?.['mes']) ?? '2026-01'),
      ' a ',
      elVendedor(l),
      total === null ? '' : `: ${conSimbolo(centimos(total))}`,
      `, con la factura ${texto(l.despues?.['factura']) ?? '—'}`,
    ];
  },
  dar_de_baja: (l) => {
    const codigos = numero(l.despues?.['codigosCerrados']) ?? 0;
    const porque = texto(l.despues?.['porque']);
    const meses = numero(l.despues?.['meses']) ?? 0;
    return [
      'dio de baja a ',
      elVendedor(l),
      codigos === 0
        ? ''
        : ` y cerró ${codigos === 1 ? 'su código' : `sus ${String(codigos)} códigos`}`,
      porque === null
        ? ''
        : meses > 0
          ? `. Sigue ganando ${cuantos(meses, 'mes', 'meses')}`
          : '. Deja de ganar ese día',
    ];
  },
  crear_codigo: (l) => [
    'generó el código ',
    n(texto(l.despues?.['codigo']) ?? '—'),
    ' para ',
    elVendedor(l),
    laOferta(l.despues),
  ],
  cerrar_codigo: (l) => [
    'cerró el código ',
    n(texto(l.despues?.['codigo']) ?? '—'),
    ' de ',
    elVendedor(l),
  ],
  poner_el_vendedor: (l) => {
    const codigo = texto(l.despues?.['codigo']);
    return codigo === null
      ? ['dejó sin vendedor a ', elCliente(l)]
      : ['apuntó que ', elCliente(l), ' vino con el código ', n(codigo)];
  },
};

/** La frase de una línea. Lo que no tenga la suya se dice con su nombre, sin inventarse nada. */
export function laFrase(linea: LineaDelAdmin): readonly Trozo[] {
  return FRASES[linea.accion]?.(linea) ?? [linea.accion.replace(/_/g, ' ')];
}

// ── Por días, y los accesos repetidos en una línea ───────────────────────────

/** Una fila de la pantalla: una línea, o todas las veces que alguien entró ese día. */
export interface FilaDeLaAuditoria {
  readonly linea: LineaDelAdmin;
  /** Todas, de la más nueva a la más vieja. Casi siempre, solo ella. */
  readonly juntas: readonly LineaDelAdmin[];
}

export interface DiaDeLaAuditoria {
  readonly dia: string;
  readonly filas: readonly FilaDeLaAuditoria[];
}

const DIA = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' });
/** «2026-12-29», en la hora de España, que es donde se lee el admin. */
const elDia = (instante: string): string => DIA.format(new Date(instante));

/**
 * Por días, y **una persona que entra varias veces el mismo día ocupa una línea**: la última, que es
 * donde sale cuántas fueron. No se pierde ninguna: al pasar por la hora se ven todas.
 */
export function porDias(lineas: readonly LineaDelAdmin[]): readonly DiaDeLaAuditoria[] {
  const dias = new Map<string, { linea: LineaDelAdmin; juntas: LineaDelAdmin[] }[]>();
  for (const linea of lineas) {
    const dia = elDia(linea.ocurridoEn);
    const filas = dias.get(dia) ?? [];
    dias.set(dia, filas);
    const suya =
      linea.accion === 'entrar'
        ? filas.find((f) => f.linea.accion === 'entrar' && f.linea.quien === linea.quien)
        : undefined;
    if (suya === undefined) filas.push({ linea, juntas: [linea] });
    else suya.juntas.push(linea);
  }
  return [...dias].map(([dia, filas]) => ({ dia, filas }));
}

/**
 * «Hoy, 29 de diciembre», «Ayer, 28 de diciembre», «12 de noviembre» o «3 de enero de 2025». El día
 * de hoy lo dice el servidor; sin él (la API de antes de la 0245), se dice la fecha y ya está.
 */
export function comoSeLlamaElDia(dia: string, hoy: string | undefined): string {
  const dias =
    hoy === undefined
      ? null
      : (Date.parse(`${hoy}T00:00:00Z`) - Date.parse(`${dia}T00:00:00Z`)) / 86_400_000;
  const cerca = dias === 0 || dias === 1;
  const escrito = new Intl.DateTimeFormat('es-ES', {
    day: 'numeric',
    month: 'long',
    ...(cerca || dia.slice(0, 4) === hoy?.slice(0, 4) ? {} : { year: 'numeric' }),
    timeZone: 'UTC',
  }).format(new Date(`${dia}T00:00:00Z`));
  if (dias === 0) return `Hoy, ${escrito}`;
  if (dias === 1) return `Ayer, ${escrito}`;
  return escrito;
}
