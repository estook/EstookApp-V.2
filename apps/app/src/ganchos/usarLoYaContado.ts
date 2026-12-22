import { useRef, useState } from 'react';
import { usarSesion } from '../sesion/Sesion.tsx';

/**
 * **Que nada cuente dos veces** (0199, 27): antes de registrar una compra se mira si algo de lo que
 * trae se contó el día en que llegó o después. Si es así, lo contado ya lo tenía, y se pregunta.
 *
 * Con la API de antes, o sin respuesta, no se pregunta nada y se registra como siempre.
 */

/** Lo que entra de cada producto, en su unidad de uso. */
export interface LoQueEntra {
  readonly productoId: string;
  readonly nombre: string;
  readonly unidadDeUso: string;
  readonly cuanto: number;
}

export interface ProductoYaContado {
  readonly productoId: string;
  readonly nombre: string;
  readonly categoria: string | null;
  readonly miniatura: string | null;
  readonly unidadDeUso: string;
  readonly hay: number;
  readonly contadoEl: string;
  readonly ya: boolean;
}

interface LoYaContado {
  readonly llego: string;
  readonly hoy: string;
  readonly productos: readonly ProductoYaContado[];
}

export interface PreguntaDeLoContado extends LoYaContado {
  readonly entra: readonly LoQueEntra[];
}

/** Más productos no caben en la dirección de una consulta. Ninguna compra llega. */
const COMO_MUCHO = 150;

export function usarLoYaContado() {
  const { cliente } = usarSesion();
  const [pregunta, setPregunta] = useState<PreguntaDeLoContado | null>(null);
  // Lo contestado vale para esa compra: si se cambia lo que trae, se vuelve a mirar.
  const contestado = useRef<{ readonly de: string; readonly ya: readonly string[] } | null>(null);
  const preguntando = useRef('');

  return {
    pregunta,
    /** Los que ya estaban; nulo si hay que preguntarlo, y entonces sale `pregunta`. */
    async mirar(
      entra: readonly LoQueEntra[],
      cual: { readonly pedidoId?: string; readonly fecha?: string | null },
    ): Promise<readonly string[] | null> {
      const deVerdad = entra.filter((l) => l.cuanto > 0);
      const de = JSON.stringify([deVerdad, cual]);
      if (contestado.current?.de === de) return contestado.current.ya;
      if (deVerdad.length === 0) return [];
      const respuesta = await cliente.consultar<LoYaContado>(
        'lo_ya_contado',
        cual.pedidoId === undefined
          ? {
              productos: [...new Set(deVerdad.map((l) => l.productoId))]
                .slice(0, COMO_MUCHO)
                .join(','),
              ...(cual.fecha === null || cual.fecha === undefined ? {} : { fecha: cual.fecha }),
            }
          : { pedido_id: cual.pedidoId },
      );
      if (!respuesta.ok) return [];
      const llegan = new Set(deVerdad.map((l) => l.productoId));
      const productos = respuesta.datos.productos.filter((p) => llegan.has(p.productoId));
      if (productos.length === 0) return [];
      preguntando.current = de;
      setPregunta({ ...respuesta.datos, productos, entra: deVerdad });
      return null;
    },
    contestar: (ya: readonly string[]) => {
      contestado.current = { de: preguntando.current, ya };
      setPregunta(null);
    },
    dejarlo: () => {
      setPregunta(null);
    },
  };
}
