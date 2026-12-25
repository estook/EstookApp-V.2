import { expect } from 'vitest';
import { fechaOperativa, jornadaDe, masDias } from '@estook/dominio';
import {
  contarLosDias,
  lasCifrasDelPeriodo,
  loDeCadaDia,
} from '../../servidor/aplicacion/cifras-del-dia.ts';
import { elRelojYElFisco } from '../../servidor/aplicacion/desviacion.ts';
import { losDatos, type ApiDePrueba } from './despachador.ts';

interface LoQueDiceNegocio {
  readonly desde: string;
  readonly hasta: string;
  readonly origen: string;
  readonly cifras: Record<
    'ventas' | 'platos' | 'ticketMedio' | 'personas',
    { readonly ahora: number | null }
  >;
}

/**
 * **Lo guardado dice lo mismo que contar otra vez** (0225): cada día, y el día, la semana y el mes de
 * Negocio, al céntimo. Se llama después de cada cosa que pasa: lo que se guardó antes tiene que haberse
 * enterado de lo que ha cambiado después.
 */
export async function lasGuardadasCuadran(
  api: ApiDePrueba,
  token: string,
  local: string,
  donde = '',
): Promise<void> {
  const { guardado, contado, hoy } = await api.porDentro(token, async (contexto) => {
    const reloj = await elRelojYElFisco(contexto, local);
    const dia = jornadaDe(contexto.ahora, reloj.zonaHoraria, reloj.corte);
    const [desde, hasta] = [masDias(dia, -12), masDias(dia, 1)];
    return {
      hoy: dia,
      guardado: (await loDeCadaDia(contexto, [local], desde, hasta)).get(local),
      contado: await contarLosDias(contexto, local, desde, hasta),
    };
  });
  expect(guardado, `lo guardado, día a día ${donde}`).toEqual(contado);
  for (const periodo of ['dia', 'semana', 'mes'] as const) {
    const negocio = losDatos<LoQueDiceNegocio>(
      await api.consultar(token, 'lo_que_se_vende', { periodo, del: hoy }),
    );
    const { origen, cifras } = negocio;
    const suyas = await api.porDentro(token, (contexto) =>
      lasCifrasDelPeriodo(
        contexto,
        local,
        fechaOperativa(negocio.desde),
        fechaOperativa(negocio.hasta),
      ),
    );
    expect(suyas, `${periodo} ${donde}`).toEqual({
      origen,
      ventas: cifras.ventas.ahora,
      platos: cifras.platos.ahora,
      ticketMedio: cifras.ticketMedio.ahora,
      personas: cifras.personas.ahora,
    });
  }
}
