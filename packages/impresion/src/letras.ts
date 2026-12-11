import type { TablaDeLetras } from '@estook/dominio';

/**
 * **Las letras, en la tabla de cada impresora** (T5 · 1, 0119; la 0179 añade la 850 y la 1252).
 *
 * El €, la ñ y las tildes no son ASCII: cada impresora los lleva en una tabla. La **858** es la de
 * siempre (la 850 con el €); la **850**, para las chinas que no tienen la 858 (el € sale «EUR»); la
 * **1252**, la de Windows. Lo que no está en la tabla se cambia por su parecido (las comillas curvas por
 * rectas) o por «?», nunca se manda roto.
 */

/** Lo que no es ASCII, en la página 858. */
const PAGINA_858: Readonly<Record<string, number>> = {
  Ç: 0x80,
  ü: 0x81,
  é: 0x82,
  â: 0x83,
  ä: 0x84,
  à: 0x85,
  å: 0x86,
  ç: 0x87,
  ê: 0x88,
  ë: 0x89,
  è: 0x8a,
  ï: 0x8b,
  î: 0x8c,
  ì: 0x8d,
  Ä: 0x8e,
  Å: 0x8f,
  É: 0x90,
  æ: 0x91,
  Æ: 0x92,
  ô: 0x93,
  ö: 0x94,
  ò: 0x95,
  û: 0x96,
  ù: 0x97,
  ÿ: 0x98,
  Ö: 0x99,
  Ü: 0x9a,
  ø: 0x9b,
  '£': 0x9c,
  Ø: 0x9d,
  '×': 0x9e,
  á: 0xa0,
  í: 0xa1,
  ó: 0xa2,
  ú: 0xa3,
  ñ: 0xa4,
  Ñ: 0xa5,
  ª: 0xa6,
  º: 0xa7,
  '¿': 0xa8,
  '®': 0xa9,
  '½': 0xab,
  '¼': 0xac,
  '¡': 0xad,
  '«': 0xae,
  '»': 0xaf,
  Á: 0xb5,
  Â: 0xb6,
  À: 0xb7,
  '©': 0xb8,
  ã: 0xc6,
  Ã: 0xc7,
  Ê: 0xd2,
  Ë: 0xd3,
  È: 0xd4,
  '€': 0xd5,
  Í: 0xd6,
  Î: 0xd7,
  Ï: 0xd8,
  Ì: 0xde,
  Ó: 0xe0,
  ß: 0xe1,
  Ô: 0xe2,
  Ò: 0xe3,
  õ: 0xe4,
  Õ: 0xe5,
  Ú: 0xe9,
  Û: 0xea,
  Ù: 0xeb,
  '°': 0xf8,
  '·': 0xfa,
};

/** Lo que no está en la página, por su parecido. */
const PARECIDO: Readonly<Record<string, string>> = {
  '‘': "'",
  '’': "'",
  '‚': "'",
  '“': '"',
  '”': '"',
  '„': '"',
  '–': '-',
  '—': '-',
  '…': '...',
  ' ': ' ',
  ' ': ' ',
  '•': '·',
  '✓': 'v',
};

/** Un texto, en los bytes de la página 858. */
export function enLaPagina858(texto: string): number[] {
  const bytes: number[] = [];
  for (const letra of texto.normalize('NFC')) {
    const cambiada = PARECIDO[letra] ?? letra;
    for (const l of cambiada) {
      const codigo = l.codePointAt(0) ?? 0x3f;
      if (codigo >= 0x20 && codigo < 0x7f) bytes.push(codigo);
      else bytes.push(PAGINA_858[l] ?? 0x3f);
    }
  }
  return bytes;
}

/** En la 850 el byte del € es la «ı» turca: el € se escribe «EUR». */
export function enLaPagina850(texto: string): number[] {
  return enLaPagina858(texto.replace(/€/g, 'EUR'));
}

/** Lo de la 1252 que no es como en Unicode (lo demás, de 0xA0 a 0xFF, es igual). */
const PAGINA_1252: Readonly<Record<string, number>> = {
  '€': 0x80,
  '‚': 0x82,
  '„': 0x84,
  '…': 0x85,
  '‘': 0x91,
  '’': 0x92,
  '“': 0x93,
  '”': 0x94,
  '•': 0x95,
  '–': 0x96,
  '—': 0x97,
};

/** Un texto, en los bytes de la 1252 (la de Windows). */
export function enLaPagina1252(texto: string): number[] {
  const bytes: number[] = [];
  for (const letra of texto.normalize('NFC')) {
    const codigo = letra.codePointAt(0) ?? 0x3f;
    if (codigo >= 0x20 && codigo < 0x7f) bytes.push(codigo);
    else if (codigo >= 0xa0 && codigo <= 0xff) bytes.push(codigo === 0xa0 ? 0x20 : codigo);
    else {
      const propio = PAGINA_1252[letra];
      if (propio !== undefined) bytes.push(propio);
      else {
        const parecido = PARECIDO[letra];
        if (parecido === undefined) bytes.push(0x3f);
        else bytes.push(...enLaPagina1252(parecido));
      }
    }
  }
  return bytes;
}

/** Un texto, en los bytes de su tabla. */
export function enLaTabla(texto: string, tabla: TablaDeLetras): number[] {
  if (tabla === '850') return enLaPagina850(texto);
  if (tabla === '1252') return enLaPagina1252(texto);
  return enLaPagina858(texto);
}
