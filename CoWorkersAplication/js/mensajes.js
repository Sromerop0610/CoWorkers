import {
    obtenerTodos,
    obtenerPorId,
    crear,
    actualizarParcial
} from "./almacen.js";
import { formatearFecha } from "./ui.js";
import { obtenerUsuarioActivo } from "./estado.js";

// Mensajería privada. Colección «mensajes» de la API:
// { id, remitenteId, destinatarioId, contenido, fecha, leido }.
// La ruta #/mensajes abre la conversación más reciente y
// #/mensajes/:usuarioId abre la de esa persona.

let inicializado = false;
let destinoActualId = null;
let filtroConversaciones = "todos";
let conversacionesCache = [];
let totalNoLeidos = 0;

function nombreMostrar(usuario) {
    return usuario?.nombre || usuario?.username || "Usuario";
}

function horaFecha(fecha) {
    const fechaReal = new Date(fecha);

    if (Number.isNaN(fechaReal.getTime())) {
        return "";
    }

    return fechaReal.toLocaleTimeString("es-ES", {
        hour: "2-digit",
        minute: "2-digit"
    });
}

function fechaCorta(fecha) {
    const fechaReal = new Date(fecha);

    if (Number.isNaN(fechaReal.getTime())) {
        return "";
    }

    const hoy = new Date();
    const ayer = new Date();
    ayer.setDate(hoy.getDate() - 1);

    const mismoDia = (a, b) =>
        a.getFullYear() === b.getFullYear() &&
        a.getMonth() === b.getMonth() &&
        a.getDate() === b.getDate();

    if (mismoDia(fechaReal, hoy)) {
        return horaFecha(fecha);
    }

    if (mismoDia(fechaReal, ayer)) {
        return "Ayer";
    }

    return formatearFecha(fecha);
}

export function inicializarMensajes() {
    if (inicializado) {
        return;
    }
    inicializado = true;

    document.querySelector("#new-conversation-button")
        ?.addEventListener("click", evento => {
            const selector = document.querySelector("#user-picker");
            selector.hidden = !selector.hidden;
            evento.currentTarget.setAttribute(
                "aria-expanded",
                String(!selector.hidden)
            );
        });

    document.querySelector("#filter-all-chats")
        ?.addEventListener("click", () => fijarFiltro("todos"));

    document.querySelector("#filter-unread-chats")
        ?.addEventListener("click", () => fijarFiltro("no-leidos"));

    document.querySelector("#conversation-search")
        ?.addEventListener("input", renderizarListaConversaciones);

    document.querySelector("#conversation-search-form")
        ?.addEventListener("submit", evento => {
            evento.preventDefault();
            renderizarListaConversaciones();
        });

    const campoMensaje = document.querySelector("#message-text");
    campoMensaje?.addEventListener("keydown", evento => {
        if (evento.key === "Enter" && !evento.shiftKey) {
            evento.preventDefault();
            document.querySelector("#message-form")?.requestSubmit();
        }
    });

    document.querySelector("#message-form")
        ?.addEventListener("submit", async evento => {
            evento.preventDefault();
            await enviarMensajeActual();
        });
}

function fijarFiltro(filtro) {
    filtroConversaciones = filtro;

    document.querySelector("#filter-all-chats")
        ?.setAttribute("aria-pressed", String(filtro === "todos"));
    document.querySelector("#filter-unread-chats")
        ?.setAttribute("aria-pressed", String(filtro === "no-leidos"));

    renderizarListaConversaciones();
}

export async function cargarMensajes(destinoId = null) {
    inicializarMensajes();

    const sesion = obtenerUsuarioActivo();
    if (!sesion) {
        return;
    }

    const lista = document.querySelector("#conversation-list");
    lista.replaceChildren();
    const estadoLista = document.createElement("li");
    estadoLista.textContent = "Cargando conversaciones…";
    lista.appendChild(estadoLista);

    try {
        const [usuarios, mensajes, proyectos] = await Promise.all([
            obtenerTodos("usuarios"),
            obtenerTodos("mensajes"),
            obtenerTodos("proyectos")
        ]);

        const usuariosPorId = new Map(usuarios.map(u => [String(u.id), u]));
        const otrosUsuarios = usuarios.filter(
            u => String(u.id) !== String(sesion.id)
        );

        const mensajesPropios = mensajes.filter(mensaje =>
            String(mensaje.remitenteId) === String(sesion.id) ||
            String(mensaje.destinatarioId) === String(sesion.id)
        );

        // Al abrir una conversación, sus mensajes entrantes quedan leídos.
        const destinoPedido = destinoId
            ? mensajesPropios.filter(mensaje =>
                String(mensaje.remitenteId) === String(destinoId) ||
                String(mensaje.destinatarioId) === String(destinoId))
            : [];

        await Promise.all(destinoPedido
            .filter(mensaje =>
                String(mensaje.destinatarioId) === String(sesion.id) &&
                mensaje.leido === false)
            .map(async mensaje => {
                try {
                    await actualizarParcial("mensajes", mensaje.id, { leido: true });
                    mensaje.leido = true;
                } catch (error) {
                    console.error("No se pudo marcar el mensaje como leído:", error);
                }
            }));

        // Agrupar por la otra persona.
        const conversacionesPorUsuario = new Map();

        mensajesPropios.forEach(mensaje => {
            const otroId = String(mensaje.remitenteId) === String(sesion.id)
                ? String(mensaje.destinatarioId)
                : String(mensaje.remitenteId);

            if (!conversacionesPorUsuario.has(otroId)) {
                conversacionesPorUsuario.set(otroId, {
                    usuarioId: otroId,
                    mensajes: [],
                    ultimoMensaje: null,
                    noLeidos: 0
                });
            }

            const conversacion = conversacionesPorUsuario.get(otroId);
            conversacion.mensajes.push(mensaje);
        });

        conversacionesCache = [...conversacionesPorUsuario.values()]
            .map(conversacion => {
                const ordenados = [...conversacion.mensajes].sort(
                    (a, b) => new Date(a.fecha) - new Date(b.fecha)
                );
                return {
                    ...conversacion,
                    usuario: usuariosPorId.get(conversacion.usuarioId) || null,
                    mensajes: ordenados,
                    ultimoMensaje: ordenados[ordenados.length - 1] || null,
                    noLeidos: ordenados.filter(mensaje =>
                        String(mensaje.destinatarioId) === String(sesion.id) &&
                        mensaje.leido === false
                    ).length
                };
            })
            .sort((a, b) =>
                new Date(b.ultimoMensaje?.fecha || 0) -
                new Date(a.ultimoMensaje?.fecha || 0));

        totalNoLeidos = conversacionesCache.reduce(
            (total, conversacion) => total + conversacion.noLeidos, 0);

        const usuarioDestino = destinoId
            ? usuariosPorId.get(String(destinoId)) || null
            : null;

        destinoActualId = destinoId
            ? String(destinoId)
            : (conversacionesCache[0]?.usuarioId || null);

        renderizarListaConversaciones();
        renderizarSelectorUsuarios(otrosUsuarios, conversacionesPorUsuario);
        actualizarContadorNoLeidos();

        if (destinoId && !usuarioDestino) {
            mostrarConversacionVacia(
                "Conversación no encontrada",
                "La persona con la que quieres chatear ya no existe."
            );
            return;
        }

        const conversacionActual = conversacionesCache.find(
            conversacion => conversacion.usuarioId === destinoActualId
        );

        mostrarConversacion(
            usuarioDestino || usuariosPorId.get(destinoActualId),
            conversacionActual,
            proyectos
        );
    } catch (error) {
        console.error("No se pudieron cargar las conversaciones:", error);
        lista.replaceChildren();
        const elementoError = document.createElement("li");
        elementoError.textContent =
            "No se pudieron cargar las conversaciones. Comprueba que la API está activa.";
        lista.appendChild(elementoError);
    }
}

function actualizarContadorNoLeidos() {
    const boton = document.querySelector("#filter-unread-chats");
    if (boton) {
        boton.textContent = `No leídos (${totalNoLeidos})`;
    }
}

function renderizarListaConversaciones() {
    if (!inicializado) {
        return;
    }

    const lista = document.querySelector("#conversation-list");
    const sesion = obtenerUsuarioActivo();
    const termino = (
        document.querySelector("#conversation-search")?.value || ""
    ).trim().toLowerCase();

    let visibles = conversacionesCache;

    if (filtroConversaciones === "no-leidos") {
        visibles = visibles.filter(c => c.noLeidos > 0);
    }

    if (termino) {
        visibles = visibles.filter(c => {
            const usuario = c.usuario;
            return nombreMostrar(usuario).toLowerCase().includes(termino) ||
                (usuario?.username || "").toLowerCase().includes(termino);
        });
    }

    lista.replaceChildren();

    if (visibles.length === 0) {
        const elemento = document.createElement("li");
        const parrafo = document.createElement("p");
        parrafo.textContent = conversacionesCache.length === 0
            ? "Todavía no tienes conversaciones. Pulsa «Nueva conversación» para empezar."
            : "No hay conversaciones que coincidan con el filtro.";
        elemento.appendChild(parrafo);
        lista.appendChild(elemento);
        return;
    }

    visibles.forEach(conversacion => {
        const usuario = conversacion.usuario;
        const elemento = document.createElement("li");
        const boton = document.createElement("button");
        boton.type = "button";
        boton.setAttribute("aria-controls", "open-conversation");

        const esActual = String(conversacion.usuarioId) === String(destinoActualId);
        if (esActual) {
            boton.setAttribute("aria-current", "true");
        }

        boton.addEventListener("click", () => {
            location.hash = `#/mensajes/${encodeURIComponent(conversacion.usuarioId)}`;
        });

        const avatar = document.createElement("span");
        avatar.setAttribute("aria-hidden", "true");
        const imagen = document.createElement("img");
        imagen.src = "img/usuarioGenerico.png";
        imagen.alt = "";
        avatar.appendChild(imagen);

        const contenido = document.createElement("span");
        const nombre = document.createElement("span");
        nombre.textContent = nombreMostrar(usuario);

        const tiempo = document.createElement("time");
        tiempo.dateTime = conversacion.ultimoMensaje?.fecha || "";
        tiempo.textContent = fechaCorta(conversacion.ultimoMensaje?.fecha);

        const avance = document.createElement("span");
        const esMio = sesion &&
            String(conversacion.ultimoMensaje?.remitenteId) === String(sesion.id);
        avance.textContent =
            `${esMio ? "Tú: " : ""}${conversacion.ultimoMensaje?.contenido || ""}`;

        contenido.append(nombre, tiempo, avance);
        boton.append(avatar, contenido);

        if (conversacion.noLeidos > 0) {
            const insignia = document.createElement("span");
            insignia.setAttribute("role", "img");
            insignia.setAttribute(
                "aria-label",
                `${conversacion.noLeidos} mensajes sin leer`
            );
            insignia.textContent = conversacion.noLeidos;
            contenido.appendChild(insignia);
        }

        elemento.appendChild(boton);
        lista.appendChild(elemento);
    });
}

function renderizarSelectorUsuarios(otrosUsuarios, conversacionesPorUsuario) {
    const lista = document.querySelector("#user-picker-list");
    lista.replaceChildren();

    const disponibles = otrosUsuarios.filter(usuario =>
        conversacionesPorUsuario.has(String(usuario.id)) ||
        usuario.aparecerDescubrimiento !== false
    );

    if (disponibles.length === 0) {
        const elemento = document.createElement("li");
        elemento.textContent = "No hay más personas con las que chatear todavía.";
        lista.appendChild(elemento);
        return;
    }

    disponibles.forEach(usuario => {
        const elemento = document.createElement("li");
        const enlace = document.createElement("a");
        enlace.href = `#/mensajes/${encodeURIComponent(usuario.id)}`;
        enlace.textContent =
            `${nombreMostrar(usuario)}${usuario.profesion ? ` · ${usuario.profesion}` : ""}`;
        elemento.appendChild(enlace);
        lista.appendChild(elemento);
    });
}

function mostrarConversacionVacia(titulo, texto) {
    destinoActualId = null;

    document.querySelector("#conversation-title").textContent = titulo;
    document.querySelector("#conversation-user-info").textContent = texto;
    document.querySelector("#conversation-profile-link").hidden = true;
    document.querySelector("#related-project-section").hidden = true;

    const tiempoDia = document.querySelector("#conversation-day");
    tiempoDia.textContent = "";
    tiempoDia.removeAttribute("datetime");

    const lista = document.querySelector("#conversation-messages");
    lista.replaceChildren();

    const campo = document.querySelector("#message-text");
    const boton = document.querySelector("#message-form button[type='submit']");
    campo.disabled = true;
    boton.disabled = true;
}

function mostrarConversacion(usuario, conversacion, proyectos) {
    const campo = document.querySelector("#message-text");
    const boton = document.querySelector("#message-form button[type='submit']");
    campo.disabled = false;
    boton.disabled = false;

    if (!usuario) {
        mostrarConversacionVacia(
            "Elige una conversación",
            "Todavía no tienes mensajes. Empieza una nueva conversación."
        );
        return;
    }

    destinoActualId = String(usuario.id);

    document.querySelector("#conversation-title").textContent = nombreMostrar(usuario);
    document.querySelector("#conversation-user-info").textContent =
        usuario.profesion || "Miembro de la comunidad";

    const enlacePerfil = document.querySelector("#conversation-profile-link");
    enlacePerfil.hidden = false;
    enlacePerfil.href = `#/usuario/${encodeURIComponent(usuario.id)}`;

    const mensajes = conversacion?.mensajes || [];

    const tiempoDia = document.querySelector("#conversation-day");
    const ultimo = mensajes[mensajes.length - 1];
    if (ultimo) {
        tiempoDia.dateTime = ultimo.fecha;
        tiempoDia.textContent = fechaCorta(ultimo.fecha);
    } else {
        tiempoDia.textContent = "Todavía no hay mensajes";
        tiempoDia.removeAttribute("datetime");
    }

    // Proyecto relacionado: el proyecto más reciente de la otra persona.
    const proyectoRelacionado = [...proyectos]
        .filter(proyecto => String(proyecto.usuarioId) === String(usuario.id))
        .sort((a, b) => new Date(b.fecha || 0) - new Date(a.fecha || 0))[0];

    const seccionProyecto = document.querySelector("#related-project-section");
    if (proyectoRelacionado) {
        seccionProyecto.hidden = false;
        document.querySelector("#related-project-title").textContent =
            `Proyecto: ${proyectoRelacionado.nombre}`;
        document.querySelector("#related-project-link").href =
            `#/proyecto/${encodeURIComponent(proyectoRelacionado.id)}`;
    } else {
        seccionProyecto.hidden = true;
    }

    const lista = document.querySelector("#conversation-messages");
    lista.replaceChildren();

    if (mensajes.length === 0) {
        const elemento = document.createElement("li");
        const articulo = document.createElement("article");
        const parrafo = document.createElement("p");
        parrafo.textContent =
            `Escribe el primer mensaje para ${nombreMostrar(usuario)}.`;
        articulo.appendChild(parrafo);
        elemento.appendChild(articulo);
        lista.appendChild(elemento);
        return;
    }

    const sesion = obtenerUsuarioActivo();

    mensajes.forEach(mensaje => {
        const esMio = sesion &&
            String(mensaje.remitenteId) === String(sesion.id);

        const elemento = document.createElement("li");
        elemento.classList.add(esMio ? "mensaje-propio" : "mensaje-recibido");

        const articulo = document.createElement("article");
        articulo.setAttribute(
            "aria-label",
            esMio
                ? "Mensaje enviado por ti"
                : `Mensaje recibido de ${nombreMostrar(usuario)}`
        );

        const parrafo = document.createElement("p");
        parrafo.textContent = mensaje.contenido;

        const tiempo = document.createElement("time");
        tiempo.dateTime = mensaje.fecha || "";
        tiempo.textContent = horaFecha(mensaje.fecha);
        articulo.append(parrafo, tiempo);

        if (esMio) {
            const pie = document.createElement("footer");
            const estadoLectura = document.createElement("span");
            estadoLectura.textContent = mensaje.leido === false ? "Enviado" : "Leído";
            pie.append(tiempo, estadoLectura);
            articulo.appendChild(pie);
        } else {
            articulo.appendChild(tiempo);
        }

        elemento.appendChild(articulo);
        lista.appendChild(elemento);
    });
}

async function enviarMensajeActual() {
    const sesion = obtenerUsuarioActivo();
    const campo = document.querySelector("#message-text");
    const estado = document.querySelector("#message-status");

    if (!sesion || !destinoActualId) {
        return;
    }

    const contenido = campo.value.trim();

    if (contenido.length < 1 || contenido.length > 1000) {
        estado.textContent = "El mensaje debe tener entre 1 y 1000 caracteres.";
        campo.focus();
        return;
    }

    estado.textContent = "Enviando…";

    try {
        await crear("mensajes", {
            remitenteId: sesion.id,
            destinatarioId: destinoActualId,
            contenido,
            fecha: new Date().toISOString(),
            leido: false
        });

        campo.value = "";
        estado.textContent = "";
        await cargarMensajes(destinoActualId);
        campo.focus();
    } catch (error) {
        console.error("No se pudo enviar el mensaje:", error);
        estado.textContent = "No se pudo enviar el mensaje. Inténtalo de nuevo.";
    }
}

// Se conserva por si se enlaza desde otros módulos en el futuro.
export async function cargarUsuarioPorId(usuarioId) {
    return obtenerPorId("usuarios", usuarioId);
}
