import { useState } from 'react';

/** Se ve lo elegido al momento; si no se guarda, vuelve lo de antes. */
export function usarLoQueSeGuarda<T>(
  guardado: T,
  guardar: (nuevo: T) => Promise<boolean>,
): readonly [T, (nuevo: T) => void] {
  const [elegido, setElegido] = useState<{ readonly valor: T } | null>(null);
  return [
    elegido === null ? guardado : elegido.valor,
    (valor) => {
      const este = { valor };
      setElegido(este);
      void guardar(valor).finally(() => {
        // Si mientras se ha elegido otro, manda el último.
        setElegido((ahora) => (ahora === este ? null : ahora));
      });
    },
  ];
}
