import type { CuentaEnElPlano } from '../datos/tipos.ts';
import type { ComoEstanLasImpresoras } from '../ganchos/usarLaSala.ts';
import { eurosConSimbolo, laHora } from '../logica/texto.ts';
import { minutosHasta, susMesas, type AvisoDeReserva } from '../reservas/logica.ts';
import { loQueTrae, type LaVersionNueva } from '../ganchos/usarLaVersionNueva.ts';
import type { PedidoCanceladoPorDecir } from '../caja/tipos.ts';

/**
 * **Los avisos del TPV** (el rediseño, entrega 2 · 2, decisión 0148; maqueta aprobada el 18-nov):
 * lo que pasa y hay que atender, con su color, su icono y el botón que lo resuelve. **Van en la
 * campana**, que se agita mientras haya alguno sin ver (Richi, 6-dic: «son repetitivos, ya avisamos
 * en "Ahora" y en notificaciones… que se avise en la campana»; antes salían también apilados encima
 * de la pantalla). Se quedan hasta que alguien los atiende. Pocas clases («un compañero, no un
 * policía»):
 *
 *   · **la cocina llama** (azul, 0116): «Ya voy»
 *   · **efectivo por cobrar** (ámbar, 0145), solo en la caja: «Cobrar», con el PIN de quien cobra
 *   · **la impresora** (rojo, 0119): sin papel, no responde o papeles sin salir; «Ver» en la caja
 *   · **retirar** (ámbar, E2, 0152), solo en la caja y a quien la lleva: el cajón pasa de la cifra del
 *     local; «Retirar» abre el cajón ya rellenado para la caja fuerte
 *   · **las reservas** (violeta, la Ampliación 5 · 1, 0153): una nueva de la web o de otro aparato,
 *     «llegan en 10 minutos» y «llevan 15 de retraso»; «Ver» abre Reservas
 *   · **el pedido cancelado** (rojo, 0193), solo en la caja: lo canceló Uber Eats o Glovo y la caja
 *     dice qué se llegó a hacer; «Ver» abre su hoja
 *   · **la versión nueva** (naranja, 0172 §4; la caja 1.10.0, 0179): la de la caja para Windows,
 *     «Actualizar ahora»; la de las pantallas, «Actualizar»
 *
 * La mesa abierta demasiado (2 h 30 de fábrica, 0170) ya no va aquí: es un estado, no algo que pasa, y está en «A
 * revisar» de «Ahora» (6-dic). Agitaría la campana toda la noche.
 *
 * Cálculo puro: qué avisos hay ahora y en qué orden. Pintarlos, sonar y vibrar es de `LosAvisos`.
 */
export type ClaseDeAviso =
  'cocina' | 'efectivo' | 'cancelado' | 'impresora' | 'retirar' | 'reserva' | 'version';

export type LoQueHace =
  | { readonly tipo: 'ya_voy'; readonly cuentaId: string }
  | { readonly tipo: 'ir'; readonly donde: string }
  | { readonly tipo: 'actualizar_la_caja' }
  | { readonly tipo: 'actualizar_la_web' };

export interface AvisoDelTpv {
  /** Cambia si el aviso es otro: una llamada nueva a la misma mesa vuelve a salir. */
  readonly id: string;
  readonly clase: ClaseDeAviso;
  readonly titulo: string;
  readonly detalle: string;
  /** El botón que lo resuelve; sin él, el aviso solo se mira (la impresora, fuera de la caja). */
  readonly boton: { readonly texto: string; readonly hace: LoQueHace } | null;
  /** De una mesa de quien está: el móvil vibra. */
  readonly mio: boolean;
}

export function losAvisosDeAhora({
  cuentas,
  impresoras,
  enLaCaja,
  retirar,
  reservas = [],
  version = null,
  cancelados = [],
}: {
  readonly cuentas: readonly CuentaEnElPlano[];
  readonly impresoras: ComoEstanLasImpresoras['avisos'];
  readonly enLaCaja: boolean;
  /**
   * El cajón pasa de la cifra (E2, 0152), como lo dice `la_caja`. `vez` cuenta lo ya sacado: si se
   * retira y vuelve a pasar, es otro aviso y vuelve a salir aunque el de antes se quitara de la vista.
   */
  readonly retirar?: {
    readonly turnoId: string;
    readonly desde: number;
    readonly vez: number;
  } | null;
  /** Los de las reservas (0153), ya contados (`losAvisosDeLasReservas`), con la hora de ahora. */
  readonly reservas?: readonly (AvisoDeReserva & { readonly ahora: number })[];
  /** La versión nueva de la caja para Windows o de la web (0172 §4). */
  readonly version?: LaVersionNueva | null;
  /** Los pedidos que canceló la plataforma, por decir en la caja (0193). */
  readonly cancelados?: readonly PedidoCanceladoPorDecir[];
}): readonly AvisoDelTpv[] {
  const cocina = cuentas
    .filter((c) => c.cocinaLlamaEn !== null)
    // Las mías primero: es a mí a quien llaman.
    .sort((a, b) => Number(b.esMia) - Number(a.esMia))
    .map((c): AvisoDelTpv => ({
      id: `cocina:${c.cuentaId}:${c.cocinaLlamaEn ?? ''}`,
      clase: 'cocina',
      titulo: `Cocina llama · ${c.titulo}`,
      detalle: c.esMia ? 'Te llaman a ti' : `Llaman a ${c.camarero ?? 'su camarero'}`,
      boton: { texto: 'Ya voy', hace: { tipo: 'ya_voy', cuentaId: c.cuentaId } },
      mio: c.esMia,
    }));

  const efectivo = enLaCaja
    ? cuentas.flatMap((c) =>
        (c.pendientes ?? []).map((p): AvisoDelTpv => ({
          id: `efectivo:${p.id}`,
          clase: 'efectivo',
          titulo: `Efectivo por cobrar · ${eurosConSimbolo(p.enEfectivo)}`,
          detalle: `${c.titulo} · lo ha dejado ${p.por}`,
          boton: { texto: 'Cobrar', hace: { tipo: 'ir', donde: `cobro/${p.id}` } },
          mio: false,
        })),
      )
    : [];

  const deLasPlataformas = enLaCaja
    ? cancelados.map((c): AvisoDelTpv => ({
        id: `cancelado:${c.cuentaId}`,
        clase: 'cancelado',
        titulo: `Pedido cancelado · ${c.plataforma === 'uber_eats' ? 'Uber Eats' : 'Glovo'} #${c.codigo}`,
        detalle: `${c.titulo === c.codigo ? '' : `${c.titulo} · `}${laHora(c.canceladoEn)} · ¿Se llegó a hacer algo?`,
        boton: { texto: 'Ver', hace: { tipo: 'ir', donde: `cancelado/${c.cuentaId}` } },
        mio: false,
      }))
    : [];

  const papel = impresoras.map((a): AvisoDelTpv => ({
    id: `impresora:${a.impresora}:${a.que}`,
    clase: 'impresora',
    titulo:
      a.que === 'sin_papel'
        ? `Sin papel · ${a.impresora}`
        : a.que === 'no_responde'
          ? `${a.impresora} no responde`
          : `${a.sinSalir === 1 ? '1 papel' : `${String(a.sinSalir)} papeles`} sin salir · ${a.impresora}`,
    detalle:
      a.que === 'sin_papel'
        ? 'Cambia el rollo: lo que falta sale solo'
        : a.que === 'no_responde'
          ? 'Mira que esté encendida y conectada'
          : 'Saldrán en cuanto responda',
    boton: enLaCaja ? { texto: 'Ver', hace: { tipo: 'ir', donde: 'ajustes/impresoras' } } : null,
    mio: false,
  }));

  const caja = retirar ?? null;
  const fuerte: AvisoDelTpv[] =
    enLaCaja && caja !== null
      ? [
          {
            id: `retirar:${caja.turnoId}:${String(caja.vez)}`,
            clase: 'retirar',
            titulo: `El cajón pasa de ${eurosConSimbolo(caja.desde).replace(',00', '')}`,
            detalle: 'Lleva lo que sobra a la caja fuerte',
            boton: { texto: 'Retirar', hace: { tipo: 'ir', donde: 'caja/retirar' } },
            mio: false,
          },
        ]
      : [];

  const deReservas = reservas.map((a): AvisoDelTpv => {
    const r = a.reserva;
    const quien = `${r.nombre} · ${String(r.comensales)}`;
    const mesas = r.mesas.length === 0 ? 'sin mesa' : `Mesa ${susMesas(r)}`;
    const faltan = minutosHasta(r, a.ahora);
    return {
      id: a.id,
      clase: 'reserva',
      titulo:
        a.que === 'nueva'
          ? `Reserva nueva · ${r.hora} ${quien}`
          : a.que === 'llegan'
            ? `Llegan en ${String(Math.max(faltan, 1))}' · ${quien}`
            : a.que === 'cancelada'
              ? `Cancelada · ${r.hora} ${quien}`
              : `Llevan ${String(-faltan)}' de retraso · ${quien}`,
      detalle:
        a.que === 'retraso'
          ? `${mesas} · si no vienen, libérala`
          : a.que === 'cancelada'
            ? r.canceladaPor === 'sin_confirmar'
              ? 'No confirmó a tiempo · mesa libre'
              : 'La canceló el cliente · mesa libre'
            : `${mesas}${r.origen === 'web' ? ' · web' : ''}`,
      boton: { texto: 'Ver', hace: { tipo: 'ir', donde: 'reservas' } },
      mio: false,
    };
  });

  // La de la caja se pone cerrando y abriendo el programa: con ella, la web nueva entra también.
  const nueva: AvisoDelTpv[] =
    version?.caja != null
      ? [
          {
            id: `version:caja:${version.caja}`,
            clase: 'version',
            titulo: `Versión nueva de la caja · ${version.caja}`,
            detalle:
              version.porqueNo === null
                ? loQueTrae(version.caja)
                : `${version.porqueNo}: se pondrá al cerrar la caja`,
            boton: { texto: 'Actualizar ahora', hace: { tipo: 'actualizar_la_caja' } },
            mio: false,
          },
        ]
      : version?.web === true
        ? [
            {
              id: 'version:web',
              clase: 'version',
              titulo: 'Versión nueva lista',
              detalle: 'Se pone al momento, sin perder nada',
              boton: { texto: 'Actualizar', hace: { tipo: 'actualizar_la_web' } },
              mio: false,
            },
          ]
        : [];

  return [
    ...cocina,
    ...efectivo,
    ...deLasPlataformas,
    ...fuerte,
    ...deReservas,
    ...papel,
    ...nueva,
  ];
}
