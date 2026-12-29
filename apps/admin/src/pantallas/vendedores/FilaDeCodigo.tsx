import { Flecha } from '../../armazon/piezas.tsx';
import { laOfertaEnPalabras } from '@estook/dominio';
import { Etiqueta, clases } from '@estook/ui';
import { comoEstaElCodigo, loQueDa, type CodigoDeUnVendedor } from '../../datos/vendedores.ts';
import { DibujoDelTipo } from './piezas-de-la-oferta.tsx';

/** La lista de códigos: el dibujo de lo que da, su nombre, lo que da y a cuántos ha traído (0247). */

const COLUMNAS =
  'grid w-full grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-x-[14px] gap-y-[2px] px-[18px] min-[861px]:px-e5 ' +
  'min-[1101px]:grid-cols-[44px_minmax(150px,1fr)_minmax(190px,1.4fr)_70px_110px_20px] min-[1101px]:gap-e4 ' +
  'min-[1241px]:grid-cols-[44px_minmax(180px,1fr)_minmax(240px,1.6fr)_80px_116px_20px]';

export function ListaDeCodigos({
  codigos,
  alAbrir,
}: {
  readonly codigos: readonly {
    readonly codigo: CodigoDeUnVendedor;
    /** De quién es, en «Todos los códigos». */
    readonly de?: string;
  }[];
  readonly alAbrir: (codigoId: string) => void;
}) {
  return (
    <>
      <div
        aria-hidden
        className={clases(
          COLUMNAS,
          'pt-e2 pb-[10px] text-secundario font-semibold text-texto-suave max-[1100px]:hidden',
        )}
      >
        <span />
        <span>Código</span>
        <span>Lo que da</span>
        <span className="text-right">Clientes</span>
      </div>
      <ul className="divide-y divide-borde min-[1101px]:border-t min-[1101px]:border-borde">
        {codigos.map(({ codigo: c, de }) => {
          const oferta = loQueDa(c);
          const como = comoEstaElCodigo(c);
          return (
            <li key={c.id}>
              <button
                type="button"
                aria-label={`Abrir ${c.codigo}`}
                onClick={() => {
                  alAbrir(c.id);
                }}
                className={clases(COLUMNAS, 'py-e4 text-left hover:bg-fondo')}
              >
                <span className="max-[1100px]:row-span-2">
                  <DibujoDelTipo tipo={oferta.tipo} pequeno />
                </span>
                <span className="min-w-0 font-semibold tracking-[0.02em] break-words">
                  {c.codigo}
                  {de !== undefined && (
                    <span className="block text-secundario font-normal tracking-normal text-texto-suave">
                      {de}
                    </span>
                  )}
                </span>
                <span className="min-w-0 max-[1100px]:col-span-2 max-[1100px]:col-start-2 max-[1100px]:row-start-2">
                  {laOfertaEnPalabras(oferta)}
                  {c.campana !== null && c.campana !== '' && (
                    <span className="block text-secundario text-texto-suave">{c.campana}</span>
                  )}
                </span>
                <span className="text-right font-semibold tabular-nums max-[1100px]:hidden">
                  {c.traidos}
                </span>
                <span className="max-[1100px]:col-start-3 max-[1100px]:row-start-1">
                  <Etiqueta tono={como.tono}>{como.texto}</Etiqueta>
                </span>
                <span className="max-[1100px]:hidden">
                  <Flecha />
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}
