import { porFraccion, centimos } from './dinero.ts';
import { TIPOS_DE_IVA_DE_COMPRA } from './iva.ts';

/**
 * **Lo que se le prepara a la gestoría** (Servicio y Negocio, entrega 3; decisión 0243): el trimestre, el IVA de
 * cada factura y los ficheros que leen A3, Sage, Contasol y Holded.
 *
 * Estook prepara los datos; los impuestos los presenta la gestoría. Por eso **nada se da por bueno sin
 * saberlo**: una compra de la que no se sabe su IVA por tipos sale en el Excel, dicho, y no va al programa.
 *
 * El formato de cada programa, de su propia documentación (lo investigado, G1 a G4). Aquí solo se dice qué va en
 * cada sitio; hacer el fichero es de `@estook/documentos`.
 */

export const FORMATOS_DE_LA_GESTORIA = [
  'excel',
  'pdf',
  'a3',
  'sage',
  'contasol',
  'holded',
] as const;
export type FormatoDeLaGestoria = (typeof FORMATOS_DE_LA_GESTORIA)[number];

/** Los que son de un programa de contabilidad: llevan las cuentas de la gestoría. */
export type ProgramaDeLaGestoria = Exclude<FormatoDeLaGestoria, 'excel' | 'pdf'>;

export function esDeUnPrograma(f: FormatoDeLaGestoria): f is ProgramaDeLaGestoria {
  return f !== 'excel' && f !== 'pdf';
}

export const LO_DE_LA_GESTORIA = ['iva', 'cobros', 'compras', 'horas'] as const;
export type LoDeLaGestoria = (typeof LO_DE_LA_GESTORIA)[number];

// ── El trimestre ─────────────────────────────────────────────────────────────

export interface UnTrimestre {
  /** «2026-T4», como viaja y como se guarda. */
  readonly id: string;
  readonly anio: number;
  readonly numero: number;
  readonly desde: string;
  readonly hasta: string;
}

export function esTrimestre(id: string): boolean {
  return /^20\d{2}-T[1-4]$/.test(id);
}

export function elTrimestre(id: string): UnTrimestre {
  if (!esTrimestre(id)) throw new Error(`«${id}» no es un trimestre`);
  const anio = Number(id.slice(0, 4));
  const numero = Number(id.slice(6));
  const ultimoMes = numero * 3;
  const ultimoDia = new Date(Date.UTC(anio, ultimoMes, 0)).getUTCDate();
  const mes = (n: number) => String(n).padStart(2, '0');
  return {
    id,
    anio,
    numero,
    desde: `${String(anio)}-${mes(ultimoMes - 2)}-01`,
    hasta: `${String(anio)}-${mes(ultimoMes)}-${String(ultimoDia)}`,
  };
}

/** El trimestre de un día: «2026-12-28» es del «2026-T4». */
export function elTrimestreDe(dia: string): UnTrimestre {
  return elTrimestre(
    `${dia.slice(0, 4)}-T${String(Math.floor((Number(dia.slice(5, 7)) - 1) / 3) + 1)}`,
  );
}

/** El de antes o el de después: `-1`, `1`. */
export function otroTrimestre(id: string, cuantos: number): UnTrimestre {
  const t = elTrimestre(id);
  const n = t.anio * 4 + (t.numero - 1) + cuantos;
  return elTrimestre(`${String(Math.floor(n / 4))}-T${String((n % 4) + 1)}`);
}

// ── El IVA ───────────────────────────────────────────────────────────────────

/** Una base con su tipo y su cuota, con signo: lo devuelto y los abonos, en negativo. */
export interface UnaBase {
  /** En fracción: 0,1 es el 10 %. */
  readonly tipo: number;
  readonly base: number;
  readonly cuota: number;
}

/** Junta las bases del mismo tipo, del menor al mayor. */
export function porTipos(bases: readonly UnaBase[]): readonly UnaBase[] {
  const juntas = new Map<number, { base: number; cuota: number }>();
  for (const b of bases) {
    // Antes sin fichero que con uno roto: Excel no abre una hoja con un importe que no es un número.
    if (![b.tipo, b.base, b.cuota].every(Number.isFinite)) {
      throw new TypeError('Un importe del trimestre no es un número.');
    }
    const ya = juntas.get(b.tipo) ?? { base: 0, cuota: 0 };
    juntas.set(b.tipo, { base: ya.base + b.base, cuota: ya.cuota + b.cuota });
  }
  return [...juntas]
    .sort(([a], [b]) => a - b)
    .map(([tipo, x]) => ({ tipo, ...x }))
    .filter((x) => x.base !== 0 || x.cuota !== 0);
}

export const loQueSuma = (bases: readonly UnaBase[]) =>
  bases.reduce((s, b) => s + b.base + b.cuota, 0);

/** Lo que puede bailar un céntimo por tipo al redondear, entre el papel y la cuenta. */
const REDONDEO_POR_TIPO = 2;

/** Un abono, con su cuota en negativo: se redondea igual que la de una compra. */
const cuotaDe = (base: number, tipo: number): number =>
  Math.sign(base) * porFraccion(centimos(Math.abs(base)), tipo);

/**
 * **El IVA por tipos de una factura de compra.** El papel dice la base y el total; el tipo de cada cosa lo dice
 * su producto. Se da por bueno solo si cuadra con el papel:
 *
 *   1. Con lo que cubre (sus albaranes), si suma su base y su cuota.
 *   2. Si no, cuando toda la factura va a un solo tipo: la cuota es justo el 4, el 10 o el 21 % de la base.
 *
 * Si no, nulo: **no se reparte a ojo**. Va al Excel con su base y su total, y se dice.
 */
export function elIvaDeLaCompra(factura: {
  readonly base: number;
  readonly total: number | null;
  readonly lineas: readonly { readonly tipo: number | null; readonly importe: number }[];
}): readonly UnaBase[] | null {
  const { base, total } = factura;
  if (total === null || total < base) return null;
  const cuota = total - base;
  const conTipo = factura.lineas.filter((l) => l.importe !== 0);
  if (conTipo.length > 0 && conTipo.every((l) => l.tipo !== null)) {
    const juntas = porTipos(
      conTipo.map((l) => ({ tipo: l.tipo ?? 0, base: l.importe, cuota: 0 })),
    ).map((b) => ({ ...b, cuota: cuotaDe(b.base, b.tipo) }));
    const suBase = juntas.reduce((s, b) => s + b.base, 0);
    const suCuota = juntas.reduce((s, b) => s + b.cuota, 0);
    const baila = REDONDEO_POR_TIPO * juntas.length;
    if (Math.abs(suBase - base) <= baila && Math.abs(suCuota - cuota) <= baila) {
      // El céntimo que baila, al tipo con más base: así suma lo que pone el papel.
      const mayor = juntas.reduce((m, b) => (b.base > m.base ? b : m));
      return juntas.map((b) =>
        b === mayor ? { ...b, base: b.base + base - suBase, cuota: b.cuota + cuota - suCuota } : b,
      );
    }
  }
  if (cuota === 0) return [{ tipo: 0, base, cuota: 0 }];
  const unico = TIPOS_DE_IVA_DE_COMPRA.find((t) => Math.abs(cuotaDe(base, t) - cuota) <= 1);
  return unico === undefined ? null : [{ tipo: unico, base, cuota }];
}

// ── Lo que va a cada programa ────────────────────────────────────────────────

/** Una venta del trimestre: una factura, un abono o los tickets de un día de una serie, juntos. */
export interface VentaParaLaGestoria {
  readonly fecha: string;
  readonly que: 'tickets' | 'factura' | 'abono';
  readonly numero: string;
  readonly nombre: string | null;
  readonly nif: string | null;
  readonly bases: readonly UnaBase[];
  /** Los de un día: cuántos son y del primero al último. */
  readonly tickets: { readonly cuantos: number; readonly ultimo: string } | null;
  readonly rectifica: { readonly numero: string; readonly fecha: string } | null;
}

/** Una factura o un abono de un proveedor. Sin `bases`, no se sabe su IVA por tipos. */
export interface CompraParaLaGestoria {
  readonly fecha: string;
  readonly abono: boolean;
  readonly numero: string;
  readonly nombre: string;
  readonly nif: string | null;
  readonly base: number;
  readonly total: number | null;
  readonly bases: readonly UnaBase[] | null;
}

/** Las cuentas del programa de la gestoría. De fábrica, las del Plan General de Contabilidad con ocho cifras. */
export interface CuentasDeLaGestoria {
  /** El número del local en A3, de cinco cifras. Los demás no lo piden. */
  readonly empresa: string | null;
  readonly clientes: string;
  readonly proveedores: string;
  readonly ventas: string;
  readonly compras: string;
  readonly ivaDeVentas: string;
  readonly ivaDeCompras: string;
}

export const CUENTAS_DE_FABRICA: CuentasDeLaGestoria = {
  empresa: null,
  clientes: '43000000',
  proveedores: '40000000',
  ventas: '70000000',
  compras: '60000000',
  ivaDeVentas: '47700000',
  ivaDeCompras: '47200000',
};

/** De seis a diez cifras: A3 lee de seis a doce y Contasol hasta diez. */
export const esUnaCuenta = (texto: string) => /^\d{6,10}$/.test(texto);
export const esUnaEmpresaDeA3 = (texto: string) => /^\d{5}$/.test(texto) && texto !== '00000';

/** Un apunte, igual para los cuatro: una venta o una compra con su IVA por tipos. */
interface UnApunte {
  readonly deVenta: boolean;
  readonly fecha: string;
  readonly abono: boolean;
  readonly numero: string;
  readonly nombre: string;
  readonly nif: string | null;
  readonly bases: readonly UnaBase[];
  readonly tickets: VentaParaLaGestoria['tickets'];
  readonly rectifica: VentaParaLaGestoria['rectifica'];
  readonly que: string;
}

export interface LoQueVaAlPrograma {
  readonly ventas: readonly VentaParaLaGestoria[];
  readonly compras: readonly CompraParaLaGestoria[];
  readonly cuentas: CuentasDeLaGestoria;
}

const diaCorto = (fecha: string) => `${fecha.slice(8, 10)}/${fecha.slice(5, 7)}`;

function losApuntes(d: LoQueVaAlPrograma): readonly UnApunte[] {
  const ventas = d.ventas.map((v): UnApunte => ({
    deVenta: true,
    fecha: v.fecha,
    abono: v.que === 'abono',
    numero: v.numero,
    nombre: v.nombre ?? 'Clientes varios',
    nif: v.nif,
    bases: v.bases,
    tickets: v.tickets,
    rectifica: v.rectifica,
    que:
      v.tickets === null
        ? `${v.que === 'abono' ? 'Abono' : 'Factura'} ${v.numero}`
        : `${String(v.tickets.cuantos)} tickets del ${diaCorto(v.fecha)}`,
  }));
  const compras = d.compras.flatMap((c): UnApunte[] =>
    c.bases === null
      ? []
      : [
          {
            deVenta: false,
            fecha: c.fecha,
            abono: c.abono,
            numero: c.numero,
            nombre: c.nombre,
            nif: c.nif,
            bases: c.bases,
            tickets: null,
            rectifica: null,
            que: `${c.abono ? 'Abono' : 'Factura'} ${c.numero}`,
          },
        ],
  );
  return [...ventas, ...compras]
    .filter((a) => a.bases.some((b) => b.base !== 0))
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
}

// ── A3: el fichero SUENLACE.DAT, de 512 posiciones ───────────────────────────

/** El fichero es ASCII: sin tildes ni eñes, que en otra codificación correrían las posiciones. */
const enAscii = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7e]/g, ' ');

const sinGuiones = (fecha: string) => fecha.replaceAll('-', '');
const enA3 = (c: number) => {
  const n = Math.abs(c);
  return `${c < 0 ? '-' : '+'}${String(Math.floor(n / 100)).padStart(10, '0')}.${String(n % 100).padStart(2, '0')}`;
};
const elPorciento = (tipo: number) => (tipo * 100).toFixed(2).padStart(5, '0');

/** Un registro: cada campo en su posición (la primera es la 1), y lo demás en blanco. */
function unRegistro(campos: readonly (readonly [desde: number, largo: number, texto: string])[]) {
  const letras = Array.from({ length: 510 }, () => ' ');
  for (const [desde, largo, texto] of [...campos, [509, 1, 'E'] as const, [510, 1, 'N'] as const]) {
    const cabe = enAscii(texto).slice(0, largo);
    for (let i = 0; i < cabe.length; i += 1) letras[desde - 1 + i] = cabe.charAt(i);
  }
  return `${letras.join('')}\r\n`;
}

/**
 * Cada factura: su cabecera (tipo 1; tipo 2 si es un abono), una línea por tipo de IVA (tipo 9) y, si son tickets
 * o un abono, sus datos de más (tipo 4). En un abono que resta, los importes van en positivo: lo pide A3.
 */
export function elFicheroDeA3(d: LoQueVaAlPrograma): string {
  const { cuentas } = d;
  const empresa = cuentas.empresa ?? '';
  return losApuntes(d)
    .map((a) => {
      const signo = a.abono ? -1 : 1;
      const dia = sinGuiones(a.fecha);
      const principio = (tipo: string) =>
        [
          [1, 1, '5'],
          [2, 5, empresa],
          [7, 8, dia],
          [15, 1, tipo],
        ] as const;
      // Diez posiciones para el número: caben las últimas, y el entero va en su campo de sesenta.
      const numero = a.numero.slice(-10);
      const bases = a.bases.filter((b) => b.base !== 0);
      const cabecera = unRegistro([
        ...principio(a.abono ? '2' : '1'),
        [16, 12, a.deVenta ? cuentas.clientes : cuentas.proveedores],
        [28, 30, a.deVenta ? 'Clientes varios' : 'Proveedores varios'],
        [58, 1, a.deVenta ? '1' : '2'],
        [59, 10, numero],
        [69, 1, 'I'],
        [70, 30, a.que],
        [100, 14, enA3(signo * loQueSuma(bases))],
        ...(a.nif === null ? [] : [[176, 14, a.nif] as const, [190, 40, a.nombre] as const]),
        [237, 8, a.rectifica === null ? '' : sinGuiones(a.rectifica.fecha)],
        [245, 8, dia],
        [253, 60, a.numero],
      ]);
      const lineas = bases.map((b, i) =>
        unRegistro([
          ...principio('9'),
          [16, 12, a.deVenta ? cuentas.ventas : cuentas.compras],
          [28, 30, a.deVenta ? 'Ventas' : 'Compras'],
          [58, 1, 'C'],
          [59, 10, numero],
          [69, 1, i === bases.length - 1 ? 'U' : 'M'],
          [70, 30, a.que],
          [100, 2, '01'],
          [102, 14, enA3(signo * b.base)],
          [116, 5, elPorciento(b.tipo)],
          [121, 14, enA3(signo * b.cuota)],
          [135, 5, '00.00'],
          [140, 14, enA3(0)],
          [154, 5, '00.00'],
          [159, 14, enA3(0)],
          [173, 2, '01'],
          [175, 1, 'S'],
          // Un 0 % que no es exento: sin recargo.
          [178, 1, b.tipo === 0 ? 'N' : ''],
          a.deVenta ? [228, 12, cuentas.ivaDeVentas] : [192, 12, cuentas.ivaDeCompras],
        ]),
      );
      const deMas =
        a.tickets === null && !a.abono
          ? ''
          : unRegistro([
              ...principio('4'),
              [59, 8, a.rectifica === null ? '' : sinGuiones(a.rectifica.fecha)],
              [67, 60, a.rectifica?.numero ?? ''],
              [157, 1, a.abono ? 'R' : 'J'],
              ...(a.tickets === null
                ? []
                : [[173, 40, a.numero] as const, [213, 40, a.tickets.ultimo] as const]),
              [304, 1, a.deVenta ? 'E' : 'R'],
            ]);
      return `${cabecera}${lineas.join('')}${deMas}`;
    })
    .join('');
}

// ── Las hojas de los demás ───────────────────────────────────────────────────

/** Una casilla: un texto, un número, un importe en céntimos o una fecha. */
export type Casilla =
  string | number | null | { readonly centimos: number } | { readonly fecha: string };

export interface UnaHoja {
  readonly nombre: string;
  readonly filas: readonly (readonly Casilla[])[];
}

/** Sage 50, «Importador Excel de facturas en asientos»: una fila por factura y tipo de IVA. */
export function laHojaDeSage(d: LoQueVaAlPrograma): UnaHoja {
  return {
    nombre: 'Facturas',
    filas: [
      ['Cuenta', 'Fecha', 'Factura', 'BaseIva', 'ImporteIva', 'Contrapartida', 'Referencia'],
      ...losApuntes(d).flatMap((a) =>
        a.bases
          .filter((b) => b.base !== 0)
          .map((b): Casilla[] => [
            a.deVenta ? d.cuentas.clientes : d.cuentas.proveedores,
            { fecha: a.fecha },
            a.numero,
            { centimos: b.base },
            { centimos: b.cuota },
            a.deVenta ? d.cuentas.ventas : d.cuentas.compras,
            a.deVenta ? a.que : a.nombre,
          ]),
      ),
    ],
  };
}

/** Contasol lee como mucho tres tipos por registro: con más, la factura va en dos. */
const TIPOS_POR_REGISTRO = 3;

/** La columna de una letra: A es la 0, AA la 26. */
const columna = (letras: string) =>
  Array.from(letras).reduce((n, l) => n * 26 + l.charCodeAt(0) - 64, 0) - 1;

function unaFila(hastaLa: string, campos: Readonly<Record<string, Casilla>>): Casilla[] {
  const fila: Casilla[] = Array.from({ length: columna(hastaLa) + 1 }, () => null);
  for (const [letras, valor] of Object.entries(campos)) fila[columna(letras)] = valor;
  return fila;
}

/** Contasol: IVR (el IVA repercutido) e IVS (el soportado), sin cabecera: cada registro, una fila. */
export function lasHojasDeContasol(d: LoQueVaAlPrograma): {
  readonly repercutido: UnaHoja;
  readonly soportado: UnaHoja;
} {
  const apuntes = losApuntes(d);
  const filas = (deVenta: boolean) => {
    const registros = apuntes
      .filter((a) => a.deVenta === deVenta)
      .flatMap((a) => {
        const bases = a.bases.filter((b) => b.base !== 0);
        const trozos: UnaBase[][] = [];
        for (let i = 0; i < bases.length; i += TIPOS_POR_REGISTRO) {
          trozos.push(bases.slice(i, i + TIPOS_POR_REGISTRO));
        }
        return trozos.map((suyas) => ({ a, suyas, partida: trozos.length > 1 }));
      });
    return registros.map(({ a, suyas, partida }, i) => {
      // Las tres bases, los tres tipos y las tres cuotas, cada una en su columna.
      const enSusColumnas = (letras: readonly string[], que: (b: UnaBase) => Casilla) =>
        Object.fromEntries(suyas.map((b, n) => [letras[n] ?? '', que(b)]));
      const total = { centimos: loQueSuma(suyas) };
      const comunes = {
        A: i + 1,
        B: 1,
        C: { fecha: a.fecha },
        D: Number(deVenta ? d.cuentas.clientes : d.cuentas.proveedores),
        E: a.numero.slice(0, 30),
        F: a.nombre.slice(0, 40),
        G: (a.nif ?? '').slice(0, 18),
        H: 0,
      };
      const clave = a.abono ? 4 : partida ? 3 : a.tickets !== null ? 2 : 0;
      return deVenta
        ? unaFila('BE', {
            ...comunes,
            ...enSusColumnas(['I', 'J', 'K'], (b) => ({ centimos: b.base })),
            ...enSusColumnas(['L', 'M', 'N'], (b) => Number((b.tipo * 100).toFixed(2))),
            ...enSusColumnas(['R', 'S', 'T'], (b) => ({ centimos: b.cuota })),
            X: total,
            Y: a.rectifica?.numero.slice(0, 30) ?? null,
            Z: a.rectifica === null ? null : { fecha: a.rectifica.fecha },
            AQ: a.nif === null ? 0 : 1,
            AV: { fecha: a.fecha },
            AX: clave,
            AY: a.nif === null ? 0 : 1,
            AZ: 0,
            BC: a.tickets?.cuantos ?? null,
            BD: a.tickets === null ? null : a.numero.slice(0, 40),
            BE: a.tickets?.ultimo.slice(0, 40) ?? null,
          })
        : unaFila('BD', {
            ...comunes,
            I: 0,
            ...enSusColumnas(['J', 'K', 'L'], (b) => ({ centimos: b.base })),
            ...enSusColumnas(['M', 'N', 'O'], (b) => Number((b.tipo * 100).toFixed(2))),
            ...enSusColumnas(['S', 'T', 'U'], (b) => ({ centimos: b.cuota })),
            Y: total,
            Z: 0,
            AS: 1,
            AX: { fecha: a.fecha },
            BB: clave,
            BC: a.nif === null ? 0 : 1,
            BD: 0,
          });
    });
  };
  return {
    repercutido: { nombre: 'IVR', filas: filas(true) },
    soportado: { nombre: 'IVS', filas: filas(false) },
  };
}

/**
 * Holded, «Libro diario»: cada factura, un asiento que cuadra. Sus plantillas de facturas piden la clave de cada
 * impuesto, y Holded solo publica la del 21 %: por el libro diario no hace falta ninguna.
 */
export function laHojaDeHolded(d: LoQueVaAlPrograma): UnaHoja {
  const { cuentas } = d;
  return {
    nombre: 'Libro diario',
    filas: [
      [
        'Número de asiento',
        'Fecha',
        'Nombre de la cuenta contable',
        'Número de la cuenta contable',
        'Debe',
        'Haber',
        'Descripción',
        'Etiquetas',
        'Notas',
        'Tipo de asiento',
        'Punteado',
      ],
      ...losApuntes(d).flatMap((a, i) => {
        const linea = (nombre: string, cuenta: string, importe: number, alDebe: boolean) => {
          // Lo que resta va al otro lado: en el libro no hay importes en negativo.
          const enElDebe = importe < 0 ? !alDebe : alDebe;
          const cuanto = { centimos: Math.abs(importe) };
          return [
            i + 1,
            { fecha: a.fecha },
            nombre,
            cuenta,
            enElDebe ? cuanto : { centimos: 0 },
            enElDebe ? { centimos: 0 } : cuanto,
            a.que,
            null,
            [a.nombre, a.nif].filter((x) => x !== null).join(' · '),
            a.deVenta ? 'Factura emitida' : 'Factura recibida',
            0,
          ] satisfies Casilla[];
        };
        const bases = a.bases.filter((b) => b.base !== 0);
        const conCuota = bases.filter((b) => b.cuota !== 0);
        return [
          linea(
            a.deVenta ? 'Clientes varios' : 'Proveedores varios',
            a.deVenta ? cuentas.clientes : cuentas.proveedores,
            loQueSuma(bases),
            a.deVenta,
          ),
          ...bases.map((b) =>
            linea(
              a.deVenta ? 'Ventas' : 'Compras',
              a.deVenta ? cuentas.ventas : cuentas.compras,
              b.base,
              !a.deVenta,
            ),
          ),
          ...conCuota.map((b) =>
            linea(
              a.deVenta ? 'IVA repercutido' : 'IVA soportado',
              a.deVenta ? cuentas.ivaDeVentas : cuentas.ivaDeCompras,
              b.cuota,
              !a.deVenta,
            ),
          ),
        ];
      }),
    ],
  };
}
