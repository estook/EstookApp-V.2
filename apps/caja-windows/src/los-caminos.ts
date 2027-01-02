import {
  COMO_DE_SIEMPRE,
  elAncho,
  type CaminoDeLaImpresora,
  type ComoSeLeHabla,
  type ElLogoDelTicket,
  type IdiomaDeLaImpresora,
  type PapelCompuesto,
} from '@estook/dominio';
import {
  PREGUNTAR_POR_EL_CAJON,
  PREGUNTAR_POR_EL_PAPEL,
  comoEstaElPapel,
  comoSeManda,
  elCajonSegunElSensor,
  esSoloElCajon,
  laImagenEn,
  laLinea2ParaDibujar,
  laPruebaDeLasLetras,
  lasPegatinasEnBrother,
  lasPegatinasEnTspl,
  type ComoEstaElPapel,
  type ComoSalio,
} from '@estook/impresion';
import type { ElAyudante } from './el-ayudante.ts';

/**
 * **Cada impresora por su camino** (la caja 1.10.0, decisión 0179). La cola y las pruebas de Ajustes
 * dicen «este papel a esta impresora»; aquí se decide cómo:
 *
 *   1 · **el idioma** (`comoSeManda`): en letra (ESC/POS o Star), como imagen (lo dibuja el ayudante
 *       y se envuelve en la orden de imagen de su idioma) o como una página por el controlador
 *   2 · **el camino**: la red (el 9100), una cola de Windows (USB o con su controlador, en crudo), el
 *       puerto serie (también Bluetooth) u OPOS (el cajón de un TPV todo en uno)
 */

/** Lo que hace falta saber de una impresora para mandarle algo. */
export interface ImpresoraParaMandar {
  readonly id?: string;
  readonly direccion: string;
  readonly anchoMm: number;
  /** Sin decirlo, la red (las de antes de la 1.10.0). */
  readonly camino?: CaminoDeLaImpresora;
  /** Sin decirlo, como siempre: ESC/POS, en letra, la 858. */
  readonly como?: ComoSeLeHabla;
  /**
   * Un cajón suelto (0179). A uno por el puerto serie **no se le pregunta nada**: muchos se abren con
   * cualquier byte que les llegue.
   */
  readonly clase?: 'impresora' | 'cajon';
}

/** Lo de fuera: la red y el ayudante. Para probarlo sin impresoras. */
export interface LosCaminosDeFuera {
  readonly ayudante: Pick<
    ElAyudante,
    'crudo' | 'estado' | 'dibujar' | 'pagina' | 'pegatina' | 'pegatinaPagina' | 'serie' | 'opos'
  > | null;
  mandarPorLaRed(direccion: string, bytes: Uint8Array): Promise<ComoSalio>;
  papelPorLaRed(direccion: string): Promise<ComoEstaElPapel | 'no_responde'>;
  contestaEnLaRed(direccion: string): Promise<boolean>;
  unBytePorLaRed(direccion: string, pregunta: Uint8Array): Promise<number | null>;
  /** El logo del local que tiene guardado la caja (0280). Nulo: los tickets salen sin él. */
  readonly logo?: ElLogoDelTicket | null;
}

const SIN_AYUDANTE: ComoSalio = { salio: false, porque: 'Falta el ayudante de la caja' };

export class LosCaminos {
  constructor(private readonly fuera: LosCaminosDeFuera) {}

  /** **Los bytes, por su camino**, tal cual. */
  async enviar(impresora: ImpresoraParaMandar, bytes: Uint8Array): Promise<ComoSalio> {
    const ayudante = this.fuera.ayudante;
    switch (impresora.camino ?? 'red') {
      case 'red':
        return this.fuera.mandarPorLaRed(impresora.direccion, bytes);
      case 'usb':
      case 'windows':
        return ayudante === null ? SIN_AYUDANTE : ayudante.crudo(impresora.direccion, bytes);
      case 'serie': {
        if (ayudante === null) return SIN_AYUDANTE;
        const r = await ayudante.serie(impresora.direccion, bytes);
        return { salio: r.salio, porque: r.porque };
      }
      case 'opos':
        return { salio: false, porque: 'Un cajón no imprime' };
      case 'integrada':
      case 'bluetooth':
        return { salio: false, porque: 'Esta impresora es de Estook TPV en Android' };
    }
  }

  /** **Un papel a una impresora**: en su idioma y por su camino. */
  async mandar(impresora: ImpresoraParaMandar, papel: PapelCompuesto): Promise<ComoSalio> {
    const como = impresora.como ?? COMO_DE_SIEMPRE;
    const ayudante = this.fuera.ayudante;
    // El cajón de un TPV todo en uno, por OPOS: solo se abre.
    if ((impresora.camino ?? 'red') === 'opos') {
      if (!esSoloElCajon(papel)) return { salio: false, porque: 'Un cajón no imprime' };
      if (ayudante === null) return SIN_AYUDANTE;
      const r = await ayudante.opos(impresora.direccion, 'abrir');
      return { salio: r.salio, porque: r.porque };
    }
    const manda = this.comoVaEste(papel, como, impresora);
    switch (manda.como) {
      case 'nada':
        return { salio: false, porque: manda.porque };
      case 'pegatina_pagina':
        if (ayudante === null) return SIN_AYUDANTE;
        return ayudante.pegatinaPagina(
          impresora.direccion,
          manda.escrita,
          manda.tamano,
          manda.cuantas,
        );
      case 'pegatina': {
        if (ayudante === null) return SIN_AYUDANTE;
        const dibujo = await ayudante.pegatina(manda.pegatina);
        if (dibujo === null) return { salio: false, porque: 'No se pudo dibujar' };
        const envolver = como.idioma === 'brother_ql' ? lasPegatinasEnBrother : lasPegatinasEnTspl;
        return this.enviar(impresora, envolver(dibujo, manda.tamano, manda.cuantas));
      }
      case 'bytes':
        return this.enviar(impresora, manda.bytes);
      case 'pagina':
        if (ayudante === null) return SIN_AYUDANTE;
        return ayudante.pagina(impresora.direccion, manda.papel);
      case 'imagen': {
        const enLetra = manda.siNoSeDibuja;
        const dibujos = ayudante === null ? null : await ayudante.dibujar(manda.papel);
        if (dibujos === null) {
          // **El papel sale siempre** (0218): si no se puede dibujar, en letra, con «ANTES» y «AHORA».
          if (enLetra !== undefined) return this.enviar(impresora, enLetra);
          return ayudante === null ? SIN_AYUDANTE : { salio: false, porque: 'No se pudo dibujar' };
        }
        return this.enviar(
          impresora,
          laImagenEn(como.idioma, dibujos, manda.papel, como.cajon.patilla),
        );
      }
    }
  }

  /** **El papel sale siempre** (0280): si el logo diera guerra, sale sin él. */
  private comoVaEste(papel: PapelCompuesto, como: ComoSeLeHabla, impresora: ImpresoraParaMandar) {
    const ancho = elAncho(impresora.anchoMm);
    const camino = impresora.camino ?? 'red';
    try {
      return comoSeManda(papel, como, ancho, camino, this.fuera.logo ?? null);
    } catch {
      const { version, piezas, pegatina } = papel;
      const sinLogo = { version, piezas, ...(pegatina === undefined ? {} : { pegatina }) };
      return comoSeManda(sinLogo, como, ancho, camino);
    }
  }

  /**
   * **Cómo está**: el papel en las ESC/POS (por la red o el puerto serie); si contesta, en las Star; lo
   * que diga Windows de su cola. Lo que no se sabe se da por bien: no para el servicio.
   */
  async comoEsta(impresora: ImpresoraParaMandar): Promise<ComoEstaElPapel | 'no_responde'> {
    const como = impresora.como ?? COMO_DE_SIEMPRE;
    const ayudante = this.fuera.ayudante;
    switch (impresora.camino ?? 'red') {
      case 'red':
        if (como.idioma === 'escpos') return this.fuera.papelPorLaRed(impresora.direccion);
        return (await this.fuera.contestaEnLaRed(impresora.direccion)) ? 'bien' : 'no_responde';
      case 'usb':
      case 'windows': {
        if (ayudante === null) return 'bien';
        const estado = await ayudante.estado(impresora.direccion);
        if (estado === null) return 'no_responde';
        return estado === 'lista' ? 'bien' : estado;
      }
      case 'serie': {
        if (ayudante === null || impresora.clase === 'cajon') return 'bien';
        const pregunta = como.idioma === 'escpos' ? PREGUNTAR_POR_EL_PAPEL : new Uint8Array();
        const r = await ayudante.serie(impresora.direccion, pregunta, pregunta.length > 0 ? 1 : 0);
        if (!r.salio) return 'no_responde';
        const byte = r.leido[0];
        return byte === undefined ? 'bien' : comoEstaElPapel(byte);
      }
      case 'opos':
      case 'integrada':
      case 'bluetooth':
        return 'bien';
    }
  }

  /**
   * **Lo que dice el sensor del cajón, tal cual** (para aprenderlo): el byte de DLE EOT 1 en las ESC/POS
   * por la red o el puerto serie; en OPOS, 0x04 si está abierto. Nulo si no se puede saber.
   */
  async elSensor(impresora: ImpresoraParaMandar): Promise<number | null> {
    const como = impresora.como ?? COMO_DE_SIEMPRE;
    const ayudante = this.fuera.ayudante;
    switch (impresora.camino ?? 'red') {
      case 'red':
        return como.idioma === 'escpos'
          ? this.fuera.unBytePorLaRed(impresora.direccion, PREGUNTAR_POR_EL_CAJON)
          : null;
      case 'serie': {
        if (ayudante === null || como.idioma !== 'escpos' || impresora.clase === 'cajon')
          return null;
        const r = await ayudante.serie(impresora.direccion, PREGUNTAR_POR_EL_CAJON, 1);
        return r.leido[0] ?? null;
      }
      case 'opos': {
        if (ayudante === null) return null;
        const r = await ayudante.opos(impresora.direccion, 'como');
        return r.abierto === null ? null : r.abierto ? 0x04 : 0;
      }
      default:
        // Por la cola de Windows no se lee nada: solo se escribe.
        return null;
    }
  }

  /** **Si el cajón está abierto**, con lo aprendido de su sensor. Nulo si no se sabe. */
  async elCajon(impresora: ImpresoraParaMandar): Promise<'abierto' | 'cerrado' | null> {
    const como = impresora.como ?? COMO_DE_SIEMPRE;
    if ((impresora.camino ?? 'red') === 'opos') {
      const byte = await this.elSensor(impresora);
      return byte === null ? null : byte !== 0 ? 'abierto' : 'cerrado';
    }
    if (como.cajon.sensor !== 'abierto_alto' && como.cajon.sensor !== 'abierto_bajo') return null;
    const byte = await this.elSensor(impresora);
    return byte === null ? null : elCajonSegunElSensor(byte, como.cajon.sensor);
  }

  /**
   * **La prueba de las letras** («Añadir», paso 2): la línea 1 en letra con esa tabla y la 2 dibujada.
   */
  async probarLasLetras(
    impresora: ImpresoraParaMandar,
    idioma: IdiomaDeLaImpresora,
    tabla: ComoSeLeHabla['tabla'],
  ): Promise<ComoSalio> {
    const ayudante = this.fuera.ayudante;
    if (ayudante === null) return SIN_AYUDANTE;
    const linea2 = laLinea2ParaDibujar(elAncho(impresora.anchoMm));
    const dibujos = await ayudante.dibujar(linea2);
    const dibujo = dibujos?.[0];
    if (dibujo === undefined) return { salio: false, porque: 'No se pudo dibujar' };
    if (idioma === 'controlador') {
      return ayudante.pagina(impresora.direccion, linea2);
    }
    return this.enviar(impresora, laPruebaDeLasLetras(idioma, tabla, dibujo));
  }
}
