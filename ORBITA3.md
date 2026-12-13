# Órbita 3: maquetación de CO-WORKERS

## Enlaces

| Qué | Enlace |
|---|---|
| Aplicación publicada | https://sromerop0610.github.io/CoWorkers/ |
| Página de componentes | https://sromerop0610.github.io/CoWorkers/CoWorkersAplication/componentes.html |
| Archivo de Figma (versión "Entrega Órbita 2") | https://www.figma.com/design/q6PHVKEsGc7gRZnUVwSbJx/ |

## Decisiones

**Sass.** Uso la arquitectura ITCSS con una carpeta de parciales por capa (`settings/`, `tools/`, `generic/`, `elements/`, `objects/`, `components/` y `utilities/`) y un `main.scss` que lo compila todo en un solo `css/main.css` con los scripts `dev` y `build` de npm. Además de los parciales uso `@use` para cargar capas y componentes, los mixins `focus-ring` y `from()` en `tools/_tools.scss`, las variables de Sass `$bp-md` y `$bp-lg` para los breakpoints, y anidamiento (`&:hover`, `&:focus-visible`, `&:disabled`) en los botones. No he usado mapas, funciones ni bucles de Sass: el CSS normal dentro de cada parcial me bastaba y así es más fácil de seguir.

**Del sistema al código.** Las variables de Figma no tenían definidos los nombres de código WEB, así que normalicé los nombres de las propiedades personalizadas: minúsculas y `/` o espacios sustituidos por `-`. Los primitivos llevan su valor, los semánticos apuntan al primitivo definido en Figma y el modo oscuro se expresa con `light-dark()`. La tipografía, el espaciado y los radios están en `rem`. Me faltaba un token de elevación: Figma no tiene estilos de efecto locales, así que no inventé sombras y las superficies quedaron planas. También detecté que varios valores semánticos oscuros de Figma eran blancos, así que en código el modo oscuro usa negros (`gris-900`, `gris-800`, `gris-700`) con el violeta solo como acento. En Figma no hice cambios en esta órbita; quedan pendientes de reflejar allí los nombres de código, los valores oscuros y la elevación.

**Componentes.** Tengo un parcial por componente en `scss/components/`: botones (primario, de contorno, secundario, genérico, genérico móvil, lateral, horizontal, like con `aria-pressed` y comentarios), el interruptor selector, campos de formulario (`form-field`, entrada, selección, texto, subida de archivo y mensaje de error), tarjetas de publicación y de proyecto, comentario, notificación, conversación, etiqueta de detalles y la estructura de la aplicación (cabecera, navegaciones y laterales). Los estados están en el CSS: hover, foco de teclado (`:focus-visible`), desactivado, marcado (`checked`, `aria-pressed`, `aria-current`) y error (`aria-invalid` con su mensaje). Todos están reunidos en `componentes.html`, con sus variantes y estados en modo claro y en modo oscuro.

**Diseño adaptable.** Los breakpoints son variables de Sass en `settings/_tokens.scss`: `$bp-md: 48rem` y `$bp-lg: 90rem`, usados con el mixin `from()` en `objects/_objects.scss` para pasar el contenedor principal de una a dos y a tres columnas. Además hay cortes móviles en `rem` dentro de los componentes de login, mensajes, perfil y publicación. Como el escritorio de mi persona es de 1280 px (80rem), queda por debajo del breakpoint grande y conviene reajustarlo o justificarlo mejor al terminar la verificación responsive. La container query está en la tarjeta de conversación (`components/_conversation.scss`): el contenedor `conversation-card` es de tipo inline-size y por debajo de 19rem la tarjeta se compacta, porque la misma conversación aparece en el lateral estrecho y en la lista de chats.

**Modo oscuro.** Al comprobar las pantallas ajusté los colores que no funcionaban: el fondo y las superficies pasaron a negros (`gris-900`, `gris-800` y `gris-700` en hover), los textos y títulos a tonos claros con contraste, y la búsqueda y el botón de usuario dejaron de ser una gran superficie violeta para quedar en gris oscuro. El color principal se reserva a detalles: botón primario, foco, bordes de las burbujas enviadas, contadores sin leer y estados activos. Las burbujas enviadas llevaban el texto poco legible y ahora usan el hover oscuro con borde violeta. Añadí también `prefers-reduced-motion` para desactivar las transiciones cuando el sistema pide movimiento reducido.

## Uso de IA y pendientes

El detalle del uso de IA está en el `CHANGELOG.md`, apartado «Trabajo de la Órbita 3»:

- ChatGPT (OpenCode): apoyo para completar las páginas de mensajes, proyectos y configuración; y corregir los errores de marcado detectados por el validador W3C.
- ChatGPT: lo consulté para resolver dudas concretas de Sass y para orientarme al implementar elementos y componentes que no sabía cómo construir.
- OpenCode: durante la semana avancé en el proyecto, pero se me pasó ir haciendo commits. Al acercarse la entrega tuve que crear varios seguidos, y utilicé OpenCode para organizar los archivos correspondientes a cada commit y hacerlos.

Pendientes:

- Terminar la verificación responsive en los anchos de mis personas y justificar o reajustar los breakpoints; corregir el solape de textos de la página de inicio de sesión a 1280 px.
- Reflejar en Figma los nombres de código de las variables, los valores semánticos del modo oscuro y la elevación.
