import { describe, expect, it } from 'vitest';
import type { LineaLeidaDelAlbaran } from '../fogon/contrato.ts';
import {
  comoVaElPrecio,
  conCuanto,
  conOtroProducto,
  cuantoAMano,
  cuantoEntra,
  elPrecioDelPapel,
  elPrecioQueCuadra,
  estaLista,
  laFila,
  laSiguienteUnidad,
  paraRegistrar,
  sePuedeDarPorBuena,
  traeCadaUna,
  type ProductoDeLaFila,
} from './filaDelAlbaran.ts';

/** Cada línea, como la manda la API al leer el papel (0199, apartado 21). Datos inventados. */
const linea = (que: Partial<LineaLeidaDelAlbaran>): LineaLeidaDelAlbaran => ({
  texto: 'LINEA',
  producto: null,
  quiza: null,
  formatos: null,
  cantidad: null,
  precioCentimos: null,
  importeCentimos: null,
  lote: null,
  caducaEl: null,
  cantidadDelPapel: null,
  unidad: '',
  porUnidad: null,
  puedeTraer: [],
  dudas: [],
  nombrePropuesto: null,
  precioDelPapelCentimos: null,
  ...que,
});

const producto = (que: Partial<ProductoDeLaFila>): ProductoDeLaFila => ({
  id: 'p',
  nombre: 'Producto',
  formato: null,
  factor: 1,
  unidadDeUso: 'kg',
  pesoVariable: false,
  hay: 0,
  precioCentimos: null,
  ...que,
});

const lubina = producto({
  id: 'lubina',
  nombre: 'Lubina',
  formato: 'Caja de 5 kg',
  factor: 5,
  hay: 2,
  precioCentimos: 6950,
});
const leche = producto({
  id: 'leche',
  nombre: 'Leche entera',
  formato: 'Pack de 12 × 1 l',
  factor: 12,
  unidadDeUso: 'l',
  hay: 14,
  precioCentimos: 1176,
});

describe('la fila de una línea leída', () => {
  it('lo que Estook vio claro entra como dice el papel, y se da por bueno de una vez', () => {
    const f = laFila(
      linea({
        texto: 'LUBINA 4/6 ESTERO',
        producto: lubina,
        cantidad: 10,
        cantidadDelPapel: 10,
        unidad: 'KG',
        porUnidad: 1,
        importeCentimos: 15200,
        precioDelPapelCentimos: 1520,
      }),
      'l1',
      true,
    );
    expect(f.unidad?.nombre).toBe('kg');
    expect(f.cuanto).toBe(10);
    expect(f.precio).toBe(1520);
    expect(estaLista(f)).toBe(false);
    expect(sePuedeDarPorBuena(f)).toBe(true);
    expect(estaLista({ ...f, confirmada: true })).toBe(true);
    // 69,50 € la caja de 5 kg son 13,90 €/kg: ha subido un 9 %.
    expect(comoVaElPrecio(f)).toEqual({ antes: 1390, cambio: 9 });
  });

  it('la leche que se guarda en packs de 12 y llega en bricks sueltos entra en litros', () => {
    const f = laFila(
      linea({
        texto: 'LECHE ENTERA BRIK 1L',
        producto: leche,
        cantidad: 6,
        cantidadDelPapel: 6,
        unidad: 'UD',
        porUnidad: 1,
        importeCentimos: 588,
        precioDelPapelCentimos: 98,
      }),
      'l1',
      true,
    );
    expect(f.unidad?.nombre).toBe('l');
    expect(f.cuanto).toBe(6);
    expect(paraRegistrar({ ...f, confirmada: true })).toMatchObject({
      producto_id: 'leche',
      cantidad: 6,
      formatos: 0.5,
      importe_centimos: 588,
    });
    // Si la IA se equivocó de unidad, se cambia: el precio sigue siendo el mismo por litro.
    const enPacks = laSiguienteUnidad(f);
    expect(enPacks.unidad?.nombre).toBe('pack de 12 × 1 l');
    expect(enPacks.precio).toBe(1176);
    expect(cuantoEntra(enPacks)).toBe(72);
    // Y la cuenta ya no da el importe del papel: la fila lo dice.
    expect(elPrecioQueCuadra(enPacks)).toBe(98);
    expect(estaLista({ ...enPacks, confirmada: true })).toBe(false);
  });

  it('un precio mal leído no cuadra con el importe: no está lista hasta que una persona lo arregla', () => {
    const aceite = producto({
      id: 'aceite',
      formato: 'Garrafa de 5 l',
      factor: 5,
      unidadDeUso: 'l',
    });
    const f = laFila(
      linea({
        texto: 'ACEITE OLIVA V.E. 5L',
        producto: aceite,
        cantidad: 10,
        cantidadDelPapel: 2,
        unidad: 'UD',
        porUnidad: 5,
        importeCentimos: 3790,
        precioDelPapelCentimos: 1790,
        dudas: ['cuenta'],
      }),
      'l1',
      true,
    );
    expect(f.precio).toBe(1790);
    expect(sePuedeDarPorBuena(f)).toBe(false);
    // 2 × 17,90 € no da los 37,90 € del papel: el que cuadra es 18,95 €.
    expect(elPrecioQueCuadra(f)).toBe(1895);
    expect(estaLista({ ...f, confirmada: true })).toBe(false);
    expect(estaLista({ ...f, confirmada: true, precio: 1895 })).toBe(true);
    // Escrito a mano manda la persona: no frena, pero se le sigue avisando de lo que pone el papel.
    const aMano = { ...f, confirmada: true, precio: 1800, precioAMano: true };
    expect(estaLista(aMano)).toBe(true);
    expect(elPrecioDelPapel(aMano)).toBe(1895);
    expect(elPrecioDelPapel({ ...aMano, precio: 1895 })).toBeNull();
    expect(paraRegistrar(aMano)).toMatchObject({ importe_centimos: 3600 });
  });

  it('si el papel tampoco suma, no se fía del importe de la línea que no cuadra', () => {
    const f = laFila(
      linea({
        producto: lubina,
        cantidad: 10,
        cantidadDelPapel: 10,
        unidad: 'KG',
        porUnidad: 1,
        importeCentimos: 99900,
        precioDelPapelCentimos: 1520,
        dudas: ['cuenta'],
      }),
      'l1',
      false,
    );
    expect(f.importeDelPapel).toBeNull();
    expect(elPrecioQueCuadra(f)).toBeNull();
    expect(f.segura).toBe(false);
  });

  it('si no se sabe cuánto trae cada malla, se pregunta, y con la respuesta entra en kilos', () => {
    const mejillon = producto({ id: 'mejillon', nombre: 'Mejillón', formato: 'Malla', factor: 2 });
    const f = laFila(
      linea({
        texto: 'MEJILLON MALLA',
        quiza: mejillon,
        cantidadDelPapel: 3,
        unidad: 'mll',
        puedeTraer: [2],
        importeCentimos: 720,
        dudas: ['producto', 'unidad'],
      }),
      'l1',
      true,
    );
    expect(f.faltaCuantoTrae).toBe(true);
    expect(f.precio).toBeNull();
    expect(cuantoEntra(f)).toBeNull();
    expect(estaLista({ ...f, confirmada: true })).toBe(false);
    const contestada = traeCadaUna({ ...f, confirmada: true }, 2);
    expect(contestada.unidad?.nombre).toBe('malla (2 kg)');
    expect(cuantoEntra(contestada)).toBe(6);
    expect(estaLista(contestada)).toBe(true);
    expect(paraRegistrar(contestada)).toMatchObject({
      cantidad: 6,
      importe_centimos: 720,
      leido: { texto: 'MEJILLON MALLA', unidad: 'mll', por_unidad: 2 },
    });
    // «Otro peso»: se escribe cuánto ha llegado, en kilos.
    const aMano = cuantoAMano({ ...f, confirmada: true });
    expect(aMano.unidad?.nombre).toBe('kg');
    expect(estaLista(aMano)).toBe(false);
    const pesada = conCuanto(aMano, 6.4);
    expect(pesada.precio).toBe(113);
    expect(estaLista(pesada)).toBe(true);
  });

  it('lo que no está en el almacén no entra hasta que se busca o se crea', () => {
    const f = laFila(
      linea({
        texto: 'SALSA SOJA 1L',
        cantidadDelPapel: 3,
        unidad: 'UD',
        importeCentimos: 1230,
        precioDelPapelCentimos: 410,
        nombrePropuesto: 'Salsa de soja',
      }),
      'l1',
      true,
    );
    expect(f.producto).toBeNull();
    expect(estaLista({ ...f, confirmada: true })).toBe(false);
    const soja = producto({
      id: 'soja',
      nombre: 'Salsa de soja',
      formato: 'Botella de 1 l',
      unidadDeUso: 'l',
    });
    const creada = conOtroProducto(f, soja, true);
    expect(creada.nuevo).toBe(true);
    expect(creada.confirmada).toBe(true);
    expect(cuantoEntra(creada)).toBe(3);
    expect(creada.precio).toBe(410);
    expect(estaLista(creada)).toBe(true);
    // Lo recién creado no tiene precio de antes con que compararse.
    expect(comoVaElPrecio(creada)).toEqual({ antes: null, cambio: null });
  });

  it('una devolución no entra: sale tachada y se puede deshacer', () => {
    const f = laFila(
      linea({ texto: 'TONICA 24X20CL', cantidadDelPapel: 2, dudas: ['devolucion'] }),
      'l1',
      true,
    );
    expect(f.quitada).toBe(true);
    expect(estaLista(f)).toBe(true);
    expect(paraRegistrar(f)).toBeNull();
    expect(sePuedeDarPorBuena(f)).toBe(false);
  });

  it('nunca pone un número por no saberlo: sin cantidad, se escribe', () => {
    const bacon = producto({ id: 'bacon', pesoVariable: true });
    const f = laFila(
      linea({ texto: 'BACON', quiza: bacon, cantidadDelPapel: 2, unidad: 'PZ', dudas: ['unidad'] }),
      'l1',
      true,
    );
    expect(f.cuanto).toBeNull();
    expect(estaLista({ ...f, confirmada: true })).toBe(false);
  });
});
