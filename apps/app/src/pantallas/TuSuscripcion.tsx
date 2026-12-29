import { useState, type ReactNode } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  MESES_DE_PAUSA,
  PLANES,
  aQuePasa,
  centimos,
  conSimbolo,
  cuandoEntraElCambio,
  elPrecioPorLocal,
  planPorCodigo,
  plural,
  type CodigoDePlan,
  type Intervalo,
} from '@estook/dominio';
import { Aviso, Boton, Cargando, ErrorEnCristiano, Etiqueta, Tarjeta, clases } from '@estook/ui';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { FalloDeLaApi } from '../datos/FalloDeLaApi.ts';
import { usarCuantoSeCobra } from '../ganchos/usarCuantoSeCobra.ts';
import { usarMiSuscripcion } from '../ganchos/usarMiSuscripcion.ts';
import { ComoFunciona } from '../pago/ComoFunciona.tsx';
import { LoQueSeCobraHoy } from '../pago/CuantoSeCobra.tsx';
import { conSuOferta, loQueLeQuedaDeSuOferta } from '../pago/susOfertas.ts';
import {
  elPlanEntero,
  losQueSeContratan,
  type LoPedido,
  type MiSuscripcion,
} from '../pago/contrato.ts';
import { elDia, elDiaCorto, elDiaTrasLaVispera, laVispera } from '../pago/elDia.ts';
import { EnGestion } from '../pago/EnGestion.tsx';
import { TusRestaurantes } from '../pago/TusRestaurantes.tsx';
import '../centro/centro.css';
import { usarSesion } from '../sesion/Sesion.tsx';

/**
 * Ajustes → Suscripción (entrega E2 · decisión 0048).
 *
 * «Que la vea desde ahí, todos los datos: cuánto queda, renovación, cancelación»
 * (Richi, 25-sep). Arriba lo que se mira —el plan, lo que se paga y cuándo se
 * renueva—; debajo lo que se hace: la tarjeta y las facturas (en el portal de
 * Stripe), cambiar de plan y cancelar. El porqué, plegado en «Cómo funciona».
 */

const COMO_SE_LLAMA: Record<
  MiSuscripcion['como'],
  { texto: string; tono: 'bien' | 'info' | 'mal' | 'atencion' }
> = {
  al_dia: { texto: 'Al día', tono: 'bien' },
  prueba: { texto: 'En prueba', tono: 'info' },
  impago: { texto: 'Cobro fallido', tono: 'mal' },
  solo_lectura: { texto: 'Solo lectura', tono: 'atencion' },
  sin_pagar: { texto: 'Sin plan', tono: 'atencion' },
};

export function TuSuscripcion() {
  const { cliente, refrescar } = usarSesion();
  const cache = useQueryClient();
  const suya = usarMiSuscripcion();
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [cambiando, setCambiando] = useState(false);
  const [cancelando, setCancelando] = useState(false);
  const [volviendo, setVolviendo] = useState(false);
  /** De Gestión, viendo qué cambia con Pro (0232). */
  const [pasando, setPasando] = useState(false);

  const ir = useMutation({
    mutationFn: async () => {
      const respuesta = await cliente.ejecutar<{ url: string }>('abrir_el_portal', {});
      if (!respuesta.ok) throw new FalloDeLaApi(respuesta.error);
      return respuesta.datos.url;
    },
    onSuccess: (url) => {
      window.location.assign(url);
    },
    onError: (fallo: FalloDeLaApi) => {
      setError(fallo.error);
    },
  });

  const hacer = useMutation({
    mutationFn: async ({
      nombre,
      entrada,
    }: {
      nombre: string;
      entrada: Record<string, unknown>;
    }) => {
      const respuesta = await cliente.ejecutar(nombre, entrada);
      if (!respuesta.ok) throw new FalloDeLaApi(respuesta.error);
    },
    onSuccess: async () => {
      setError(null);
      setCambiando(false);
      setCancelando(false);
      setVolviendo(false);
      setPasando(false);
      // Con otro plan cambian las apps, el Panel y lo que se ve: se vuelve a leer todo.
      await refrescar();
      await cache.invalidateQueries();
    },
    onError: (fallo: FalloDeLaApi) => {
      setError(fallo.error);
    },
  });

  if (suya.isLoading) {
    return (
      <Tarjeta titulo="Tu suscripción">
        <Cargando que="tu suscripción" lineas={3} />
      </Tarjeta>
    );
  }
  if (suya.error !== null || suya.data === undefined) {
    return (
      <Tarjeta titulo="Tu suscripción">
        {suya.error !== null ? (
          <ErrorEnCristiano error={suya.error.error} />
        ) : (
          <p className="text-secundario text-texto-suave">No se ha podido leerla.</p>
        )}
      </Tarjeta>
    );
  }

  const s = suya.data;
  const pide = s.pide ?? null;
  const suOferta = loQueLeQuedaDeSuOferta(s);
  const cada = s.intervalo === 'ano' ? 'al año' : 'al mes';
  // En Pausa también es solo lectura, pero no se debe nada: es lo que se paga.
  const debe = s.como === 'impago' || (s.como === 'solo_lectura' && s.plan !== 'pausa');
  const etiqueta = s.deLaCasa
    ? { texto: 'De la casa', tono: 'info' as const }
    : s.plan === 'pausa' && s.como === 'solo_lectura'
      ? { texto: 'En Pausa', tono: 'info' as const }
      : s.cancelaAlAcabar && s.como !== 'solo_lectura'
        ? { texto: 'Cancelada', tono: 'atencion' as const }
        : COMO_SE_LLAMA[s.como];

  /** Lo pedido, un cobro que falla, la Pausa: lo mismo en todos los planes. */
  const avisos = (
    <>
      {pide !== null && pide.soloPorCerrar !== true && !cambiando && !cancelando && (
        <LoQueHaPedido
          s={s}
          pide={pide}
          ocupado={hacer.isPending}
          alQuitar={() => {
            hacer.mutate({ nombre: 'quitar_el_cambio_pedido', entrada: {} });
          }}
        />
      )}
      {s.como === 'impago' && (
        <Aviso
          tono="mal"
          titulo={`No hemos podido cobrar. Te ${s.diasQuedan === 1 ? 'queda 1 día' : `quedan ${String(s.diasQuedan ?? 0)} días`}.`}
        >
          Cambia la tarjeta o paga desde «Tarjeta y facturas». Después la cuenta pasa a solo
          lectura; no se pierde nada.
        </Aviso>
      )}
      {s.pausa !== null && s.conStripe && !volviendo && (
        <EnPausa
          pausa={s.pausa}
          alVolver={() => {
            setError(null);
            setCambiando(false);
            setVolviendo(true);
          }}
        />
      )}
      {s.pausa !== null && volviendo && (
        <ConfirmarElCambio
          titulo={`¿Volver a ${planPorCodigo(s.pausa.vuelveA)?.nombre ?? 'tu plan'}?`}
          boton="Sí, volver"
          plan={s.pausa.vuelveA}
          intervalo={s.pausa.vuelveAIntervalo}
          tarjeta={s.tarjeta}
          ocupado={hacer.isPending}
          alConfirmar={(momento) => {
            if (s.pausa === null) return;
            hacer.mutate({
              nombre: 'cambiar_de_plan',
              entrada: {
                plan: s.pausa.vuelveA,
                intervalo: s.pausa.vuelveAIntervalo,
                momento,
              },
            });
          }}
          alDejarlo={() => {
            setVolviendo(false);
          }}
        />
      )}
      {s.como === 'solo_lectura' && s.plan !== 'pausa' && (
        <Aviso tono="atencion" titulo="Tu cuenta está en solo lectura">
          Paga desde «Tarjeta y facturas» y vuelve todo como estaba. No se ha perdido nada.
        </Aviso>
      )}
    </>
  );
  /** Los restaurantes de la cuenta, con cerrar uno y volver a abrirlo (0234). */
  const restaurantes = (
    <TusRestaurantes
      s={s}
      ocupado={hacer.isPending}
      error={error}
      alEmpezar={() => {
        setError(null);
        setCancelando(false);
        setCambiando(false);
      }}
      alHacer={(nombre, entrada, alAcabar) => {
        setError(null);
        hacer.mutate({ nombre, entrada }, { onSuccess: alAcabar });
      }}
      alCancelarTodo={() => {
        setCancelando(true);
        setCambiando(false);
      }}
    />
  );
  /** Cancelar, preguntado, y seguir si ya estaba cancelada. */
  const alCancelar = (
    <>
      {cancelando && (
        <Aviso
          tono="atencion"
          titulo={s.como === 'prueba' ? '¿Cancelar la prueba?' : '¿Cancelar la suscripción?'}
          accion={
            <div className="flex flex-wrap gap-e2">
              <Boton
                tono="peligro"
                cargando={hacer.isPending}
                textoCargando="Cancelando"
                onClick={() => {
                  hacer.mutate({ nombre: 'cancelar_la_suscripcion', entrada: {} });
                }}
              >
                Sí, cancelar
              </Boton>
              <Boton
                tono="texto"
                onClick={() => {
                  setCancelando(false);
                }}
              >
                No
              </Boton>
            </div>
          }
        >
          {s.como === 'prueba'
            ? `Sigue hasta el ${s.pruebaHasta === null ? 'final de la prueba' : elDia(s.pruebaHasta)} y no se te cobra nada.`
            : `Sigues con todo hasta el ${s.periodoHasta === null ? 'final de lo pagado' : elDia(s.periodoHasta)}, y no se te cobra nada más. Lo pagado no se devuelve. Después queda en solo lectura, con tus datos.`}
          {pide === null
            ? ''
            : pide.soloPorCerrar === true
              ? ' Ese día acaban todos tus restaurantes: ya no se cierra uno por su cuenta.'
              : ' El cambio que tenías pedido se queda sin efecto.'}
        </Aviso>
      )}

      {s.conStripe && s.cancelaAlAcabar && (
        <div>
          <Boton
            tono="secundario"
            cargando={hacer.isPending}
            textoCargando="Reanudando"
            onClick={() => {
              hacer.mutate({ nombre: 'reanudar_la_suscripcion', entrada: {} });
            }}
          >
            Seguir con la suscripción
          </Boton>
        </div>
      )}
    </>
  );

  if (s.plan === 'gestion' && s.conStripe && !s.deLaCasa) {
    return (
      <EnGestion
        s={s}
        pasando={pasando}
        ocupado={hacer.isPending}
        abriendo={ir.isPending}
        error={error}
        cancelando={cancelando}
        avisos={
          <>
            {avisos}
            {alCancelar}
            {cambiando && (
              <ConfirmarElCambio
                titulo={
                  s.intervalo === 'ano' ? '¿Pagar cada mes?' : '¿Pagar cada año? Un mes gratis'
                }
                boton="Sí, cambiar"
                plan="gestion"
                intervalo={s.intervalo === 'ano' ? 'mes' : 'ano'}
                tarjeta={s.tarjeta}
                ocupado={hacer.isPending}
                alConfirmar={(momento) => {
                  hacer.mutate({
                    nombre: 'cambiar_de_plan',
                    entrada: {
                      plan: 'gestion',
                      intervalo: s.intervalo === 'ano' ? 'mes' : 'ano',
                      momento,
                    },
                  });
                }}
                alDejarlo={() => {
                  setCambiando(false);
                }}
              />
            )}
          </>
        }
        restaurantes={restaurantes}
        cambiandoCada={cambiando}
        alAbrirRecibos={() => {
          setError(null);
          ir.mutate();
        }}
        alCancelar={() => {
          setError(null);
          setCancelando(true);
          setCambiando(false);
        }}
        alCambiarCada={() => {
          setError(null);
          setCambiando(true);
          setCancelando(false);
        }}
        alVerPro={(ver) => {
          setError(null);
          setPasando(ver);
        }}
        alPasar={(momento, factura) => {
          setError(null);
          hacer.mutate({
            nombre: 'cambiar_de_plan',
            entrada: {
              plan: 'pro',
              intervalo: s.intervalo ?? 'mes',
              momento,
              ...(factura === null ? {} : { factura }),
            },
          });
        }}
      />
    );
  }

  return (
    <div className="cc">
      <section className="cc-tarjeta rs-plan" aria-label="Tu suscripción">
        {/* ── Lo que se mira ── */}
        <h2 className="sr-only">Tu suscripción</h2>
        <div className="arriba">
          <p className="de">
            {s.deLaCasa ? 'Estook' : s.plan === null ? 'Sin plan' : elPlanEntero(s.plan)} ·{' '}
            {plural(s.locales, 'restaurante', 'restaurantes')}
          </p>
          <Etiqueta tono={etiqueta.tono}>{etiqueta.texto}</Etiqueta>
        </div>
        {!s.deLaCasa && (
          <>
            {s.cuota !== null && (
              <p className="cuanto">
                {conSimbolo(centimos(s.suOferta?.cuota ?? s.cuota))} + IVA <span>{cada}</span>
              </p>
            )}
            {suOferta !== null && <p className="viene">{suOferta}</p>}
            <LoQueViene s={s} />
            {s.tarjeta !== null && <p className="viene">Con tu {s.tarjeta}</p>}
          </>
        )}

        <div className="debajo">
          {s.deLaCasa ? (
            <p className="text-secundario text-texto-suave">
              Esta cuenta es de la casa: no se cobra, y tiene todo abierto.
            </p>
          ) : (
            <>
              {avisos}

              {/* ── Lo que se hace ── */}
              {s.conStripe && (
                <div className="flex flex-wrap gap-e2">
                  <Boton
                    tono={debe ? 'principal' : 'secundario'}
                    cargando={ir.isPending}
                    textoCargando="Abriendo"
                    onClick={() => {
                      setError(null);
                      ir.mutate();
                    }}
                  >
                    {debe ? 'Pagar ahora' : 'Tarjeta y facturas'}
                  </Boton>
                  {!cambiando && (
                    <Boton
                      tono="secundario"
                      onClick={() => {
                        setError(null);
                        setCambiando(true);
                        setCancelando(false);
                        setVolviendo(false);
                      }}
                    >
                      Cambiar de plan
                    </Boton>
                  )}
                </div>
              )}

              {cambiando && (
                <CambiarDePlan
                  s={s}
                  ocupado={hacer.isPending}
                  alElegir={(nuevo, intervalo, momento) => {
                    hacer.mutate({
                      nombre: 'cambiar_de_plan',
                      entrada: { plan: nuevo, intervalo, momento },
                    });
                  }}
                  alCerrar={() => {
                    setCambiando(false);
                  }}
                />
              )}

              {s.conStripe && !s.cancelaAlAcabar && !cancelando && (
                <div>
                  <Boton
                    tono="texto"
                    onClick={() => {
                      setCancelando(true);
                      setCambiando(false);
                    }}
                  >
                    Cancelar la suscripción
                  </Boton>
                </div>
              )}

              {alCancelar}
            </>
          )}
          {error !== null && <ErrorEnCristiano error={error} />}
        </div>
      </section>

      {restaurantes}

      {!s.deLaCasa && <ComoFunciona diasDePrueba={s.como === 'prueba' ? null : s.diasDePrueba} />}
    </div>
  );
}

/** Lo que pasa después: cuándo acaba la prueba, cuándo se renueva o cuándo se cancela. */
function LoQueViene({ s }: { readonly s: MiSuscripcion }) {
  const prueba = s.pruebaHasta === null ? null : elDiaCorto(s.pruebaHasta);
  const periodo = s.periodoHasta === null ? null : elDiaCorto(s.periodoHasta);
  const cuota = s.suOferta?.cuota ?? s.cuota;
  const cuanto = cuota === null ? null : conSimbolo(centimos(cuota));
  const pide = s.pide ?? null;
  let texto: ReactNode = null;
  if (s.como === 'prueba' && prueba !== null) {
    texto = s.cancelaAlAcabar
      ? `Tu prueba acaba el ${prueba} y no se cobrará nada.`
      : `Tu prueba acaba el ${prueba}. Ese día se cobran ${cuanto ?? 'la cuota'}.`;
  } else if (s.periodoHasta !== null && periodo !== null) {
    texto = s.cancelaAlAcabar
      ? `Se cancela el ${periodo}: hasta entonces, todo igual.`
      : pide === null
        ? `Se renueva el ${periodo}.`
        : pide.soloPorCerrar === true && pide.cuota !== null
          ? loQueSePagaraAlCerrar(pide, conSuOferta(s, pide, pide.cuota))
          : `Pagado hasta el ${periodo}.`;
  }
  if (texto === null) return null;
  return <p className="viene">{texto}</p>;
}

/** «Pagado hasta el 14 de enero. Desde el 15, 262,20 € + IVA al mes por 4 restaurantes.» */
function loQueSePagaraAlCerrar(pide: LoPedido, cuota: number): ReactNode {
  return (
    <>
      Pagado hasta el {laVispera(pide.el)}. Desde el {elDiaTrasLaVispera(pide.el)},{' '}
      <strong>
        {conSimbolo(centimos(cuota))} + IVA {pide.intervalo === 'ano' ? 'al año' : 'al mes'}
      </strong>{' '}
      por {plural(pide.locales, 'restaurante', 'restaurantes')}.
    </>
  );
}

/** Lo pedido para cuando acabe lo pagado (0227): qué día, a qué, cuánto, y quitarlo. */
function LoQueHaPedido({
  s,
  pide,
  ocupado,
  alQuitar,
}: {
  readonly s: MiSuscripcion;
  readonly pide: LoPedido;
  readonly ocupado: boolean;
  readonly alQuitar: () => void;
}) {
  const deHoy = {
    plan: s.plan ?? pide.plan,
    intervalo: s.intervalo ?? pide.intervalo,
    locales: s.locales,
  };
  const que = pide.plan === 'pausa' ? 'empieza tu Pausa' : `pasas a ${aQuePasa(deHoy, pide)}`;
  return (
    <Aviso
      tono="info"
      titulo={`El ${elDia(pide.el)} ${que}`}
      accion={
        <Boton tono="secundario" cargando={ocupado} textoCargando="Quitando" onClick={alQuitar}>
          {pide.plan === 'pausa' ? 'Quitar la Pausa' : 'Quitar el cambio'}
        </Boton>
      }
    >
      Hasta ese día sigues con todo lo de ahora.
      {pide.cuota === null
        ? ''
        : ` Después, ${conSimbolo(centimos(conSuOferta(s, pide, pide.cuota)))} + IVA ${pide.intervalo === 'ano' ? 'al año' : 'al mes'}.`}
    </Aviso>
  );
}

/** En Pausa (0135): desde cuándo, cuándo vuelve sola y el botón para volver ya. */
function EnPausa({
  pausa,
  alVolver,
}: {
  readonly pausa: NonNullable<MiSuscripcion['pausa']>;
  readonly alVolver: () => void;
}) {
  const vuelveA = planPorCodigo(pausa.vuelveA)?.nombre ?? 'tu plan';
  return (
    <Aviso
      tono="info"
      titulo={`En Pausa desde el ${elDia(pausa.desde)}`}
      accion={
        <Boton tono="principal" onClick={alVolver}>
          Volver a {vuelveA}
        </Boton>
      }
    >
      Tus datos, guardados en solo lectura. Vuelves cuando quieras, y antes ves lo que se cobra; si
      no, el {elDia(pausa.vuelveSola)} vuelves solo a {vuelveA}.
    </Aviso>
  );
}

/**
 * Lo último antes de cambiar: a qué se cambia, **cuánto se cobra hoy** con la cifra de Stripe (0223), qué
 * día entra y cuánto se paga después (0227).
 */
function ConfirmarElCambio({
  titulo,
  boton,
  plan,
  intervalo,
  tarjeta,
  ocupado,
  alConfirmar,
  alDejarlo,
  otra,
  children,
}: {
  readonly titulo: string;
  readonly boton: string;
  readonly plan: CodigoDePlan;
  readonly intervalo: Intervalo;
  readonly tarjeta: string | null;
  readonly ocupado: boolean;
  readonly alConfirmar: (momento: number) => void;
  readonly alDejarlo: () => void;
  /** Otra manera de hacerlo, al lado del botón. */
  readonly otra?: ReactNode;
  readonly children?: ReactNode;
}) {
  const costaria = usarCuantoSeCobra({ que: 'plan', plan, intervalo });
  const momento = costaria.data?.momento;
  return (
    <Aviso
      tono="atencion"
      titulo={titulo}
      accion={
        <div className="flex flex-wrap gap-e2">
          <Boton
            tono="principal"
            disabled={momento === undefined}
            cargando={ocupado}
            textoCargando="Cambiando"
            onClick={() => {
              if (momento !== undefined) alConfirmar(momento);
            }}
          >
            {boton}
          </Boton>
          {otra}
          <Boton tono="texto" disabled={ocupado} onClick={alDejarlo}>
            No
          </Boton>
        </div>
      }
    >
      {children}
      <LoQueSeCobraHoy de={costaria} tarjeta={tarjeta} />
    </Aviso>
  );
}

/**
 * Los planes a los que se puede cambiar, con el precio por los locales (desde tres, el de grupo).
 * Los que llegan pronto se ven, pero no se eligen (0160).
 */
function CambiarDePlan({
  s,
  ocupado,
  alElegir,
  alCerrar,
}: {
  readonly s: MiSuscripcion;
  readonly ocupado: boolean;
  readonly alElegir: (plan: CodigoDePlan, intervalo: Intervalo, momento: number) => void;
  readonly alCerrar: () => void;
}) {
  const [intervalo, setIntervalo] = useState<Intervalo>(s.intervalo ?? 'mes');
  const [elegido, setElegido] = useState<{ plan: CodigoDePlan; intervalo: Intervalo } | null>(null);
  // Los que ya paga, y nunca menos de los que hay: los mismos con los que cambia el servidor.
  const locales = Math.max(1, s.localesActivos, s.locales);
  const opciones = PLANES;
  const pausa = planPorCodigo('pausa');
  const seContratan = losQueSeContratan(s);

  if (elegido !== null) {
    const pausando = elegido.plan === 'pausa' && pausa !== undefined;
    // Un plan mayor al mes, pagando al año, espera a que acabe el año. Quien no quiera esperar sube hoy
    // dentro de su año (0227).
    const subeEnSuAno =
      s.plan !== null &&
      s.plan !== elegido.plan &&
      s.intervalo === 'ano' &&
      elegido.intervalo === 'mes' &&
      cuandoEntraElCambio(
        { plan: s.plan, intervalo: 'ano', locales },
        { plan: elegido.plan, intervalo: 'ano', locales },
        s.como === 'prueba',
      ) === 'hoy';
    return (
      <ConfirmarElCambio
        titulo={
          pausando
            ? '¿Pausar tu cuenta?'
            : `¿Cambiar a ${planPorCodigo(elegido.plan)?.nombre ?? 'ese plan'}, ${elegido.intervalo === 'ano' ? 'cada año' : 'cada mes'}?`
        }
        boton={pausando ? 'Sí, pausar' : 'Sí, cambiar'}
        plan={elegido.plan}
        intervalo={elegido.intervalo}
        tarjeta={s.tarjeta}
        ocupado={ocupado}
        alConfirmar={(momento) => {
          alElegir(elegido.plan, elegido.intervalo, momento);
        }}
        alDejarlo={() => {
          setElegido(null);
        }}
        otra={
          subeEnSuAno && s.como !== 'prueba' ? (
            <Boton
              tono="secundario"
              disabled={ocupado}
              onClick={() => {
                setElegido({ plan: elegido.plan, intervalo: 'ano' });
              }}
            >
              Subir hoy, pagando al año
            </Boton>
          ) : null
        }
      >
        {pausando && (
          <span className="mb-e2 block">
            Tus datos, en solo lectura, por{' '}
            {conSimbolo(centimos(elPrecioPorLocal(pausa.alMesPorLocal, locales) * locales))} + IVA
            al mes. Hasta {MESES_DE_PAUSA} meses, una vez al año; vuelves cuando quieras.
          </span>
        )}
        {elegido.plan === 'gestion' && (
          // Lo que se deja de tener, dicho antes (0232).
          <span className="mb-e2 block">
            Gestión no lleva Estook TPV, cocina, caja ni los informes de lo que vende cada plato: el
            total del día lo pones tú. Tus tickets y facturas ya emitidos se siguen viendo y
            descargando en Cuentas.
          </span>
        )}
        {(pausando || elegido.plan === 'gestion') && (s.plan === 'pro' || s.plan === 'pay') && (
          // Lo pagado acaba a la hora a la que se contrató, también en pleno servicio (0232).
          <span className="mb-e2 block">
            El día del cambio, Estook TPV sigue hasta que acabe el servicio. Si tienes reservas para
            después, apúntalas antes: ya no se ven.
          </span>
        )}
      </ConfirmarElCambio>
    );
  }

  return (
    <div className="flex flex-col gap-e3 rounded-grande border border-borde p-e3">
      <div
        role="tablist"
        aria-label="Cada cuánto"
        className="grid grid-cols-2 gap-e1 rounded-medio bg-borde/40 p-e1"
      >
        {(['mes', 'ano'] as const).map((valor) => (
          <button
            key={valor}
            type="button"
            role="tab"
            aria-selected={intervalo === valor}
            onClick={() => {
              setIntervalo(valor);
            }}
            className={clases(
              'min-h-toque rounded-medio px-e2 text-secundario',
              intervalo === valor
                ? 'bg-superficie font-medium text-texto shadow-s1'
                : 'text-texto-suave',
            )}
          >
            {valor === 'mes' ? 'Cada mes' : 'Cada año · 1 mes gratis'}
          </button>
        ))}
      </div>
      <ul className="flex flex-col divide-y divide-borde">
        {opciones.map((p) => {
          const soloMensual = p.alAnoPorLocal === null;
          const normal =
            intervalo === 'ano' && p.alAnoPorLocal !== null ? p.alAnoPorLocal : p.alMesPorLocal;
          const cadaUno = elPrecioPorLocal(normal, locales);
          const esElSuyo =
            s.plan === p.codigo && (s.intervalo ?? 'mes') === (soloMensual ? 'mes' : intervalo);
          const pronto =
            p.codigo !== 'pausa' && s.plan !== p.codigo && !seContratan.includes(p.codigo);
          const esLaPausa = p.codigo === 'pausa';
          const loHaPedido =
            s.pide?.plan === p.codigo && s.pide.intervalo === (soloMensual ? 'mes' : intervalo);
          const noSePuede = esLaPausa && !esElSuyo ? s.noPuedePausar : null;
          return (
            <li key={p.codigo} className="flex items-center justify-between gap-e3 py-e2">
              <span className="min-w-0">
                <span className="block font-medium">{p.nombre}</span>
                <span className="block text-secundario text-texto-suave">
                  {conSimbolo(
                    centimos(
                      conSuOferta(
                        s,
                        { plan: p.codigo, intervalo: soloMensual ? 'mes' : intervalo },
                        cadaUno * locales,
                      ),
                    ),
                  )}{' '}
                  + IVA {intervalo === 'ano' && !soloMensual ? 'al año' : 'al mes'}
                  {esLaPausa ? ' · solo lectura' : ''}
                </span>
                {noSePuede !== null && (
                  <span className="mt-e1 block text-etiqueta text-texto-suave">{noSePuede}</span>
                )}
              </span>
              {esElSuyo ? (
                <Etiqueta tono="neutro">El tuyo</Etiqueta>
              ) : loHaPedido ? (
                <Etiqueta tono="info">Pedido</Etiqueta>
              ) : pronto ? (
                <Etiqueta tono="info">Próximamente</Etiqueta>
              ) : (
                <Boton
                  tono="secundario"
                  disabled={ocupado || noSePuede !== null}
                  onClick={() => {
                    setElegido({ plan: p.codigo, intervalo: soloMensual ? 'mes' : intervalo });
                  }}
                >
                  {esLaPausa ? 'Pausar' : 'Cambiar'}
                </Boton>
              )}
            </li>
          );
        })}
      </ul>
      <p className="text-etiqueta text-texto-suave">
        Más IVA. Antes de confirmar te decimos cuánto se cobra hoy y qué día entra el cambio.
      </p>
      <div>
        <Boton tono="texto" onClick={alCerrar}>
          Dejarlo como está
        </Boton>
      </div>
    </div>
  );
}
