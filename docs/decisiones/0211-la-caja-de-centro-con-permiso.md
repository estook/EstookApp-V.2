# 0211 · La caja de centro, con permiso

**Fecha**: 23-dic-2026 · **Estado**: construido · **Con la migración 0183, la API y la caja para Windows 1.12.0** · [Su maqueta](../maquetas/la-caja-de-centro-con-permiso.html), aprobada por Richi el 23-dic

La caja de centro ([0123](0123-t5-2-2-la-caja-de-centro.md), [0124](0124-t5-2-2-2-los-pin-y-aparatos.md)) guarda los PIN del equipo, cifrados, para que cualquiera entre sin internet. Lo era la caja que lo dijera. Ahora, la que permite un encargado.

## 1 · Las reglas

- **Una caja nueva lo pide en Ajustes del TPV › Aparatos**, arriba, con «Revisar». Lo permite, una sola vez, quien puede vincular aparatos.
- **Solo hay una por local.** Al permitir otra, la de antes deja de serlo. Lo vigila también la base.
- **La que ya hacía de centro lo sigue siendo**, sin tocar nada. Si un local tenía dos, la última que dijo dónde escucha.
- **Se quita en su ficha**, y la caja para Windows borra de su disco los PIN en un par de minutos (desde la 1.12.0; una de antes deja de recibirlos, pero guarda los que tenía hasta actualizarse).
- **En servicio no sale ningún aviso**: ni en la sala ni en la cocina.
- **Sin permiso, cobra igual.** Sin internet, en ella entra quien ya entró ese día.

## 2 · Dónde vive

`centro_permitido_en` y `centro_permitido_por`, en `estook.terminal` (0183); `los_pin_del_centro` mira el permiso en la base; `permitir_la_caja_de_centro` y `quitar_la_caja_de_centro`, en `aparatos.ts`; y las pantallas, en `apps/tpv/src/ajustes/LaCajaDeCentro.tsx`.

## 3 · El efecto rebote, mirado

- **A qué caja van los comanderos y la cocina**: a la permitida. Antes, con dos cajas de Windows, iban a la última que latía, y podía cambiar de un minuto a otro.
- **En qué caja entra lo que cobra un comandero con tarjeta** (0199): en la de centro, que ahora es la permitida.
- **Una segunda caja de Windows no podía cobrar sin internet** cuando la de centro era la otra: hablaba con su propio programa usando la clave de esa, y él no la abría. Ahora usa siempre la suya.
- **«2 de 3 siguen sin internet»** cuenta también esa segunda caja, que cobra e imprime sola.
- **Volver a vincular la misma caja** conserva el permiso: el código lo saca quien puede permitirlo. Si pasa a ser un comandero, lo pierde.
- **La API antes que la migración**: todo sigue como estaba y nadie pide nada.
- **Un local nuevo**: hasta que lo permita, los comanderos no se conectan a la caja sin internet. Es un toque, el primer día.

## 4 · Lo que decidió la IA

- La línea de la caja de centro conserva «por cable» o «por wifi», que no sale en la maqueta: avisa de algo útil y ya estaba.
- En la que ya lo era, su ficha dice «Guarda los PIN del equipo, cifrados», porque nadie la permitió.
- Al teclear un PIN en una caja sin ellos, el aviso dice «La caja no tiene los PIN del local»: el de antes decía que los aprendería con internet, y ya no es verdad en todas.
