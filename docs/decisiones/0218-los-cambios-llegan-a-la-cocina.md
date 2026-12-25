# 0218 · Los cambios llegan a la cocina

**Fecha**: 25-dic-2026 · **Estado**: construido · **Con la migración 0188, la API y la caja para Windows 1.14.0**

Es la A y la B de [la 0217](0217-lo-que-decidio-richi-de-la-parte-4.md). Richi aprobó [la maqueta](../maquetas/los-cambios-en-cocina.html) el 25 de diciembre, sin cambios al dibujo.

## 1 · Qué pasaba

Con la cocina en papel, cambiar «poco hecho» por «muy hecho» no sacaba nada: la cocina no se enteraba. Tampoco de una alergia dicha después de pedir ni de una mesa que cambiaba de sitio. En la pantalla salía «CAMBIO», sin decir qué había antes.

## 2 · Las reglas

- **Sale solo lo que cambia**, con lo de antes tachado y lo nuevo en grande: la nota de un plato, su pase, un plato por otro, la alergia (con los platos de la mesa que la llevan), la nota para cocina y la mesa.
- **Solo si está mandado y por salir.** De lo servido y de lo que no se ha mandado no se avisa. Cada sitio, lo suyo: la barra también, por su impresora.
- **La mesa que cambia de sitio**: el número de antes tachado, una flecha y el nuevo, muy grandes. Con un nombre largo («Terraza 12»), uno encima del otro. **Al juntar**, lo que venía de la otra mesa dice adónde va; una alergia que solo tenía una de las dos es nueva para los platos de la otra, y las dos notas para cocina se juntan.
- **Si cambia varias veces**, el papel dice «2.º CAMBIO», «3.º CAMBIO». Vale el de número más alto, y solo se tacha lo último que había.
- **En la pantalla**: suena una vez, la tarjeta late un minuto y se queda marcada, quieta. La franja dice qué es, quién y a qué hora. Se va sola cuando sale lo que cambió. **La cocina no toca nada.**
- **Un plato cambiado va en una sola fila**: «~~Croquetas~~ Bravas». Si las croquetas ya habían salido, o las tenía otro sitio, para quien hace las bravas es un plato nuevo, sin nada tachado.
- **El cambio no llega antes que su plato**: va detrás de lo que esa mesa tenga por salir en esa impresora, y si no se sabe si la comanda salió, espera como mucho un minuto.

## 3 · Tachar, según la impresora

Las impresoras no tachan en modo letra. La caja dibuja el papel y lo manda como imagen **solo donde se sabe que sale bien**: la impresora que pasó su prueba al añadirla («¿Qué ves?»), que no es de impacto (76 mm) ni va por el puerto serie. En las demás, en letra: «ANTES: poco hecho» y «AHORA: muy hecho». **Si no se puede dibujar, sale en letra en el momento.**

El papel lleva las dos cosas y va en la versión de siempre: **una caja sin actualizar lo imprime en letra**, y no se pierde ninguno.

## 4 · Un fallo de la 0216, arreglado

Una comanda se prueba durante tres horas, pero la base solo admitía veinte intentos. A los veinte minutos con una impresora apagada, la cola entera fallaba y **dejaban de imprimir todas las de esa caja**, también la de los tickets. La 0188 lo corrige.

## 5 · El efecto rebote, mirado

- **La base**: `cambios`, en el plato y en la mesa, guarda lo de antes, cuándo y quién (por su id). Va con su mesa: la misma seguridad por filas y el mismo plazo. La alergia ya se guardaba en la mesa.
- **La API antes que la migración**: el cambio se hace y sale en papel; en la pantalla falta lo de antes.
- **Un TPV de antes con la API nueva**, y al revés, siguen funcionando: lo nuevo son datos de más.
- **Quién lee la nota, el pase o la mesa**: la cuenta del camarero, el plano, Ventas y el almacén no cambian. Al mover un plato de pase, el de antes puede quedar fuera, y la sala recibe el aviso de marchar.
- **Sin internet** estos cambios no se pueden hacer, como hasta ahora: el TPV lo dice.

## 6 · Lo que decidió la IA

- Que la nota **quitada** y la alergia **quitada** también salgan: tachadas, con «sin nota» o «sin alergias».
- Que cambiar a la misma mesa o al mismo pase no avise.
- Que al juntar mesas se junten sus notas para cocina: la de la otra se perdía.
- Que el camarero lea «La barra lo verá…» cuando es de la barra, y nada si el plato ya salió.
