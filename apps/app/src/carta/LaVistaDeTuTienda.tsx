import { Fragment, type CSSProperties, type ReactNode } from 'react';
import {
  elEnlaceDeLaTienda,
  elTextoSobreElColor,
  type FormaEnSuWeb,
  type PuertaDeLaTienda,
} from '@estook/dominio';
import { IconoAnadir, IconoFlechaAbajo, IconoParaLlevar } from '@estook/iconos';
import { clases, comoEuros } from '@estook/ui';
import { MARGEN, elCaminoDelQr, type MatrizDelQr } from '@estook/ui/qr';
import { laPortadaDe, type MiTiendaOnline } from './laTiendaOnline.ts';
import { LogoDelLocal } from './piezasDeCartaOnline.tsx';

/**
 * **Cómo queda la tienda en cada sitio** (0262 y 0265): un dibujo de la web del local, de un mensaje, de su
 * ficha de Google o del cartel con el QR, con su logo, su color, su portada y sus platos. Es la derecha de la
 * maqueta de «Integrar en tu web». Va siempre en claro: son páginas de fuera, no de Estook.
 */
export function LaVistaDeTuTienda({
  tienda,
  color,
  puerta,
  forma,
  texto,
  enElMovil,
  matriz,
}: {
  readonly tienda: MiTiendaOnline;
  readonly color: string;
  readonly puerta: PuertaDeLaTienda;
  readonly forma: FormaEnSuWeb;
  readonly texto: string;
  readonly enElMovil: boolean;
  readonly matriz: MatrizDelQr | null;
}) {
  const sobre = elTextoSobreElColor(color);
  const portada = laPortadaDe(tienda);
  const estrecha = puerta === 'enlace' || (puerta === 'web' && enElMovil);
  const donde = {
    web: tienda.web === null ? 'Tu web' : sinAdornos(tienda.web),
    enlace: 'Un mensaje',
    google: 'Tu ficha en Google',
    qr: 'Para imprimir',
  }[puerta];
  return (
    <div
      role="img"
      aria-label={`Así queda: ${donde}`}
      className={clases(
        'flex h-[290px] flex-col overflow-hidden rounded-[18px] border border-borde bg-white text-[13px] text-[#1b1512] [box-shadow:var(--sombra-tarjeta)]',
        estrecha && 'lg:mx-auto lg:w-[332px]',
        puerta === 'google' ? 'lg:h-[390px]' : 'lg:h-[540px]',
      )}
      style={{ '--mc': color, '--mt': sobre, colorScheme: 'light' } as CSSProperties}
    >
      <div className="flex h-9 shrink-0 items-center gap-[6px] bg-[#ebe7df] px-e3">
        {puerta === 'web' &&
          !enElMovil &&
          [0, 1, 2].map((i) => (
            <i key={i} className="hidden size-[9px] rounded-full bg-[#c9c2b6] lg:block" />
          ))}
        <span className="flex h-[22px] min-w-0 flex-1 items-center rounded-full bg-white px-[10px] text-[11.5px] text-[#5b534a] lg:ml-e2">
          <span className="truncate">{donde}</span>
        </span>
      </div>
      {puerta === 'qr' ? (
        <div className="grid flex-1 place-items-center bg-[var(--mc)] text-center text-[var(--mt)]">
          <div className="px-e4">
            <div className="mx-auto mb-e3 w-[128px] rounded-[24px] bg-white p-e3 lg:w-[190px]">
              {matriz !== null && <ElQr matriz={matriz} />}
            </div>
            <strong className="block text-[22px] leading-tight">Pide para llevar</strong>
            <span className="opacity-85">{tienda.nombre}</span>
          </div>
        </div>
      ) : puerta === 'enlace' ? (
        <div className="flex min-h-0 flex-1 flex-col bg-[#e9e4da]">
          <div className="mx-e4 my-e4 max-w-[300px] shrink-0 overflow-hidden rounded-[18px_18px_18px_5px] bg-white shadow-[0_10px_26px_-14px_rgba(0,0,0,0.5)]">
            <p className="px-[14px] pt-[10px] text-[13.5px]">Ya puedes pedir desde el móvil:</p>
            <Foto foto={portada} className="mt-[10px] flex h-[76px] items-end p-[10px] lg:h-24">
              <LogoDelLocal logo={tienda.logo} nombre={tienda.nombre} color={color} tam={34} />
            </Foto>
            <div className="px-[14px] pb-e3 pt-[10px]">
              <b className="block truncate text-[14px]">{tienda.nombre} · Pide online</b>
              <small className="block text-[12px] text-[#6b6158]">{comoSeEntrega(tienda)}</small>
              <small className="block truncate text-[12px] text-[#6b6158]">
                {tienda.direccion !== null &&
                  elEnlaceDeLaTienda(tienda.direccion).replace('https://', '')}
              </small>
            </div>
          </div>
          <div className="hidden min-h-0 flex-1 flex-col lg:flex">
            <p className="mb-[10px] flex items-center justify-center gap-[6px] text-[12.5px] font-semibold text-[#5b534a]">
              Al tocarlo se abre tu tienda <IconoFlechaAbajo size={15} aria-hidden />
            </p>
            <div className="mx-[26px] min-h-0 flex-1 overflow-hidden rounded-t-[20px] bg-[#f6f4ef] shadow-[0_-6px_26px_-14px_rgba(0,0,0,0.5)]">
              <LaTiendaEnPequeno tienda={tienda} portada={portada} cuantos={3} />
            </div>
          </div>
        </div>
      ) : puerta === 'google' ? (
        <div className="flex-1 bg-[#eef1f4]">
          <div className="m-e4 overflow-hidden rounded-[18px] bg-white shadow-[0_10px_26px_-14px_rgba(0,0,0,0.4)]">
            <Foto foto={portada} className="h-[78px] lg:h-[150px]" />
            <div className="px-e4 pb-e4 pt-[14px]">
              <b className="block truncate text-[19px]">{tienda.nombre}</b>
              <small className="mb-e3 mt-[2px] block text-[12.5px] text-[#6b6158]">
                Restaurante
              </small>
              <div className="flex gap-e2 text-[12.5px] font-bold">
                <span className="rounded-full bg-[#1a56c4] px-[15px] py-[10px] text-white">
                  Pedir online
                </span>
                <span className="rounded-full border border-[#d9d2c6] px-[15px] py-[10px]">
                  Cómo llegar
                </span>
                <span className="hidden rounded-full border border-[#d9d2c6] px-[15px] py-[10px] lg:block">
                  Llamar
                </span>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <SuWeb
          tienda={tienda}
          portada={portada}
          forma={forma}
          texto={texto}
          enElMovil={enElMovil}
        />
      )}
    </div>
  );
}

function SuWeb({
  tienda,
  portada,
  forma,
  texto,
  enElMovil,
}: {
  readonly tienda: MiTiendaOnline;
  readonly portada: string | null;
  readonly forma: FormaEnSuWeb;
  readonly texto: string;
  readonly enElMovil: boolean;
}) {
  const dentro = forma === 'dentro';
  return (
    <div className="relative min-h-0 flex-1 overflow-hidden">
      <Foto
        foto={portada}
        oscura
        className={clases(
          'flex h-[88px] flex-col justify-between px-[14px] py-[9px] text-white lg:px-[18px] lg:py-[14px]',
          dentro ? 'lg:h-24' : 'lg:h-[180px]',
        )}
      >
        <nav className="flex gap-[14px] text-[11.5px] font-semibold">
          <b className="mr-auto truncate text-[13px] uppercase">{tienda.nombre}</b>
          <span>Carta</span>
          {!enElMovil && (
            <>
              <span className="hidden lg:inline">Reservas</span>
              <span className="hidden lg:inline">Contacto</span>
            </>
          )}
        </nav>
        <strong className="hidden max-w-[170px] text-[22px] leading-[1.1] lg:block">
          {dentro ? 'Haz tu pedido' : 'Tu página de siempre'}
        </strong>
      </Foto>
      {dentro ? (
        <div className="mx-e4 my-e3 overflow-hidden rounded-[16px] border border-[#e3ded5] bg-[#f6f4ef] pb-e1">
          <LaTiendaEnPequeno tienda={tienda} portada={portada} cuantos={4} />
        </div>
      ) : (
        <>
          <div aria-hidden className="grid max-w-[148px] gap-e2 px-[18px] py-[18px]">
            {[100, 82, 92, 60].map((ancho) => (
              <i
                key={ancho}
                className="h-[9px] rounded-full bg-[#ece8e0]"
                style={{ width: `${String(ancho)}%` }}
              />
            ))}
          </div>
          <div
            className={clases(
              'absolute bottom-[66px] left-[14px] right-[14px] top-[44px] overflow-hidden rounded-[18px] bg-[#f6f4ef] shadow-[0_24px_50px_-16px_rgba(0,0,0,0.65)] lg:bottom-[72px] lg:top-[62px]',
              !enElMovil && 'lg:left-auto lg:w-[236px]',
            )}
          >
            <LaTiendaEnPequeno tienda={tienda} portada={portada} cuantos={5} />
          </div>
          <span className="absolute bottom-[10px] right-e4 flex min-h-[44px] items-center gap-e2 rounded-full bg-[var(--mc)] px-[18px] font-bold text-[var(--mt)] shadow-[0_12px_26px_-10px_rgba(0,0,0,0.6)] lg:bottom-e4">
            <IconoParaLlevar size={18} aria-hidden />
            {texto}
          </span>
        </>
      )}
    </div>
  );
}

/** La tienda, en pequeño: la portada y los primeros platos que vende. */
function LaTiendaEnPequeno({
  tienda,
  portada,
  cuantos,
}: {
  readonly tienda: MiTiendaOnline;
  readonly portada: string | null;
  readonly cuantos: number;
}) {
  // Los primeros que vende, con el nombre de su sección encima.
  const platos = tienda.secciones
    .flatMap((s) =>
      s.platos
        .filter((p) => p.va && p.precio !== null)
        .map((p, i) => ({ ...p, seccion: i === 0 ? s.nombre : null })),
    )
    .slice(0, cuantos);
  return (
    <>
      <Foto
        foto={portada}
        className="flex h-[50px] items-end px-e3 py-e2 text-white lg:h-[78px] lg:px-[14px] lg:py-e3"
      >
        <b className="truncate text-[15px] font-extrabold leading-tight">{tienda.nombre}</b>
      </Foto>
      {platos.length === 0 && (
        <p className="p-e3 text-[12.5px] text-[#6b6158]">
          Aquí salen los platos que vendas online.
        </p>
      )}
      {platos.map((p) => (
        <Fragment key={p.id}>
          {p.seccion !== null && (
            <p className="truncate px-e3 pb-e1 pt-e2 text-[13.5px] font-bold">{p.seccion}</p>
          )}
          <div className="mx-[9px] mb-[6px] flex items-center gap-[10px] rounded-[14px] bg-white p-[5px]">
            {p.miniatura !== null && (
              <img
                src={p.miniatura}
                alt=""
                className="size-10 shrink-0 rounded-[10px] object-cover"
              />
            )}
            <span className={clases('min-w-0 flex-1', p.miniatura === null && 'pl-e2')}>
              <b className="block truncate text-[12.5px] font-semibold">{p.nombre}</b>
              <small className="text-[12px] font-bold">{comoEuros(p.precio)}</small>
            </span>
            <span className="grid size-[34px] shrink-0 place-items-center rounded-full bg-[var(--mc)] text-[var(--mt)]">
              <IconoAnadir size={17} strokeWidth={2.6} aria-hidden />
            </span>
          </div>
        </Fragment>
      ))}
    </>
  );
}

/** Una foto de fondo, con el velo que deja leer lo de encima. Sin foto, el color de la tienda. */
function Foto({
  foto,
  oscura = false,
  className,
  children,
}: {
  readonly foto: string | null;
  readonly oscura?: boolean;
  readonly className: string;
  readonly children?: ReactNode;
}) {
  const velo = oscura
    ? 'linear-gradient(180deg,rgba(0,0,0,0.45),rgba(0,0,0,0.6))'
    : 'linear-gradient(180deg,rgba(0,0,0,0.18),rgba(0,0,0,0.62))';
  return (
    <div
      className={clases('bg-[var(--mc)] bg-cover bg-center', className)}
      style={{ backgroundImage: foto === null ? velo : `${velo}, url("${foto}")` }}
    >
      {children}
    </div>
  );
}

function ElQr({ matriz }: { readonly matriz: MatrizDelQr }) {
  const lado = matriz.length + MARGEN * 2;
  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${String(lado)} ${String(lado)}`}
      shapeRendering="crispEdges"
      className="block h-auto w-full"
    >
      <path fill="#000" d={elCaminoDelQr(matriz, MARGEN)} />
    </svg>
  );
}

function comoSeEntrega({ ajustes }: MiTiendaOnline): string {
  if (ajustes.recoger && ajustes.aDomicilio) return 'Para recoger o a domicilio';
  return ajustes.aDomicilio ? 'A domicilio' : 'Para recoger';
}

const sinAdornos = (web: string) => web.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');
