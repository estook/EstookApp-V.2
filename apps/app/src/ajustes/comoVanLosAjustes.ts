import {
  IconoAlmacen,
  IconoCalendario,
  IconoCarta,
  IconoDinero,
  IconoEquipo,
  IconoReparto,
  type Icono,
} from '@estook/iconos';
import { plural, sePuedeDejar, type TamanoDelLogo } from '@estook/dominio';
import { loQueFaltaPorDecir } from '../carta/laTiendaOnline.ts';
import type { LaPuestaEnMarcha, PasoDeLaPuestaEnMarcha } from '../ganchos/usarLaPuestaEnMarcha.ts';
import { rutaDelAjuste, type Ajuste } from '../pantallas/lasSeccionesDeAjustes.ts';
import type { ComoVanLosAjustes } from './contrato.ts';

/**
 * **Qué está listo, qué falta y qué está en marcha** (0272).
 *
 * El único sitio que lo decide: lo leen la Puesta en marcha, el número de «Ajustes» en el menú, la ficha de
 * cada sección y cada fila. Es una función sin red ni pantalla, con su prueba, para que los cuatro no puedan
 * decir cosas distintas.
 *
 *   · **bien**: puesto y funcionando.
 *   · **falta**: le toca a quien mira. Es lo único que cuenta en el número, con lo que está mal.
 *   · **mal**: funcionaba y ha dejado de funcionar, o lo han rechazado. Va lo primero.
 *   · **marcha**: lo tiene otro (Glovo, la revisión del cobro). No es trabajo suyo y no cuenta.
 *   · **espera**: no se puede hacer todavía, porque va detrás de otro paso.
 *
 * Lo que no tiene estado (el tema, los avisos, pausar) no está ni bien ni mal: es una elección.
 */
export type Estado = 'bien' | 'falta' | 'mal' | 'marcha' | 'espera';

export interface ComoVaUno {
  readonly estado?: Estado;
  /** Lo que hay puesto, en una línea. */
  readonly pone?: string;
  /** Lo que hay que hacer, para la Puesta en marcha: qué, para qué, y el botón. */
  readonly paso?: { readonly que: string; readonly debajo: string; readonly boton: string };
}

/** Lo que hace falta saber: lo de la API, y de la sesión, lo de la cuenta. */
export interface LoQueSeSabe {
  readonly van: ComoVanLosAjustes | undefined;
  readonly cuenta: {
    readonly como: 'al_dia' | 'prueba' | 'impago' | 'solo_lectura' | 'sin_pagar';
    readonly diasQuedan: number | null;
    readonly enPausa: boolean;
    /** Sin Estook TPV no hay tickets: se dice dónde sale de verdad cada cosa. */
    readonly conEstookTpv: boolean;
  } | null;
  /** Nulo a quien no lleva la empresa entera. */
  readonly correoDeRecuperacion: { readonly puesto: string | null } | null;
  /** El día en que Uber se soltó, ya escrito: «ayer a las 21:40». Nulo si no ha pasado. */
  readonly uberSeSolto?: string | null;
}

/** «Pequeño», «Mediano» y «Grande»: el logo del ticket (0280). */
export const NOMBRE_DEL_TAMANO: Readonly<Record<TamanoDelLogo, string>> = {
  pequeno: 'Pequeño',
  mediano: 'Mediano',
  grande: 'Grande',
};

const enLista = (trozos: readonly string[]) =>
  trozos.length < 2
    ? (trozos[0] ?? '')
    : `${trozos.slice(0, -1).join(', ')} y ${trozos.at(-1) ?? ''}`;

/** «4,6», «12,5»: con coma y sin decimales que sobren. */
const comoCifra = (numero: number) => numero.toLocaleString('es-ES', { maximumFractionDigits: 1 });

const EN_CUANTOS = ['ningún', 'un', 'dos', 'tres', 'cuatro', 'cinco'] as const;

/** En Pausa o en solo lectura se mira y no se toca: la API solo deja pagar, y lo demás no se le pide a nadie. */
export function soloSeMira({ cuenta }: LoQueSeSabe): boolean {
  return cuenta !== null && (cuenta.enPausa || cuenta.como === 'solo_lectura');
}

/** Cómo está un ajuste. Vacío si no se sabe todavía, o si no es de los que están bien o mal. */
export function comoVa(id: string, sabe: LoQueSeSabe): ComoVaUno {
  const va = comoEsta(id, sabe);
  const seLePide = va.estado === 'falta' || va.estado === 'mal' || va.estado === 'espera';
  if (!seLePide || id === 'suscripcion' || !soloSeMira(sabe)) return va;
  return va.pone === undefined ? {} : { pone: va.pone };
}

function comoEsta(id: string, sabe: LoQueSeSabe): ComoVaUno {
  const { van } = sabe;
  const conTickets = sabe.cuenta?.conEstookTpv !== false;
  // Lo que no es del local se sabe por la sesión, sin esperar a la API.
  if (id === 'suscripcion') return elPlan(sabe);
  if (id === 'correo-de-recuperacion') {
    const correo = sabe.correoDeRecuperacion;
    if (correo === null) return {};
    return correo.puesto === null
      ? {
          estado: 'falta',
          pone: 'Sin poner',
          paso: {
            que: 'Pon un correo de recuperación',
            debajo: 'Para volver a entrar si te quedas fuera',
            boton: 'Ponerlo',
          },
        }
      : { estado: 'bien', pone: correo.puesto };
  }
  if (van === undefined) return {};

  const { local } = van;
  switch (id) {
    case 'pin':
      return van.conPin
        ? { estado: 'bien', pone: 'Para fichar y entrar' }
        : {
            estado: 'falta',
            pone: 'Todavía no tienes',
            paso: {
              que: 'Ponte un PIN',
              debajo: 'Con él fichas, y entras en Estook',
              boton: 'Ponérmelo',
            },
          };

    case 'datos-del-local': {
      if (local === null) return {};
      const faltan = [
        ...(local.direccion === null ? ['la dirección'] : []),
        ...(local.telefono === null ? ['el teléfono'] : []),
      ];
      if (faltan.length === 0) {
        return {
          estado: 'bien',
          pone: [local.direccion, local.poblacion].filter((x) => x !== null).join(', '),
        };
      }
      return {
        estado: 'falta',
        pone: `${faltan.length === 1 ? 'Falta' : 'Faltan'} ${enLista(faltan)}`,
        paso: {
          que: `Pon ${enLista(faltan)}`,
          debajo: `${faltan.length === 1 ? 'Sale' : 'Salen'} en ${conTickets ? 'cada ticket' : 'tu carta online'}`,
          boton: faltan.length === 1 ? 'Ponerlo' : 'Ponerlos',
        },
      };
    }

    case 'google':
      if (local === null) return {};
      if (local.google === null) {
        return {
          estado: 'falta',
          pone: 'Sin enlazar',
          paso: {
            que: 'Enlaza tu ficha de Google',
            debajo: 'Trae el horario, el teléfono y la dirección',
            boton: 'Buscarla',
          },
        };
      }
      return { estado: 'bien', pone: laFichaDeGoogle(local.google) };

    case 'logo-en-el-ticket': {
      const logo = van.logoDelTicket ?? null;
      if (logo === null) return {};
      if (!logo.hayLogo) return { pone: 'Primero sube tu logo' };
      if (!logo.puesto) return { pone: 'El ticket sale sin él' };
      if (logo.esElDeAntes) return { pone: 'Sale el de antes: guárdalo otra vez' };
      return {
        pone: `${NOMBRE_DEL_TAMANO[logo.tamano]}, ${logo.sitio === 'arriba' ? 'arriba' : 'al final'}`,
      };
    }

    case 'tu-marca':
      if (local === null) return {};
      return local.conLogo
        ? {
            estado: 'bien',
            pone:
              conTickets && van.logoDelTicket?.puesto === true
                ? 'En la carta, el ticket y tus documentos'
                : 'En la carta y en tus documentos',
          }
        : {
            estado: 'falta',
            pone: 'Falta el logo',
            paso: {
              que: 'Sube tu logo',
              debajo: conTickets
                ? 'Sale en la carta, el ticket y los PDF'
                : 'Sale en la carta y en los PDF',
              boton: 'Subirlo',
            },
          };

    case 'donde-esta-el-local':
      if (local === null) return {};
      return {
        pone:
          local.posicionDe === null
            ? 'Sin marcar'
            : `${local.posicionDe === 'google' ? 'La ubicación de Google' : 'El punto que has marcado'}, hasta ${String(local.radioMetros)} m`,
      };

    case 'llegar-tarde':
      if (local === null) return {};
      return {
        pone:
          local.margenDeRetraso === 0
            ? 'Desde el primer minuto'
            : `Más de ${String(local.margenDeRetraso)} min`,
      };

    case 'pausas':
      if (local === null) return {};
      return {
        pone: !local.pausasEnUso
          ? 'No se fichan'
          : local.pausaCuentaComoTrabajo
            ? 'Se fichan y cuentan como trabajo'
            : 'Se fichan y no cuentan como trabajo',
      };

    case 'objetivos': {
      if (van.objetivos === null) return {};
      const puestos = [
        ['género', van.objetivos.genero],
        ['personal', van.objetivos.personal],
        ['merma', van.objetivos.merma],
      ].flatMap(([que, cuanto]) =>
        typeof cuanto === 'number' ? [`${String(que)} ${comoCifra(cuanto)} %`] : [],
      );
      const linea = puestos.join(' · ');
      return { pone: linea === '' ? 'Sin poner' : linea.charAt(0).toUpperCase() + linea.slice(1) };
    }

    case 'precios-de-compra':
      if (local === null) return {};
      return { pone: local.preciosConIva === true ? 'Se escriben con IVA' : 'Se escriben sin IVA' };

    case 'subida-de-precio':
      if (local === null) return {};
      return { pone: `Desde un ${comoCifra(local.subidaQueAvisa)} %` };

    case 'estook-tpv': {
      if (van.aparatos === null) return {};
      const { cajas, otros } = van.aparatos;
      if (cajas === 0) {
        return {
          estado: 'falta',
          pone:
            otros === 0
              ? 'Descárgalo en la caja y vincúlalo con un código'
              : 'Falta vincular una caja',
          paso: {
            que: 'Pon en marcha tu caja',
            debajo: 'Se descarga y se vincula con un código',
            boton: 'Empezar',
          },
        };
      }
      return {
        estado: 'bien',
        pone: enLista([
          cajas === 1 ? 'Una caja' : `${enPalabra(cajas)} cajas`,
          ...(otros === 0 ? [] : [otros === 1 ? 'otro aparato' : `${String(otros)} aparatos más`]),
        ]),
      };
    }

    case 'carta-online': {
      if (van.carta === null) return {};
      if (!van.carta.publicada) {
        return {
          estado: 'falta',
          pone: 'Todavía sin platos',
          paso: {
            que: 'Publica tu carta',
            debajo: 'Y ya tienes el QR de las mesas',
            boton: 'Ir a Carta',
          },
        };
      }
      return {
        estado: 'bien',
        pone:
          van.carta.abre === 'subida'
            ? 'Publicada, la que subiste'
            : van.carta.lenguas > 1
              ? `Publicada, en ${EN_CUANTOS[van.carta.lenguas] ?? String(van.carta.lenguas)} idiomas`
              : 'Publicada',
      };
    }

    case 'pedidos-online': {
      const lo = van.pedidosOnline;
      if (lo === null) return {};
      if (!lo.empezada) return { pone: 'Sin empezar' };
      if (lo.falta !== undefined && lo.falta.length > 0) {
        return {
          estado: 'falta',
          pone: 'No pueden abrir todavía',
          paso: {
            que: 'Di quién vende en tu tienda online',
            debajo: loQueFaltaPorDecir(lo.falta).frase,
            boton: 'Verlo',
          },
        };
      }
      if (lo.recoger && lo.aDomicilio)
        return { estado: 'bien', pone: 'Para recoger y a domicilio' };
      if (lo.recoger) return { estado: 'bien', pone: 'Para recoger' };
      return lo.aDomicilio ? { estado: 'bien', pone: 'A domicilio' } : { pone: 'Apagados' };
    }

    case 'uber-eats': {
      const uber = van.canales?.uber;
      if (uber === undefined) return {};
      if (uber.tienda !== null) return { estado: 'bien', pone: `Conectado · ${uber.tienda}` };
      if (uber.soltadaEn === null) return { pone: 'Sin conectar' };
      const cuando = sabe.uberSeSolto ?? null;
      return {
        estado: 'mal',
        pone: 'Se ha desconectado',
        paso: {
          que: 'Vuelve a entrar en Uber Eats',
          debajo:
            cuando === null ? 'Ya no entran sus pedidos' : `Desde ${cuando} no entran sus pedidos`,
          boton: 'Entrar',
        },
      };
    }

    case 'glovo': {
      const glovo = van.canales?.glovo;
      if (glovo === undefined) return {};
      if (!glovo.conectada) return { pone: 'Sin conectar' };
      return glovo.activa
        ? { estado: 'bien', pone: 'Conectado' }
        : {
            estado: 'marcha',
            pone: 'Esperando a que Glovo lo active',
            paso: {
              que: 'Glovo activa tus pedidos',
              debajo: 'Lo hace tu gestor de Glovo',
              boton: 'Ver',
            },
          };
    }

    case 'cartel-de-envases':
      return { pone: 'Lo pide la ley si vendes para llevar' };

    case 'reservas':
      if (van.canales === null) return {};
      return { pone: van.canales.reservas ? 'Encendidas' : 'Apagadas' };

    case 'tu-carta':
      if (local === null) return {};
      return {
        pone: local.sirveMenus === true ? 'Carta › Menús sale en la app' : 'Carta › Menús no sale',
      };

    case 'facturacion':
    case 'donde-tributa':
    case 'series':
    case 'verifacti':
    case 'autorizacion':
      return unPasoDeLaFacturacion(id, van.facturacion);

    case 'cobro-con-tarjeta':
      return elCobro(van.cobro);

    default:
      return {};
  }
}

function enPalabra(cuantas: number): string {
  return { 2: 'Dos', 3: 'Tres', 4: 'Cuatro', 5: 'Cinco' }[cuantas] ?? String(cuantas);
}

function laFichaDeGoogle(google: NonNullable<NonNullable<ComoVanLosAjustes['local']>['google']>) {
  const nota =
    google.nota === null
      ? 'Enlazada'
      : google.resenas === null
        ? `Un ${comoCifra(google.nota)}`
        : `${comoCifra(google.nota)} con ${plural(google.resenas, 'reseña', 'reseñas')}`;
  return `${nota} · ${google.conHorario ? 'con su horario' : 'sin horario en Google'}`;
}

function elPlan({ cuenta }: LoQueSeSabe): ComoVaUno {
  if (cuenta === null) return {};
  if (cuenta.como === 'impago') {
    return {
      estado: 'mal',
      paso: {
        que: 'No hemos podido cobrar tu cuota',
        debajo:
          cuenta.diasQuedan === null
            ? 'Paga o cambia la tarjeta'
            : `Te ${cuenta.diasQuedan === 1 ? 'queda 1 día' : `quedan ${String(cuenta.diasQuedan)} días`} para pagarla`,
        boton: 'Pagar ahora',
      },
    };
  }
  // En Pausa no se debe nada: es lo que ha elegido.
  if (cuenta.enPausa) return { estado: 'bien' };
  if (cuenta.como === 'solo_lectura' || cuenta.como === 'sin_pagar') {
    return {
      estado: 'mal',
      paso: {
        que: 'Tu cuenta está en solo lectura',
        debajo: 'Al pagar vuelve todo como estaba',
        boton: 'Pagar ahora',
      },
    };
  }
  return { estado: 'bien' };
}

const PASOS_DE_LA_FACTURACION = {
  facturacion: {
    paso: 1,
    que: 'Pon los datos de tu empresa',
    debajo: 'Sin ellos la caja no puede hacer tickets',
    boton: 'Empezar',
  },
  'donde-tributa': {
    paso: 2,
    que: 'Di dónde tributa tu empresa',
    debajo: 'Son dos preguntas',
    boton: 'Contestar',
  },
  series: {
    paso: 3,
    que: 'Pon las series de tus tickets',
    debajo: 'Ya vienen propuestas',
    boton: 'Ponerlas',
  },
  verifacti: {
    paso: 4,
    que: 'Haz el alta para enviar a Hacienda',
    debajo: 'Se hace con un botón',
    boton: 'Hacerla',
  },
  autorizacion: {
    paso: 5,
    que: 'Firma la autorización ante Hacienda',
    debajo: 'La firma el titular',
    boton: 'Firmar',
  },
} as const;

/** Los cinco pasos del alta: los de antes, hechos; el de ahora, falta; los demás, después. */
function unPasoDeLaFacturacion(
  id: keyof typeof PASOS_DE_LA_FACTURACION,
  facturacion: ComoVanLosAjustes['facturacion'],
): ComoVaUno {
  if (facturacion === null) return {};
  const { como } = facturacion;
  const suyo = PASOS_DE_LA_FACTURACION[id];
  if (como.estado === 'lista') return { estado: 'bien' };
  if (suyo.paso < como.paso) return { estado: 'bien' };
  // Parada por la ley (Ceuta, un régimen que no llevamos): no lo puede arreglar él, y no se le cuenta.
  if (como.estado === 'parada' || suyo.paso > como.paso) return { estado: 'espera' };
  if (id === 'autorizacion' && facturacion.firmaPedida) {
    return {
      estado: 'marcha',
      paso: {
        que: 'La autorización ante Hacienda',
        debajo: 'Esperando la firma del titular',
        boton: 'Ver',
      },
    };
  }
  return {
    estado: 'falta',
    paso: {
      que: suyo.que,
      debajo: `Paso ${String(suyo.paso)} de 5 · ${suyo.debajo}`,
      boton: suyo.boton,
    },
  };
}

function elCobro(cobro: ComoVanLosAjustes['cobro']): ComoVaUno {
  if (cobro === null) return {};
  switch (cobro.estado) {
    case 'activado':
      return { estado: 'bien', pone: 'Activado' };
    case 'revisando':
      return {
        estado: 'marcha',
        pone: 'Revisando tus datos',
        paso: {
          que: 'Tu alta para cobrar con tarjeta',
          debajo: 'Suele tardar menos de 48 horas',
          boton: 'Ver',
        },
      };
    case 'falta_algo':
      return {
        estado: 'mal',
        pone: 'Falta algo',
        paso: {
          que: 'Tu alta para cobrar con tarjeta está parada',
          debajo: 'Falta un dato o un papel para acabar de revisarla',
          boton: 'Verlo',
        },
      };
    case 'rechazado':
      return {
        estado: 'mal',
        pone: 'No se ha aprobado',
        paso: {
          que: 'El cobro con tarjeta no se ha aprobado',
          debajo: 'Mira el motivo y qué se puede hacer',
          boton: 'Verlo',
        },
      };
    case 'sin_empezar':
      return {
        estado: 'falta',
        pone: 'Sin activar',
        paso: {
          que: 'Activa el cobro con tarjeta',
          // Lo que pasa si no se hace; lo que hay que tener a mano lo dice la hoja (Richi, 2-ene; 0276).
          debajo: 'Sin esto no cobras con tarjeta desde Estook',
          boton: 'Activarlo',
        },
      };
  }
}

// ── Lo del local para empezar a trabajar ─────────────────────────────────────

/**
 * Los mismos pasos de «Pon en marcha tu local», del Panel (0085): cuentan también aquí, para que haya un solo
 * número. El logo no, que ya es un ajuste. Los mide el servidor con lo que hay de verdad en el local.
 */
const DE_TRABAJAR: Readonly<
  Record<
    Exclude<PasoDeLaPuestaEnMarcha, 'logo'>,
    {
      readonly que: string;
      readonly debajo: string;
      /** Cuando ya está: «Tu primer producto». */
      readonly hecho: string;
      readonly icono: Icono;
      readonly color: string;
      readonly ruta: string;
    }
  >
> = {
  producto: {
    que: 'Da de alta tu primer producto',
    debajo: 'Con él sabes lo que te cuesta cada plato',
    hecho: 'Tu primer producto',
    icono: IconoAlmacen,
    color: '#c77700',
    ruta: '/almacen/productos/todo?hacer=nuevo',
  },
  proveedor: {
    que: 'Apunta tus proveedores',
    debajo: 'Para pedirles desde aquí',
    hecho: 'Tus proveedores',
    icono: IconoReparto,
    color: '#1e8e5a',
    ruta: '/almacen/compras/proveedores?hacer=nuevo',
  },
  horario: {
    que: 'Publica el horario',
    debajo: 'A cada uno le llega el suyo',
    hecho: 'El horario, publicado',
    icono: IconoCalendario,
    color: '#4b95c7',
    ruta: '/calendario/turnos',
  },
  equipo: {
    que: 'Invita a tu equipo',
    debajo: 'Cada persona entra con lo suyo',
    hecho: 'Tu equipo',
    icono: IconoEquipo,
    color: '#8f74dc',
    ruta: '/equipo/personas/con-acceso?hacer=invitar',
  },
  albaran: {
    que: 'Haz una foto a un albarán',
    debajo: 'Fogón saca los productos y sus precios',
    hecho: 'Tus primeros productos',
    icono: IconoAlmacen,
    color: '#c77700',
    ruta: '/almacen/compras/pedidos?registrar=foto',
  },
  platos: {
    que: 'Escribe los 5 platos que más vendes',
    debajo: 'Verás lo que deja cada uno',
    hecho: 'Tus platos',
    icono: IconoCarta,
    color: '#d4568c',
    ruta: '/carta/carta/por-secciones?hacer=nuevo',
  },
  // En Gestión se pone en el Panel, arriba del todo.
  total: {
    que: 'Pon el total de ayer',
    debajo: 'Y cada día sabrás cuánto se va',
    hecho: 'El total del día',
    icono: IconoDinero,
    color: '#22b3b5',
    ruta: '/',
  },
};

// ── La cuenta ────────────────────────────────────────────────────────────────

export interface UnPaso {
  readonly id: string;
  readonly que: string;
  readonly debajo: string;
  readonly boton: string;
  readonly ruta: string;
  readonly estado: Estado;
  /** El ajuste, para pintar su ficha; o el icono y el color, si es de trabajar. */
  readonly ajuste?: Ajuste;
  readonly icono?: Icono;
  readonly color?: string;
  /** «Ahora no»: solo lo que no hace falta para trabajar. */
  readonly sePuedeDejar: boolean;
}

export interface LaCuenta {
  /** Cuántas cosas hay que tener, sin las que se han dejado para otro día. */
  readonly todos: number;
  /** Lo que le toca a quien mira: lo que va mal, lo primero. Es el número de «Ajustes». */
  readonly toca: readonly UnPaso[];
  readonly mal: number;
  readonly marcha: readonly UnPaso[];
  readonly otroDia: readonly UnPaso[];
  readonly listos: readonly UnPaso[];
}

/**
 * Lo que falta, lo que está en marcha y lo que está listo, **de lo que esa persona ve**: a una gerente que no
 * lleva la facturación no se le pide la firma de Hacienda.
 */
export function laCuenta(
  ajustes: readonly Ajuste[],
  sabe: LoQueSeSabe,
  puesta: LaPuestaEnMarcha | undefined,
): LaCuenta {
  const apartados = new Set<string>(sabe.van?.paraOtroDia ?? []);
  const deAjustes = ajustes.flatMap((ajuste): readonly UnPaso[] => {
    const va = comoVa(ajuste.id, sabe);
    if (va.estado === undefined) return [];
    return [
      {
        id: ajuste.id,
        que: va.estado === 'bien' ? ajuste.nombre : (va.paso?.que ?? ajuste.nombre),
        debajo: va.paso?.debajo ?? va.pone ?? '',
        boton: va.paso?.boton ?? 'Abrir',
        // Lo del plan se mira en su tarjeta: su hoja es para cambiarlo, no para pagar.
        ruta:
          ajuste.id === 'suscripcion'
            ? '/ajustes/suscripcion'
            : (ajuste.va?.ruta ?? rutaDelAjuste(ajuste)),
        estado: va.estado,
        ajuste,
        sePuedeDejar: va.estado === 'falta' && sePuedeDejar(ajuste.id),
      },
    ];
  });
  const deTrabajar =
    puesta === undefined || puesta.oculta || soloSeMira(sabe)
      ? []
      : puesta.pasos.flatMap(({ paso, hecho }): readonly UnPaso[] => {
          if (paso === 'logo') return [];
          const lo = DE_TRABAJAR[paso];
          return [
            {
              id: paso,
              que: hecho ? lo.hecho : lo.que,
              debajo: lo.debajo,
              boton: 'Ir',
              ruta: lo.ruta,
              estado: hecho ? 'bien' : 'falta',
              icono: lo.icono,
              color: lo.color,
              sePuedeDejar: false,
            },
          ];
        });

  const todos = [...deAjustes, ...deTrabajar];
  const aparte = (p: UnPaso) => p.sePuedeDejar && apartados.has(p.id);
  const mal = todos.filter((p) => p.estado === 'mal');
  const falta = todos.filter((p) => p.estado === 'falta');
  const otroDia = falta.filter(aparte);
  return {
    // Lo que va detrás de otro paso no se cuenta hasta que le toca: así lo listo y lo que queda suman.
    todos: todos.filter((p) => p.estado !== 'espera').length - otroDia.length,
    toca: [...mal, ...falta.filter((p) => !aparte(p))],
    mal: mal.length,
    marcha: todos.filter((p) => p.estado === 'marcha'),
    otroDia,
    listos: todos.filter((p) => p.estado === 'bien'),
  };
}

/** El color de la tarjeta: rojo si algo va mal, verde si no le queda nada, y si no, el de la app. */
export function enQueColor(cuenta: LaCuenta): 'mal' | 'bien' | 'queda' {
  return cuenta.mal > 0 ? 'mal' : cuenta.toca.length === 0 ? 'bien' : 'queda';
}

/** «Te quedan 3 pasos», «Hay una cosa que revisar», «Por tu parte, todo listo». */
export function loQueQueda(cuenta: LaCuenta): string {
  if (cuenta.mal > 0) {
    return cuenta.mal === 1
      ? 'Hay una cosa que revisar'
      : `Hay ${String(cuenta.mal)} cosas que revisar`;
  }
  const quedan = cuenta.toca.length;
  if (quedan > 0) return quedan === 1 ? 'Te queda un paso' : `Te quedan ${String(quedan)} pasos`;
  return cuenta.marcha.length > 0 ? 'Por tu parte, todo listo' : 'Todo listo';
}

/** Cómo va una sección entera: lo peor que tenga dentro, y cuántas. Nulo si no hay nada que decir. */
export function comoVaLaSeccion(
  ajustes: readonly Ajuste[],
  sabe: LoQueSeSabe,
): { readonly estado: 'bien' | 'falta' | 'mal' | 'marcha'; readonly cuantos: number } | null {
  const apartados = new Set<string>(sabe.van?.paraOtroDia ?? []);
  const estados = ajustes.flatMap((a) => {
    const { estado } = comoVa(a.id, sabe);
    return estado === undefined || (estado === 'falta' && apartados.has(a.id)) ? [] : [estado];
  });
  for (const cual of ['mal', 'falta', 'marcha', 'bien'] as const) {
    const cuantos = estados.filter((e) => e === cual).length;
    if (cuantos > 0) return { estado: cual, cuantos };
  }
  return null;
}
