import type { ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { puedeEditar, puedeVer } from '@estook/permisos';
import { Cargando, LogoDePlataforma } from '@estook/ui';
import { IconoMovil } from '@estook/iconos';
import { usarSesion } from '../sesion/Sesion.tsx';
import { TuCartaSubida } from '../pantallas/TuCartaSubida.tsx';
import { TuCartaYSuQr } from '../pantallas/TuCartaYSuQr.tsx';
import { ElegirPlatos } from './ElegirPlatos.tsx';
import { IntegrarEnTuWeb } from './IntegrarEnTuWeb.tsx';
import { PedidosOnline } from './PedidosOnline.tsx';
import { TuCartaOnline } from './TuCartaOnline.tsx';
import { UberEatsEnLaCarta } from './UberEatsEnLaCarta.tsx';
import { usarLaCartaEnUber } from './laCartaEnUber.ts';
import { usarMiTiendaOnline } from './laTiendaOnline.ts';
import { SenalDeOnline } from './piezasDeCartaOnline.tsx';

/**
 * **Carta › Carta online** (0185, maqueta 3; 0190, la parte 2): lo que ven tus clientes fuera del local, en un
 * solo sitio, con una pestaña para cada cosa (0262):
 *
 *   · **Tu QR y tu web**: el QR de siempre y lo que enseña tu carta.
 *   · **Pedidos online** (0265): tu tienda, `estook.com/pedir/<local>`. Con Estook TPV.
 *   · **Uber Eats** (M29 · 2, la 0192): solo con la tienda conectada en Estook TPV › Integraciones.
 *
 * De ellas salen dos pantallas de dentro: **Elegir platos**, que dice qué se vende en cada sitio, e
 * **Integrar en tu web**. Todo va en la dirección (`?en=`), para volver a ello al recargar.
 *
 * Subir la carta es de quien lleva el local, como en Ajustes: los demás ven el QR.
 */
const PESTANAS = ['qr', 'online', 'uber'] as const;
type LaPestana = (typeof PESTANAS)[number];

export function CartaOnline() {
  const { permisos } = usarSesion();
  const [buscar, setBuscar] = useSearchParams();
  const conLaCarta = puedeVer(permisos, 'app.carta');
  const uber = usarLaCartaEnUber(true);
  const { tienda, leyendo } = usarMiTiendaOnline(conLaCarta);
  const enUber = uber.data?.conectada === true ? uber.data : null;
  const pedida = buscar.get('en');
  const desde = PESTANAS.find((p) => p === buscar.get('desde')) ?? 'qr';

  const ir = (en: LaPestana) => {
    setBuscar(en === 'qr' ? {} : { en }, { replace: true });
  };
  // A las de dentro se entra dejando la vuelta puesta: la flecha del navegador también vuelve.
  const entrar = (en: 'elegir' | 'integrar', desdeCual: LaPestana) => {
    setBuscar({ en, desde: desdeCual });
  };

  const empezada = tienda !== null && tienda.ajustes.empezadaEn !== null;
  const uberEmpezada = enUber?.empezada === true ? enUber : null;
  const hayQueElegir = empezada || uberEmpezada !== null;

  // Mientras no se sabe si está, se espera: enseñar otra pestaña y cambiarla después es un salto.
  const esperando =
    (pedida === 'uber' && uber.isPending) ||
    ((pedida === 'online' || pedida === 'integrar') && leyendo) ||
    (pedida === 'elegir' && (leyendo || uber.isPending));
  if (esperando) return <Cargando que="tu carta online" lineas={6} />;

  if (pedida === 'elegir' && hayQueElegir) {
    return (
      <ElegirPlatos
        tienda={empezada ? tienda : null}
        uber={uberEmpezada}
        volverA={{ qr: 'Tu QR y tu web', online: 'Pedidos online', uber: 'Uber Eats' }[desde]}
        alVolver={() => {
          ir(desde);
        }}
      />
    );
  }
  if (pedida === 'integrar' && empezada && tienda.direccion !== null) {
    return (
      <IntegrarEnTuWeb
        tienda={tienda}
        direccion={tienda.direccion}
        alVolver={() => {
          ir('online');
        }}
      />
    );
  }

  const elegida: LaPestana =
    pedida === 'uber' && enUber !== null
      ? 'uber'
      : pedida === 'online' && tienda !== null
        ? 'online'
        : 'qr';
  return (
    <div className="flex flex-col gap-e4">
      {(enUber !== null || tienda !== null) && (
        <div
          role="tablist"
          aria-label="Dónde está tu carta"
          className="grid w-full auto-cols-fr grid-flow-col rounded-redondo bg-fondo p-[3px] shadow-[inset_0_0_0_1px_var(--color-borde)] sm:inline-flex sm:w-auto sm:self-end"
        >
          <Pestana
            elegida={elegida === 'qr'}
            nombre="Tu QR y tu web"
            corto="QR"
            alElegir={() => {
              ir('qr');
            }}
          >
            <IconoMovil size={16} aria-hidden />
          </Pestana>
          {tienda !== null && (
            <Pestana
              elegida={elegida === 'online'}
              nombre="Pedidos online"
              corto="Online"
              alElegir={() => {
                ir('online');
              }}
            >
              <SenalDeOnline tam={20} />
            </Pestana>
          )}
          {enUber !== null && (
            <Pestana
              elegida={elegida === 'uber'}
              nombre="Uber Eats"
              corto="Uber"
              aviso={enUber.cambios.length > 0}
              alElegir={() => {
                ir('uber');
              }}
            >
              <LogoDePlataforma id="uber_eats" tam={20} />
            </Pestana>
          )}
        </div>
      )}
      {elegida === 'uber' && enUber !== null ? (
        <UberEatsEnLaCarta
          carta={enUber}
          alElegir={() => {
            entrar('elegir', 'uber');
          }}
        />
      ) : elegida === 'online' && tienda !== null ? (
        <PedidosOnline
          tienda={tienda}
          alElegir={() => {
            entrar('elegir', 'online');
          }}
          alIntegrar={() => {
            entrar('integrar', 'online');
          }}
        />
      ) : // La carta online (M12, la 0194): el QR, qué enseña, sus botones y su diseño. Quien no
      // lleva la carta ve lo de antes: el QR y, si lleva el local, la carta subida.
      conLaCarta ? (
        <TuCartaOnline
          tienda={empezada ? tienda : null}
          enUber={uberEmpezada}
          alElegir={() => {
            entrar('elegir', 'qr');
          }}
        />
      ) : (
        <>
          <TuCartaYSuQr />
          {puedeEditar(permisos, 'app.ajustes') && <TuCartaSubida titulo="Tu carta subida" />}
        </>
      )}
    </div>
  );
}

function Pestana({
  elegida,
  nombre,
  corto,
  aviso = false,
  alElegir,
  children,
}: {
  readonly elegida: boolean;
  readonly nombre: string;
  /** Lo que cabe en un móvil. */
  readonly corto: string;
  readonly aviso?: boolean;
  readonly alElegir: () => void;
  readonly children: ReactNode;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={elegida}
      aria-label={nombre}
      onClick={alElegir}
      className={`inline-flex min-h-[44px] items-center justify-center gap-[7px] whitespace-nowrap rounded-redondo px-e3 text-secundario font-semibold transition-[background,color,box-shadow] sm:min-h-[38px] ${
        elegida
          ? 'bg-superficie text-texto [box-shadow:var(--sombra-tarjeta)]'
          : 'text-texto-suave hover:text-texto'
      }`}
    >
      {children}
      <span aria-hidden className="sm:hidden">
        {corto}
      </span>
      <span aria-hidden className="hidden sm:inline">
        {nombre}
      </span>
      {aviso && <i aria-hidden className="size-[7px] rounded-full bg-naranja" />}
    </button>
  );
}
