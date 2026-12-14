import {
    obtenerTodos,
    obtenerPorId
} from "./almacen.js";
import {
    mostrarPublicaciones,
    mostrarDetallePublicacion,
    buscarPublicaciones,
    mostrarMensaje
} from "./ui.js";
import { obtenerRutaActual } from "./estado.js";
import { cargarComentarios } from "./comentarios.js";

// Caché en memoria compartida mientras la SPA está abierta: al volver
// al feed no hace falta pedir los usuarios de nuevo si ya están.
let usuarios = [];
let publicaciones = [];
let solicitudActual = 0;
let temporizadorBusqueda;
let controlesBusquedaActivados = false;

function campoBusqueda() {
    return document.querySelector("#feed-search");
}

function parametrosDeHash() {
    const [, consulta = ""] = location.hash.split("?");
    return new URLSearchParams(consulta);
}

// Se llama una sola vez al arrancar: engancha el buscador de la cabecera.
// Al escribir en el feed se filtra sin salir de la vista y la búsqueda
// queda reflejada en la URL (#/?q=...), así al recargar se mantiene.
export function inicializarFeed() {
    if (controlesBusquedaActivados) {
        return;
    }
    controlesBusquedaActivados = true;

    const formularioBusqueda = document.querySelector("#search-form");
    const campo = campoBusqueda();
    const filtroCategoria = document.querySelector("#filter-category");
    const ordenPublicaciones = document.querySelector("#sort-posts");

    formularioBusqueda?.addEventListener("submit", evento => {
        evento.preventDefault();
        aplicarBusqueda(campo?.value || "", { navegarAlFeed: true });
    });

    campo?.addEventListener("input", () => {
        solicitudActual++;
        window.clearTimeout(temporizadorBusqueda);
        temporizadorBusqueda = window.setTimeout(() => {
            // En el feed filtra al momento; fuera de él espera al envío.
            if (obtenerRutaActual()?.ruta === "/") {
                aplicarBusqueda(campo.value, { navegarAlFeed: false });
            }
        }, 180);
    });

    filtroCategoria?.addEventListener("change", cargarListado);
    ordenPublicaciones?.addEventListener("change", cargarListado);
}

function aplicarBusqueda(texto, { navegarAlFeed }) {
    const termino = texto.trim();
    const destino = termino ? `#/?q=${encodeURIComponent(termino)}` : "#/";

    if (obtenerRutaActual()?.ruta === "/" && !navegarAlFeed) {
        // Misma vista: se actualiza la URL sin generar entrada nueva
        // en el historial por cada pulsación.
        history.replaceState(null, "", destino);
        cargarListado();
    } else {
        location.hash = destino;
    }
}

// Entrada en la vista del feed: aplica el término que traiga la URL.
export async function cargarFeed(parametros = parametrosDeHash()) {
    const campo = campoBusqueda();
    if (campo) {
        campo.value = parametros.get("q") || "";
    }
    await iniciarFeed();
}

async function iniciarFeed() {
    mostrarEstadoLista("Cargando publicaciones...");

    try {
        const parametros = parametrosDeBusqueda();
        [usuarios, publicaciones] = await Promise.all([
            usuarios.length === 0
                ? obtenerTodos("usuarios")
                : Promise.resolve(usuarios),
            obtenerTodos("publicaciones", parametros)
        ]);

        rellenarFiltroCategorias(publicaciones);
        mostrarPublicaciones(publicaciones, usuarios);
    } catch (error) {
        console.error("No se pudieron cargar las publicaciones:", error);
        mostrarEstadoLista(
            "No se pudieron cargar las publicaciones. Comprueba que la API está activa.",
            "alert"
        );
    }
}

function rellenarFiltroCategorias(lista) {
    const filtroCategoria = document.querySelector("#filter-category");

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

function parametrosDeBusqueda() {
    return buscarPublicaciones(
        campoBusqueda()?.value || "",
        document.querySelector("#filter-category")?.value || "",
        document.querySelector("#sort-posts")?.value || "fecha-desc"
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
    const contenedorPublicaciones = document.querySelector("#posts-container");

    if (!contenedorPublicaciones) {
        return;
    }

    const titulo = contenedorPublicaciones.querySelector("#posts-title");
    contenedorPublicaciones.replaceChildren(...(titulo ? [titulo] : []));
    mostrarMensaje(texto, contenedorPublicaciones, rol);
}

// Entrada en la vista de detalle: el id llega como segmento de la ruta
// (#/publicacion/3), ya no como ?id= de otra página.
export async function cargarDetalle(id) {
    if (!id) {
        mostrarError("La dirección no indica qué publicación mostrar.");
        return;
    }

    try {
        const [publicacion, listaUsuarios] = await Promise.all([
            obtenerPorId("publicaciones", id),
            usuarios.length === 0
                ? obtenerTodos("usuarios")
                : Promise.resolve(usuarios)
        ]);
        usuarios = listaUsuarios;
        const usuario = listaUsuarios.find(
            elemento => elemento.id === publicacion.usuarioId
        );

        if (!usuario) {
            mostrarError("No se ha encontrado el autor de la publicación.");
            return;
        }

        mostrarDetallePublicacion(publicacion, usuario);
        await cargarComentarios(publicacion.id);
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

export async function mostrarAyuda() {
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
