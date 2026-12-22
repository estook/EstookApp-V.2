import { useState } from 'react';
import { Boton, Tarjeta } from '@estook/ui';
import { IconoCalendario, IconoDocumento, IconoReloj } from '@estook/iconos';
import { usarLectura } from '../../ganchos/usarLectura.ts';
import { PastillaQueSeDespliega } from '../../piezas/pastillas.tsx';
import { usarSesion } from '../../sesion/Sesion.tsx';
import { ElPapelDeLasHoras } from '../ElPapelDeLasHoras.tsx';
import { FrenteAlContrato } from '../FrenteAlContrato.tsx';
import { comoSeLeenMinutos, type LasHorasDelMes } from '../contrato.ts';
import { esteMes, losUltimosMeses, mesConMayuscula } from './comoSeLee.ts';

/**
 * Mi ficha › Mis horas (0204): cada uno ve las suyas del mes, al lado de sus nóminas, y descarga su
 * resumen cuando quiera. Con el anillo: verde, lo de su contrato; naranja, lo de más.
 */
export function MisHoras() {
  const { yo } = usarSesion();
  const [mes, setMes] = useState<string | null>(null);
  const [papel, setPapel] = useState(false);
  const lo = usarLectura<LasHorasDelMes>(
    'mis_horas_del_mes',
    mes === null ? {} : { mes },
    true,
    true,
  ).data;
  const h = lo?.personas[0];
  // Con la API de antes, o sin nada que contar todavía, no se pinta un hueco.
  if (lo === undefined || h === undefined) return null;

  const total = Math.max(h.minutos, h.delContrato ?? 0, 1);
  const vuelta = 2 * Math.PI * 44;
  const deSuContrato = h.delContrato === null ? h.minutos : Math.min(h.minutos, h.delContrato);
  return (
    <Tarjeta
      titulo="Mis horas"
      degradado="horas"
      icono={<IconoReloj size={19} />}
      accion={
        <PastillaQueSeDespliega
          etiqueta="De qué mes"
          icono={<IconoCalendario size={17} />}
          valor={mes ?? lo.mes}
          opciones={losUltimosMeses(esteMes(), 13).map((m) => ({
            valor: m,
            texto: mesConMayuscula(m),
          }))}
          alElegir={setMes}
        />
      }
    >
      <div className="flex items-center gap-[18px] pb-e3">
        <svg viewBox="0 0 104 104" aria-hidden className="size-[104px] shrink-0 -rotate-90">
          <circle
            cx="52"
            cy="52"
            r="44"
            fill="none"
            strokeWidth="11"
            className="stroke-[color-mix(in_srgb,var(--color-texto)_10%,transparent)]"
          />
          <circle
            cx="52"
            cy="52"
            r="44"
            fill="none"
            strokeWidth="11"
            stroke="var(--color-naranja)"
            strokeDasharray={`${String((h.minutos / total) * vuelta)} ${String(vuelta)}`}
          />
          <circle
            cx="52"
            cy="52"
            r="44"
            fill="none"
            strokeWidth="11"
            stroke="var(--base-contrato)"
            strokeDasharray={`${String((deSuContrato / total) * vuelta)} ${String(vuelta)}`}
          />
        </svg>
        <div className="flex min-w-0 flex-col items-start gap-e1">
          <b className="text-[1.5rem] font-extrabold leading-tight tracking-[-0.02em] tabular-nums">
            {comoSeLeenMinutos(h.minutos)}
          </b>
          <span className="text-secundario text-texto-suave">
            {h.delContrato === null
              ? 'Tu contrato todavía no dice tus horas'
              : `Tu contrato, ${comoSeLeenMinutos(h.delContrato)}`}
          </span>
          {h.diferencia !== null && <FrenteAlContrato minutos={h.diferencia} />}
        </div>
      </div>
      <Boton
        ancho
        icono={<IconoDocumento size={18} />}
        onClick={() => {
          setPapel(true);
        }}
      >
        Ver mi resumen
      </Boton>
      {papel && (
        <ElPapelDeLasHoras
          horas={h}
          mes={lo.mes}
          local={yo?.local?.nombre ?? ''}
          alCerrar={() => {
            setPapel(false);
          }}
        />
      )}
    </Tarjeta>
  );
}
