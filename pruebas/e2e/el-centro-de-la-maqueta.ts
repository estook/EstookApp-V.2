import type { Page } from '@playwright/test';
import { consultasSueltas } from './en-la-app.ts';

/**
 * **Los restaurantes de la maqueta del Centro de control** (0230), contestados sin pasar por la API: con los
 * mismos nombres y las mismas cifras se puede poner cada pantalla al lado de su lámina. Lo que calcula el
 * servidor se prueba en `base-de-datos/pruebas/el-centro-de-control.prueba.ts`.
 */
const HOY = '2026-12-25';

export interface RestauranteDePrueba {
  readonly id: string;
  readonly nombre: string;
  readonly area: string | null;
  readonly rol: string;
  readonly puesto: string;
  readonly ahora: {
    readonly abierto: boolean | null;
    readonly abreALas: string | null;
    readonly mesas: number | null;
    readonly sinNoticiasDesde: string | null;
  };
  readonly ventas: {
    readonly valor: number | null;
    readonly normal: number | null;
    readonly cambio: number | null;
    readonly sinAbrir: boolean;
  } | null;
  readonly genero: number | null;
  readonly personal: number | null;
  readonly objetivoDeGenero: number | null;
  readonly objetivoDePersonal: number | null;
  readonly ve: { readonly genero: boolean; readonly personal: boolean };
  readonly avisos: number;
  readonly atencion: readonly {
    readonly motivo: string;
    readonly que: string;
    readonly porque: string;
    readonly ir: string;
    readonly boton: string;
  }[];
  readonly turnoDeHoy: { readonly entra: string; readonly sale: string } | null;
  readonly proximoTurno: { readonly dia: string; readonly entra: string } | null;
  /** Con alguno en Gestión (0232). */
  readonly plan?: string;
  readonly enGestion?: boolean;
  readonly totalesQueFaltan?: number;
  /** Si lleva su APPCC (0239). */
  readonly llevaElAppcc?: boolean;
}

const idDe = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

export function uno(
  n: number,
  nombre: string,
  euros: number | null,
  cambio: number | null,
  mesas: number,
  genero: number,
  personal: number,
  avisos = 0,
  area = 'Valencia',
): RestauranteDePrueba {
  const cerrado = euros === null;
  return {
    id: idDe(n),
    nombre,
    area,
    rol: 'area_manager',
    puesto: 'Area manager',
    ahora: {
      abierto: !cerrado,
      abreALas: cerrado ? '19:00' : null,
      mesas: cerrado ? null : mesas,
      sinNoticiasDesde: null,
    },
    ventas: {
      valor: cerrado ? null : euros * 100,
      normal: 168_000,
      cambio,
      sinAbrir: cerrado,
    },
    genero,
    personal,
    objetivoDeGenero: 30,
    objetivoDePersonal: 30,
    ve: { genero: true, personal: true },
    avisos,
    atencion: [],
    turnoDeHoy: null,
    proximoTurno: null,
  };
}

const con = (
  r: RestauranteDePrueba,
  atencion: RestauranteDePrueba['atencion'][number],
): RestauranteDePrueba => ({ ...r, atencion: [atencion] });

export const CASA_PURA = con(uno(1, 'Casa Pura', 1905, 4, 9, 38, 29.1, 2), {
  motivo: 'genero',
  que: 'El género se ha ido al 38 %',
  porque: 'Su media es el 31 %. Lo que más ha subido: el pulpo, de 14,20 a 17,90 € el kilo.',
  ir: '/almacen/compras/precios',
  boton: 'Ver los precios',
});
export const LA_MARINA = con(uno(2, 'La Marina', 1310, -22, 5, 30.4, 33.8, 3), {
  motivo: 'ventas',
  que: 'Vende un 22 % menos que un viernes normal a esta hora',
  porque: '1.310 € frente a 1.680 €. Han fichado 2 de las 4 personas del horario.',
  ir: '/calendario/turnos',
  boton: 'Ver el horario',
});
export const EL_HORNO = con(uno(3, 'El Horno', 2140, 9, 11, 29.2, 27.5, 1), {
  motivo: 'caja',
  que: 'La caja de ayer no cuadró: faltan 46,20 €',
  porque: 'La cerró Marta a las 00:40.',
  ir: '/servicio/jornada/cierre?dia=2026-12-24',
  boton: 'Ver el cierre',
});
export const BAR_NORTE = uno(4, 'Bar Norte', 2470, 12, 14, 28.8, 26);
export const LA_TERRAZA = uno(5, 'La Terraza', null, null, 0, 30.1, 28.7);

export const LOS_CINCO = [CASA_PURA, LA_MARINA, EL_HORNO, BAR_NORTE, LA_TERRAZA] as const;

const otro = (n: number, nombre: string, area: string): RestauranteDePrueba =>
  uno(n, nombre, 1200 + n * 37, (n % 9) - 4, 4 + (n % 11), 28 + (n % 4), 27 + (n % 5), 0, area);
export const LOS_VEINTE: readonly RestauranteDePrueba[] = [
  ...LOS_CINCO,
  con(uno(6, 'San Vicente', 2331, -14, 8, 31, 29.9, 1), {
    motivo: 'ventas',
    porque: 'Va por debajo de su media de los viernes.',
    ir: '/calendario/turnos',
    boton: 'Ver el horario',
    que: 'Vende un 14 % menos que un viernes normal a esta hora',
  }),
  con(uno(7, 'Paseo', 1208, -11, 13, 35.6, 30.2, 2), {
    motivo: 'genero',
    porque: 'Su media es el 31 %. Lo que más ha subido: el aceite.',
    ir: '/almacen/compras/precios',
    boton: 'Ver los precios',
    que: 'El género se ha ido al 36 %',
  }),
  ...['Grao', 'Cánovas', 'Ruzafa', 'Benimaclet', 'Alameda', 'Cabañal'].map((nombre, i) =>
    otro(8 + i, nombre, 'Valencia'),
  ),
  ...['Castellón Centro', 'Benicàssim', 'Vila-real', 'Peñíscola'].map((nombre, i) =>
    otro(14 + i, nombre, 'Castellón'),
  ),
  ...['Alicante Puerto', 'Elche', 'San Juan'].map((nombre, i) => otro(18 + i, nombre, 'Alicante')),
];

// ── Con el plan de gestión (0232, láminas 12 y 13 de su maqueta) ──────────────────

const deAyer = (
  n: number,
  nombre: string,
  euros: number | null,
  genero: number,
  personal: number,
  plan: 'Gestión' | 'Pro' = 'Gestión',
): RestauranteDePrueba => {
  const falta = euros === null;
  const suyo = uno(n, nombre, euros, null, 0, genero, personal);
  return {
    ...suyo,
    ventas: { valor: falta ? null : euros * 100, normal: null, cambio: null, sinAbrir: false },
    genero: falta ? null : genero,
    personal: falta ? null : personal,
    objetivoDePersonal: 32,
    plan,
    enGestion: plan === 'Gestión',
    totalesQueFaltan: falta ? 1 : 0,
  };
};
const leFalta = (r: RestauranteDePrueba, que: string, boton: string): RestauranteDePrueba => ({
  ...con(r, {
    motivo: 'total',
    que,
    porque: `Sin ${boton === 'Ponerlo' ? 'él' : 'ellos'} no se sabe cuánto se va en género esta semana.`,
    ir: '/?hacer=total',
    boton,
  }),
  totalesQueFaltan: boton === 'Ponerlo' ? 1 : 2,
});

export const DOS_DE_GESTION: readonly RestauranteDePrueba[] = [
  deAyer(1, 'Casa Pura', 2310, 33, 30),
  leFalta(
    deAyer(3, 'El Horno', null, 0, 0),
    'Faltan los totales del miércoles y del jueves',
    'Ponerlos',
  ),
];
const PRO = new Set(['La Marina', 'Bar Norte', 'Alameda', 'Alicante Puerto']);
export const VEINTE_MEZCLADOS: readonly RestauranteDePrueba[] = LOS_VEINTE.map(
  ({ nombre }, i): RestauranteDePrueba => {
    const falta = nombre === 'El Horno' || nombre === 'Grao';
    const suyo = deAyer(
      i + 1,
      nombre,
      falta ? null : 1400 + ((i * 431) % 1900),
      27 + ((i * 2) % 4),
      26 + ((i * 3) % 7),
      PRO.has(nombre) ? 'Pro' : 'Gestión',
    );
    return falta ? leFalta(suyo, 'Falta el total de ayer', 'Ponerlo') : suyo;
  },
);

/** Sin los permisos de los costes: el encargado de la lámina 13. */
export const sinCostes = (r: RestauranteDePrueba): RestauranteDePrueba => ({
  ...r,
  genero: null,
  personal: null,
  objetivoDeGenero: null,
  objetivoDePersonal: null,
  ve: { genero: false, personal: false },
});

/** Quien no ve dinero: la cocinera de la lámina 13. */
export const sinDinero = (r: RestauranteDePrueba): RestauranteDePrueba => ({
  ...sinCostes(r),
  ventas: null,
  atencion: [],
  avisos: 0,
  puesto: 'Cocina',
});

export interface LoQueSeContesta {
  readonly restaurantes: readonly RestauranteDePrueba[];
  readonly nombre?: string;
  readonly alcance?: 'organizacion' | 'area' | 'local';
  /** Que la consulta falle, o que no conteste nunca. */
  readonly como?: 'bien' | 'falla' | 'no_contesta';
  readonly grupo?: unknown;
  readonly chats?: boolean;
}

const cifra = (valor: number, objetivo: number) => ({ valor, objetivo });

function elGrupo(a: LoQueSeContesta) {
  const conVentas = a.restaurantes.filter((r) => r.ventas !== null);
  if (conVentas.length === 0) {
    return { ventas: null, genero: null, personal: null, de: 'esta_semana' };
  }
  const dos = conVentas.length === 2;
  const conCostes = conVentas.some((r) => r.ve.genero);
  return {
    ventas: {
      valor: conVentas.reduce((s, r) => s + (r.ventas?.valor ?? 0), 0),
      cambio: dos ? -3 : 2,
    },
    genero: conCostes ? cifra(dos ? 29.4 : 31.3, 30) : null,
    personal: conCostes ? cifra(dos ? 29.1 : 29, dos ? 30 : 32) : null,
    de: 'esta_semana',
  };
}

const elAviso = (
  n: number,
  r: RestauranteDePrueba,
  titulo: string,
  detalle: string,
  hora: string,
) => ({
  id: `00000000-0000-4000-9000-${String(n).padStart(12, '0')}`,
  tipo: 'precio.subida',
  titulo,
  detalle,
  ir: '/almacen/compras/precios',
  localId: r.id,
  local: r.nombre,
  cuando: `${HOY}T${hora}:00+01:00`,
  dia: HOY,
  leido: false,
});

const LOS_AVISOS = [
  elAviso(
    1,
    CASA_PURA,
    'El pulpo ha subido un 26 %',
    'De 14,20 a 17,90 € el kilo, en el albarán de hoy',
    '11:05',
  ),
  elAviso(2, CASA_PURA, 'Falta revisar un albarán', 'Pescados Gálvez, 312,40 €', '10:48'),
  elAviso(3, LA_MARINA, 'Se ha acabado la merluza', 'La ha quitado de la carta Pablo', '13:58'),
  elAviso(4, LA_MARINA, 'Han cancelado una reserva de 12', 'Para hoy a las 21:30', '13:10'),
  elAviso(5, LA_MARINA, 'Dos camareros sin fichar', 'Entraban a las 12:30', '12:45'),
  elAviso(6, EL_HORNO, 'La caja de ayer no cuadró', 'Faltan 46,20 €', '00:40'),
];

const canal = (
  n: number,
  nombre: string,
  autor: string | null,
  vista: string,
  en: string,
  sinLeer: number,
  tipo = 'canal',
) => ({
  id: `00000000-0000-4000-a000-${String(n).padStart(12, '0')}`,
  tipo,
  nombre,
  otros: tipo === 'privado' ? [nombre] : [],
  ultimo: { id: String(n), autor, esMio: autor === null, vista, en },
  sinLeer,
  teNombran: false,
  silenciado: false,
});

export const LOS_CHATS = {
  restaurantes: [
    {
      localId: LA_MARINA.id,
      restaurante: 'La Marina',
      canales: [
        canal(1, 'Sala', 'Pablo', '¿Mando a alguien a casa?', `${HOY}T14:12:00+01:00`, 2, 'sala'),
        canal(2, 'Marta', 'Marta', 'Vale, gracias', '2026-12-24T18:00:00+01:00', 0, 'privado'),
      ],
    },
    {
      localId: CASA_PURA.id,
      restaurante: 'Casa Pura',
      canales: [
        canal(3, 'Cocina', 'Ana', 'El pulpo viene más caro', `${HOY}T11:20:00+01:00`, 1, 'cocina'),
      ],
    },
    {
      localId: BAR_NORTE.id,
      restaurante: 'Bar Norte',
      canales: [
        canal(
          4,
          'Todo el equipo',
          null,
          'El lunes cerramos',
          '2026-12-24T17:00:00+01:00',
          0,
          'equipo',
        ),
      ],
    },
  ],
  sinLeer: 3,
};

const MENSAJE = {
  editado: false,
  borrado: false,
  retirado: false,
  respondeA: null,
  adjunto: null,
  reacciones: [],
  meNombran: false,
  sePuedeCorregir: false,
  sePuedeBorrar: false,
  tarjeta: null,
  fijado: false,
  confirmar: null,
};
const PERSONAS = ['Pablo', 'Lucía', 'Ana', 'Marcos', 'Rosa', 'Iván'].map((nombre, i) => ({
  id: `00000000-0000-4000-b000-${String(i).padStart(12, '0')}`,
  nombre,
}));
const LA_CONVERSACION = {
  canal: {
    id: LOS_CHATS.restaurantes[0]?.canales[0]?.id,
    localId: LA_MARINA.id,
    tipo: 'sala',
    nombre: 'Sala',
    silenciado: false,
    sePuedeSalir: false,
    puedeRetirar: true,
    puedeFijar: true,
    puedeGestionar: false,
  },
  fijados: [],
  personas: PERSONAS,
  lecturas: [],
  mensajes: [
    {
      ...MENSAJE,
      id: '1',
      autorId: PERSONAS[0]?.id,
      autor: 'Pablo',
      esMio: false,
      texto: 'Hoy hay poca gente. ¿Mando a alguien a casa?',
      en: `${HOY}T14:12:00+01:00`,
      estado: null,
    },
    {
      ...MENSAJE,
      id: '2',
      autorId: PERSONAS[1]?.id,
      autor: 'Lucía',
      esMio: true,
      texto: 'Espera a las 15:00 y lo miramos.',
      en: `${HOY}T14:13:00+01:00`,
      estado: 'enviado',
    },
  ],
  hayMas: false,
  leidoHasta: '2',
};

function laComparacion(a: LoQueSeContesta, que: string) {
  const medias: Record<string, number> = {
    'Casa Pura': 31.2,
    'La Marina': 30.1,
    'La Terraza': 31.4,
    'El Horno': 30.8,
    'Bar Norte': 29,
  };
  const ventas = que === 'ventas';
  const suyos = a.restaurantes
    .map((r) => {
      const valor = ventas ? (r.ventas?.valor ?? null) : r.genero;
      const suMedia = ventas ? 170_000 : (medias[r.nombre] ?? 30);
      return {
        id: r.id,
        nombre: r.nombre,
        valor,
        suMedia,
        cambio:
          valor === null ? null : ventas ? r.ventas?.cambio : Number((valor - suMedia).toFixed(1)),
      };
    })
    .sort((x, y) => (y.valor ?? -1) - (x.valor ?? -1));
  return {
    sePuede: ['genero', 'ventas', 'personal', 'genero_y_personal', 'ticket', 'merma'],
    que,
    periodo: 'semana',
    desde: '2026-12-21',
    hasta: HOY,
    laAnterior: false,
    mediaDelGrupo: ventas ? 195_000 : 31.3,
    restaurantes: suyos,
    quedaPorSumar: false,
    mismoProducto:
      que !== 'genero'
        ? null
        : {
            producto: 'Pulpo cocido',
            caro: { localId: CASA_PURA.id, nombre: 'Casa Pura', precio: '17,90 €/kg' },
            barato: { localId: BAR_NORTE.id, nombre: 'Bar Norte', precio: '14,60 €/kg' },
            mismoProveedor: true,
            diferencia: 11_200,
          },
  };
}

/** Contesta por la API lo del Centro de control. Se llama **antes** de entrar. */
export async function conLosDeLaMaqueta(page: Page, a: LoQueSeContesta): Promise<void> {
  await consultasSueltas(page);
  const bien = (datos: unknown) => ({
    status: 200,
    contentType: 'application/json',
    headers: { 'access-control-allow-origin': '*' },
    body: JSON.stringify({ datos }),
  });
  await page.route('**/v1/consultas/quien_soy*', async (ruta) => {
    if (ruta.request().method() === 'OPTIONS') return ruta.fallback();
    const respuesta = await ruta.fetch();
    const cuerpo = (await respuesta.json()) as { datos?: Record<string, unknown> };
    const yo = cuerpo.datos;
    if (yo === undefined || yo['organizacion'] === null)
      return ruta.fulfill({ response: respuesta });
    const organizacion = yo['organizacion'] as { id: string };
    const dentro = yo['local'] !== null;
    return ruta.fulfill({
      response: respuesta,
      json: {
        ...cuerpo,
        datos: {
          ...yo,
          nombre: a.nombre ?? 'Lucía',
          organizacion: { ...organizacion, alcance: a.alcance ?? 'area' },
          ...(dentro
            ? {}
            : {
                destino: a.restaurantes.length === 0 ? 'cuenta_parada' : 'vista_de_cadena',
                locales: a.restaurantes.map((r) => ({
                  id: r.id,
                  nombre: r.nombre,
                  organizacionId: organizacion.id,
                })),
              }),
        },
      },
    });
  });
  await page.route('**/v1/consultas/mis_restaurantes*', (ruta) => {
    if (a.como === 'no_contesta') return undefined;
    if (a.como === 'falla') return ruta.abort();
    const periodo = new URL(ruta.request().url()).searchParams.get('periodo') ?? 'hoy';
    return ruta.fulfill(
      bien({
        hoy: HOY,
        hora: '14:20',
        periodo,
        deAyer: a.restaurantes.some((r) => r.enGestion === true),
        conElDeAyer: a.restaurantes.filter((r) => r.ventas?.valor != null).length,
        grupo: a.grupo ?? elGrupo(a),
        restaurantes: a.restaurantes,
        quienLleva:
          a.restaurantes.length === 0 ? { nombre: 'Marta', correo: 'marta@ejemplo.com' } : null,
      }),
    );
  });
  const avisos = LOS_AVISOS.filter((x) =>
    a.restaurantes.some((r) => r.id === x.localId && r.avisos > 0),
  );
  await page.route('**/v1/consultas/cuantos_avisos*', (ruta) =>
    ruta.fulfill(bien({ sinLeer: avisos.length, enOtros: [] })),
  );
  await page.route('**/v1/consultas/mis_avisos*', (ruta) =>
    ruta.fulfill(
      bien({
        hoy: HOY,
        sinLeer: avisos.length,
        avisos,
        porLocal: a.restaurantes
          .map((r) => ({
            localId: r.id,
            sinLeer: avisos.filter((x) => x.localId === r.id).length,
          }))
          .filter((x) => x.sinLeer > 0),
      }),
    ),
  );
  await page.route('**/v1/consultas/mis_chats*', (ruta) =>
    ruta.fulfill(bien(a.chats === false ? { restaurantes: [], sinLeer: 0 } : LOS_CHATS)),
  );
  await page.route('**/v1/consultas/un_canal*', (ruta) => ruta.fulfill(bien(LA_CONVERSACION)));
  await page.route('**/v1/consultas/comparar_restaurantes*', (ruta) =>
    ruta.fulfill(
      bien(laComparacion(a, new URL(ruta.request().url()).searchParams.get('que') ?? 'genero')),
    ),
  );
}
