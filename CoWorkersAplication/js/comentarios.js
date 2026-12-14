import {
    obtenerTodos,
    crear,
    eliminar
} from "./almacen.js";
import { formatearFecha } from "./ui.js";
import {
    obtenerUsuarioActivo,
    guardarDestinoTrasLogin,
    obtenerRutaActual
} from "./estado.js";

// Comentarios de la publicación en detalle (#/publicacion/:id).
// Colección «comentarios» de la API: { id, publicacionId, usuarioId, contenido, fecha }.

let inicializado = false;
let publicacionIdActual = null;

export function inicializarComentarios() {
    if (inicializado) {
        return;
    }
    inicializado = true;

    const formulario = document.querySelector("#comment-form");

    formulario?.addEventListener("submit", async evento => {
        evento.preventDefault();

        const usuarioActivo = obtenerUsuarioActivo();
        const campo = document.querySelector("#comment-text");
        const estado = document.querySelector("#comment-status");

        if (!usuarioActivo || !publicacionIdActual) {
            return;
        }

        const contenido = campo.value.trim();

        if (contenido.length < 1 || contenido.length > 500) {
            estado.textContent = "El comentario debe tener entre 1 y 500 caracteres.";
            campo.focus();
            return;
        }

        estado.textContent = "Publicando comentario…";

        try {
            await crear("comentarios", {
                publicacionId: publicacionIdActual,
                usuarioId: usuarioActivo.id,
                contenido,
                fecha: new Date().toISOString()
            });

            campo.value = "";
            estado.textContent = "";
            await cargarComentarios(publicacionIdActual);
        } catch (error) {
            console.error("No se pudo publicar el comentario:", error);
            estado.textContent =
                "No se pudo publicar el comentario. Inténtalo de nuevo.";
        }
    });
}

export async function cargarComentarios(publicacionId) {
    inicializarComentarios();
    publicacionIdActual = publicacionId;

    actualizarZonaComentarioSegunSesion();

    const lista = document.querySelector("#comments-list");
    const titulo = document.querySelector("#comments-title");
    const estado = document.querySelector("#comments-status");

    if (!lista) {
        return;
    }

    lista.replaceChildren();
    estado.textContent = "Cargando comentarios…";

    try {
        const [todosComentarios, usuarios] = await Promise.all([
            obtenerTodos("comentarios"),
            obtenerTodos("usuarios")
        ]);
        const comentarios = todosComentarios.filter(
            comentario => String(comentario.publicacionId) === String(publicacionId)
        );

        const ordenados = [...comentarios].sort(
            (a, b) => new Date(a.fecha) - new Date(b.fecha)
        );

        lista.replaceChildren();
        estado.textContent = "";

        titulo.textContent =
            `Comentarios (${ordenados.length})`;

        if (ordenados.length === 0) {
            estado.textContent = "Todavía no hay comentarios. ¡Sé la primera persona en comentar!";
            return;
        }

        ordenados.forEach(comentario => {
            const autor = usuarios.find(u => u.id === comentario.usuarioId);
            lista.appendChild(crearArticuloComentario(comentario, autor));
        });
    } catch (error) {
        console.error("No se pudieron cargar los comentarios:", error);
        lista.replaceChildren();
        estado.textContent =
            "No se pudieron cargar los comentarios. Inténtalo de nuevo.";
    }
}

function crearArticuloComentario(comentario, autor) {
    const articulo = document.createElement("article");
    articulo.classList.add("comment");

    const encabezado = document.createElement("header");
    encabezado.classList.add("comment-user");

    const imagenContenedor = document.createElement("span");
    imagenContenedor.classList.add("user-image");
    const imagen = document.createElement("img");
    imagen.src = "img/usuarioGenerico.png";
    imagen.alt = "";
    imagenContenedor.appendChild(imagen);

    const nombre = document.createElement(autor ? "a" : "p");
    nombre.textContent = autor?.nombre || autor?.username || "Usuario";
    if (autor) {
        nombre.href = `#/usuario/${encodeURIComponent(autor.id)}`;
    }

    const tiempo = document.createElement("time");
    tiempo.dateTime = comentario.fecha || "";
    tiempo.textContent = formatearFecha(comentario.fecha);

    encabezado.append(imagenContenedor, nombre, tiempo);

    const texto = document.createElement("p");
    texto.classList.add("comment-text");
    texto.textContent = comentario.contenido;

    articulo.append(encabezado, texto);

    const sesion = obtenerUsuarioActivo();
    if (sesion && autor && sesion.id === autor.id) {
        const pie = document.createElement("footer");
        pie.classList.add("comment-actions");

        const botonEliminar = document.createElement("button");
        botonEliminar.type = "button";
        botonEliminar.textContent = "Eliminar comentario";
        botonEliminar.addEventListener("click", async () => {
            const confirmar = window.confirm(
                "¿Seguro que quieres eliminar este comentario?"
            );
            if (!confirmar) {
                return;
            }

            botonEliminar.disabled = true;
            try {
                await eliminar("comentarios", comentario.id);
                await cargarComentarios(publicacionIdActual);
            } catch (error) {
                console.error("No se pudo eliminar el comentario:", error);
                botonEliminar.disabled = false;
                window.alert("No se pudo eliminar el comentario.");
            }
        });

        pie.appendChild(botonEliminar);
        articulo.appendChild(pie);
    }

    return articulo;
}

function actualizarZonaComentarioSegunSesion() {
    const pie = document.querySelector(".comment-form-footer p");
    const campo = document.querySelector("#comment-text");
    const boton = document.querySelector("#comment-form button[type='submit']");
    const sesion = obtenerUsuarioActivo();

    if (!pie || !campo || !boton) {
        return;
    }

    campo.disabled = false;
    boton.disabled = false;

    if (sesion) {
        pie.replaceChildren(document.createTextNode(`Comentando como ${sesion.username}`));
        return;
    }

    // Sin sesión se puede leer, pero para comentar hay que iniciar sesión.
    const rutaActual = obtenerRutaActual();
    guardarDestinoTrasLogin(rutaActual?.rutaCompleta || "/");

    const enlace = document.createElement("a");
    enlace.href =
        `#/login?next=${encodeURIComponent(rutaActual?.rutaCompleta || "/")}`;
    enlace.textContent = "Inicia sesión para comentar";

    pie.replaceChildren(enlace);
    campo.disabled = true;
    boton.disabled = true;
    campo.placeholder = "Inicia sesión para escribir un comentario…";
}
