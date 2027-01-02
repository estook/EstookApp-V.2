/** Lo que dice `quien_lleva_la_empresa` (0284): el contrato, del lado de la app. */
export interface UnRestaurante {
  readonly id: string;
  readonly nombre: string;
}

export interface QuienLaLleva {
  readonly personaId: string;
  readonly nombre: string;
  readonly apellidos: string | null;
  readonly foto: string | null;
  readonly rol: string;
  readonly puesto: string;
  /** Vacío: todos, también los que se abran. */
  readonly locales: readonly UnRestaurante[];
  readonly esYo: boolean;
  readonly puedoGestionar: boolean;
}

export interface UnaInvitacion {
  readonly id: string;
  readonly nombre: string;
  readonly correo: string;
  readonly puesto: string;
  readonly locales: readonly UnRestaurante[];
  readonly caducaEn: string;
  readonly caducada: boolean;
}

export interface QuienLlevaLaEmpresa {
  readonly personas: readonly QuienLaLleva[];
  readonly invitaciones: readonly UnaInvitacion[];
  readonly puedoDar: readonly { readonly rol: string; readonly puesto: string }[];
  readonly locales: readonly UnRestaurante[];
}

/** «La Marina, El Quiosco y 3 más»; sin ninguno, toda la empresa. */
export function queRestaurantesLleva(locales: readonly UnRestaurante[]): string {
  if (locales.length === 0) return 'Todos los restaurantes';
  const nombres = locales.map((l) => l.nombre);
  if (nombres.length > 3) {
    return `${nombres.slice(0, 2).join(', ')} y ${String(nombres.length - 2)} más`;
  }
  const ultimo = nombres.at(-1) ?? '';
  return nombres.length === 1 ? ultimo : `${nombres.slice(0, -1).join(', ')} y ${ultimo}`;
}

/** Cuántas personas son, sin contar dos veces a quien tiene dos puestos. */
export function cuantosLaLlevan(la: QuienLlevaLaEmpresa): string {
  const personas = new Set(la.personas.map((p) => p.personaId)).size;
  const esperando = la.invitaciones.length;
  return [
    personas === 1 ? '1 persona' : `${String(personas)} personas`,
    ...(esperando === 0
      ? []
      : [`${String(esperando)} ${esperando === 1 ? 'invitación' : 'invitaciones'} sin aceptar`]),
  ].join(' · ');
}
