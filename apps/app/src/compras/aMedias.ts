import type { PapelDeCompra } from './contrato.ts';
import type { LineaAMano } from './lineaAMano.ts';

/**
 * Las compras a medias (0199, apartado 20): se está apuntando un tique, entra un cliente y se deja.
 * Se quedan en este aparato, **de cada persona y de cada local**, una por proveedor, y salen en
 * «¿Qué ha llegado?» para seguir. No están en el almacén hasta que se registran.
 */
export interface CompraAMedias {
  readonly proveedorId: string;
  readonly proveedor: string;
  readonly papel: PapelDeCompra;
  readonly numero: string;
  /** Nulo: de hoy. */
  readonly fecha: string | null;
  readonly conIva: boolean;
  readonly lineas: readonly LineaAMano[];
  /** Cuándo se tocó por última vez. */
  readonly en: string;
}

const PREFIJO = 'estook.compra.';
/** A la semana ya no se sabe si es esa: se tira. */
const LO_QUE_DURA = 7 * 86_400_000;

export const claveDeAMedias = (localId: string, personaId: string) =>
  `${PREFIJO}${localId}.${personaId}`;

function valeComoLinea(l: unknown): boolean {
  if (typeof l !== 'object' || l === null) return false;
  const x = l as Partial<LineaAMano>;
  return typeof x.productoId === 'string' && typeof x.cantidad === 'number';
}

function valeComoCompra(c: unknown): c is CompraAMedias {
  if (typeof c !== 'object' || c === null) return false;
  const x = c as Partial<CompraAMedias>;
  return (
    typeof x.proveedorId === 'string' &&
    typeof x.proveedor === 'string' &&
    typeof x.en === 'string' &&
    Array.isArray(x.lineas) &&
    x.lineas.length > 0 &&
    x.lineas.every(valeComoLinea)
  );
}

/** Lo guardado, comprobado y sin lo viejo, lo último primero. Nunca rompe. */
export function leerAMedias(clave: string, ahora = Date.now()): readonly CompraAMedias[] {
  try {
    const leido: unknown = JSON.parse(window.localStorage.getItem(clave) ?? '[]');
    if (!Array.isArray(leido)) return [];
    return leido
      .filter(valeComoCompra)
      .filter((c) => ahora - Date.parse(c.en) < LO_QUE_DURA)
      .sort((a, b) => b.en.localeCompare(a.en));
  } catch {
    return [];
  }
}

function guardar(clave: string, compras: readonly CompraAMedias[]): void {
  try {
    if (compras.length === 0) window.localStorage.removeItem(clave);
    else window.localStorage.setItem(clave, JSON.stringify(compras));
  } catch {
    // Sin dónde guardar (navegación privada) se apunta igual: solo no se puede dejar a medias.
  }
}

/** Guarda la de ese proveedor. Sin líneas, la quita: no hay nada que seguir. */
export function dejarAMedias(clave: string, compra: CompraAMedias): void {
  const otras = leerAMedias(clave).filter((c) => c.proveedorId !== compra.proveedorId);
  guardar(clave, compra.lineas.length === 0 ? otras : [compra, ...otras]);
}

export function quitarLaDeAMedias(clave: string, proveedorId: string): void {
  guardar(
    clave,
    leerAMedias(clave).filter((c) => c.proveedorId !== proveedorId),
  );
}

/** Al salir de la app, fuera: llevan precios, y en una tablet compartida no se quedan. */
export function olvidarLasComprasAMedias(): void {
  try {
    const claves = Array.from({ length: window.localStorage.length }, (_, i) =>
      window.localStorage.key(i),
    ).filter((c): c is string => c?.startsWith(PREFIJO) === true);
    for (const clave of claves) window.localStorage.removeItem(clave);
  } catch {
    // Nada que hacer: no había dónde guardarlas.
  }
}
