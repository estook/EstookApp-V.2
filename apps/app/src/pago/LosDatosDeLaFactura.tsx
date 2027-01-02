import { useState } from 'react';
import {
  CORREO_DE_AYUDA,
  comoEsElNif,
  laParadaAlPagar,
  provinciaDelCodigoPostal,
} from '@estook/dominio';
import { Aviso } from '@estook/ui';
import type { DatosFiscales } from './contrato.ts';
import './planes.css';

/** Con qué datos sale la factura: lo que piden `empezar_a_pagar` y `cambiar_de_plan` (0231 y 0281). */
export interface DatosDeLaFactura {
  readonly nif: string;
  readonly nombre: string;
  readonly calle: string;
  readonly numero: string;
  readonly codigo_postal: string;
  readonly municipio: string;
}

const VACIOS: DatosDeLaFactura = {
  nif: '',
  nombre: '',
  calle: '',
  numero: '',
  codigo_postal: '',
  municipio: '',
};
/** Lo que cabe en cada casilla: lo mismo que en la facturación. */
const LO_QUE_CABE: Readonly<Record<keyof DatosDeLaFactura, number>> = {
  nif: 20,
  nombre: 120,
  calle: 120,
  numero: 20,
  codigo_postal: 5,
  municipio: 80,
};
const SIN_FALLOS: Readonly<Record<keyof DatosDeLaFactura, null>> = {
  nif: null,
  nombre: null,
  calle: null,
  numero: null,
  codigo_postal: null,
  municipio: null,
};

const deLaFicha = (f: DatosFiscales): DatosDeLaFactura => ({
  nif: f.nif,
  nombre: f.nombre,
  calle: f.calle,
  numero: f.numero,
  codigo_postal: f.codigoPostal,
  municipio: f.municipio,
});

/**
 * «Necesito factura con NIF» (0232, lámina 2). En Gestión se puede dejar apagado; en los demás planes el
 * NIF es obligatorio y sale abierto. **Lo que ya se escribió sale puesto** (0281). `listos` es lo que se manda:
 * nulo si falta algo.
 */
export function useLosDatosDeLaFactura(obligatoria: boolean, ficha: DatosFiscales | null = null) {
  const [pedida, setPedida] = useState(obligatoria || ficha !== null);
  const [datos, setDatos] = useState<DatosDeLaFactura>(ficha === null ? VACIOS : deLaFicha(ficha));
  const [intentado, setIntentado] = useState(false);
  const abierta = obligatoria || pedida;
  const nif = comoEsElNif(datos.nif);
  const falta = (cual: keyof DatosDeLaFactura, frase: string) =>
    datos[cual].trim() === '' ? frase : null;
  const fallos: Readonly<Record<keyof DatosDeLaFactura, string | null>> = {
    nif: nif.valido ? null : (falta('nif', 'Escribe el NIF o CIF.') ?? nif.porque),
    nombre: datos.nombre.trim().length < 2 ? 'Escribe el nombre o la razón social.' : null,
    calle: falta('calle', 'Escribe la calle.'),
    numero: falta('numero', 'Escríbelo, o s/n.'),
    codigo_postal:
      falta('codigo_postal', 'Cinco números.') ??
      (provinciaDelCodigoPostal(datos.codigo_postal) === null ? 'No es de España.' : null),
    municipio: falta('municipio', 'Escribe el municipio.'),
  };
  const completos = Object.values(fallos).every((f) => f === null);
  return {
    abierta,
    obligatoria,
    pedida,
    setPedida,
    datos,
    setDatos,
    fallos: intentado ? fallos : SIN_FALLOS,
    /** El código postal, cuando ya es uno: con él se sabe si la cuota lleva IVA. */
    codigoPostal: abierta && fallos.codigo_postal === null ? datos.codigo_postal : null,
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
            calle: datos.calle.trim(),
            numero: datos.numero.trim(),
            codigo_postal: datos.codigo_postal,
            municipio: datos.municipio.trim(),
          }
        : null,
  };
}

/**
 * **Antes de pagar Estook TPV, no después** (0276): con ese domicilio no podría hacer ni un ticket. Si es seguro,
 * no se cobra (0281); si depende de algo que aún no se sabe, se avisa y decide él.
 */
export function SinTicketsAhi({
  codigoPostal,
  deLosLocales,
}: {
  readonly codigoPostal: string | null;
  readonly deLosLocales: readonly string[];
}) {
  const no = codigoPostal === null ? null : laParadaAlPagar(codigoPostal, deLosLocales);
  if (no === null) return null;
  return (
    <div className="pl-parada" role="status">
      <Aviso tono="atencion" titulo={no.parada.titulo}>
        {no.seguro
          ? `Ahí Estook TPV todavía no puede hacer tickets, y sin ellos no se puede cobrar: este plan no te serviría. El de Gestión, sí. Si quieres que te avisemos cuando se pueda, escríbenos a ${CORREO_DE_AYUDA}.`
          : `Con ese domicilio fiscal, hoy no puedes hacer tickets con Estook TPV ni abrir su caja. Antes de pagar, escríbenos a ${CORREO_DE_AYUDA}.`}
      </Aviso>
    </div>
  );
}

export function LosDatosDeLaFactura({
  de,
  frase = 'La recibes con cada cobro, en tu correo.',
}: {
  readonly de: ReturnType<typeof useLosDatosDeLaFactura>;
  readonly frase?: string;
}) {
  const campo = (cual: keyof DatosDeLaFactura, nombre: string, completar: string) => {
    const fallo = de.fallos[cual];
    const esElCodigo = cual === 'codigo_postal';
    return (
      <label className="pl-campo">
        <span>{nombre}</span>
        <input
          value={de.datos[cual]}
          autoComplete={completar}
          autoCapitalize={cual === 'nif' ? 'characters' : 'words'}
          spellCheck={false}
          aria-invalid={fallo !== null}
          maxLength={LO_QUE_CABE[cual]}
          {...(esElCodigo ? { inputMode: 'numeric' as const } : {})}
          onChange={(e) => {
            const { value } = e.target;
            de.setDatos({ ...de.datos, [cual]: esElCodigo ? value.replace(/\D/g, '') : value });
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
          <div className="pl-dos ancha">
            {campo('calle', 'Calle del domicilio fiscal', 'address-line1')}
            {campo('numero', 'Número', 'off')}
          </div>
          <div className="pl-dos estrecha">
            {campo('codigo_postal', 'Código postal', 'postal-code')}
            {campo('municipio', 'Municipio', 'address-level2')}
          </div>
        </div>
      )}
    </section>
  );
}
