import {
    obtenerTodos,
    obtenerPorId
} from "./almacen.js";
import { formatearFecha, mostrarMensaje } from "./ui.js";
import { tarjetaProyectoPerfil } from "./proyectos.js";
import { obtenerUsuarioActivo } from "./estado.js";

// Perfil público de otra persona (#/usuario/:id).
// Respeta la preferencia «perfilPublico» de Ajustes: si es privada y no
// es tu cuenta, solo se muestra el aviso.

export async function cargarUsuarioPublico(id) {
    const sesion = obtenerUsuarioActivo();

    if (sesion && String(sesion.id) === String(id)) {
        location.hash = "#/perfil";
        return;
    }

    const estado = document.querySelector("#up-status");
    const seccionPrivado = document.querySelector("#up-private");
    const seccionContenido = document.querySelector("#up-content");

    estado.textContent = "Cargando perfil…";
    seccionPrivado.hidden = true;
    seccionContenido.hidden = true;

    let usuario;
    try {
        usuario = await obtenerPorId("usuarios", id);
    } catch (error) {
        console.error("No se pudo cargar el perfil:", error);
        estado.textContent = error.message.includes("404")
            ? "Este usuario ya no existe."
            : "No se pudo cargar el perfil. Comprueba que la API está activa.";
        document.querySelector("#up-username").textContent = "Usuario no encontrado";
        return;
    }

    estado.textContent = "";

    if (usuario.perfilPublico === false) {
        seccionPrivado.hidden = false;
        document.querySelector("#up-private-name").textContent =
            usuario.nombre || usuario.username || "Usuario";
        return;
    }

    seccionContenido.hidden = false;

    document.querySelector("#up-username").textContent =
        usuario.nombre || usuario.username || "Usuario";
    document.querySelector("#up-profession").textContent =
        usuario.profesion || "Miembro de la comunidad";
    document.querySelector("#up-description").textContent =
        usuario.descripcion?.trim() ||
        "Este usuario todavía no ha añadido una descripción.";

    const listaHabilidades = document.querySelector("#up-skills");
    listaHabilidades.replaceChildren();

    const habilidades = Array.isArray(usuario.habilidades)
        ? usuario.habilidades
        : (usuario.habilidades || "").split(",").map(h => h.trim()).filter(Boolean);

    if (habilidades.length === 0) {
        const elemento = document.createElement("li");
        elemento.textContent = "Sin habilidades indicadas todavía.";
        listaHabilidades.appendChild(elemento);
    } else {
        habilidades.forEach(habilidad => {
            const elemento = document.createElement("li");
            elemento.textContent = habilidad;
            listaHabilidades.appendChild(elemento);
        });
    }

    const botonContacto = document.querySelector("#up-contact-link");
    botonContacto.href = `#/mensajes/${encodeURIComponent(usuario.id)}`;

    try {
        const [publicaciones, proyectos] = await Promise.all([
            obtenerTodos("publicaciones"),
            obtenerTodos("proyectos")
        ]);

        const publicacionesUsuario = publicaciones.filter(
            publicacion => String(publicacion.usuarioId) === String(usuario.id)
        );
        const proyectosUsuario = proyectos.filter(
            proyecto => String(proyecto.usuarioId) === String(usuario.id)
        );

        document.querySelector("#up-publications-count").textContent =
            publicacionesUsuario.length;
        document.querySelector("#up-projects-count").textContent =
            proyectosUsuario.length;
        document.querySelector("#up-publications-link").textContent =
            `Ver en el feed (${publicacionesUsuario.length})`;

        renderizarPublicaciones(publicacionesUsuario);
        renderizarProyectos(proyectosUsuario);
    } catch (error) {
        console.error("No se pudieron cargar las publicaciones del usuario:", error);
        mostrarMensaje(
            "No se pudieron cargar sus publicaciones y proyectos.",
            document.querySelector("#up-publications")
        );
    }
}

function renderizarPublicaciones(publicaciones) {
    const contenedor = document.querySelector("#up-publications");
    contenedor.replaceChildren();

    if (publicaciones.length === 0) {
        mostrarMensaje("Todavía no tiene publicaciones.", contenedor);
        return;
    }

    publicaciones.forEach(publicacion => {
        const tarjeta = document.createElement("article");
        tarjeta.classList.add("publication-card");

        const encabezado = document.createElement("header");
        encabezado.classList.add("publication-content");

        const titulo = document.createElement("h3");
        const enlaceTitulo = document.createElement("a");
        enlaceTitulo.href = `#/publicacion/${encodeURIComponent(publicacion.id)}`;
        enlaceTitulo.textContent =
            publicacion.title || publicacion.titulo || "Publicación";
        titulo.appendChild(enlaceTitulo);

        const meta = document.createElement("p");
        meta.classList.add("publication-meta");
        meta.textContent =
            `${publicacion.category || publicacion.categoria || ""} · ${formatearFecha(publicacion.fecha || publicacion.fechaCreacion)}`;

        encabezado.append(titulo, meta);

        const contenido = document.createElement("p");
        contenido.textContent = publicacion.content || publicacion.contenido || "";

        const pie = document.createElement("footer");
        pie.classList.add("publication-actions");
        const enlace = document.createElement("a");
        enlace.href = `#/publicacion/${encodeURIComponent(publicacion.id)}`;
        enlace.textContent = "Ver publicación";
        pie.appendChild(enlace);

        tarjeta.append(encabezado, contenido, pie);
        contenedor.appendChild(tarjeta);
    });
}

function renderizarProyectos(proyectos) {
    const lista = document.querySelector("#up-projects");
    lista.replaceChildren();

    if (proyectos.length === 0) {
        const elemento = document.createElement("li");
        elemento.textContent = "Todavía no tiene proyectos.";
        lista.appendChild(elemento);
        return;
    }

    proyectos.forEach(proyecto => {
        lista.appendChild(tarjetaProyectoPerfil(proyecto));
    });
}
