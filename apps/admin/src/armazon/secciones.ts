import {
  IconoAcuerdo,
  IconoCartera,
  IconoCuaderno,
  IconoDocumento,
  IconoEquipo,
  IconoEtiqueta,
  IconoFogon,
  IconoFormas,
  IconoLlave,
  IconoNegocio,
  type IconoProps,
} from '@estook/iconos';
import type { ComponentType } from 'react';

/** Las secciones del admin y en qué grupo van (0245, la maqueta aprobada). */
export type Seccion =
  | 'clientes'
  | 'ventas'
  | 'rentabilidad'
  | 'vendedores'
  | 'oferta'
  | 'fogon'
  | 'facturacion'
  | 'administradores'
  | 'auditoria'
  | 'diseno';

export interface SeccionDelMenu {
  readonly id: Seccion;
  readonly nombre: string;
  readonly Icono: ComponentType<IconoProps>;
}

const CLIENTES: SeccionDelMenu = { id: 'clientes', nombre: 'Clientes', Icono: IconoEquipo };
const VENTAS: SeccionDelMenu = { id: 'ventas', nombre: 'Ventas', Icono: IconoNegocio };
const VENDEDORES: SeccionDelMenu = { id: 'vendedores', nombre: 'Vendedores', Icono: IconoAcuerdo };

export const GRUPOS: readonly {
  readonly nombre: string;
  readonly secciones: readonly SeccionDelMenu[];
}[] = [
  {
    nombre: 'Negocio',
    secciones: [
      CLIENTES,
      VENTAS,
      { id: 'rentabilidad', nombre: 'Rentabilidad', Icono: IconoCartera },
    ],
  },
  {
    nombre: 'Vender',
    secciones: [VENDEDORES, { id: 'oferta', nombre: 'Oferta general', Icono: IconoEtiqueta }],
  },
  {
    nombre: 'Servicios',
    secciones: [
      { id: 'fogon', nombre: 'Fogón', Icono: IconoFogon },
      { id: 'facturacion', nombre: 'Facturación', Icono: IconoDocumento },
    ],
  },
  {
    nombre: 'Estook',
    secciones: [
      { id: 'administradores', nombre: 'Administradores', Icono: IconoLlave },
      { id: 'auditoria', nombre: 'Auditoría', Icono: IconoCuaderno },
      { id: 'diseno', nombre: 'Sistema de diseño', Icono: IconoFormas },
    ],
  },
];

/** Las que van en la barra de abajo del móvil. Las demás, en «Más». */
export const EN_LA_BARRA: readonly SeccionDelMenu[] = [CLIENTES, VENDEDORES, VENTAS];
