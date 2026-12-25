import leidas from 'virtual:licencias';
import type { LasLicencias } from '../../../herramientas/licencias.ts';
import { Apartado, PaginaLegal } from './Legal.tsx';

const licencias = leidas as LasLicencias;

/**
 * **Los autores y las licencias de lo que usamos** (0220). No se escriben aquí: se leen de cada librería
 * al construir la web (`herramientas/licencias.ts`), y así no se quedan viejos.
 */
export function Licencias() {
  return (
    <PaginaLegal
      titulo="Licencias"
      pagina="licencias"
      fecha="Se actualiza con cada versión de Estook"
    >
      <Apartado titulo="El trabajo de otros, en Estook">
        <p>
          Estook está hecho con programas, iconos, letra y fotos de otras personas, que dejan
          usarlos con su licencia. Estos son sus autores. Gracias.
        </p>
      </Apartado>

      <Apartado titulo="Iconos, letra, fotos y datos">
        <ul className="de-otros">
          {licencias.loDemas.map((x) => (
            <li key={x.nombre}>
              {x.que}: <a href={x.web}>{x.nombre}</a> · {x.licencia}
              <small>{x.autores}</small>
            </li>
          ))}
        </ul>
      </Apartado>

      {licencias.licencias.map((l) => {
        const nombre = comoSeLlama(l.nombre);
        return (
          <Apartado key={l.nombre} titulo={`Con licencia ${nombre}`}>
            <ul className="de-otros">
              {l.librerias.map((x) => (
                <li key={`${x.nombre}|${x.autores.join('|')}`}>
                  {x.web === null ? x.nombre : <a href={x.web}>{x.nombre}</a>}
                  <small>{x.autores.join(' · ')}</small>
                </li>
              ))}
            </ul>
            {l.texto === null ? (
              LA_DE_GSAP.test(l.nombre) && (
                <p>
                  Su texto está en <a href="https://gsap.com/standard-license">gsap.com</a>.
                </p>
              )
            ) : (
              <details>
                <summary>El texto de la licencia {nombre}</summary>
                <pre lang="en">{l.texto}</pre>
              </details>
            )}
          </Apartado>
        );
      })}
    </PaginaLegal>
  );
}

const LA_DE_GSAP = /gsap\.com/;

function comoSeLlama(nombre: string): string {
  if (LA_DE_GSAP.test(nombre)) return 'de GSAP, gratuita';
  return nombre === 'MIT AND ISC' ? 'MIT e ISC' : nombre;
}
