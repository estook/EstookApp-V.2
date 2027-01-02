import { leerElLogoDelTicket, type ElLogoDelTicket } from '@estook/dominio';

/**
 * **El logo del ticket, guardado en la caja** (0280): lo baja con su cola cuando cambia y lo deja en el disco, para
 * que salga también sin internet. Es del local de esa llave: si la caja se vincula a otro, no vale.
 *
 * **Nada de aquí para un ticket**: si no se puede leer o escribir, sale sin logo.
 */
export interface ManosDelLogo {
  readonly leer: () => string | null;
  readonly guardar: (texto: string) => void;
}

interface Guardado {
  /** La huella de la llave de la caja con la que se bajó. */
  readonly de: string;
  readonly version: string;
  readonly logo: ElLogoDelTicket;
}

/**
 * **Con una API de antes, la cola se pide como siempre**: no conoce `logo` y dice que los datos no valen. Así da
 * igual qué se publique primero, la caja o la API: se imprime en los dos casos.
 */
export async function pedirConLaVersionDelLogo<
  R extends
    { readonly ok: true } | { readonly ok: false; readonly error: { readonly codigo: string } },
>(
  pedir: (logo: { readonly logo?: string | null }) => Promise<R>,
  version: string | null,
): Promise<R> {
  const respuesta = await pedir({ logo: version });
  return !respuesta.ok && respuesta.error.codigo === 'faltan_datos' ? pedir({}) : respuesta;
}

export class ElLogoDeLaCaja {
  private tiene: Guardado | null = null;

  constructor(private readonly manos: ManosDelLogo) {
    try {
      const texto = manos.leer();
      const leido = texto === null ? null : (JSON.parse(texto) as Partial<Guardado> | null);
      const logo = leerElLogoDelTicket(leido?.logo);
      if (logo !== null && typeof leido?.de === 'string' && typeof leido.version === 'string') {
        this.tiene = { de: leido.de, version: leido.version, logo };
      }
    } catch {
      this.tiene = null;
    }
  }

  /** El de ahora, para imprimir. Nulo si no hay o es de otro local. */
  elDeAhora(huella: string | null): ElLogoDelTicket | null {
    return this.tiene !== null && this.tiene.de === huella ? this.tiene.logo : null;
  }

  /** La versión que se le dice a la API: así solo baja el que no tiene. */
  laVersion(huella: string | null): string | null {
    return this.tiene !== null && this.tiene.de === huella ? this.tiene.version : null;
  }

  /** Lo que ha dado la API. Indefinido: el que tiene vale. */
  saber(
    huella: string,
    dice: { readonly version: string | null; readonly logo: unknown } | undefined,
  ): void {
    if (dice === undefined) return;
    const logo = leerElLogoDelTicket(dice.logo);
    this.tiene =
      dice.version === null || logo === null ? null : { de: huella, version: dice.version, logo };
    try {
      this.manos.guardar(JSON.stringify(this.tiene));
    } catch {
      // Sin disco, vale hasta que se cierre el programa; al abrirlo se baja otra vez.
    }
  }
}
