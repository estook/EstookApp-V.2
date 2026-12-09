# 0172 · La web primero, el aviso de versión nueva y lo que falta sin internet

**Fecha:** 9 de diciembre de 2026
**Estado:** solo documentos. Con la #253 (0171) en `main`.
**Sale de:** Richi, 9-dic, al preguntar qué queda hasta acabar: sus respuestas a lo que estaba pendiente y
dos cosas nuevas (la web y el aviso de versión nueva).
**Cambia:** [la web pública](../web-publica.md) («Cuándo» y «El diseño»), el orden de ESTADO y del
[mapa](../MAPA-de-modulos.md), y dos líneas de ESTADO que ya no eran verdad (apartado 5).

## 1 · Lo que dijo Richi (9-dic)

- **La clave de las fotos**: «genera la clave de las fotos otra vez».
- **La web, antes que lo demás**, en cuanto se acabe lo que hay entre manos: con movimiento y efectos
  «muy chulos», del estilo de motionsites.ai, nueva y bien pensada, **cinematográfica, profesional,
  moderna e impactante**. Que deje claro lo que es Estook: **no solo un TPV, un todo en uno**, desde la
  gestión más básica hasta las ventas.
- **Sin internet**: «necesitamos que TODO funcione sin internet», que se revise y quede impecable, lo
  óptimo y lo legal.
- **El aviso de versión nueva**: cuando salga una versión nueva de Estook TPV, avisar y dar un botón de
  actualizar (en Windows, si se puede; en Android, el que lleve a la actualización).
- **La declaración responsable y los descuentos**: que se le expliquen antes de decidir.

## 2 · El orden nuevo

1. **Ahora, la caja 1.9.0** (desde la [0173](0173-los-descuentos-y-la-declaracion.md), la **1.10.0**: la 1.9.0 se la llevan los descuentos sin internet): las impresoras de todas las marcas (lo que contestó Richi en la 0171) y el
   aviso de versión nueva (apartado 4), que van juntos porque los dos cambian el programa de Windows.
   **Las mesas compartidas sin internet** (apartado 3) van aquí o justo después, según diga Richi.
2. **La web de estook.com**, antes que todo lo demás (antes iba detrás de Estook Pay · 2). Primero las
   maquetas, como siempre.
3. **La auditoría de Estook TPV**, área por área.
4. Luego, como estaba: Estook Pay · 2, T8 (Android), la Auditoría 2, Uber Eats (M29) y el resto hasta el
   visto bueno del amigo (M28).

## 3 · Sin internet: lo que hay y lo que falta (mirado en el código el 9-dic)

**Lo que ya funciona sin internet** (0122 a 0124, 0157 y 0159, y `apps/caja-windows/src/el-centro.ts`):

- Cada aparato abre con lo último que leyó; se abre la mesa, se pide, se manda y se marcha.
- La caja de Windows hace de centro en el wifi del local: lo mandado desde los comanderos llega a ella,
  que lo imprime en cocina y barra y lo pasa a la pantalla de cocina, que deja tachar.
- Entrar con el PIN en cualquier aparato que llegue a la caja, y fichar en la caja.
- Cobrar, con el ticket de verdad cuando el local va «sin envío» (la caja lo numera y lo firma) o con el
  justificante cuando va con VERI\*FACTU, que es lo que permite la ley (0157 y 0159). El cajón, reimprimir
  y lo cobrado.
- Al volver internet, todo sube solo, una vez y en orden.

**Lo que falta, para que sea «todo»:**

- **Las mesas compartidas**: hoy, sin internet, cada comandero ve solo las mesas que abrió él (como hace
  Toast); la cocina sí lo ve todo. Si el camarero A abre la mesa 5 sin internet, el camarero B no puede
  añadirle unas cañas, ni la caja cobrarla: la tiene que cobrar el A. **Se propone que la caja guarde las
  mesas de todos mientras no hay internet y se las dé a cada aparato**, como hacen los TPV con un ordenador
  central en el local.
- **La pantalla de cocina en un iPad** no recibe lo nuevo sin internet, porque el navegador del iPad no
  deja hablar con la caja por el wifi. Con una tablet Android, o en papel, sí. Se dirá en la ayuda.
- **La app de gestión** (almacén, horarios, compras, informes) necesita internet, salvo fichar y las
  mermas, que ya funcionan sin señal (0070). Es lo que hacen todos los del sector: lo que no puede parar
  es el servicio, y eso es el TPV.
- **Estook TPV para Android, la app de verdad**, no existe todavía (T8). Hoy los Android usan Estook TPV
  instalada desde el navegador, que también abre y trabaja sin señal.

## 4 · El aviso de versión nueva (cómo está hoy y lo que se propone)

**Hoy:** las pantallas de Estook TPV son las mismas que la web, así que en Windows, Android y el navegador
la versión nueva entra sola la próxima vez que se abre, sin recargar delante de nadie (la pausa del
5-nov). El programa de Windows (impresoras, la caja de centro y la firma) se descarga solo y **se pone al
cerrarlo** (Anexo 10.12). **No avisa de nada.**

**Lo que se propone:**

- **En Windows**, cuando el programa nuevo ya está descargado: un aviso en la campana, «Versión nueva de la
  caja (1.10.0) · qué trae», con **«Actualizar ahora»**, que cierra y vuelve a abrir el programa en unos
  segundos. Solo se ofrece si no queda nada por subir ni por imprimir, y nunca se pone sola en mitad del
  servicio.
- **En las pantallas** (los comanderos, la cocina y el navegador): «Versión nueva lista», con
  **«Actualizar»**, que la pone al momento en lugar de esperar a la próxima vez.
- **En Android, cuando exista la app (T8)**: el mismo aviso, con el botón que lleva a Google Play.

## 5 · Lo que ya no era verdad en ESTADO

- «Pendiente de Richi: si el ticket de verdad sin internet va en una segunda vuelta»: **ya está hecho** en
  la [0159](0159-t6-3-el-ticket-sin-internet.md), en producción desde el 2-dic (caja 1.6.0). Faltan sus
  pruebas, la 48 y la 49.
- «De Estook TPV faltan… el ticket de verdad sin internet en "sin envío" (hoy, justificante)»: lo mismo.

## 6 · Lo que se le ha explicado a Richi y espera su respuesta

- **La declaración responsable**: el papel firmado en el que quien hace un programa de facturación dice
  que cumple la ley (RD 1007/2023, art. 13). Ya sale en Ajustes › Facturación y en los Ajustes de Estook
  TPV, **como borrador, y lo dice** (0126). Con NO VERI\*FACTU (0158) pasó a la 1.1. Falta que **el asesor
  dé el texto bueno y se firme**, con el nombre y el NIF del titular, antes de vender. No es trabajo de
  programación.
- **Los descuentos al cobrar** (R3 · 2 · 2): poner un descuento en el momento de cobrar (un 10 %, 5 €,
  una invitación), con permiso y bien en el ticket de Hacienda. La maqueta está aprobada desde el 23-nov;
  Richi la aplazó el 27-nov y hoy el descuento se pone cambiando el precio.

## 7 · La web: lo investigado (9-dic)

- **motionsites.ai** es una biblioteca de pago de «prompts» y plantillas para pedir a una IA páginas con
  movimiento; no hace la web. No hace falta: lo mismo se programa directamente.
- **Con qué se hacen las webs así**: GSAP (gratis del todo desde abril de 2025, también para uso
  comercial, con ScrollTrigger y SplitText), desplazamiento suave, 3D en el navegador (Three.js) y vídeo
  de fondo. Hay servidores MCP de GSAP y de escenas 3D hechos por particulares, sin garantía; no son
  necesarios.
- **Lo que choca con el plan del 2-dic** (web-publica.md, «El diseño»): decía «no vídeos pesados» y
  «nunca imágenes genéricas de IA». Lo cinematográfico suele llevar vídeo. **Se le pregunta a Richi** con
  las maquetas: vídeo real de hostelería con licencia, vídeo hecho con IA o todo con código (el producto de
  verdad en 3D y animado). El SEO sigue mandando: cada página, HTML de verdad y rápida en el móvil.
