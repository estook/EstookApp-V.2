import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { IconoFlechaDerecha, IconoHecho } from '@estook/iconos';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { Boton, ErrorEnCristiano, clases } from '@estook/ui';
import { RUTA_DE_LA_PUESTA } from './laPuesta.ts';
import { usarIrAUnAjuste } from '../ganchos/usarIrAUnAjuste.ts';
import { CLAVE_DE_COMO_VAN } from '../ganchos/usarLosAjustes.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import { enQueColor, loQueQueda, type LaCuenta, type UnPaso } from './comoVanLosAjustes.ts';
import { Caja, Chip, Ficha, FichaDelAjuste, FilasEnHueso, Hueso, Que } from './piezas.tsx';
import { conMedida } from './medidas.ts';

const COLOR_DEL_ARO = { mal: '#ff9d8f', bien: '#5fe0a3', queda: '#ff9a3d' } as const;

/** El aro: lo que ya está, de lo que hay que tener. Dentro, lo que queda o «8 de 12». */
function Aro({
  cuenta,
  lado,
  grosor,
}: {
  readonly cuenta: LaCuenta;
  readonly lado: number;
  readonly grosor: number;
}) {
  const radio = (76 - grosor) / 2;
  const vuelta = 2 * Math.PI * radio;
  const hecho = cuenta.todos === 0 ? 1 : cuenta.listos.length / cuenta.todos;
  const color = enQueColor(cuenta);
  return (
    <span aria-hidden className="aj-aro" style={conMedida({ aro: lado })}>
      <svg viewBox="0 0 76 76" fill="none" strokeWidth={grosor}>
        <circle cx="38" cy="38" r={radio} stroke="rgba(255,255,255,.2)" />
        <circle
          cx="38"
          cy="38"
          r={radio}
          stroke={COLOR_DEL_ARO[color]}
          strokeLinecap="round"
          strokeDasharray={`${String(vuelta * hecho)} ${String(vuelta)}`}
        />
      </svg>
      <b>
        {lado > 60 ? (
          <>
            {cuenta.listos.length}
            <small>de {cuenta.todos}</small>
          </>
        ) : color === 'bien' ? (
          <IconoHecho size={18} />
        ) : (
          cuenta.toca.length
        )}
      </b>
    </span>
  );
}

/** El botón de la lista, y en el móvil lo primero: **late mientras quede algo** (Richi, 1-ene). */
export function BotonDeLaPuesta({
  cuenta,
  abierta,
  alAbrir,
}: {
  /** Nula mientras se cuenta. */
  readonly cuenta: LaCuenta | null;
  readonly abierta: boolean;
  readonly alAbrir: () => void;
}) {
  const color = cuenta === null ? 'queda' : enQueColor(cuenta);
  return (
    <button
      type="button"
      aria-current={abierta ? 'page' : undefined}
      onClick={alAbrir}
      className={clases(
        'aj-marcha',
        color !== 'queda' && color,
        cuenta !== null && cuenta.toca.length > 0 && 'late',
      )}
    >
      {cuenta === null ? (
        <span aria-hidden className="aj-aro" style={conMedida({ aro: 46 })} />
      ) : (
        <Aro cuenta={cuenta} lado={46} grosor={8} />
      )}
      <Que
        titulo="Puesta en marcha"
        debajo={cuenta === null ? 'Mirando cómo va' : loQueQueda(cuenta)}
      />
      <IconoFlechaDerecha size={18} className="aj-flecha" aria-hidden />
    </button>
  );
}

/**
 * **Puesta en marcha** (0272; antes, «De un vistazo»): lo que falta, por orden; lo que está en marcha y no
 * depende de quien mira; y lo que ya está. Cada paso lleva a donde se hace, y al acabar se vuelve aquí.
 */
export function PuestaEnMarcha({
  cuenta,
  deEjemplo,
}: {
  readonly cuenta: LaCuenta | null;
  readonly deEjemplo: boolean;
}) {
  const { yo, cliente } = usarSesion();
  const cache = useQueryClient();
  const [dejando, setDejando] = useState<string | null>(null);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const ir = usarIrAUnAjuste();
  // Lo de Ajustes se abre y, al cerrarlo, se vuelve aquí; lo demás lleva a su pantalla.
  const irAUnPaso = (paso: UnPaso) => {
    ir(paso.ruta, RUTA_DE_LA_PUESTA);
  };

  if (cuenta === null) {
    return (
      <>
        <div aria-hidden className="aj-portada">
          <span className="aj-aro" style={conMedida({ aro: 84 })} />
          <span className="aj-dice">
            <small>Puesta en marcha</small>
            <Hueso ancho="70%" alto={24} />
          </span>
        </div>
        <div className="mt-e5">
          <FilasEnHueso que="cómo va tu local" />
        </div>
      </>
    );
  }

  async function dejar(ajuste: string) {
    setDejando(ajuste);
    setError(null);
    const respuesta = await cliente.ejecutar('dejar_un_ajuste_para_otro_dia', { ajuste });
    if (!respuesta.ok) setError(respuesta.error);
    else await cache.invalidateQueries({ queryKey: [CLAVE_DE_COMO_VAN] });
    setDejando(null);
  }

  const malos = cuenta.toca.slice(0, cuenta.mal);
  const suyos = cuenta.toca.slice(cuenta.mal);
  const primero = cuenta.toca[0];
  const color = enQueColor(cuenta);
  const sinEmpezar = cuenta.listos.length <= 1;
  const pasos = (losPasos: readonly UnPaso[]) => (
    <ol className="aj-pasos">
      {losPasos.map((paso) => (
        <li
          key={paso.id}
          className={clases(
            'aj-paso',
            paso === primero && 'primero',
            paso.estado === 'mal' && 'mal',
          )}
        >
          <FichaDelPaso paso={paso} lado={38} />
          <Que titulo={paso.que} debajo={paso.debajo} />
          <span className="aj-manda">
            {paso.sePuedeDejar && (
              <button
                type="button"
                className="aj-deja"
                aria-label={`Ahora no: ${paso.que}`}
                disabled={dejando !== null}
                onClick={() => {
                  void dejar(paso.id);
                }}
              >
                {dejando === paso.id ? 'Un momento…' : 'Ahora no'}
              </button>
            )}
            <Boton
              tamano="s"
              tono={paso === primero ? 'principal' : 'secundario'}
              aria-label={`${paso.boton}: ${paso.que}`}
              onClick={() => {
                irAUnPaso(paso);
              }}
            >
              {paso.boton}
            </Boton>
          </span>
        </li>
      ))}
    </ol>
  );

  return (
    <>
      <section aria-label="Cómo va" className={clases('aj-portada', color !== 'queda' && color)}>
        <Aro cuenta={cuenta} lado={84} grosor={7} />
        <div className="aj-dice">
          <small>Puesta en marcha</small>
          <h2>
            {cuenta.toca.length === 0 && cuenta.marcha.length === 0
              ? `${yo?.local?.nombre ?? 'Tu local'} está en marcha`
              : loQueQueda(cuenta)}
          </h2>
          <p>{loQueSeDice(cuenta, sinEmpezar)}</p>
        </div>
        {primero !== undefined && (
          <button
            type="button"
            className="aj-naranja"
            onClick={() => {
              irAUnPaso(primero);
            }}
          >
            {cuenta.mal > 0 ? 'Arreglarlo' : sinEmpezar ? 'Empezar' : 'Seguir'}
          </button>
        )}
      </section>

      {deEjemplo && (
        <p className="mt-e3 px-e1 text-secundario text-texto-suave">
          Es un local de ejemplo: lo que falta aquí no cuenta en el número de Ajustes.
        </p>
      )}
      {error !== null && (
        <div className="mt-e4">
          <ErrorEnCristiano error={error} />
        </div>
      )}
      {malos.length > 0 && (
        <>
          <h3 className="aj-sub">Hay que revisarlo</h3>
          {pasos(malos)}
        </>
      )}
      {suyos.length > 0 && (
        <>
          <h3 className="aj-sub">Te toca a ti</h3>
          {pasos(suyos)}
        </>
      )}
      {cuenta.marcha.length > 0 && (
        <>
          <h3 className="aj-sub">En marcha, sin que hagas nada</h3>
          <Caja>
            {cuenta.marcha.map((paso) => (
              <button
                key={paso.id}
                type="button"
                className="aj-fila"
                onClick={() => {
                  irAUnPaso(paso);
                }}
              >
                <FichaDelPaso paso={paso} lado={34} />
                <Que titulo={paso.que} debajo={paso.debajo} />
                <Chip estado="marcha" />
              </button>
            ))}
          </Caja>
        </>
      )}
      {cuenta.otroDia.length > 0 && (
        <>
          <h3 className="aj-sub">Para otro día</h3>
          <Caja>
            {cuenta.otroDia.map((paso) => (
              <div key={paso.id} className="aj-fila">
                <FichaDelPaso paso={paso} lado={34} />
                <Que titulo={paso.que} debajo={paso.debajo} />
                <Boton
                  tamano="s"
                  aria-label={`${paso.boton}: ${paso.que}`}
                  onClick={() => {
                    irAUnPaso(paso);
                  }}
                >
                  {paso.boton}
                </Boton>
              </div>
            ))}
          </Caja>
        </>
      )}
      {cuenta.listos.length > 0 && (
        <>
          <h3 className="aj-sub">
            Listo <span>{cuenta.listos.length}</span>
          </h3>
          <Caja>
            <div className="aj-listos">
              {cuenta.listos.map((paso) => (
                <button
                  key={paso.id}
                  type="button"
                  onClick={() => {
                    irAUnPaso(paso);
                  }}
                >
                  <FichaDelPaso paso={paso} lado={28} />
                  <span className="aj-nombre">{paso.que}</span>
                  <Chip estado="bien" />
                </button>
              ))}
              {cuenta.listos.length % 2 === 1 && <span aria-hidden className="aj-relleno" />}
            </div>
          </Caja>
        </>
      )}
    </>
  );
}

function FichaDelPaso({ paso, lado }: { readonly paso: UnPaso; readonly lado: number }) {
  if (paso.ajuste !== undefined) return <FichaDelAjuste ajuste={paso.ajuste} lado={lado} />;
  return paso.icono === undefined ? null : (
    <Ficha icono={paso.icono} color={paso.color ?? '#5a6568'} lado={lado} suave />
  );
}

function loQueSeDice(cuenta: LaCuenta, sinEmpezar: boolean): string {
  if (cuenta.mal > 0) return 'Lo demás sigue funcionando.';
  if (cuenta.toca.length > 0) {
    if (sinEmpezar && cuenta.toca.length > 1) return 'Empieza por el primero: van por orden.';
    return cuenta.marcha.length > 0
      ? 'Lo que está en marcha no depende de ti.'
      : 'Lo demás está listo.';
  }
  return cuenta.marcha.length > 0
    ? 'Falta lo que depende de otros. Te avisamos.'
    : 'No te falta nada por configurar.';
}
