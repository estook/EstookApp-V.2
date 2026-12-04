import { ponerElTema, usarElTemaElegido, type TemaDelTpv } from '../ganchos/usarElTema.ts';

const LOS_TEMAS: readonly { readonly valor: TemaDelTpv; readonly texto: string }[] = [
  { valor: 'claro', texto: 'Claro' },
  { valor: 'oscuro', texto: 'Oscuro' },
  { valor: 'auto', texto: 'Auto' },
];

/**
 * Oscuro, claro o automático, de este aparato (0143): en Ajustes y en «Tú». En su fichero para que
 * «Tú», que va en la barra, no tenga que leer Ajustes, que lleva la barra (0162).
 */
export function ElegirElTema({ etiquetadoPor }: { readonly etiquetadoPor: string }) {
  const tema = usarElTemaElegido();
  return (
    <div
      role="radiogroup"
      aria-labelledby={etiquetadoPor}
      className="flex rounded-grande bg-charcoal p-[3px]"
    >
      {LOS_TEMAS.map((t) => (
        <button
          key={t.valor}
          type="button"
          role="radio"
          aria-checked={tema === t.valor}
          onClick={() => {
            ponerElTema(t.valor);
          }}
          className={[
            'min-h-toque rounded-medio px-e4 font-bold',
            tema === t.valor ? 'bg-superficie text-texto shadow' : 'text-texto-suave',
          ].join(' ')}
        >
          {t.texto}
        </button>
      ))}
    </div>
  );
}
