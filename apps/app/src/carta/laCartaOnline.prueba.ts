import { describe, expect, it } from 'vitest';
import { losAjustesDeSerie, type SeccionDeLaCartaOnline } from '@estook/dominio';
import { loQueSeEnsenaEnCorto, type LaCartaOnlineDelLocal } from './laCartaOnline.ts';

const conSecciones = (cuantas: number) =>
  ({
    carta: {
      secciones: Array.from({ length: cuantas }, (_, i) => ({ id: String(i) })),
    } as unknown as LaCartaOnlineDelLocal['carta'],
  }) satisfies Pick<LaCartaOnlineDelLocal, 'carta'>;
const serie = losAjustesDeSerie(false);

describe('lo que se enseña en el QR, en una línea', () => {
  it('toda la carta, con lo demás y sus idiomas', () => {
    expect(
      loQueSeEnsenaEnCorto(conSecciones(6), {
        ...serie,
        menuDelDia: true,
        alergenos: true,
        idiomas: true,
      }),
    ).toEqual({
      titulo: 'Toda la carta',
      nota: '6 secciones, menú del día y alérgenos · en castellano e inglés',
    });
  });

  it('con alguna quitada dice cuántas, y sin nada más no se queda una coma suelta', () => {
    expect(
      loQueSeEnsenaEnCorto(conSecciones(2), {
        ...serie,
        ocultas: ['1' as unknown as SeccionDeLaCartaOnline['id']],
        menuDelDia: false,
        alergenos: false,
        idiomas: false,
      }),
    ).toEqual({ titulo: '1 de tus 2 secciones', nota: '1 sección · en castellano' });
  });
});
