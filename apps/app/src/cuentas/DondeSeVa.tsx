import type { CSSProperties, ReactNode } from 'react';
import { elRepartoDeCien, frenteASuObjetivo, losTrozosDeLaBarra } from '@estook/dominio';
import { clases } from '@estook/ui';
import { euros } from '../panel/elPanel/piezas.tsx';
import type { LasCuentas } from './contrato.ts';
import { elNombreDelPeriodo, enCuantosDias } from './comoSeDice.ts';

/**
 * **De lo que se vende, cuánto se va** (0232, láminas 5, 6 y 9): una barra con tres trozos y, debajo, cada
 * uno. La misma en el Panel y en Cuentas. Lo que su puesto no ve no sale, ni lo que se sabría restando.
 */
export function DondeSeVa({
  cuentas,
  derecha,
}: {
  readonly cuentas: LasCuentas;
  /** Lo que va en la esquina: «Ver las cuentas», en el Panel. */
  readonly derecha?: ReactNode;
}) {
  const seVa = {
    genero: cuentas.genero?.porciento ?? null,
    personal: cuentas.personal?.porciento ?? null,
  };
  const cien = elRepartoDeCien(seVa);
  const trozos = losTrozosDeLaBarra(seVa);
  const { queda } = cuentas;
  // Sin una sola compra apuntada, «queda el 100 %» sería mentira: se dice qué falta.
  const sinCompras = cuentas.genero?.importe === 0;
  return (
    <section
      aria-label={elNombreDelPeriodo(cuentas)}
      className="cc-tarjeta ct-reparto"
      style={
        {
          '--g': `${String(trozos.genero)}fr`,
          '--p': `${String(trozos.personal)}fr`,
          '--q': `${String(Math.max(trozos.queda, 1))}fr`,
        } as CSSProperties
      }
    >
      <div className="total">
        <h2>{elNombreDelPeriodo(cuentas)}</h2>
        <span className="cuanto">{euros(cuentas.vendido)}</span>
        <span className="en-que">{enCuantosDias(cuentas.diasConTotal)}</span>
        {derecha}
      </div>
      <div className="ct-barra" aria-hidden>
        <span className="genero" style={{ width: `${String(trozos.genero)}%` }} />
        <span className="personal" style={{ width: `${String(trozos.personal)}%` }} />
        {queda !== null && queda.porciento !== null && !sinCompras && (
          <span className="queda" style={{ width: `${String(trozos.queda)}%` }} />
        )}
      </div>
      <dl className="ct-partes">
        {cuentas.genero !== null && (
          <UnaParte
            cual="genero"
            nombre="Género"
            puntos={cien.genero}
            importe={cuentas.genero.importe}
            frente={
              sinCompras
                ? { texto: 'Sin ningún albarán apuntado', como: null }
                : cuentas.genero.porciento === null
                  ? null
                  : frenteASuObjetivo(cuentas.genero.porciento, cuentas.genero.objetivo)
            }
          />
        )}
        {cuentas.personal !== null && (
          <UnaParte
            cual="personal"
            nombre="Personal"
            puntos={cien.personal}
            importe={cuentas.personal.importe}
            frente={
              cuentas.sinSueldo > 0
                ? {
                    texto:
                      cuentas.sinSueldo === 1
                        ? 'Falta el sueldo de una persona'
                        : `Falta el sueldo de ${String(cuentas.sinSueldo)} personas`,
                    como: null,
                  }
                : cuentas.personal.porciento === null
                  ? null
                  : frenteASuObjetivo(cuentas.personal.porciento, cuentas.personal.objetivo)
            }
          />
        )}
        {queda !== null && (
          <UnaParte
            cual="queda"
            nombre="Lo que queda"
            puntos={queda.porciento === null || sinCompras ? null : cien.queda}
            importe={sinCompras ? null : queda.importe}
            frente={
              sinCompras
                ? { texto: 'Sale al apuntar lo que compras', como: null }
                : queda.importe < 0
                  ? { texto: 'Se ha ido más de lo que se ha vendido', como: 'mal' }
                  : { texto: 'Para alquiler, luz, impuestos y tu sueldo', como: null }
            }
          />
        )}
      </dl>
    </section>
  );
}

function UnaParte({
  cual,
  nombre,
  puntos,
  importe,
  frente,
}: {
  readonly cual: 'genero' | 'personal' | 'queda';
  readonly nombre: string;
  readonly puntos: number | null;
  /** Nulo si no se puede saber todavía. */
  readonly importe: number | null;
  readonly frente: { readonly texto: string; readonly como: 'bien' | 'mal' | null } | null;
}) {
  return (
    <div className={clases('ct-parte', cual, frente?.como === 'mal' && 'se-pasa')}>
      <dt>
        <span className="punto" aria-hidden />
        {nombre}
      </dt>
      <dd className="cifras">
        <span className="puntos">{puntos === null ? '—' : `${String(puntos)} %`}</span>
        <span className="euros">{importe === null ? '' : euros(importe)}</span>
      </dd>
      {frente !== null && <dd className={clases('frente', frente.como)}>{frente.texto}</dd>}
    </div>
  );
}
