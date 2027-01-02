import { useState, type ReactNode } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Aviso, Boton, Logo, clases } from '@estook/ui';
import {
  CORREO_DE_AYUDA,
  DESCUENTO_DE_GRUPO,
  LOCALES_PARA_EL_DESCUENTO,
  LOCALES_SIN_HABLAR_CON_NOSOTROS,
  PLANES,
  elPrecioConOferta,
  elPrecioPorLocal,
  llevaDescuentoDeGrupo,
  type CodigoDePlan,
} from '@estook/dominio';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { IconoAtras } from '@estook/iconos';
import { FalloDeLaApi } from '../datos/FalloDeLaApi.ts';
import { usarMiSuscripcion } from '../ganchos/usarMiSuscripcion.ts';
import { ComoFunciona } from '../pago/ComoFunciona.tsx';
import { elColorDe, laCifra } from '../pago/comoSeVeElPlan.ts';
import { losQueSeContratan } from '../pago/contrato.ts';
import type { DatosDeLaFactura } from '../pago/LosDatosDeLaFactura.tsx';
import { QueCambia, UnPlan, UnPlanCargando } from '../pago/LosPlanes.tsx';
import { Pagar } from '../pago/Pagar.tsx';
import { loQueSeLleva, type CualOferta } from '../pago/susOfertas.ts';
import { SusOfertas } from './SusOfertas.tsx';
import { MarcoDelPlan } from './Formas.tsx';
import { usarSesion } from './Sesion.tsx';
import '../centro/centro.css';
import '../pago/planes.css';
import './elegir-plan.css';

/**
 * Elige tu plan (0042, y desde la 0048 con el pago de verdad).
 *
 * «Sin pago no hay app» (Richi, 25-sep): aquí llega toda cuenta nueva, con o sin
 * oferta de prueba, y quien tiene una prueba vieja que ya acabó. Se elige plan y
 * se paga en la página de Stripe; con oferta, la prueba empieza con la tarjeta
 * puesta y hoy no se cobra nada. Lo legal va plegado en «Cómo funciona».
 *
 * Los cuatro, iguales y a la vista (0235). Salen de `PLANES`, y **cuáles se contratan lo dice el servidor**
 * (0232): los demás dicen «Próximamente» y no llevan botón. Antes de ir a Stripe se enseña lo que se paga y se pide el NIF:
 * opcional en Gestión, obligatorio en los demás. Desde tres locales, cada uno un 5 % menos. Pausa no se
 * contrata al empezar: es para quien ya lleva tiempo y cierra una temporada.
 */
const MAS_DE_ESTOS_SE_HABLA = LOCALES_SIN_HABLAR_CON_NOSOTROS;

export function ElegirPlan() {
  const { yo, salir, cliente } = usarSesion();
  const suya = usarMiSuscripcion();
  const [anual, setAnual] = useState(false);
  // Cuántos locales, antes de pagar (la pausa del 8-nov, 0142). Nulo: los que ya tiene.
  const [cuantos, setCuantos] = useState<number | null>(null);
  /** El plan que se está pagando (lámina 2). Nulo: se está eligiendo. */
  const [pagando, setPagando] = useState<CodigoDePlan | null>(null);
  /** En el móvil, el que se ve entero. Se empieza por el recomendado. */
  const [viendo, setViendo] = useState<CodigoDePlan>('pro');
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  /** Con dos ofertas, con cuál (0247): la de su código, salvo que elija la otra. */
  const [cual, setCual] = useState<CualOferta>('codigo');
  const [cancelado] = useState(
    () => new URLSearchParams(window.location.search).get('pago') === 'cancelado',
  );

  const lleva = loQueSeLleva(suya.data, cual);

  const pagar = useMutation({
    mutationFn: async ({
      plan,
      factura,
    }: {
      readonly plan: CodigoDePlan;
      readonly factura: DatosDeLaFactura | null;
    }) => {
      const respuesta = await cliente.ejecutar<{ url: string }>('empezar_a_pagar', {
        plan,
        intervalo: anual ? 'ano' : 'mes',
        locales,
        ...(factura === null ? {} : { factura }),
        ...(lleva.eligiendo === null ? {} : { oferta: lleva.eligiendo }),
      });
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

  const negocio = yo?.organizacion?.nombre;

  // Quien no lleva la facturación no puede pagar: se le dice quién puede.
  if (suya.error?.error.codigo === 'sin_permiso') {
    return (
      <MarcoDelPlan
        titulo="Falta elegir el plan"
        frase={`${negocio ?? 'Tu negocio'} todavía no tiene un plan pagado. Lo elige quien lleva la cuenta: en cuanto lo haga, entras sin hacer nada.`}
      >
        <div className="flex justify-center">
          <Boton
            tono="texto"
            onClick={() => {
              void salir();
            }}
          >
            Salir
          </Boton>
        </div>
      </MarcoDelPlan>
    );
  }

  const datos = suya.data;
  const yaTiene = Math.max(1, datos?.localesActivos ?? 1);
  const locales = Math.max(yaTiene, cuantos ?? yaTiene);
  const diasDePrueba = lleva.dias;

  const seContratan = losQueSeContratan(datos);
  const deCuota = PLANES.filter((plan) => plan.codigo !== 'pausa');
  const elegido =
    deCuota.find((plan) => plan.codigo === pagando && seContratan.includes(plan.codigo)) ?? null;

  if (elegido !== null && datos !== undefined) {
    return (
      <Marco>
        <div className="flex items-center gap-e2">
          <button
            type="button"
            aria-label="Volver a los planes"
            className="-ml-e2 grid size-toque place-items-center rounded-redondo hover:bg-superficie"
            onClick={() => {
              setError(null);
              setPagando(null);
            }}
          >
            <IconoAtras size={20} />
          </button>
          <h1 className="text-seccion font-bold">{elegido.nombre}</h1>
        </div>
        <Pagar
          plan={elegido}
          anual={anual}
          locales={locales}
          lleva={lleva}
          ficha={datos.datosFiscales ?? null}
          deLosLocales={datos.codigosDeLosLocales ?? []}
          yendo={pagar.isPending || pagar.isSuccess}
          error={error}
          alPagar={(factura) => {
            setError(null);
            pagar.mutate({ plan: elegido.codigo, factura });
          }}
        />
      </Marco>
    );
  }

  return (
    <main className="ep zona-oscura">
      <header className="top">
        <a href="../" aria-label="Estook, la portada">
          <Logo alto={24} enOscuro />
        </a>
        <button
          type="button"
          className="salir"
          onClick={() => {
            void salir();
          }}
        >
          Salir
        </button>
      </header>

      <div className="cab">
        {diasDePrueba === null ? (
          <h1>
            Elige <span className="fuego-t">tu plan</span>
          </h1>
        ) : (
          <h1>
            Empieza tus {diasDePrueba} días <span className="fuego-t">gratis</span>
          </h1>
        )}
        <p>
          {diasDePrueba === null
            ? 'Lo cambias cuando quieras, sin perder nada.'
            : 'Elige plan y pon tu tarjeta. Hoy no se cobra nada.'}
        </p>
      </div>

      {suya.error !== null ? (
        <div className="fallo" role="alert">
          <b>No hemos podido leer los planes</b>
          <p>Puede ser la conexión. Tu cuenta y tu negocio ya están creados y no se pierden.</p>
          <button
            type="button"
            className="bt claro"
            disabled={suya.isFetching}
            onClick={() => {
              void suya.refetch();
            }}
          >
            Volver a intentarlo
          </button>
        </div>
      ) : (
        <>
          {(cancelado || datos?.pagoAbierto === false) && (
            <div className="avisos">
              {datos?.pagoAbierto === false ? (
                <Aviso tono="info" titulo="El pago con tarjeta se abre en unos días">
                  Tu cuenta y tu negocio ya están creados y no se pierden. En cuanto esté, podrás
                  elegir tu plan desde aquí y empezar.
                </Aviso>
              ) : (
                <Aviso tono="info" titulo="No se ha cobrado nada">
                  Has vuelto sin terminar el pago. Cuando quieras, elige tu plan otra vez.
                </Aviso>
              )}
            </div>
          )}

          <div className="mandos">
            <div role="radiogroup" aria-label="Cómo pagar" className="cada">
              {[false, true].map((alAno) => (
                <label key={String(alAno)}>
                  <input
                    type="radio"
                    name="cada-cuanto"
                    checked={anual === alAno}
                    onChange={() => {
                      setAnual(alAno);
                    }}
                  />
                  {alAno ? (
                    <>
                      Al año <em>1 mes gratis</em>
                    </>
                  ) : (
                    'Al mes'
                  )}
                </label>
              ))}
            </div>
            {/* Cuántos locales, antes de pagar (0142): se paga por todos. Más de diez, se habla (0160). */}
            <div className="loc">
              <span>
                <b>¿Cuántos locales tienes?</b>
                <small>
                  {llevaDescuentoDeGrupo(locales)
                    ? `Un ${String(DESCUENTO_DE_GRUPO)} % menos cada uno`
                    : `Desde ${String(LOCALES_PARA_EL_DESCUENTO)}, un ${String(DESCUENTO_DE_GRUPO)} % menos`}
                </small>
              </span>
              <span role="group" aria-label="Cuántos locales" className="cont">
                <button
                  type="button"
                  aria-label="Uno menos"
                  disabled={locales <= yaTiene}
                  onClick={() => {
                    setCuantos(Math.max(yaTiene, locales - 1));
                  }}
                >
                  −
                </button>
                <output aria-live="polite">{locales}</output>
                <button
                  type="button"
                  aria-label="Uno más"
                  disabled={locales >= MAS_DE_ESTOS_SE_HABLA}
                  onClick={() => {
                    setCuantos(Math.min(MAS_DE_ESTOS_SE_HABLA, locales + 1));
                  }}
                >
                  +
                </button>
              </span>
            </div>
          </div>

          {locales >= MAS_DE_ESTOS_SE_HABLA && (
            <p className="mas">
              ¿Más de {MAS_DE_ESTOS_SE_HABLA}? Escríbenos a{' '}
              <a href={`mailto:${CORREO_DE_AYUDA}`}>{CORREO_DE_AYUDA}</a>.
            </p>
          )}

          {datos !== undefined && datos.pagoAbierto && (
            <SusOfertas
              lleva={lleva}
              anual={anual}
              viendo={viendo}
              alElegir={setCual}
              alPonerlo={async () => {
                setCual('codigo');
                await suya.refetch();
              }}
            />
          )}

          {/* En el móvil, los cuatro nombres y precios arriba, y debajo el que se toca. */}
          <div role="group" aria-label="Qué plan ver" className="pest">
            {deCuota.map((plan) => (
              <button
                key={plan.codigo}
                type="button"
                aria-pressed={plan.codigo === viendo}
                className={clases(plan.codigo === viendo && 'on')}
                style={elColorDe(plan.codigo)}
                onClick={() => {
                  setViendo(plan.codigo);
                }}
              >
                <b>{plan.nombre}</b>
                <small>
                  {laCifra(
                    elPrecioConOferta(
                      lleva.escalones,
                      plan.codigo,
                      anual && plan.alAnoPorLocal !== null ? 'ano' : 'mes',
                      elPrecioPorLocal(
                        anual && plan.alAnoPorLocal !== null
                          ? plan.alAnoPorLocal
                          : plan.alMesPorLocal,
                        locales,
                      ),
                    ).precio,
                  )}{' '}
                  €
                </small>
              </button>
            ))}
          </div>

          <ul className="planes" aria-label="Los planes" aria-busy={datos === undefined}>
            {deCuota.map((plan) =>
              datos === undefined ? (
                <UnPlanCargando key={plan.codigo} plan={plan} visto={plan.codigo === viendo} />
              ) : (
                <UnPlan
                  key={plan.codigo}
                  plan={plan}
                  visto={plan.codigo === viendo}
                  anual={anual}
                  locales={locales}
                  seContrata={seContratan.includes(plan.codigo)}
                  boton={
                    diasDePrueba === null ? `Elegir ${plan.nombre}` : `Probar ${plan.nombre} gratis`
                  }
                  apagado={!datos.pagoAbierto}
                  escalones={lleva.escalones}
                  dias={lleva.dias}
                  alElegir={() => {
                    setError(null);
                    setPagando(plan.codigo);
                    window.scrollTo(0, 0);
                  }}
                />
              ),
            )}
          </ul>

          {datos !== undefined && (
            <>
              <QueCambia planes={deCuota} />
              <p className="pie">
                {anual
                  ? 'Precios por local, más IVA. El año pagado no se devuelve.'
                  : 'Precios por local, más IVA. Sin permanencia.'}
              </p>
              <ComoFunciona diasDePrueba={diasDePrueba} />
            </>
          )}
        </>
      )}
    </main>
  );
}

/** Pagar (0232, lámina 2): estrecho, con el logo arriba. */
function Marco({ children }: { readonly children: ReactNode }) {
  return (
    <main className="cc pl">
      <div className="dentro cc">
        <a href="../" aria-label="Estook, la portada" className="self-start">
          <Logo alto={26} />
        </a>
        {children}
      </div>
    </main>
  );
}
