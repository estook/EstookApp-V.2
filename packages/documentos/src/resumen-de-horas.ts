import {
  escapar,
  paginaDelDocumento,
  unaNota,
  unaTabla,
  unTitulo,
  type MarcaDelDocumento,
} from './base.ts';

/**
 * El resumen de horas del mes, una hoja por persona (0204).
 *
 * A quien trabaja a tiempo parcial se le entrega copia cada mes, junto con el recibo de salarios
 * (Estatuto de los Trabajadores, art. 12.4.c); a quien hace horas extraordinarias, el resumen de esas
 * (art. 35.5). Dice las horas y la diferencia con su contrato, y **no las califica**: cuáles son
 * extraordinarias o complementarias lo dice la gestoría.
 */

export interface HorasDeUnaPersona {
  readonly persona: string;
  readonly puesto: string;
  readonly semanas: readonly { readonly semana: string; readonly trabajado: string }[];
  readonly total: string;
  /** Nulo sin horas de contrato puestas: entonces no hay con qué comparar, y se dice. */
  readonly contrato: {
    readonly aLaSemana: string;
    readonly delMes: string;
    readonly diferencia: string;
  } | null;
  readonly diasDeVacaciones: number;
  readonly sinCerrar: number;
}

export interface DatosDeLasHoras {
  readonly marca: MarcaDelDocumento;
  /** «Noviembre de 2026». */
  readonly mes: string;
  readonly hechoEl: string;
  readonly personas: readonly HorasDeUnaPersona[];
}

/** Cada hoja se entrega a una persona, suelta: lleva su mes y su local, no solo la primera. */
function laHoja(p: HorasDeUnaPersona, datos: DatosDeLasHoras): string {
  const fuerte = (texto: string) => ({ html: `<strong>${escapar(texto)}</strong>` });
  const vacaciones =
    p.diasDeVacaciones === 0
      ? ''
      : `, sin ${String(p.diasDeVacaciones)} ${p.diasDeVacaciones === 1 ? 'día' : 'días'} de vacaciones`;
  const cuentas: [string | { html: string }, string | { html: string }][] = [
    [fuerte('Total trabajado'), fuerte(p.total)],
    ...(p.contrato === null
      ? []
      : ([
          [`Su contrato: ${p.contrato.aLaSemana}${vacaciones}`, p.contrato.delMes],
          [fuerte('Diferencia'), fuerte(p.contrato.diferencia)],
        ] as [string | { html: string }, string | { html: string }][])),
  ];
  const avisos = [
    'Horas fichadas, sin las pausas que no cuentan como trabajo. Cuáles son extraordinarias o complementarias lo dice la gestoría.',
    p.contrato === null ? 'Sus horas de contrato no están puestas en Estook.' : '',
    p.sinCerrar === 0
      ? ''
      : p.sinCerrar === 1
        ? 'Hay un fichaje sin la hora de salida: no está sumado.'
        : `Hay ${String(p.sinCerrar)} fichajes sin la hora de salida: no están sumados.`,
  ].filter((texto) => texto !== '');

  return `<section class="hoja">
<p class="quien">${escapar(p.persona)}<small>${escapar(p.puesto)} · ${escapar(datos.mes)} · ${escapar(datos.marca.nombreDelLocal)}</small></p>
${unTitulo('Las semanas')}
${unaTabla(
  [{ titulo: 'Semana' }, { titulo: 'Trabajado', numero: true }],
  p.semanas.map((s) => [s.semana, s.trabajado]),
)}
${unTitulo('El mes')}
${unaTabla([{ titulo: 'Concepto' }, { titulo: 'Horas', numero: true }], cuentas)}
${unaNota(avisos.join(' '))}
<div class="firmas"><div>La empresa</div><div>${escapar(p.persona)}</div></div>
</section>`;
}

export function documentoDeLasHoras(datos: DatosDeLasHoras): string {
  return paginaDelDocumento({
    titulo: 'Resumen de horas',
    subtitulo: datos.mes,
    marca: datos.marca,
    hechoEl: datos.hechoEl,
    cuerpo: datos.personas.map((p) => laHoja(p, datos)).join(''),
    estilo: `
  .hoja + .hoja { break-before: page; }
  .quien { font-size: 13pt; font-weight: 700; margin: 16px 0 0; }
  .quien small { display: block; font-size: 9pt; font-weight: 400; color: #5B686C; }
  .firmas { display: grid; grid-template-columns: 1fr 1fr; gap: 28px; margin-top: 84px; break-inside: avoid; }
  .firmas div { border-top: 1px solid #8A9599; padding-top: 6px; font-size: 8.5pt; color: #5B686C; }
`,
  });
}
