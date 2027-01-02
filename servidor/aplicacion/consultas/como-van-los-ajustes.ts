import { z } from 'zod';
import {
  esDeEstookTpv,
  llevaEstookTpv,
  sePuedeDejar,
  type AjusteParaOtroDia,
  type ComoVaLaFacturacion,
  type FuncionDelAparato,
  type LoDeQuienVende,
} from '@estook/dominio';
import { elLocalDeLaSesion, laOrganizacionDeLaSesion } from '../alta.ts';
import { consulta, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import { enQueVaElCobro, type EnQueVaElCobro } from '../comandos/cobro-con-tarjeta.ts';
import { tieneCartaSubida } from '../comandos/la-carta-online.ts';
import { elLogoGuardado, type ElLogoGuardado } from '../el-logo-del-ticket.ts';
import { loDelLocal } from '../facturacion.ts';
import { laTiendaDeGlovo } from '../glovo.ts';
import { losAjustesDeLaCartaOnline } from '../la-carta-online.ts';
import { cobraElEnvase, laTiendaGuardada } from '../la-tienda-online.ts';
import { loQueFaltaParaVenderOnline } from '../las-puertas.ts';
import { loQuePuede } from '../lo-que-puede.ts';
import { enNombreDelSistema, laSuscripcionDelLocal, paraElDominio } from '../pago.ts';
import { quienVendeEnElLocal } from '../quien-vende.ts';
import { losAjustesDeReservas } from '../reservas.ts';
import { laTiendaDeUber } from '../uber-eats.ts';
import { cuandoSeSolto } from '../uber-soltado.ts';

/**
 * **Cómo van los Ajustes** (0272): lo que hace falta para decir, de un vistazo, qué está listo, qué falta y qué
 * está en marcha. Lo leen la Puesta en marcha, el número de «Ajustes» en el menú y el estado de cada fila.
 *
 * ── Datos, no frases ────────────────────────────────────────────────────────
 *
 * Manda lo que hay puesto; qué es «listo» y cómo se dice lo decide la app en un solo sitio
 * (`ajustes/comoVanLosAjustes.ts`), con su prueba. Así una frase se cambia sin desplegar la API.
 *
 * ── Cada trozo, a quien lo puede tocar ──────────────────────────────────────
 *
 * Cada bloque va **nulo si la persona no lo lleva**, con el mismo permiso que su ajuste: la facturación, a quien
 * hace el alta; el cobro con tarjeta, a quien paga. Lo que no se puede ver no se lee, no se esconde después.
 *
 * ── Todo de una vez, y seguido ──────────────────────────────────────────────
 *
 * Sale en todas las pantallas, así que es un solo viaje. Lo de dentro va una consulta detrás de otra: algunas
 * leen como el sistema, y esas no se pueden cruzar (`quien-lee-no-va-a-la-vez.prueba.ts`).
 */
export interface ComoVanLosAjustes {
  /** Un local de ejemplo: se mira todo, pero no se le pone el número. */
  readonly ejemplo: boolean;
  /** Lo que se ha dejado con «Ahora no». */
  readonly paraOtroDia: readonly AjusteParaOtroDia[];
  /** Si quien pregunta tiene su PIN en este local. */
  readonly conPin: boolean;
  /** Nulo a quien no lleva el local. */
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
  /** El logo en el ticket (0280). Nulo sin Estook TPV o a quien no lleva sus Ajustes. */
  readonly logoDelTicket: ElLogoGuardado | null;
  /** En puntos: 30 es el 30 %. Nulo a quien no los pone. */
  readonly objetivos: {
    readonly genero: number | null;
    readonly personal: number | null;
    readonly merma: number | null;
  } | null;
  /** Los aparatos de Estook TPV del local. Nulo sin Estook TPV o sin el permiso de vincularlos. */
  readonly aparatos: { readonly cajas: number; readonly otros: number } | null;
  /** Nulo a quien no edita la carta. */
  readonly carta: {
    /** Hay algo que leer al abrir el QR: la carta subida, o algún plato. */
    readonly publicada: boolean;
    readonly abre: 'estook' | 'subida';
    readonly lenguas: number;
  } | null;
  /** Los pedidos online. Nulo sin Estook TPV o a quien no edita la carta. */
  readonly pedidosOnline: {
    readonly empezada: boolean;
    readonly recoger: boolean;
    readonly aDomicilio: boolean;
    /** Si cobra el envase aparte (0265): entonces el cartel de los envases dice que quien trae el suyo no lo paga (0278). */
    readonly cobraElEnvase: boolean;
    /** Lo que falta de quien vende para poder abrir (0275). */
    readonly falta: readonly LoDeQuienVende[];
  } | null;
  /** Uber Eats, Glovo y las reservas: nulo sin Estook TPV o a quien no lleva los Ajustes del TPV. */
  readonly canales: {
    readonly uber: {
      readonly abierto: boolean;
      readonly tienda: string | null;
      /** Cuándo se desconectó sin que lo pidiera el local. Nulo si no ha pasado. */
      readonly soltadaEn: string | null;
    };
    readonly glovo: {
      readonly abierto: boolean;
      readonly conectada: boolean;
      /** Si ya ha llegado algún pedido: antes, está «Esperando a Glovo». */
      readonly activa: boolean;
    };
    readonly reservas: boolean;
  } | null;
  /** Nulo a quien no hace el alta, y sin Estook TPV si nunca facturó con Estook. */
  readonly facturacion: {
    readonly como: ComoVaLaFacturacion;
    /** La firma ya está pedida y la tiene que dar otra persona, o Hacienda la está mirando. */
    readonly firmaPedida: boolean;
  } | null;
  /** Nulo a quien no lleva el pago, o si al local no se le ofrece. */
  readonly cobro: EnQueVaElCobro | null;
}

interface FilaDelLocal {
  es_ejemplo: boolean;
  para_otro_dia: string[] | null;
  con_pin: boolean;
  direccion: string | null;
  poblacion: string | null;
  telefono: string | null;
  google_id: string | null;
  google_valoracion: string | null;
  google_resenas: number | null;
  con_horario: boolean;
  con_logo: boolean;
  con_color: boolean;
  posicion_de: 'a_mano' | 'google' | null;
  radio: number;
  margen: number;
  pausas: boolean;
  pausa_cuenta: boolean;
  subida: number;
  con_iva: boolean | null;
  sirve_menus: boolean | null;
  con_platos: boolean;
}

export const comoVanLosAjustes = consulta<Record<string, never>, ComoVanLosAjustes>({
  nombre: 'como_van_los_ajustes',
  entrada: z.object({}).strict(),
  exige: 'app.ajustes',

  async ejecutar(contexto) {
    const localId = elLocalDeLaSesion(contexto);
    const organizacionId = laOrganizacionDeLaSesion(contexto);
    const puede = await loQuePuede(contexto, localId, [
      'app.ajustes',
      'app.carta',
      'accion.poner_objetivos',
      'accion.vincular_aparatos',
      'accion.ajustes_del_tpv',
      'accion.alta_de_facturacion',
      'dato.facturacion',
    ]);

    const [fila] = await contexto.sql<FilaDelLocal[]>`
      select l.es_ejemplo,
             -- De la fila entera: sin la 0217 no hay columna (lección 225).
             (select array_agg(x) from jsonb_array_elements_text(
                coalesce(to_jsonb(l) -> 'ajustes_para_otro_dia', '[]'::jsonb)) x) as para_otro_dia,
             exists (
               select 1 from estook.pin n
                where n.local_id = l.id and n.persona_id = ${contexto.personaId}::uuid
             ) as con_pin,
             l.direccion, l.poblacion, l.telefono,
             l.google_id, l.google_valoracion::text as google_valoracion, l.google_resenas,
             l.google_horario is not null as con_horario,
             l.logo_clave is not null as con_logo,
             l.color_de_marca is not null as con_color,
             l.posicion_de,
             l.radio_de_fichaje_metros::int as radio,
             l.margen_de_retraso_minutos::int as margen,
             l.pausas_en_uso as pausas,
             l.pausa_cuenta_como_trabajo as pausa_cuenta,
             l.subida_que_avisa::float8 as subida,
             l.precios_de_compra_con_iva as con_iva,
             l.sirve_menus,
             exists (
               select 1 from estook.plato p
                where p.local_id = l.id and p.activo and p.en_la_carta and not p.es_ejemplo
             ) as con_platos
        from estook.local l
       where l.id = ${localId}::uuid
    `;
    if (fila === undefined) throw new FalloDeAplicacion('no_existe');

    // Por el plan, como `quien_soy`, y no por `elLocalLlevaEstookTpv`: el día que se deja Pro la caja sigue
    // hasta acabar el servicio, pero ya no hay nada suyo que poner en marcha.
    const suscripcion = await laSuscripcionDelLocal(contexto, organizacionId, localId);
    const conTpv = suscripcion === null || llevaEstookTpv(paraElDominio(suscripcion));

    return {
      ejemplo: fila.es_ejemplo,
      paraOtroDia: (fila.para_otro_dia ?? []).filter(sePuedeDejar),
      conPin: fila.con_pin,
      local: puede.editar('app.ajustes') ? elLocal(fila) : null,
      logoDelTicket:
        conTpv && puede.editar('accion.ajustes_del_tpv')
          ? await elLogoGuardado(contexto, localId)
          : null,
      objetivos: puede.editar('accion.poner_objetivos')
        ? await losObjetivos(contexto, localId)
        : null,
      aparatos:
        conTpv && puede.editar('accion.vincular_aparatos')
          ? await losAparatosDelLocal(contexto, localId)
          : null,
      carta: puede.editar('app.carta') ? await laCarta(contexto, localId, fila.con_platos) : null,
      pedidosOnline:
        conTpv && puede.editar('app.carta') ? await losPedidosOnline(contexto, localId) : null,
      canales:
        conTpv && puede.editar('accion.ajustes_del_tpv')
          ? await losCanales(contexto, localId)
          : null,
      facturacion: puede.editar('accion.alta_de_facturacion')
        ? await laFacturacion(contexto, localId, conTpv)
        : null,
      cobro: puede.editar('dato.facturacion') ? await enQueVaElCobro(contexto, localId) : null,
    };
  },
});

function elLocal(fila: FilaDelLocal): NonNullable<ComoVanLosAjustes['local']> {
  return {
    direccion: fila.direccion,
    poblacion: fila.poblacion,
    telefono: fila.telefono,
    google:
      fila.google_id === null
        ? null
        : {
            nota: fila.google_valoracion === null ? null : Number(fila.google_valoracion),
            resenas: fila.google_resenas,
            conHorario: fila.con_horario,
          },
    conLogo: fila.con_logo,
    conColor: fila.con_color,
    posicionDe: fila.posicion_de,
    radioMetros: fila.radio,
    margenDeRetraso: fila.margen,
    pausasEnUso: fila.pausas,
    pausaCuentaComoTrabajo: fila.pausa_cuenta,
    subidaQueAvisa: fila.subida,
    preciosConIva: fila.con_iva,
    sirveMenus: fila.sirve_menus,
  };
}

async function losObjetivos(
  contexto: Contexto,
  localId: string,
): Promise<NonNullable<ComoVanLosAjustes['objetivos']>> {
  const filas = await contexto.sql<{ clave: string; puntos: number }[]>`
    select clave::text as clave, round(valor * 100, 1)::float8 as puntos from estook.objetivo
     where local_id = ${localId}::uuid and hasta is null and valor is not null
  `;
  const de = (clave: string) => filas.find((f) => f.clave === clave)?.puntos ?? null;
  return { genero: de('materia_prima'), personal: de('personal'), merma: de('merma') };
}

async function losAparatosDelLocal(
  contexto: Contexto,
  localId: string,
): Promise<NonNullable<ComoVanLosAjustes['aparatos']>> {
  const filas = await contexto.sql<{ funcion: FuncionDelAparato }[]>`
    select funcion from estook.terminal where local_id = ${localId}::uuid and retirado_en is null
  `;
  const suyos = filas.filter((f) => esDeEstookTpv(f.funcion));
  const cajas = suyos.filter((f) => f.funcion === 'caja').length;
  return { cajas, otros: suyos.length - cajas };
}

async function laCarta(
  contexto: Contexto,
  localId: string,
  conPlatos: boolean,
): Promise<NonNullable<ComoVanLosAjustes['carta']>> {
  const subida = await tieneCartaSubida(contexto, localId);
  const ajustes = await losAjustesDeLaCartaOnline(contexto, localId, subida);
  return {
    publicada: ajustes.abre === 'subida' || conPlatos,
    abre: ajustes.abre,
    lenguas: ajustes.lenguas?.length ?? 1,
  };
}

async function losPedidosOnline(
  contexto: Contexto,
  localId: string,
): Promise<NonNullable<ComoVanLosAjustes['pedidosOnline']>> {
  const tienda = await laTiendaGuardada(contexto, localId);
  const empezada = tienda.empezadaEn !== null;
  return {
    empezada,
    recoger: tienda.recoger,
    aDomicilio: tienda.aDomicilio,
    cobraElEnvase: cobraElEnvase(tienda),
    falta: empezada
      ? await loQueFaltaParaVenderOnline(
          contexto,
          await enNombreDelSistema(contexto, () => quienVendeEnElLocal(contexto, localId)),
        )
      : [],
  };
}

async function losCanales(
  contexto: Contexto,
  localId: string,
): Promise<NonNullable<ComoVanLosAjustes['canales']>> {
  const abiertoUber = (contexto.uber ?? null) !== null;
  const uber = abiertoUber ? await laTiendaDeUber(contexto, localId) : null;
  const soltada = abiertoUber && uber === null ? await cuandoSeSolto(contexto, localId) : null;
  const glovo = await laTiendaDeGlovo(contexto, localId);
  const reservas = await losAjustesDeReservas(contexto, localId);
  return {
    uber: {
      abierto: abiertoUber,
      tienda: uber?.nombre ?? null,
      soltadaEn: soltada?.en ?? null,
    },
    glovo: {
      abierto: (contexto.glovo ?? null) !== null,
      conectada: glovo !== null,
      activa: glovo !== null && glovo.activaEn !== null,
    },
    reservas: reservas.encendidas,
  };
}

async function laFacturacion(
  contexto: Contexto,
  localId: string,
  conTpv: boolean,
): Promise<ComoVanLosAjustes['facturacion']> {
  const lo = await loDelLocal(contexto, localId);
  if (!conTpv && lo.empresa === null) return null;
  return { como: lo.como, firmaPedida: lo.empresa?.autorizacion.estado === 'pendiente' };
}
