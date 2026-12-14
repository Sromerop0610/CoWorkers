import { actualizarParcial } from "./almacen.js";
import {
    haySesionIniciada,
    estaGustada,
    marcarGustada,
    guardarDestinoTrasLogin,
    obtenerRutaActual
} from "./estado.js";

// Los botones de me gusta se crean al pintar cada vista (feed, detalle,
// perfil…), así que en lugar de enlazarlos uno a uno se delega el clic
// en el documento: cualquier botón con data-like-id se comporta igual.

let inicializado = false;

export function inicializarInteracciones() {
    if (inicializado) {
        return;
    }
    inicializado = true;

    document.addEventListener("click", evento => {
        const boton = evento.target.closest?.("[data-like-id]");

        if (!boton) {
            return;
        }

        alternarMeGusta(boton);
    });
}

async function alternarMeGusta(boton) {
    const publicacionId = boton.dataset.likeId;

    if (!publicacionId) {
        return;
    }

    // Dar me gusta exige sesión: se pasa por el login guardando el
    // destino para volver a la vista actual al iniciar sesión.
    if (!haySesionIniciada()) {
        const rutaActual = obtenerRutaActual();
        guardarDestinoTrasLogin(rutaActual?.rutaCompleta || "/");
        location.hash =
            `#/login?next=${encodeURIComponent(rutaActual?.rutaCompleta || "/")}`;
        return;
    }

    const gustada = estaGustada(publicacionId);
    const likesActuales = Number(boton.dataset.likes || 0);
    const nuevosLikes = Math.max(0, likesActuales + (gustada ? -1 : 1));

    boton.disabled = true;

    try {
        await actualizarParcial("publicaciones", publicacionId, {
            likes: nuevosLikes
        });
        marcarGustada(publicacionId, !gustada);
        sincronizarBotonesMeGusta(publicacionId, nuevosLikes, !gustada);
    } catch (error) {
        console.error("No se pudo guardar el me gusta:", error);
        window.alert("No se pudo guardar tu me gusta. Inténtalo de nuevo.");
    } finally {
        boton.disabled = false;
    }
}

function sincronizarBotonesMeGusta(publicacionId, likes, gustada) {
    document
        .querySelectorAll(`[data-like-id="${CSS.escape(String(publicacionId))}"]`)
        .forEach(boton => {
            boton.dataset.likes = likes;
            boton.setAttribute("aria-pressed", gustada ? "true" : "false");
            boton.setAttribute("aria-label", `Me gusta: ${likes} me gusta`);
            boton.textContent = `${gustada ? "♥" : "♡"} ${likes} Likes`;
        });
}
