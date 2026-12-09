/**
 * **La declaración responsable de Estook**, en el orden que manda la ley (decisión 0173; Orden
 * HAC/1177/2024, art. 15, leído en el BOE el 9-dic-2026). **Un solo sitio** para lo que se lee en
 * la pantalla (Estook y Estook TPV) y en el PDF: las dos la pintan con estas filas.
 *
 * Lo que pide el artículo 15:
 *   · empieza con el título «DECLARACIÓN RESPONSABLE DEL SISTEMA INFORMÁTICO DE FACTURACIÓN»
 *   · lleva, **en ese orden**, las letras a) a l), y **cada dato con delante el texto que lo
 *     describe** (por eso las etiquetas son largas: son las de la ley)
 *   · después, **a modo de anexo**, lo recomendado: otras formas de contacto, la web, cómo cumple
 *     y lo que el productor crea de interés (aquí, Verifacti, que tiene su propia declaración,
 *     art. 15.4)
 *
 * Los datos de quien la firma (nombre, NIF, dirección, fecha y lugar) **no van en el código, que es
 * público**: se escriben en el admin, Facturación.
 */

import { CORREO_DE_AYUDA, TELEFONO_DE_AYUDA } from './registro.ts';

export const TITULO_DE_LA_DECLARACION =
  'DECLARACIÓN RESPONSABLE DEL SISTEMA INFORMÁTICO DE FACTURACIÓN';

/** La web de Estook, para el anexo (art. 15.2.b). */
export const LA_WEB_DE_ESTOOK = 'https://estook.com';

export interface ComponenteDeLaDeclaracion {
  readonly nombre: string;
  readonly queHace: string;
}

export interface DatosDeLaDeclaracion {
  /** Sin los datos de quien la firma, o sin fecha y lugar: un borrador, y lo dice. */
  readonly borrador: boolean;
  readonly sistema: { readonly nombre: string; readonly id: string; readonly version: string };
  /** Lo que hace el sistema y sus funciones principales (letra d). Una API de antes no lo manda. */
  readonly descripcion?: string;
  readonly componentes: readonly ComponenteDeLaDeclaracion[];
  readonly verifacti: {
    readonly nombre: string;
    readonly id: string;
    readonly version: string;
    readonly url: string;
  } | null;
  /** Desde la 1.1 (0158), no: también sin envío. Sin decir (una API de antes): sí. */
  readonly soloVerifactu?: boolean;
  readonly firma: string;
  readonly productor: {
    readonly nombre: string | null;
    readonly nif: string | null;
    readonly direccion: string | null;
  };
  readonly cumplimiento: string;
  /** «09/12/2026»: día, mes y año, en ese orden (letra l). */
  readonly firmadaEl: string | null;
  /** «Bilbao, España»: localidad y país, en ese orden (letra l). */
  readonly lugar: string | null;
  /** Cómo cumple, para el anexo (art. 15.2.c). Una API de antes no lo manda. */
  readonly comoCumple?: readonly string[];
}

export type ValorDeLaFila =
  | { readonly tipo: 'texto'; readonly texto: string }
  | {
      readonly tipo: 'componentes';
      readonly descripcion: string | null;
      readonly lista: readonly ComponenteDeLaDeclaracion[];
    };

export interface FilaDeLaDeclaracion {
  readonly letra: 'a' | 'b' | 'c' | 'd' | 'e' | 'f' | 'g' | 'h' | 'i' | 'j' | 'k' | 'l';
  /** El texto que describe el dato, como lo pide la ley. */
  readonly que: string;
  readonly valor: ValorDeLaFila;
}

const SIN_RELLENAR = 'Sin rellenar';

const oFalta = (texto: string | null): string =>
  texto === null || texto.trim() === '' ? SIN_RELLENAR : texto;

const texto = (t: string): ValorDeLaFila => ({ tipo: 'texto', texto: t });

/** Las doce letras del artículo 15.1, en su orden, cada una con su texto delante. */
export function lasFilasDeLaDeclaracion(d: DatosDeLaDeclaracion): readonly FilaDeLaDeclaracion[] {
  const fechaYLugar =
    d.firmadaEl === null && d.lugar === null
      ? SIN_RELLENAR
      : `${oFalta(d.firmadaEl)} · ${oFalta(d.lugar)}`;
  return [
    { letra: 'a', que: 'Nombre del sistema informático', valor: texto(d.sistema.nombre) },
    {
      letra: 'b',
      que: 'Código identificador del sistema informático',
      valor: texto(d.sistema.id),
    },
    {
      letra: 'c',
      que: 'Identificador completo de la versión del sistema informático',
      valor: texto(d.sistema.version),
    },
    {
      letra: 'd',
      que: 'Componentes, hardware y software, del sistema informático, con lo que hace y sus principales funcionalidades',
      valor: { tipo: 'componentes', descripcion: d.descripcion ?? null, lista: d.componentes },
    },
    {
      letra: 'e',
      que: 'Si se ha producido para funcionar exclusivamente como «VERI*FACTU»',
      valor: texto(
        d.soloVerifactu === false
          ? 'No. Funciona como «VERI*FACTU» y también sin remisión (NO VERI*FACTU).'
          : 'Sí.',
      ),
    },
    {
      letra: 'f',
      que: 'Si permite ser usado por varios obligados tributarios, o por un mismo usuario para dar soporte a la facturación de varios obligados tributarios',
      valor: texto('Sí.'),
    },
    {
      letra: 'g',
      que: 'Tipos de firma utilizados para firmar los registros de facturación y de evento cuando no se usa como «VERI*FACTU»',
      valor: texto(d.firma),
    },
    {
      letra: 'h',
      que: 'Nombre y apellidos o razón social de la persona o entidad productora',
      valor: texto(oFalta(d.productor.nombre)),
    },
    {
      letra: 'i',
      que: 'Número de identificación fiscal (NIF) español de la persona o entidad productora',
      valor: texto(oFalta(d.productor.nif)),
    },
    {
      letra: 'j',
      que: 'Dirección postal completa de contacto de la persona o entidad productora',
      valor: texto(oFalta(d.productor.direccion)),
    },
    {
      letra: 'k',
      que: 'Declaración de cumplimiento',
      valor: texto(d.cumplimiento),
    },
    {
      letra: 'l',
      que: 'Fecha y lugar en los que la persona o entidad productora suscribe esta declaración',
      valor: texto(fechaYLugar),
    },
  ];
}

export interface FilaDelAnexo {
  readonly que: string;
  readonly lineas: readonly string[];
  /** Una dirección que se puede abrir, si la hay. */
  readonly enlace?: string;
}

/** Lo recomendado del artículo 15.2, a modo de anexo, tras lo obligatorio. */
export function elAnexoDeLaDeclaracion(d: DatosDeLaDeclaracion): readonly FilaDelAnexo[] {
  const anexo: FilaDelAnexo[] = [
    {
      que: 'Otras formas de contacto con la persona productora',
      lineas: [`Correo: ${CORREO_DE_AYUDA}`, `Teléfono: ${TELEFONO_DE_AYUDA}`],
    },
    {
      que: 'Dirección de Internet con información sobre el sistema',
      lineas: [LA_WEB_DE_ESTOOK],
      enlace: LA_WEB_DE_ESTOOK,
    },
  ];
  if (d.comoCumple !== undefined && d.comoCumple.length > 0) {
    anexo.push({
      que: 'Cómo cumple el sistema las especificaciones de la orden',
      lineas: d.comoCumple,
    });
  }
  anexo.push(
    d.verifacti === null
      ? {
          que: 'Componente de otro productor (art. 15.4 de la orden)',
          lineas: [
            'Verifacti (Bilbabit SL), colaborador social de la AEAT, genera y remite los registros en la modalidad «VERI*FACTU». Su versión vigente no se ha podido leer ahora: está en su propia declaración responsable.',
          ],
        }
      : {
          que: 'Componente de otro productor (art. 15.4 de la orden)',
          lineas: [
            `Verifacti (Bilbabit SL), colaborador social de la AEAT, genera y remite los registros en la modalidad «VERI*FACTU». Su sistema: ${d.verifacti.nombre} · ${d.verifacti.id}, versión ${d.verifacti.version}, con su propia declaración responsable.`,
          ],
          enlace: d.verifacti.url,
        },
  );
  return anexo;
}
