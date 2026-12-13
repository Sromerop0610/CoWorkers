import {
    obtenerPorId,
    eliminar,
    obtenerTodasLasPublicaciones,
    eliminarPublicacion
} from "./almacen.js";

import { mostrarMensaje } from "./ui.js";

const CLAVE_SESION = "usuarioActivo";

// Obtener el usuario que tiene la sesión iniciada.
export function obtenerUsuarioActivo() {
    const datos = sessionStorage.getItem(CLAVE_SESION);

    if (!datos) {
        return null;
    }

    return JSON.parse(datos);
}

export function actualizarCabecera() {
    const cabecera = document.querySelector(".header");
    const controlOriginal = cabecera?.querySelector(".header-button");

    if (!cabecera || !controlOriginal) return;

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

    const usuarioActivo = obtenerUsuarioActivo();
    if (usuarioActivo) {
        nombreUsuario.textContent = `Hola, ${usuarioActivo.username}`;
        control.textContent = "Cerrar sesión";
        control.setAttribute("aria-label", "Cerrar sesión");
        control.onclick = () => cerrarSesion();
    } else {
        nombreUsuario.textContent = "";
        control.textContent = "Iniciar sesión";
        control.setAttribute("aria-label", "Iniciar sesión");
        control.onclick = () => {
            window.location.href = "login.html";
        };
    }
}

// Comprobar si hay una sesión iniciada.
export function haySesionIniciada() {
    return obtenerUsuarioActivo() !== null;
}

// Cerrar la sesión actual.
export function cerrarSesion() {
    sessionStorage.removeItem(CLAVE_SESION);
    actualizarCabecera();
}

// ------------------------------------
// GESTIÓN DEL PERFIL
// ------------------------------------

const botonEliminar = document.querySelector("#delete-account-button");
actualizarCabecera();

if (botonEliminar) {
    const usuarioActivo = obtenerUsuarioActivo();

    if (!usuarioActivo) {
        window.location.href = "login.html";
    } else {
        let usuario = null;
        let errorUsuario = null;
        try {
            usuario = await obtenerPorId(usuarioActivo.id);
        } catch (error) {
            errorUsuario = error;
            console.error("No se pudo cargar el perfil:", error);
        }

        if (!usuario) {
            if (!errorUsuario || errorUsuario.message.includes("404")) {
                cerrarSesion();
                window.location.href = "login.html";
            } else {
                const estadoPerfil = document.createElement("p");
                estadoPerfil.setAttribute("role", "alert");
                estadoPerfil.textContent = "No se pudo cargar el perfil. Inténtalo más tarde.";
                document.querySelector(".profile-page")?.prepend(estadoPerfil);
            }
        } else {
            const nombreLateral = document.querySelector("#sidebar-username");
            const nombrePerfil = document.querySelector("#profile-username");
            const correoPerfil = document.querySelector("#profile-email");
            const telefonoPerfil = document.querySelector("#profile-phone");
            const correoDetalle = document.querySelector("#profile-email-detail");
            const telefonoDetalle = document.querySelector("#profile-phone-detail");
            const fechaNacimiento = document.querySelector("#profile-birthdate");

            function mostrarDatos() {
                const telefono = usuario.phone
                    ? `${usuario.phonePrefix || ""} ${usuario.phone}`
                    : "No indicado";

                nombreLateral.textContent = usuario.username;
                nombrePerfil.textContent = usuario.username;
                correoPerfil.textContent = usuario.email;
                telefonoPerfil.textContent = telefono;
                correoDetalle.textContent = usuario.email;
                telefonoDetalle.textContent = telefono;
                fechaNacimiento.textContent = usuario.birthdate;
            }

            mostrarDatos();

            // ------------------------------------
            // MOSTRAR Y GESTIONAR PUBLICACIONES
            // ------------------------------------

            const contenedorPublicaciones = document.querySelector("#user-publications");
            const mensajeSinPublicaciones = document.querySelector("#no-publications-message");

            async function mostrarPublicaciones() {
                contenedorPublicaciones.replaceChildren();
                mostrarMensaje("Cargando publicaciones...", contenedorPublicaciones);
                const publicaciones = await obtenerTodasLasPublicaciones();

                const publicacionesUsuario = publicaciones.filter(
                    publicacion => publicacion.usuarioId === usuario.id
                );

                contenedorPublicaciones.replaceChildren();

                if (publicacionesUsuario.length === 0) {
                    mensajeSinPublicaciones.hidden = false;
                    contenedorPublicaciones.appendChild(mensajeSinPublicaciones);
                    return;
                }

                mensajeSinPublicaciones.hidden = true;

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

                    // Botón para editar.
                    const botonEditar = document.createElement("button");
                    botonEditar.type = "button";
                    botonEditar.textContent = "Editar";

                    botonEditar.addEventListener("click", () => {
                        const sesionActual = obtenerUsuarioActivo();

                        if (!sesionActual || sesionActual.id !== usuario.id) {
                            cerrarSesion();
                            window.location.href = "login.html";
                            return;
                        }

                        window.location.href =
                            `newPost.html?id=${encodeURIComponent(publicacion.id)}`;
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
                            window.location.href = "login.html";
                            return;
                        }

                        const estadoEliminacion = document.createElement("p");
                        estadoEliminacion.setAttribute("role", "status");
                        estadoEliminacion.textContent = "Eliminando publicación...";
                        acciones.appendChild(estadoEliminacion);

                        let eliminada = false;
                        try {
                            const publicaciones = await obtenerTodasLasPublicaciones();
                            const publicacionActual = publicaciones.find(
                                elemento => elemento.id === publicacion.id
                            );
                            if (!publicacionActual || publicacionActual.usuarioId !== usuario.id) {
                                estadoEliminacion.textContent = "No puedes eliminar esta publicación.";
                                return;
                            }
                            await eliminarPublicacion(publicacion.id);
                            eliminada = true;
                            await mostrarPublicaciones();
                        } catch (error) {
                            console.error("No se pudo eliminar la publicación:", error);
                            if (estadoEliminacion.isConnected) {
                                estadoEliminacion.textContent = "No se pudo eliminar. Inténtalo de nuevo.";
                            } else {
                                contenedorPublicaciones.replaceChildren();
                                mostrarMensaje(
                                    eliminada
                                        ? "Se eliminó, pero no se pudo actualizar la lista."
                                        : "No se pudo cargar la lista. Inténtalo de nuevo.",
                                    contenedorPublicaciones,
                                    "alert"
                                );
                            }
                        }
                    });

                    const acciones = document.createElement("footer");
                    acciones.classList.add("publication-actions");
                    acciones.append(botonEditar, botonBorrar);

                    tarjeta.append(encabezado, contenido, acciones);
                    contenedorPublicaciones.appendChild(tarjeta);
                });
            }

            if (contenedorPublicaciones && mensajeSinPublicaciones) {
                mostrarPublicaciones().catch(error => {
                    console.error("No se pudieron cargar las publicaciones:", error);
                    contenedorPublicaciones.replaceChildren();
                    mostrarMensaje(
                        "No se pudieron cargar tus publicaciones. Inténtalo de nuevo.",
                        contenedorPublicaciones,
                        "alert"
                    );
                });
            }

            // ------------------------------------
            // ELIMINAR CUENTA
            // ------------------------------------

            botonEliminar.addEventListener("click", async () => {
                const confirmar = window.confirm(
                    "¿Estás seguro de que quieres eliminar tu cuenta? Esta acción no se puede deshacer."
                );

                if (!confirmar) {
                    return;
                }

                const estadoCuenta = document.querySelector("#account-status");
                estadoCuenta.textContent = "Eliminando cuenta...";
                try {
                    await eliminar(usuario.id);
                    cerrarSesion();
                    window.location.href = "login.html";
                } catch (error) {
                    console.error("No se pudo eliminar la cuenta:", error);
                    estadoCuenta.textContent = "No se pudo eliminar la cuenta. Inténtalo de nuevo.";
                }
            });
        }
    }
}
