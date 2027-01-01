import { useState } from 'react';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import {
  COMO_SE_DICE_LO_QUE_FALTA,
  enDinero,
  esLoQueFaltaParaVender,
  laCajaDeOtroDia,
} from '@estook/dominio';
import { puedeEditar } from '@estook/permisos';
import { Cargando, ErrorEnCristiano } from '@estook/ui';
import { usarSesion } from '../sesion/Sesion.tsx';
import { LoApruebaUnEncargado } from '../mesa/LoApruebaUnEncargado.tsx';
import { eurosConSimbolo, laHora } from '../logica/texto.ts';
import { irA } from '../navegar.ts';
import { ContarOEscribir } from './ContarOEscribir.tsx';
import { SIN_CONTAR, elTotalDe, loContadoParaLaApi, type LoContado } from './loContado.ts';
import { idNuevo, pideEncargado, usarLaCaja, usarRecargarLaCaja } from '../ganchos/usarLaCaja.ts';
import type { CajaAbierta } from './tipos.ts';
import { dichoSinInternet, estamosSinInternet } from '../sinInternet/laConexion.ts';
import { anadirALaCola } from '../sinInternet/laCola.ts';
import { abrirElCajonPorLaCaja } from '../sinInternet/laCaja.ts';

/**
 * **Abrir caja** (Anexo 11.6; maqueta del 9-nov, tramo 1; Richi, 9-nov): se propone lo que se dejó
 * en el cajón al cerrar. **«Está correcto · Abrir caja»** abre con eso, en un toque; **«Contar»** va
 * billete a billete y dice si hay más o menos que entonces, sin parar. «Al cerrar», no «anoche»: no
 * todos los locales cierran de noche (6-dic). El primer día, o con «Recuento
 * obligatorio al abrir», se cuenta siempre. Si quien está no puede, lo aprueba un encargado con su
 * PIN ahí mismo. El cajón se abre para meter el fondo.
 */
export function AbrirCaja({
  alAbrir,
  alVolver,
}: {
  /** Ya está abierta: a cobrar, o a la sala. */
  readonly alAbrir: () => void;
  readonly alVolver: () => void;
}) {
  const { yo, cliente, seSubeCon } = usarSesion();
  const caja = usarLaCaja();
  const recargar = usarRecargarLaCaja();
  const [turnoId] = useState(idNuevo);
  const [contando, setContando] = useState(false);
  const [loContado, setLoContado] = useState<LoContado>(SIN_CONTAR);
  const [ocupado, setOcupado] = useState(false);
  const [fallo, setFallo] = useState<ErrorDeLaApi | null>(null);
  const [aprobar, setAprobar] = useState<{ contado: LoContado | null } | null>(null);
  const [hecho, setHecho] = useState<CajaAbierta | null>(null);

  if (caja.isLoading || caja.data === undefined) {
    return caja.error === null ? <Cargando que="la caja" /> : <ErrorDeLaCaja />;
  }
  const c = caja.data;
  if (c.cajon === null) {
    return (
      <Aviso
        titulo="Este aparato no tiene cajón"
        frase="La caja se abre en la caja: el aparato que tiene el cajón. Se le pone en Ajustes del TPV › Aparatos."
        alVolver={alVolver}
      />
    );
  }
  if (c.abierta?.deOtroDia === true) {
    return (
      <Aviso
        titulo={laCajaDeOtroDia(c.abierta.fecha, laHora(c.abierta.desde))}
        frase={`La abrió ${c.abierta.abiertaPor}. Mientras, se sigue cobrando con ella. Ciérrala contando el cajón (cada día va por separado a su cierre) y después abre la de hoy.`}
        accion={{
          texto: 'Cerrarla',
          alTocar: () => {
            irA('caja/cerrar');
          },
        }}
        alVolver={alVolver}
      />
    );
  }

  // **Sin la facturación no hay ticket, y sin ticket no se cobra** (0275): se dice aquí, antes de abrir, y no
  // con el cliente delante. Con la caja ya abierta no sale nunca.
  if (c.abierta === null && esLoQueFaltaParaVender(c.faltaParaVender)) {
    const puedePonerla = puedeEditar(yo.permisos, 'accion.alta_de_facturacion');
    return (
      <Aviso
        titulo="Antes de abrir, acaba tu facturación"
        frase={`${COMO_SE_DICE_LO_QUE_FALTA[c.faltaParaVender]} Cada cobro lleva su ticket, y todavía no se puede hacer. Las mesas y la cocina funcionan igual.${puedePonerla ? '' : ' La pone quien lleva el local, en Estook › Ajustes › Facturación.'}`}
        {...(puedePonerla
          ? {
              accion: {
                texto: 'Ir a Facturación',
                alTocar: () => {
                  irA('ajustes/facturacion');
                },
              },
            }
          : {})}
        alVolver={alVolver}
      />
    );
  }

  const ultima = c.loDeLaUltimaVez;
  const siempreSeCuenta = c.ajustes.recuentoAlAbrir || ultima === null;
  const cuenta = contando || siempreSeCuenta;
  // Escrito mal, -1: no deja abrir.
  const total = elTotalDe(loContado) ?? -1;

  /**
   * **Abrir sin internet** (0157): si el corte pilla al abrir, sin caja no se cobraría. Se guarda en el
   * aparato y sube al volver; el cajón se abre por la caja. Solo quien lleva la caja: sin internet no
   * se puede aprobar con el PIN de otro.
   */
  async function abrirSinInternet(contado: LoContado | null): Promise<void> {
    if (!c.puedoLlevarla) {
      setFallo(
        dichoSinInternet(
          'Sin internet, la caja la abre quien la lleva.',
          'Que la abra un encargado con su PIN en este aparato.',
        ),
      );
      return;
    }
    const entrada = { turno_id: turnoId, ...(contado === null ? {} : loContadoParaLaApi(contado)) };
    const fondo = contado === null ? (ultima ?? 0) : (elTotalDe(contado) ?? 0);
    anadirALaCola({
      id: idNuevo(),
      nombre: 'abrir_caja',
      entrada,
      hechoEn: Date.now(),
      quien: { id: yo.personaId, nombre: yo.nombre },
      con: seSubeCon,
      que: `${c.cajon?.nombre ?? 'Caja'} · abrir caja con ${eurosConSimbolo(fondo)}`,
    });
    const cajonAbierto = await abrirElCajonPorLaCaja();
    setHecho({
      turnoId,
      fondo,
      frenteALaUltimaVez: contado === null || ultima === null ? 0 : fondo - ultima,
      yaEstaba: false,
      cajonAbierto,
    });
  }

  async function abrir(contado: LoContado | null, pin?: string): Promise<ErrorDeLaApi | null> {
    setFallo(null);
    if (estamosSinInternet() && pin === undefined) {
      await abrirSinInternet(contado);
      return null;
    }
    setOcupado(true);
    const respuesta = await cliente.ejecutar<CajaAbierta>('abrir_caja', {
      turno_id: turnoId,
      ...(contado === null ? {} : loContadoParaLaApi(contado)),
      ...(pin === undefined ? {} : { pin_del_encargado: pin }),
    });
    setOcupado(false);
    if (!respuesta.ok && respuesta.error.codigo === 'sin_conexion' && pin === undefined) {
      await abrirSinInternet(contado);
      return null;
    }
    if (respuesta.ok) {
      setAprobar(null);
      setHecho(respuesta.datos);
      await recargar();
      return null;
    }
    if (pin === undefined && pideEncargado(respuesta.error)) {
      setAprobar({ contado });
      return null;
    }
    if (pin === undefined) setFallo(respuesta.error);
    return respuesta.error;
  }

  if (aprobar !== null) {
    return (
      <LoApruebaUnEncargado
        que="Abrir la caja"
        pide={yo.nombre}
        motivo={
          aprobar.contado === null
            ? `Con ${eurosConSimbolo(ultima ?? 0)}, lo que quedó al cerrar`
            : `Con ${eurosConSimbolo(elTotalDe(aprobar.contado) ?? 0)}, contados`
        }
        alAprobar={(pin) => abrir(aprobar.contado, pin)}
        alCancelar={() => {
          setAprobar(null);
        }}
      />
    );
  }

  if (hecho !== null) {
    const frente = hecho.frenteALaUltimaVez;
    return (
      <div className="vidrio mx-auto flex w-full max-w-[34rem] flex-col items-start gap-e4 rounded-[22px] p-e5">
        <span
          aria-hidden
          className="boton-efectivo flex size-14 items-center justify-center rounded-redondo text-cifra-media"
        >
          ✓
        </span>
        <h2 className="letra-[22px] font-extrabold tracking-[-0.01em]">
          Caja abierta con {eurosConSimbolo(hecho.fondo)}
        </h2>
        {frente !== 0 && (
          <p className="rounded-[14px] bg-atencion-suave p-e3 font-bold text-atencion">
            Había {enDinero(Math.abs(frente))} {frente < 0 ? 'menos' : 'más'} que lo que quedó al
            cerrar. Queda apuntado.
          </p>
        )}
        <p className="text-texto-suave">
          {hecho.cajonAbierto ? 'El cajón se ha abierto para meter el fondo. ' : ''}A nombre de{' '}
          {yo.nombre}.
        </p>
        <button
          type="button"
          onClick={alAbrir}
          className="boton-naranja-grande min-h-toque-cocina w-full rounded-[16px] letra-[16px] font-bold"
        >
          Seguir
        </button>
      </div>
    );
  }

  // **Abrir caja, de cristal y sin bajar** (Richi, 6-dic: «sigue con el aspecto de antes y hay que
  // bajar para ver el botón»): al contar, el recuento a la izquierda y, a la derecha, lo que hay, lo
  // de la última vez y el botón, siempre a la vista. Lo que hace es lo mismo.
  // **Uno al lado del otro si caben donde está, no según la pantalla** (0220): en la ventana de cobrar lo
  // que dejó un comandero, con el monitor grande y la ventana estrecha, se montaban uno encima del otro.
  const loDeLaUltimaVez =
    ultima === null ? null : (
      <div className="flex flex-col gap-[2px]">
        <span className="letra-[13px] font-semibold text-texto-suave">
          Al cerrar se quedó en el cajón
        </span>
        <span className="letra-[26px] font-extrabold tabular-nums">{eurosConSimbolo(ultima)}</span>
        {c.ajustes.recuentoAlAbrir && (
          <span className="letra-[12.5px] text-texto-tenue">
            En este local se cuenta siempre al abrir.
          </span>
        )}
      </div>
    );

  if (!cuenta) {
    return (
      <div className="mx-auto flex w-full max-w-[34rem] flex-col gap-e4">
        <div className="vidrio flex flex-col items-center gap-e2 rounded-[22px] p-e5 text-center">
          {loDeLaUltimaVez}
        </div>
        {fallo !== null && <ErrorEnCristiano error={fallo} />}
        <div className="grid grid-cols-1 gap-e3 sm:grid-cols-[1fr_2fr]">
          <button
            type="button"
            onClick={() => {
              setContando(true);
            }}
            className="relieve-fuerte min-h-toque-cocina rounded-[16px] letra-[16px] font-bold"
          >
            Contar
          </button>
          <button
            type="button"
            disabled={ocupado}
            onClick={() => void abrir(null)}
            className="boton-efectivo min-h-toque-cocina rounded-[16px] letra-[16px] font-bold disabled:opacity-60"
          >
            {ocupado ? 'Abriendo…' : 'Está correcto · Abrir caja'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="@container flex flex-col gap-e4">
      {ultima === null && (
        <div>
          <h2 className="letra-[22px] font-extrabold tracking-[-0.01em]">¿Con cuánto empiezas?</h2>
          <p className="text-texto-suave">
            Es la primera vez: cuenta lo que metes en el cajón. Será lo que se proponga la próxima
            vez.
          </p>
        </div>
      )}
      <div className="grid grid-cols-1 items-start gap-e4 @[40rem]:grid-cols-[minmax(0,1fr)_17rem]">
        <ContarOEscribir
          valor={loContado}
          alCambiar={setLoContado}
          sePuedeEscribir={c.ajustes.contarEscribiendo === true}
        />
        <aside className="vidrio flex flex-col gap-e3 rounded-[22px] p-e4 @[40rem]:sticky @[40rem]:top-e3 @[40rem]:mt-[1.3rem]">
          {loDeLaUltimaVez}
          <div
            className={[
              'flex flex-col gap-[2px]',
              ultima === null ? '' : 'border-t border-[var(--linea-vidrio)] pt-e3',
            ].join(' ')}
          >
            <span className="letra-[13px] font-semibold text-texto-suave">En el cajón</span>
            <span className="letra-[32px] font-extrabold tabular-nums">
              {total < 0 ? '—' : eurosConSimbolo(total)}
            </span>
          </div>
          {ultima !== null && total > 0 && total !== ultima && (
            <p className="rounded-[14px] bg-atencion-suave p-e3 letra-[13.5px] font-bold text-atencion">
              Hay {enDinero(Math.abs(total - ultima))} {total < ultima ? 'menos' : 'más'} que lo que
              quedó al cerrar. Se apunta y se abre igual.
            </p>
          )}
          {ultima !== null && total === ultima && (
            <p className="rounded-[14px] bg-bien-suave p-e3 letra-[13.5px] font-bold text-bien">
              Igual que lo que quedó al cerrar
            </p>
          )}
          {fallo !== null && <ErrorEnCristiano error={fallo} />}
          <button
            type="button"
            disabled={ocupado || total <= 0}
            onClick={() => void abrir(loContado)}
            className="boton-efectivo min-h-toque-cocina rounded-[16px] letra-[16px] font-bold disabled:opacity-60"
          >
            {ocupado ? 'Abriendo…' : `Abrir caja con ${eurosConSimbolo(Math.max(0, total))}`}
          </button>
        </aside>
      </div>
    </div>
  );
}

function Aviso({
  titulo,
  frase,
  accion,
  conAbrirCaja = false,
  alVolver,
}: {
  readonly titulo: string;
  readonly frase: string;
  readonly accion?: { readonly texto: string; readonly alTocar: () => void };
  /** Con la caja cerrada, el botón para abrirla ahí mismo, no solo «Volver» (6-dic). */
  readonly conAbrirCaja?: boolean;
  readonly alVolver: () => void;
}) {
  return (
    <div className="vidrio mx-auto flex w-full max-w-[34rem] flex-col items-start gap-e3 rounded-[22px] p-e5">
      <h2 className="letra-[22px] font-extrabold tracking-[-0.01em]">{titulo}</h2>
      <p className="text-texto-suave">{frase}</p>
      <div className="mt-e2 flex w-full flex-wrap gap-e3">
        {accion !== undefined && (
          <button
            type="button"
            onClick={accion.alTocar}
            className="min-h-toque-cocina flex-1 rounded-[16px] bg-atencion px-e5 letra-[16px] font-bold text-fondo"
          >
            {accion.texto}
          </button>
        )}
        {conAbrirCaja && (
          <button
            type="button"
            onClick={() => {
              irA('caja/abrir');
            }}
            className="boton-efectivo min-h-toque-cocina flex-1 rounded-[16px] px-e5 letra-[16px] font-bold"
          >
            Abrir caja
          </button>
        )}
        <button
          type="button"
          onClick={alVolver}
          className="relieve-fuerte min-h-toque-cocina rounded-[16px] px-e5 letra-[16px] font-bold"
        >
          Volver
        </button>
      </div>
    </div>
  );
}

function ErrorDeLaCaja() {
  return (
    <p className="rounded-grande bg-mal-suave p-e4 font-bold text-mal">
      No se ha podido leer la caja. Mira la conexión y vuelve a entrar.
    </p>
  );
}

export { Aviso as AvisoDeLaCaja, ErrorDeLaCaja };
