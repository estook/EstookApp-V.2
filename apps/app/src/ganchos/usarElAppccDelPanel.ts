import type { AppccEnElPanel } from '../appcc/sanidad/contrato.ts';
import { usarElAppccDeHoy } from './usarElAppcc.ts';
import { usarLectura } from './usarLectura.ts';
import { puedeVer } from '@estook/permisos';
import { usarSesion } from '../sesion/Sesion.tsx';

/**
 * El APPCC en el Panel (0239). Lo de hoy es lo mismo que enseña la pantalla del APPCC, con lo apuntado en
 * este móvil que aún no ha subido; la semana y los papeles, de su consulta.
 */
export function usarElAppccDelPanel(activa = true) {
  const { permisos } = usarSesion();
  const suyo = activa && puedeVer(permisos, 'accion.apuntar_appcc');
  const hoy = usarElAppccDeHoy(suyo);
  const resto = usarLectura<AppccEnElPanel>(
    'appcc_en_el_panel',
    {},
    suyo && puedeVer(permisos, 'accion.llevar_appcc'),
  );
  return {
    hoy: hoy.datos,
    semana: resto.data?.semana ?? [],
    papeles: resto.data?.papeles ?? null,
    isError: hoy.isError && hoy.datos === undefined,
    refetch: () => {
      void hoy.refetch();
      void resto.refetch();
    },
  };
}

/** Si a quien está en la cocina o en la sala le toca algo hoy: si no, el widget no ocupa sitio. */
export function usarSiLeTocaElAppcc(activa: boolean): boolean {
  const { hoy } = usarElAppccDelPanel(activa);
  return (
    hoy?.plan != null &&
    !hoy.noSeAbre &&
    (hoy.tareas.length > 0 ||
      hoy.pedidos.some((p) => p.estado === 'por_revisar') ||
      hoy.problemas.some((p) => p.resuelto === null) ||
      (hoy.porLeer ?? []).length > 0)
  );
}
