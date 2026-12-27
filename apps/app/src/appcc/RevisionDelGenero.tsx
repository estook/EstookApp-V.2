import { useState } from 'react';
import {
  BotonDelAppcc,
  FilaDelControl,
  Heroe,
  RevisarElGenero,
  TarjetaDeFilas,
  usarHacerEnElAppcc,
  type LaRevision,
} from '@estook/appcc';
import { ErrorEnCristiano } from '@estook/ui';
import { IconoInspeccion, IconoReloj, IconoTermometro } from '@estook/iconos';
import { usarElAppccDeHoy } from '../ganchos/usarElAppcc.ts';
import { usarLectura } from '../ganchos/usarLectura.ts';
import { LaPuerta } from './LaPuerta.tsx';

/**
 * «Revisión del género», al acabar de registrar una compra (0236, lámina 6): ahora, más tarde o no.
 *
 * **Se ofrece, no se exige**: si el local no lleva el APPCC, si a esta persona no le toca o si lo que ha
 * llegado no pide mirarse (solo bebidas), aquí no sale nada. Y si la pregunta falla, tampoco: la compra ya está.
 */
export function RevisionDelGenero({ albaranId }: { readonly albaranId: string }) {
  return (
    <LaPuerta>
      <LaRevisionDelGenero albaranId={albaranId} />
    </LaPuerta>
  );
}

function LaRevisionDelGenero({ albaranId }: { readonly albaranId: string }) {
  const lectura = usarLectura<{ readonly revision: LaRevision | null }>('appcc_del_pedido', {
    albaran_id: albaranId,
  });
  const revision = lectura.data?.revision ?? null;
  const hoy = usarElAppccDeHoy(revision !== null);
  const { hacer, haciendo, error } = usarHacerEnElAppcc();
  const [revisando, setRevisando] = useState(false);
  const [quedo, setQuedo] = useState<'tarde' | 'no' | null>(null);

  if (revision === null || !revision.hace) return null;
  if (quedo !== null || (revision.hecha && !revisando)) {
    return (
      <TarjetaDeFilas>
        <FilaDelControl
          tipo={quedo === null ? 'bien' : 'genero'}
          titulo={quedo === null ? 'Género revisado' : 'Género sin revisar'}
          debajo={
            quedo === null
              ? 'Ya está en el APPCC de hoy.'
              : quedo === 'tarde'
                ? 'Está en APPCC, Hoy, con su botón «Revisar».'
                : 'Queda apuntado así en el APPCC.'
          }
        />
      </TarjetaDeFilas>
    );
  }
  return (
    <>
      {error !== null && <ErrorEnCristiano error={error} />}
      <Heroe
        titulo={
          <span className="flex items-center gap-[13px]">
            <span
              aria-hidden
              className="grid size-[48px] shrink-0 place-items-center rounded-[15px] bg-white/15"
            >
              <IconoInspeccion size={24} />
            </span>
            <span className="min-w-0">
              <span className="block text-[1.25rem] leading-tight">Revisión del género</span>
              <span className="block text-[0.90625rem] font-medium tracking-normal text-white/90">
                {revision.mide ? 'Temperatura y envases' : 'Envases y aspecto'}
              </span>
            </span>
          </span>
        }
      >
        <div className="flex flex-col gap-[10px]">
          <BotonDelAppcc
            alto
            icono={<IconoTermometro size={24} />}
            onClick={() => {
              setRevisando(true);
            }}
          >
            Revisar ahora
          </BotonDelAppcc>
          <div className="grid grid-cols-2 gap-[10px]">
            <BotonDelAppcc
              tono="blanco"
              medio
              icono={<IconoReloj size={20} />}
              onClick={() => {
                setQuedo('tarde');
              }}
            >
              Más tarde
            </BotonDelAppcc>
            <button
              type="button"
              disabled={haciendo}
              onClick={() => {
                void (async () => {
                  const hecho = await hacer(
                    'revisar_el_genero',
                    { albaran_id: albaranId, como: 'sin_revisar' },
                    `APPCC · Pedido de ${revision.proveedor}, sin revisar`,
                  );
                  if (hecho !== null) setQuedo('no');
                })();
              }}
              className="min-h-[52px] rounded-redondo border border-white/40 text-[0.9375rem] font-bold text-white hover:bg-white/10 disabled:opacity-50"
            >
              No revisar
            </button>
          </div>
        </div>
      </Heroe>
      {revisando && (
        <RevisarElGenero
          albaranId={albaranId}
          proveedor={revision.proveedor}
          pideNumero={hoy.datos?.plan?.apuntaTemperaturas === true}
          alAcabar={() => {
            setRevisando(false);
          }}
        />
      )}
    </>
  );
}
