import { useState } from 'react';
import { CORREO_DE_AYUDA, comoEsElNif, laParadaDeUnaDireccion } from '@estook/dominio';
import { Aviso } from '@estook/ui';
import './planes.css';

/** Con qué datos sale la factura: lo que piden `empezar_a_pagar` y `cambiar_de_plan` (0231). */
export interface DatosDeLaFactura {
  readonly nif: string;
  readonly nombre: string;
  readonly direccion: string;
}

const VACIOS: DatosDeLaFactura = { nif: '', nombre: '', direccion: '' };

/**
 * «Necesito factura con NIF» (0232, lámina 2). En Gestión se puede dejar apagado; en los demás planes el
 * NIF es obligatorio y sale abierto. `listos` es lo que se manda: nulo si falta algo.
 */
export function useLosDatosDeLaFactura(obligatoria: boolean) {
  const [pedida, setPedida] = useState(obligatoria);
  const [datos, setDatos] = useState<DatosDeLaFactura>(VACIOS);
  const [intentado, setIntentado] = useState(false);
  const abierta = obligatoria || pedida;
  const nif = comoEsElNif(datos.nif);
  const fallos = {
    nif: nif.valido ? null : datos.nif.trim() === '' ? 'Escribe el NIF o CIF.' : nif.porque,
    nombre: datos.nombre.trim().length < 2 ? 'Escribe el nombre o la razón social.' : null,
    direccion: datos.direccion.trim().length < 5 ? 'Escribe la dirección completa.' : null,
  };
  const completos = Object.values(fallos).every((f) => f === null);
  return {
    abierta,
    obligatoria,
    pedida,
    setPedida,
    datos,
    setDatos,
    fallos: intentado ? fallos : { nif: null, nombre: null, direccion: null },
    /** Se llama al pagar: enseña lo que falta. Verdadero si se puede seguir. */
    revisar: () => {
      setIntentado(true);
      return !abierta || completos;
    },
    listos:
      abierta && completos
        ? {
            nif: datos.nif.trim(),
            nombre: datos.nombre.trim(),
            direccion: datos.direccion.trim(),
          }
        : null,
  };
}

export function LosDatosDeLaFactura({
  de,
  frase = 'La recibes con cada cobro, en tu correo.',
}: {
  readonly de: ReturnType<typeof useLosDatosDeLaFactura>;
  readonly frase?: string;
}) {
  // **Antes de pagar Estook TPV, no después** (0276): con ese domicilio fiscal no podría hacer ni un ticket.
  const parada = de.obligatoria ? laParadaDeUnaDireccion(de.datos.direccion) : null;
  const campo = (cual: keyof DatosDeLaFactura, nombre: string, completar: string) => {
    const fallo = de.fallos[cual];
    return (
      <label className="pl-campo">
        <span>{nombre}</span>
        <input
          value={de.datos[cual]}
          autoComplete={completar}
          autoCapitalize={cual === 'nif' ? 'characters' : 'words'}
          spellCheck={false}
          aria-invalid={fallo !== null}
          onChange={(e) => {
            de.setDatos({ ...de.datos, [cual]: e.target.value });
          }}
        />
        {fallo !== null && <em role="alert">{fallo}</em>}
      </label>
    );
  };
  return (
    <section className="cc-tarjeta pl-factura" aria-label="Tu factura">
      {de.obligatoria ? (
        <div className="pide">
          <span>
            <strong>Tu factura</strong>
            <small>{frase}</small>
          </span>
        </div>
      ) : (
        <button
          type="button"
          role="switch"
          aria-checked={de.pedida}
          className="pide"
          onClick={() => {
            de.setPedida(!de.pedida);
          }}
        >
          <span>
            <strong>Necesito factura con NIF</strong>
            <small>{de.pedida ? frase : 'Si no, recibes un recibo.'}</small>
          </span>
          <span className="pl-llave" aria-hidden />
        </button>
      )}
      {de.abierta && (
        <div>
          {campo('nif', 'NIF o CIF', 'off')}
          {campo('nombre', 'Nombre o razón social', 'organization')}
          {campo('direccion', 'Dirección fiscal', 'street-address')}
        </div>
      )}
      {parada !== null && (
        <div className="pl-parada">
          <Aviso tono="atencion" titulo={parada.titulo}>
            Con ese domicilio fiscal, hoy no puedes hacer tickets con Estook TPV ni abrir su caja.
            Antes de pagar, escríbenos a {CORREO_DE_AYUDA}.
          </Aviso>
        </div>
      )}
    </section>
  );
}
