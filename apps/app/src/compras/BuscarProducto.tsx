import { useState } from 'react';
import { Cargando } from '@estook/ui';
import type { MisProductos, ProductoEnLista } from '../almacen/contrato.ts';
import { usarLectura } from '../ganchos/usarLectura.ts';
import { Bloque, CajaDeBuscar, Fila, Filas, Pastilla } from './piezas.tsx';

/**
 * Buscar un producto en una compra (0199): el mismo buscador de Almacén, con los de ese proveedor
 * primero. El que ya está en la lista también sale, y al elegirlo se va a él. Si no existe, se crea
 * sin salir de aquí.
 */
export function BuscarProducto({
  primeroDe,
  yaEstan,
  alElegir,
  alEscanear,
  alCrear,
}: {
  readonly primeroDe: string;
  readonly yaEstan: ReadonlySet<string>;
  readonly alElegir: (producto: ProductoEnLista) => void;
  readonly alEscanear: () => void;
  readonly alCrear?: (nombre: string) => void;
}) {
  const [texto, setTexto] = useState('');
  const buscado = texto.trim();
  const buscando = buscado.length >= 2;
  const consulta = usarLectura<MisProductos>(
    'mis_productos',
    { texto: buscado, limite: '8' },
    buscando,
  );
  // `sort` es estable: dentro de cada grupo se queda el orden de parecido del buscador.
  const suyo = (p: ProductoEnLista) => (p.proveedorId === primeroDe ? 1 : 0);
  const encontrados = [...(consulta.data?.productos ?? [])].sort((a, b) => suyo(b) - suyo(a));

  return (
    <>
      <CajaDeBuscar
        etiqueta="Busca un producto"
        valor={texto}
        alCambiar={setTexto}
        alEscanear={alEscanear}
      />
      {buscando && (
        <Bloque>
          {consulta.isPending ? (
            <Cargando que="los productos" lineas={2} />
          ) : (
            <Filas>
              {encontrados.map((p) => (
                <li key={p.id}>
                  <Fila
                    titulo={p.nombre}
                    debajo={[p.formato, p.proveedor].filter(Boolean).join(' · ') || 'Sin formato'}
                    alPulsar={() => {
                      setTexto('');
                      alElegir(p);
                    }}
                  >
                    {yaEstan.has(p.id) && <Pastilla>Ya está</Pastilla>}
                  </Fila>
                </li>
              ))}
              {encontrados.length === 0 && alCrear === undefined && (
                <li className="py-e2 text-secundario text-texto-suave">
                  No hay ningún producto que se parezca a «{buscado}».
                </li>
              )}
              {alCrear !== undefined && (
                <li>
                  <Fila
                    titulo={`Crear «${buscado}»`}
                    debajo={
                      encontrados.length === 0
                        ? 'No está en tu almacén.'
                        : 'Si no es ninguno de estos.'
                    }
                    alPulsar={() => {
                      setTexto('');
                      alCrear(buscado);
                    }}
                  />
                </li>
              )}
            </Filas>
          )}
        </Bloque>
      )}
    </>
  );
}
