import { useState, type ReactNode } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Aviso, Boton, Cargando, ErrorEnCristiano, Logo, Segmentado, clases } from '@estook/ui';
import {
  CORREO_DE_AYUDA,
  DESCUENTO_DE_GRUPO,
  LOCALES_PARA_EL_DESCUENTO,
  LOCALES_SIN_HABLAR_CON_NOSOTROS,
  PLANES,
  elDescuentoEnPalabras,
  llevaDescuentoDeGrupo,
  type CodigoDePlan,
} from '@estook/dominio';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { IconoAtras } from '@estook/iconos';
import { FalloDeLaApi } from '../datos/FalloDeLaApi.ts';
import { usarMiSuscripcion } from '../ganchos/usarMiSuscripcion.ts';
import { ComoFunciona } from '../pago/ComoFunciona.tsx';
import { losQueSeContratan } from '../pago/contrato.ts';
import type { DatosDeLaFactura } from '../pago/LosDatosDeLaFactura.tsx';
import { LleganMasAdelante, TarjetaDePlan } from '../pago/LosPlanes.tsx';
import { Pagar } from '../pago/Pagar.tsx';
import { MarcoDelPlan } from './Formas.tsx';
import { usarSesion } from './Sesion.tsx';
import '../centro/centro.css';
import '../pago/planes.css';

/**
 * Elige tu plan (0042, y desde la 0048 con el pago de verdad).
 *
 * «Sin pago no hay app» (Richi, 25-sep): aquí llega toda cuenta nueva, con o sin
 * oferta de prueba, y quien tiene una prueba vieja que ya acabó. Se elige plan y
 * se paga en la página de Stripe; con oferta, la prueba empieza con la tarjeta
 * puesta y hoy no se cobra nada. Lo legal va plegado en «Cómo funciona».
 *
 * Los planes salen de `PLANES`, y **cuáles se contratan lo dice el servidor** (0232): los que llegan más
 * adelante se ven en una línea, sin botón. Antes de ir a Stripe se enseña lo que se paga y se pide el NIF:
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
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [cancelado] = useState(
    () => new URLSearchParams(window.location.search).get('pago') === 'cancelado',
  );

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
  const diasDePrueba = datos?.diasDePrueba ?? null;

  const seContratan = losQueSeContratan(datos);
  const deCuota = PLANES.filter((plan) => plan.codigo !== 'pausa');
  const seEligen = deCuota.filter((plan) => seContratan.includes(plan.codigo));
  const elegido = seEligen.find((plan) => plan.codigo === pagando) ?? null;

  if (elegido !== null && datos !== undefined) {
    return (
      <Marco estrecho>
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
          suscripcion={datos}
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
    <Marco>
      <header className="pl-cabeza">
        <h1>
          {diasDePrueba === null
            ? 'Elige tu plan'
            : `Empieza tus ${String(diasDePrueba)} días gratis`}
        </h1>
        <p>
          {diasDePrueba === null
            ? 'Lo cambias cuando quieras, sin perder nada.'
            : 'Elige tu plan y pon tu tarjeta. Hoy no se cobra nada.'}
        </p>
      </header>

      {datos?.descuento != null && (
        // El código con que llegó (A3 · 0076): solo en el pago mensual.
        <Aviso
          tono={anual ? 'info' : 'bien'}
          titulo={`Con ${datos.descuento.codigo}: ${(elDescuentoEnPalabras(datos.descuento.porcentaje) ?? '').toLowerCase()}`}
        >
          {anual
            ? 'El descuento es para el pago mensual: el anual ya lleva un mes gratis.'
            : diasDePrueba === null
              ? 'Se aplica en el pago de hoy.'
              : 'Se aplica en tu primer cobro, al acabar la prueba.'}
        </Aviso>
      )}

      {cancelado && (
        <Aviso tono="info" titulo="No se ha cobrado nada">
          Has vuelto sin terminar el pago. Cuando quieras, elige tu plan otra vez.
        </Aviso>
      )}

      <Segmentado
        etiqueta="Cómo pagar"
        ancho
        opciones={[
          { valor: 'mes', texto: 'Cada mes' },
          { valor: 'ano', texto: 'Cada año · 1 mes gratis' },
        ]}
        valor={anual ? 'ano' : 'mes'}
        alElegir={(cada) => {
          setAnual(cada === 'ano');
        }}
      />

      {/*
        ── Cuántos locales, lo primero (la pausa del 8-nov, 0142) ─────────────────
        Richi: «preguntar por locales antes, ahora lo pregunta después, no tiene sentido».
        Se paga por todos, y en el alta solo se les pone nombre. Desde tres, cada uno un 5 %
        menos (0160). Más de diez, se escribe a info@estook.com (Richi, 2-dic).
      */}
      <div className="cc-tarjeta pl-cuantos">
        <div>
          <strong>¿Cuántos locales tienes?</strong>
          <p>
            {llevaDescuentoDeGrupo(locales)
              ? `Con ${String(locales)} locales, cada uno paga un ${String(DESCUENTO_DE_GRUPO)} % menos.`
              : `Cada local, su cuota. Desde ${String(LOCALES_PARA_EL_DESCUENTO)}, un ${String(DESCUENTO_DE_GRUPO)} % menos cada uno.`}
          </p>
        </div>
        <div role="group" aria-label="Cuántos locales" className="pl-contador">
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
        </div>
        {locales >= MAS_DE_ESTOS_SE_HABLA && (
          <p className="w-full">
            ¿Más de {MAS_DE_ESTOS_SE_HABLA}? Escríbenos a{' '}
            <a className="font-medium text-texto underline" href={`mailto:${CORREO_DE_AYUDA}`}>
              {CORREO_DE_AYUDA}
            </a>
            .
          </p>
        )}
      </div>

      {suya.isLoading ? (
        <Cargando que="los planes" lineas={3} />
      ) : (
        <>
          <ul className="contents">
            {seEligen.map((plan) => (
              <TarjetaDePlan
                key={plan.codigo}
                plan={plan}
                anual={anual}
                locales={locales}
                boton={
                  diasDePrueba === null ? `Elegir ${plan.nombre}` : `Probar ${plan.nombre} gratis`
                }
                apagado={datos?.pagoAbierto === false || datos === undefined}
                alElegir={() => {
                  setError(null);
                  setPagando(plan.codigo);
                  window.scrollTo(0, 0);
                }}
              />
            ))}
          </ul>
          <LleganMasAdelante
            planes={deCuota.filter((plan) => !seContratan.includes(plan.codigo))}
            anual={anual}
          />
        </>
      )}

      {suya.error !== null && <ErrorEnCristiano error={suya.error.error} />}

      {datos?.pagoAbierto === false && (
        <Aviso tono="info" titulo="El pago con tarjeta se abre en unos días">
          Tu cuenta y tu negocio ya están creados y no se pierden. En cuanto esté, podrás elegir tu
          plan desde aquí y empezar.
        </Aviso>
      )}

      <p className="pl-pie">
        {anual
          ? 'Precios por local, más IVA. El año pagado no se devuelve.'
          : 'Precios por local, más IVA. Sin permanencia.'}
      </p>

      <ComoFunciona diasDePrueba={diasDePrueba} />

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
    </Marco>
  );
}

/** La página, con el logo arriba (0232, láminas 1 y 2): ancha para comparar, estrecha para pagar. */
function Marco({
  estrecho = false,
  children,
}: {
  readonly estrecho?: boolean;
  readonly children: ReactNode;
}) {
  return (
    <main className="cc pl">
      <div className={clases('dentro cc', estrecho && 'estrecho')}>
        <a href="../" aria-label="Estook, la portada" className="self-start">
          <Logo alto={26} />
        </a>
        {children}
      </div>
    </main>
  );
}
