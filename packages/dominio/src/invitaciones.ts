import type { Rol } from './alcances.ts';

/**
 * Invitar por correo a quien lleva la empresa (0284).
 *
 * La plantilla entra con el PIN que se le da en mano; quien ve el dinero de todos, no: le llega un enlace a **su**
 * correo, se pone su contraseña y luego saca su PIN. Hasta que acepta no tiene acceso, así que un correo mal
 * escrito no abre nada.
 */
export const INVITACION_POR_CORREO = {
  /** Lo que vale el enlace: una semana, que un socio no siempre mira el correo el mismo día. */
  dias: 7,
  /** Las que puede haber esperando a la vez en una empresa. */
  pendientesComoMucho: 30,
  /** Lo que se guarda una caducada, por si se reenvía. Después se borra, con su correo. */
  diasCaducada: 30,
} as const;

/** Los puestos que se dan por correo, en el orden en que se ofrecen. */
export const PUESTOS_POR_CORREO = [
  'direccion',
  'area_manager',
  'gerente',
  'administrador_de_cuenta',
  'rrhh',
  'chef_corporativo',
  'compras_central',
  'gestoria',
] as const satisfies readonly Rol[];

export type PuestoPorCorreo = (typeof PUESTOS_POR_CORREO)[number];

/** Si hay que decir en qué locales: los que no son de toda la empresa. */
export function seEligenLosLocales(puesto: PuestoPorCorreo): boolean {
  return puesto === 'area_manager' || puesto === 'gerente';
}
