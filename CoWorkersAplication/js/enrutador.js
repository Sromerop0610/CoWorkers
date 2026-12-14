import {
    inicializarEstado,
    haySesionIniciada,
    guardarDestinoTrasLogin,
    guardarRutaActual
} from "./estado.js";
import {
    actualizarCabecera,
    cargarPerfil
} from "./sesion.js";
import { inicializarLogin } from "./formulario-login.js";
import {
    inicializarRegistro,
    prepararFormularioRegistro
} from "./formulario-registro.js";
import {
    inicializarFormularioPublicacion,
    prepararFormularioPublicacion
} from "./formulario-publicacion.js";
import {
    inicializarFeed,
    cargarFeed,
    cargarDetalle
} from "./main.js";
import {
    inicializarFormularioProyecto,
    prepararFormularioProyecto,
    cargarProyectos,
    cargarDetalleProyecto
} from "./proyectos.js";
import {
    inicializarMensajes,
    cargarMensajes
} from "./mensajes.js";
import {
    inicializarAjustes,
    cargarAjustes
} from "./ajustes.js";
import { cargarUsuarioPublico } from "./usuario.js";
import { inicializarComentarios } from "./comentarios.js";
import { inicializarInteracciones } from "./interacciones.js";
import { cargarPanelesLaterales } from "./paneles.js";

// Enrutador propio basado en el hash (#/...).
//
// - Sin recargar: las vistas ya están en el documento y solo se muestran
//   u ocultan; el estado (sesión, caché, datos tecleados) permanece.
// - URL acompañada: la ruta visible está siempre en location.hash, así
//   que copiar la dirección o recargar (F5) abre la misma vista.
// - Sin configuración de servidor: el hash no llega al servidor, por lo
//   que funciona con Live Server y GitHub Pages tal cual.
//
// Cada ruta declara su vista, su título, si exige sesión y qué función
// debe preparar la vista al entrar.

const RUTAS = [
    {
        patron: /^\/?$/,
        vista: "feed",
        titulo: "CO-WORKERS",
        layout: "app",
        alEntrar: ({ parametros }) => cargarFeed(parametros)
    },
    {
        patron: /^\/login$/,
        vista: "login",
        titulo: "Iniciar sesión | CO-WORKERS",
        layout: "auth"
    },
    {
        patron: /^\/registro$/,
        vista: "registro",
        titulo: "Crear cuenta | CO-WORKERS",
        layout: "auth",
        alEntrar: () => prepararFormularioRegistro("registro")
    },
    {
        patron: /^\/perfil\/editar$/,
        vista: "registro",
        titulo: "Editar perfil | CO-WORKERS",
        layout: "auth",
        protegida: true,
        alEntrar: () => prepararFormularioRegistro("edicion")
    },
    {
        patron: /^\/perfil$/,
        vista: "perfil",
        titulo: "Mi perfil | CO-WORKERS",
        layout: "app",
        protegida: true,
        alEntrar: () => cargarPerfil()
    },
    {
        patron: /^\/publicaciones\/nueva$/,
        vista: "publicacion-formulario",
        titulo: "Crear publicación | CO-WORKERS",
        layout: "app",
        protegida: true,
        alEntrar: () => prepararFormularioPublicacion()
    },
    {
        patron: /^\/publicacion\/([^/]+)\/editar$/,
        vista: "publicacion-formulario",
        titulo: "Editar publicación | CO-WORKERS",
        layout: "app",
        protegida: true,
        alEntrar: ({ segmentos }) => prepararFormularioPublicacion(segmentos[1])
    },
    {
        patron: /^\/publicacion\/([^/]+)$/,
        vista: "detalle",
        titulo: "Publicación | CO-WORKERS",
        layout: "app",
        alEntrar: ({ segmentos }) => cargarDetalle(segmentos[1])
    },
    {
        patron: /^\/proyecto\/([^/]+)\/editar$/,
        vista: "proyecto-formulario",
        titulo: "Editar proyecto | CO-WORKERS",
        layout: "app",
        protegida: true,
        alEntrar: ({ segmentos }) => prepararFormularioProyecto(segmentos[1])
    },
    {
        patron: /^\/proyecto\/([^/]+)$/,
        vista: "proyecto-detalle",
        titulo: "Proyecto | CO-WORKERS",
        layout: "app",
        alEntrar: ({ segmentos }) => cargarDetalleProyecto(segmentos[1])
    },
    {
        patron: /^\/proyectos\/nuevo$/,
        vista: "proyecto-formulario",
        titulo: "Crear proyecto | CO-WORKERS",
        layout: "app",
        protegida: true,
        alEntrar: () => prepararFormularioProyecto()
    },
    {
        patron: /^\/proyectos$/,
        vista: "proyectos",
        titulo: "Proyectos | CO-WORKERS",
        layout: "app",
        alEntrar: () => cargarProyectos()
    },
    {
        patron: /^\/usuario\/([^/]+)$/,
        vista: "usuario",
        titulo: "Perfil | CO-WORKERS",
        layout: "app",
        alEntrar: ({ segmentos }) => cargarUsuarioPublico(segmentos[1])
    },
    {
        patron: /^\/mensajes\/([^/]+)$/,
        vista: "mensajes",
        titulo: "Chats | CO-WORKERS",
        layout: "app",
        protegida: true,
        alEntrar: ({ segmentos }) => cargarMensajes(segmentos[1])
    },
    {
        patron: /^\/mensajes$/,
        vista: "mensajes",
        titulo: "Chats | CO-WORKERS",
        layout: "app",
        protegida: true,
        alEntrar: () => cargarMensajes()
    },
    {
        patron: /^\/ajustes$/,
        vista: "ajustes",
        titulo: "Ajustes | CO-WORKERS",
        layout: "app",
        protegida: true,
        alEntrar: () => cargarAjustes()
    }
];

function analizarHash() {
    const crudo = location.hash.replace(/^#/, "") || "/";
    const [rutaCruda, consulta = ""] = crudo.split("?");
    const limpia = rutaCruda.replace(/^\/+/, "").replace(/\/+$/, "");
    const ruta = limpia === "" ? "/" : `/${limpia}`;

    const partes = ruta.split("/").filter(Boolean);
    let segmentos;
    try {
        segmentos = partes.map(decodeURIComponent);
    } catch {
        segmentos = partes;
    }

    return {
        ruta,
        rutaCompleta: consulta ? `${ruta}?${consulta}` : ruta,
        segmentos,
        parametros: new URLSearchParams(consulta)
    };
}

function buscarRuta(ruta) {
    // Las rutas con patron concreto se prueban en orden: /publicacion/:id/editar
    // y /proyectos/nuevo van antes que /publicacion/:id y /proyectos.
    return RUTAS.find(definicion => definicion.patron.test(ruta)) || null;
}

function reemplazarHash(hash) {
    history.replaceState(null, "", hash);
    resolverRuta();
}

function destinoSeguro(valor) {
    if (
        typeof valor === "string" &&
        valor.startsWith("/") &&
        !valor.startsWith("//") &&
        !valor.includes("://")
    ) {
        return valor;
    }
    return "/";
}

function resolverRuta() {
    const actual = analizarHash();
    guardarRutaActual(actual);

    const definicion = buscarRuta(actual.ruta);

    if (!definicion) {
        mostrarVista("no-encontrada", "app", "Página no encontrada | CO-WORKERS", actual.ruta);
        return;
    }

    // Guardia de sesión: las rutas protegidas exigen haber iniciado sesión.
    // Se guarda el destino (en memoria y en el ?next= de la URL) para
    // volver a él tras el login.
    if (definicion.protegida && !haySesionIniciada()) {
        guardarDestinoTrasLogin(actual.rutaCompleta);
        reemplazarHash(`#/login?next=${encodeURIComponent(actual.rutaCompleta)}`);
        return;
    }

    // Con sesión, el login ya no tiene sentido: se va al destino pedido o al feed.
    if (definicion.vista === "login" && haySesionIniciada()) {
        reemplazarHash(`#${destinoSeguro(actual.parametros.get("next") || "/")}`);
        return;
    }

    // #/registro con sesión es editar el perfil (mismo comportamiento
    // que tenía la antigua página de registro).
    if (actual.ruta === "/registro" && haySesionIniciada()) {
        reemplazarHash("#/perfil/editar");
        return;
    }

    mostrarVista(definicion.vista, definicion.layout, definicion.titulo, actual.ruta);

    if (definicion.layout === "app") {
        cargarPanelesLaterales().catch(error => {
            console.error("No se pudieron cargar los paneles laterales:", error);
        });
    }

    if (definicion.alEntrar) {
        Promise.resolve(definicion.alEntrar(actual)).catch(error => {
            console.error(`No se pudo preparar la vista ${actual.ruta}:`, error);
        });
    }
}

function mostrarVista(vista, layout, titulo, ruta) {
    document.querySelectorAll("[data-vista]").forEach(elemento => {
        elemento.hidden = elemento.dataset.vista !== vista;
    });

    document.querySelectorAll("[data-layout]").forEach(elemento => {
        elemento.hidden = layout !== "app";
    });

    // Ojo: el atributo del <main> debe llamarse distinto a data-layout,
    // porque ese es el marcador de las barras laterales que se ocultan.
    document.querySelector("#app-main").dataset.layoutVista = layout;
    document.title = titulo;

    document.querySelectorAll("[data-ruta]").forEach(enlace => {
        if (enlace.dataset.ruta === ruta) {
            enlace.setAttribute("aria-current", "page");
        } else {
            enlace.removeAttribute("aria-current");
        }
    });

    window.scrollTo(0, 0);

    const elementoVisible = document.querySelector(
        `[data-vista="${vista}"]:not([hidden])`
    );
    const encabezado = elementoVisible?.querySelector("h1, h2");

    if (encabezado) {
        encabezado.tabIndex = -1;
        encabezado.focus({ preventScroll: true });
    }
}

inicializarEstado();
inicializarLogin();
inicializarRegistro();
inicializarFormularioPublicacion();
inicializarFormularioProyecto();
inicializarMensajes();
inicializarAjustes();
inicializarComentarios();
inicializarInteracciones();
inicializarFeed();
actualizarCabecera();

window.addEventListener("hashchange", resolverRuta);
window.addEventListener("coworkers:sesion-cerrada", resolverRuta);

if (!location.hash || location.hash === "#") {
    reemplazarHash("#/");
} else {
    resolverRuta();
}
