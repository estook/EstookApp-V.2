import { IconoAbrirFuera, IconoBuscar, IconoFlechaDerecha } from '@estook/iconos';
import { sinAcentos } from '@estook/dominio';
import { Boton } from '@estook/ui';
import type { LosAjustes } from '../ganchos/usarLosAjustes.ts';
import {
  buscarAjustes,
  enOtroSitioQueVe,
  nombreDeLaSeccion,
  rutaDelAjuste,
} from '../pantallas/lasSeccionesDeAjustes.ts';
import { Caja, Ficha, FichaDelAjuste, Que } from './piezas.tsx';

/** La primera palabra de lo escrito, marcada en el nombre. Sin acentos la cuenta de letras no cambia. */
function Marcado({ nombre, buscado }: { readonly nombre: string; readonly buscado: string }) {
  const palabra = sinAcentos(buscado.trim().toLowerCase()).split(/\s+/)[0] ?? '';
  const donde = palabra === '' ? -1 : sinAcentos(nombre.toLowerCase()).indexOf(palabra);
  if (donde < 0) return <>{nombre}</>;
  const hasta = donde + palabra.length;
  return (
    <>
      {nombre.slice(0, donde)}
      <mark>{nombre.slice(donde, hasta)}</mark>
      {nombre.slice(hasta)}
    </>
  );
}

/**
 * Lo que se encuentra al buscar en Ajustes: los suyos y, aparte, **lo que se ajusta en otra pantalla**, que es
 * lo que antes no se encontraba (la impresora está en la caja).
 */
export function LoBuscado({
  buscado,
  los,
  alIr,
}: {
  readonly buscado: string;
  readonly los: LosAjustes;
  readonly alIr: (ruta: string) => void;
}) {
  const aqui = buscarAjustes(los.ajustes, buscado);
  const fuera = buscarAjustes(enOtroSitioQueVe(los.quien), buscado);
  if (aqui.length + fuera.length === 0) {
    return (
      <div className="aj-caja aj-nada">
        <Ficha icono={IconoBuscar} color="#5a6568" lado={52} suave />
        <b>Nada con «{buscado.trim()}»</b>
        <p>Prueba con otra palabra, o dinos qué buscas y te lo decimos.</p>
        <Boton
          onClick={() => {
            alIr('/ajustes/cuenta#ayuda');
          }}
        >
          Escríbenos
        </Boton>
      </div>
    );
  }
  return (
    <>
      {aqui.length > 0 && (
        <Caja>
          {aqui.map((ajuste) => (
            <button
              key={ajuste.id}
              type="button"
              className="aj-fila"
              onClick={() => {
                alIr(ajuste.va?.ruta ?? rutaDelAjuste(ajuste));
              }}
            >
              <FichaDelAjuste ajuste={ajuste} />
              <Que
                titulo={<Marcado nombre={ajuste.nombre} buscado={buscado} />}
                debajo={nombreDeLaSeccion(ajuste.seccion)}
              />
              {ajuste.va === undefined ? (
                <IconoFlechaDerecha size={18} className="aj-flecha" aria-hidden />
              ) : (
                <>
                  <span className="aj-chip va">En {ajuste.va.donde}</span>
                  <IconoAbrirFuera size={16} className="aj-flecha" aria-hidden />
                </>
              )}
            </button>
          ))}
        </Caja>
      )}
      {fuera.length > 0 && (
        <>
          <h2 className="aj-sub">En otro sitio</h2>
          <Caja>
            {fuera.map((uno) => (
              <button
                key={uno.id}
                type="button"
                className="aj-fila"
                onClick={() => {
                  alIr(uno.ruta);
                }}
              >
                <Ficha
                  icono={uno.icono}
                  color={uno.donde === 'Estook TPV' ? '#ff7a00' : '#2c6e9b'}
                  suave
                />
                <Que
                  titulo={<Marcado nombre={uno.nombre} buscado={buscado} />}
                  debajo={uno.donde === 'Estook TPV' ? 'Estook TPV › Ajustes' : uno.donde}
                />
                <IconoAbrirFuera size={16} className="aj-flecha" aria-hidden />
              </button>
            ))}
          </Caja>
        </>
      )}
    </>
  );
}
