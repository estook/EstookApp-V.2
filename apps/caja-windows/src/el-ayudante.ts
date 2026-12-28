import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import type { EtiquetaEscrita, TamanoDePegatina } from '@estook/dominio';
import type { ComoSalio, Dibujo, PapelParaDibujar, PegatinaParaDibujar } from '@estook/impresion';

/**
 * **Hablar con el ayudante** (la caja 1.10.0, decisión 0179; `ayudante/Ayudante.cs`): el programa
 * pequeño que hace por la caja lo que Node no sabe sin módulos nativos (USB por la cola de Windows, el
 * puerto serie y Bluetooth, OPOS y dibujar el papel). Se arranca la primera vez que hace falta, se le
 * habla una orden por línea en JSON y, si se cae, se vuelve a arrancar en la orden siguiente.
 */

export interface ColaDeWindows {
  readonly nombre: string;
  readonly puerto: string;
  readonly controlador: string;
  readonly desconectada: boolean;
  readonly estado: 'lista' | 'poco_papel' | 'sin_papel' | 'no_responde';
}

export interface PuertoUsb {
  readonly puerto: string;
  readonly vid: string;
  readonly pid: string;
  readonly serie: string | null;
  readonly conectado: boolean;
}

export interface PuertoSerie {
  readonly puerto: string;
  readonly nombre: string;
}

type Respuesta = { readonly ok: boolean; readonly porque?: string } & Record<string, unknown>;

/** Lo que tarda como mucho cada orden; preparar una USB espera a que se conteste a Windows. */
const ESPERA_MS = 20_000;
const ESPERA_PARA_PREPARAR_MS = 150_000;

export class ElAyudante {
  private proceso: ChildProcessWithoutNullStreams | null = null;
  private siguiente = 1;
  private resto = '';
  private readonly esperando = new Map<
    number,
    { resolver: (r: Respuesta) => void; reloj: ReturnType<typeof setTimeout> }
  >();

  constructor(
    private readonly camino: string,
    private readonly arrancar: (camino: string) => ChildProcessWithoutNullStreams = (c) =>
      spawn(c, [], { windowsHide: true }),
  ) {}

  private elProceso(): ChildProcessWithoutNullStreams {
    if (this.proceso !== null) return this.proceso;
    const proceso = this.arrancar(this.camino);
    proceso.stdout.setEncoding('utf8');
    proceso.stdout.on('data', (trozo: string) => {
      this.resto += trozo;
      let fin = this.resto.indexOf('\n');
      while (fin >= 0) {
        const linea = this.resto.slice(0, fin).trim();
        this.resto = this.resto.slice(fin + 1);
        if (linea !== '') this.llega(linea);
        fin = this.resto.indexOf('\n');
      }
    });
    const caido = () => {
      if (this.proceso !== proceso) return;
      this.proceso = null;
      this.resto = '';
      for (const [id, e] of this.esperando) {
        clearTimeout(e.reloj);
        e.resolver({ ok: false, porque: 'El ayudante se paró' });
        this.esperando.delete(id);
      }
    };
    proceso.on('exit', caido);
    proceso.on('error', caido);
    this.proceso = proceso;
    return proceso;
  }

  private llega(linea: string): void {
    let r: Respuesta & { id?: unknown };
    try {
      r = JSON.parse(linea) as Respuesta & { id?: unknown };
    } catch {
      return;
    }
    if (typeof r.id !== 'number') return;
    const e = this.esperando.get(r.id);
    if (e === undefined) return;
    clearTimeout(e.reloj);
    this.esperando.delete(r.id);
    e.resolver(r);
  }

  /** Una orden; nunca falla: si algo va mal, contesta `{ ok: false, porque }`. */
  pedir(orden: Record<string, unknown>, esperaMs = ESPERA_MS): Promise<Respuesta> {
    return new Promise((resolver) => {
      let proceso: ChildProcessWithoutNullStreams;
      try {
        proceso = this.elProceso();
      } catch {
        resolver({ ok: false, porque: 'Sin ayudante' });
        return;
      }
      const id = this.siguiente++;
      const reloj = setTimeout(() => {
        this.esperando.delete(id);
        resolver({ ok: false, porque: 'No responde' });
      }, esperaMs);
      this.esperando.set(id, { resolver, reloj });
      proceso.stdin.write(`${JSON.stringify({ ...orden, id })}\n`);
    });
  }

  parar(): void {
    this.proceso?.kill();
    this.proceso = null;
  }

  // ── Las órdenes, con nombre ─────────────────────────────────────────────────

  async impresoras(): Promise<{ colas: ColaDeWindows[]; puertosUsb: PuertoUsb[] }> {
    const r = await this.pedir({ que: 'impresoras' });
    if (!r.ok) return { colas: [], puertosUsb: [] };
    return {
      colas: Array.isArray(r['colas']) ? (r['colas'] as ColaDeWindows[]) : [],
      puertosUsb: Array.isArray(r['puertosUsb']) ? (r['puertosUsb'] as PuertoUsb[]) : [],
    };
  }

  async crudo(cola: string, bytes: Uint8Array): Promise<ComoSalio> {
    const r = await this.pedir({
      que: 'crudo',
      cola,
      datos: Buffer.from(bytes).toString('base64'),
    });
    return r.ok
      ? { salio: true, porque: null }
      : { salio: false, porque: r.porque ?? 'No responde' };
  }

  async estado(cola: string): Promise<ColaDeWindows['estado'] | null> {
    const r = await this.pedir({ que: 'estado', cola });
    return r.ok ? (r['estado'] as ColaDeWindows['estado']) : null;
  }

  async dibujar(papel: PapelParaDibujar): Promise<Dibujo[] | null> {
    const r = await this.pedir({ que: 'dibujar', papel });
    if (!r.ok || !Array.isArray(r['dibujos'])) return null;
    return (r['dibujos'] as { anchoEnBytes: number; filas: string }[]).map((d) => ({
      anchoEnBytes: d.anchoEnBytes,
      filas: new Uint8Array(Buffer.from(d.filas, 'base64')),
    }));
  }

  async pagina(cola: string, papel: PapelParaDibujar): Promise<ComoSalio> {
    const r = await this.pedir({ que: 'pagina', cola, papel }, 60_000);
    return r.ok
      ? { salio: true, porque: null }
      : { salio: false, porque: r.porque ?? 'No responde' };
  }

  /** Una pegatina entera, dibujada (0238). */
  async pegatina(p: PegatinaParaDibujar): Promise<Dibujo | null> {
    const r = await this.pedir({ que: 'pegatina', pegatina: p });
    if (!r.ok || typeof r['filas'] !== 'string' || typeof r['anchoEnBytes'] !== 'number')
      return null;
    return {
      anchoEnBytes: r['anchoEnBytes'],
      filas: new Uint8Array(Buffer.from(r['filas'], 'base64')),
    };
  }

  async pegatinaPagina(
    cola: string,
    escrita: EtiquetaEscrita,
    tamano: TamanoDePegatina,
    cuantas: number,
  ): Promise<ComoSalio> {
    const r = await this.pedir(
      { que: 'pegatina_pagina', cola, pegatina: { escrita }, ...tamano, cuantas },
      60_000,
    );
    return r.ok
      ? { salio: true, porque: null }
      : { salio: false, porque: r.porque ?? 'No responde' };
  }

  async puertos(): Promise<PuertoSerie[]> {
    const r = await this.pedir({ que: 'puertos' });
    return r.ok && Array.isArray(r['puertos']) ? (r['puertos'] as PuertoSerie[]) : [];
  }

  async serie(
    puerto: string,
    bytes: Uint8Array,
    leer = 0,
    baudios = 9600,
  ): Promise<{ salio: boolean; porque: string | null; leido: Uint8Array }> {
    const r = await this.pedir({
      que: 'serie',
      puerto,
      baudios,
      datos: Buffer.from(bytes).toString('base64'),
      leer,
      esperaMs: 1500,
    });
    return {
      salio: r.ok,
      porque: r.ok ? null : (r.porque ?? 'No responde'),
      leido: new Uint8Array(
        Buffer.from(typeof r['leido'] === 'string' ? r['leido'] : '', 'base64'),
      ),
    };
  }

  async cajonesOpos(): Promise<string[]> {
    const r = await this.pedir({ que: 'opos_lista' });
    return r.ok && Array.isArray(r['cajones']) ? (r['cajones'] as string[]) : [];
  }

  async opos(
    nombre: string,
    accion: 'abrir' | 'como',
  ): Promise<{ salio: boolean; porque: string | null; abierto: boolean | null }> {
    const r = await this.pedir({ que: 'opos', nombre, accion });
    if (!r.ok) return { salio: false, porque: r.porque ?? 'No responde', abierto: null };
    return {
      salio: true,
      porque: null,
      abierto: r['sabeSiEstaAbierto'] === false ? null : r['abierto'] === true,
    };
  }

  async prepararUsb(
    puerto: string,
    nombre: string,
  ): Promise<{ readonly cola: string } | { readonly porque: string }> {
    const r = await this.pedir({ que: 'preparar_usb', puerto, nombre }, ESPERA_PARA_PREPARAR_MS);
    return r.ok && typeof r['cola'] === 'string'
      ? { cola: r['cola'] }
      : { porque: r.porque ?? 'No se pudo' };
  }
}
