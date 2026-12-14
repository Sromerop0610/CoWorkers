import { obtenerTodos } from "./almacen.js";
import { obtenerUsuarioActivo } from "./estado.js";

// Paneles de la barra derecha (notificaciones y últimos chats).
// Se recargan al entrar en cualquier vista de la app: son datos derivados
// de la actividad real (comentarios en tus publicaciones y mensajes).

function nombreMostrar(usuario) {
    return usuario?.nombre || usuario?.username || "Usuario";
}

function fechaRelativa(fecha) {
    const fechaReal = new Date(fecha);

    if (Number.isNaN(fechaReal.getTime())) {
        return "";
    }

    const diferencia = Date.now() - fechaReal.getTime();
    const minutos = Math.floor(diferencia / 60000);

    if (minutos < 1) return "Ahora";
    if (minutos < 60) return `Hace ${minutos} min`;

    const horas = Math.floor(minutos / 60);
    if (horas < 24) return `Hace ${horas} h`;

    const dias = Math.floor(horas / 24);
    if (dias === 1) return "Ayer";
    if (dias < 30) return `Hace ${dias} días`;

    return fechaReal.toLocaleDateString("es-ES");
}

function crearElementoNotificacion({ titulo, texto, fecha, enlace }) {
    const elemento = document.createElement("li");
    elemento.classList.add("notification");

    const imagenContenedor = document.createElement("span");
    imagenContenedor.classList.add("notification-image");
    imagenContenedor.setAttribute("aria-hidden", "true");
    const imagen = document.createElement("img");
    imagen.src = "img/usuarioGenerico.png";
    imagen.alt = "";
    imagenContenedor.appendChild(imagen);

    const contenido = document.createElement("article");
    contenido.classList.add("notification-content");

    const encabezado = document.createElement("h3");
    if (enlace) {
        const enlaceTitulo = document.createElement("a");
        enlaceTitulo.href = enlace;
        enlaceTitulo.textContent = titulo;
        encabezado.appendChild(enlaceTitulo);
    } else {
        encabezado.textContent = titulo;
    }

    const parrafo = document.createElement("p");
    parrafo.textContent = texto;

    const tiempo = document.createElement("time");
    tiempo.dateTime = fecha || "";
    tiempo.textContent = fechaRelativa(fecha);

    contenido.append(encabezado, parrafo, tiempo);
    elemento.append(imagenContenedor, contenido);
    return elemento;
}

function crearElementoChat(conversacion, usuariosPorId, sesion) {
    const elemento = document.createElement("li");
    elemento.classList.add("chat");

    const imagenContenedor = document.createElement("span");
    imagenContenedor.classList.add("chat-image");
    imagenContenedor.setAttribute("aria-hidden", "true");
    const imagen = document.createElement("img");
    imagen.src = "img/usuarioGenerico.png";
    imagen.alt = "";
    imagenContenedor.appendChild(imagen);

    const otro = usuariosPorId.get(String(conversacion.usuarioId));
    const contenido = document.createElement("article");
    contenido.classList.add("chat-content");

    const titulo = document.createElement("h3");
    const enlace = document.createElement("a");
    enlace.href = `#/mensajes/${encodeURIComponent(conversacion.usuarioId)}`;
    enlace.textContent = nombreMostrar(otro);
    titulo.appendChild(enlace);

    const parrafo = document.createElement("p");
    const esMio = String(conversacion.ultimoMensaje.remitenteId) === String(sesion.id);
    parrafo.textContent =
        `${esMio ? "Tú: " : ""}${conversacion.ultimoMensaje.contenido}`;

    const tiempo = document.createElement("time");
    tiempo.dateTime = conversacion.ultimoMensaje.fecha || "";
    tiempo.textContent = fechaRelativa(conversacion.ultimoMensaje.fecha);

    contenido.append(titulo, parrafo, tiempo);
    elemento.append(imagenContenedor, contenido);
    return elemento;
}

function crearMensajePanel(texto, enlace = null) {
    const elemento = document.createElement("li");
    const parrafo = document.createElement("p");
    parrafo.textContent = texto;

    if (enlace) {
        const enlaceElemento = document.createElement("a");
        enlaceElemento.href = enlace;
        enlaceElemento.textContent = " Ir allí →";
        parrafo.appendChild(enlaceElemento);
    }

    elemento.appendChild(parrafo);
    return elemento;
}

export async function cargarPanelesLaterales() {
    const listaNotificaciones = document.querySelector("#notifications-list");
    const listaChats = document.querySelector("#sidebar-chats-list");
    const sesion = obtenerUsuarioActivo();

    if (!listaNotificaciones || !listaChats) {
        return;
    }

    if (!sesion) {
        listaNotificaciones.replaceChildren(
            crearMensajePanel("Inicia sesión para ver tus notificaciones.", "#/login")
        );
        listaChats.replaceChildren(
            crearMensajePanel("Inicia sesión para ver tus chats.", "#/login")
        );
        return;
    }

    try {
        const [usuarios, publicaciones, comentarios, mensajes] = await Promise.all([
            obtenerTodos("usuarios"),
            obtenerTodos("publicaciones"),
            obtenerTodos("comentarios"),
            obtenerTodos("mensajes")
        ]);

        const usuariosPorId = new Map(usuarios.map(u => [String(u.id), u]));
        const usuarioActivo = usuariosPorId.get(String(sesion.id));

        // --- Notificaciones ---
        listaNotificaciones.replaceChildren();

        if (usuarioActivo?.notificacionesApp === false) {
            listaNotificaciones.appendChild(
                crearMensajePanel(
                    "Tienes las notificaciones desactivadas en Ajustes.",
                    "#/ajustes"
                )
            );
        } else {
            const publicacionesMias = new Map(
                publicaciones
                    .filter(p => String(p.usuarioId) === String(sesion.id))
                    .map(p => [String(p.id), p])
            );

            const notificaciones = [];

            comentarios.forEach(comentario => {
                const publicacion = publicacionesMias.get(String(comentario.publicacionId));
                if (publicacion && String(comentario.usuarioId) !== String(sesion.id)) {
                    notificaciones.push({
                        titulo: "Nuevo comentario",
                        texto: `${nombreMostrar(usuariosPorId.get(String(comentario.usuarioId)))} ha comentado «${publicacion.title || publicacion.titulo}».`,
                        fecha: comentario.fecha,
                        enlace: `#/publicacion/${encodeURIComponent(publicacion.id)}`
                    });
                }
            });

            mensajes
                .filter(mensaje =>
                    String(mensaje.destinatarioId) === String(sesion.id) &&
                    mensaje.leido === false)
                .forEach(mensaje => {
                    notificaciones.push({
                        titulo: "Mensaje nuevo",
                        texto: `${nombreMostrar(usuariosPorId.get(String(mensaje.remitenteId)))}: ${mensaje.contenido}`,
                        fecha: mensaje.fecha,
                        enlace: `#/mensajes/${encodeURIComponent(mensaje.remitenteId)}`
                    });
                });

            notificaciones.sort((a, b) => new Date(b.fecha) - new Date(a.fecha));

            if (notificaciones.length === 0) {
                listaNotificaciones.appendChild(
                    crearMensajePanel("No tienes notificaciones nuevas.")
                );
            } else {
                notificaciones.slice(0, 5).forEach(notificacion => {
                    listaNotificaciones.appendChild(
                        crearElementoNotificacion(notificacion)
                    );
                });
            }
        }

        // --- Últimos chats ---
        const mensajesMios = mensajes.filter(mensaje =>
            String(mensaje.remitenteId) === String(sesion.id) ||
            String(mensaje.destinatarioId) === String(sesion.id)
        );

        const conversacionesPorUsuario = new Map();
        mensajesMios.forEach(mensaje => {
            const otroId = String(mensaje.remitenteId) === String(sesion.id)
                ? String(mensaje.destinatarioId)
                : String(mensaje.remitenteId);

            const actual = conversacionesPorUsuario.get(otroId);
            if (!actual || new Date(mensaje.fecha) > new Date(actual.fecha)) {
                conversacionesPorUsuario.set(otroId, {
                    usuarioId: otroId,
                    ultimoMensaje: mensaje
                });
            }
        });

        const conversaciones = [...conversacionesPorUsuario.values()]
            .filter(c => usuariosPorId.has(String(c.usuarioId)))
            .sort((a, b) =>
                new Date(b.ultimoMensaje.fecha) - new Date(a.ultimoMensaje.fecha));

        listaChats.replaceChildren();

        if (conversaciones.length === 0) {
            listaChats.appendChild(
                crearMensajePanel("Todavía no tienes conversaciones.", "#/mensajes")
            );
        } else {
            conversaciones.slice(0, 3).forEach(conversacion => {
                listaChats.appendChild(
                    crearElementoChat(conversacion, usuariosPorId, sesion)
                );
            });
        }
    } catch (error) {
        console.error("No se pudieron cargar los paneles laterales:", error);
        listaNotificaciones.replaceChildren(
            crearMensajePanel("No se pudieron cargar tus notificaciones.")
        );
    }
}
