import {
  centimos,
  conSimbolo,
  conSuDescuento,
  elPrecioConOferta,
  loQueDescuentaElCobro,
  plural,
  type CodigoDePlan,
  type EscalonDeOferta,
  type Intervalo,
} from '@estook/dominio';
import { laOfertaDeAntes } from '../ganchos/usarElCodigo.ts';
import { masIva, type MiSuscripcion, type UnaOferta } from './contrato.ts';

/** Con cuál se paga: la del código de su vendedor o la que hay para todos (0247). */
export type CualOferta = 'codigo' | 'general';

export interface LoQueSeLleva {
  /** La de su código. Con «sin descuento», su código está apuntado y nada más. */
  readonly codigo: UnaOferta | null;
  readonly general: UnaOferta | null;
  /** Solo si hay que elegir: las dos descuentan. */
  readonly eligiendo: CualOferta | null;
  /** La que cuenta para los precios. Nula: el precio normal. */
  readonly oferta: UnaOferta | null;
  readonly escalones: readonly EscalonDeOferta[];
  readonly dias: number | null;
}

/** Lo mismo que decide el servidor (`laQueSeLleva`): la del código, salvo que no dé nada o elija la otra. */
export function loQueSeLleva(s: MiSuscripcion | undefined, elegida: CualOferta): LoQueSeLleva {
  const deAntes = s?.descuento ?? null;
  const codigo =
    s?.ofertas?.codigo ??
    (s?.ofertas === undefined && deAntes !== null
      ? {
          ...laOfertaDeAntes(deAntes.porcentaje),
          codigo: deAntes.codigo,
          dias: s?.diasDePrueba ?? null,
        }
      : null);
  const general = s?.ofertas?.general ?? null;
  const conSuyo = codigo !== null && codigo.tipo !== 'sin';
  const eligiendo = conSuyo && general !== null ? elegida : null;
  const oferta = eligiendo === 'general' || !conSuyo ? general : codigo;
  return {
    codigo,
    general,
    eligiendo,
    oferta,
    escalones: oferta?.escalones ?? [],
    dias: oferta === null ? (s?.diasDePrueba ?? null) : oferta.dias,
  };
}

// ── Quien ya la lleva ────────────────────────────────────────────────────────

/** Un importe de su próximo cobro, con lo que le queda de su oferta. Sin ella, el mismo. */
export function conSuOferta(
  s: MiSuscripcion,
  de: { readonly plan: CodigoDePlan; readonly intervalo: Intervalo },
  importe: number,
): number {
  return conSuDescuento(importe, loQueDescuentaElCobro(s.suOferta?.escalones ?? [], de, 1));
}

/** «Con MARTA20-5M, 3 meses más. Después, 69,00 € + IVA.» Nulo si no lleva oferta. */
export function loQueLeQuedaDeSuOferta(s: MiSuscripcion): string | null {
  const suya = s.suOferta ?? null;
  if (suya === null || s.plan === null || s.cuota === null) return null;
  const intervalo = s.intervalo ?? 'mes';
  const p = elPrecioConOferta(suya.escalones, s.plan, intervalo, s.cuota);
  if (p.antes === null) return null;
  const con = suya.codigo === null ? 'Con tu oferta' : `Con ${suya.codigo}`;
  const [luego] = p.despues;
  if (p.meses === null || luego === undefined) return `${con}, para siempre.`;
  const cuanto =
    intervalo === 'ano'
      ? plural(p.meses / 12, 'año más', 'años más')
      : plural(p.meses, 'mes más', 'meses más');
  return `${con}, ${cuanto}. Después, ${conSimbolo(centimos(luego))}${masIva(s)}.`;
}
