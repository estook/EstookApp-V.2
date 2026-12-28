import { useState } from 'react';
import {
  elAceiteEstaBien,
  LA_NORMA_DEL_ACEITE,
  POLARES_COMO_MUCHO,
  diasEntre,
  fechaOperativa,
} from '@estook/dominio';
import type { QueSeHaceConElAceite } from '@estook/dominio';
import { clases, ErrorEnCristiano } from '@estook/ui';
import { IconoHecho } from '@estook/iconos';
import type { UnaFreidora } from './contrato.ts';
import {
  BotonDelAppcc,
  DeDonde,
  Elegible,
  Nota,
  PantallaDeUnTiron,
  Porque,
  type TipoDeControl,
} from './piezas.tsx';
import { usarHacerEnElAppcc } from './puerta.tsx';

/**
 * El aceite (0236, lámina 4): cambiado, medido con tira o sigue bien.
 *
 * **Los cuatro vasos son para comparar a ojo** y no se apuntan: la ley no habla del color, sino de los
 * compuestos polares, que solo se saben con una tira.
 */
const VASOS = [
  ['Nuevo', '#f6d566', 'sigue_bien'],
  ['En uso', '#dfa22f', 'sigue_bien'],
  ['Oscuro', '#a9611a', 'medido'],
  ['Cambiar', '#5a270c', 'cambiado'],
] as const satisfies readonly (readonly [string, string, QueSeHaceConElAceite])[];

const QUE_SE_HACE = [
  ['cambiado', 'aceite', 'Cambiado', 'El usado, al bidón'],
  ['medido', 'frio', 'Medido con tira', `${String(POLARES_COMO_MUCHO)} % como mucho`],
  ['sigue_bien', 'bien', 'Sigue bien', undefined],
] as const satisfies readonly (readonly [
  QueSeHaceConElAceite,
  TipoDeControl,
  string,
  string | undefined,
])[];

export function ElAceite({
  freidora,
  hoy,
  alCerrar,
}: {
  readonly freidora: UnaFreidora;
  readonly hoy: string;
  readonly alCerrar: () => void;
}) {
  const { hacer, haciendo, error } = usarHacerEnElAppcc();
  const [vaso, setVaso] = useState<string | null>(null);
  const [que, setQue] = useState<QueSeHaceConElAceite | null>(null);
  const [tira, setTira] = useState('');
  /** Lo que ha dicho la tira, si se ha pasado: ya está apuntado y falta cambiarlo. */
  const [pasado, setPasado] = useState<number | null>(null);

  const numero = tira.trim() === '' ? Number.NaN : Number(tira.replace(',', '.'));
  const polares = Number.isFinite(numero) && numero >= 0 && numero <= 100 ? numero : null;
  const alto = que === 'medido' && polares !== null && !elAceiteEstaBien(polares);
  const dias =
    freidora.cambiadoEl === null
      ? null
      : diasEntre(fechaOperativa(freidora.cambiadoEl), fechaOperativa(hoy));

  async function guardar() {
    if (que === null) return;
    const hecho = await hacer(
      'apuntar_en_el_appcc',
      {
        cosas: [
          {
            que: 'aceite',
            freidora_id: freidora.id,
            aceite: que,
            ...(que === 'medido' && polares !== null
              ? { polares, ...(alto ? { problema_id: crypto.randomUUID() } : {}) }
              : {}),
          },
        ],
      },
      `APPCC · Aceite: ${freidora.nombre}`,
    );
    if (hecho === null) return;
    if (!alto) {
      alCerrar();
      return;
    }
    setPasado(polares);
    setTira('');
    setVaso(null);
    setQue('cambiado');
  }

  return (
    <PantallaDeUnTiron
      nombre="El aceite"
      paso={pasado === null ? [1, 1] : [2, 2]}
      titulo={`Aceite: ${freidora.nombre.charAt(0).toLocaleLowerCase('es')}${freidora.nombre.slice(1)}`}
      guia={
        dias === null
          ? 'Aún no se ha apuntado cuándo se cambió.'
          : dias <= 0
            ? 'Cambiado hoy.'
            : `Cambiado hace ${String(dias)} ${dias === 1 ? 'día' : 'días'}.`
      }
      alCerrar={alCerrar}
      pie={
        <BotonDelAppcc
          alto
          icono={<IconoHecho size={26} />}
          cargando={haciendo}
          disabled={que === null || (que === 'medido' && polares === null)}
          onClick={() => {
            void guardar();
          }}
        >
          Guardar
        </BotonDelAppcc>
      }
    >
      {error !== null && <ErrorEnCristiano error={error} />}
      {pasado !== null && (
        <Nota tono="ambar">
          Está al {String(pasado).replace('.', ',')} %: hay que cambiarlo. Queda como problema hasta
          que se cambie.
        </Nota>
      )}
      <div role="radiogroup" aria-label="A qué se parece" className="grid grid-cols-4 gap-[10px]">
        {VASOS.map(([nombre, color, propone]) => (
          <button
            key={nombre}
            type="button"
            role="radio"
            aria-checked={vaso === nombre}
            onClick={() => {
              setVaso(nombre);
              setQue(propone);
            }}
            className="flex min-w-0 flex-col items-center gap-[6px] text-[0.8125rem] font-bold max-[359px]:text-[0.75rem]"
          >
            <span
              aria-hidden
              className={clases(
                'relative block h-[118px] w-full overflow-hidden rounded-b-[22px] rounded-t-[14px] border-[3px] bg-superficie',
                vaso === nombre
                  ? 'border-[#0f8b8d] shadow-[0_0_0_3px_rgb(15_139_141/0.16)]'
                  : 'border-superficie shadow-[0_3px_10px_rgb(0_0_0/0.12)]',
              )}
            >
              <span
                className="absolute inset-x-0 bottom-0 top-[17px]"
                style={{ background: color }}
              />
            </span>
            {nombre}
          </button>
        ))}
      </div>
      <div role="radiogroup" aria-label="Qué se ha hecho" className="flex flex-col gap-[14px]">
        {QUE_SE_HACE.map(([id, tipo, titulo, debajo]) => (
          <Elegible
            key={id}
            tipo={tipo}
            elegida={que === id}
            titulo={titulo}
            {...(debajo === undefined ? {} : { debajo })}
            alPulsar={() => {
              setQue(id);
            }}
          />
        ))}
      </div>
      {que === 'medido' && (
        <label className="flex min-h-[64px] items-center gap-[12px] rounded-[18px] border-2 border-borde bg-superficie px-[16px]">
          <span className="min-w-0 flex-1 text-[0.96875rem] font-bold">Lo que marca la tira</span>
          <input
            autoFocus
            inputMode="decimal"
            aria-label="Lo que marca la tira, en tanto por ciento"
            value={tira}
            maxLength={5}
            onChange={(e) => {
              setTira(e.currentTarget.value.replace(/[^\d.,]/g, ''));
            }}
            className={clases(
              'w-[84px] rounded-[12px] border border-borde-fuerte/60 bg-fondo px-[10px] py-[8px] text-right text-[1.375rem] font-extrabold tabular-nums',
              alto && 'border-mal text-mal',
            )}
          />
          <b className="text-[1.25rem]">%</b>
        </label>
      )}
      <Porque titulo="Cómo se sabe si hay que cambiarlo">
        <span>
          El color, la espuma y el humo avisan. Lo que cuenta son los compuestos polares, y eso lo
          dice una tira de las que se mojan en el aceite.
        </span>
        <DeDonde sale="ley">
          {POLARES_COMO_MUCHO} % de compuestos polares como mucho. {LA_NORMA_DEL_ACEITE}. No dice
          cada cuánto se mide.
        </DeDonde>
      </Porque>
    </PantallaDeUnTiron>
  );
}
