import type { ReactNode } from 'react';
import { comoCambiaEnPorcentaje, deUnVistazo, fechaOperativa, nombreDelDia } from '@estook/dominio';
import { clases } from '@estook/ui';
import { usarElAncho } from '../ganchos/usarElAncho.ts';
import { usarEntrarEn } from '../ganchos/usarElCentro.ts';
import {
  deCuandoEs,
  elObjetivoEnLetra,
  elTonoDelCambio,
  enPorcentaje,
  frenteASu,
  porQueNoSeCompara,
  seHaPasado,
  vendidoEn,
} from './comoSeDice.ts';
import type { MisRestaurantes, UnRestaurante } from './contrato.ts';
import { Marca } from './Piezas.tsx';

/** Con dos no hace falta una lista: cara a cara, con los mismos datos en la misma línea (lámina 4). */
export function CaraACara({ datos }: { readonly datos: MisRestaurantes }) {
  const ancho = usarElAncho();
  return ancho === 'movil' ? <EnElMovil datos={datos} /> : <EnGrande datos={datos} />;
}

const loVendido = (r: UnRestaurante) =>
  r.ventas === null || r.ventas.valor === null ? '—' : deUnVistazo(r.ventas.valor);

function elObjetivoDeLosDos(
  a: UnRestaurante,
  b: UnRestaurante,
  de: (r: UnRestaurante) => number | null,
): string | undefined {
  const [x, y] = [de(a), de(b)];
  if (x === null && y === null) return undefined;
  if (x === y && x !== null) return `Objetivo de los dos: ${elObjetivoEnLetra(x)}`;
  const uno = (v: number | null) => (v === null ? 'sin poner' : elObjetivoEnLetra(v));
  return `Objetivos: ${uno(x)} y ${uno(y)}`;
}

function EnGrande({ datos }: { readonly datos: MisRestaurantes }) {
  const entrarEn = usarEntrarEn();
  const [a, b] = datos.restaurantes;
  if (a === undefined || b === undefined) return null;
  const deCuando = deCuandoEs(datos);
  const filas: {
    readonly titulo: string;
    readonly debajo?: string | undefined;
    readonly de: (r: UnRestaurante) => ReactNode;
  }[] = [
    {
      titulo: vendidoEn(datos.periodo),
      debajo: frenteASu(datos.periodo, datos.hoy),
      de: (r) => {
        const cambio = r.ventas?.cambio ?? null;
        return (
          <>
            {loVendido(r)}
            <span
              className={clases(
                'ml-e3 text-[calc(14.5px*var(--e))]',
                cambio === null
                  ? 'font-normal text-texto-suave'
                  : (elTonoDelCambio(cambio) ?? 'font-normal text-texto-suave'),
              )}
            >
              {cambio === null ? porQueNoSeCompara(r) : comoCambiaEnPorcentaje(cambio)}
            </span>
          </>
        );
      },
    },
    { titulo: 'Mesas abiertas ahora', de: (r) => r.ahora.mesas ?? 0 },
  ];
  if (a.ve.genero || b.ve.genero) {
    filas.push({
      titulo: `Género, ${deCuando}`,
      debajo: elObjetivoDeLosDos(a, b, (r) => r.objetivoDeGenero),
      de: (r) => <Porcentaje valor={r.genero} objetivo={r.objetivoDeGenero} />,
    });
  }
  if (a.ve.personal || b.ve.personal) {
    filas.push({
      titulo: `Personal, ${deCuando}`,
      debajo: elObjetivoDeLosDos(a, b, (r) => r.objetivoDePersonal),
      de: (r) => <Porcentaje valor={r.personal} objetivo={r.objetivoDePersonal} />,
    });
  }
  filas.push({ titulo: 'Avisos sin leer', de: (r) => r.avisos });

  return (
    <section aria-label="Los dos, cara a cara" className="cc-tarjeta">
      <table className="w-full table-fixed border-collapse">
        <colgroup>
          <col className="w-[34%]" />
          <col className="w-[33%]" />
          <col className="w-[33%]" />
        </colgroup>
        <thead className="bg-[var(--cabecera)]">
          <tr>
            <td />
            {[a, b].map((r) => (
              <th key={r.id} scope="col" className="px-[22px] py-e4 text-left">
                <span className="flex items-center gap-e3">
                  <Marca id={r.id} nombre={r.nombre} tamano={38} />
                  <span className="min-w-0 flex-1 truncate text-[calc(16px*var(--e))] font-bold">
                    {r.nombre}
                  </span>
                  <button
                    type="button"
                    className="cc-boton chico"
                    aria-label={`Entrar en ${r.nombre}`}
                    onClick={() => {
                      void entrarEn(r.id);
                    }}
                  >
                    Entrar
                  </button>
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filas.map((f) => (
            <tr key={f.titulo} className="h-[60px] border-t border-[var(--linea)]">
              <th scope="row" className="px-[22px] py-[10px] text-left">
                <span className="block text-[calc(15px*var(--e))] font-semibold">{f.titulo}</span>
                {f.debajo !== undefined && (
                  <span className="block text-[calc(13px*var(--e))] font-normal text-texto-suave">
                    {f.debajo}
                  </span>
                )}
              </th>
              {[a, b].map((r) => (
                <td
                  key={r.id}
                  className="px-[22px] text-[calc(20px*var(--e))] font-bold tabular-nums"
                >
                  {f.de(r)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function Porcentaje({
  valor,
  objetivo,
}: {
  readonly valor: number | null;
  readonly objetivo: number | null;
}) {
  if (valor === null) return <span className="font-normal text-texto-suave">—</span>;
  return (
    <span className={clases(seHaPasado(valor, objetivo) && '!font-bold mal')}>
      {enPorcentaje(valor)}
    </span>
  );
}

function EnElMovil({ datos }: { readonly datos: MisRestaurantes }) {
  const entrarEn = usarEntrarEn();
  const [a, b] = datos.restaurantes;
  if (a === undefined || b === undefined) return null;
  const cambio = (r: UnRestaurante) => {
    const c = r.ventas?.cambio ?? null;
    return c === null ? (
      <span className="font-normal text-texto-suave">—</span>
    ) : (
      <span className={clases(elTonoDelCambio(c))}>{comoCambiaEnPorcentaje(c)}</span>
    );
  };
  const normal = {
    hoy: `Su ${nombreDelDia(fechaOperativa(datos.hoy))} normal`,
    semana: 'Su semana normal',
    mes: 'Su mes normal',
  }[datos.periodo];
  const filas: readonly (readonly [string, (r: UnRestaurante) => ReactNode])[] = [
    [vendidoEn(datos.periodo), loVendido],
    [normal, cambio],
    ['Mesas ahora', (r) => r.ahora.mesas ?? 0],
    ...(a.ve.genero || b.ve.genero
      ? [
          [
            'Género',
            (r: UnRestaurante) => <Porcentaje valor={r.genero} objetivo={r.objetivoDeGenero} />,
          ] as const,
        ]
      : []),
    ...(a.ve.personal || b.ve.personal
      ? [
          [
            'Personal',
            (r: UnRestaurante) => <Porcentaje valor={r.personal} objetivo={r.objetivoDePersonal} />,
          ] as const,
        ]
      : []),
  ];
  return (
    <section aria-label="Los dos, cara a cara" className="cc-tarjeta">
      <table className="w-full border-collapse text-[calc(14px*var(--e))]">
        <thead className="bg-[var(--cabecera)]">
          <tr>
            <td />
            {[a, b].map((r) => (
              <th
                key={r.id}
                scope="col"
                className="px-e2 py-[12px] text-right align-bottom text-[calc(13px*var(--e))] font-bold last:pr-[14px]"
              >
                {r.nombre}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filas.map(([titulo, de]) => (
            <tr key={titulo} className="h-[43px] border-t border-[var(--linea)]">
              <th scope="row" className="pl-[14px] pr-e2 text-left font-normal text-texto-suave">
                {titulo}
              </th>
              {[a, b].map((r) => (
                <td
                  key={r.id}
                  className="whitespace-nowrap px-e2 text-right font-bold tabular-nums last:pr-[14px]"
                >
                  {de(r)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="flex gap-e2 border-t border-[var(--linea)] px-[14px] py-[12px]">
        {[a, b].map((r, i) => (
          <button
            key={r.id}
            type="button"
            aria-label={`Entrar en ${r.nombre}`}
            className="cc-boton chico min-w-0 !shrink flex-auto !px-[10px]"
            onClick={() => {
              void entrarEn(r.id);
            }}
          >
            <span className="truncate">{`${i === 0 ? 'Entrar en' : 'En'} ${r.nombre}`}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
