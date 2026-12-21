import { describe, expect, it } from 'vitest';
import { albaranCopiado } from './leer-albaran.ts';

/** Lo que contesta la IA, validado antes de que Estook haga ninguna cuenta (0199, apartado 21). */

const linea = (texto: string) => ({
  pagina: 1,
  texto,
  producto: '',
  cantidad: '1',
  unidad: 'UD',
  bultos: '',
  precio: '1,00',
  descuento: '',
  importe: '1,00',
  iva: '10',
  lote: '',
  caduca: '',
  se_lee: true,
});

const papel = (mas: Record<string, unknown>) => ({
  tipo: 'albaran',
  proveedor: 'PROVEEDOR DE PRUEBA',
  numero: '1',
  fecha: '',
  hojas: '',
  cargos: [],
  ivas: [],
  suma_del_papel: '',
  precios_con_iva: 'no',
  lineas: [linea('SALSA SOJA 1L'), linea('FILM 30CM'), linea('SALSA SOJA 1L')],
  ...mas,
});

describe('lo que copia la IA', () => {
  it('cada nombre propuesto va a su línea, y dos iguales no se llevan el mismo', () => {
    const copiado = albaranCopiado.parse(
      papel({
        nombres: [
          { texto: 'SALSA SOJA 1L', nombre: 'Salsa de soja' },
          { texto: 'SALSA SOJA 1L ', nombre: 'Salsa de soja oscura' },
          { texto: 'UNA QUE NO ESTA', nombre: 'Inventada' },
        ],
      }),
    );
    expect(copiado.lineas.map((l) => l.nombre ?? '')).toEqual([
      'Salsa de soja',
      '',
      'Salsa de soja oscura',
    ]);
  });

  it('una respuesta de antes, sin proveedor ni nombres, se sigue entendiendo', () => {
    const copiado = albaranCopiado.parse(papel({}));
    expect(copiado).toMatchObject({ proveedor_nif: '', otro_papel: '' });
    expect(copiado.lineas.every((l) => (l.nombre ?? '') === '')).toBe(true);
  });
});
