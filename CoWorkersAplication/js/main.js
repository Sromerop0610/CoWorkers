import {
    obtenerTodos,
    obtenerPorId
} from "./almacen.js";
import {
    mostrarPublicaciones,
    mostrarDetallePublicacion,
    buscarPublicaciones,
    mostrarMensaje,
    pintarEnlaces
} from "./ui.js";

const enlacesMenu = [
    { texto: "Perfil", ruta: "profile.html" },
    { texto: "Crear Proyecto", ruta: "newProyect.html" },
    { texto: "Crear Publicación", ruta: "newPost.html" },
    { texto: "Configuración", ruta: "settings.html" }
];

const enlacesFeed = [
    { texto: "Para ti", ruta: "index.html" },
    { texto: "Siguiendo", ruta: "#" },
    { texto: "Proyectos", ruta: "#" }
];

pintarEnlaces(document.querySelector("nav.main-navigation"), enlacesMenu);
pintarEnlaces(document.querySelector("nav.feed-navigation"), enlacesFeed);

const pagina = window.location.pathname;
const contenedorPublicaciones = document.querySelector("#posts-container");
const formularioBusqueda = document.querySelector(".search");
const campoBusqueda = document.querySelector("#feed-search");
const filtroCategoria = document.querySelector("#filter-category");
const ordenPublicaciones = document.querySelector("#sort-posts");
let usuarios = [];
let publicaciones = [];
let solicitudActual = 0;
let temporizadorBusqueda;
let controlesBusquedaActivados = false;

if (pagina.endsWith("post.html")) {
    await cargarDetallePublicacion();
} else if (contenedorPublicaciones) {
    await iniciarFeed();
}

mostrarAyuda();

async function iniciarFeed() {
    mostrarEstadoLista("Cargando publicaciones...");

    try {
        const parametros = parametrosDeBusqueda();
        [usuarios, publicaciones] = await Promise.all([
            obtenerTodos("usuarios"),
            obtenerTodos("publicaciones", parametros)
        ]);

        rellenarFiltroCategorias(publicaciones);
        mostrarPublicaciones(publicaciones, usuarios);
        activarControlesBusqueda();
    } catch (error) {
        console.error("No se pudieron cargar las publicaciones:", error);
        mostrarEstadoLista(
            "No se pudieron cargar las publicaciones. Comprueba que la API está activa.",
            "alert"
        );
        activarControlesBusqueda();
    }
}

function rellenarFiltroCategorias(lista) {
    if (!filtroCategoria) {
        return;
    }

    const categoriaSeleccionada = filtroCategoria.value;
    const categorias = [...new Set(
        lista
            .map(publicacion => publicacion.categoria || publicacion.category)
            .filter(Boolean)
    )].sort((a, b) => a.localeCompare(b, "es"));

    filtroCategoria.replaceChildren(new Option("Todas las categorías", ""));
    categorias.forEach(categoria => {
        filtroCategoria.add(new Option(categoria, categoria));
    });

    if (categorias.includes(categoriaSeleccionada)) {
        filtroCategoria.value = categoriaSeleccionada;
    }
}

function activarControlesBusqueda() {
    if (controlesBusquedaActivados) {
        return;
    }

    controlesBusquedaActivados = true;

    if (formularioBusqueda) {
        formularioBusqueda.addEventListener("submit", evento => {
            evento.preventDefault();
            cargarListado();
        });
    }

    campoBusqueda?.addEventListener("input", () => {
        solicitudActual++;
        window.clearTimeout(temporizadorBusqueda);
        temporizadorBusqueda = window.setTimeout(cargarListado, 180);
    });

    filtroCategoria?.addEventListener("change", cargarListado);
    ordenPublicaciones?.addEventListener("change", cargarListado);
}

function parametrosDeBusqueda() {
    return buscarPublicaciones(
        campoBusqueda?.value || "",
        filtroCategoria?.value || "",
        ordenPublicaciones?.value || "fecha-desc"
    );
}

async function cargarListado() {
    const idSolicitud = ++solicitudActual;
    mostrarEstadoLista("Cargando publicaciones...");

    try {
        if (usuarios.length === 0) {
            usuarios = await obtenerTodos("usuarios");
        }

        const resultados = await obtenerTodos(
            "publicaciones",
            parametrosDeBusqueda()
        );

        if (idSolicitud !== solicitudActual) {
            return;
        }

        mostrarPublicaciones(resultados, usuarios);
    } catch (error) {
        if (idSolicitud !== solicitudActual) {
            return;
        }

        console.error("No se pudo actualizar la búsqueda:", error);
        mostrarEstadoLista(
            "No se pudieron buscar las publicaciones. Inténtalo de nuevo.",
            "alert"
        );
    }
}

function mostrarEstadoLista(texto, rol = "status") {
    if (!contenedorPublicaciones) {
        return;
    }

    const titulo = contenedorPublicaciones.querySelector("#posts-title");
    contenedorPublicaciones.replaceChildren(...(titulo ? [titulo] : []));
    mostrarMensaje(texto, contenedorPublicaciones, rol);
}

async function cargarDetallePublicacion() {
    const parametros = new URLSearchParams(window.location.search);
    const id = parametros.get("id");

    try {
        const [publicacion, listaUsuarios] = await Promise.all([
            obtenerPorId("publicaciones", id),
            obtenerTodos("usuarios")
        ]);
        const usuario = listaUsuarios.find(
            elemento => elemento.id === publicacion.usuarioId
        );

        if (!usuario) {
            mostrarError("No se ha encontrado el autor de la publicación.");
            return;
        }

        mostrarDetallePublicacion(publicacion, usuario);
    } catch (error) {
        console.error("No se pudo cargar el detalle:", error);
        mostrarError(
            error.message.includes("404")
                ? "La publicación que buscas no existe."
                : "No se pudo conectar con la API. Inténtalo de nuevo."
        );
    }
}

function mostrarError(mensaje) {
    const titulo = document.querySelector("#post-title");
    const contenido = document.querySelector("#post-detail .post-description p");

    if (titulo) {
        titulo.textContent = "No se pudo mostrar la publicación";
    }

    if (contenido) {
        contenido.textContent = mensaje;
    }
}

async function mostrarAyuda() {
    const ayuda = document.querySelector("#help-content");

    if (!ayuda) {
        return;
    }

    ayuda.textContent = "Cargando ayuda...";

    try {
        const respuesta = await fetch("./ayuda.txt", { method: "GET" });

        if (!respuesta.ok) {
            throw new Error(`Error ${respuesta.status} al cargar la ayuda.`);
        }

        ayuda.textContent = await respuesta.text();
    } catch (error) {
        console.error("No se pudo cargar el archivo de ayuda:", error);
        ayuda.textContent = "La ayuda no está disponible en este momento.";
    }
}
