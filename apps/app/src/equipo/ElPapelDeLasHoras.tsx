import { Botones, Hoja } from '@estook/ui';
import { BotonDelDocumento } from '../documentos/BotonDelDocumento.tsx';
import { comoSeLeenMinutos, type HorasDeUnMes } from './contrato.ts';
import { mesConMayuscula } from './ficha/comoSeLee.ts';

/**
 * El resumen de horas de una persona, como sale en papel (0204): semana a semana, el total, lo que pide
 * su contrato y la diferencia. Es el que se entrega cada mes con la nómina. El PDF lo hace el servidor.
 */
export function ElPapelDeLasHoras({
  horas: h,
  mes,
  local,
  alCerrar,
}: {
  readonly horas: HorasDeUnMes;
  readonly mes: string;
  readonly local: string;
  readonly alCerrar: () => void;
}) {
  const nombre = `${h.nombre} ${h.apellidos ?? ''}`.trim();
  return (
    <Hoja
      abierta
      alCerrar={alCerrar}
      titulo={`Las horas de ${h.nombre}`}
      pie={
        <Botones>
          <BotonDelDocumento
            consulta="resumen_de_horas"
            parametros={{ mes, persona_id: h.personaId }}
            texto="Descargar"
            tono="principal"
          />
        </Botones>
      }
    >
      {/* Papel de verdad: blanco y con tinta oscura también en el tema oscuro. */}
      <article className="rounded-[10px] bg-white p-e4 text-[0.875rem] leading-snug text-[#111c1f] shadow-[0_18px_40px_-24px_rgb(0_0_0/0.55),0_0_0_1px_rgb(17_28_31/0.1)] lg:p-e5">
        <h3 className="text-[1.0625rem] font-bold">Resumen de horas · {mesConMayuscula(mes)}</h3>
        <p className="mb-e3 text-[#4a575b]">
          {nombre} · {local}
        </p>
        <table className="w-full tabular-nums">
          <thead>
            <tr className="border-b border-[#111c1f]/20 text-left">
              <th className="py-[7px] font-semibold">Semana</th>
              <th className="py-[7px] text-right font-semibold">Trabajadas</th>
            </tr>
          </thead>
          <tbody>
            {h.semanas.map((s) => (
              <Fila key={s.desde} que={laSemana(s)} valor={comoHoras(s.minutos)} />
            ))}
            <Fila fuerte que="Total trabajado" valor={comoHoras(h.minutos)} />
            {h.delContrato !== null && h.diferencia !== null && (
              <>
                <Fila
                  que={`Su contrato: ${(h.horasSemanales ?? 0).toLocaleString('es-ES')} h a la semana${
                    h.diasDeVacaciones === 0
                      ? ''
                      : `, sin ${String(h.diasDeVacaciones)} ${h.diasDeVacaciones === 1 ? 'día' : 'días'} de vacaciones`
                  }`}
                  valor={comoHoras(h.delContrato)}
                />
                <Fila
                  fuerte
                  que="Diferencia"
                  valor={`${h.diferencia > 0 ? '+' : h.diferencia < 0 ? '−' : ''}${comoHoras(Math.abs(h.diferencia))}`}
                />
              </>
            )}
          </tbody>
        </table>
        <p className="mt-e3 text-[#4a575b]">
          Horas fichadas, sin las pausas que no cuentan. Cuáles son extraordinarias o
          complementarias lo dice la gestoría.
          {h.sinCerrar > 0 &&
            (h.sinCerrar === 1
              ? ' Hay un fichaje sin la hora de salida: no está sumado.'
              : ` Hay ${String(h.sinCerrar)} fichajes sin la hora de salida: no están sumados.`)}
        </p>
        <div className="mt-[52px] grid grid-cols-2 gap-e5 text-[#4a575b]">
          <span className="border-t border-[#111c1f]/45 pt-[6px]">La empresa</span>
          <span className="border-t border-[#111c1f]/45 pt-[6px]">{nombre}</span>
        </div>
      </article>
    </Hoja>
  );
}

function Fila({
  que,
  valor,
  fuerte = false,
}: {
  readonly que: string;
  readonly valor: string;
  readonly fuerte?: boolean;
}) {
  return (
    <tr
      className={fuerte ? 'border-b border-[#111c1f]/45 font-bold' : 'border-b border-[#111c1f]/12'}
    >
      <td className="py-[7px] pr-e2">{que}</td>
      <td className="whitespace-nowrap py-[7px] text-right">{valor}</td>
    </tr>
  );
}

function comoHoras(minutos: number): string {
  return minutos === 0 ? '0 h' : comoSeLeenMinutos(minutos);
}

/** «2 al 8 nov», «30 nov». */
function laSemana(s: { readonly desde: string; readonly hasta: string }): string {
  const mes = new Date(`${s.desde}T12:00:00Z`)
    .toLocaleDateString('es-ES', { month: 'short', timeZone: 'UTC' })
    .replace('.', '');
  const dia = (f: string) => String(Number(f.slice(8, 10)));
  return s.desde === s.hasta
    ? `${dia(s.desde)} ${mes}`
    : `${dia(s.desde)} al ${dia(s.hasta)} ${mes}`;
}
