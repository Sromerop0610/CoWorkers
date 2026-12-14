# DECISIONES.md

## Uso de inteligencia artificial

Durante el desarrollo de CO-WORKERS se ha utilizado **ChatGPT** como herramienta de apoyo para resolver dudas y facilitar el trabajo en aquellas partes del proyecto en las que no se tenía un conocimiento completo de cómo implementar determinadas funcionalidades.

Principalmente, se ha utilizado para:

- **Almacenamiento con localStorage:** recibir ayuda y explicaciones sobre cómo trabajar con el almacenamiento local del navegador, especialmente en aquellas operaciones cuya implementación presentaba más dificultades.
- **Organización del código:** consultar cómo estructurar y distribuir las responsabilidades entre los diferentes módulos JavaScript.
- **Decisiones de diseño y estructura:** utilizar ChatGPT como apoyo para valorar distintas opciones de organización de la aplicación y tomar decisiones sobre la estructura del proyecto.
- **Resolución de dudas técnicas:** comprender determinados conceptos y solucionar problemas surgidos durante la implementación.
- **Redacción de documentación Markdown:** mejorar la gramática, la claridad y la forma de expresar las ideas en los archivos README y otros documentos del proyecto, utilizando ChatGPT como apoyo para revisar y mejorar los textos.

La inteligencia artificial se ha utilizado como herramienta de consulta, aprendizaje y mejora de la documentación, no como sustituto del trabajo realizado. Las propuestas recibidas se han revisado y adaptado a las necesidades de CO-WORKERS, comprobando posteriormente el funcionamiento de las funcionalidades implementadas.

El objetivo de este uso ha sido facilitar el aprendizaje, comprender mejor las herramientas utilizadas, mejorar la comunicación escrita y poder avanzar de forma autónoma en el desarrollo del proyecto.

## Ejemplo de trabajo con el agente: la SPA del Hito 4

### Lo que le pedí al agente

Trabajando poco a poco y en la ruta `C:\Users\usuario\WebstormProjects\CoWorkers1`, le pedí primero pasar de varias páginas a una sola (SPA): un único `index.html` que cambia de vista sin recargar, con el estado en memoria y la URL acompañada (si recargas o pegas la dirección, sigues en la misma vista), un enrutador propio que decide qué vista mostrar según la ruta, redirección al login en las vistas que requieren sesión y una navegación fluida y coherente. Después le pedí que todas las vistas estuvieran implementadas: la aplicación completa, sin ninguna pantalla a medias, ningún enlace que no lleve a ningún sitio ni ningún botón que no haga nada.

### La decisión que tomé yo, entre las opciones que me dio

Antes de implementar la SPA, el agente me planteó dos elecciones y yo seleccioné una en cada una:

1. **Formato de las rutas: elegí hash (`#/perfil`, `#/publicacion/3`)** frente a rutas limpias (`/perfil`) o `?vista=perfil`. Lo elegí porque cumple el requisito de que al recargar o pegar la dirección se abra la misma vista sin configurar nada en el servidor: el hash no llega al servidor, así funciona igual con Live Server y con GitHub Pages. Con rutas limpias, al recargar una dirección profunda el servidor estático devolvería un 404, y no quería depender de una reescritura en el servidor. Asumo a cambio que la URL lleva el `#`, que es menos limpia pero mucho más robusta para cómo se publica y prueba esta aplicación.

2. **Vistas protegidas: elegí proteger todo excepto las vistas públicas** (feed, detalle de publicación, proyectos, login y registro), en lugar de mantener solo la protección que ya había (perfil y nueva publicación). Lo elegí porque ajustes, mensajes y los formularios de creación son datos y acciones personales: no tenía sentido que se pudieran abrir sin sesión mientras el perfil sí la pedía. Mantener públicas el feed, el detalle y los proyectos permite seguir descubriendo contenido sin cuenta, que es la parte social de la aplicación.

El cambio que introduje con esa segunda elección fue ampliar la guardia de sesión a mensajes, ajustes, nuevo proyecto, editar perfil y editar publicación, guardando en la URL (`#/login?next=…`) y en memoria la ruta pedida para volver a ella tras iniciar sesión. También decidí que, al completar las vistas, se retiraran de Ajustes los campos de contraseña y doble factor en vez de dejarlos sin efecto: como el login simulado no usa contraseñas, preferí no prometer una seguridad que la aplicación no puede cumplir. Y mantuve `componentes.html` fuera de la SPA como catálogo de estilos, porque su función es mostrar componentes, no ser una pantalla de la aplicación.

### Orientación a objetos en JavaScript: lo que reconozco en mi código

Como la actividad pide características de la orientación a objetos de JavaScript, adapté la capa de acceso a datos para que las haya de verdad en el código, en lugar de limitarme a describirlas. Elegí `almacen.js` porque era donde la lógica se repetía: cinco colecciones (usuarios, publicaciones, proyectos, comentarios y mensajes) resolvían el mismo CRUD con funciones sueltas. Ahora hay una clase base `RecursoApi` y una subclase por colección (`UsuariosApi`, `PublicacionesApi`, `MensajesApi`, `ProyectosApi` y `ComentariosApi`); el resto de módulos sigue usando las mismas funciones exportadas (`obtenerTodos`, `crear`, `eliminar`…), que delegan en instancias de esas clases, así que el cambio no obligó a reescribir las vistas. No convertí todo a clases porque pintar el DOM y validar formularios no gana nada siendo clases: ahí mantuve funciones y módulos, que ya encapsulan.

Las características de la orientación a objetos que reconozco al escribir esta clase son:

- **Encapsulación.** La URL base de la API es un campo privado (`#urlApi`) y el método que hace las peticiones es privado (`#peticion`): nadie los usa desde fuera. Solo se accede a la clase por sus métodos públicos y por `nombreColeccion`, que se fijan en el constructor. El mismo patrón ya lo aplicaba `estado.js` con variables del módulo no exportadas.
- **Abstracción.** `RecursoApi` oculta cómo se habla con json-server (URL, método HTTP, cabeceras, comprobación de `response.ok`, errores con estado) tras operaciones como `obtenerTodos`, `obtenerPorId`, `crear`, `actualizar`, `actualizarParcial` y `eliminar`. Las vistas no saben cómo se persiste nada.
- **Herencia.** Las cinco subclases extienden `RecursoApi` con `extends`/`super(...)` y heredan todo el CRUD. Publicaciones y mensajes añaden métodos propios de dominio (`obtenerTodasLasPublicaciones`, `crearMensaje`…) reutilizando los heredados, en lugar de repetir código.
- **Polimorfismo.** El código trabaja con cualquier recurso a través de la misma interfaz: `recursoPara(coleccion)` devuelve la instancia que toque y métodos como `obtenerTodos` o `crear` actúan sobre su colección sin que quien llama tenga que saber qué clase es. Crear una colección nueva en la API solo exige una subclase más.
- **Objetos e instanciación.** El módulo crea una instancia de cada subclase (`new PublicacionesApi()`, …) y las funciones exportadas son una fachada sobre esos objetos. Además, en todo el proyecto se usan objetos con métodos y propiedades: las entidades de la API (usuarios, publicaciones…), los elementos del DOM y clases del lenguaje como `Date`, `URLSearchParams`, `Set` o `Map`.
