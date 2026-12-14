import {
    obtenerPorId,
    actualizar,
    crearPublicacion
} from "./almacen.js";
import {
    obtenerUsuarioActivo,
    cerrarSesion
} from "./sesion.js";

// Formulario de publicación: crea en #/publicaciones/nueva y edita en
// #/publicacion/:id/editar, según el id que pase prepararFormularioPublicacion().

let publicacionInicializado = false;
let usuarioPublicacion = null;
let publicacionEnEdicion = null;
let modoEdicionPublicacion = false;
let urlImagenPublicacion = null;
const camposPublicacionTocados = new Set();

function validarCampoPublicacion(campo) {
    const valor = campo.value.trim();

    if (campo.required && !valor) {
        return "Este campo es obligatorio.";
    }

    if (valor && campo.minLength > 0 && valor.length < campo.minLength) {
        return `Debe tener al menos ${campo.minLength} caracteres.`;
    }

    if (campo.maxLength > 0 && valor.length > campo.maxLength) {
        return `No puede superar los ${campo.maxLength} caracteres.`;
    }

    return "";
}

function mostrarErrorPublicacion(campo) {
    const mensaje = validarCampoPublicacion(campo);
    const elementoError = document.querySelector(`#${campo.id}-error`);

    if (elementoError) {
        elementoError.textContent = mensaje;
    }

    campo.setAttribute("aria-invalid", mensaje ? "true" : "false");

    return mensaje;
}

function actualizarContadorPublicacion() {
    const contenido = document.querySelector("#publication-content");
    const contador = document.querySelector("#publication-content-counter");

    if (contenido && contador) {
        contador.textContent =
            `${contenido.value.length} / ${contenido.maxLength} caracteres (mínimo ${contenido.minLength})`;
    }
}

function validarImagenPublicacion() {
    const imagen = document.querySelector("#publication-image");
    const elementoError = document.querySelector("#publication-image-error");
    const vistaPrevia = document.querySelector(".image-preview");

    if (!imagen || !elementoError) {
        return "";
    }

    const archivo = imagen.files[0];

    if (urlImagenPublicacion) {
        URL.revokeObjectURL(urlImagenPublicacion);
        urlImagenPublicacion = null;
    }

    if (vistaPrevia) {
        vistaPrevia.hidden = true;
        vistaPrevia.removeAttribute("src");
    }

    if (!archivo) {
        elementoError.textContent = "";
        imagen.setAttribute("aria-invalid", "false");
        return "";
    }

    const formatosPermitidos = ["image/jpeg", "image/png"];

    if (!formatosPermitidos.includes(archivo.type)) {
        const mensaje = "La imagen debe estar en formato JPG o PNG.";
        elementoError.textContent = mensaje;
        imagen.setAttribute("aria-invalid", "true");
        return mensaje;
    }

    const tamanoMaximo = 5 * 1024 * 1024;

    if (archivo.size > tamanoMaximo) {
        const mensaje = "La imagen no puede superar los 5 MB.";
        elementoError.textContent = mensaje;
        imagen.setAttribute("aria-invalid", "true");
        return mensaje;
    }

    urlImagenPublicacion = URL.createObjectURL(archivo);

    if (vistaPrevia) {
        vistaPrevia.src = urlImagenPublicacion;
        vistaPrevia.hidden = false;
    }

    elementoError.textContent = "";
    imagen.setAttribute("aria-invalid", "false");

    return "";
}

function convertirImagenBase64(archivo) {
    return new Promise((resolve, reject) => {
        const lector = new FileReader();
        lector.onload = () => resolve(lector.result);
        lector.onerror = () => reject(lector.error);
        lector.readAsDataURL(archivo);
    });
}

export function inicializarFormularioPublicacion() {
    if (publicacionInicializado) {
        return;
    }
    publicacionInicializado = true;

    const formularioPublicacion = document.querySelector("#publication-form");
    if (!formularioPublicacion) {
        return;
    }

    const titulo = document.querySelector("#publication-title");
    const categoria = document.querySelector("#publication-category");
    const contenido = document.querySelector("#publication-content");
    const imagen = document.querySelector("#publication-image");
    const estadoPublicacion = document.querySelector("#publication-status");
    const botonPublicar = formularioPublicacion.querySelector('button[type="submit"]');
    const visibilidad = formularioPublicacion.querySelector(
        '[name="visibility"], #visibility'
    );

    const camposPublicacion = [titulo, categoria, contenido];

    contenido.addEventListener("input", actualizarContadorPublicacion);

    camposPublicacion.forEach(campo => {
        campo.addEventListener("blur", () => {
            camposPublicacionTocados.add(campo);
            mostrarErrorPublicacion(campo);
        });

        campo.addEventListener("input", () => {
            if (camposPublicacionTocados.has(campo)) {
                mostrarErrorPublicacion(campo);
            }
        });

        campo.addEventListener("change", () => {
            if (camposPublicacionTocados.has(campo)) {
                mostrarErrorPublicacion(campo);
            }
        });
    });

    const vistaPrevia = document.createElement("img");
    vistaPrevia.alt = "Vista previa de la imagen seleccionada";
    vistaPrevia.hidden = true;
    vistaPrevia.classList.add("image-preview");
    imagen.insertAdjacentElement("afterend", vistaPrevia);

    imagen.addEventListener("change", () => {
        validarImagenPublicacion();
    });

    formularioPublicacion.addEventListener("submit", async evento => {
        evento.preventDefault();

        let primerCampoIncorrecto = null;

        camposPublicacion.forEach(campo => {
            camposPublicacionTocados.add(campo);

            const mensaje = mostrarErrorPublicacion(campo);

            if (mensaje && !primerCampoIncorrecto) {
                primerCampoIncorrecto = campo;
            }
        });

        const errorImagen = validarImagenPublicacion();

        if (errorImagen && !primerCampoIncorrecto) {
            primerCampoIncorrecto = imagen;
        }

        if (primerCampoIncorrecto) {
            primerCampoIncorrecto.focus();
            return;
        }

        const sesionActual = obtenerUsuarioActivo();

        if (!sesionActual || !usuarioPublicacion || sesionActual.id !== usuarioPublicacion.id) {
            cerrarSesion();
            return;
        }

        try {
            let imagenBase64 = null;

            if (imagen.files[0]) {
                imagenBase64 = await convertirImagenBase64(imagen.files[0]);
            }

            const datosPublicacion = {
                title: titulo.value.trim(),
                categoria: categoria.value,
                content: contenido.value.trim(),
                visibility: visibilidad ? visibilidad.value : ""
            };

            // MODO EDICIÓN: conserva usuario, fecha e imagen si no hay una nueva.
            if (modoEdicionPublicacion && publicacionEnEdicion) {
                estadoPublicacion.textContent = "Guardando los cambios...";
                botonPublicar.disabled = true;

                await actualizar("publicaciones", publicacionEnEdicion.id, {
                    ...publicacionEnEdicion,
                    ...datosPublicacion,
                    image: imagenBase64 || publicacionEnEdicion.image || null
                });

                estadoPublicacion.textContent = "Cambios guardados correctamente.";
                location.hash = "#/perfil";
                return;
            }

            // MODO CREACIÓN.
            const nuevaPublicacion = {
                usuarioId: usuarioPublicacion.id,
                ...datosPublicacion,
                image: imagenBase64,
                fecha: new Date().toISOString(),
                likes: 0
            };

            estadoPublicacion.textContent = "Guardando publicación...";
            botonPublicar.disabled = true;
            await crearPublicacion(nuevaPublicacion);

            estadoPublicacion.textContent = "Publicación guardada correctamente.";

            formularioPublicacion.reset();
            actualizarContadorPublicacion();
            validarImagenPublicacion();

        } catch (error) {
            console.error("No se pudo guardar la publicación:", error);
            estadoPublicacion.textContent =
                "No se pudo guardar la publicación. Tus datos siguen en el formulario.";
        } finally {
            botonPublicar.disabled = false;
        }
    });
}

// Prepara el formulario según la ruta: #/publicaciones/nueva (crear) o
// #/publicacion/:id/editar (misma vista cargando la publicación).
export async function prepararFormularioPublicacion(idEdicion = null) {
    inicializarFormularioPublicacion();

    const formularioPublicacion = document.querySelector("#publication-form");
    const estadoPublicacion = document.querySelector("#publication-status");
    const botonPublicar = formularioPublicacion?.querySelector('button[type="submit"]');

    if (!formularioPublicacion) {
        return;
    }

    const usuarioActivoPublicacion = obtenerUsuarioActivo();

    let errorUsuarioPublicacion = null;
    usuarioPublicacion = null;

    if (usuarioActivoPublicacion) {
        try {
            usuarioPublicacion = await obtenerPorId("usuarios", usuarioActivoPublicacion.id);
        } catch (error) {
            errorUsuarioPublicacion = error;
            console.error("No se pudo comprobar la sesión:", error);
        }
    }

    if (!usuarioPublicacion) {
        if (errorUsuarioPublicacion && !errorUsuarioPublicacion.message.includes("404")) {
            estadoPublicacion.textContent =
                "No se pudo comprobar tu sesión. Comprueba que la API está activa.";
            botonPublicar.disabled = true;
        } else {
            cerrarSesion();
        }
        return;
    }

    botonPublicar.disabled = false;
    estadoPublicacion.textContent = "";
    camposPublicacionTocados.clear();

    const nombrePublicador = document.querySelector("#publisher-name");
    const textoPublicador = document.querySelector(".publisher-content p");
    if (nombrePublicador) {
        nombrePublicador.textContent = usuarioPublicacion.username;
    }
    if (textoPublicador) {
        textoPublicador.textContent = `Publicando como ${usuarioPublicacion.username}`;
    }

    const tituloPagina = document.querySelector("#page-title");

    if (idEdicion) {
        let publicacion;
        try {
            publicacion = await obtenerPorId("publicaciones", idEdicion);
        } catch (error) {
            console.error("No se pudo cargar la publicación a editar:", error);
            estadoPublicacion.textContent =
                "No se pudo cargar la publicación que quieres editar.";
            botonPublicar.disabled = true;
            return;
        }

        if (publicacion.usuarioId !== usuarioPublicacion.id) {
            estadoPublicacion.textContent =
                "No puedes editar una publicación de otra persona.";
            botonPublicar.disabled = true;
            return;
        }

        publicacionEnEdicion = publicacion;
        modoEdicionPublicacion = true;

        document.querySelector("#publication-title").value =
            publicacion.title || publicacion.titulo || "";
        document.querySelector("#publication-category").value =
            publicacion.categoria || publicacion.category || "";
        document.querySelector("#publication-content").value =
            publicacion.content || publicacion.contenido || "";

        const visibilidad = document.querySelector("#visibility");
        if (visibilidad && publicacion.visibility) {
            visibilidad.value = publicacion.visibility;
        }

        tituloPagina.textContent = "Editar publicación";
        botonPublicar.textContent = "Guardar cambios";
        actualizarContadorPublicacion();
        validarImagenPublicacion();
        return;
    }

    // Alta: si venimos de editar, el formulario se limpia para no
    // reutilizar los datos de la publicación anterior.
    if (modoEdicionPublicacion) {
        formularioPublicacion.reset();
    }

    publicacionEnEdicion = null;
    modoEdicionPublicacion = false;

    tituloPagina.textContent = "Crear publicación";
    botonPublicar.textContent = "Publicar";
    actualizarContadorPublicacion();
    validarImagenPublicacion();
}
