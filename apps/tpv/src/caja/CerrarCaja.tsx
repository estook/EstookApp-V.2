import { useState } from 'react';
import { LosDescuentos } from './LosDescuentosDeLaCaja.tsx';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import {
  MOTIVOS_DE_LA_DIFERENCIA,
  NOMBRE_DEL_MOTIVO_DE_LA_DIFERENCIA,
  comoCuadra,
  elCierreAutomatico,
  elDiaDeLaCaja,
  enDinero,
  laCajaDeOtroDia,
  losDiasDesde,
  loQueSeProponeParaManana,
  type MotivoDeLaDiferencia,
  loQueDiceElDatafono,
} from '@estook/dominio';
import { Cargando, ErrorEnCristiano } from '@estook/ui';
import { usarSesion } from '../sesion/Sesion.tsx';
import { usarLoDeLlevar } from '../ganchos/usarLoDeLlevar.ts';
import { irA } from '../navegar.ts';
import { losOnlineAMedias } from '../llevar/lasTiendas.ts';
import { LoApruebaUnEncargado } from '../mesa/LoApruebaUnEncargado.tsx';
import { eurosConSimbolo, laHora } from '../logica/texto.ts';
import { ContarOEscribir } from './ContarOEscribir.tsx';
import { SIN_CONTAR, elTotalDe, loContadoParaLaApi, type LoContado } from './loContado.ts';
import { AvisoDeLaCaja, ErrorDeLaCaja } from './AbrirCaja.tsx';
import { deEurosACentimos, enLaCasilla } from './dinero.ts';
import {
  idNuevo,
  pideEncargado,
  usarComoVa,
  usarLaCaja,
  usarRecargarLaCaja,
} from '../ganchos/usarLaCaja.ts';
import { estamosSinInternet, segunLoQueFalla } from '../sinInternet/laConexion.ts';
import { anadirALaCola } from '../sinInternet/laCola.ts';
import { loCobradoEnLaCaja } from '../sinInternet/laCaja.ts';
import { laCajaCerradaSinInternet } from '../sinInternet/laCajaSinInternet.ts';
import type { LaCajaCerrada } from './tipos.ts';

/**
 * **Con pedidos online a medias, se dice antes de contar** (0262, apartado 6): al cerrar la caja se cierra la
 * tienda, y a esos clientes aún les falta su pedido. Avisa y deja seguir.
 */
function LoOnlineAMedias() {
  const lo = usarLoDeLlevar().data;
  const cuantos = lo === undefined ? 0 : losOnlineAMedias(lo);
  if (cuantos === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-e3 rounded-grande bg-atencion-suave p-e3 text-atencion">
      <p className="min-w-[14rem] flex-1 font-bold">
        {cuantos === 1
          ? 'Queda 1 pedido online sin acabar'
          : `Quedan ${String(cuantos)} pedidos online sin acabar`}
        . Al cerrar la caja se cierra también tu tienda.
      </p>
      <button
        type="button"
        onClick={() => {
          irA('llevar');
        }}
        className="min-h-11 rounded-grande bg-atencion px-e4 font-bold text-fondo"
      >
        Ver los pedidos
      </button>
    </div>
  );
}

/** El resultado, y si se cerró sin internet (0157): entonces Estook la cierra al volver. */
type Cerrada = LaCajaCerrada & { readonly sinInternet?: true };

type Paso = 1 | 2;
const LOS_PASOS = ['Contar', 'Para mañana', 'El resultado'] as const;

/**
 * **Cerrar caja, a ciegas** (Anexo 11.6; maqueta del 9-nov, tramo 4): tres pasos a la vista.
 * Contar **sin ver lo que debería haber** (si el local no lo apaga) y lo que se queda para mañana.
 * **La tarjeta no se cuenta** (Richi, 11-nov): lo cobrado con tarjeta ya está apuntado al cobrarlo, y
 * con pagos integrados lo sabe el propio aparato. **La diferencia se ve con la caja ya cerrada**: así nadie vuelve a contar
 * hasta cuadrar. No bloquea nada y queda a nombre de quien cierra; después, un motivo de un toque si
 * se sabe, e «Imprimir el Z».
 *
 * **R3 · 2 · 1** (0152): se cuenta también escribiendo el total, si el local lo deja (E6); y el
 * resultado dice las propinas del día (E5): al bote o en el cajón (0140).
 */
export function CerrarCaja({ alAcabar }: { readonly alAcabar: () => void }) {
  const { yo, cliente, aparato, seSubeCon } = usarSesion();
  const caja = usarLaCaja();
  const recargar = usarRecargarLaCaja();
  const [paso, setPaso] = useState<Paso>(1);
  const [loContado, setLoContado] = useState<LoContado>(SIN_CONTAR);
  const [manana, setManana] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [fallo, setFallo] = useState<ErrorDeLaApi | null>(null);
  const [aprobar, setAprobar] = useState(false);
  const [cerrada, setCerrada] = useState<Cerrada | null>(null);
  const [sinInternetNo, setSinInternetNo] = useState<string | null>(null);
  const aCiegas = caja.data?.ajustes.contarACiegas !== false;
  // Sin «a ciegas», quien cuenta ve lo que debería haber: se lee el X. Sin internet, también para
  // cerrar (0157): la caja sabe lo cobrado.
  const comoVa = usarComoVa(caja.data?.abierta != null && caja.data.puedoLlevarla);

  if (caja.isLoading || caja.data === undefined) {
    return caja.error === null ? <Cargando que="la caja" /> : <ErrorDeLaCaja />;
  }
  const c = caja.data;
  const abierta = c.abierta;
  if (cerrada !== null) {
    return <ElResultado cerrada={cerrada} alAcabar={alAcabar} />;
  }
  if (abierta === null) {
    return (
      <AvisoDeLaCaja
        titulo="La caja no está abierta"
        frase="No hay nada que cerrar en este cajón."
        alVolver={alAcabar}
      />
    );
  }

  // Escrito mal, -1: no deja seguir.
  const contado = elTotalDe(loContado) ?? -1;
  const propuesto = loQueSeProponeParaManana({
    fondoDeSiempre: c.ajustes.fondoDeSiempre,
    loDeLaUltimaVez: abierta.fondo,
    contado: Math.max(0, contado),
  });
  const paraManana = manana === null ? propuesto : (deEurosACentimos(manana) ?? -1);

  /**
   * **Cerrar sin internet** (0157): con lo que sabe la caja, el mismo resultado que daría Estook. El
   * cierre sube al volver y espera a lo que los comanderos cobraron a través de la caja.
   */
  async function cerrarSinInternet(): Promise<void> {
    if (abierta === null) return;
    const x = comoVa.data;
    if (!c.puedoLlevarla) {
      setSinInternetNo(
        segunLoQueFalla(
          'Sin internet, la caja la cierra quien la lleva: no se puede aprobar con PIN.',
        ),
      );
      return;
    }
    if (x === undefined || x === null) {
      setSinInternetNo(
        segunLoQueFalla('Sin internet y sin saber lo que llevaba la caja: ciérrala cuando vuelva.'),
      );
      return;
    }
    setOcupado(true);
    const enLaCaja = await loCobradoEnLaCaja();
    const deOtros = (enLaCaja?.cobros ?? [])
      .filter((cb) => cb.terminalId !== aparato.terminalId && cb.lo.turnoId === abierta.turnoId)
      .map((cb) => cb.lo.id);
    anadirALaCola({
      id: idNuevo(),
      nombre: 'cerrar_caja',
      entrada: {
        turno_id: abierta.turnoId,
        ...loContadoParaLaApi(loContado),
        datafono: null,
        para_manana: paraManana,
        ...(deOtros.length > 0 ? { con_los_cobros: deOtros } : {}),
      },
      hechoEn: Date.now(),
      quien: { id: yo.personaId, nombre: yo.nombre },
      con: seSubeCon,
      que: `${c.cajon?.nombre ?? 'Caja'} · cerrar caja`,
    });
    setOcupado(false);
    setCerrada({ ...laCajaCerradaSinInternet(x, contado, paraManana), sinInternet: true });
  }

  async function cerrar(pin?: string): Promise<ErrorDeLaApi | null> {
    if (abierta === null) return null;
    setFallo(null);
    setSinInternetNo(null);
    if (estamosSinInternet() && pin === undefined) {
      await cerrarSinInternet();
      return null;
    }
    setOcupado(true);
    const respuesta = await cliente.ejecutar<LaCajaCerrada>('cerrar_caja', {
      turno_id: abierta.turnoId,
      ...loContadoParaLaApi(loContado),
      datafono: null,
      para_manana: paraManana,
      ...(pin === undefined ? {} : { pin_del_encargado: pin }),
    });
    setOcupado(false);
    if (!respuesta.ok && respuesta.error.codigo === 'sin_conexion' && pin === undefined) {
      await cerrarSinInternet();
      return null;
    }
    if (respuesta.ok) {
      setAprobar(false);
      setCerrada(respuesta.datos);
      await recargar();
      return null;
    }
    if (pin === undefined && pideEncargado(respuesta.error)) {
      setAprobar(true);
      return null;
    }
    if (pin === undefined) setFallo(respuesta.error);
    return respuesta.error;
  }

  if (aprobar) {
    return (
      <LoApruebaUnEncargado
        que="Cerrar la caja"
        pide={yo.nombre}
        motivo={`Contados ${eurosConSimbolo(contado)}`}
        alAprobar={(pin) => cerrar(pin)}
        alCancelar={() => {
          setAprobar(false);
        }}
      />
    );
  }

  return (
    <div className="flex flex-col gap-e4">
      <ol className="flex flex-wrap gap-e2" aria-label="Pasos para cerrar la caja">
        {LOS_PASOS.map((nombre, i) => {
          const elPaso = i + 1;
          const como = elPaso === paso ? 'ahora' : elPaso < paso ? 'hecho' : 'falta';
          return (
            <li key={nombre}>
              <button
                type="button"
                disabled={elPaso > paso}
                aria-current={como === 'ahora' ? 'step' : undefined}
                onClick={() => {
                  if (elPaso < paso) setPaso(elPaso as Paso);
                }}
                className={`rounded-redondo px-e3 py-e1 text-secundario font-bold ${
                  como === 'ahora'
                    ? 'bg-naranja text-sobre-naranja'
                    : como === 'hecho'
                      ? 'bg-bien-suave text-bien'
                      : 'bg-superficie text-texto-tenue'
                }`}
              >
                {elPaso} {nombre}
              </button>
            </li>
          );
        })}
      </ol>

      {fallo !== null && <ErrorEnCristiano error={fallo} />}

      {paso === 1 && (
        <>
          <LoOnlineAMedias />
          {abierta.deOtroDia && (
            <p className="rounded-grande bg-atencion-suave p-e3 font-bold text-atencion">
              {laCajaDeOtroDia(abierta.fecha, laHora(abierta.desde))}
              {abierta.dias !== undefined && abierta.dias > 1
                ? ` y lleva ${String(abierta.dias)} días`
                : ''}
              . Se cuenta una vez, todo el cajón; lo cobrado cada día va por separado a su cierre.
            </p>
          )}
          {abierta.deOtroDia && abierta.dias !== undefined && abierta.dias > 1 && (
            // **Cada día, con su cierre automático y lo que generó** (0171; Richi, 8-dic: «al
            // cerrarla dice los días, su cierre automático y lo generado cada día, y pide contar»).
            // Todos los días, también los que no cobraron nada; el último es el de hoy, que se
            // cierra ahora. Una API de antes no da lo de cada día: solo los días.
            <section
              aria-label="Cada día de esta caja"
              className="flex flex-col gap-e2 rounded-grande border border-borde bg-superficie p-e4"
            >
              {losDiasDesde(abierta.fecha, abierta.dias).map((fecha, i, todos) => {
                const delDia = comoVa.data?.dias?.find((d) => d.fecha === fecha);
                const hoy = i === todos.length - 1;
                return (
                  <p key={fecha} className="flex items-start justify-between gap-e3">
                    <span className="flex flex-col">
                      <span className="font-bold first-letter:uppercase">
                        {elDiaDeLaCaja(fecha)}
                        {delDia === undefined || comoVa.data?.dias === undefined
                          ? ''
                          : ` · ${delDia.tickets === 1 ? '1 ticket' : `${String(delDia.tickets)} tickets`}`}
                      </span>
                      <span className="text-secundario text-texto-tenue">
                        {hoy ? 'Hoy: se cierra ahora, con esta caja' : elCierreAutomatico(fecha)}
                      </span>
                    </span>
                    {comoVa.data?.dias !== undefined && (
                      <span className="font-bold tabular-nums">
                        {eurosConSimbolo(delDia?.cobrado ?? 0)}
                      </span>
                    )}
                  </p>
                );
              })}
              <span className="text-secundario font-bold text-texto-suave">
                Ahora cuenta el dinero de la caja: todo el cajón, una vez.
              </span>
            </section>
          )}
          {c.mesasAbiertas > 0 && (
            <p className="rounded-grande bg-info-suave p-e3 font-bold text-info">
              {c.mesasAbiertas === 1
                ? 'Queda 1 mesa abierta'
                : `Quedan ${String(c.mesasAbiertas)} mesas abiertas`}
              : lo que cobren en efectivo irá a la caja de mañana.
            </p>
          )}
          {(c.porTraer ?? []).map((p) => (
            <p
              key={p.nombre}
              className="rounded-grande bg-atencion-suave p-e3 font-bold text-atencion"
            >
              {p.nombre} tiene que traer {eurosConSimbolo(p.importe)}. Si cierras ahora, irán a la
              caja de mañana.
            </p>
          ))}
          <ContarOEscribir
            valor={loContado}
            alCambiar={setLoContado}
            sePuedeEscribir={c.ajustes.contarEscribiendo === true}
          />
          {/* Pegado abajo mientras se cuenta: lo contado y «Seguir», siempre a la vista (23-dic). */}
          <div className="flex flex-wrap items-center justify-between gap-e3 rounded-grande bg-superficie p-e4 md:sticky md:bottom-e3 md:z-10 md:shadow-s3">
            <div className="flex flex-col">
              <span className="text-secundario text-texto-tenue">Contado</span>
              <span className="text-cifra-media font-bold tabular-nums">
                {contado < 0 ? '—' : eurosConSimbolo(contado)}
              </span>
            </div>
            <span className="max-w-[16rem] text-secundario text-texto-tenue">
              {aCiegas
                ? 'Lo que debería haber sale al final.'
                : comoVa.data === undefined || comoVa.data === null
                  ? ''
                  : `Debería haber ${eurosConSimbolo(comoVa.data.deberiaHaber)}.`}
            </span>
            <button
              type="button"
              disabled={contado < 0}
              onClick={() => {
                setPaso(2);
              }}
              className="min-h-toque-cocina rounded-grande bg-naranja px-e6 text-seccion font-bold text-sobre-naranja disabled:opacity-50"
            >
              Seguir
            </button>
          </div>
        </>
      )}

      {paso === 2 && (
        <div className="flex max-w-[30rem] flex-col gap-e3">
          <div>
            <h2 className="text-pantalla font-bold">Fondo para mañana</h2>
            <p className="text-texto-suave">El fondo de siempre. Lo demás lo retiras.</p>
          </div>
          <div className="flex flex-col gap-e3 rounded-grande border border-borde bg-superficie p-e4">
            <label className="flex items-center justify-between gap-e3 rounded-grande border-2 border-borde bg-fondo px-e4 py-e2 focus-within:border-naranja">
              <span className="text-texto-suave">Se queda en el cajón</span>
              <input
                inputMode="decimal"
                value={manana ?? enLaCasilla(propuesto)}
                onChange={(e) => {
                  setManana(e.currentTarget.value);
                }}
                className="w-[9ch] bg-transparent text-right text-cifra-larga font-bold tabular-nums outline-none"
              />
            </label>
            <div className="flex items-baseline justify-between border-t border-borde pt-e3">
              <span className="font-bold">Retiras</span>
              <span className="text-cifra-larga font-bold tabular-nums">
                {paraManana < 0 || paraManana > contado
                  ? '—'
                  : eurosConSimbolo(contado - paraManana)}
              </span>
            </div>
          </div>
          {(paraManana < 0 || paraManana > contado) && (
            <p className="font-bold text-atencion">
              Para mañana no se puede dejar más de lo que has contado ({eurosConSimbolo(contado)}).
            </p>
          )}
          {sinInternetNo !== null && (
            <p className="rounded-grande bg-atencion-suave p-e3 font-bold text-atencion">
              {sinInternetNo}
            </p>
          )}
          <button
            type="button"
            disabled={ocupado || paraManana < 0 || paraManana > contado}
            onClick={() => void cerrar()}
            className="min-h-toque-cocina rounded-grande bg-atencion text-seccion font-bold text-fondo disabled:opacity-50"
          >
            {ocupado ? 'Cerrando…' : 'Cerrar caja y ver el resultado'}
          </button>
        </div>
      )}
    </div>
  );
}

/** **El resultado** (paso 4): la diferencia, con la caja ya cerrada. */
function ElResultado({
  cerrada,
  alAcabar,
}: {
  readonly cerrada: Cerrada;
  readonly alAcabar: () => void;
}) {
  const sinInternet = cerrada.sinInternet === true;
  const { cliente, yo } = usarSesion();
  const [motivo, setMotivo] = useState<MotivoDeLaDiferencia | null>(null);
  const [impreso, setImpreso] = useState<string | null>(null);
  const [fallo, setFallo] = useState<ErrorDeLaApi | null>(null);

  async function explicar(m: MotivoDeLaDiferencia) {
    setFallo(null);
    const r = await cliente.ejecutar('explicar_la_diferencia', {
      turno_id: cerrada.turnoId,
      motivo: m,
    });
    if (r.ok) setMotivo(m);
    else setFallo(r.error);
  }

  async function imprimir() {
    setFallo(null);
    const r = await cliente.ejecutar<{ impreso: boolean }>('imprimir_el_z', {
      turno_id: cerrada.turnoId,
    });
    if (!r.ok) setFallo(r.error);
    else setImpreso(r.datos.impreso ? 'El Z sale por la impresora.' : 'No hay impresora de caja.');
  }

  const tono = (d: number) =>
    comoCuadra(d) === 'cuadra'
      ? 'bg-bien-suave text-bien'
      : comoCuadra(d) === 'poco'
        ? 'bg-atencion-suave text-atencion'
        : 'bg-mal-suave text-mal';

  return (
    <div className="flex flex-col gap-e4">
      <h2 className="text-pantalla font-bold">Caja cerrada</h2>
      <div className="grid grid-cols-1 gap-e3 md:grid-cols-2">
        <section className="flex flex-col gap-e2 rounded-grande border border-borde bg-superficie p-e4">
          <Renglon que="Debería haber" cuanto={cerrada.deberiaHaber} />
          <Renglon que="Has contado" cuanto={cerrada.contado} />
          <p
            className={`flex justify-between rounded-grande p-e3 font-bold ${tono(cerrada.diferencia)}`}
          >
            <span>
              Efectivo ·{' '}
              {cerrada.diferencia === 0 ? 'cuadra' : cerrada.diferencia < 0 ? 'faltan' : 'sobran'}
            </span>
            {cerrada.diferencia !== 0 && (
              <span className="tabular-nums">{enDinero(Math.abs(cerrada.diferencia))}</span>
            )}
          </p>
        </section>
        <section className="flex flex-col gap-e2 rounded-grande border border-borde bg-superficie p-e4">
          <Renglon que="Con tarjeta" cuanto={cerrada.tarjeta} />
          {(cerrada.tarjetaDevuelta ?? 0) > 0 && (
            <Renglon que="Devuelto con tarjeta" cuanto={-(cerrada.tarjetaDevuelta ?? 0)} />
          )}
          {(cerrada.enLaWeb ?? 0) !== 0 && (
            <Renglon que="Pagado en la web" cuanto={cerrada.enLaWeb ?? 0} />
          )}
          {((cerrada.tarjetaDevuelta ?? 0) > 0 || (cerrada.enLaWeb ?? 0) !== 0) && (
            <Renglon que="En el datáfono" cuanto={loQueDiceElDatafono(cerrada)} />
          )}
          {cerrada.bizum > 0 && <Renglon que="Bizum" cuanto={cerrada.bizum} />}
          {cerrada.cheque > 0 && <Renglon que="Cheques, a contar aparte" cuanto={cerrada.cheque} />}
        </section>
      </div>

      {sinInternet && (
        <p className="rounded-grande bg-info-suave p-e3 font-bold text-info">
          Cerrada sin internet. Estook la cierra en cuanto vuelva, con este recuento, después de lo
          cobrado sin internet. El Z, entonces, en Estook › Cierres de caja.
        </p>
      )}
      {cerrada.diferencia !== 0 && !sinInternet && (
        <div className="flex flex-col gap-e2">
          <span className="text-secundario font-bold text-texto-suave">
            ¿Por qué? Si lo sabes (no hace falta)
          </span>
          <div className="flex flex-wrap gap-e2">
            {MOTIVOS_DE_LA_DIFERENCIA.map((m) => (
              <button
                key={m}
                type="button"
                disabled={motivo !== null}
                aria-pressed={motivo === m}
                onClick={() => void explicar(m)}
                className={`min-h-toque rounded-redondo border-2 px-e4 font-bold ${
                  motivo === m ? 'border-naranja bg-naranja-suave' : 'border-borde'
                } disabled:opacity-70`}
              >
                {NOMBRE_DEL_MOTIVO_DE_LA_DIFERENCIA[m]}
              </button>
            ))}
          </div>
        </div>
      )}

      {(cerrada.propinas ?? 0) + (cerrada.propinasAlBote ?? 0) > 0 && (
        <LasPropinas enElCajon={cerrada.propinas ?? 0} alBote={cerrada.propinasAlBote ?? 0} />
      )}

      <LosDescuentos
        {...(cerrada.descuentos === undefined ? {} : { descuentos: cerrada.descuentos })}
      />

      <section className="flex flex-col gap-e2 rounded-grande border border-borde bg-superficie p-e4">
        <Renglon que="Se queda para mañana" cuanto={cerrada.paraManana} />
        <div className="border-t border-borde pt-e2">
          <Renglon que="Retiras" cuanto={cerrada.retiras} fuerte />
        </div>
        {/* Las del cajón salen de lo que se retira; si se retira menos, se quedan en lo de mañana. */}
        {(cerrada.propinas ?? 0) > 0 && (
          <span className="text-secundario text-texto-tenue">
            {cerrada.retiras >= (cerrada.propinas ?? 0)
              ? `De ahí, ${eurosConSimbolo(cerrada.propinas ?? 0)} son las propinas.`
              : `Las propinas (${eurosConSimbolo(cerrada.propinas ?? 0)}) siguen en el cajón: sácalas aparte de lo de mañana.`}
          </span>
        )}
      </section>

      {cerrada.dias !== undefined && cerrada.dias.length > 1 && (
        <section className="flex flex-col gap-e2 rounded-grande border border-borde bg-superficie p-e4">
          <span className="text-secundario font-bold text-texto-suave">Cada día, a su cierre</span>
          {cerrada.dias.map((d) => (
            <p key={d.fecha} className="flex justify-between gap-e3">
              <span className="first-letter:uppercase">
                {elDiaDeLaCaja(d.fecha)} ·{' '}
                {d.tickets === 1 ? '1 ticket' : `${String(d.tickets)} tickets`}
              </span>
              <span className="font-bold tabular-nums">{eurosConSimbolo(d.cobrado)}</span>
            </p>
          ))}
          <span className="text-secundario text-texto-tenue">
            El recuento y la diferencia, en el primer día: es cuando se abrió.
          </span>
        </section>
      )}

      {!sinInternet && (
        <p className="text-secundario text-texto-suave">
          {cerrada.diaCerrado && (cerrada.dias?.length ?? 1) > 1
            ? 'Cada día queda cerrado por separado y ya está en Estook › Cierres de caja.'
            : cerrada.diaCerrado
              ? 'Era la última caja abierta: el día queda cerrado y ya está en Estook › Cierres de caja.'
              : `Sigue abierta ${cerrada.quedanAbiertas.join(', ')}: el día se cierra con ella.`}{' '}
          A nombre de {yo.nombre}. La diferencia no bloquea nada.
        </p>
      )}
      {fallo !== null && <ErrorEnCristiano error={fallo} />}
      {impreso !== null && <p className="font-bold text-bien">{impreso}</p>}
      <div className={`grid grid-cols-1 gap-e3 ${sinInternet ? '' : 'sm:grid-cols-[1fr_2fr]'}`}>
        {!sinInternet && (
          <button
            type="button"
            onClick={() => void imprimir()}
            className="min-h-toque-cocina rounded-grande border-2 border-borde font-bold"
          >
            Imprimir el Z
          </button>
        )}
        <button
          type="button"
          onClick={alAcabar}
          className="min-h-toque-cocina rounded-grande bg-naranja text-seccion font-bold text-sobre-naranja"
        >
          Listo
        </button>
      </div>
    </div>
  );
}

/**
 * **Las propinas del día** (0140; maqueta del 27-nov): cuánto han dejado, solo para que se vea. Las del
 * bote no cuentan en la caja; las del cajón, sí, y se sacan al retirar. El reparto se fue con la 0140.
 */
function LasPropinas({
  enElCajon,
  alBote,
}: {
  readonly enElCajon: number;
  readonly alBote: number;
}) {
  return (
    <section
      aria-label="Las propinas"
      className="flex flex-col gap-e1 rounded-grande border border-atencion bg-atencion-suave p-e4"
    >
      <span className="flex items-baseline justify-between gap-e3">
        <span className="font-bold">Propinas del día</span>
        <span className="text-seccion font-bold tabular-nums text-atencion">
          {eurosConSimbolo(enElCajon + alBote)}
        </span>
      </span>
      {alBote > 0 && (
        <span className="text-secundario text-texto-suave">
          {enElCajon > 0 ? `${eurosConSimbolo(alBote)} fueron` : 'Fueron'} al bote. No cuentan en la
          caja.
        </span>
      )}
      {enElCajon > 0 && (
        <span className="text-secundario text-texto-suave">
          {alBote > 0 ? `${eurosConSimbolo(enElCajon)} están` : 'Están'} en el cajón: sácalas al
          retirar.
        </span>
      )}
    </section>
  );
}

function Renglon({
  que,
  cuanto,
  fuerte = false,
}: {
  readonly que: string;
  readonly cuanto: number;
  readonly fuerte?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-e3">
      <span className={fuerte ? 'font-bold' : 'text-texto-suave'}>{que}</span>
      <span
        className={`shrink-0 whitespace-nowrap font-bold tabular-nums ${fuerte ? 'text-cifra-larga' : ''}`}
      >
        {eurosConSimbolo(cuanto)}
      </span>
    </div>
  );
}

export { Renglon as RenglonDeLaCaja };
