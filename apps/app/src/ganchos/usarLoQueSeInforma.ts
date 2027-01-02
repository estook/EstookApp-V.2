import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { puedeEditar } from '@estook/permisos';
import { usarSesion, type QuienSoy } from '../sesion/Sesion.tsx';

/**
 * Lo que hay que decirle a quien entra (0278), y cómo se contesta. **Se contesta al momento y se manda por
 * detrás**: nadie espera, y sin señal se entra igual. Si no llega a guardarse, vuelve a salir otro día.
 */
export function usarLoQueSeInforma() {
  const { yo, permisos, cliente } = usarSesion();
  const cache = useQueryClient();

  const cambiar = useCallback(
    (como: (antes: QuienSoy) => QuienSoy) => {
      cache.setQueryData<QuienSoy>(['quien_soy'], (antes) =>
        antes === undefined ? antes : como(antes),
      );
    },
    [cache],
  );

  const aceptar = useCallback(
    (por: 'mi' | 'la_empresa') => {
      cambiar((antes) => ({ ...antes, condiciones: { alUnirse: false, porLaCuenta: false } }));
      void cliente.ejecutar('aceptar_las_condiciones', { por });
    },
    [cambiar, cliente],
  );

  const yaHeVistoElCartel = useCallback(() => {
    cambiar((antes) =>
      antes.local === null
        ? antes
        : { ...antes, local: { ...antes.local, cartelDeEnvasesSinVer: false } },
    );
    void cliente.ejecutar('ya_he_visto_el_cartel_de_envases', {});
  }, [cambiar, cliente]);

  const cuenta = yo?.cuenta;
  return {
    alUnirse: yo?.condiciones?.alUnirse === true,
    porLaCuenta: yo?.condiciones?.porLaCuenta === true,
    // Mirando sin poder tocar (en Pausa, sin pagar o con el local cerrado) no se guardaría, y no se pregunta.
    cartel:
      yo?.local?.cartelDeEnvasesSinVer === true &&
      (yo.local.cerradoEn ?? null) === null &&
      cuenta?.como !== 'solo_lectura' &&
      cuenta?.enPausa !== true &&
      !yo.esDemostracion &&
      puedeEditar(permisos, 'app.ajustes'),
    aceptar,
    yaHeVistoElCartel,
  } as const;
}
