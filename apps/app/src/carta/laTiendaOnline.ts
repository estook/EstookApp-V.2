import type {
  ComoSeCobraElEnvase,
  DisenoDeLaCarta,
  FormaEnLaPuerta,
  HorarioDeLaSemana,
  LaReglaDelPrecio,
  LenguaDeLaCarta,
  LoDeQuienVende,
  PorQueNoSePide,
  PuertaDeLaTienda,
} from '@estook/dominio';
import { usarLectura } from '../ganchos/usarLectura.ts';
import { usarSesion } from '../sesion/Sesion.tsx';

/**
 * **Lo que devuelve el servidor de los pedidos online** (0265): `mi_tienda_online`. Las mismas formas que
 * `servidor/aplicacion/comandos/la-tienda-online.ts`.
 */
export type ComoEstaOnline =
  'fuera' | 'a_la_venta' | 'agotado' | 'sin_precio' | 'sin_alergenos' | 'al_peso';

export interface PlatoOnline {
  readonly id: string;
  readonly nombre: string;
  readonly miniatura: string | null;
  readonly foto: string | null;
  readonly va: boolean;
  readonly como: ComoEstaOnline;
  readonly precioSala: number | null;
  readonly precio: number | null;
  readonly aMano: boolean;
  readonly faltanAlergenos: boolean;
  /** Creado después de empezar la tienda: nadie ha dicho todavía si se vende online. */
  readonly nuevo: boolean;
}

export interface SeccionOnline {
  readonly id: string;
  readonly nombre: string;
  readonly platos: readonly PlatoOnline[];
}

export interface AjustesDeLaTienda {
  readonly empezadaEn: string | null;
  readonly recoger: boolean;
  readonly aDomicilio: boolean;
  readonly regla: LaReglaDelPrecio;
  readonly horarioDeGoogle: boolean;
  readonly horario: HorarioDeLaSemana | null;
  readonly pausadaHasta: string | null;
  readonly envase: { readonly como: ComoSeCobraElEnvase; readonly centimos: number };
  readonly codigosPostales: readonly string[];
  readonly envioGratisDesde: number | null;
  readonly formasEnLaPuerta: readonly FormaEnLaPuerta[];
  /** Al recogerlo o en la puerta, y con tarjeta al pedir (0267). Una API de antes no lo dice. */
  readonly pagaAqui?: boolean;
  readonly pagaOnline?: boolean;
  readonly color: string | null;
  readonly diseno: DisenoDeLaCarta | null;
  readonly portadaClave: string | null;
  readonly portadaPlatoId: string | null;
  readonly frase: string | null;
  readonly boton: string;
}

/** Una pausa puesta en la caja: con su hora, o sin ella hasta que se abra allí. */
export interface UnaPausa {
  readonly hasta: string | null;
}

export interface MiTiendaOnline {
  readonly lista: boolean;
  readonly esDePro: boolean;
  readonly puedeEditar: boolean;
  readonly ajustes: AjustesDeLaTienda;
  readonly ahora: {
    readonly abierta: boolean;
    readonly porque: PorQueNoSePide | null;
    readonly abreALas: string | null;
    readonly pausa: UnaPausa | null;
    readonly pausaDelDomicilio: UnaPausa | null;
  };
  readonly hayHorarioDeGoogle: boolean;
  readonly horario: HorarioDeLaSemana | null;
  readonly envio: {
    readonly envioCentimos: number | null;
    readonly pedidoMinimoCentimos: number | null;
  };
  readonly listoEn: number;
  /** Si puede cobrar por internet, y si no, qué le falta (0267). Una API de antes no lo dice. */
  readonly cobroPorInternet?:
    | 'sin_plan'
    | 'sin_alta'
    | 'no_pedido'
    | 'revisando'
    | 'falta_algo'
    | 'sin_facturacion'
    | 'activado'
    | 'rechazado';
  /** Lo que falta de quien vende para poder abrir la tienda (0275). Una API de antes no lo dice. */
  readonly faltaDeQuienVende?: readonly LoDeQuienVende[];
  readonly direccion: string | null;
  readonly nombre: string;
  readonly web: string | null;
  readonly logo: string | null;
  readonly colorDelLocal: string | null;
  readonly portada: string | null;
  readonly secciones: readonly SeccionOnline[];
  readonly enUber: number | null;
  readonly pedidosDelMes: Readonly<Record<PuertaDeLaTienda, number>>;
  readonly lenguas: {
    readonly elegidas: readonly LenguaDeLaCarta[] | null;
    readonly conIngles: boolean;
    readonly propuesta: LenguaDeLaCarta | null;
  };
}

/**
 * La tienda del local, si puede tenerla: con Estook TPV y la 0215 en la base. Sin una de las dos no sale
 * nada de los pedidos online, y Carta online es la de siempre. Se mira cada medio minuto: abre y cierra sola.
 */
export function usarMiTiendaOnline(activa: boolean) {
  const { yo } = usarSesion();
  const sePuede = activa && yo?.cuenta?.enGestion !== true;
  const lectura = usarLectura<MiTiendaOnline>('mi_tienda_online', {}, sePuede, false, 30_000);
  const { data } = lectura;
  return {
    tienda: data?.lista === true && data.esDePro ? data : null,
    leyendo: sePuede && lectura.isPending,
  };
}

export const losPlatosDe = (t: Pick<MiTiendaOnline, 'secciones'>) =>
  t.secciones.flatMap((s) => s.platos);

/** «hasta las 21:30», «hasta mañana» o que la abre el local, en la caja. */
function hastaCuando({ hasta }: UnaPausa): string {
  if (hasta === null) return 'hasta que la abras en la caja';
  const cuando = new Date(hasta);
  const hora = cuando.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  return cuando.getTime() - Date.now() > 2 * 3_600_000 ? 'hasta mañana' : `hasta las ${hora}`;
}

/** Cómo está la tienda, en una palabra y lo que hay que hacer si no se puede pedir. */
export function comoSeDiceLaTienda(ahora: MiTiendaOnline['ahora']): {
  readonly estado: string;
  readonly mas: string;
  readonly tono: 'bien' | 'atencion' | 'normal';
} {
  if (ahora.abierta) {
    return ahora.pausaDelDomicilio === null
      ? { estado: 'Abierta', mas: 'abre y cierra con tu caja', tono: 'bien' }
      : {
          estado: 'Abierta',
          mas: `sin domicilio ${hastaCuando(ahora.pausaDelDomicilio)}`,
          tono: 'bien',
        };
  }
  switch (ahora.porque) {
    case 'pausada':
      return {
        estado: 'En pausa',
        mas: hastaCuando(ahora.pausa ?? ahora.pausaDelDomicilio ?? { hasta: null }),
        tono: 'atencion',
      };
    case 'fuera_de_hora':
      return {
        estado: 'Cerrada',
        mas: ahora.abreALas === null ? 'fuera de tu horario' : `abre a las ${ahora.abreALas}`,
        tono: 'normal',
      };
    case 'sin_quien_vende':
      return { estado: 'Cerrada', mas: 'falta decir quién vende', tono: 'atencion' };
    case 'sin_entrega':
      return {
        estado: 'Cerrada',
        mas: 'enciende «Para recoger» o «A domicilio»',
        tono: 'atencion',
      };
    case 'sin_senal':
      return { estado: 'Cerrada', mas: 'enciende tu caja: está sin conexión', tono: 'atencion' };
    default:
      return { estado: 'Cerrada', mas: 'se abre al abrir tu caja', tono: 'normal' };
  }
}

const DE_QUIEN_VENDE: Readonly<Record<LoDeQuienVende, string>> = {
  empresa: 'los datos de tu empresa',
  telefono: 'el teléfono',
  correo: 'un correo para tus clientes',
};

/**
 * Lo que falta de quien vende, en una frase, y a dónde se va a ponerlo: primero la empresa, que está en
 * Facturación; lo demás, en los datos del local (0275).
 */
export function loQueFaltaPorDecir(falta: readonly LoDeQuienVende[]): {
  readonly frase: string;
  readonly boton: string;
  readonly ruta: string;
} {
  const cosas = falta.map((f) => DE_QUIEN_VENDE[f]);
  const ultima = cosas.at(-1) ?? '';
  const todas = cosas.length < 2 ? ultima : `${cosas.slice(0, -1).join(', ')} y ${ultima}`;
  return {
    frase: `${cosas.length === 1 ? 'Falta' : 'Faltan'} ${todas}.`,
    ...(falta.includes('empresa')
      ? { boton: 'Ir a Facturación', ruta: '/ajustes/facturacion#facturacion' }
      : { boton: 'Ponerlo', ruta: '/ajustes/local#datos-del-local' }),
  };
}

/** La foto de arriba de la tienda: la subida, la de un plato o la primera que haya. */
export function laPortadaDe(t: MiTiendaOnline): string | null {
  if (t.portada !== null) return t.portada;
  const platos = losPlatosDe(t);
  const suya = platos.find((p) => p.id === t.ajustes.portadaPlatoId)?.foto;
  return suya ?? platos.find((p) => p.va && p.foto !== null)?.foto ?? null;
}

/** «9,50»: un importe como se escribe en un campo. */
export const enEurosParaEscribir = (v: number | null): string =>
  v === null ? '' : (v / 100).toFixed(2).replace('.', ',');
