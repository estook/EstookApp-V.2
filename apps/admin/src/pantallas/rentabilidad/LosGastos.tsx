import { useState, type FormEvent } from 'react';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { centimos, enEuros } from '@estook/dominio';
import { Boton, Botones, Campo, ErrorEnCristiano, PanelLateral, aCentimos } from '@estook/ui';
import { IconoAnadir, IconoBorrar } from '@estook/iconos';
import { Elegir, Grupo } from '../../armazon/piezas.tsx';
import type { LosGastosPorConfirmar } from '../../datos/rentabilidad.ts';
import { elNombreDelMes, sinPartir } from '../../datos/vendedores.ts';
import { usarSesion } from '../../sesion/Sesion.tsx';
import { euros } from '../../datos/rentabilidad.ts';

/**
 * Los gastos fijos de un mes. Vienen escritos del anterior: se cambia lo que haya cambiado y se confirma. Un
 * mes que ya ha acabado queda cerrado; el que está en curso se guarda, y se puede volver a cambiar.
 */

interface GastoEscrito {
  /** Para React: el nombre se puede cambiar mientras se escribe. */
  readonly clave: string;
  readonly nombre: string;
  readonly importe: string;
  readonly cadaMes: boolean;
  readonly nota: string | null;
  readonly nuevo: boolean;
}

const escrito = (c: number) => enEuros(centimos(c));

export function LosGastos({
  pendientes: p,
  alCerrar,
  alHecho,
}: {
  readonly pendientes: LosGastosPorConfirmar;
  readonly alCerrar: () => void;
  readonly alHecho: () => Promise<void>;
}) {
  const { cliente } = usarSesion();
  const [gastos, setGastos] = useState<readonly GastoEscrito[]>(() =>
    p.gastos.map((g, i) => ({
      clave: String(i),
      nombre: g.nombre,
      importe: escrito(g.importe),
      cadaMes: g.cadaMes,
      nota: g.nota,
      nuevo: false,
    })),
  );
  const [factura, setFactura] = useState(p.facturaDeLaIa === null ? '' : escrito(p.facturaDeLaIa));
  const [conFallos, setConFallos] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [enviando, setEnviando] = useState(false);
  const suMes = elNombreDelMes(p.mes).toLowerCase();

  const cambiar = (clave: string, que: Partial<GastoEscrito>) => {
    setGastos((antes) => antes.map((g) => (g.clave === clave ? { ...g, ...que } : g)));
  };
  const elImporte = (t: string) => {
    const c = aCentimos(t);
    return c === null || c < 0 ? null : c;
  };
  const laFactura = factura.trim() === '' ? null : elImporte(factura);
  const malEscrito = (g: GastoEscrito) => conFallos && elImporte(g.importe) === null;
  const facturaMal = factura.trim() !== '' && laFactura === null;

  async function alEnviar(evento: FormEvent) {
    evento.preventDefault();
    const listos = gastos.flatMap((g) => {
      const importe = elImporte(g.importe);
      return importe === null || g.nombre.trim() === ''
        ? []
        : [{ nombre: g.nombre.trim(), importe, cada_mes: g.cadaMes }];
    });
    if (listos.length !== gastos.length || facturaMal) {
      setConFallos(true);
      return;
    }
    setEnviando(true);
    setError(null);
    const respuesta = await cliente.ejecutar('admin_guardar_los_gastos', {
      mes: p.mes,
      gastos: listos,
      factura_de_la_ia: laFactura,
    });
    if (!respuesta.ok) {
      setEnviando(false);
      setError(respuesta.error);
      return;
    }
    await alHecho();
  }

  return (
    <PanelLateral
      abierta
      amplio
      titulo={`Los gastos de ${suMes}`}
      alCerrar={alCerrar}
      pie={
        <Botones>
          <Boton
            tono="principal"
            type="submit"
            form="los-gastos"
            cargando={enviando}
            textoCargando="Guardando"
          >
            {p.toca ? 'Están bien' : 'Guardar'}
          </Boton>
          <Boton tono="secundario" onClick={alCerrar}>
            Cancelar
          </Boton>
        </Botones>
      }
    >
      <form
        id="los-gastos"
        noValidate
        className="flex flex-col gap-e4"
        onSubmit={(evento) => {
          void alEnviar(evento);
        }}
      >
        <p>
          {p.toca
            ? 'Lo demás se cuenta solo. Confirma estos, sin IVA:'
            : 'Lo demás se cuenta solo. Estos, sin IVA, se confirman cuando acabe el mes:'}
        </p>
        {gastos.map((g) => (
          <div key={g.clave} className="flex flex-col gap-e3">
            {g.nuevo && (
              <Campo
                etiqueta="Qué gasto es"
                tipo="texto"
                name={`nombre-${g.clave}`}
                value={g.nombre}
                maxLength={80}
                {...(conFallos && g.nombre.trim() === '' && { error: 'Escribe qué gasto es.' })}
                onChange={(e) => {
                  cambiar(g.clave, { nombre: e.target.value });
                }}
              />
            )}
            <div className="flex items-start gap-e2">
              <div className="min-w-0 flex-1">
                <Campo
                  etiqueta={g.nuevo ? 'Cuánto es' : g.nombre}
                  tipo="texto"
                  inputMode="decimal"
                  autoComplete="off"
                  name={`importe-${g.clave}`}
                  value={g.importe}
                  detras="€"
                  {...(g.nota !== null && { ayuda: sinPartir(g.nota) })}
                  {...(malEscrito(g) && { error: 'Escribe cuánto es, en euros.' })}
                  onChange={(e) => {
                    cambiar(g.clave, { importe: e.target.value });
                  }}
                />
              </div>
              <button
                type="button"
                aria-label={`Quitar ${g.nombre.trim() === '' ? 'este gasto' : g.nombre}`}
                title="Quitar"
                className="mt-[25px] grid size-toque shrink-0 place-items-center rounded-medio text-texto-suave hover:bg-fondo hover:text-texto"
                onClick={() => {
                  setGastos((antes) => antes.filter((x) => x.clave !== g.clave));
                }}
              >
                <IconoBorrar size={20} />
              </button>
            </div>
            {g.nuevo && (
              <Grupo titulo="Cuándo se paga">
                <Elegir
                  de="Cuándo se paga"
                  opciones={[
                    { valor: 'cada_mes', texto: 'Cada mes' },
                    { valor: 'una_vez', texto: 'Solo este mes' },
                  ]}
                  elegidas={[g.cadaMes ? 'cada_mes' : 'una_vez']}
                  alElegir={(cual) => {
                    cambiar(g.clave, { cadaMes: cual === 'cada_mes' });
                  }}
                />
              </Grupo>
            )}
          </div>
        ))}
        <Boton
          tono="secundario"
          icono={<IconoAnadir size={20} />}
          onClick={() => {
            setGastos((antes) => [
              ...antes,
              {
                clave: crypto.randomUUID(),
                nombre: '',
                importe: '',
                cadaMes: true,
                nota: null,
                nuevo: true,
              },
            ]);
          }}
        >
          Añadir un gasto
        </Boton>
        <Campo
          etiqueta={`La factura de la IA de ${p.toca ? suMes : 'este mes'}`}
          tipo="texto"
          inputMode="decimal"
          autoComplete="off"
          name="factura-de-la-ia"
          value={factura}
          detras="€"
          {...(conFallos && facturaMal && { error: 'Escríbela en euros, o déjala vacía.' })}
          ayuda={`Opcional. Solo para comprobar que cuadra con lo que ha contado Estook: ${sinPartir(euros(p.iaContada))}.`}
          onChange={(e) => {
            setFactura(e.target.value);
          }}
        />
        {error !== null && <ErrorEnCristiano error={error} />}
      </form>
    </PanelLateral>
  );
}
