
import { obtenerTodos, obtenerTodasLasPublicaciones } from "./almacen.js";
import { mostrarPublicaciones, mostrarDetallePublicacion } from "./ui.js";

const estadoPublicaciones = document.querySelector("#posts-status");
if (estadoPublicaciones) {
    estadoPublicaciones.textContent = "Cargando publicaciones...";
}

let usuarios = [];
let publicaciones = [];
let apiDisponible = true;

try {
    [usuarios, publicaciones] = await Promise.all([
        obtenerTodos(),
        obtenerTodasLasPublicaciones()
    ]);
} catch (error) {
    apiDisponible = false;
    console.error("No se pudieron cargar los datos de la API:", error);
}

const pagina = window.location.pathname;

if (!apiDisponible && pagina.endsWith("post.html")) {
    const titulo = document.querySelector("#post-title");
    const contenido = document.querySelector("#post-detail .post-description p");
    if (titulo) titulo.textContent = "API no disponible";
    if (contenido) contenido.textContent =
        "Comprueba que has ejecutado npm run api e inténtalo de nuevo.";
} else if (!apiDisponible) {
    const contenedor = document.querySelector("#posts-container");
    if (contenedor) {
        const titulo = contenedor.querySelector("#posts-title");
        contenedor.replaceChildren(...(titulo ? [titulo] : []));
        const mensaje = document.createElement("p");
        mensaje.textContent =
            "No se pudo conectar con la API. Comprueba que has ejecutado npm run api.";
        contenedor.appendChild(mensaje);
    }
} else if (pagina.endsWith("post.html")) {
    cargarDetallePublicacion();
} else {
    mostrarPublicaciones(publicaciones, usuarios);
}

mostrarAyuda();

async function mostrarAyuda() {
    const ayuda = document.querySelector("#help-content");
    if (!ayuda) return;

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

function cargarDetallePublicacion() {
    const parametros = new URLSearchParams(window.location.search);
    const id = Number(parametros.get("id"));

    const publicacion = publicaciones.find(post => post.id === id);

    if (!publicacion) {
        mostrarError();
        return;
    }

    const usuario = usuarios.find(user => user.id === publicacion.usuarioId);

    if (!usuario) {
        mostrarError();
        return;
    }

    mostrarDetallePublicacion(publicacion, usuario);
}

function mostrarError() {
    const titulo = document.querySelector("#post-title");
    const contenido = document.querySelector("#post-detail .post-description p");

    if (titulo) {
        titulo.textContent = "Publicación no encontrada";
    }

    if (contenido) {
        contenido.textContent = "La publicación que buscas no existe.";
    }
}
