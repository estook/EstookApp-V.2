import { describe, expect, it } from 'vitest';
import {
  comoEnlace,
  direccionDeLaCarta,
  laCartaDeLaDireccion,
  loQueLePasaAlEnlace,
} from './carta.ts';

describe('la dirección de la carta (0047)', () => {
  it('la del QR es siempre la de estook.com, y sin almohadilla', () => {
    expect(direccionDeLaCarta('ikatz')).toBe('https://estook.com/carta/ikatz');
  });

  it('se lee de la barra del navegador, con o sin barra al final', () => {
    expect(laCartaDeLaDireccion('/carta/ikatz')).toBe('ikatz');
    expect(laCartaDeLaDireccion('/carta/Burger-King-Food-Truck/')).toBe('burger-king-food-truck');
  });

  it('lo que no es una carta no se lee como una', () => {
    expect(laCartaDeLaDireccion('/carta/')).toBeNull();
    expect(laCartaDeLaDireccion('/app/')).toBeNull();
    expect(laCartaDeLaDireccion('/carta/ikatz/otra-cosa')).toBeNull();
    expect(laCartaDeLaDireccion('/carta/-mal')).toBeNull();
  });
});

describe('el enlace que elige el local (0196)', () => {
  it('lo escrito se vuelve enlace: sin tildes ni eñes, en minúsculas y con guiones', () => {
    expect(comoEnlace('Casa Pepe Sevilla')).toBe('casa-pepe-sevilla');
    expect(comoEnlace('Cañas & Tapas')).toBe('canas-tapas');
    expect(comoEnlace('  El  Rincón ')).toBe('el-rincon-');
  });

  it('vale uno normal', () => {
    expect(loQueLePasaAlEnlace('casa-pepe-sevilla')).toBeNull();
  });

  it('ni muy corto, ni muy largo, ni con guiones en los extremos', () => {
    expect(loQueLePasaAlEnlace('ab')).toBe('corto');
    expect(loQueLePasaAlEnlace('a'.repeat(41))).toBe('largo');
    expect(loQueLePasaAlEnlace('casa-pepe-')).toBe('forma');
    expect(loQueLePasaAlEnlace('-casa')).toBe('forma');
    expect(loQueLePasaAlEnlace('casa--pepe')).toBe('forma');
    expect(loQueLePasaAlEnlace('Casa')).toBe('forma');
  });

  it('nadie se llama Estook', () => {
    expect(loQueLePasaAlEnlace('estook')).toBe('reservado');
    expect(loQueLePasaAlEnlace('reservar')).toBe('reservado');
  });
});
