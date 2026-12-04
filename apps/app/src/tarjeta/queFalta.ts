import {
  CODIGO_DEL_CONTRATO,
  EL_PAPEL,
  papelDelTipo,
  type LoQueFalta,
  type PapelDelAlta,
} from './contrato.ts';

/**
 * **Lo que falta para activar el cobro con tarjeta, en palabras de Estook** (0161; Richi, 3-dic:
 * «que tú y yo lo sabemos, pero ellos no»). Cada código del proveedor (sus 16, y el que añada
 * mañana) se dice con un título, qué hay que hacer en una frase y **cómo se hace**:
 *
 *   papel     se sube aquí (una foto o un PDF)
 *   texto     se contesta aquí escribiendo
 *   persona   lo pone esa persona en la página segura del proveedor, con su enlace (lo exige
 *             el banco: no se puede rellenar desde Estook), que se abre desde aquí
 *   hablando  no hay forma de contestarlo desde la app: se llama o se escribe a Estook
 *   firmar    el contrato, que ha llegado por correo a quien firma por el negocio
 *   nada      ya está hecho y lo están revisando
 *
 * Un código desconocido nunca rompe: «treat an unknown code as something to show to the
 * merchant, not as an error» (su API).
 */

export type ComoSeHace = 'papel' | 'texto' | 'persona' | 'hablando' | 'firmar' | 'nada';

export interface QueFalta {
  readonly titulo: string;
  /** Qué hay que hacer, en una frase. */
  readonly detalle: string | null;
  readonly como: ComoSeHace;
  /** El papel que se sube, si se hace con un papel. */
  readonly papel: PapelDelAlta | null;
  /** Si lo de esa persona es de quien está mirando (su correo es el de la persona). */
  readonly esYo: boolean;
}

/** Lo que se dice cuando hay que hablarlo: con quién y qué se hace. */
const LLAMANOS = 'Llámanos o escríbenos y lo completamos contigo.';

function mismoCorreo(a: string | null, b: string | null): boolean {
  return a !== null && b !== null && a.trim().toLowerCase() === b.trim().toLowerCase();
}

/** Lo de una persona: sus datos y sus papeles, en su enlace. */
function deUnaPersona(
  f: LoQueFalta,
  persona: NonNullable<LoQueFalta['deLaPersona']>,
  miCorreo: string | null,
): QueFalta {
  const esYo = mismoCorreo(f.nombre, miCorreo);
  const quien = f.nombre ?? 'una persona del negocio';
  const base = { papel: null, esYo } as const;
  switch (persona.enQueVa) {
    case 'rechazada':
      return {
        ...base,
        titulo: esYo ? 'Hay que corregir tus datos' : `Hay que corregir los datos de ${quien}`,
        detalle:
          persona.motivo ??
          'El banco no los ha dado por buenos: hay que abrirlos, corregirlos y volver a mandarlos.',
        como: 'persona',
      };
    case 'datos':
      return {
        ...base,
        titulo: esYo ? 'Te faltan tus documentos' : `A ${quien} le faltan sus documentos`,
        detalle: esYo
          ? 'Tus datos ya están. Queda subir tus documentos en el mismo formulario.'
          : 'Sus datos ya están. Le queda subir sus documentos en el mismo formulario.',
        como: 'persona',
      };
    case 'papeles':
    case 'aceptada':
      return {
        ...base,
        titulo: esYo ? 'Tus datos están en revisión' : `Los datos de ${quien} están en revisión`,
        detalle: 'No tienes que hacer nada.',
        como: 'nada',
      };
    case 'sin_empezar':
    default:
      return {
        ...base,
        titulo: esYo ? 'Faltan tus datos personales' : `Faltan los datos de ${quien}`,
        detalle: esYo
          ? 'Los pones tú, en un formulario seguro: tus datos y, si te los pide, tus documentos.'
          : `Los pone esa persona: le ha llegado un correo con el enlace. También puedes abrirlo desde aquí si está contigo.`,
        como: 'persona',
      };
  }
}

/**
 * **El contrato** (revisión del 3-dic): llega por correo a quien firma por el negocio, y se firma
 * ahí. Desde Estook no se puede reenviar (el proveedor no lo deja): si se rechaza o caduca, se
 * llama y se pide otro.
 */
function elContrato(f: LoQueFalta, miCorreo: string | null): QueFalta {
  const correo = f.nombre !== null && f.nombre.includes('@') ? f.nombre : null;
  const esYo = mismoCorreo(correo, miCorreo);
  const base = { papel: null, esYo } as const;
  switch (f.contrato) {
    case 'firmado':
      return {
        ...base,
        titulo: 'Contrato firmado',
        detalle: 'Estamos acabando de activarlo. No tienes que hacer nada.',
        como: 'nada',
      };
    case 'rechazado':
      return {
        ...base,
        titulo: 'El contrato se rechazó',
        detalle: 'Si fue sin querer, llámanos y te mandamos otro.',
        como: 'hablando',
      };
    case 'caducado':
      return {
        ...base,
        titulo: 'El contrato caducó sin firmar',
        detalle: 'Llámanos y te mandamos otro.',
        como: 'hablando',
      };
    default: {
      const dondeLlega = esYo
        ? `Te ha llegado por correo a ${correo ?? ''}`
        : f.nombre === null
          ? 'Ha llegado por correo a quien firma por el negocio'
          : `Ha llegado por correo a ${f.nombre}, que firma por el negocio`;
      return {
        ...base,
        titulo: esYo || f.nombre === null ? 'Firma el contrato' : `Falta que firme ${f.nombre}`,
        detalle: `${dondeLlega}. Si no lo encuentras, mira en el correo no deseado o llámanos.`,
        como: 'firmar',
      };
    }
  }
}

/** Qué es una cosa que falta y cómo se hace. */
export function queFalta(f: LoQueFalta, miCorreo: string | null = null): QueFalta {
  if (f.codigo === CODIGO_DEL_CONTRATO) return elContrato(f, miCorreo);
  if (f.deLaPersona !== undefined && f.deLaPersona !== null && f.persona !== null) {
    return deUnaPersona(f, f.deLaPersona, miCorreo);
  }
  const de = f.nombre === null ? '' : ` de ${f.nombre}`;
  const sinPapel = { papel: null, esYo: false } as const;
  const hablando = (titulo: string, detalle: string): QueFalta => ({
    ...sinPapel,
    titulo,
    detalle,
    como: 'hablando',
  });
  const conocido = f.papeles.map(papelDelTipo).find((p): p is PapelDelAlta => p !== null) ?? null;

  switch (f.codigo) {
    case 'custom':
      // Lo pide el proveedor o el banco con sus palabras: se contesta como diga (texto o papel).
      if (f.item === null) return hablando(f.texto ?? 'Una aclaración', LLAMANOS);
      return f.comoSeContesta === 'file'
        ? {
            titulo: f.texto ?? 'Un documento que nos piden',
            detalle: 'Una foto o un PDF.',
            como: 'papel',
            papel: 'otro',
            esYo: false,
          }
        : {
            ...sinPapel,
            titulo: f.texto ?? 'Una aclaración',
            detalle: 'Contéstalo con tus palabras.',
            como: 'texto',
          };
    case 'stakeholderEmail':
      return f.item === null
        ? hablando(`El correo${de}`, LLAMANOS)
        : {
            ...sinPapel,
            titulo: `El correo${de}`,
            detalle: 'Escríbelo aquí.',
            como: 'texto',
          };
    case 'stakeholderPhone':
      return f.item === null
        ? hablando(`El teléfono${de}`, LLAMANOS)
        : {
            ...sinPapel,
            titulo: `El teléfono${de}`,
            detalle: 'Escríbelo aquí, con el prefijo si no es de España.',
            como: 'texto',
          };
    case 'bankAccount':
      return hablando(
        'La cuenta donde cobras',
        `Falta la cuenta del banco o no es válida. ${LLAMANOS}`,
      );
    case 'stakeholders':
      return hablando(
        'Quién está al frente del negocio',
        `Falta decir quién es el dueño, el administrador o quien firma. ${LLAMANOS}`,
      );
    case 'partnershipOwners':
      return hablando(
        'Los socios',
        `Falta decir quiénes son los socios y qué parte tiene cada uno. ${LLAMANOS}`,
      );
    case 'identityDetails':
      return hablando(
        `Los datos del DNI${de}`,
        `Falta el número, la fecha de caducidad o el país del documento. ${LLAMANOS}`,
      );
    case 'passportDetails':
      return hablando(
        `Los datos del pasaporte${de}`,
        `Falta el número, la fecha de caducidad o dónde se expidió. ${LLAMANOS}`,
      );
    case 'fulfillmentTime':
      return hablando(
        'Cuánto tardas en servir lo que cobras',
        `El banco quiere saberlo. En un bar suele ser al momento. ${LLAMANOS}`,
      );
    case 'newStakeholder':
      return hablando(
        'Hay que añadir a una persona',
        f.texto ?? `El banco pide los datos de otra persona del negocio. ${LLAMANOS}`,
      );
    default:
      break;
  }

  // Un papel: el DNI, el pasaporte, el justificante de domicilio, la cuenta, el negocio…
  if (conocido !== null) {
    return {
      titulo: `${EL_PAPEL[conocido].nombre}${de}`,
      detalle: EL_PAPEL[conocido].vale,
      como: 'papel',
      papel: conocido,
      esYo: false,
    };
  }
  // Un papel que no tiene nombre en Estook: si la petición se puede contestar, se sube igual.
  if (f.item !== null && (f.codigo === 'document' || f.comoSeContesta === 'file')) {
    return {
      titulo: f.texto ?? 'Un documento que nos piden',
      detalle: 'Una foto o un PDF.',
      como: 'papel',
      papel: 'otro',
      esYo: false,
    };
  }
  return hablando(f.texto ?? 'Una cosa más del negocio', LLAMANOS);
}

/**
 * La cabeza cuando falta algo. Si lo único que falta son los datos de las personas, se dice
 * eso (no «Contéstalo aquí»: no hay nada que contestar). Si no, la de siempre.
 */
export function laCabezaDeLoQueFalta(
  faltas: readonly LoQueFalta[],
  miCorreo: string | null,
): {
  readonly titulo: string;
  readonly detalle: string;
  readonly soloPersonas: boolean;
  /** Si lo que falta es el contrato: la cabeza lo dice, y no el motivo del proveedor. */
  readonly contrato?: boolean;
} {
  // Nada en la lista (lo pide sin decir qué): no hay «aquí abajo» que mirar, se habla.
  if (faltas.length === 0) {
    return {
      titulo: 'Necesitamos una cosa más',
      detalle: 'Se resuelve mejor hablando: llámanos o escríbenos',
      soloPersonas: false,
    };
  }
  const leidas = faltas.map((f) => ({ f, que: queFalta(f, miCorreo) }));
  // El contrato, si es lo único que queda por hacer (lo demás, hecho o en revisión).
  const delContrato = leidas.find(({ f }) => f.codigo === CODIGO_DEL_CONTRATO);
  const loDemasHecho = leidas.every(
    ({ f, que }) => f.codigo === CODIGO_DEL_CONTRATO || que.como === 'nada',
  );
  if (delContrato !== undefined && loDemasHecho) {
    const { f } = delContrato;
    if (f.contrato === 'rechazado' || f.contrato === 'caducado') {
      return {
        titulo: f.contrato === 'rechazado' ? 'El contrato se rechazó' : 'El contrato caducó',
        detalle: 'Sin firmarlo no se puede activar el cobro',
        soloPersonas: false,
        contrato: true,
      };
    }
    return f.contrato === 'firmado'
      ? {
          titulo: 'Contrato firmado',
          detalle: 'Estamos acabando de activarlo',
          soloPersonas: false,
          contrato: true,
        }
      : {
          titulo: 'Falta firmar el contrato',
          detalle: 'Es el último paso: firmado, lo activamos',
          soloPersonas: false,
          contrato: true,
        };
  }
  const personas = leidas.filter(({ que }) => que.como === 'persona');
  const soloPersonas =
    personas.length > 0 && leidas.every(({ que }) => que.como === 'persona' || que.como === 'nada');
  if (!soloPersonas) {
    const pendientes = leidas.filter(({ que }) => que.como !== 'nada').length;
    const seContestaAqui = leidas.some(({ que }) => que.como === 'papel' || que.como === 'texto');
    return {
      titulo:
        pendientes > 1 ? `Necesitamos ${String(pendientes)} cosas más` : 'Necesitamos una cosa más',
      // «Contéstalo aquí» solo si se puede: si todo es de hablarlo, que mire abajo y nos llame.
      detalle: seContestaAqui
        ? 'Contéstalo aquí y lo revisamos enseguida'
        : 'Mira aquí abajo qué falta: lo completamos contigo',
      soloPersonas: false,
    };
  }
  const [una] = personas;
  if (personas.length === 1 && una !== undefined) {
    return una.que.esYo
      ? {
          titulo: 'Falta un paso: tus datos',
          detalle: 'Ábrelos aquí abajo y rellénalos. Luego lo revisamos.',
          soloPersonas: true,
        }
      : {
          titulo: `Falta un paso: los datos de ${una.f.nombre ?? 'una persona'}`,
          detalle: 'Los pone esa persona con el enlace de su correo. Luego lo revisamos.',
          soloPersonas: true,
        };
  }
  return {
    titulo: 'Falta un paso: los datos de las personas',
    detalle: 'Cada una pone los suyos con el enlace de su correo. Luego lo revisamos.',
    soloPersonas: true,
  };
}

/**
 * La cabeza con el cobro activado (Richi, 3-dic: «Ya cobras con tarjeta» confundía). Con la
 * cuenta aprobada aún no se cobra con nada: falta vincular el teléfono, y eso llega con la app
 * de Estook TPV para Android (Pay · 2 · 2). Solo cuando haya un aparato vinculado se dice que
 * ya cobra. Hasta entonces, en la caja, lo del datáfono se marca «Cobrado con tarjeta».
 */
export function laCabezaDelActivado(aparatos: number): { titulo: string; detalle: string } {
  if (aparatos <= 0) {
    return {
      titulo: 'Cobro con tarjeta activado',
      detalle: 'Falta vincular el teléfono con el que cobras',
    };
  }
  return {
    titulo: 'Ya cobras con tarjeta',
    detalle:
      aparatos === 1 ? 'Con 1 aparato vinculado' : `Con ${String(aparatos)} aparatos vinculados`,
  };
}
