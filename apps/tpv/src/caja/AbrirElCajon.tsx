import { useCallback, useEffect, useState } from 'react';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { cifrarElPin } from '@estook/cliente-api/pin-cifrado';
import {
  CIFRAS_DEL_PIN,
  MOTIVOS_PARA_METER,
  MOTIVOS_PARA_SACAR,
  type ParaQueSeAbre,
} from '@estook/dominio';
import { Cargando, ErrorEnCristiano } from '@estook/ui';
import { usarSesion } from '../sesion/Sesion.tsx';
import { LoApruebaUnEncargado } from '../mesa/LoApruebaUnEncargado.tsx';
import { eurosConSimbolo } from '../logica/texto.ts';
import { AvisoDeLaCaja, ErrorDeLaCaja } from './AbrirCaja.tsx';
import { deEurosACentimos, enLaCasilla } from './dinero.ts';
import { idNuevo, pideEncargado, usarLaCaja, usarRecargarLaCaja } from '../ganchos/usarLaCaja.ts';
import { dichoSinInternet, estamosSinInternet } from '../sinInternet/laConexion.ts';
import { anadirALaCola } from '../sinInternet/laCola.ts';
import { abrirElCajonPorLaCaja, elPinPorLaCaja } from '../sinInternet/laCaja.ts';
import { Puntos, Teclado } from '../puerta/Teclado.tsx';
import { cifraDeLaTecla } from '../puerta/teclas.ts';
import { apuntarQuienAbrioElCajon, mirarElCajonYa } from '../ganchos/usarElCajon.ts';

/** En el orden de la maqueta aprobada (0179): cambio, meter y sacar. */
const PARA_QUE: readonly { readonly que: ParaQueSeAbre; readonly nombre: string }[] = [
  { que: 'cambio', nombre: 'Cambio' },
  { que: 'meter', nombre: 'Meter' },
  { que: 'sacar', nombre: 'Sacar' },
];

/**
 * **Abrir el cajón** (Anexo 11.6; Richi, 28-oct; maqueta del 9-nov, tramo 3): un solo botón para todo
 * lo que no es una venta, que **siempre pregunta para qué**. Cambio (sin importe), sacar o meter
 * dinero con su para qué. Queda con quién, cuándo y por qué, y sale en el X y en el Z. Si quien está
 * no puede, lo aprueba un encargado con su PIN ahí mismo.
 *
 * **Desde «Retirar»** (E2, 0152) llega ya rellenado: sacar, «A la caja fuerte» y lo que se propone.
 *
 * **Siempre con el PIN** (la caja 1.10.0, 0179; Richi, 10-dic: «pedir código y así se sabe quién ha
 * sido»): queda a nombre de quien lo teclea, aunque dentro esté otro. Si esa persona no puede abrirlo,
 * lo aprueba un encargado con el suyo. Sin internet, el PIN lo comprueba la caja (0124).
 */
export function AbrirElCajon({
  alAcabar,
  retirar = null,
}: {
  readonly alAcabar: () => void;
  /** Lo que se propone sacar a la caja fuerte, si se llega desde el aviso de retirar. */
  readonly retirar?: number | null;
}) {
  const { yo, cliente, seSubeCon, aparato } = usarSesion();
  const caja = usarLaCaja();
  const recargar = usarRecargarLaCaja();
  const [movimientoId, setMovimientoId] = useState(idNuevo);
  const [que, setQue] = useState<ParaQueSeAbre>('sacar');
  const [importe, setImporte] = useState(
    retirar === null || retirar <= 0 ? '' : enLaCasilla(retirar),
  );
  const [motivo, setMotivo] = useState<string>(
    retirar === null ? 'Un proveedor' : 'A la caja fuerte',
  );
  const [nota, setNota] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [fallo, setFallo] = useState<ErrorDeLaApi | null>(null);
  /** El PIN tecleado: se pide siempre, después de decir para qué. */
  const [pidiendoPin, setPidiendoPin] = useState(false);
  const [pin, setPin] = useState<string | null>(null);
  /** Si quien tecleó su PIN no puede, lo aprueba un encargado: su nombre, para decírselo. */
  const [aprobar, setAprobar] = useState<string | null>(null);
  const [hecho, setHecho] = useState<{
    readonly que: string;
    readonly quien: string;
    readonly hora: string;
  } | null>(null);

  if (caja.isLoading || caja.data === undefined) {
    return caja.error === null ? <Cargando que="la caja" /> : <ErrorDeLaCaja />;
  }
  if (caja.data.abierta === null) {
    return (
      <AvisoDeLaCaja
        titulo="La caja no está abierta"
        frase="Lo que se mete o se saca va a una caja abierta: ábrela primero."
        conAbrirCaja
        alVolver={alAcabar}
      />
    );
  }

  const motivos: readonly string[] = que === 'sacar' ? MOTIVOS_PARA_SACAR : MOTIVOS_PARA_METER;
  const centimos = deEurosACentimos(importe);
  const falta =
    que !== 'cambio' &&
    (centimos === null || centimos <= 0 || (motivo === 'Otro' && nota.trim().length < 2));

  const loHecho =
    que === 'cambio'
      ? 'Cajón abierto para dar cambio.'
      : `${que === 'sacar' ? 'Sacados' : 'Metidos'} ${eurosConSimbolo(centimos ?? 0)}: ${motivo === 'Otro' ? nota.trim() : motivo}.`;
  const laEntrada = {
    movimiento_id: movimientoId,
    que,
    ...(que === 'cambio'
      ? {}
      : {
          importe: centimos ?? 0,
          motivo,
          ...(nota.trim() === '' ? {} : { nota: nota.trim() }),
        }),
  };

  const elResumen =
    que === 'cambio'
      ? 'Para dar cambio'
      : `${que === 'sacar' ? 'Sacar' : 'Meter'} ${eurosConSimbolo(centimos ?? 0)} · ${motivo === 'Otro' ? nota.trim() : motivo}`;

  function acabar(quien: string): void {
    apuntarQuienAbrioElCajon(quien);
    mirarElCajonYa();
    setPidiendoPin(false);
    setAprobar(null);
    setHecho({
      que: loHecho,
      quien,
      hora: new Date(Date.now()).toLocaleTimeString('es-ES', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    });
  }

  /**
   * **Sin internet el cajón se abre igual** (0157): se apunta en el aparato, sale en «Cómo va» y en
   * el cierre, y sube al volver. El PIN lo comprueba la caja (0124): queda a nombre de quien lo
   * tecleó, si puede abrirlo.
   */
  async function hacerSinInternet(tecleado: string): Promise<ErrorDeLaApi | null> {
    const dice = await elPinPorLaCaja(tecleado);
    if (!dice.ok) {
      return dichoSinInternet(
        dice.porque === 'no_llega'
          ? 'Sin internet y sin llegar a la caja.'
          : 'La caja no reconoce ese PIN.',
        dice.porque === 'no_llega'
          ? 'El cajón lo abre la caja: mira que esté encendida.'
          : 'Prueba otra vez con tu PIN.',
      );
    }
    const puede =
      dice.permisos['accion.abrir_el_cajon'] === 'ver_y_editar' ||
      dice.permisos['accion.llevar_la_caja'] === 'ver_y_editar';
    if (!puede) {
      return dichoSinInternet(
        'Sin internet, el cajón lo abre quien puede llevar la caja.',
        'Que teclee su PIN un encargado.',
      );
    }
    const esOtro = dice.persona.id !== yo.personaId;
    anadirALaCola({
      id: movimientoId,
      nombre: 'mover_dinero',
      // A nombre de otro, con el PIN que tecleó, cifrado: así Estook sabe que fue esa persona (0210).
      entrada: esOtro
        ? { ...laEntrada, hecho_por: dice.persona.id, ...(await suPinCifrado(tecleado)) }
        : laEntrada,
      hechoEn: Date.now(),
      quien: { id: dice.persona.id, nombre: dice.persona.nombre },
      con: seSubeCon,
      que: loHecho,
    });
    await abrirElCajonPorLaCaja();
    acabar(dice.persona.nombre);
    return null;
  }

  /** El PIN cifrado con la clave del aparato; sin ella, nada, y lo sube un encargado (0210). */
  async function suPinCifrado(tecleado: string): Promise<{ readonly su_pin_cifrado?: string }> {
    const clave = aparato.clavePublica ?? null;
    return clave === null ? {} : { su_pin_cifrado: await cifrarElPin(clave, tecleado) };
  }

  /** Con el PIN de quien lo hace y, si hace falta, el del encargado que lo aprueba. */
  async function hacer(tecleado: string, delEncargado?: string): Promise<ErrorDeLaApi | null> {
    setFallo(null);
    if (estamosSinInternet() && delEncargado === undefined) return hacerSinInternet(tecleado);
    setOcupado(true);
    const respuesta = await cliente.ejecutar<{ quien: string | null }>('mover_dinero', {
      ...laEntrada,
      pin: tecleado,
      ...(delEncargado === undefined ? {} : { pin_del_encargado: delEncargado }),
    });
    setOcupado(false);
    if (!respuesta.ok && respuesta.error.codigo === 'sin_conexion' && delEncargado === undefined) {
      return hacerSinInternet(tecleado);
    }
    if (respuesta.ok) {
      acabar(respuesta.datos.quien ?? yo.nombre);
      await recargar();
      return null;
    }
    if (delEncargado === undefined && pideEncargado(respuesta.error)) {
      const quien = respuesta.error.detalle?.['quien'];
      setPin(tecleado);
      setAprobar(typeof quien === 'string' ? quien : yo.nombre);
      return null;
    }
    return respuesta.error;
  }

  if (aprobar !== null && pin !== null) {
    return (
      <LoApruebaUnEncargado
        que={
          que === 'cambio' ? 'Abrir el cajón' : que === 'sacar' ? 'Sacar dinero' : 'Meter dinero'
        }
        pide={aprobar}
        motivo={elResumen}
        alAprobar={(delEncargado) => hacer(pin, delEncargado)}
        alCancelar={() => {
          setAprobar(null);
          setPin(null);
        }}
      />
    );
  }

  if (pidiendoPin && hecho === null) {
    return (
      <TecleaTuPin
        frase={elResumen}
        alTeclear={hacer}
        alVolver={() => {
          setPidiendoPin(false);
        }}
      />
    );
  }

  if (hecho !== null) {
    return (
      <div className="flex flex-col items-start gap-e4">
        <span
          aria-hidden
          className="flex size-14 items-center justify-center rounded-redondo bg-bien text-cifra-media text-fondo"
        >
          ✓
        </span>
        <h2 className="text-pantalla font-bold">{hecho.que}</h2>
        <p className="text-texto-suave">
          A nombre de {hecho.quien}, a las {hecho.hora}. Sale en «Cómo va» y en el cierre.
        </p>
        <div className="flex flex-wrap gap-e3">
          <button
            type="button"
            onClick={() => {
              setHecho(null);
              setPin(null);
              setImporte('');
              setNota('');
              setMovimientoId(idNuevo());
            }}
            className="min-h-toque-cocina rounded-grande border-2 border-borde px-e5 font-bold"
          >
            Otra vez
          </button>
          <button
            type="button"
            onClick={alAcabar}
            className="min-h-toque-cocina rounded-grande bg-naranja px-e6 text-seccion font-bold text-sobre-naranja"
          >
            Listo
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="@container flex max-w-[32rem] flex-col gap-e4">
      {/* Los tres en fila si caben con la letra elegida; si no, uno debajo de otro (0162, entrega 4). */}
      <div
        className="grid grid-cols-1 gap-e2 @min-[27em]:grid-cols-3"
        role="group"
        aria-label="Para qué se abre"
      >
        {PARA_QUE.map((p) => (
          <button
            key={p.que}
            type="button"
            aria-pressed={que === p.que}
            onClick={() => {
              setQue(p.que);
              if (p.que !== 'cambio') {
                const lista: readonly string[] =
                  p.que === 'sacar' ? MOTIVOS_PARA_SACAR : MOTIVOS_PARA_METER;
                if (!lista.includes(motivo)) setMotivo(lista[0] ?? 'Otro');
              }
            }}
            className={`min-h-toque-cocina whitespace-nowrap rounded-redondo border-2 px-e2 font-bold ${
              que === p.que ? 'border-naranja bg-naranja-suave' : 'border-borde'
            }`}
          >
            {p.nombre}
          </button>
        ))}
      </div>

      {que === 'cambio' ? (
        <p className="text-texto-suave">
          Para cambiar un billete. Sin importe: solo queda apuntado quién y cuándo.
        </p>
      ) : (
        <>
          <label className="flex items-center justify-between gap-e3 rounded-grande border-2 border-borde bg-fondo px-e4 py-e2 focus-within:border-naranja">
            <span className="text-texto-suave">Cuánto</span>
            <input
              inputMode="decimal"
              value={importe}
              placeholder="0,00"
              onChange={(e) => {
                setImporte(e.currentTarget.value);
              }}
              className="w-[9ch] bg-transparent text-right text-cifra-larga font-bold tabular-nums outline-none"
            />
          </label>
          <div className="flex flex-col gap-e2">
            <span className="text-secundario font-bold text-texto-suave">Para qué</span>
            <div className="flex flex-wrap gap-e2" role="group" aria-label="Para qué">
              {motivos.map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={motivo === m}
                  onClick={() => {
                    setMotivo(m);
                  }}
                  className={`min-h-toque rounded-redondo border-2 px-e4 font-bold ${
                    motivo === m ? 'border-naranja bg-naranja-suave' : 'border-borde'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
          <label className="flex items-center justify-between gap-e3 rounded-grande border-2 border-borde bg-fondo px-e4 py-e2 focus-within:border-naranja">
            <span className="text-texto-suave">
              {motivo === 'Otro' ? 'Escribe para qué' : 'Nota, si quieres'}
            </span>
            <input
              value={nota}
              maxLength={120}
              onChange={(e) => {
                setNota(e.currentTarget.value);
              }}
              className="min-w-0 flex-1 bg-transparent text-right font-bold outline-none"
            />
          </label>
        </>
      )}

      {fallo !== null && <ErrorEnCristiano error={fallo} />}
      <button
        type="button"
        disabled={ocupado || falta}
        onClick={() => {
          setFallo(null);
          setPidiendoPin(true);
        }}
        className="min-h-toque-cocina rounded-grande bg-naranja text-seccion font-bold text-sobre-naranja disabled:opacity-50"
      >
        {ocupado
          ? 'Un momento…'
          : que === 'cambio'
            ? 'Abrir el cajón'
            : `${que === 'sacar' ? 'Sacar' : 'Meter'} ${centimos === null ? '' : eurosConSimbolo(centimos)}`}
      </button>
    </div>
  );
}

/**
 * **Teclea tu PIN** (0179): después de decir para qué, siempre. Con el teclado de la pantalla o el
 * del ordenador; con las cuatro cifras, se hace.
 */
function TecleaTuPin({
  frase,
  alTeclear,
  alVolver,
}: {
  readonly frase: string;
  readonly alTeclear: (pin: string) => Promise<ErrorDeLaApi | null>;
  readonly alVolver: () => void;
}) {
  const [pin, setPin] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);

  useEffect(() => {
    if (pin.length !== CIFRAS_DEL_PIN || ocupado) return;
    setOcupado(true);
    void alTeclear(pin).then((fallo) => {
      setOcupado(false);
      setPin('');
      setError(fallo);
    });
  }, [pin, ocupado, alTeclear]);

  const teclear = useCallback(
    (cifra: string) => {
      if (ocupado) return;
      setError(null);
      setPin((p) => (p.length >= CIFRAS_DEL_PIN ? p : `${p}${cifra}`));
    },
    [ocupado],
  );
  const borrar = useCallback(() => {
    setPin((p) => p.slice(0, -1));
  }, []);
  useEffect(() => {
    const alPulsar = (evento: KeyboardEvent) => {
      const tecla = cifraDeLaTecla(evento);
      if (tecla === 'borrar') borrar();
      else if (tecla !== null) teclear(tecla);
    };
    window.addEventListener('keydown', alPulsar);
    return () => {
      window.removeEventListener('keydown', alPulsar);
    };
  }, [teclear, borrar]);

  return (
    <div className="flex flex-col items-center gap-e4">
      <div className="flex flex-col items-center gap-e1 text-center">
        <span className="text-pantalla font-bold">Teclea tu PIN</span>
        <span className="text-texto-suave">{frase}</span>
      </div>
      {error !== null && <ErrorEnCristiano error={error} />}
      <Puntos tecleadas={pin.length} de={CIFRAS_DEL_PIN} />
      <div className="w-full max-w-[20rem]">
        <Teclado alTeclear={teclear} alBorrar={borrar} ocupado={ocupado} />
      </div>
      <button
        type="button"
        onClick={alVolver}
        className="min-h-toque px-e4 font-bold text-texto-suave"
      >
        Volver
      </button>
    </div>
  );
}
