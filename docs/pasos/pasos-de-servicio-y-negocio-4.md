# Pasos de Servicio y Negocio, entrega 4: pedir las reseñas a Google

> **Para qué es esto:** que Google deje a Estook leer las reseñas de un restaurante cuando su dueño lo conecte ([0244](../decisiones/0244-las-resenas-lo-medido.md)). **Es un trámite: no hay nada que desplegar.** Google contesta en unos 14 días.

## 1 · Elegir la ficha de Google con la que se pide

- **Qué hace falta:** la ficha de un restaurante de verdad, verificada, con más de 60 días y con su página web. **La de IKATZ no sirve**: está unida a otro restaurante.
- **Lo más fácil:** la de tu amigo, el del local de pruebas. Que te añada como **administrador** de su ficha: en Google, busca su restaurante con su cuenta → **Perfil de empresa** → los tres puntos → **Configuración del Perfil de Empresa** → **Personas y acceso** → **Añadir**.
- **Qué debe salir:** te llega un correo de Google y, al aceptar, ves la ficha en tu cuenta.
- **Si no la encuentras:** dime qué ves y lo miramos.

## 2 · El proyecto de Google

- **Dónde:** en [console.cloud.google.com](https://console.cloud.google.com), entrando con **la misma cuenta** que administra la ficha.
- **Qué hacer:** usa el proyecto que ya tiene Estook y copia su **Número de proyecto**, que sale en la portada. No es una clave: es solo un número.
- **Si esa cuenta no ve el proyecto:** dímelo antes de crear otro.

## 3 · El formulario

- **Dónde:** en [los requisitos de Google](https://developers.google.com/my-business/content/prereqs), el enlace al formulario de contacto. En el desplegable, elige **Application for Basic API Access**.
- **Qué poner donde pide explicar para qué es.** Cópialo tal cual (va en inglés, que es como lo revisan):

```text
Estook is a management app for restaurants in Spain. We want each restaurant owner to connect their own verified Business Profile (OAuth, with their consent, and able to disconnect at any time) so they can read their own reviews inside Estook. We do not publish, edit or reply to reviews.

One question before we build it: your policies say content must be stored for no more than 30 days and cannot be manipulated or aggregated. We would like to show each owner a weekly summary of their own reviews (the topics customers mention most, good and bad), written by an AI model from the reviews read that week. Only that owner would see it, next to the original reviews and their links, and we would delete the reviews within 30 days. Is that summary allowed? If it is, may we keep the summary itself for longer than 30 days, to show how things change over time?

Please answer in writing. We will not build the summary without your confirmation.
```

- **Qué debe salir:** un correo de Google con un número de caso.

## 4 · Cuando contesten

Pásame la respuesta entera, quitando los nombres y los correos. Con un sí, la construyo como la maqueta. Con un no, te propongo qué se puede hacer sin el resumen.

## Si algo no sale

Dime en qué paso estás y mándame una foto de la pantalla.
