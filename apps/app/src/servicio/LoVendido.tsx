import { laDiferenciaEnTexto } from '@estook/dominio';
import { DIRECCION_DE_ESTOOK_TPV } from '../pantallas/direccionDeEstookTpv.ts';
import type { LoDeUnaPlataforma } from './contrato.ts';
import { COLOR_DEL_CANAL, claseDelCuadre, enSuOrden } from './loVendido.ts';
import './lo-vendido.css';

/** **La barra por canal**: la caja, Uber Eats y Glovo, cada uno con lo suyo; una luz la recorre. */
export function BarraDeCanales({
  caja,
  plataformas,
  grande = false,
}: {
  readonly caja: number;
  readonly plataformas: readonly LoDeUnaPlataforma[];
  readonly grande?: boolean;
}) {
  const partes = [
    { color: COLOR_DEL_CANAL.caja, cuanto: caja },
    ...enSuOrden(plataformas).map((p) => ({
      color: COLOR_DEL_CANAL[p.plataforma],
      cuanto: p.vendido,
    })),
  ].filter((p) => p.cuanto > 0);
  return (
    <div className={grande ? 'barra grande' : 'barra'} aria-hidden="true">
      {partes.map((p) => (
        <i key={p.color} style={{ flex: p.cuanto, background: p.color }} />
      ))}
    </div>
  );
}

export function Punto({ color }: { readonly color: string }) {
  return <i className="punto" style={{ background: color }} />;
}

export function PastillaDelCuadre({
  diferencia,
  chip = false,
}: {
  readonly diferencia: number;
  readonly chip?: boolean;
}) {
  return (
    <span className={`${chip ? 'chip-estado' : 'pill'} ${claseDelCuadre(diferencia)}`}>
      {laDiferenciaEnTexto(diferencia)}
    </span>
  );
}

/**
 * **«Ajustes», subrayado y que lleva a su sitio** (Richi, 17-dic): la comisión y el envase de cada
 * plataforma están en Estook TPV › Ajustes › Integraciones.
 */
export function EnlaceAAjustes() {
  return (
    <a
      className="ajustes"
      href={`${DIRECCION_DE_ESTOOK_TPV}#/ajustes/integraciones`}
      title="Estook TPV › Ajustes › Integraciones"
    >
      Ajustes
    </a>
  );
}
