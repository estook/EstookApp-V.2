import { ALGO_RARO, DONDE_SE_AVISA_DE_ALGO_RARO, type LenguaDeLaCarta } from '@estook/dominio';

/**
 * «¿Ves algo raro en esta página? Avísanos» (0278): pequeño y lo último. Con sus medidas puestas aquí, que lo llevan
 * páginas de tres aspectos. Se abre aparte: dentro de la web del local, el hueco es suyo.
 */
export function AlgoRaro({ idioma = 'es' }: { readonly idioma?: LenguaDeLaCarta }) {
  return (
    <p style={{ margin: '14px 0 0', textAlign: 'center', fontSize: 12, lineHeight: 1.4 }}>
      <a
        href={DONDE_SE_AVISA_DE_ALGO_RARO}
        target="_blank"
        rel="noreferrer"
        style={{
          display: 'inline-block',
          padding: '13px 8px',
          color: 'inherit',
          fontWeight: 500,
          textDecoration: 'underline',
          textUnderlineOffset: 2,
        }}
      >
        {ALGO_RARO[idioma]}
      </a>
    </p>
  );
}
