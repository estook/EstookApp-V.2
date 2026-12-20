import { describe, expect, it } from 'vitest';
import { ajustar, crearConfirmador, loQueHayEnElRecuadro } from './camara.ts';

describe('lo que mira el lector', () => {
  it('con el móvil en vertical, el recuadro coge casi todo el ancho de la imagen, a su tamaño', () => {
    // 1080 × 1920 en un hueco de 358 × 440, y el recuadro al 80 %.
    const trozo = loQueHayEnElRecuadro(
      { ancho: 1080, alto: 1920 },
      { x: 16, y: 100, ancho: 358, alto: 440 },
      { x: 52, y: 222, ancho: 286, alto: 160 },
    );
    expect(trozo).not.toBeNull();
    if (trozo === null) return;
    // Un código de 95 rayas que llene el recuadro tiene más de 8 píxeles por raya.
    expect(trozo.ancho / 95).toBeGreaterThan(8);
    expect(trozo.x + trozo.ancho).toBeLessThanOrEqual(1080);
    // Centrado a lo ancho, como el recuadro en la pantalla.
    expect(Math.abs(trozo.x + trozo.ancho / 2 - 540)).toBeLessThan(8);
    expect(trozo.alto).toBeLessThan(1920 / 2);
  });

  it('no se sale de la imagen aunque el recuadro llegue al borde, y sin imagen no hay nada', () => {
    const hueco = { x: 0, y: 0, ancho: 400, alto: 300 };
    expect(loQueHayEnElRecuadro({ ancho: 640, alto: 480 }, hueco, hueco)).toEqual({
      x: 0,
      y: 0,
      ancho: 640,
      alto: 480,
    });
    expect(loQueHayEnElRecuadro({ ancho: 0, alto: 0 }, hueco, hueco)).toBeNull();
  });

  it('encender la luz no quita el zoom ni la calidad: se pide todo otra vez', async () => {
    const pedido: unknown[] = [];
    const pista = {
      applyConstraints: (que: unknown) => {
        pedido.push(que);
        return Promise.resolve();
      },
    } as unknown as MediaStreamTrack;
    await ajustar(pista, { zoom: 2 });
    await ajustar(pista, { torch: true });
    expect(pedido[1]).toEqual({
      width: { ideal: 1920 },
      height: { ideal: 1080 },
      advanced: [{ zoom: 2 }, { torch: true }],
    });
  });

  it('un código vale cuando se lee dos veces igual; una lectura suelta, no', () => {
    const vale = crearConfirmador();
    expect(vale('8480000123457', 0)).toBe(false);
    expect(vale('8480000123451', 100)).toBe(false);
    expect(vale('8480000123457', 200)).toBe(false);
    expect(vale('8480000123457', 300)).toBe(true);
    // Y si pasa mucho rato entre las dos, se vuelve a pedir.
    expect(vale('8480000123457', 5000)).toBe(false);
  });
});
