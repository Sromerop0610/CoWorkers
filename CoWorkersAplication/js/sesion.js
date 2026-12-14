import {
    obtenerPorId,
    obtenerTodos,
    eliminar,
    obtenerTodasLasPublicaciones,
    eliminarPublicacion
} from "./almacen.js";
import { tarjetaProyectoPerfil } from "./proyectos.js";

import { mostrarMensaje } from "./ui.js";
import {
    obtenerUsuarioActivo,
    guardarUsuarioActivo,
    limpiarUsuarioActivo,
    estaGustada
} from "./estado.js";

export { obtenerUsuarioActivo, haySesionIniciada } from "./estado.js";

// Iniciar la sesión en memoria (y en sessionStorage para sobrevivir a F5).
export function iniciarSesion(usuario) {
    guardarUsuarioActivo(usuario);
    actualizarCabecera();
}

export function actualizarCabecera() {
    const cabecera = document.querySelector(".header");
    const controlOriginal = cabecera?.querySelector(".header-button");

    if (!cabecera || !controlOriginal) {
        return;
    }

    let control = controlOriginal;
    if (control.tagName !== "BUTTON") {
        control = document.createElement("button");
        control.className = controlOriginal.className;
        controlOriginal.replaceWith(control);
    }
    control.type = "button";

    let nombreUsuario = cabecera.querySelector("#active-user-name");
    if (!nombreUsuario) {
        nombreUsuario = document.createElement("span");
        nombreUsuario.id = "active-user-name";
        control.before(nombreUsuario);
    }

    const nombreLateral = document.querySelector("#sidebar-username");

    const usuarioActivo = obtenerUsuarioActivo();
    if (usuarioActivo) {
        nombreUsuario.textContent = `Hola, ${usuarioActivo.username}`;
        if (nombreLateral) {
            nombreLateral.textContent = usuarioActivo.username;
        }
        control.textContent = "Cerrar sesión";
        control.setAttribute("aria-label", "Cerrar sesión");
        control.onclick = () => cerrarSesion();
    } else {
        nombreUsuario.textContent = "";
        if (nombreLateral) {
            nombreLateral.textContent = "Usuario";
        }
        control.textContent = "Iniciar sesión";
        control.setAttribute("aria-label", "Iniciar sesión");
        control.onclick = () => {
            location.hash = "#/login";
        };
    }
}

// Elimina la cuenta y todo su contenido (publicaciones, proyectos,
// comentarios y mensajes) antes de borrar el usuario.
export async function eliminarCuentaCompleta(usuarioId) {
    const [publicaciones, proyectos, comentarios, mensajes] = await Promise.all([
        obtenerTodos("publicaciones"),
        obtenerTodos("proyectos"),
        obtenerTodos("comentarios"),
        obtenerTodos("mensajes")
    ]);

    const esMio = elemento =>
        String(elemento.usuarioId ?? elemento.remitenteId) === String(usuarioId) ||
        String(elemento.destinatarioId) === String(usuarioId);

    await Promise.all(publicaciones.filter(esMio).map(p => eliminarPublicacion(p.id)));
    await Promise.all(proyectos.filter(esMio).map(p => eliminar("proyectos", p.id)));
    await Promise.all(comentarios.filter(esMio).map(c => eliminar("comentarios", c.id)));
    await Promise.all(mensajes.filter(esMio).map(m => eliminar("mensajes", m.id)));

    await eliminar("usuarios", usuarioId);
}

// Cerrar la sesión actual. El enrutador escucha este aviso y reenvía
// al login si la vista actual exige sesión.
export function cerrarSesion() {
    limpiarUsuarioActivo();
    actualizarCabecera();
    window.dispatchEvent(new CustomEvent("coworkers:sesion-cerrada"));
}

// ------------------------------------
// GESTIÓN DEL PERFIL
// ------------------------------------

let usuarioPerfil = null;

export async function cargarPerfil() {
    const usuarioActivo = obtenerUsuarioActivo();

    if (!usuarioActivo) {
        location.hash = "#/login?next=%2Fperfil";
        return;
    }

    enlazarBotonEliminarCuenta();

    let errorUsuario = null;
    try {
        usuarioPerfil = await obtenerPorId(usuarioActivo.id);
    } catch (error) {
        usuarioPerfil = null;
        errorUsuario = error;
        console.error("No se pudo cargar el perfil:", error);
    }

    if (!usuarioPerfil) {
        if (!errorUsuario || errorUsuario.message.includes("404")) {
            cerrarSesion();
            return;
        }

        document.querySelector("[data-error-perfil]")?.remove();
        const estadoPerfil = document.createElement("p");
        estadoPerfil.setAttribute("role", "alert");
        estadoPerfil.dataset.errorPerfil = "";
        estadoPerfil.textContent =
            "No se pudo cargar el perfil. Inténtalo de nuevo más tarde.";
        document.querySelector(".profile-page")?.prepend(estadoPerfil);
        return;
    }

    mostrarDatosPerfil(usuarioPerfil);

    const contenedorPublicaciones = document.querySelector("#user-publications");

    let numeroPublicaciones = 0;

    if (contenedorPublicaciones) {
        try {
            numeroPublicaciones = await mostrarPublicacionesPerfil(
                contenedorPublicaciones,
                usuarioPerfil
            );
        } catch (error) {
            console.error("No se pudieron cargar las publicaciones:", error);
            contenedorPublicaciones.replaceChildren();
            mostrarMensaje(
                "No se pudieron cargar tus publicaciones. Inténtalo de nuevo.",
                contenedorPublicaciones
            );
        }
    }

    const numeroProyectos = await cargarProyectosPerfil(usuarioPerfil);

    const enlacePublicaciones = document.querySelector("#profile-publications-link");
    if (enlacePublicaciones) {
        enlacePublicaciones.textContent = `Ver todas (${numeroPublicaciones})`;
    }

    const enlaceProyectos = document.querySelector("#profile-projects-link");
    if (enlaceProyectos) {
        enlaceProyectos.textContent = `Ver todos (${numeroProyectos})`;
    }

    const comunidad = document.querySelector("#profile-community");
    if (comunidad) {
        comunidad.textContent =
            `${numeroPublicaciones} publicaciones · ${numeroProyectos} proyectos`;
    }
}

async function cargarProyectosPerfil(usuario) {
    const lista = document.querySelector("#user-projects");

    if (!lista) {
        return 0;
    }

    try {
        const proyectos = await obtenerTodos("proyectos");
        const propios = proyectos.filter(
            proyecto => String(proyecto.usuarioId) === String(usuario.id)
        );

        lista.replaceChildren();

        if (propios.length === 0) {
            const elemento = document.createElement("li");
            elemento.textContent = "Todavía no tienes proyectos.";
            lista.appendChild(elemento);
            return 0;
        }

        propios.forEach(proyecto => {
            lista.appendChild(tarjetaProyectoPerfil(proyecto));
        });

        return propios.length;
    } catch (error) {
        console.error("No se pudieron cargar tus proyectos:", error);
        lista.replaceChildren();
        const elemento = document.createElement("li");
        elemento.textContent = "No se pudieron cargar tus proyectos.";
        lista.appendChild(elemento);
        return 0;
    }
}

function mostrarDatosPerfil(usuario) {
    const nombreLateral = document.querySelector("#sidebar-username");
    const nombrePerfil = document.querySelector("#profile-username");
    const profesionPerfil = document.querySelector("#profile-profession");
    const correoDetalle = document.querySelector("#profile-email-detail");
    const telefonoDetalle = document.querySelector("#profile-phone-detail");
    const descripcionPerfil = document.querySelector("#profile-description");
    const habilidadesPerfil = document.querySelector("#profile-skills");

    const telefono = usuario.phone
        ? `${usuario.phonePrefix || ""} ${usuario.phone}`
        : "No indicado";

    if (nombreLateral) nombreLateral.textContent = usuario.username;
    if (nombrePerfil) nombrePerfil.textContent = usuario.username;
    if (profesionPerfil) {
        profesionPerfil.textContent =
            usuario.profesion || "Miembro de la comunidad";
    }
    if (correoDetalle) correoDetalle.textContent = usuario.email || "No indicado";
    if (telefonoDetalle) telefonoDetalle.textContent = telefono;

    if (descripcionPerfil) {
        descripcionPerfil.textContent = usuario.descripcion?.trim()
            || "Todavía no has añadido una descripción. Edita tu perfil para añadirla.";
    }

    if (habilidadesPerfil) {
        habilidadesPerfil.replaceChildren();

        const habilidades = Array.isArray(usuario.habilidades)
            ? usuario.habilidades
            : (usuario.habilidades || "").split(",").map(h => h.trim()).filter(Boolean);

        if (habilidades.length === 0) {
            const elemento = document.createElement("li");
            elemento.textContent = "Sin habilidades indicadas todavía.";
            habilidadesPerfil.appendChild(elemento);
        } else {
            habilidades.forEach(habilidad => {
                const elemento = document.createElement("li");
                elemento.textContent = habilidad;
                habilidadesPerfil.appendChild(elemento);
            });
        }
    }
}

function enlazarBotonEliminarCuenta() {
    const botonEliminar = document.querySelector("#delete-account-button");

    if (!botonEliminar || botonEliminar.dataset.enlazado === "true") {
        return;
    }
    botonEliminar.dataset.enlazado = "true";

    botonEliminar.addEventListener("click", async () => {
        if (!usuarioPerfil) {
            return;
        }

        const confirmar = window.confirm(
            "¿Estás seguro de que quieres eliminar tu cuenta? Esta acción no se puede deshacer."
        );

        if (!confirmar) {
            return;
        }

        const estadoCuenta = document.querySelector("#account-status");
        estadoCuenta.textContent = "Eliminando cuenta...";

        try {
            await eliminarCuentaCompleta(usuarioPerfil.id);
            cerrarSesion();
        } catch (error) {
            console.error("No se pudo eliminar la cuenta:", error);
            estadoCuenta.textContent =
                "No se pudo eliminar la cuenta. Inténtalo de nuevo.";
        }
    });
}

async function mostrarPublicacionesPerfil(contenedorPublicaciones, usuario) {
    contenedorPublicaciones.replaceChildren();
    mostrarMensaje("Cargando publicaciones...", contenedorPublicaciones);

    const publicaciones = await obtenerTodasLasPublicaciones();

    const publicacionesUsuario = publicaciones.filter(
        publicacion => publicacion.usuarioId === usuario.id
    );

    contenedorPublicaciones.replaceChildren();

    if (publicacionesUsuario.length === 0) {
        mostrarMensaje("No tienes publicaciones", contenedorPublicaciones);
        return 0;
    }

    publicacionesUsuario.forEach(publicacion => {
        const tarjeta = document.createElement("article");
        tarjeta.classList.add("publication-card");

        const figura = document.createElement("figure");
        figura.classList.add("publication-image");

        const imagenPublicacion = publicacion.image || publicacion.imagen;
        const imagen = document.createElement("img");
        imagen.src = imagenPublicacion || "img/postVacio.avif";
        imagen.alt = imagenPublicacion
            ? (publicacion.title || publicacion.titulo || "Publicación")
            : "";

        figura.appendChild(imagen);
        tarjeta.appendChild(figura);

        const encabezado = document.createElement("header");
        encabezado.classList.add("publication-content");

        const titulo = document.createElement("h3");
        titulo.textContent = publicacion.title || publicacion.titulo;

        const meta = document.createElement("p");
        meta.classList.add("publication-meta");

        const fecha = new Date(publicacion.fechaCreacion || publicacion.fecha);
        meta.textContent =
            `${publicacion.category || publicacion.categoria} · ${fecha.toLocaleDateString("es-ES")}`;

        encabezado.append(titulo, meta);

        const contenido = document.createElement("p");
        contenido.textContent = publicacion.content || publicacion.contenido;

        const acciones = document.createElement("footer");
        acciones.classList.add("publication-actions");

        // Botón para editar: navega a la ruta de edición sin recargar.
        const botonEditar = document.createElement("button");
        botonEditar.type = "button";
        botonEditar.textContent = "Editar";

        botonEditar.addEventListener("click", () => {
            const sesionActual = obtenerUsuarioActivo();

            if (!sesionActual || sesionActual.id !== usuario.id) {
                cerrarSesion();
                return;
            }

            location.hash = `#/publicacion/${encodeURIComponent(publicacion.id)}/editar`;
        });

        // Botón para eliminar.
        const botonBorrar = document.createElement("button");
        botonBorrar.type = "button";
        botonBorrar.textContent = "Eliminar";

        botonBorrar.addEventListener("click", async () => {
            const confirmar = window.confirm(
                "¿Estás seguro de que quieres eliminar esta publicación? Esta acción no se puede deshacer."
            );

            if (!confirmar) {
                return;
            }

            const sesionActual = obtenerUsuarioActivo();

            if (!sesionActual || sesionActual.id !== usuario.id) {
                cerrarSesion();
                return;
            }

            const estadoEliminacion = document.createElement("p");
            estadoEliminacion.setAttribute("role", "status");
            estadoEliminacion.textContent = "Eliminando publicación...";
            acciones.appendChild(estadoEliminacion);

            let eliminada = false;
            try {
                const publicacionesActuales = await obtenerTodasLasPublicaciones();
                const publicacionActual = publicacionesActuales.find(
                    elemento => elemento.id === publicacion.id
                );

                if (
                    !publicacionActual ||
                    publicacionActual.usuarioId !== usuario.id
                ) {
                    estadoEliminacion.textContent =
                        "No puedes eliminar esta publicación.";
                    return;
                }

                await eliminarPublicacion(publicacion.id);
                eliminada = true;
                const restantes = await mostrarPublicacionesPerfil(
                    contenedorPublicaciones,
                    usuario
                );
                const enlacePublicaciones = document.querySelector(
                    "#profile-publications-link"
                );
                if (enlacePublicaciones) {
                    enlacePublicaciones.textContent = `Ver todas (${restantes})`;
                }
            } catch (error) {
                console.error("No se pudo eliminar la publicación:", error);

                if (estadoEliminacion.isConnected) {
                    estadoEliminacion.textContent =
                        "No se pudo eliminar la publicación. Inténtalo de nuevo.";
                } else {
                    contenedorPublicaciones.replaceChildren();
                    mostrarMensaje(
                        eliminada
                            ? "La publicación se eliminó, pero no se pudo actualizar la lista."
                            : "No se pudo cargar la lista. Inténtalo de nuevo.",
                        contenedorPublicaciones
                    );
                }
            }
        });

        const botonLike = document.createElement("button");
        botonLike.type = "button";
        botonLike.dataset.likeId = publicacion.id;
        botonLike.dataset.likes = publicacion.likes || 0;
        botonLike.setAttribute(
            "aria-pressed",
            estaGustada(publicacion.id) ? "true" : "false"
        );
        botonLike.setAttribute("aria-label", `Me gusta: ${publicacion.likes || 0} me gusta`);
        botonLike.textContent =
            `${estaGustada(publicacion.id) ? "♥" : "♡"} ${publicacion.likes || 0} Likes`;

        const enlaceVer = document.createElement("a");
        enlaceVer.href = `#/publicacion/${encodeURIComponent(publicacion.id)}`;
        enlaceVer.textContent = "Ver publicación";

        acciones.append(botonLike, enlaceVer, botonEditar, botonBorrar);

        tarjeta.append(encabezado, contenido, acciones);
        contenedorPublicaciones.appendChild(tarjeta);
    });

    return publicacionesUsuario.length;
}
