import type { ReactNode } from 'react';
import {
  CORREO_DE_AYUDA,
  HORARIO_DE_AYUDA,
  TELEFONO_DE_AYUDA,
  TELEFONO_DE_AYUDA_PARA_LLAMAR,
  VERSION_DE_LAS_CONDICIONES,
} from '@estook/dominio';

/**
 * Las páginas legales de la web (0042): la privacidad, las condiciones y el contrato de datos (0274).
 *
 * ── Son un borrador razonable, no un texto revisado por un abogado ───────────
 *
 * Richi: «redáctalas tú, básicas». Están escritas para decir la verdad de lo que
 * Estook hace hoy —qué datos guarda, con quién los comparte, qué se paga— y en
 * lenguaje llano. **Antes de crecer, que las revise alguien que sepa**: está
 * apuntado en `docs/historia/pasos/pasos-antes-de-m8.md`.
 *
 * ── Quién es el titular ──────────────────────────────────────────────────────
 *
 * Puestos el 21 de septiembre de 2026. **Todavía no hay sociedad**: el titular es
 * una persona física, y por eso donde iba la razón social va su nombre y
 * apellidos, y el NIF es su DNI.
 *
 * Esto es **obligatorio y público**, no una formalidad: el artículo 10 de la
 * LSSI-CE exige que quien presta un servicio por internet dé su nombre, su NIF y
 * su domicilio de forma «permanente, fácil, directa y gratuita». Sin esto no se
 * puede cobrar a nadie.
 *
 * > **Y lo que eso significa, dicho claro:** hasta que haya una sociedad con su
 * > domicilio social, el que sale publicado es **el domicilio particular del
 * > titular**. Es lo que le pasa a cualquier autónomo, y se arregla el día que se
 * > constituya la sociedad: se cambia aquí, y ya.
 *
 * Cuando exista la sociedad hay que cambiar además el CIF, añadir los datos del
 * Registro Mercantil, y volver a mirar las condiciones enteras.
 */
export const TITULAR = {
  nombre: 'Estook',
  /** Nombre y apellidos mientras no haya sociedad. */
  razonSocial: 'Ricardo Ruiz García' as string | null,
  nif: '54217804L' as string | null,
  domicilio: 'Avenida del Monte 59, 28250 Torrelodones, Madrid, España' as string | null,
  /** El de los clientes (Richi, 2-dic): `info@estook.com`. El de entrar en el admin no sale aquí. */
  correo: CORREO_DE_AYUDA,
} as const;

/** Los textos legales, en el índice de la izquierda (0174). El aviso legal es «Quiénes somos». */
const INDICE = [
  { destino: '/condiciones/#quienes-somos', texto: 'Aviso legal', de: null },
  { destino: '/privacidad/', texto: 'Privacidad', de: 'privacidad' },
  { destino: '/condiciones/', texto: 'Condiciones de uso', de: 'condiciones' },
  { destino: '/contrato-de-datos/', texto: 'Contrato de datos', de: 'contrato-de-datos' },
  { destino: '/privacidad/#cookies', texto: 'Cookies', de: null },
  { destino: '/licencias/', texto: 'Licencias', de: 'licencias' },
] as const;

/**
 * El identificador de un apartado, sacado de su título y sin su número: «1. Quiénes somos» →
 * `quienes-somos`. Así, si un punto cambia de número, los enlaces siguen valiendo.
 */
function idDelApartado(titulo: string): string {
  return titulo
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/^\d+\.\s*/, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/**
 * La página de un texto legal, con el aspecto de la web nueva (0174): la cabecera y el pie los
 * pone `web.js` alrededor; aquí va lo de dentro, con el índice de los textos a la izquierda.
 */
export function PaginaLegal({
  titulo,
  pagina,
  fecha = `Versión del ${VERSION_DE_LAS_CONDICIONES}`,
  children,
}: {
  readonly titulo: string;
  readonly pagina: 'privacidad' | 'condiciones' | 'contrato-de-datos' | 'licencias';
  /** Lo que va debajo del título; en los textos legales, su versión. */
  readonly fecha?: string;
  readonly children: ReactNode;
}) {
  return (
    <main>
      <header className="pagina-cabeza envoltura legal-cabeza">
        <span className="antetitulo">Legal</span>
        <h1 className="grande">{titulo}</h1>
        <p className="fecha">{fecha}</p>
      </header>
      <section className="seccion legal-seccion" aria-label="Textos legales">
        <div className="envoltura legal">
          <nav aria-label="Textos legales">
            {INDICE.map((entrada) => (
              <a
                key={entrada.destino}
                href={entrada.destino}
                aria-current={entrada.de === pagina ? 'page' : undefined}
              >
                {entrada.texto}
              </a>
            ))}
          </nav>
          <article>{children}</article>
        </div>
      </section>
    </main>
  );
}

export function Apartado({
  titulo,
  children,
}: {
  readonly titulo: string;
  readonly children: ReactNode;
}) {
  return (
    <section id={idDelApartado(titulo)} className="apartado">
      <h2>{titulo}</h2>
      {children}
    </section>
  );
}

export function Lista({ children }: { readonly children: ReactNode }) {
  return <ul>{children}</ul>;
}

/** Quién es el titular, con lo que se sabe y sin inventar lo que no. */
export function ElTitular() {
  return (
    <Lista>
      <li>Nombre comercial: {TITULAR.nombre}</li>
      {TITULAR.razonSocial !== null && <li>Titular: {TITULAR.razonSocial}</li>}
      {TITULAR.nif !== null && <li>NIF: {TITULAR.nif}</li>}
      {TITULAR.domicilio !== null && <li>Domicilio: {TITULAR.domicilio}</li>}
      <li>
        Contacto: <a href={`mailto:${TITULAR.correo}`}>{TITULAR.correo}</a> y{' '}
        <a href={TELEFONO_DE_AYUDA_PARA_LLAMAR}>{TELEFONO_DE_AYUDA}</a>, {HORARIO_DE_AYUDA}
      </li>
    </Lista>
  );
}
