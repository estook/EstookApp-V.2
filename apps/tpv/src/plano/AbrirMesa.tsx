import { useState } from 'react';
import { Boton, ErrorEnCristiano, Hoja, fondoDegradado } from '@estook/ui';
import { IconoJuntar, IconoPases, type Icono } from '@estook/iconos';
import { usarAbrirLaMesa } from '../ganchos/usarAbrirLaMesa.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import type { MesaDelPlano, UnaReserva } from '../datos/tipos.ts';
import { abrirlaPisaLaReserva, cuantoFalta } from '../reservas/logica.ts';

/**
 * Abrir una mesa (0106, «AbrirMesa»): los comensales y cómo sale la cocina; lo demás se cambia luego
 * en las opciones de la mesa. **En medio y en dos pasos** desde la Ampliación (0153). **Lo de llevar ya no
 * se abre aquí** (M29 · 1 · 1, 0181): «Para llevar del local», con la hoja del cliente; y lo de barra, en
 * la venta rápida.
 *
 * El id de la cuenta nace aquí: si la red se corta y se vuelve a pulsar, no se abren dos.
 * Si otro camarero la abrió un segundo antes, se entra en la suya.
 */
export function AbrirMesa({
  mesa,
  reserva = null,
  otraLibre = null,
  alIrAOtra,
  alCerrar,
}: {
  readonly mesa: MesaDelPlano;
  /** La reserva que espera esta mesa (la Ampliación 5 · 1, 0153): abrirla avisa, sin bloquear. */
  readonly reserva?: UnaReserva | null;
  /** Otra mesa libre y sin reserva, para proponerla. */
  readonly otraLibre?: MesaDelPlano | null;
  readonly alIrAOtra?: (mesa: MesaDelPlano) => void;
  readonly alCerrar: () => void;
}) {
  return (
    <AbrirUnaMesa
      mesa={mesa}
      reserva={reserva}
      otraLibre={otraLibre}
      alIrAOtra={alIrAOtra}
      alCerrar={alCerrar}
    />
  );
}

/** Hasta cuántos llega el deslizador; más, escribiendo el número. */
const HASTA_EN_EL_DESLIZADOR = 20;
/** **Dos, de entrada**: la mesa más habitual, y así abrir sigue costando tres toques (Anexo 10.3). */
const COMENSALES_DE_ENTRADA = 2;

/**
 * **Abrir una mesa, en medio y en dos pasos** (la Ampliación, 0153, fallo 3.1; Richi: «la pestaña sale
 * de abajo y quiero que salga en medio… se ve fatal, todo gris»). Primero **cuántos son**: el número
 * grande, que se toca para escribir 24 o 35, y debajo el deslizador de 1 a 20 con «−» y «+». Luego
 * **cómo sale la cocina**: dos cuadrados grandes, y tocar uno abre la mesa. Si el local eligió en
 * Ajustes del TPV › Cocina y barra que siempre va por pases (o siempre todo junto), el segundo paso no
 * sale y el botón del primero ya abre.
 */
function AbrirUnaMesa({
  mesa,
  reserva,
  otraLibre,
  alIrAOtra,
  alCerrar,
}: {
  readonly mesa: MesaDelPlano;
  readonly reserva: UnaReserva | null;
  readonly otraLibre: MesaDelPlano | null;
  readonly alIrAOtra: ((mesa: MesaDelPlano) => void) | undefined;
  readonly alCerrar: () => void;
}) {
  const { aparato } = usarSesion();
  const [cuentaId] = useState(() => crypto.randomUUID());
  const [cuantos, setCuantos] = useState(COMENSALES_DE_ENTRADA);
  const [escribiendo, setEscribiendo] = useState(false);
  // **Si la mesa está reservada pronto, primero se dice** (0153): no bloquea, propone.
  const [paso, setPaso] = useState<'reservada' | 'cuantos' | 'como'>(() =>
    abrirlaPisaLaReserva(reserva, Date.now()) ? 'reservada' : 'cuantos',
  );
  const { abrir, abriendo, fallo } = usarAbrirLaMesa(cuentaId, `Mesa ${mesa.nombre} · abierta`);
  const siempre = aparato.comoSaleLaCocina ?? 'preguntar';
  const poner = (n: number) => {
    setCuantos(Math.min(99, Math.max(1, n)));
  };
  const abrirCon = (porPases: boolean) => {
    void abrir({ cuenta_id: cuentaId, mesa_id: mesa.id, personas: cuantos, por_pases: porPases });
  };
  const sentarLaReserva = () => {
    if (reserva === null) return;
    void abrir({
      cuenta_id: cuentaId,
      mesa_id: mesa.id,
      reserva_id: reserva.id,
      ...(siempre === 'preguntar' ? {} : { por_pases: siempre === 'pases' }),
    });
  };

  if (paso === 'reservada' && reserva !== null) {
    return (
      <Hoja
        abierta
        enMedio
        alCerrar={alCerrar}
        titulo={`Mesa ${mesa.nombre} · reservada a las ${reserva.hora}`}
      >
        <div className="flex flex-col gap-e3 pt-e2">
          <div className="rounded-grande p-e4 text-white" style={fondoDegradado('fechas')}>
            <strong className="block text-seccion">
              {reserva.nombre}, {reserva.comensales}{' '}
              {reserva.comensales === 1 ? 'persona' : 'personas'}
            </strong>
            <span className="text-secundario">{cuantoFalta(reserva, Date.now())}.</span>
            {reserva.nota !== null && (
              <span className="mt-e1 block text-secundario">{reserva.nota}</span>
            )}
          </div>
          {fallo !== null && <ErrorEnCristiano error={fallo} />}
          <Boton tono="principal" tamano="l" ancho cargando={abriendo} onClick={sentarLaReserva}>
            Es {reserva.nombre.split(' ')[0]}: sentar su reserva
          </Boton>
          {otraLibre !== null && alIrAOtra !== undefined && (
            <Boton
              tono="secundario"
              tamano="l"
              ancho
              onClick={() => {
                alIrAOtra(otraLibre);
              }}
            >
              Sentarlos en la {otraLibre.nombre} (libre)
            </Boton>
          )}
          <Boton
            tono="texto"
            ancho
            onClick={() => {
              setPaso('cuantos');
            }}
          >
            Abrir la {mesa.nombre} igualmente
          </Boton>
        </div>
      </Hoja>
    );
  }

  return (
    <Hoja
      abierta
      enMedio
      alCerrar={alCerrar}
      titulo={
        paso === 'cuantos'
          ? `Mesa ${mesa.nombre}`
          : `Mesa ${mesa.nombre} · ${String(cuantos)} ${cuantos === 1 ? 'comensal' : 'comensales'}`
      }
      acciones={
        <span aria-hidden className="flex gap-e1">
          <i className="h-1 w-5 rounded-redondo bg-naranja" />
          <i className={`h-1 w-5 rounded-redondo ${paso === 'como' ? 'bg-naranja' : 'bg-borde'}`} />
        </span>
      }
    >
      {paso === 'cuantos' ? (
        <div className="flex flex-col gap-e5 pt-e2">
          <div className="flex flex-col items-center gap-e1">
            {escribiendo ? (
              <input
                aria-label="Cuántos comensales"
                inputMode="numeric"
                autoFocus
                value={String(cuantos)}
                onChange={(e) => {
                  const n = Number(e.target.value.replace(/\D/g, '').slice(0, 2));
                  if (n > 0) poner(n);
                }}
                onBlur={() => {
                  setEscribiendo(false);
                }}
                className="w-32 rounded-grande border-2 border-naranja bg-fondo text-center text-[3.2rem] font-bold leading-none tabular-nums"
              />
            ) : (
              <button
                type="button"
                onClick={() => {
                  setEscribiendo(true);
                }}
                aria-label={`${String(cuantos)} comensales. Toca para escribir otro número`}
                className="rounded-grande border-b-2 border-dashed border-borde px-e4 text-[3.2rem] font-bold leading-none tabular-nums"
              >
                {cuantos}
              </button>
            )}
            <span className="text-secundario font-semibold text-texto-tenue">
              comensales · toca el número para escribirlo
            </span>
          </div>
          <div className="flex items-center gap-e3">
            <BotonRedondo
              etiqueta="Uno menos"
              apagado={cuantos <= 1}
              onClick={() => {
                poner(cuantos - 1);
              }}
            >
              −
            </BotonRedondo>
            <input
              type="range"
              aria-label="Comensales"
              min={1}
              max={HASTA_EN_EL_DESLIZADOR}
              step={1}
              value={Math.min(cuantos, HASTA_EN_EL_DESLIZADOR)}
              onChange={(e) => {
                poner(Number(e.target.value));
              }}
              className="h-10 min-w-0 flex-1 cursor-pointer accent-naranja"
            />
            <BotonRedondo
              etiqueta="Uno más"
              apagado={cuantos >= 99}
              onClick={() => {
                poner(cuantos + 1);
              }}
            >
              +
            </BotonRedondo>
          </div>
          {fallo !== null && <ErrorEnCristiano error={fallo} />}
          <Boton
            tono="principal"
            tamano="l"
            ancho
            cargando={abriendo}
            textoCargando="Abriendo"
            onClick={() => {
              if (siempre === 'preguntar') setPaso('como');
              else abrirCon(siempre === 'pases');
            }}
          >
            {siempre === 'preguntar' ? 'Siguiente' : 'Abrir'}
          </Boton>
        </div>
      ) : (
        <div className="flex flex-col gap-e4 pt-e2">
          <p className="font-bold text-texto-suave">¿Cómo sale la cocina?</p>
          <div className="grid grid-cols-2 gap-e3">
            <Cuadrado
              icono={IconoPases}
              titulo="Por pases"
              detalle="P2 espera a que lo marches"
              apagado={abriendo}
              onClick={() => {
                abrirCon(true);
              }}
            />
            <Cuadrado
              icono={IconoJuntar}
              titulo="Marcha y pasa"
              detalle="Sale todo a la vez"
              apagado={abriendo}
              onClick={() => {
                abrirCon(false);
              }}
            />
          </div>
          {fallo !== null && <ErrorEnCristiano error={fallo} />}
          <button
            type="button"
            onClick={() => {
              setPaso('cuantos');
            }}
            className="min-h-toque self-center text-secundario font-semibold text-texto-suave"
          >
            ← Volver a los comensales
          </button>
        </div>
      )}
    </Hoja>
  );
}

function BotonRedondo({
  etiqueta,
  apagado,
  onClick,
  children,
}: {
  readonly etiqueta: string;
  readonly apagado: boolean;
  readonly onClick: () => void;
  readonly children: string;
}) {
  return (
    <button
      type="button"
      aria-label={etiqueta}
      disabled={apagado}
      onClick={onClick}
      className="flex size-12 shrink-0 items-center justify-center rounded-redondo border border-borde bg-fondo text-pantalla font-bold disabled:opacity-40"
    >
      {children}
    </button>
  );
}

function Cuadrado({
  icono: Dibujo,
  titulo,
  detalle,
  apagado,
  onClick,
}: {
  readonly icono: Icono;
  readonly titulo: string;
  readonly detalle: string;
  readonly apagado: boolean;
  readonly onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={apagado}
      onClick={onClick}
      aria-label={`${titulo}. ${detalle}`}
      className="flex flex-col items-center gap-e2 rounded-mayor border-2 border-borde bg-fondo px-e3 py-e5 text-center hover:border-naranja focus-visible:border-naranja disabled:opacity-50"
    >
      <span
        aria-hidden
        className="flex size-14 items-center justify-center rounded-grande bg-naranja/15 text-naranja"
      >
        <Dibujo size={28} />
      </span>
      <span className="text-seccion font-bold">{titulo}</span>
      <span className="text-secundario text-texto-suave">{detalle}</span>
    </button>
  );
}
