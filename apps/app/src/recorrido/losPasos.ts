import type { Puesto } from '@estook/ui';

/**
 * Lo que dice el recorrido de la primera vez, **según el puesto** (0285). Los cuatro sitios son los mismos para
 * todos; lo que hay en cada uno, no: a una camarera no se le habla del Almacén ni de «Editar» un Panel que no
 * edita. Las apps y el fichar salen de lo que tiene de verdad, no de una lista aparte.
 */
export interface Paso {
  readonly donde: 'menu' | 'hacer' | 'buscar' | 'panel';
  readonly titulo: string;
  readonly frase: { readonly movil: string; readonly escritorio: string };
}

export interface LoSuyo {
  readonly puesto: Puesto;
  /** Los nombres de sus apps, en su orden. */
  readonly apps: readonly string[];
  /** Si ficha: quien no, en el botón de Fogón solo tiene a Fogón. */
  readonly ficha: boolean;
}

const QUE_BUSCA: Readonly<Record<Puesto, string>> = {
  gerente: 'Un producto, una persona, un proveedor o una pantalla.',
  'jefe-cocina': 'Un producto, un plato, un proveedor o una pantalla.',
  'jefe-sala': 'Un plato o una pantalla.',
  cocina: 'Un producto, un plato o una pantalla.',
  sala: 'Un plato o una pantalla.',
};

const QUE_HAY_EN_SU_PANEL: Readonly<Record<Puesto, string>> = {
  gerente:
    'Lo que tienes que mirar hoy. Toca una cifra para verla en grande, y «Editar» para quitar o añadir.',
  'jefe-cocina':
    'El coste, la merma y lo que falta. Toca una cifra para verla en grande, y «Editar» para quitar o añadir.',
  'jefe-sala':
    'Las ventas y cómo va la sala. Toca una cifra para verla en grande, y «Editar» para quitar o añadir.',
  cocina: 'Tu turno, lo que caduca y lo que se ha agotado. Cada día, al llegar.',
  sala: 'Tu turno, lo agotado y lo que deja escrito el encargado. Cada día, al llegar.',
};

/** «Carta, Calendario y Equipo»; con más de tres, «Almacén, Carta, Equipo…». */
function unosCuantos(nombres: readonly string[]): string {
  if (nombres.length > 3) return `${nombres.slice(0, 3).join(', ')}…`;
  const ultimo = nombres.at(-1) ?? '';
  return nombres.length < 2 ? ultimo : `${nombres.slice(0, -1).join(', ')} y ${ultimo}`;
}

export function losPasosDelRecorrido({ puesto, apps, ficha }: LoSuyo): readonly Paso[] {
  const hacer = ficha
    ? 'Aquí fichas la entrada y la salida, y le preguntas a Fogón lo que quieras. Está en todas las pantallas.'
    : 'Pregúntale lo que quieras. Está en todas las pantallas.';
  return [
    {
      donde: 'menu',
      titulo: 'Tus apps',
      frase: {
        movil: `La estrella abre tus apps: ${unosCuantos(apps)}. Dentro de cada una, sus pantallas van en la barra de abajo.`,
        escritorio: `Tus apps, a la izquierda: ${unosCuantos(apps)}. Para plegar el menú o abrirlo, toca el logo de arriba.`,
      },
    },
    {
      donde: 'hacer',
      // Lleva su cara desde el 8-nov (0143): el «+» que decía el recorrido ya no estaba.
      titulo: ficha ? 'Fichar y Fogón' : 'Fogón',
      frase: { movil: hacer, escritorio: hacer },
    },
    {
      donde: 'buscar',
      titulo: 'Busca lo que sea',
      frase: {
        movil: `${QUE_BUSCA[puesto]} No hacen falta tildes.`,
        escritorio: `${QUE_BUSCA[puesto]} También con Ctrl+K, desde cualquier sitio.`,
      },
    },
    {
      donde: 'panel',
      titulo: 'Tu Panel',
      frase: { movil: QUE_HAY_EN_SU_PANEL[puesto], escritorio: QUE_HAY_EN_SU_PANEL[puesto] },
    },
  ];
}
