import { useState, type ReactNode } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  aQuePasa,
  centimos,
  conSimbolo,
  elPrecioPorLocal,
  MESES_DE_PAUSA,
  planPorCodigo,
  plural,
} from '@estook/dominio';
import { IconoAtencion } from '@estook/iconos';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { Aviso, Boton, ErrorEnCristiano } from '@estook/ui';
import { FalloDeLaApi } from '../datos/FalloDeLaApi.ts';
import { usarLoDeFogonEsteMes } from '../ganchos/usarLoDeFogonEsteMes.ts';
import { usarMiSuscripcion } from '../ganchos/usarMiSuscripcion.ts';
import { CambiarDePlan, ConfirmarElCambio, type ElCambio } from '../pago/CambiarDePlan.tsx';
import { ComoFunciona } from '../pago/ComoFunciona.tsx';
import {
  elPlanEntero,
  losQueSeContratan,
  masIva,
  type LoPedido,
  type MiSuscripcion,
} from '../pago/contrato.ts';
import { elDia } from '../pago/elDia.ts';
import { FogonEsteMes } from '../pago/FogonEsteMes.tsx';
import { LoQueViene } from '../pago/LoQueViene.tsx';
import { PasarAPro } from '../pago/PasarAPro.tsx';
import { conSuOferta, loQueLeQuedaDeSuOferta } from '../pago/susOfertas.ts';
import { TusRestaurantes } from '../pago/TusRestaurantes.tsx';
import type { Ajuste } from '../pantallas/lasSeccionesDeAjustes.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import { usarLaHojaAbierta } from '../ganchos/usarLaHojaAbierta.ts';
import { Filas, type DeLaSeccion } from './Filas.tsx';
import { HojaDelAjuste } from './HojaDelAjuste.tsx';
import { AlPie, Banda, FilasEnHueso } from './piezas.tsx';
import '../centro/centro.css';
import '../pago/planes.css';

/**
 * **Ajustes › Plan y locales** (0048; con su fila y su hoja por ajuste desde la 0272).
 *
 * «Que la vea desde ahí, todos los datos: cuánto queda, renovación, cancelación» (Richi, 25-sep). Arriba, la
 * tarjeta con lo que se mira: el plan, lo que se paga y cuándo se renueva. Debajo, lo que se hace.
 */

const COMO_SE_LLAMA: Record<MiSuscripcion['como'], string> = {
  al_dia: 'Al día',
  prueba: 'En prueba',
  impago: 'Cobro fallido',
  solo_lectura: 'Solo lectura',
  sin_pagar: 'Sin plan',
};

export function Suscripcion({ ajustes, sabe }: DeLaSeccion) {
  const { cliente, refrescar } = usarSesion();
  const cache = useQueryClient();
  const navegar = useNavigate();
  const suya = usarMiSuscripcion();
  const fogon = usarLoDeFogonEsteMes(ajustes.some((a) => a.id === 'fogon-este-mes'));
  const { abierto, cerrar } = usarLaHojaAbierta('suscripcion', ajustes);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  /** A qué se cambia, ya elegido y sin confirmar. */
  const [cambio, setCambio] = useState<ElCambio | null>(null);
  /** De Gestión, viendo qué cambia con Pro (0232). */
  const [pasando, setPasando] = useState(false);

  const alPortal = useMutation({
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
      setCambio(null);
      setPasando(false);
      // Con otro plan cambian las apps, el Panel y lo que se ve: se vuelve a leer todo.
      await refrescar();
      await cache.invalidateQueries();
    },
    onError: (fallo: FalloDeLaApi) => {
      setError(fallo.error);
    },
  });

  if (suya.isLoading) return <FilasEnHueso que="tu suscripción" />;
  if (suya.data === undefined) {
    return suya.error === null ? null : <ErrorEnCristiano error={suya.error.error} />;
  }

  const s = suya.data;
  const pide = s.pide ?? null;
  const deGestion = s.plan === 'gestion' && s.conStripe && !s.deLaCasa;
  // En Pausa también es solo lectura, pero no se debe nada: es lo que se paga.
  const debe = s.como === 'impago' || (s.como === 'solo_lectura' && s.plan !== 'pausa');
  const ir = (ancla: string) => {
    setError(null);
    void navegar(`/ajustes/suscripcion#${ancla}`);
  };
  const cerrarLaHoja = () => {
    setError(null);
    setCambio(null);
    cerrar();
  };
  const pagar = () => {
    setError(null);
    alPortal.mutate();
  };

  if (pasando) {
    return (
      <PasarAPro
        s={s}
        ocupado={hacer.isPending}
        error={error}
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
        alVolver={() => {
          setError(null);
          setPasando(false);
        }}
      />
    );
  }

  const suyos = ajustes.filter((a) => leToca(a.id, s, fogon !== null));
  const suHoja = suyos.find((a) => a.id === abierto?.id);
  const abiertos = (s.restaurantes ?? []).filter((r) => r.como !== 'cerrado').length;
  const pausa = planPorCodigo('pausa');
  const errorFuera = suHoja === undefined ? error : null;

  return (
    <>
      {debe && (
        <Banda
          icono={IconoAtencion}
          tono="mal"
          accion={
            <Boton
              tono="principal"
              tamano="s"
              cargando={alPortal.isPending}
              textoCargando="Abriendo"
              onClick={pagar}
            >
              Pagar ahora
            </Boton>
          }
        >
          {s.como === 'impago' ? (
            <>
              <b>No hemos podido cobrar tu cuota.</b> Te{' '}
              {s.diasQuedan === 1 ? 'queda 1 día' : `quedan ${String(s.diasQuedan ?? 0)} días`}:
              cambia la tarjeta o paga. Después la cuenta pasa a solo lectura; no se pierde nada.
            </>
          ) : (
            <>
              <b>Tu cuenta está en solo lectura.</b> Paga y vuelve todo como estaba. No se ha
              perdido nada.
            </>
          )}
        </Banda>
      )}

      <LaTarjetaDelPlan s={s}>
        {s.conStripe && !s.deLaCasa && (
          <>
            {s.pausa !== null ? (
              <button
                type="button"
                className="aj-naranja"
                onClick={() => {
                  if (s.pausa === null) return;
                  setCambio({
                    plan: s.pausa.vuelveA,
                    intervalo: s.pausa.vuelveAIntervalo,
                    vuelve: true,
                  });
                  ir('suscripcion');
                }}
              >
                Volver a {planPorCodigo(s.pausa.vuelveA)?.nombre ?? 'tu plan'}
              </button>
            ) : (
              <>
                {s.cancelaAlAcabar && (
                  <button
                    type="button"
                    className="aj-naranja"
                    disabled={hacer.isPending}
                    onClick={() => {
                      hacer.mutate({ nombre: 'reanudar_la_suscripcion', entrada: {} });
                    }}
                  >
                    Seguir con la suscripción
                  </button>
                )}
                <button
                  type="button"
                  className={s.cancelaAlAcabar || debe ? 'aj-hueco' : 'aj-naranja'}
                  onClick={() => {
                    setCambio(null);
                    ir('suscripcion');
                  }}
                >
                  Cambiar de plan
                </button>
              </>
            )}
          </>
        )}
      </LaTarjetaDelPlan>

      <div className="mb-e4 flex flex-col gap-e3 empty:hidden">
        {errorFuera !== null && <ErrorEnCristiano error={errorFuera} />}
        {pide !== null && pide.soloPorCerrar !== true && (
          <LoQueHaPedido
            s={s}
            pide={pide}
            ocupado={hacer.isPending}
            alQuitar={() => {
              hacer.mutate({ nombre: 'quitar_el_cambio_pedido', entrada: {} });
            }}
          />
        )}
        {s.pausa !== null && s.conStripe && (
          <Aviso tono="info" titulo={`En Pausa desde el ${elDia(s.pausa.desde)}`}>
            Tus datos, guardados en solo lectura. Vuelves cuando quieras, y antes ves lo que se
            cobra; si no, el {elDia(s.pausa.vuelveSola)} vuelves solo a{' '}
            {planPorCodigo(s.pausa.vuelveA)?.nombre ?? 'tu plan'}.
          </Aviso>
        )}
      </div>

      <Filas
        ajustes={suyos.filter((a) => a.id !== 'suscripcion')}
        sabe={sabe}
        rojas={['cancelar']}
        pone={{
          'tarjeta-y-facturas':
            s.tarjeta === null ? 'Tu tarjeta y tus recibos' : `Con tu ${s.tarjeta}`,
          'tus-locales':
            s.restaurantes === null || s.restaurantes === undefined
              ? plural(s.locales, 'restaurante', 'restaurantes')
              : plural(abiertos, 'restaurante abierto', 'restaurantes abiertos'),
          'fogon-este-mes':
            fogon === null
              ? undefined
              : `${String(fogon.fotos.usadas)} de ${String(fogon.fotos.de)} fotos · ${String(fogon.preguntas.usadas)} de ${String(fogon.preguntas.de)} preguntas`,
          pausar:
            pausa === undefined
              ? undefined
              : `${conSimbolo(centimos(elPrecioPorLocal(pausa.alMesPorLocal, Math.max(1, s.locales))))}${masIva(s)} al mes por local, hasta ${String(MESES_DE_PAUSA)} meses`,
          'como-funciona': 'Qué pasa al cambiar, al pausar y al cancelar',
        }}
      />

      {deGestion && losQueSeContratan(s).includes('pro') && !debe && (
        <div className="cc">
          <section className="cc-tarjeta pl-invita" aria-label="Pasar a Pro">
            <div>
              <h2>Pasa a Pro: la gestión y el TPV, juntos</h2>
              <p>
                Cada venta queda en Estook al momento, sus ingredientes se descuentan del almacén y
                ves qué platos te dejan más. Todo lo que ya tienes sigue igual.
              </p>
            </div>
            <button
              type="button"
              className="cc-boton principal"
              onClick={() => {
                setError(null);
                setPasando(true);
              }}
            >
              Ver qué cambia con Pro
            </button>
          </section>
        </div>
      )}

      {suHoja !== undefined && (
        <LaHoja
          ajuste={suHoja}
          s={s}
          cambio={suHoja.id === 'pausar' ? { plan: 'pausa', intervalo: 'mes' } : cambio}
          ocupado={hacer.isPending}
          error={error}
          abriendo={alPortal.isPending}
          alPagar={pagar}
          alCerrar={cerrarLaHoja}
          alElegir={(nuevo) => {
            setError(null);
            // De Gestión a Pro se enseña entero lo que se queda y lo que empieza (0232).
            if (deGestion && nuevo?.plan === 'pro') {
              cerrarLaHoja();
              setPasando(true);
              return;
            }
            setCambio(nuevo);
          }}
          alHacer={(nombre, entrada, alAcabar) => {
            setError(null);
            hacer.mutate({ nombre, entrada }, { onSuccess: alAcabar ?? cerrarLaHoja });
          }}
          alEmpezar={() => {
            setError(null);
          }}
          alIrACancelar={() => {
            ir('cancelar');
          }}
        />
      )}
    </>
  );
}

/** Lo que no tiene sentido en esta cuenta no sale: una de la casa no paga, y una cancelada no se cancela. */
function leToca(id: string, s: MiSuscripcion, conFogon: boolean): boolean {
  const sePaga = s.conStripe && !s.deLaCasa;
  switch (id) {
    case 'tarjeta-y-facturas':
    case 'suscripcion':
      return sePaga;
    case 'pausar':
      return sePaga && s.plan !== 'gestion' && s.pausa === null;
    case 'cancelar':
      return sePaga && !s.cancelaAlAcabar;
    case 'fogon-este-mes':
      return conFogon;
    case 'como-funciona':
      return !s.deLaCasa;
    default:
      return true;
  }
}

/** La tarjeta de arriba: el plan, lo que se paga y cuándo se renueva. */
function LaTarjetaDelPlan({
  s,
  children,
}: {
  readonly s: MiSuscripcion;
  readonly children: ReactNode;
}) {
  const suOferta = loQueLeQuedaDeSuOferta(s);
  const como =
    s.plan === 'pausa' && s.como === 'solo_lectura'
      ? 'En Pausa'
      : s.cancelaAlAcabar && s.como !== 'solo_lectura'
        ? 'Cancelada'
        : COMO_SE_LLAMA[s.como];
  return (
    <section className="aj-plan" aria-label="Tu plan">
      <div className="aj-que">
        <h3>{s.deLaCasa ? 'Estook' : s.plan === null ? 'Sin plan' : elPlanEntero(s.plan)}</h3>
        {s.deLaCasa ? (
          <p>Esta cuenta es de la casa: no se cobra, y tiene todo abierto.</p>
        ) : (
          <>
            <p>
              {s.cuota === null
                ? ''
                : `${conSimbolo(centimos(s.suOferta?.cuota ?? s.cuota))}${masIva(s)} ${s.intervalo === 'ano' ? 'al año' : 'al mes'} · `}
              {plural(s.locales, 'restaurante', 'restaurantes')}
            </p>
            {suOferta !== null && <p>{suOferta}</p>}
            <p className="empty:hidden">
              <LoQueViene s={s} />
            </p>
          </>
        )}
      </div>
      <span className="aj-chip">{s.deLaCasa ? 'De la casa' : como}</span>
      <div className="aj-botones empty:hidden">{children}</div>
    </section>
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
        : ` Después, ${conSimbolo(centimos(conSuOferta(s, pide, pide.cuota)))}${masIva(s)} ${pide.intervalo === 'ano' ? 'al año' : 'al mes'}.`}
    </Aviso>
  );
}

// ── Las hojas ────────────────────────────────────────────────────────────────

function LaHoja({
  ajuste,
  s,
  cambio,
  ocupado,
  abriendo,
  error,
  alPagar,
  alCerrar,
  alElegir,
  alHacer,
  alEmpezar,
  alIrACancelar,
}: {
  readonly ajuste: Ajuste;
  readonly s: MiSuscripcion;
  readonly cambio: ElCambio | null;
  readonly ocupado: boolean;
  readonly abriendo: boolean;
  readonly error: ErrorDeLaApi | null;
  readonly alPagar: () => void;
  readonly alCerrar: () => void;
  readonly alElegir: (cambio: ElCambio | null) => void;
  /** Sin `alAcabar`, al acabar se cierra la hoja. */
  readonly alHacer: (
    nombre: string,
    entrada: Record<string, unknown>,
    alAcabar?: () => void,
  ) => void;
  readonly alEmpezar: () => void;
  readonly alIrACancelar: () => void;
}) {
  const fallo = error !== null && (
    <div className="mb-e3">
      <ErrorEnCristiano error={error} />
    </div>
  );
  switch (ajuste.id) {
    case 'suscripcion':
    case 'pausar': {
      const pausando = ajuste.id === 'pausar';
      const no = pausando ? porQueNoSePausa(s) : null;
      return (
        <HojaDelAjuste
          ajuste={ajuste}
          pie={cambio === null || no !== null ? 'nada' : 'guardar'}
          alCerrar={alCerrar}
        >
          {fallo}
          {no !== null ? (
            <Aviso tono="info" titulo="Ahora no se puede pausar">
              {no}
            </Aviso>
          ) : cambio === null ? (
            <CambiarDePlan s={s} alElegir={alElegir} />
          ) : (
            <ConfirmarElCambio
              s={s}
              cambio={cambio}
              ocupado={ocupado}
              alCambiarDeIdea={alElegir}
              alConfirmar={(momento) => {
                alHacer('cambiar_de_plan', {
                  plan: cambio.plan,
                  intervalo: cambio.intervalo,
                  momento,
                });
              }}
              {...(pausando
                ? {}
                : {
                    alVerLosPlanes: () => {
                      alElegir(null);
                    },
                  })}
            />
          )}
        </HojaDelAjuste>
      );
    }
    case 'tarjeta-y-facturas':
      return (
        <HojaDelAjuste ajuste={ajuste} pie="guardar" alCerrar={alCerrar}>
          {fallo}
          <p className="text-cuerpo">
            Se abre la página segura de Stripe, donde pagas la cuota: cambiar la tarjeta y descargar
            tus recibos y facturas.
          </p>
          <AlPie>
            <Boton tono="principal" cargando={abriendo} textoCargando="Abriendo" onClick={alPagar}>
              Abrirla
            </Boton>
          </AlPie>
        </HojaDelAjuste>
      );
    case 'tus-locales':
      return (
        <HojaDelAjuste ajuste={ajuste} pie="nada" amplia alCerrar={alCerrar}>
          <div className="cc">
            <TusRestaurantes
              s={s}
              ocupado={ocupado}
              error={error}
              alEmpezar={alEmpezar}
              alHacer={alHacer}
              alCancelarTodo={alIrACancelar}
            />
          </div>
        </HojaDelAjuste>
      );
    case 'fogon-este-mes':
      return (
        <HojaDelAjuste ajuste={ajuste} pie="nada" alCerrar={alCerrar}>
          <div className="cc">
            <FogonEsteMes />
          </div>
        </HojaDelAjuste>
      );
    case 'como-funciona':
      return (
        <HojaDelAjuste ajuste={ajuste} pie="nada" alCerrar={alCerrar}>
          <ComoFunciona
            abierto
            diasDePrueba={s.como === 'prueba' || s.plan === 'gestion' ? null : s.diasDePrueba}
            enGestion={s.plan === 'gestion'}
          />
        </HojaDelAjuste>
      );
    case 'cancelar':
      return (
        <HojaDelAjuste ajuste={ajuste} pie="guardar" alCerrar={alCerrar}>
          {fallo}
          <Aviso
            tono="atencion"
            titulo={s.como === 'prueba' ? '¿Cancelar la prueba?' : '¿Cancelar la suscripción?'}
          >
            {loQuePasaAlCancelar(s)}
          </Aviso>
          <AlPie>
            <Boton
              tono="peligro"
              cargando={ocupado}
              textoCargando="Cancelando"
              onClick={() => {
                alHacer('cancelar_la_suscripcion', {});
              }}
            >
              Sí, cancelar
            </Boton>
          </AlPie>
        </HojaDelAjuste>
      );
    default:
      return null;
  }
}

function porQueNoSePausa(s: MiSuscripcion): string | null {
  if (s.pide?.plan === 'pausa') return `Ya la has pedido: empieza el ${elDia(s.pide.el)}.`;
  return s.noPuedePausar;
}

function loQuePasaAlCancelar(s: MiSuscripcion): string {
  const queda =
    s.como === 'prueba'
      ? `Sigue hasta el ${s.pruebaHasta === null ? 'final de la prueba' : elDia(s.pruebaHasta)} y no se te cobra nada.`
      : `Sigues con todo hasta el ${s.periodoHasta === null ? 'final de lo pagado' : elDia(s.periodoHasta)}, y no se te cobra nada más. Lo pagado no se devuelve. Después queda en solo lectura, con tus datos.`;
  const pide = s.pide ?? null;
  if (pide === null) return queda;
  return pide.soloPorCerrar === true
    ? `${queda} Ese día acaban todos tus restaurantes: ya no se cierra uno por su cuenta.`
    : `${queda} El cambio que tenías pedido se queda sin efecto.`;
}
