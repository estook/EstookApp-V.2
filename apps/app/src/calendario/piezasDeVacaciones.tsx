import type { ReactNode } from 'react';
import { clases, type NombreDeDegradado } from '@estook/ui';
import { IconoChat, IconoEsperando, IconoMover, IconoPalmera } from '@estook/iconos';
import { CaraDe } from '../caras/CaraDe.tsx';
import { Dibujito } from '../piezas/deColor.tsx';
import { LISO_EN_COCINA, deSuColor } from '../piezas/suColor.ts';
import { deTalATal } from './comoSeDicen.ts';
import type { UnPaso, UnaSolicitud } from './contrato.ts';

/** Las piezas de las vacaciones que comparten Personal, Propuestas y la hoja de cambiarlas (0204). */

/** La franja de color de unas vacaciones: de quién y cuándo. */
export function Placa({
  nombre,
  personaId,
  titulo,
  debajo,
  de = 'vacaciones',
  sola = false,
}: {
  readonly nombre: string;
  readonly personaId?: string;
  readonly titulo: string;
  readonly debajo: string;
  /** Azul lo normal; lila lo que se está negociando. */
  readonly de?: NombreDeDegradado;
  /** Con las esquinas redondas de abajo también: dentro de una hoja. */
  readonly sola?: boolean;
}) {
  const Dibujo = de === 'vacaciones' ? IconoPalmera : IconoMover;
  return (
    <div
      className={clases(
        'relative flex items-center gap-e3 overflow-hidden px-e4 py-[14px] text-white',
        sola && 'rounded-[20px]',
        LISO_EN_COCINA,
      )}
      style={deSuColor(de)}
    >
      <Dibujo
        size={64}
        aria-hidden
        className="pointer-events-none absolute -bottom-[10px] -right-e1 opacity-25"
      />
      <span className="shrink-0 [&>*]:ring-2 [&>*]:ring-white/60">
        <CaraDe nombre={nombre} {...(personaId === undefined ? {} : { personaId })} tamano={44} />
      </span>
      <span className="relative min-w-0 flex-1">
        <b className="block text-[1.125rem] font-bold leading-tight first-letter:uppercase">
          {titulo}
        </b>
        <span className="block text-secundario leading-snug">{debajo}</span>
      </span>
    </div>
  );
}

/** Lo que ha dicho alguien, entre comillas. */
export function LoQueDice({ children }: { readonly children: string }) {
  return (
    <p className="flex items-start gap-e2 rounded-[14px] bg-fondo px-e3 py-[10px] text-secundario">
      <IconoChat size={18} aria-hidden className="mt-[1px] shrink-0 text-texto-suave" />
      <span className="min-w-0 [overflow-wrap:anywhere]">«{children}»</span>
    </p>
  );
}

/** Unas fechas en su pastilla: tachadas, si ya no valen. */
function Fechas({ de, viejas }: { readonly de: string; readonly viejas: boolean }) {
  return (
    <span
      className={clases(
        'mt-e1 inline-flex items-center gap-[7px] rounded-redondo px-e3 py-[5px] text-secundario font-semibold',
        viejas ? 'bg-fondo text-texto-suave line-through' : 'bg-info-suave text-info',
      )}
    >
      <IconoPalmera size={15} aria-hidden />
      {de}
    </span>
  );
}

const LO_QUE_HIZO: Readonly<Record<UnPaso['que'], string>> = {
  pide: 'pidió',
  pone: 'las puso',
  propone: 'propuso',
  propone_anular: 'propuso anularlas',
  deja_la_propuesta: 'retiró su propuesta',
  aprueba: 'las aprobó',
  rechaza: 'las rechazó',
  acepta: 'aceptó',
  sigue: 'sigue con las suyas',
  cambia: 'las cambió',
  anula: 'las anuló',
  baja: 'apuntó la baja',
  retira: 'las retiró',
};

/** Los pasos de unas de antes de la 0180, que no los guardó: salen de lo que dice la petición. */
function losPasosDe(s: UnaSolicitud, nombre: string): readonly UnPaso[] {
  if (s.pasos !== undefined && s.pasos.length > 0) return s.pasos;
  const pidio: UnPaso = {
    que: 'pide',
    quien: nombre,
    esSuyo: true,
    desde: s.desde,
    hasta: s.hasta,
    motivo: s.nota,
    cuando: s.pedidaEn,
  };
  if (s.propuestaDesde === null) return [pidio];
  return [
    pidio,
    {
      que: 'propone',
      quien: s.decididaPor ?? 'Quien lleva el local',
      esSuyo: false,
      desde: s.propuestaDesde,
      hasta: s.propuestaHasta,
      motivo: s.motivo,
      cuando: s.pedidaEn,
    },
  ];
}

/** Lo que se ha cruzado, en orden: quién pidió, quién propuso y a quién le toca contestar. */
export function ElCruce({
  solicitud,
  nombre,
  entero,
  personaId,
  esperando,
}: {
  readonly solicitud: UnaSolicitud;
  readonly nombre: string;
  /** Con sus apellidos: su cara es la misma que en la franja de arriba. */
  readonly entero: string;
  readonly personaId: string;
  readonly esperando: string | null;
}) {
  const pasos = losPasosDe(solicitud, nombre);
  const ultimaConFechas = pasos.findLastIndex((p) => p.desde !== null);
  return (
    <ol className="flex flex-col">
      {pasos.map((p, i) => (
        <Paso
          key={`${p.cuando}${String(i)}`}
          dibujo={
            <CaraDe
              nombre={p.esSuyo ? entero : p.quien}
              {...(p.esSuyo ? { personaId } : {})}
              tamano={34}
            />
          }
          conLinea={i < pasos.length - 1 || esperando !== null}
        >
          <b className="block font-semibold leading-snug">
            {p.quien} {LO_QUE_HIZO[p.que]}
          </b>
          {p.motivo !== null && (
            <span className="block text-secundario text-texto-suave">«{p.motivo}»</span>
          )}
          {p.desde !== null && p.hasta !== null && (
            <Fechas de={deTalATal(p.desde, p.hasta)} viejas={i < ultimaConFechas} />
          )}
        </Paso>
      ))}
      {esperando !== null && (
        <Paso
          dibujo={
            <span className="[&>span]:size-[34px]! [&>span]:rounded-redondo!">
              <Dibujito de="horas" chico>
                <IconoEsperando size={18} />
              </Dibujito>
            </span>
          }
          conLinea={false}
        >
          <b className="block font-semibold leading-[34px]">Esperando a {esperando}</b>
        </Paso>
      )}
    </ol>
  );
}

function Paso({
  dibujo,
  conLinea,
  children,
}: {
  readonly dibujo: ReactNode;
  readonly conLinea: boolean;
  readonly children: ReactNode;
}) {
  return (
    <li className="relative flex gap-e3 pb-e4 last:pb-0">
      {conLinea && (
        <span
          aria-hidden
          className="absolute bottom-0 left-[16px] top-[38px] w-[2px] rounded-redondo bg-borde"
        />
      )}
      <span className="shrink-0">{dibujo}</span>
      <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">{children}</div>
    </li>
  );
}
