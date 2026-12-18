# 0197 · La carta avisa al TPV, y lo vendido sin internet siempre sube

**Fecha:** 18 de diciembre de 2026
**Estado:** **construida en su rama** (`la-carta-avisa-al-tpv`), con la **migración 0172**.
**Sale de:** lo que vio Richi en IKATZ: cambió en la Carta «Specials» por «Hamburguesa» y en la venta rápida
seguía «Specials». Pidió mirar si pasa con **el precio**, repasar **todos** los comandos y decir si es un fallo
de la estructura o solo de este aviso.
**Cambia** el punto 14 de la [0111](0111-t3-1-la-botonera.md) («lo de la botonera llega a los demás aparatos en
dos minutos como mucho»): ahora llega **al momento**, por un toque aparte del de la sala.

## 1 · Lo que pasaba: tres cosas distintas

1. **El nombre de la sección estaba copiado.** La página del TPV que nace de una sección guardaba su propia copia
   del nombre (0086), y al cambiar la sección nadie cambiaba la copia. **No se arreglaba ni esperando ni
   recargando.** Es un fallo **de la estructura**, el mismo que ya hubo con el color y el icono (0114).
2. **Nadie avisaba al TPV de lo que cambiaba en la carta.** Ni el nombre, ni el precio, ni lo agotado, ni las
   opciones, ni los menús: el TPV volvía a leer la carta cada dos minutos. También de la estructura: cada comando
   tenía que acordarse de avisar, y son más de cincuenta.
3. **Lo vendido sin internet se podía quedar sin subir.** Al volver internet, la venta se pedía otra vez al precio
   de **hoy**. Si entre medias había cambiado el precio, el cobro no cuadraba y no subía nunca; si el plato se había
   agotado o archivado, o se habían cambiado sus opciones, tampoco. Nadie lo había visto: salió al mirar el precio.

**El precio, con internet**: la caja **no cobraba el de antes**. El precio de cada plato lo pone Estook al pedirlo y
al cobrar se comprueba. Lo que pasaba es que la pantalla enseñaba el de antes hasta dos minutos, y lo ya ticado, más.

## 2 · Lo que se hizo

1. **El nombre sigue a la sección** (migración 0172): al cambiarlo en la Carta, cambia en el TPV. **Si en Ajustes del
   TPV › Productos le pusiste otro a propósito, se respeta** (0111). Las que ya se habían quedado con un nombre de
   antes se ponen al día solas al migrar; se sabe por la auditoría, que guarda cada cambio.
2. **No avisa el comando: avisa lo que escribe** (`servidor/aplicacion/la-carta-avisa.ts`). El despachador mira qué
   tablas toca cada comando y, si alguna es de la carta, avisa a la caja y a los comanderos con el comando ya
   guardado. Vale para secciones, platos, precios, agotados, opciones, menús, tipos de bebida, el orden, archivar,
   las recetas (por sus alérgenos) y **para lo que se haga en adelante**.
3. **Un toque aparte**, `carta:<local>`: el de la sala sale con cada plato que se tacha, y releer la carta entera en
   cada uno costaría mucho. Al volver a conectarse, el TPV también la relee.
4. **Lo ticado va al precio de hoy**: si cambia con el pedido a medias, el total que se ve es el que se va a cobrar.
5. **Lo vendido sin internet sube a lo que pagó el cliente**: cada línea lleva a cuánto se vendió. Solo vale en lo
   que sube después; **con internet el precio lo pone siempre Estook**. Si era distinto del de hoy, queda en la
   auditoría con los dos precios.

## 3 · El efecto rebote: lo que se miró

- **Los comandos que tocan la carta**: los que escriben en las 18 tablas de las que sale lo que enseña el TPV. Una
  prueba lee esa consulta y se pone en rojo si mira una tabla sin decidir si avisa.
- **Lo que no tenía que avisar**: abrir una mesa, pedir y mandar no hacen releer la carta (hay prueba). Vender
  tampoco: no escribe en esas tablas.
- **Las funciones de la base que escriben la carta por dentro**: las del TPV del local y las de la empresa y las
  dosis. Solo las primeras cambian lo que se enseña al pedir, y avisan.
- **Quien recibe el toque**: la pantalla de cocina, la puerta y la caja para Windows no hacen caso de lo que no es
  suyo; por eso no hay caja nueva.
- **Una API de antes** no entiende a cuánto se vendió: la carta dice si lo entiende, y hasta entonces no se manda.
- **Una API nueva sin la 0172** funciona igual; solo falta que el nombre siga a la sección.

## 4 · Lo que decidió la IA, para que Richi lo mire

1. **El orden de las secciones en el TPV sigue siendo suyo** (0111): ordenar la Carta no mueve los botones del TPV.
2. **Lo ticado cambia de precio sin preguntar**, porque es lo que se va a cobrar. Lo ya mandado no cambia.
3. **Lo vendido sin internet entra aunque hoy esté agotado o archivado**: ya se vendió y se cobró.
4. Una opción que ya no existe se guarda **con su nombre**, sin gasto de almacén (ya no se sabe cuál era).
