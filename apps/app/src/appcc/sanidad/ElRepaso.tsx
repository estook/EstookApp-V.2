import {
  BotonDelAppcc,
  FilaDelControl,
  Heroe,
  Nota,
  TarjetaDeFilas,
  usarHacerEnElAppcc,
  type TipoDeControl,
} from '@estook/appcc';
import type { QueHayQueMirar } from '@estook/dominio';
import { IconoHecho } from '@estook/iconos';
import { ErrorEnCristiano } from '@estook/ui';
import { usarLectura } from '../../ganchos/usarLectura.ts';
import type { ElRepasoDelMes } from './contrato.ts';
import { diaLargo, elMes } from './losDias.ts';

/** El repaso del mes (0236, lámina 13): sale en Historial en su última semana, y se va al darle a «Repasado». */
export function ElRepaso({ mes, hoy }: { readonly mes: string; readonly hoy: string }) {
  const { data: r } = usarLectura<ElRepasoDelMes>('appcc_el_repaso', { mes });
  const { hacer, haciendo, error } = usarHacerEnElAppcc();
  if (r === undefined || !r.listo) return null;
  if (r.hecho !== null) {
    return (
      <Nota icono={<IconoHecho size={17} />}>
        Repaso de {elMes(mes)}, hecho{r.hecho.quien === null ? '' : ` por ${r.hecho.quien}`} el{' '}
        {diaLargo(r.hecho.dia, hoy)}.
      </Nota>
    );
  }
  if (!r.sePuede) return null;
  const barras = [
    {
      que: 'Temperaturas',
      cuanto: r.temperaturas,
      color: 'linear-gradient(90deg,#5aa9e6,#2f86d6)',
    },
    { que: 'Limpieza', cuanto: r.limpieza, color: 'linear-gradient(90deg,#4cc9c4,#0b6b6e)' },
    {
      que: 'Llegada del género',
      cuanto: r.genero,
      color: 'linear-gradient(90deg,#f0ad4e,#c47a00)',
    },
  ].filter((b) => b.cuanto !== null);
  // Acaba de empezar: no hay nada que mirar, y no se pide repasarlo.
  if (barras.length === 0 && r.cosas.length === 0) return null;

  return (
    <section
      aria-label={`Repaso de ${elMes(mes)}`}
      className="grid gap-[14px] lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1.2fr)] lg:items-stretch lg:gap-e4"
    >
      <Heroe
        tono={r.bien ? 'toca' : 'atento'}
        arriba={`Repaso de ${elMes(mes)}`}
        titulo={r.frase}
        debajo="Una vez al mes. Queda guardado con lo que se vio."
      >
        <span className="hidden lg:block [&>button]:w-full">
          <Repasado haciendo={haciendo} alPulsar={repasar} />
        </span>
      </Heroe>
      {barras.length > 0 && (
        <div className="flex flex-col justify-center gap-[15px] rounded-[20px] border border-borde bg-superficie p-[16px] [box-shadow:var(--sombra-tarjeta)]">
          {barras.map((b) => (
            <div key={b.que}>
              <p className="mb-[6px] flex justify-between gap-[10px] text-[0.9375rem] font-bold">
                {b.que}
                <span className="tabular-nums">{String(b.cuanto)} %</span>
              </p>
              <span className="block h-[11px] overflow-hidden rounded-redondo bg-borde/70">
                <span
                  className="block h-full rounded-redondo"
                  style={{ width: `${String(b.cuanto)}%`, background: b.color }}
                />
              </span>
            </div>
          ))}
        </div>
      )}
      {r.cosas.length > 0 && (
        <TarjetaDeFilas>
          {r.cosas.map((c) => {
            const { tipo, titulo, debajo } = comoSeDice(c, hoy);
            return <FilaDelControl key={titulo} tipo={tipo} titulo={titulo} debajo={debajo} />;
          })}
        </TarjetaDeFilas>
      )}
      {error !== null && <ErrorEnCristiano error={error} />}
      <span className="lg:hidden [&>button]:w-full">
        <Repasado haciendo={haciendo} alPulsar={repasar} />
      </span>
    </section>
  );

  function repasar() {
    void hacer('repasar_el_mes_del_appcc', { mes }, `APPCC · Repaso de ${elMes(mes)}`);
  }
}

function Repasado({
  haciendo,
  alPulsar,
}: {
  readonly haciendo: boolean;
  readonly alPulsar: () => void;
}) {
  return (
    <BotonDelAppcc icono={<IconoHecho size={22} />} cargando={haciendo} onClick={alPulsar}>
      Repasado
    </BotonDelAppcc>
  );
}

function comoSeDice(
  c: QueHayQueMirar,
  hoy: string,
): { readonly tipo: TipoDeControl; readonly titulo: string; readonly debajo: string } {
  switch (c.que) {
    case 'equipo':
      return {
        tipo: 'mal',
        titulo: `${c.nombre}: ${String(c.veces)} averías`,
        debajo: `Desde el ${diaLargo(c.desde, hoy)}`,
      };
    case 'zona':
      return {
        tipo: 'limpio',
        titulo: c.nombre,
        debajo: 'Sin hacer algún día, dos meses seguidos',
      };
    case 'sin_registrar':
      return {
        tipo: 'reloj',
        titulo: `${String(c.dias)} ${c.dias === 1 ? 'día' : 'días'} sin registrar`,
        debajo: 'Falta algo de ese día. Se ven en rojo en el mes',
      };
    case 'sin_revisar':
      return {
        tipo: 'genero',
        titulo: `${String(c.pedidos)} ${c.pedidos === 1 ? 'pedido' : 'pedidos'} sin revisar`,
        debajo: 'Llegaron con carne, pescado o algo de nevera',
      };
    case 'abiertos':
      return {
        tipo: 'mal',
        titulo: `${String(c.cuantos)} ${c.cuantos === 1 ? 'problema' : 'problemas'} sin resolver`,
        debajo: 'Se resuelven en Hoy',
      };
  }
}
