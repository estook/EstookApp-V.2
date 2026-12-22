import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { abrirSinQueSeCaiga } from './abrir.ts';
import { escribirLaContrasena } from './en-la-app.ts';

/**
 * M7 · proveedores y compras, de punta a punta.
 *
 * «**Terminado cuando.** Un pedido recorre el ciclo, el inventario cuadra, el
 *  precio nuevo ya está repercutido […], y una factura con tres albaranes y una
 *  diferencia sale conciliada con esa diferencia señalada. Y además: las entregas
 *  de la semana salen en el Panel.»
 *
 * La factura de tres albaranes, al céntimo, la cuenta `compras.prueba.ts` contra
 * Postgres, que es donde se puede leer línea a línea. Aquí se comprueba **que
 * todo eso contesta de verdad**, por la API que usa la aplicación, y que se hace
 * desde la pantalla en un móvil: mandar un pedido, recibirlo entero en dos toques
 * y apuntar una factura que dice si cuadra mientras se escribe.
 *
 * Y lo de siempre, llamando a la API a pelo (regla 4): **un cocinero hace el
 * borrador y recibe el camión sin que le llegue un solo importe**, y mandar el
 * pedido —que compromete dinero del local— no le deja.
 */
const APP = 'http://localhost:5174/';
const API = 'http://localhost:5177/api';
const CLAVE = 'estook en desarrollo';

/** Rosa lleva Bar Centro: ve precios y puede mandar pedidos. */
const ROSA = 'rosa@ejemplo.estook.com';
/** Marcos cocina en Bar Centro: hace pedidos y recibe, sin un precio, y no los manda. */
const MARCOS = 'marcos@ejemplo.estook.com';

const UNA_VEZ = 'Habla con la API a pelo: basta con correrla en un proyecto.';

async function entrar(page: Page, correo: string) {
  await abrirSinQueSeCaiga(page, APP);
  await page.evaluate(() => {
    try {
      window.localStorage.clear();
    } catch {
      /* en navegación privada no se puede, y no pasa nada */
    }
  });
  // Por `abrir.ts`: el Safari de las pruebas se cae a veces por dentro al navegar.
  await abrirSinQueSeCaiga(page, APP);
  await escribirLaContrasena(page, correo, CLAVE);
  await expect(page.locator('main.puerta')).toHaveCount(0, { timeout: 15_000 });
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}

async function tokenDe(peticion: APIRequestContext, correo: string): Promise<string> {
  const respuesta = await peticion.post(`${API}/v1/comandos/entrar`, {
    headers: { 'x-idempotencia': `compras-${correo}-${Date.now()}-${Math.random()}` },
    data: { correo, contrasena: CLAVE },
  });
  const cuerpo = (await respuesta.json()) as { datos: { token: string } };
  return cuerpo.datos.token;
}

// eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters -- la forma la afirma quien llama, igual que en inventario.spec.ts
async function consultar<T>(
  peticion: APIRequestContext,
  token: string,
  nombre: string,
  parametros: Record<string, string> = {},
): Promise<{ estado: number; datos?: T | undefined }> {
  const query = new URLSearchParams(parametros).toString();
  const respuesta = await peticion.get(
    `${API}/v1/consultas/${nombre}${query === '' ? '' : `?${query}`}`,
    { headers: { authorization: `Bearer ${token}` } },
  );
  const estado = respuesta.status();
  if (estado !== 200) return { estado };
  const cuerpo = (await respuesta.json()) as { datos: T };
  return { estado, datos: cuerpo.datos };
}

// eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters -- lo mismo que en `consultar`
async function ejecutar<T>(
  peticion: APIRequestContext,
  token: string,
  nombre: string,
  entrada: unknown,
): Promise<{ estado: number; datos?: T | undefined }> {
  const respuesta = await peticion.post(`${API}/v1/comandos/${nombre}`, {
    headers: {
      authorization: `Bearer ${token}`,
      'x-idempotencia': `${nombre}-${Date.now()}-${Math.random()}`,
    },
    data: entrada,
  });
  const estado = respuesta.status();
  if (estado !== 200) return { estado };
  const cuerpo = (await respuesta.json()) as { datos: T };
  return { estado, datos: cuerpo.datos };
}

/** Lo que devuelve `un_pedido`, lo justo para estas pruebas. */
interface PedidoLeido {
  pedido: { id: string; numero: number; estado: string; llegaEl: string | null };
  lineas: { id: string; productoId: string; cantidad: number; precioCentimos?: number | null }[];
  texto: string;
  totalCentimos?: number;
  puedeEnviar: boolean;
}

/**
 * Un proveedor de Bar Centro que reparte todos los días —así siempre «toca pedir
 * hoy» y llega mañana—, con un producto suyo con género dentro.
 *
 * Con nombres que llevan el proyecto y la hora: las pruebas corren a la vez en
 * escritorio y en móvil contra la misma base, y cada una tiene que ver lo suyo.
 */
async function unProveedorConGenero(peticion: APIRequestContext, token: string, sufijo: string) {
  const nombre = `Distribuciones ${sufijo}`;
  const proveedor = await ejecutar<{ proveedorId: string }>(peticion, token, 'crear_proveedor', {
    nombre,
    contacto: 'Juan',
    dias_de_reparto: [1, 2, 3, 4, 5, 6, 7],
    plazo_de_entrega: 1,
    como_se_pide: 'telefono',
    forma_de_pago: 'transferencia',
    dias_de_pago: 30,
  });
  expect(proveedor.estado, 'Rosa tiene que poder dar de alta el proveedor').toBe(200);
  const proveedorId = proveedor.datos?.proveedorId ?? '';

  const tomate = await ejecutar<{ productoId: string }>(peticion, token, 'crear_producto', {
    nombre: `Tomate pera ${sufijo}`,
    formato: 'Caja 5 kg',
    factor: 5,
    unidad_de_uso: 'kg',
    precio_centimos: 1000,
    cantidad_inicial: 10,
    proveedor_id: proveedorId,
  });
  expect(tomate.estado, 'Rosa tiene que poder dar de alta el tomate').toBe(200);

  return { nombre, proveedorId, tomateId: tomate.datos?.productoId ?? '' };
}

/**
 * Que Rosa le pida a Marcos que rellene un pedido (19-oct): el cocinero solo ve y toca el
 * pedido al que le invitan.
 */
async function invitarAMarcos(
  peticion: APIRequestContext,
  rosa: string,
  marcos: string,
  pedidoId: string,
): Promise<void> {
  const yo = await consultar<{ personaId: string }>(peticion, marcos, 'quien_soy');
  const hecho = await ejecutar(peticion, rosa, 'pedir_ayuda_con_el_pedido', {
    pedido_id: pedidoId,
    personas: [yo.datos?.personaId ?? ''],
  });
  expect(hecho.estado).toBe(200);
}

async function cuantoHay(peticion: APIRequestContext, token: string, productoId: string) {
  const leido = await consultar<{ producto: { cantidad: number; precioCentimos?: number | null } }>(
    peticion,
    token,
    'un_producto',
    { producto_id: productoId },
  );
  expect(leido.estado).toBe(200);
  return leido.datos?.producto;
}

// ── 1 · El ciclo entero, por la API ─────────────────────────────────────────

test('un pedido recorre el ciclo, el inventario cuadra y la factura señala su diferencia', async ({
  request,
}, info) => {
  test.skip(info.project.name !== 'escritorio', UNA_VEZ);

  const rosa = await tokenDe(request, ROSA);
  const sufijo = `ciclo-${Date.now()}`;
  const { proveedorId, tomateId } = await unProveedorConGenero(request, rosa, sufijo);

  const aceite = await ejecutar<{ productoId: string }>(request, rosa, 'crear_producto', {
    nombre: `Aceite ${sufijo}`,
    formato: 'Garrafa 5 l',
    factor: 5,
    unidad_de_uso: 'l',
    precio_centimos: 2000,
    cantidad_inicial: 0,
    proveedor_id: proveedorId,
  });
  const aceiteId = aceite.datos?.productoId ?? '';

  // La ficha se llena sola: sabe cuándo reparte y qué te sirve.
  const ficha = await consultar<{
    proximoReparto: { llegaCuando: string } | null;
    productos: { id: string }[];
  }>(request, rosa, 'un_proveedor', { proveedor_id: proveedorId });
  expect(ficha.estado).toBe(200);
  expect(ficha.datos?.proximoReparto?.llegaCuando).toBe('mañana');
  expect(ficha.datos?.productos.map((p) => p.id).sort()).toEqual([tomateId, aceiteId].sort());

  // Lo que le pediría hoy, con su motivo. Contesta aunque no haya consumo.
  expect(
    (await consultar(request, rosa, 'sugerencia_de_pedido', { proveedor_id: proveedorId })).estado,
  ).toBe(200);

  // ── Hacerlo, cambiarlo y mandarlo ─────────────────────────────────────────
  const creado = await ejecutar<{ pedidoId: string; numero: number }>(
    request,
    rosa,
    'crear_pedido',
    {
      proveedor_id: proveedorId,
      lineas: [
        { producto_id: tomateId, cantidad: 3 },
        { producto_id: aceiteId, cantidad: 2 },
      ],
    },
  );
  expect(creado.estado).toBe(200);
  const pedidoId = creado.datos?.pedidoId ?? '';
  const numero = creado.datos?.numero ?? 0;

  expect(
    (
      await ejecutar(request, rosa, 'cambiar_pedido', {
        pedido_id: pedidoId,
        lineas: [
          { producto_id: tomateId, cantidad: 4 },
          { producto_id: aceiteId, cantidad: 2 },
        ],
      })
    ).estado,
  ).toBe(200);

  const leido = await consultar<PedidoLeido>(request, rosa, 'un_pedido', { pedido_id: pedidoId });
  expect(leido.estado).toBe(200);
  // El pedido escrito para el proveedor: como se compra, y **sin un precio**.
  expect(leido.datos?.texto).toContain('Hola, Juan.');
  expect(leido.datos?.texto).toContain('4 × Caja 5 kg');
  expect(leido.datos?.texto).not.toContain('€');
  // Y a quien ve precios, lo que se espera pagar: 4 × 10 € + 2 × 20 €.
  expect(leido.datos?.totalCentimos).toBe(8000);

  const hoy = await consultar<{ hoy: string }>(request, rosa, 'compras_de_hoy');
  expect(hoy.estado).toBe(200);
  const fecha = hoy.datos?.hoy ?? '';

  expect(
    (
      await ejecutar(request, rosa, 'enviar_pedido', {
        pedido_id: pedidoId,
        canal: 'whatsapp',
        llega_el: fecha,
      })
    ).estado,
  ).toBe(200);

  // ── Sale donde se mira cada mañana ────────────────────────────────────────
  const deHoy = await consultar<{ llegan: { pedidoId: string }[] }>(
    request,
    rosa,
    'compras_de_hoy',
  );
  expect(deHoy.datos?.llegan.map((l) => l.pedidoId)).toContain(pedidoId);

  const viene = await consultar<{ dias: { ocurrencias: { titulo: string; capa: string }[] }[] }>(
    request,
    rosa,
    'lo_que_viene',
  );
  expect(viene.estado).toBe(200);
  expect(
    viene.datos?.dias[0]?.ocurrencias.some(
      (o) => o.capa === 'entrega' && o.titulo.includes(`pedido ${numero}`),
    ),
    'la entrega del pedido tiene que salir hoy en «Lo que viene»',
  ).toBe(true);

  const abiertos = await consultar<{ pedidos: { id: string }[] }>(request, rosa, 'mis_pedidos', {
    vista: 'abiertos',
  });
  expect(abiertos.datos?.pedidos.map((p) => p.id)).toContain(pedidoId);

  // ── Recibirlo con cambios: falta una caja y el tomate viene más caro ──────
  const lineaDe = (productoId: string) =>
    leido.datos?.lineas.find((l) => l.productoId === productoId)?.id ?? '';

  const recibido = await ejecutar<{
    albaranId: string;
    estadoDelPedido: string;
    incidencias: { producto: string; incidencias: string[] }[];
    precios?: { producto: string; frase: string }[];
  }>(request, rosa, 'recibir_albaran', {
    pedido_id: pedidoId,
    entero: false,
    numero: `A-${sufijo}`,
    lineas: [
      {
        linea_de_pedido_id: lineaDe(tomateId),
        producto_id: tomateId,
        formatos: 3,
        precio_centimos: 1100,
      },
      { linea_de_pedido_id: lineaDe(aceiteId), producto_id: aceiteId, formatos: 2 },
    ],
  });
  expect(recibido.estado).toBe(200);
  expect(recibido.datos?.estadoDelPedido).toBe('recibido_con_incidencias');
  const delTomate = recibido.datos?.incidencias.find((i) => i.producto.startsWith('Tomate'));
  expect(delTomate?.incidencias.sort()).toEqual(['falta', 'precio']);
  expect(recibido.datos?.precios?.length ?? 0).toBeGreaterThan(0);
  const albaranId = recibido.datos?.albaranId ?? '';

  // El inventario cuadra —10 kg de antes y 3 cajas de 5— y el precio nuevo ya
  // es el del tomate, que es lo que leerán los escandallos.
  const tomate = await cuantoHay(request, rosa, tomateId);
  expect(tomate?.cantidad).toBe(25);
  expect(tomate?.precioCentimos).toBe(1100);

  const albaranes = await consultar<{ albaranes: { id: string }[] }>(
    request,
    rosa,
    'mis_albaranes',
  );
  expect(albaranes.datos?.albaranes.map((a) => a.id)).toContain(albaranId);
  const albaran = await consultar<{ lineas: unknown[] }>(request, rosa, 'un_albaran', {
    albaran_id: albaranId,
  });
  expect(albaran.datos?.lineas).toHaveLength(2);

  // ── Devolver una garrafa al día siguiente ─────────────────────────────────
  const devuelto = await ejecutar<{ albaranId: string }>(request, rosa, 'devolver_al_proveedor', {
    proveedor_id: proveedorId,
    motivo: 'Llegó una garrafa rota',
    lineas: [{ producto_id: aceiteId, formatos: 1, importe_centimos: 2000 }],
  });
  expect(devuelto.estado).toBe(200);
  expect((await cuantoHay(request, rosa, aceiteId))?.cantidad).toBe(5);

  // ── La factura: se apunta, y se comprueba después con sus albaranes ───────
  // Lo que ha llegado suma 3 × 11 € + 2 × 20 € = 73 €, menos la garrafa devuelta:
  // 53 €. La factura dice 55 €: te cobran 2 € de más.
  const pendientes = await consultar<{ albaranes: { id: string }[] }>(
    request,
    rosa,
    'para_conciliar',
    {
      proveedor_id: proveedorId,
    },
  );
  expect(pendientes.datos?.albaranes.map((a) => a.id).sort()).toEqual(
    [albaranId, devuelto.datos?.albaranId ?? ''].sort(),
  );

  const apuntada = await ejecutar<{ facturaId: string; estado: string }>(
    request,
    rosa,
    'registrar_factura',
    { proveedor_id: proveedorId, numero: `F-${sufijo}`, fecha, base_centimos: 5500 },
  );
  expect(apuntada.estado).toBe(200);
  expect(apuntada.datos?.estado).toBe('sin_conciliar');
  const facturaId = apuntada.datos?.facturaId ?? '';

  const conciliada = await ejecutar<{ estado: string; diferenciaCentimos: number; frase: string }>(
    request,
    rosa,
    'conciliar_factura',
    { factura_id: facturaId, albaranes: [albaranId, devuelto.datos?.albaranId ?? ''] },
  );
  expect(conciliada.estado).toBe(200);
  expect(conciliada.datos?.estado).toBe('con_diferencia');
  expect(conciliada.datos?.diferenciaCentimos).toBe(200);
  expect(conciliada.datos?.frase).toMatch(/te cobran 2,00\s€ de más/);

  const facturas = await consultar<{ facturas: { id: string }[] }>(request, rosa, 'mis_facturas');
  expect(facturas.datos?.facturas.map((f) => f.id)).toContain(facturaId);
  const factura = await consultar<{ frase: string | null }>(request, rosa, 'una_factura', {
    factura_id: facturaId,
  });
  expect(factura.datos?.frase).toMatch(/^Te cobran 2,00\s€ de más/);

  // ── Lo pactado, y que se diga cuando no se cumple ─────────────────────────
  const pactado = await ejecutar<{ pactadoId: string }>(request, rosa, 'pactar_precio', {
    producto_id: tomateId,
    proveedor_id: proveedorId,
    precio_centimos: 1000,
  });
  expect(pactado.estado).toBe(200);
  const precios = await consultar<{ pactados: { id: string; porEncima: boolean }[] }>(
    request,
    rosa,
    'comparar_precios',
  );
  expect(precios.datos?.pactados.find((p) => p.id === pactado.datos?.pactadoId)?.porEncima).toBe(
    true,
  );
  expect(
    (await ejecutar(request, rosa, 'dejar_de_pactar', { pactado_id: pactado.datos?.pactadoId }))
      .estado,
  ).toBe(200);

  // ── Y un pedido que no sigue: se cancela con su motivo ────────────────────
  const otro = await ejecutar<{ pedidoId: string }>(request, rosa, 'crear_pedido', {
    proveedor_id: proveedorId,
    lineas: [{ producto_id: tomateId, cantidad: 1 }],
  });
  expect(
    (
      await ejecutar(request, rosa, 'cancelar_pedido', {
        pedido_id: otro.datos?.pedidoId,
        motivo: 'Nos hemos equivocado de proveedor',
      })
    ).estado,
  ).toBe(200);
  const cancelado = await consultar<PedidoLeido>(request, rosa, 'un_pedido', {
    pedido_id: otro.datos?.pedidoId ?? '',
  });
  expect(cancelado.datos?.pedido.estado).toBe('cancelado');
});

// ── 2 · Lo que un cocinero hace, y lo que no le llega ────────────────────────

test('un cocinero no empieza pedidos; rellena el que le piden sin ver un euro, ni mandarlo ni recibirlo le deja', async ({
  request,
}, info) => {
  test.skip(info.project.name !== 'escritorio', UNA_VEZ);

  const rosa = await tokenDe(request, ROSA);
  const marcos = await tokenDe(request, MARCOS);
  const { proveedorId, tomateId } = await unProveedorConGenero(
    request,
    rosa,
    `cocina-${Date.now()}`,
  );

  // Empezar un pedido es de quien los manda (Richi, 19-oct).
  expect(
    (
      await ejecutar(request, marcos, 'crear_pedido', {
        proveedor_id: proveedorId,
        lineas: [{ producto_id: tomateId, cantidad: 2 }],
      })
    ).estado,
  ).toBe(403);
  const creado = await ejecutar<{ pedidoId: string }>(request, rosa, 'crear_pedido', {
    proveedor_id: proveedorId,
    lineas: [{ producto_id: tomateId, cantidad: 2 }],
  });
  expect(creado.estado).toBe(200);
  const pedidoId = creado.datos?.pedidoId ?? '';

  // Sin invitación ni lo ve; invitado, lo rellena.
  expect((await consultar(request, marcos, 'un_pedido', { pedido_id: pedidoId })).estado).toBe(404);
  await invitarAMarcos(request, rosa, marcos, pedidoId);

  // **El dato no viaja**: ni el total, ni el precio de una línea.
  const suyo = await consultar<PedidoLeido>(request, marcos, 'un_pedido', { pedido_id: pedidoId });
  expect(suyo.estado).toBe(200);
  expect(suyo.datos).not.toHaveProperty('totalCentimos');
  expect(suyo.datos?.lineas[0]).not.toHaveProperty('precioCentimos');
  expect(suyo.datos?.puedeEnviar).toBe(false);

  // Mandarlo compromete dinero del local: `accion.enviar_pedidos`.
  expect(
    (await ejecutar(request, marcos, 'enviar_pedido', { pedido_id: pedidoId, canal: 'telefono' }))
      .estado,
  ).toBe(403);
  // Y las facturas y la comparativa son dinero entero: ni le llegan.
  expect((await consultar(request, marcos, 'mis_facturas')).estado).toBe(403);
  expect((await consultar(request, marcos, 'comparar_precios')).estado).toBe(403);

  // Lo manda Rosa. Recibirlo es cosa de jefes y gerentes (Richi, 21-dic; 0199, apartado 21): el
  // papel trae los precios. Aunque esté invitado al pedido, Marcos no lo registra.
  expect(
    (await ejecutar(request, rosa, 'enviar_pedido', { pedido_id: pedidoId, canal: 'telefono' }))
      .estado,
  ).toBe(200);
  const deMarcos = await ejecutar(request, marcos, 'recibir_albaran', {
    pedido_id: pedidoId,
    entero: true,
  });
  expect(deMarcos.estado).toBe(403);
  const recibido = await ejecutar<Record<string, unknown>>(request, rosa, 'recibir_albaran', {
    pedido_id: pedidoId,
    entero: true,
  });
  expect(recibido.estado).toBe(200);
  expect(recibido.datos?.['estadoDelPedido']).toBe('recibido');
  expect((await cuantoHay(request, rosa, tomateId))?.cantidad).toBe(20);
});

// ── 3 · Desde la pantalla ────────────────────────────────────────────────────

test('desde la pantalla: se manda, sale en Hoy, y se recibe entero en dos toques', async ({
  page,
  request,
}, info) => {
  const rosa = await tokenDe(request, ROSA);
  const sufijo = `${info.project.name}-${Date.now()}`;
  const { nombre, proveedorId, tomateId } = await unProveedorConGenero(request, rosa, sufijo);
  const creado = await ejecutar<{ pedidoId: string; numero: number }>(
    request,
    rosa,
    'crear_pedido',
    {
      proveedor_id: proveedorId,
      lineas: [{ producto_id: tomateId, cantidad: 2 }],
    },
  );
  const pedidoId = creado.datos?.pedidoId ?? '';
  const numero = creado.datos?.numero ?? 0;

  await entrar(page, ROSA);
  await abrirSinQueSeCaiga(page, `${APP}#/almacen/compras/pedidos?pedido=${pedidoId}`);

  // ── Enviarlo: a este se le pide por teléfono, y se apunta cuando ya está ──
  await expect(page.getByRole('heading', { name: nombre })).toBeVisible();
  await expect(page.getByText(`Pedido ${numero} · se guarda solo`)).toBeVisible();
  await page.getByRole('button', { name: 'Enviar el pedido' }).click();
  const enviar = page.getByRole('dialog', { name: `Enviar a ${nombre}` });
  await expect(enviar.getByText(/^1 producto · .* · llega mañana$/)).toBeVisible();
  await enviar.getByRole('button', { name: 'Ya se lo he pedido por teléfono' }).click();
  await expect(enviar).toBeHidden();
  await expect(page.getByText(/^Enviado hoy a las /)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Recibir el pedido' })).toBeVisible();

  // ── Y sale en «Hoy», con su botón de recibir ──────────────────────────────
  await abrirSinQueSeCaiga(page, `${APP}#/almacen/resumen`);
  await expect(page.getByRole('heading', { level: 2, name: 'Compras de hoy' })).toBeVisible();
  await expect(page.getByText(nombre).first()).toBeVisible();

  // ── Recibir: el botón de «Hoy» abre la recepción directamente ─────────────
  await abrirSinQueSeCaiga(page, `${APP}#/almacen/compras/pedidos?pedido=${pedidoId}&recibir=1`);
  await expect(page.getByRole('heading', { name: '¿Ha llegado entero?' })).toBeVisible();
  await expect(page.getByText(`${nombre} · pedido ${numero} · 1 producto`)).toBeVisible();
  await page.getByRole('button', { name: /^Sí, entero/ }).click();
  await expect(page.getByRole('heading', { name: 'Compra registrada' })).toBeVisible();

  // Y el género está dentro: 10 kg de antes y dos cajas de 5.
  expect((await cuantoHay(request, rosa, tomateId))?.cantidad).toBe(20);
});

/**
 * La cabecera de Compras es lo primero que se ve. Con el icono a su tamaño (lección
 * 357), «Registrar compra» se quedaba pegado al borde derecho en 375, y a 320 se salía.
 */
test('los dos botones de Compras caben, y centrados, en cualquier móvil', async ({ page }) => {
  await entrar(page, ROSA);
  await abrirSinQueSeCaiga(page, `${APP}#/almacen/compras/pedidos`);
  await expect(page.getByRole('button', { name: 'Registrar compra' })).toBeVisible();
  for (const ancho of [320, 360, 375, 390, 430]) {
    await page.setViewportSize({ width: ancho, height: 740 });
    for (const nombre of ['Hacer un pedido', 'Registrar compra']) {
      const aire = await page.getByRole('button', { name: nombre }).evaluate((boton) => {
        const dentro = document.createRange();
        dentro.selectNodeContents(boton);
        const caja = boton.getBoundingClientRect();
        const contenido = dentro.getBoundingClientRect();
        return { izquierda: contenido.left - caja.left, derecha: caja.right - contenido.right };
      });
      const donde = `«${nombre}» a ${String(ancho)}`;
      expect(Math.min(aire.izquierda, aire.derecha), donde).toBeGreaterThanOrEqual(6);
      expect(Math.abs(aire.izquierda - aire.derecha), donde).toBeLessThanOrEqual(1.5);
    }
  }
});

test('un cocinero no ve Compras: abre desde el chat el pedido que le piden, sin un precio', async ({
  page,
  request,
}, info) => {
  const rosa = await tokenDe(request, ROSA);
  const marcos = await tokenDe(request, MARCOS);
  const sufijo = `${info.project.name}-${Date.now()}`;
  const { nombre, proveedorId, tomateId } = await unProveedorConGenero(request, rosa, sufijo);
  const creado = await ejecutar<{ pedidoId: string; numero: number }>(
    request,
    rosa,
    'crear_pedido',
    {
      proveedor_id: proveedorId,
      lineas: [{ producto_id: tomateId, cantidad: 3 }],
    },
  );
  await invitarAMarcos(request, rosa, marcos, creado.datos?.pedidoId ?? '');

  // Compras no está en Almacén, ni un botón que lleve allí; y escrita a mano, tampoco.
  await entrar(page, MARCOS);
  await abrirSinQueSeCaiga(page, `${APP}#/almacen/productos/todo`);
  await expect(page.getByRole('heading', { level: 1, name: 'Productos' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Compras' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Compras' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Registrar compra' })).toHaveCount(0);
  for (const direccion of [
    'pedidos',
    'precios',
    'proveedores',
    'facturas',
    'pedidos?registrar=que',
  ]) {
    await abrirSinQueSeCaiga(page, `${APP}#/almacen/compras/${direccion}`);
    await expect(page).toHaveURL(/#\/almacen\/resumen$/);
  }
  await expect(page.getByRole('heading', { name: 'Compras de hoy' })).toHaveCount(0);

  // Le llega al chat, en su privado con Rosa, con el pedido para abrirlo.
  await abrirSinQueSeCaiga(page, `${APP}#/chat`);
  await page.getByRole('button', { name: /^Rosa/ }).first().click();
  await expect(
    page.getByText(`¿Me rellenas este pedido a ${nombre}?`, { exact: false }).last(),
  ).toBeVisible();
  await page
    .getByRole('button', { name: new RegExp(`Pedido ${creado.datos?.numero ?? 0} · `) })
    .click();

  const pedido = page.getByRole('region', { name: `Pedido a ${nombre}` });
  await expect(pedido.getByText('Rosa te ha pedido que lo rellenes')).toBeVisible();
  // Ni enviarlo, ni cancelarlo, ni lo demás de los tres puntos.
  await expect(pedido.getByRole('button', { name: 'Enviar el pedido' })).toHaveCount(0);
  await expect(pedido.getByRole('button', { name: 'Más opciones' })).toHaveCount(0);
  // Ni un importe: el servidor no se lo manda.
  await expect(pedido.getByText(/€/)).toHaveCount(0);

  // Lo rellena, avisa, y vuelve al chat: a Compras no llega.
  await pedido.getByRole('button', { name: 'Uno más' }).first().click();
  await pedido.getByRole('button', { name: 'Listo, avisar a Rosa' }).click();
  await expect(pedido.getByText('Rosa ya lo sabe')).toBeVisible();
  // Y a Rosa le sale lo que ha puesto, que se ha guardado antes de avisar.
  const leido = await consultar<PedidoLeido>(request, rosa, 'un_pedido', {
    pedido_id: creado.datos?.pedidoId ?? '',
  });
  expect(leido.datos?.lineas[0]?.cantidad).toBe(4);
  await pedido.getByRole('button', { name: 'Volver al chat' }).click();
  await expect(page).toHaveURL(/#\/chat/);
});

test('«Pedir» lo abre ya relleno, se guarda solo y «Seguir» vuelve a él', async ({
  page,
  request,
}, info) => {
  const rosa = await tokenDe(request, ROSA);
  const sufijo = `${info.project.name}-${Date.now()}`;
  const { nombre, proveedorId } = await unProveedorConGenero(request, rosa, sufijo);
  // Lo que falta sale puesto; lo que llega bien, abajo para añadirlo.
  for (const [producto, minimo] of [
    ['Limón', 3],
    ['Cebolla', null],
  ] as const) {
    const creado = await ejecutar(request, rosa, 'crear_producto', {
      nombre: `${producto} ${sufijo}`,
      formato: 'Malla 3 kg',
      factor: 3,
      unidad_de_uso: 'kg',
      proveedor_id: proveedorId,
      precio_centimos: 500,
      minimo,
    });
    expect(creado.estado).toBe(200);
  }

  await entrar(page, ROSA);
  await abrirSinQueSeCaiga(page, `${APP}#/almacen/compras/pedidos`);
  await page.getByRole('button', { name: `Pedir a ${nombre}` }).click();
  await expect(page.getByRole('heading', { name: nombre })).toBeVisible();
  const dentro = page.getByRole('region', { name: 'En el pedido' });
  const anadir = page.getByRole('region', { name: 'Añadir' });
  const resumen = page.getByRole('complementary', { name: 'Resumen del pedido' });
  await expect(dentro.getByText(`Limón ${sufijo}`)).toBeVisible();
  await expect(dentro.getByText('No queda')).toBeVisible();
  await expect(resumen.getByText('5,00 €')).toBeVisible();

  // Se añade, se suma y el total cambia sin guardar nada a mano.
  await anadir.getByRole('button', { name: `Añadir Cebolla ${sufijo}` }).click();
  await dentro
    .getByRole('group', { name: `Cuántos de Cebolla ${sufijo}` })
    .getByRole('button', { name: 'Uno más' })
    .click();
  await expect(resumen.getByText('15,00 €')).toBeVisible();
  await expect(resumen.getByText('2 productos · sin IVA')).toBeVisible();

  // Se sale sin esperar a nada: está en «Toca pedir hoy», con «Seguir», y con todo dentro.
  await page.getByRole('button', { name: 'Volver', exact: true }).click();
  await page.getByRole('button', { name: `Seguir el pedido a ${nombre}` }).click();
  await expect(resumen.getByText('15,00 €')).toBeVisible();
  // Y «Hacer un pedido» abre ese mismo, no otro.
  const url = page.url();
  await page.getByRole('button', { name: 'Volver', exact: true }).click();
  await page.getByRole('button', { name: 'Hacer un pedido' }).click();
  const quien = page.getByRole('dialog', { name: '¿A quién le pides?' });
  const busca = quien.getByRole('searchbox', { name: 'Busca un proveedor' });
  await expect(quien.getByText('Toca hoy').first()).toBeVisible();
  if (await busca.isVisible()) await busca.fill(nombre);
  await quien.getByRole('button', { name: new RegExp(nombre) }).click();
  await expect(page).toHaveURL(url);

  // La papelera del último lo quita, y vuelve abajo por si hacía falta.
  await dentro.getByRole('button', { name: `Quitar Limón ${sufijo}` }).click();
  await expect(anadir.getByText(`Limón ${sufijo}`)).toBeVisible();
  await expect(resumen.getByText('10,00 €')).toBeVisible();
});

test('lo rellenan dos a la vez y no se pisan: queda lo de los dos', async ({
  page,
  request,
}, info) => {
  const rosa = await tokenDe(request, ROSA);
  const marcos = await tokenDe(request, MARCOS);
  const sufijo = `${info.project.name}-${Date.now()}`;
  const { proveedorId, tomateId } = await unProveedorConGenero(request, rosa, sufijo);
  const limon = await ejecutar<{ productoId: string }>(request, rosa, 'crear_producto', {
    nombre: `Limón ${sufijo}`,
    formato: 'Malla 3 kg',
    factor: 3,
    unidad_de_uso: 'kg',
    proveedor_id: proveedorId,
  });
  const limonId = limon.datos?.productoId ?? '';
  const creado = await ejecutar<{ pedidoId: string }>(request, rosa, 'crear_pedido', {
    proveedor_id: proveedorId,
    lineas: [{ producto_id: tomateId, cantidad: 1 }],
  });
  const pedidoId = creado.datos?.pedidoId ?? '';
  const ayuda = await consultar<{ aQuien: { personaId: string; nombre: string }[] }>(
    request,
    rosa,
    'ayuda_con_el_pedido',
    { pedido_id: pedidoId },
  );
  const personaId = ayuda.datos?.aQuien.find((q) => q.nombre === 'Marcos')?.personaId ?? '';
  await ejecutar(request, rosa, 'pedir_ayuda_con_el_pedido', {
    pedido_id: pedidoId,
    personas: [personaId],
  });

  await entrar(page, ROSA);
  await abrirSinQueSeCaiga(page, `${APP}#/almacen/compras/pedidos?pedido=${pedidoId}`);
  await expect(page.getByText('Marcos lo está rellenando')).toBeVisible();

  // Rosa lo tiene abierto y, mientras, Marcos añade limones.
  const deMarcos = await ejecutar(request, marcos, 'cambiar_pedido', {
    pedido_id: pedidoId,
    lineas: [
      { producto_id: tomateId, cantidad: 1 },
      { producto_id: limonId, cantidad: 4 },
    ],
  });
  expect(deMarcos.estado).toBe(200);
  await page
    .getByRole('group', { name: `Cuántos de Tomate pera ${sufijo}` })
    .getByRole('button', { name: 'Uno más' })
    .click();

  // Lo de Marcos aparece, y en la base queda lo de los dos.
  await expect(
    page.getByRole('region', { name: 'En el pedido' }).getByText(`Limón ${sufijo}`),
  ).toBeVisible();
  await expect
    .poll(async () => {
      const leido = await consultar<PedidoLeido>(request, rosa, 'un_pedido', {
        pedido_id: pedidoId,
      });
      return leido.datos?.lineas.map((l) => [l.productoId, l.cantidad]);
    })
    .toEqual([
      [tomateId, 2],
      [limonId, 4],
    ]);
});

test('sin conexión no se pierde lo puesto: lo dice, y se guarda al volver', async ({
  page,
  request,
}, info) => {
  const rosa = await tokenDe(request, ROSA);
  const sufijo = `${info.project.name}-${Date.now()}`;
  const { proveedorId, tomateId } = await unProveedorConGenero(request, rosa, sufijo);
  const creado = await ejecutar<{ pedidoId: string }>(request, rosa, 'crear_pedido', {
    proveedor_id: proveedorId,
    lineas: [{ producto_id: tomateId, cantidad: 2 }],
  });
  const pedidoId = creado.datos?.pedidoId ?? '';
  await entrar(page, ROSA);
  await abrirSinQueSeCaiga(page, `${APP}#/almacen/compras/pedidos?pedido=${pedidoId}`);
  const mas = page
    .getByRole('group', { name: `Cuántos de Tomate pera ${sufijo}` })
    .getByRole('button', { name: 'Uno más' });
  await expect(mas).toBeVisible();

  await page.route('**/v1/comandos/cambiar_pedido', (ruta) => ruta.abort());
  await mas.click();
  await expect(page.getByText('Sin guardar: se está reintentando')).toBeVisible({
    timeout: 15_000,
  });
  // Y no deja enviar lo que no se ha guardado: el proveedor leería lo de antes.
  await page.getByRole('button', { name: 'Enviar el pedido' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await page.unroute('**/v1/comandos/cambiar_pedido');
  await expect(page.getByText(/se guarda solo$/)).toBeVisible({ timeout: 20_000 });
  const leido = await consultar<PedidoLeido>(request, rosa, 'un_pedido', { pedido_id: pedidoId });
  expect(leido.datos?.lineas[0]?.cantidad).toBe(3);
});

/** Medido el 22-dic: la barra de abajo se salía 4 px a 390 y 20 a 320, y con un pedido corto se quedaba a media pantalla. */
test('el pedido cabe en cualquier ancho, con su barra pegada abajo en el móvil', async ({
  page,
  request,
}, info) => {
  const rosa = await tokenDe(request, ROSA);
  const sufijo = `${info.project.name}-${Date.now()}`;
  const { proveedorId, tomateId } = await unProveedorConGenero(request, rosa, sufijo);
  const creado = await ejecutar<{ pedidoId: string }>(request, rosa, 'crear_pedido', {
    proveedor_id: proveedorId,
    lineas: [{ producto_id: tomateId, cantidad: 2 }],
  });
  await entrar(page, ROSA);
  await abrirSinQueSeCaiga(
    page,
    `${APP}#/almacen/compras/pedidos?pedido=${creado.datos?.pedidoId ?? ''}`,
  );
  const resumen = page.getByRole('complementary', { name: 'Resumen del pedido' });
  await expect(resumen).toBeVisible();
  for (const [ancho, alto] of [
    [320, 640],
    [390, 1400],
    [768, 1400],
    [1180, 820],
  ] as const) {
    await page.setViewportSize({ width: ancho, height: alto });
    const sobra = () =>
      page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    await expect.poll(sobra, `se sale a ${String(ancho)}`).toBeLessThanOrEqual(0);
    if (ancho >= 1024) continue;
    const hueco = () =>
      resumen.evaluate((barra) => {
        const deLaApp = Array.from(document.querySelectorAll('nav'))
          .map((nav) => nav.getBoundingClientRect().top)
          .find((arriba) => arriba > window.innerHeight - 120);
        return Math.abs((deLaApp ?? 0) - barra.getBoundingClientRect().bottom);
      });
    await expect.poll(hueco, `la barra, pegada a ${String(ancho)}`).toBeLessThanOrEqual(1);
  }
});

test('uno ya enviado se mira; para cambiarlo hay que decirlo, y se avisa al proveedor', async ({
  page,
  request,
}, info) => {
  const rosa = await tokenDe(request, ROSA);
  const sufijo = `${info.project.name}-${Date.now()}`;
  const { nombre, proveedorId, tomateId } = await unProveedorConGenero(request, rosa, sufijo);
  const creado = await ejecutar<{ pedidoId: string; numero: number }>(
    request,
    rosa,
    'crear_pedido',
    { proveedor_id: proveedorId, lineas: [{ producto_id: tomateId, cantidad: 2 }] },
  );
  const pedidoId = creado.datos?.pedidoId ?? '';
  await ejecutar(request, rosa, 'enviar_pedido', { pedido_id: pedidoId, canal: 'telefono' });

  await entrar(page, ROSA);
  await abrirSinQueSeCaiga(page, `${APP}#/almacen/compras/pedidos?pedido=${pedidoId}`);
  await expect(page.getByText(/^Enviado hoy a las /)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Uno más' })).toHaveCount(0);

  const masOpciones = page.getByRole('dialog', { name: `Pedido ${creado.datos?.numero ?? 0}` });
  await page.getByRole('button', { name: 'Más opciones' }).click();
  await masOpciones.getByRole('button', { name: /^Cambiar el pedido/ }).click();
  await page.getByRole('button', { name: 'Uno más' }).click();
  // No se guarda hasta decirlo: el proveedor lo está preparando.
  await page.waitForTimeout(1_200);
  const cantidad = async () =>
    (await consultar<PedidoLeido>(request, rosa, 'un_pedido', { pedido_id: pedidoId })).datos
      ?.lineas[0]?.cantidad;
  expect(await cantidad()).toBe(2);
  await page.getByRole('button', { name: 'Guardar los cambios' }).click();
  const otraVez = page.getByRole('dialog', { name: `Enviárselo otra vez a ${nombre}` });
  await otraVez.getByRole('button', { name: 'Ya se lo he dicho' }).click();
  await expect(otraVez).toBeHidden();
  expect(await cantidad()).toBe(3);

  // Y cancelarlo pide el porqué, porque alguien lo está preparando.
  await page.getByRole('button', { name: 'Más opciones' }).click();
  await masOpciones.getByRole('button', { name: /^Cancelar el pedido/ }).click();
  const cancelar = page.getByRole('dialog', { name: /^¿Cancelar el pedido/ });
  await expect(cancelar.getByRole('button', { name: 'Cancelarlo' })).toBeDisabled();
  await cancelar.getByRole('textbox', { name: '¿Por qué se cancela?' }).fill('Lo trae otro');
  await cancelar.getByRole('button', { name: 'Cancelarlo' }).click();
  await expect(page.getByText(/^Cancelado hoy a las /)).toBeVisible();
  await expect(page.getByText('Lo trae otro')).toBeVisible();
});

test('la factura, escrita a mano, dice si cuadra antes de guardarla', async ({
  page,
  request,
}, info) => {
  const rosa = await tokenDe(request, ROSA);
  const sufijo = `${info.project.name}-${Date.now()}`;
  const { nombre, proveedorId, tomateId } = await unProveedorConGenero(request, rosa, sufijo);

  // Llegan dos cajas a 10 €: el albarán suma 20 €.
  const creado = await ejecutar<{ pedidoId: string }>(request, rosa, 'crear_pedido', {
    proveedor_id: proveedorId,
    lineas: [{ producto_id: tomateId, cantidad: 2 }],
  });
  const pedidoId = creado.datos?.pedidoId ?? '';
  await ejecutar(request, rosa, 'enviar_pedido', { pedido_id: pedidoId, canal: 'telefono' });
  await ejecutar(request, rosa, 'recibir_albaran', { pedido_id: pedidoId, entero: true });
  const hoy = (await consultar<{ hoy: string }>(request, rosa, 'compras_de_hoy')).datos?.hoy ?? '';

  await entrar(page, ROSA);
  // «Adjuntar una factura» es una acción del catálogo, y la dirección de antes sigue llevando.
  await abrirSinQueSeCaiga(page, `${APP}#/almacen/compras/facturas?hacer=nueva`);
  await page.getByRole('button', { name: /^Escribir los datos/ }).click();
  await page.getByRole('button', { name: 'Elegir el proveedor' }).click();
  await page
    .getByRole('dialog', { name: '¿De quién es la factura?' })
    .getByRole('button', { name: new RegExp(`^${nombre}`) })
    .click();
  await page.getByRole('textbox', { name: 'Número' }).fill(`F-${sufijo}`);
  await page.getByLabel('Fecha').fill(hoy);
  await page.getByLabel('Base, sin IVA').fill('21,00');
  await page.getByRole('button', { name: 'Siguiente', exact: true }).click();

  // La compra se marca sola, y la cuenta sale antes de guardar nada.
  await expect(page.getByRole('checkbox', { checked: true })).toHaveCount(1);
  await expect(
    page.getByRole('status').filter({ hasText: /Te cobran 1,00\s€ de más/ }),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Guardar la factura' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Factura guardada' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Reclamar los 1,00/ })).toBeVisible();
});
