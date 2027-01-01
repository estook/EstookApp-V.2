import { comoEsElNif } from '@estook/dominio';
import type { PapelDelAlta } from './contrato.ts';
import type { PapelLeido } from './leerUnPapel.ts';

/**
 * **El formulario del alta del cobro con tarjeta** (0161, apartado 5): los cuatro pasos, lo que
 * falta en cada uno y lo que se manda a la API. Sin navegador, para poder probarlo.
 *
 *   1 · El negocio        autónomo o sociedad, nombre fiscal, NIF, dirección, correo y teléfono
 *   2 · Quién lo lleva     el autónomo entero; de una sociedad, el correo de cada persona
 *   3 · Dónde cobras       el IBAN y su titular, y lo que se cobra (de sus ventas en Estook)
 *   4 · Los papeles        los que pide el proveedor, y la casilla de sus condiciones
 *
 * Lo de hostelería no se pregunta (lo pone el servidor), y lo que Estook ya sabe viene puesto.
 */

export type Forma = 'autonomo' | 'sociedad';
export type Documento = 'dni' | 'nie' | 'pasaporte';

export interface PersonaDeLaSociedad {
  readonly correo: string;
  readonly administra: boolean;
  readonly socio: boolean;
  readonly firma: boolean;
  /** Su cargo: el proveedor lo pide a cada persona. */
  readonly cargo: string;
  /** La parte que tiene, si es socio («25»). */
  readonly porcentaje: string;
}

export interface Formulario {
  readonly forma: Forma;
  readonly nombreFiscal: string;
  readonly nif: string;
  readonly correo: string;
  readonly telefono: string;
  readonly calle: string;
  readonly codigoPostal: string;
  readonly ciudad: string;
  readonly provincia: string;
  // ── Las cifras del negocio (el proveedor las pide) ──
  readonly empleados: string;
  readonly facturacion: number | null;
  /** La constitución de la sociedad, o el alta del autónomo en Hacienda. */
  readonly constituida: string;
  /** De una sociedad, el de sus cuentas; de un autónomo, lo que vale lo que tiene en el negocio. */
  readonly balance: number | null;
  // ── El autónomo ──
  readonly nombre: string;
  readonly apellidos: string;
  readonly nacimiento: string;
  readonly nacionalidad: string;
  /** El país donde nació (el proveedor lo manda al banco). */
  readonly nacioEn: string;
  /** Dónde se expidió el pasaporte: solo con pasaporte. */
  readonly expedidoEn: string;
  readonly documento: Documento;
  readonly numero: string;
  readonly caduca: string;
  readonly domicilioIgual: boolean;
  readonly domCalle: string;
  readonly domCodigoPostal: string;
  readonly domCiudad: string;
  // ── La sociedad ──
  readonly personas: readonly PersonaDeLaSociedad[];
  // ── Dónde cobras ──
  readonly iban: string;
  readonly titular: string;
  readonly banco: string;
  readonly bic: string;
  readonly ticketMedio: number | null;
  readonly alMes: number | null;
  readonly aparatos: string;
  // ── Los papeles ──
  readonly papeles: Readonly<Partial<Record<PapelDelAlta, readonly PapelLeido[]>>>;
  readonly acepta: boolean;
}

/** Los países que se pueden elegir (los que el servidor sabe traducir), España la primera. */
export const NACIONALIDADES: readonly { readonly valor: string; readonly texto: string }[] = [
  { valor: 'ES', texto: 'España' },
  { valor: 'PT', texto: 'Portugal' },
  { valor: 'FR', texto: 'Francia' },
  { valor: 'IT', texto: 'Italia' },
  { valor: 'DE', texto: 'Alemania' },
  { valor: 'GB', texto: 'Reino Unido' },
  { valor: 'MA', texto: 'Marruecos' },
  { valor: 'RO', texto: 'Rumanía' },
  { valor: 'CO', texto: 'Colombia' },
  { valor: 'AR', texto: 'Argentina' },
  { valor: 'VE', texto: 'Venezuela' },
  { valor: 'EC', texto: 'Ecuador' },
  { valor: 'PE', texto: 'Perú' },
  { valor: 'CN', texto: 'China' },
];

export const PASOS = ['El negocio', 'Quién lo lleva', 'Dónde cobras', 'Los papeles'] as const;

/** El IBAN sin espacios y en mayúsculas. */
export function ibanLimpio(iban: string): string {
  return iban.replace(/\s+/g, '').toUpperCase();
}

/** El IBAN de cuatro en cuatro, como viene en la libreta. */
export function ibanBonito(iban: string): string {
  return ibanLimpio(iban)
    .replace(/(.{4})/g, '$1 ')
    .trim();
}

/**
 * Si un IBAN de España es de verdad: 24 caracteres y su control (el módulo 97 de la norma
 * ISO 13616). Así un número mal tecleado se dice aquí, y no vuelve rechazado días después.
 */
export function ibanValido(iban: string): boolean {
  const limpio = ibanLimpio(iban);
  if (!/^ES\d{22}$/.test(limpio)) return false;
  const reordenado = limpio.slice(4) + limpio.slice(0, 4);
  const enCifras = reordenado.replace(/[A-Z]/g, (letra) => String(letra.charCodeAt(0) - 55));
  let resto = 0;
  for (const cifra of enCifras) resto = (resto * 10 + Number(cifra)) % 97;
  return resto === 1;
}

/** Los años cumplidos en `hoy` (los dos, «AAAA-MM-DD»). */
export function edad(nacimiento: string, hoy: string): number {
  const [a, m, d] = nacimiento.split('-').map(Number);
  const [ha, hm, hd] = hoy.split('-').map(Number);
  if (a === undefined || m === undefined || d === undefined) return 0;
  if (ha === undefined || hm === undefined || hd === undefined) return 0;
  return ha - a - (hm < m || (hm === m && hd < d) ? 1 : 0);
}

const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TELEFONO = /^\+?[\d\s]{9,20}$/;
const CODIGO_POSTAL = /^\d{5}$/;
/** El BIC de un banco de España: 4 letras del banco, «ES», 2 más y, a veces, 3 de la oficina. */
const BIC = /^[A-Z]{4}ES[A-Z0-9]{2}([A-Z0-9]{3})?$/;

/** El BIC sin espacios y en mayúsculas. */
export function bicLimpio(bic: string): string {
  return bic.replace(/\s+/g, '').toUpperCase();
}

/** Un porcentaje escrito («25», «33,5»), en número; nulo si no lo es. */
export function porcentajeDe(texto: string): number | null {
  const n = Number(texto.trim().replace(',', '.'));
  return texto.trim() !== '' && Number.isFinite(n) ? n : null;
}

/** El papel del DNI según el documento: el pasaporte es una hoja, el DNI y el NIE dos caras. */
export function papelDelDocumento(documento: Documento): PapelDelAlta {
  return documento === 'pasaporte' ? 'pasaporte' : 'identidad';
}

/** Los papeles que se piden, en orden; los opcionales, aparte. */
export function papelesQueSePiden(f: Pick<Formulario, 'forma' | 'documento'>): {
  readonly obligatorios: readonly PapelDelAlta[];
  readonly opcionales: readonly PapelDelAlta[];
} {
  if (f.forma === 'sociedad') return { obligatorios: ['cuenta'], opcionales: ['sociedad'] };
  return {
    obligatorios: [papelDelDocumento(f.documento), 'domicilio', 'cuenta', 'negocio'],
    opcionales: [],
  };
}

/** Lo que falta en un paso: el campo y por qué, para decirlo debajo de cada uno. */
export function loQueFaltaEnElPaso(
  paso: number,
  f: Formulario,
  hoy: string,
): Readonly<Record<string, string>> {
  const falta: Record<string, string> = {};
  const vacio = (valor: string) => valor.trim() === '';
  if (paso === 0) {
    if (vacio(f.nombreFiscal)) falta['nombreFiscal'] = 'Pon el nombre que sale en Hacienda.';
    const nif = comoEsElNif(f.nif);
    if (!nif.valido) falta['nif'] = vacio(f.nif) ? 'Pon el NIF o el CIF.' : nif.porque;
    else if (f.forma === 'autonomo' && nif.persona !== 'fisica') {
      falta['nif'] = 'Ese es el CIF de una sociedad: elige «Sociedad» arriba.';
    } else if (f.forma === 'sociedad' && nif.persona !== 'juridica') {
      falta['nif'] = 'Ese es el NIF de una persona: elige «Autónomo» arriba.';
    }
    if (vacio(f.calle)) falta['calle'] = 'Pon la calle y el número.';
    if (!CODIGO_POSTAL.test(f.codigoPostal.trim())) falta['codigoPostal'] = 'Cinco números.';
    if (vacio(f.ciudad)) falta['ciudad'] = 'Pon la población.';
    if (!CORREO.test(f.correo.trim())) falta['correo'] = 'Ese correo no está bien escrito.';
    if (!TELEFONO.test(f.telefono.trim())) falta['telefono'] = 'Un teléfono de 9 números o más.';
    const empleados = Number(f.empleados);
    if (f.empleados.trim() === '' || !Number.isInteger(empleados) || empleados < 0) {
      falta['empleados'] = 'Cuántas personas trabajan, contándote a ti.';
    }
    if (f.facturacion === null || f.facturacion < 0) {
      falta['facturacion'] = 'Lo facturado el último año (si empezaste hace poco, lo que llevas).';
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.constituida)) {
      falta['constituida'] =
        f.forma === 'sociedad'
          ? 'Sale en la escritura de la sociedad.'
          : 'El día que te diste de alta en Hacienda (sale en tu modelo 036 o 037).';
    } else if (f.constituida > hoy) {
      falta['constituida'] = 'No puede ser una fecha que no ha llegado.';
    }
    // El proveedor lo pide también al autónomo, que no hace cuentas anuales: lo que vale lo suyo.
    if (f.balance === null || f.balance < 0) {
      falta['balance'] =
        f.forma === 'sociedad'
          ? 'Sale en las últimas cuentas anuales (si es nueva, pon 0).'
          : 'Lo que vale, más o menos, lo que tienes en el negocio (si empiezas, pon 0).';
    }
  }
  if (paso === 1) {
    if (f.forma === 'autonomo') {
      if (vacio(f.nombre)) falta['nombre'] = 'Pon tu nombre.';
      if (vacio(f.apellidos)) falta['apellidos'] = 'Pon tus apellidos.';
      if (!/^\d{4}-\d{2}-\d{2}$/.test(f.nacimiento))
        falta['nacimiento'] = 'Pon tu fecha de nacimiento.';
      else if (edad(f.nacimiento, hoy) < 18)
        falta['nacimiento'] = 'El titular tiene que ser mayor de edad.';
      if (!/^[A-Za-z0-9-]{5,30}$/.test(f.numero.trim()))
        falta['numero'] = 'Pon el número del documento.';
      else if (f.documento !== 'pasaporte') {
        const dni = comoEsElNif(f.numero);
        if (!dni.valido) falta['numero'] = dni.porque;
      }
      if (!/^[A-Z]{2}$/.test(f.nacioEn)) falta['nacioEn'] = 'Elige el país donde naciste.';
      if (f.documento === 'pasaporte' && f.expedidoEn.trim().length < 2) {
        falta['expedidoEn'] = 'Sale en la hoja de la foto del pasaporte.';
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(f.caduca)) falta['caduca'] = 'Pon hasta cuándo vale.';
      else if (f.caduca <= hoy)
        falta['caduca'] = 'Ese documento está caducado: hace falta uno en vigor.';
      if (!f.domicilioIgual) {
        if (vacio(f.domCalle)) falta['domCalle'] = 'Pon la calle y el número.';
        if (!CODIGO_POSTAL.test(f.domCodigoPostal.trim()))
          falta['domCodigoPostal'] = 'Cinco números.';
        if (vacio(f.domCiudad)) falta['domCiudad'] = 'Pon la población.';
      }
    } else {
      f.personas.forEach((p, i) => {
        if (!CORREO.test(p.correo.trim()))
          falta[`persona${String(i)}`] = 'Ese correo no está bien escrito.';
        if (p.cargo.trim().length < 2) falta[`cargo${String(i)}`] = 'Pon su cargo.';
        if (p.socio) {
          const parte = porcentajeDe(p.porcentaje);
          if (parte === null || parte <= 0 || parte > 100) {
            falta[`porcentaje${String(i)}`] = 'Qué parte tiene, de 1 a 100.';
          }
        }
      });
      if (!f.personas.some((p) => p.administra)) {
        falta['personas'] = 'Marca quién administra la sociedad.';
      } else if (!f.personas.some((p) => p.firma)) {
        falta['personas'] = 'Marca quién firma por la sociedad.';
      }
    }
  }
  if (paso === 2) {
    if (!ibanValido(f.iban)) {
      falta['iban'] = vacio(f.iban)
        ? 'Pon el IBAN de la cuenta donde quieres cobrar.'
        : 'Ese IBAN no es correcto: mira que estén todos los números.';
    }
    if (vacio(f.titular)) falta['titular'] = 'Pon a nombre de quién está la cuenta.';
    if (vacio(f.banco)) falta['banco'] = 'Pon el nombre de tu banco.';
    if (!BIC.test(bicLimpio(f.bic))) {
      falta['bic'] = vacio(f.bic)
        ? 'Pon el BIC: sale en tu app del banco o en el certificado de la cuenta.'
        : 'Ese BIC no es de un banco de España: son 8 u 11 letras y números con «ES».';
    }
    if (f.ticketMedio === null || f.ticketMedio < 100)
      falta['ticketMedio'] = 'Pon lo que cobras de media.';
    if (f.alMes === null || f.alMes < 100) falta['alMes'] = 'Pon lo que cobras al mes.';
    const aparatos = Number(f.aparatos);
    if (!Number.isInteger(aparatos) || aparatos < 1 || aparatos > 50) {
      falta['aparatos'] = 'De 1 a 50.';
    }
  }
  if (paso === 3) {
    for (const papel of papelesQueSePiden(f).obligatorios) {
      const caras = f.papeles[papel]?.length ?? 0;
      const hacen = papel === 'identidad' ? 2 : 1;
      if (caras < hacen)
        falta[papel] = papel === 'identidad' && caras === 1 ? 'Falta la otra cara.' : 'Falta este.';
    }
    if (!f.acepta) falta['acepta'] = 'Tienes que aceptarlas para seguir.';
  }
  return falta;
}

/** Lo que se manda a `empezar_el_cobro_con_tarjeta`, con los nombres de la API. */
export function laEntrada(f: Formulario): Record<string, unknown> {
  const direccion = {
    linea1: f.calle.trim(),
    ciudad: f.ciudad.trim(),
    codigo_postal: f.codigoPostal.trim(),
    ...(f.provincia.trim() === '' ? {} : { provincia: f.provincia.trim() }),
  };
  const personas =
    f.forma === 'autonomo'
      ? [
          {
            correo: f.correo.trim(),
            nombre: f.nombre.trim(),
            apellidos: f.apellidos.trim(),
            nacimiento: f.nacimiento,
            nacionalidad: f.nacionalidad,
            nacio_en: f.nacioEn,
            ...(f.documento === 'pasaporte' ? { expedido_en: f.expedidoEn.trim() } : {}),
            documento: {
              tipo: f.documento,
              numero: f.numero.trim().toUpperCase(),
              caduca: f.caduca,
            },
            domicilio: f.domicilioIgual
              ? direccion
              : {
                  linea1: f.domCalle.trim(),
                  ciudad: f.domCiudad.trim(),
                  codigo_postal: f.domCodigoPostal.trim(),
                },
            socio: true,
            administrador: true,
            firma: true,
            contacto: true,
            porcentaje: 100,
            // El proveedor pide el cargo de cada persona: el de un autónomo es el de titular.
            cargo: 'Titular',
          },
        ]
      : // De una sociedad, el correo, lo que hace, su cargo y su parte: el proveedor le escribe
        // para lo demás. El cargo y la parte los exige al validar el alta, aunque su esquema no.
        f.personas.map((p, i) => ({
          correo: p.correo.trim(),
          socio: p.socio,
          administrador: p.administra,
          firma: p.firma,
          contacto: i === 0,
          cargo: p.cargo.trim(),
          porcentaje: p.socio ? (porcentajeDe(p.porcentaje) ?? 0) : 0,
        }));
  return {
    forma: f.forma,
    nombre_fiscal: f.nombreFiscal.trim(),
    nif: f.nif.trim(),
    correo: f.correo.trim(),
    telefono: f.telefono.trim(),
    direccion,
    personas,
    cuenta: {
      iban: ibanLimpio(f.iban),
      titular: f.titular.trim(),
      bic: bicLimpio(f.bic),
      banco: f.banco.trim(),
    },
    cifras: {
      empleados: Number(f.empleados),
      facturacion: f.facturacion ?? 0,
      constituida: f.constituida,
      balance: f.balance ?? 0,
    },
    ticket_medio: f.ticketMedio ?? 0,
    al_mes: f.alMes ?? 0,
    aparatos: Number(f.aparatos),
    acepta_las_condiciones: true,
  };
}

/** Un dato que el proveedor no acepta, como lo devuelve la API (`tarjeta_no_acepta`). */
export interface LoQueNoAcepta {
  readonly paso: string | null;
  readonly campo: string | null;
  /** Por qué, si se sabe (el NIF que ya está en otro local). */
  readonly porque?: string;
}

/** Dónde está en el formulario: el paso (0 a 3) y el campo, para marcarlo en rojo. */
export interface DondeEsta {
  readonly paso: number;
  readonly campo: string;
  readonly porque?: string;
}

/**
 * **Dónde está en el formulario un dato que el proveedor no acepta** (`identity.registrationNumber`,
 * `kyb.bankAccounts[0].iban`…). Por la última parte del campo y por dónde cuelga: el correo del
 * negocio y el de una persona no son el mismo campo. Nulo si no es nada del formulario.
 */
export function dondeEstaLoQueNoAcepta(no: LoQueNoAcepta, f: Formulario): DondeEsta | null {
  const ruta = `${no.paso ?? ''}.${no.campo ?? ''}`.toLowerCase();
  const ultimo =
    (no.campo ?? '')
      .toLowerCase()
      .replace(/\[\d+\]/g, '')
      .split('.')
      .pop() ?? '';
  const deLaSociedad = /people\[(\d+)\]/.exec(ruta);
  if (deLaSociedad !== null || ruta.includes('company')) {
    const i = deLaSociedad?.[1] ?? '0';
    if (ultimo === 'email') return { paso: 1, campo: `persona${i}` };
    if (ultimo === 'title') return { paso: 1, campo: `cargo${i}` };
    if (ultimo === 'ownershippercentage') return { paso: 1, campo: `porcentaje${i}` };
    return { paso: 1, campo: 'personas' };
  }
  const deLaPersona = /individual|person|stakeholder/.test(ruta);
  const enLaDireccion = /address/.test(ruta);
  if (deLaPersona) {
    if (enLaDireccion) {
      if (f.domicilioIgual) return direccionDelNegocio(ultimo);
      const dom: Record<string, string> = {
        line1: 'domCalle',
        line2: 'domCalle',
        postalcode: 'domCodigoPostal',
        city: 'domCiudad',
      };
      return { paso: 1, campo: dom[ultimo] ?? 'domCalle' };
    }
    const persona: Record<string, DondeEsta> = {
      firstname: { paso: 1, campo: 'nombre' },
      lastname: { paso: 1, campo: 'apellidos' },
      dateofbirth: { paso: 1, campo: 'nacimiento' },
      nationalitycountryid: { paso: 1, campo: 'nacionalidad' },
      placeofbirthcountryid: { paso: 1, campo: 'nacioEn' },
      passportplaceofissue: { paso: 1, campo: 'expedidoEn' },
      officialidnumber: { paso: 1, campo: 'numero' },
      officialidtype: { paso: 1, campo: 'numero' },
      officialidexpirydate: { paso: 1, campo: 'caduca' },
      email: { paso: 0, campo: 'correo' },
      phone: { paso: 0, campo: 'telefono' },
    };
    return persona[ultimo] ?? null;
  }
  if (enLaDireccion) return direccionDelNegocio(ultimo);
  const negocio: Record<string, DondeEsta> = {
    legalname: { paso: 0, campo: 'nombreFiscal' },
    registrationnumber: { paso: 0, campo: 'nif' },
    taxid: { paso: 0, campo: 'nif' },
    email: { paso: 0, campo: 'correo' },
    supportphone: { paso: 0, campo: 'telefono' },
    incorporationdate: { paso: 0, campo: 'constituida' },
    numberofemployees: { paso: 0, campo: 'empleados' },
    annualturnover: { paso: 0, campo: 'facturacion' },
    balancesheettotal: { paso: 0, campo: 'balance' },
    iban: { paso: 2, campo: 'iban' },
    bic: { paso: 2, campo: 'bic' },
    bankname: { paso: 2, campo: 'banco' },
    beneficiaryname: { paso: 2, campo: 'titular' },
    averageitemvalue: { paso: 2, campo: 'ticketMedio' },
    expectedmonthlyturnover: { paso: 2, campo: 'alMes' },
    softposdevices: { paso: 2, campo: 'aparatos' },
  };
  return negocio[ultimo] ?? null;
}

function direccionDelNegocio(ultimo: string): DondeEsta {
  const campos: Record<string, string> = {
    line1: 'calle',
    line2: 'calle',
    postalcode: 'codigoPostal',
    city: 'ciudad',
    // La provincia sale del código postal: no tiene campo propio.
    state: 'codigoPostal',
  };
  return { paso: 0, campo: campos[ultimo] ?? 'calle' };
}

/** Los campos de `tarjeta_no_acepta` (su `detalle.campos`), ya en el formulario. */
export function losCamposQueNoAcepta(campos: unknown, f: Formulario): readonly DondeEsta[] {
  if (!Array.isArray(campos)) return [];
  const texto = (v: unknown) => (typeof v === 'string' ? v : null);
  return campos
    .map((c: unknown) => {
      const uno = (c ?? {}) as Record<string, unknown>;
      const donde = dondeEstaLoQueNoAcepta(
        { paso: texto(uno['paso']), campo: texto(uno['campo']) },
        f,
      );
      const porque = texto(uno['porque']);
      return donde === null || porque === null ? donde : { ...donde, porque };
    })
    .filter((d): d is DondeEsta => d !== null);
}

/** Lo que dice debajo de un campo que el proveedor no acepta, si no se sabe por qué. */
export const NO_LO_ACEPTA = 'Nuestro proveedor de pagos no acepta este dato: míralo.';

/** Los papeles que se suben después del alta, en orden, con el número de la persona si es suyo. */
export function papelesParaSubir(f: Formulario): readonly {
  readonly papel: PapelDelAlta;
  readonly ficheros: readonly PapelLeido[];
}[] {
  const { obligatorios, opcionales } = papelesQueSePiden(f);
  return [...obligatorios, ...opcionales]
    .map((papel) => ({ papel, ficheros: f.papeles[papel] ?? [] }))
    .filter((p) => p.ficheros.length > 0);
}
