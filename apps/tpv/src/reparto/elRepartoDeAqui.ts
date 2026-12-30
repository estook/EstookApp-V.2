import type { ClienteApi } from '@estook/cliente-api';
import { tokenDelAparato } from '@estook/dominio';
import { crearClienteDelTpv, leerLaLlave } from '../datos/cliente.ts';
import type { MiReparto } from '../datos/tipos.ts';
import type { ComoPaga, PorMandar } from './loMio.ts';

/**
 * **El reparto de este móvil** (0255): su llave, lo que aún no ha llegado a Estook y el orden de sus
 * entregas. **Se queda en el aparato** —abrir el mapa cierra el navegador en muchos móviles—, y se borra al
 * entregar el dinero, al volver sin nada encima o al desvincular el aparato.
 */
export interface RepartoDeAqui {
  readonly turno: string;
  readonly personaId: string;
  readonly nombre: string;
  /** Se ve el reparto. Cerrado, el comandero, con «Seguir con el reparto». */
  readonly abierto: boolean;
  /** Lo que ya va marcado al abrir «Reparto»: el pedido donde se tocó «Lo llevo yo». */
  readonly elegidos: readonly string[];
  readonly orden: readonly string[];
  /** Cómo paga cada uno, si al llegar era de otra forma. */
  readonly formas: Readonly<Record<string, ComoPaga>>;
  readonly cola: readonly PorMandar[];
  /** Lo último leído: sin cobertura, y al volver del mapa, se ve al momento. */
  readonly leido: MiReparto | null;
  /** La caja ya recibió su dinero (o pasaron las 16 horas): la llave no vale. */
  readonly acabado: boolean;
}

const DONDE = 'estook.tpv.reparto';
const oyentes = new Set<() => void>();
let deAhora: RepartoDeAqui | null | undefined;

function leer(): RepartoDeAqui | null {
  try {
    const crudo = window.localStorage.getItem(DONDE);
    if (crudo === null) return null;
    const lo = JSON.parse(crudo) as Partial<RepartoDeAqui>;
    if (typeof lo.turno !== 'string' || typeof lo.personaId !== 'string') return null;
    return {
      turno: lo.turno,
      personaId: lo.personaId,
      nombre: lo.nombre ?? '',
      abierto: lo.abierto === true,
      elegidos: lo.elegidos ?? [],
      orden: lo.orden ?? [],
      formas: lo.formas ?? {},
      cola: lo.cola ?? [],
      leido: lo.leido ?? null,
      acabado: lo.acabado === true,
    };
  } catch {
    return null;
  }
}

export function elRepartoDeAqui(): RepartoDeAqui | null {
  deAhora ??= leer();
  return deAhora;
}

export function escucharElReparto(oyente: () => void): () => void {
  oyentes.add(oyente);
  return () => {
    oyentes.delete(oyente);
  };
}

function poner(nuevo: RepartoDeAqui | null): void {
  deAhora = nuevo;
  try {
    if (nuevo === null) window.localStorage.removeItem(DONDE);
    else window.localStorage.setItem(DONDE, JSON.stringify(nuevo));
  } catch {
    // Sin dónde guardarlo, vale mientras no se cierre.
  }
  for (const o of oyentes) o();
}

export function cambiarElReparto(cambio: (antes: RepartoDeAqui) => Partial<RepartoDeAqui>): void {
  const antes = elRepartoDeAqui();
  if (antes !== null) poner({ ...antes, ...cambio(antes) });
}

export function empezarAqui(
  de: Pick<RepartoDeAqui, 'turno' | 'personaId' | 'nombre' | 'elegidos'>,
): void {
  poner({
    ...de,
    abierto: true,
    orden: [],
    formas: {},
    cola: [],
    leido: null,
    acabado: false,
  });
}

/** La llave ya no vale: fuera las calles y los teléfonos, y queda lo que no llegó a mandarse (0256). */
export function acabarAqui(turno: string): void {
  cambiarElReparto((antes) =>
    antes.turno === turno ? { acabado: true, leido: null, elegidos: [], orden: [] } : {},
  );
}

/** Se acabó: no queda nada suyo en el aparato, ni las calles de los clientes. */
export function olvidarElReparto(): void {
  poner(null);
}

/** El cliente con la llave del reparto, o nulo si el aparato ya no está vinculado. */
export function clienteDelReparto(turno: string, alAcabar?: () => void): ClienteApi | null {
  const llave = leerLaLlave();
  if (llave === null) return null;
  return crearClienteDelTpv({
    token: () => tokenDelAparato(turno, llave),
    ...(alAcabar === undefined ? {} : { alCaducar: alAcabar }),
  });
}
