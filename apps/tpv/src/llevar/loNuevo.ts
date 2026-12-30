import type { LoDeLlevar } from '../datos/tipos.ts';
import { lasFasesDe, type Fase } from './lasFases.ts';

/**
 * **Lo que ha entrado y nadie ha visto en este aparato** (0253; Richi, 30-dic: «si entra uno nuevo y no se
 * ha visto, que palpite»). Dos avisos distintos:
 *
 *   · **lo que hay que aceptar** (Uber Eats y Glovo) late en rojo hasta decidir: eso no se mira aquí, sale
 *     de lo que espera en «Nuevos»
 *   · **lo que ha entrado solo** —de otro aparato, aceptado solo, programado que pasa a la cocina, o listo
 *     que llega a «Acabados»— pone en naranja el número de su sitio hasta que se mira, da tres latidos y
 *     lleva «Nuevo» un minuto
 *
 * **Lo que apunta uno mismo no le avisa**, y lo que ya estaba al abrir la app, tampoco. Es de cada aparato y
 * de este rato: no se guarda ni viaja.
 */

export interface Apunte {
  readonly fase: Fase;
  /** Da sus tres latidos al verse. */
  readonly late: boolean;
  /** Lleva «Nuevo» el primer minuto. */
  readonly nuevo: boolean;
  /** Cuándo se vio aquí; nulo si aún no. */
  readonly visto: number | null;
}

/** Dónde hay algo sin ver: su lista, y arriba, en «Para llevar». */
export type DondeSinVer = Fase | 'arriba';

export interface LoNuevo {
  readonly local: string;
  readonly apuntes: ReadonlyMap<string, Apunte>;
  readonly sinVer: ReadonlySet<DondeSinVer>;
}

/** Los tres latidos, y el minuto de «Nuevo». */
export const LO_QUE_LATE = 3_300;
export const LO_QUE_DURA_NUEVO = 60_000;

/**
 * Lo que cambia con cada lectura. **Un pedido que ya se conoció no vuelve a ser nuevo** aunque desaparezca
 * un rato: sin internet se enseña lo último guardado, y al volver no puede sonar todo otra vez.
 */
export function conLoLeido(
  antes: LoNuevo | null,
  local: string,
  fases: ReadonlyMap<string, Fase>,
  mios: ReadonlySet<string>,
): LoNuevo {
  if (antes?.local !== local) {
    const apuntes = new Map<string, Apunte>();
    for (const [id, fase] of fases) {
      apuntes.set(id, { fase, late: false, nuevo: false, visto: 0 });
    }
    return { local, apuntes, sinVer: new Set() };
  }
  let cambia = false;
  const apuntes = new Map(antes.apuntes);
  const sinVer = new Set(antes.sinVer);
  for (const [id, fase] of fases) {
    const de = antes.apuntes.get(id);
    if (de?.fase === fase) continue;
    cambia = true;
    if (de === undefined && mios.has(id)) {
      apuntes.set(id, { fase, late: false, nuevo: false, visto: 0 });
      continue;
    }
    // De «Acabados» no se vuelve, y pasar a programado es cosa de quien le cambia la hora.
    // Lo que sale a la calle (0255) no avisa: si vuelve sin entregar, entra otra vez, y entonces sí.
    const vuelveAtras = de !== undefined && (fase === 'programado' || fase === 'calle');
    if (vuelveAtras) {
      apuntes.set(id, { ...de, fase });
      continue;
    }
    if (fase === 'calle') {
      apuntes.set(id, { fase, late: false, nuevo: false, visto: 0 });
      continue;
    }
    const entra = de === undefined || de.fase === 'programado';
    apuntes.set(id, { fase, late: true, nuevo: entra && fase === 'curso', visto: null });
    sinVer.add(fase);
    if (entra || de.fase === 'calle') sinVer.add('arriba');
  }
  // Donde ya no queda nada sin ver, el número vuelve a su color.
  for (const donde of sinVer) {
    const queda = [...fases].some(([id, fase]) => {
      const a = apuntes.get(id);
      return a?.visto === null && (donde === 'arriba' || fase === donde);
    });
    if (!queda) {
      sinVer.delete(donde);
      cambia = true;
    }
  }
  return cambia ? { local, apuntes, sinVer } : antes;
}

// ─── Lo de este aparato ─────────────────────────────────────────────────────

let loDeAhora: LoNuevo | null = null;
const mios = new Set<string>();
const oyentes = new Set<() => void>();

function poner(nuevo: LoNuevo | null): void {
  if (nuevo === loDeAhora) return;
  loDeAhora = nuevo;
  for (const o of oyentes) o();
}

export function loNuevo(): LoNuevo | null {
  return loDeAhora;
}

export function escucharLoNuevo(oyente: () => void): () => void {
  oyentes.add(oyente);
  return () => {
    oyentes.delete(oyente);
  };
}

export function leerLoNuevo(local: string, lo: LoDeLlevar, ahoraMs: number): void {
  poner(conLoLeido(loDeAhora, local, lasFasesDe(lo, ahoraMs), mios));
}

/** Lo apunta este aparato: que no se avise a sí mismo. */
export function esDeEsteAparato(cuentaId: string): void {
  mios.add(cuentaId);
}

/** Aceptado aquí, a mano: late en «En curso», donde acaba de aparecer, pero no es una sorpresa. */
export function aceptadoAqui(cuentaId: string): void {
  if (loDeAhora === null) return;
  const apuntes = new Map(loDeAhora.apuntes);
  const sinVer = new Set(loDeAhora.sinVer);
  apuntes.set(cuentaId, { fase: 'curso', late: true, nuevo: false, visto: null });
  sinVer.add('curso');
  poner({ ...loDeAhora, apuntes, sinVer });
}

/** Se está mirando esa lista (o «Para llevar»): su número deja de avisar. */
export function yaSeMira(donde: DondeSinVer): void {
  if (loDeAhora?.sinVer.has(donde) !== true) return;
  const sinVer = new Set(loDeAhora.sinVer);
  sinVer.delete(donde);
  poner({ ...loDeAhora, sinVer });
}

/** El pedido ha salido en la pantalla: su minuto de «Nuevo» y sus latidos empiezan ahora. */
export function yaSeVe(cuentaId: string, ahoraMs: number): void {
  const apunte = loDeAhora?.apuntes.get(cuentaId);
  if (loDeAhora === null || apunte?.visto !== null) return;
  const apuntes = new Map(loDeAhora.apuntes);
  apuntes.set(cuentaId, { ...apunte, visto: ahoraMs });
  poner({ ...loDeAhora, apuntes });
}

/** Para las pruebas. */
export function olvidarLoNuevo(): void {
  mios.clear();
  poner(null);
}
