import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { puedeEditar } from '@estook/permisos';
import { usarSesion } from '../sesion/Sesion.tsx';
import { usarAlSegundo, usarElPlano, usarLasImpresoras } from './usarLaSala.ts';
import { usarLaCaja } from './usarLaCaja.ts';
import { losAvisosDeAhora, type AvisoDelTpv } from '../avisos/losAvisos.ts';
import { losAvisosDeLasReservas } from '../reservas/logica.ts';
import { usarLasReservas } from './usarLasReservas.ts';
import { usarLaVersionNueva } from './usarLaVersionNueva.ts';

/**
 * **Los avisos y la campana** (el rediseño, entrega 2 · 2, 0148; desde el 6-dic, solo en la
 * campana): qué avisos hay ahora para quien está en este aparato, si la campana está abierta y qué
 * se ha visto ya. Lo comparten la campana de arriba y su hoja.
 */

// ── La campana, abierta o cerrada, y lo ya visto: lo comparten el botón y la hoja ──

let campanaAbierta = false;
const vistos = new Set<string>();
let version = 0;
const quienEscucha = new Set<() => void>();

function avisar() {
  version += 1;
  for (const f of quienEscucha) f();
}
function escuchar(f: () => void) {
  quienEscucha.add(f);
  return () => {
    quienEscucha.delete(f);
  };
}

export function abrirLaCampana(): void {
  campanaAbierta = true;
  avisar();
}
export function cerrarLaCampana(): void {
  campanaAbierta = false;
  avisar();
}
/** Lo que hay en la campana al abrirla queda visto: deja de agitarse hasta que llegue otro. */
export function darPorVistos(ids: readonly string[]): void {
  const nuevos = ids.filter((id) => !vistos.has(id));
  if (nuevos.length === 0) return;
  for (const id of nuevos) vistos.add(id);
  avisar();
}

export function usarLaCampana() {
  useSyncExternalStore(escuchar, () => version);
  return { abierta: campanaAbierta, vistos };
}

/** Los avisos de ahora, para quien está en este aparato. */
export function usarLosAvisos(): readonly AvisoDelTpv[] {
  const { yo, aparato } = usarSesion();
  const conectado = usarAlSegundo();
  const tomaNota = puedeEditar(yo.permisos, 'accion.tomar_nota');
  const plano = usarElPlano(conectado);
  const impresoras = usarLasImpresoras(conectado, tomaNota);
  // «Retirar» (E2, 0152) sale de la caja: solo en el aparato con cajón, y la API solo lo dice a quien
  // la lleva.
  const caja = usarLaCaja();
  const retirar = aparato.funcion === 'caja' ? (caja.data?.retirar ?? null) : null;
  const turnoId = caja.data?.abierta?.turnoId ?? null;
  // El pedido que canceló la plataforma (0193): la caja dice qué se llegó a hacer.
  const cancelados = aparato.funcion === 'caja' ? caja.data?.cancelados : undefined;
  // Las reservas de hoy (la Ampliación 5 · 1, 0153); y la hora, cada medio minuto, para que «llegan
  // en 10 minutos» y «llevan retraso» salgan solos aunque no cambie nada más.
  const reservas = usarLasReservas(undefined, tomaNota);
  // La versión nueva de la caja para Windows o de la web (0172 §4).
  const version = usarLaVersionNueva();
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => {
    const reloj = window.setInterval(() => {
      setAhora(Date.now());
    }, 30_000);
    return () => {
      window.clearInterval(reloj);
    };
  }, []);
  return useMemo(() => {
    const datos = plano.data;
    const cuentas =
      datos === undefined
        ? []
        : [
            ...datos.zonas.flatMap((z) =>
              z.mesas.flatMap((m) => (m.cuenta === null ? [] : [m.cuenta])),
            ),
            ...datos.sinMesa,
          ];
    return losAvisosDeAhora({
      cuentas,
      impresoras: impresoras.data?.avisos ?? [],
      enLaCaja: aparato.funcion === 'caja',
      retirar: retirar === null || turnoId === null ? null : { ...retirar, turnoId },
      reservas:
        reservas.data?.encendidas === true
          ? losAvisosDeLasReservas(reservas.data.reservas, ahora, reservas.data.liberarTras).map(
              (a) => ({ ...a, ahora }),
            )
          : [],
      version,
      cancelados: cancelados ?? [],
    });
  }, [
    cancelados,
    plano.data,
    impresoras.data,
    aparato.funcion,
    retirar,
    turnoId,
    reservas.data,
    ahora,
    version,
  ]);
}
