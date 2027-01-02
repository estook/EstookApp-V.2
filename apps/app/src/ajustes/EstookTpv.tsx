import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  IconoAbrirFuera,
  IconoAparatos,
  IconoDescargar,
  IconoMovil,
  IconoServicio,
  type Icono,
} from '@estook/iconos';
import { DONDE_SE_DESCARGA_LA_CAJA, centimos, conSimbolo, planPorCodigo } from '@estook/dominio';
import { Boton } from '@estook/ui';
import type { Ajuste } from '../pantallas/lasSeccionesDeAjustes.ts';
import { DIRECCION_DE_ESTOOK_TPV } from '../pantallas/direccionDeEstookTpv.ts';
import { ElCodigoDeUnAparato } from '../servicio/VincularUnAparato.tsx';
import { usarMiSuscripcion } from '../ganchos/usarMiSuscripcion.ts';
import { masIva } from '../pago/contrato.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import { HojaDelAjuste } from './HojaDelAjuste.tsx';
import { AlPie, Ficha, Que } from './piezas.tsx';

const NARANJA = '#ff7a00';
/** Encima del naranja de marca, los iconos van en oscuro: el blanco no se lee. */
const ficha = (icono: Icono, lado: number, color = NARANJA) => (
  <span className="contents" style={color === NARANJA ? { color: '#111c1f' } : undefined}>
    <Ficha icono={icono} color={color} lado={lado} />
  </span>
);

/**
 * **Estook TPV en Ventas y canales** (0272; antes, el botón de la 0120 y una tarjeta de Conexiones): abrirlo,
 * vincular un aparato y **las dos descargas**, Windows y Android. La de Android se enciende cuando exista su
 * app. Con Esencial sale en gris y dice de qué plan es.
 *
 * Abrirlo no entra con la sesión de Estook (0107): lleva a su puerta, donde se vincula ese aparato.
 */
export function BloqueDeEstookTpv({
  conPro,
  conCobro,
  puedeVincular,
  pone,
  alAbrir,
}: {
  readonly conPro: boolean;
  /** Si su plan cobra con tarjeta: entonces el de Android también cobra. */
  readonly conCobro: boolean;
  readonly puedeVincular: boolean;
  readonly pone: string | undefined;
  /** Vincular un aparato o, con Esencial, lo que gana con Pro. */
  readonly alAbrir: () => void;
}) {
  if (!conPro) {
    return (
      <section id="estook-tpv" aria-label="Estook TPV" className="aj-tpv pro">
        <div className="aj-tpv-a">
          <Ficha icono={IconoServicio} color={NARANJA} lado={46} suave />
          <Que titulo="Estook TPV" debajo="Sala, cocina y caja, unidas a Estook. Es de Pro" />
          <Boton tamano="s" onClick={alAbrir}>
            Ver Pro
          </Boton>
        </div>
      </section>
    );
  }
  return (
    <section id="estook-tpv" aria-label="Estook TPV" className="aj-tpv">
      <div className="aj-tpv-a">
        {ficha(IconoServicio, 46)}
        <Que titulo="Estook TPV" debajo={pone ?? 'Sala, cocina y caja'} />
        <span className="aj-botones">
          <a className="aj-naranja" href={DIRECCION_DE_ESTOOK_TPV}>
            Abrir
          </a>
          {puedeVincular && (
            <button type="button" className="aj-hueco" onClick={alAbrir}>
              Vincular un aparato
            </button>
          )}
        </span>
      </div>
      <div className="aj-bajas">
        <Descarga
          icono={IconoAparatos}
          nombre="Para Windows"
          paraQue="El ordenador de la caja: imprime, abre el cajón y sigue sin internet"
        >
          <a className="aj-naranja" href={DONDE_SE_DESCARGA_LA_CAJA}>
            <IconoDescargar size={16} aria-hidden />
            Descargar
          </a>
        </Descarga>
        <Descarga
          icono={IconoMovil}
          nombre="Para Android"
          color="#4a5660"
          paraQue={`El móvil de la sala o un TPV con impresora${conCobro ? ', y cobra con tarjeta' : ''}`}
        >
          <span className="aj-chip pronto">Próximamente</span>
        </Descarga>
      </div>
      <p className="aj-tpv-n">
        En un iPad o en cualquier otro aparato, ábrelo en estook.com/tpv y toca «Instalar».
      </p>
    </section>
  );
}

function Descarga({
  icono,
  nombre,
  paraQue,
  color,
  children,
}: {
  readonly icono: Icono;
  readonly nombre: string;
  readonly paraQue: string;
  readonly color?: string;
  readonly children: ReactNode;
}) {
  return (
    <div className="aj-baja">
      {ficha(icono, 38, color)}
      <Que titulo={nombre} debajo={paraQue} />
      {children}
    </div>
  );
}

/** «Vincular un aparato»: qué va a ser y su código; y cómo se hace, en tres pasos. */
export function LaHojaDeVincular({
  ajuste,
  alCerrar,
}: {
  readonly ajuste: Ajuste;
  readonly alCerrar: () => void;
}) {
  return (
    <HojaDelAjuste
      ajuste={{ ...ajuste, nombre: 'Vincular un aparato' }}
      pie="guardar"
      alCerrar={alCerrar}
    >
      <div className="flex flex-col gap-e4">
        <ElCodigoDeUnAparato alAcabar={alCerrar} />
        <details className="text-secundario">
          <summary className="min-h-toque cursor-pointer py-e1 font-semibold">
            Cómo se hace, en tres pasos
          </summary>
          <ol className="mt-e1 flex list-decimal flex-col gap-e1 pl-e4 text-texto-suave">
            <li>
              Abre Estook TPV en ese aparato. En el ordenador de la caja, antes{' '}
              <a className="underline" href={DONDE_SE_DESCARGA_LA_CAJA}>
                descárgalo para Windows
              </a>
              .
            </li>
            <li>
              Toca «Tengo un código» y escríbelo. O «Es el primero: entro con mi correo», si es la
              primera caja.
            </li>
            <li>Cada persona entra con su PIN, el mismo con el que ficha.</li>
          </ol>
        </details>
      </div>
    </HojaDelAjuste>
  );
}

/**
 * Dónde se explica Estook TPV. Hasta que su página de la web se abra, estook.com tal cual (0120).
 */
const DONDE_SE_EXPLICA_ESTOOK_TPV = 'https://estook.com/';

/** Lo que gana el local con Estook TPV, unido a Estook (Richi: «que lo venda bien»). */
const LO_QUE_GANA = [
  'Los camareros piden desde su móvil, y la mesa llega sola a cocina y barra, en pantalla o en papel.',
  'Cobras en la mesa o en la caja: el cajón se abre solo y la caja se cierra sin apuntar nada.',
  'Lo vendido baja solo del almacén: sabes lo que gastas, lo que falta y lo que se escapa.',
  'El food cost de verdad, plato a plato, y Fogón te avisa de lo que no cuadra.',
] as const;

/** Con Esencial: lo que gana con Pro (0120). Quien no lleva la suscripción lee quién puede cambiarla. */
export function LaHojaDePro({
  ajuste,
  alCerrar,
}: {
  readonly ajuste: Ajuste;
  readonly alCerrar: () => void;
}) {
  const { yo } = usarSesion();
  const navegar = useNavigate();
  const laLlevo = yo?.cuenta?.laLlevo === true;
  const suya = usarMiSuscripcion(laLlevo);
  const pro = planPorCodigo('pro');
  return (
    <HojaDelAjuste
      ajuste={{ ...ajuste, nombre: 'Actualiza a Pro para cobrar con nuestro TPV' }}
      pie={laLlevo ? 'guardar' : 'nada'}
      alCerrar={alCerrar}
    >
      <div className="flex flex-col gap-e3">
        <p className="text-texto-suave">
          Estook TPV es la caja de tu local, unida a la Estook que ya usas: lo que vendes entra
          solo, y sabes lo que te deja cada plato.
        </p>
        <ul className="flex flex-col gap-e2">
          {LO_QUE_GANA.map((linea) => (
            <li key={linea} className="grid grid-cols-[1.25rem_minmax(0,1fr)] gap-e2">
              <span aria-hidden className="font-bold text-bien">
                ✓
              </span>
              {linea}
            </li>
          ))}
        </ul>
        {pro !== undefined && (
          <p className="rounded-grande bg-naranja-suave px-e3 py-e2 tabular-nums">
            <strong>Pro · {conSimbolo(centimos(pro.alMesPorLocal))}</strong>
            {masIva(suya.data)} al mes por local.
          </p>
        )}
        {!laLlevo && (
          <p className="text-secundario text-texto-suave">
            El plan lo cambia quien lleva la suscripción de tu negocio.
          </p>
        )}
        <a
          href={DONDE_SE_EXPLICA_ESTOOK_TPV}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-toque items-center gap-e1 self-start font-semibold text-texto underline underline-offset-4"
        >
          Aprende más sobre Estook TPV
          <IconoAbrirFuera size={16} />
        </a>
        <AlPie>
          <Boton
            tono="principal"
            onClick={() => {
              void navegar('/ajustes/suscripcion');
            }}
          >
            Pasar a Pro
          </Boton>
        </AlPie>
      </div>
    </HojaDelAjuste>
  );
}
