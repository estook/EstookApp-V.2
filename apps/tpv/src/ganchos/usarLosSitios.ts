import { useSyncExternalStore } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  IconoCalendario,
  IconoCuenta,
  IconoParaLlevar,
  IconoPrisa,
  IconoRejilla,
  type Icono,
} from '@estook/iconos';
import { puedeEditar } from '@estook/permisos';
import { usarSesion } from '../sesion/Sesion.tsx';
import { escucharLaDireccion, irA, irAlPlano, laDireccion } from '../navegar.ts';
import { usarLasReservas } from './usarLasReservas.ts';
import { usarLoNuevo } from './usarLoNuevo.ts';
import type { ElPlano, LoDeLlevar } from '../datos/tipos.ts';

/** Un sitio de Estook TPV: arriba en el PC y la tablet, abajo en el móvil. */
export interface UnSitio {
  readonly id: 'sala' | 'rapida' | 'llevar' | 'tickets' | 'reservas';
  readonly texto: string;
  /** En la pestaña del móvil, donde «Para llevar» no cabe. */
  readonly corto: string;
  /** Lo que oye quien no ve, si dice más: «Tickets y facturas». */
  readonly etiqueta: string;
  readonly icono: Icono;
  /** El rayo de la venta rápida, siempre amarillo (Richi, 4-dic). */
  readonly amarillo: boolean;
  readonly puesto: boolean;
  /** Lo que espera ahí: lo de llevar abierto, las reservas de hoy por llegar. */
  readonly cuantos: number | null;
  /** Hay algo nuevo por aceptar (Uber Eats, 0183; Glovo, 0184): el número, en rojo y latiendo. */
  readonly urgente?: boolean;
  /** Ha entrado algo que no se ha visto aquí (0253): el número, en naranja. */
  readonly entra?: boolean;
  readonly ir: () => void;
}

/**
 * **Los cinco sitios** (el rediseño del TPV, 0162; maqueta aprobada el 4-dic): **Sala · Rápida ·
 * Para llevar · Tickets · Reservas**, los mismos en la caja y en el comandero, en el PC, la tablet y
 * el móvil (Richi: «nunca quitar sitios del móvil»). Tickets, a quien puede hacer una factura (0137);
 * Reservas, si el local las encendió (0153). Para llevar y Reservas llevan su número.
 */
export function usarLosSitios(titulo: string | undefined): readonly UnSitio[] {
  const { yo } = usarSesion();
  const direccion = useSyncExternalStore(escucharLaDireccion, laDireccion);
  const tomaNota = puedeEditar(yo.permisos, 'accion.tomar_nota');
  const factura =
    puedeEditar(yo.permisos, 'accion.factura_de_un_ticket') ||
    puedeEditar(yo.permisos, 'accion.factura_a_mano');
  const reservas = usarLasReservas(undefined, tomaNota);
  const conReservas = tomaNota && reservas.data?.encendidas === true;
  // El plano ya está en la memoria de la sala: contarlo no pide nada más a la API (sin `queryFn`
  // ni `enabled`, solo mira lo que la sala ya leyó).
  const plano = useQuery<ElPlano>({ queryKey: ['sala', 'el_plano'], enabled: false });
  // **Lo de llevar abierto** (0181): lo que se hace y lo que espera a que lo recojan. Lo de la barra
  // va en la venta rápida, en «Sin cobrar».
  // Con Uber Eats y Glovo, lo aceptado (cuentas de reparto) y lo nuevo por aceptar, que late. Lo de
  // Glovo no se contaba (0253): sonaba, pero el número se quedaba quieto.
  const llevar = useQuery<LoDeLlevar>({ queryKey: ['sala', 'lo_de_llevar'], enabled: false });
  const porAceptar =
    (llevar.data?.uber?.nuevos.length ?? 0) + (llevar.data?.glovo?.nuevos.length ?? 0);
  const entra = usarLoNuevo()?.sinVer.has('arriba') === true;
  const deLlevar =
    (plano.data?.sinMesa.filter((c) => c.tipo === 'para_llevar' || c.tipo === 'reparto').length ??
      0) + porAceptar;
  const porLlegar = reservas.data?.reservas.filter((r) => r.estado === 'reservada').length ?? 0;
  const enLaSala =
    titulo === undefined &&
    direccion !== 'llevar' &&
    direccion !== 'llevar/nuevo' &&
    direccion !== 'rapida' &&
    direccion !== 'reservas' &&
    direccion !== 'facturas' &&
    // Ajustes lleva la barra de abajo en el móvil (0162, entrega 4): ahí no se está en la sala.
    direccion !== 'ajustes' &&
    !direccion.startsWith('ajustes/');

  const sitios: (UnSitio | null)[] = [
    tomaNota
      ? {
          id: 'sala',
          texto: 'Sala',
          corto: 'Sala',
          etiqueta: 'Sala',
          icono: IconoRejilla,
          amarillo: false,
          puesto: enLaSala,
          cuantos: null,
          ir: irAlPlano,
        }
      : null,
    tomaNota
      ? {
          id: 'rapida',
          texto: 'Rápida',
          corto: 'Rápida',
          etiqueta: 'Venta rápida',
          icono: IconoPrisa,
          amarillo: true,
          puesto: direccion === 'rapida',
          cuantos: null,
          ir: () => {
            irA('rapida');
          },
        }
      : null,
    tomaNota
      ? {
          id: 'llevar',
          texto: 'Para llevar',
          corto: 'Llevar',
          etiqueta: 'Para llevar',
          icono: IconoParaLlevar,
          amarillo: false,
          puesto: direccion === 'llevar' || direccion === 'llevar/nuevo',
          cuantos: deLlevar > 0 ? deLlevar : null,
          urgente: porAceptar > 0,
          entra,
          ir: () => {
            irA('llevar');
          },
        }
      : null,
    factura
      ? {
          id: 'tickets',
          texto: 'Tickets',
          corto: 'Tickets',
          etiqueta: 'Tickets y facturas',
          icono: IconoCuenta,
          amarillo: false,
          puesto: direccion === 'facturas',
          cuantos: null,
          ir: () => {
            irA('facturas');
          },
        }
      : null,
    conReservas
      ? {
          id: 'reservas',
          texto: 'Reservas',
          corto: 'Reservas',
          etiqueta: 'Reservas',
          icono: IconoCalendario,
          amarillo: false,
          puesto: direccion === 'reservas',
          cuantos: porLlegar > 0 ? porLlegar : null,
          ir: () => {
            irA('reservas');
          },
        }
      : null,
  ];
  return sitios.filter((s) => s !== null);
}

/** El número de un sitio: quieto, en naranja si ha entrado algo, o en rojo y latiendo si hay que aceptar. */
export function elAvisoDelNumero(s: UnSitio): string {
  if (s.urgente === true) return 'cuenta-que-late ';
  return s.entra === true ? 'cuenta-que-entra ' : '';
}
