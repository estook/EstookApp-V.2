import type {
  AjusteParaOtroDia,
  ComoVaLaFacturacion,
  LaEmpresaEnElPapel,
  LoDeQuienVende,
  PorQueNoSaleElLogo,
  SitioDelLogo,
  TamanoDelLogo,
} from '@estook/dominio';
import type { EstadoDelCobroConTarjeta } from '../tarjeta/contrato.ts';

/**
 * Lo que devuelve `como_van_los_ajustes` (0272). Escrito aquí porque la app no importa del servidor; lo que
 * dice cada campo, en `servidor/aplicacion/consultas/como-van-los-ajustes.ts`. Cada trozo llega nulo a quien
 * no lo lleva.
 */
export interface ComoVanLosAjustes {
  readonly ejemplo: boolean;
  readonly paraOtroDia: readonly AjusteParaOtroDia[];
  readonly conPin: boolean;
  readonly local: {
    readonly direccion: string | null;
    readonly poblacion: string | null;
    readonly telefono: string | null;
    readonly google: {
      readonly nota: number | null;
      readonly resenas: number | null;
      readonly conHorario: boolean;
    } | null;
    readonly conLogo: boolean;
    readonly conColor: boolean;
    readonly posicionDe: 'a_mano' | 'google' | null;
    readonly radioMetros: number;
    readonly margenDeRetraso: number;
    readonly pausasEnUso: boolean;
    readonly pausaCuentaComoTrabajo: boolean;
    readonly subidaQueAvisa: number;
    readonly preciosConIva: boolean | null;
    readonly sirveMenus: boolean | null;
  } | null;
  /** El logo en el ticket (0280). Una API de antes no lo dice. */
  readonly logoDelTicket?: {
    readonly puesto: boolean;
    readonly tamano: TamanoDelLogo;
    readonly sitio: SitioDelLogo;
    /** El local ha cambiado su logo después. */
    readonly esElDeAntes: boolean;
    readonly hayLogo: boolean;
  } | null;
  readonly objetivos: {
    readonly genero: number | null;
    readonly personal: number | null;
    readonly merma: number | null;
  } | null;
  readonly aparatos: { readonly cajas: number; readonly otros: number } | null;
  readonly carta: {
    readonly publicada: boolean;
    readonly abre: 'estook' | 'subida';
    readonly lenguas: number;
  } | null;
  readonly pedidosOnline: {
    readonly empezada: boolean;
    readonly recoger: boolean;
    readonly aDomicilio: boolean;
    /** Si cobra el envase aparte (0278). Una API de antes no lo dice. */
    readonly cobraElEnvase?: boolean;
    /** Lo que falta de quien vende para poder abrir (0275). Una API de antes no lo dice. */
    readonly falta?: readonly LoDeQuienVende[];
  } | null;
  readonly canales: {
    readonly uber: {
      readonly abierto: boolean;
      readonly tienda: string | null;
      readonly soltadaEn: string | null;
    };
    readonly glovo: {
      readonly abierto: boolean;
      readonly conectada: boolean;
      readonly activa: boolean;
    };
    readonly reservas: boolean;
  } | null;
  readonly facturacion: {
    readonly como: ComoVaLaFacturacion;
    readonly firmaPedida: boolean;
  } | null;
  readonly cobro: {
    readonly estado: EstadoDelCobroConTarjeta;
    readonly internet: 'no_pedido' | 'revisando' | 'activado' | 'rechazado';
    readonly faltaAlgo: boolean;
  } | null;
}

/** Lo que devuelve `el_logo_del_ticket` (0280); lo que dice cada campo, en `servidor/.../el-logo-del-ticket.ts`. */
export interface ComoVaElLogoDelTicket {
  readonly puesto: boolean;
  readonly tamano: TamanoDelLogo;
  readonly sitio: SitioDelLogo;
  readonly esElDeAntes: boolean;
  readonly hayLogo: boolean;
  /** Si alguna vez se guardó, con él o sin él. */
  readonly yaElegido: boolean;
  readonly empresa: LaEmpresaEnElPapel | null;
  readonly papel: 58 | 80;
  readonly hayImpresora: boolean;
  readonly sinLogoEn: readonly { readonly nombre: string; readonly porque: PorQueNoSaleElLogo }[];
  readonly conLogoEn: readonly string[];
}
