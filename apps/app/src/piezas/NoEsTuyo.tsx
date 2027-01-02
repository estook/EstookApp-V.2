import { EstadoVacio } from '@estook/ui';

/** Quien llega por un enlace a una pantalla que no es de su puesto: qué es y por qué no la ve. */
export function NoEsTuyo({ frase }: { readonly frase: string }) {
  return (
    <EstadoVacio
      dibujo="candado"
      titulo="Tu acceso no incluye esta pantalla"
      frase={frase}
      sinAccionPorque="Lo cambia quien lleva el local, en Equipo › Personas."
    />
  );
}
