import { estaGustada } from "./estado.js";

function buscarUsuario(usuarioId, usuarios) {
    return usuarios.find(usuario => usuario.id === usuarioId);
}

export function formatearFecha(fecha) {
    const fechaNormalizada = fecha || new Date().toISOString();
    return new Date(
        fechaNormalizada.includes("T")
            ? fechaNormalizada
            : `${fechaNormalizada}T00:00:00`
    ).toLocaleDateString("es-ES");
}

function obtenerTitulo(publicacion) {
    return publicacion.titulo || publicacion.title || "Publicación";
}

function obtenerContenido(publicacion) {
    return publicacion.contenido || publicacion.content || "";
}

function obtenerImagen(publicacion) {
    return publicacion.imagen || publicacion.image;
}

function obtenerCategoria(publicacion) {
    return publicacion.categoria || publicacion.category || "";
}

function obtenerFecha(publicacion) {
    return publicacion.fecha || publicacion.fechaCreacion;
}

function obtenerNombre(usuario) {
    return usuario.nombre || usuario.username || "Usuario";
}

function obtenerProfesion(usuario) {
    return usuario.profesion || "Miembro de la comunidad";
}

function crearTarjetaPublicacion(publicacion, usuario) {
    const article = document.createElement("article");
    article.classList.add("post");

    const titulo = document.createElement("h3");
    titulo.textContent = obtenerTitulo(publicacion);

    const header = document.createElement("header");
    header.classList.add("post-user");

    const avatar = document.createElement("span");
    avatar.classList.add("user-image");
    avatar.setAttribute("aria-hidden", "true");

    const imagenAvatar = document.createElement("img");
    imagenAvatar.src = "img/usuarioGenerico.png";
    imagenAvatar.alt = "";
    avatar.appendChild(imagenAvatar);

    const nombre = document.createElement("a");
    nombre.href = `#/usuario/${encodeURIComponent(usuario.id)}`;
    nombre.textContent = obtenerNombre(usuario);

    const profesion = document.createElement("p");
    profesion.textContent = obtenerProfesion(usuario);

    header.append(avatar, nombre, profesion);

    const imagen = document.createElement("figure");
    imagen.classList.add("post-image");

    const imagenPublicacion = obtenerImagen(publicacion);
    const img = document.createElement("img");
    img.src = imagenPublicacion || "img/postVacio.avif";
    img.alt = imagenPublicacion ? obtenerTitulo(publicacion) : "";
    imagen.appendChild(img);

    const descripcion = document.createElement("section");
    descripcion.classList.add("post-description");

    const contenido = document.createElement("p");
    contenido.textContent = obtenerContenido(publicacion);

    const categoria = document.createElement("p");
    categoria.textContent = "Categoría: " + obtenerCategoria(publicacion);

    const fecha = document.createElement("time");
    fecha.textContent = formatearFecha(obtenerFecha(publicacion));
    fecha.dateTime = obtenerFecha(publicacion) || "";

    descripcion.append(contenido, categoria, fecha);

    const footer = document.createElement("footer");
    footer.classList.add("post-actions");

    const likes = document.createElement("button");
    likes.type = "button";
    likes.dataset.likeId = publicacion.id;
    likes.dataset.likes = publicacion.likes || 0;
    likes.setAttribute("aria-pressed", estaGustada(publicacion.id) ? "true" : "false");
    likes.setAttribute("aria-label", `Me gusta: ${publicacion.likes || 0} me gusta`);
    likes.textContent =
        `${estaGustada(publicacion.id) ? "♥" : "♡"} ${publicacion.likes || 0} Likes`;

    const enlace = document.createElement("a");
    enlace.href = "#/publicacion/" + encodeURIComponent(publicacion.id);
    enlace.textContent = "Ver publicación";

    footer.append(likes, enlace);

    article.append(titulo, header, imagen, descripcion, footer);

    return article;
}

export function mostrarMensaje(texto, contenedor, rol = "status") {
    if (!contenedor) {
        return;
    }

    const mensaje = document.createElement("p");
    mensaje.setAttribute("role", rol);
    mensaje.textContent = texto;
    contenedor.appendChild(mensaje);
}

export function mostrarPublicaciones(publicaciones, usuarios) {
    const contenedor = document.querySelector("#posts-container");

    if (!contenedor) {
        return;
    }

    const titulo = contenedor.querySelector("#posts-title");
    contenedor.replaceChildren(titulo);

    let publicacionesMostradas = 0;

    publicaciones.forEach(publicacion => {
        const usuario = buscarUsuario(publicacion.usuarioId, usuarios);

        if (usuario) {
            contenedor.appendChild(crearTarjetaPublicacion(publicacion, usuario));
            publicacionesMostradas++;
        }
    });

    if (publicacionesMostradas === 0) {
        mostrarMensaje("No hay resultados", contenedor);
    }
}

export function mostrarDetallePublicacion(publicacion, usuario) {
    const titulo = document.querySelector("#post-title");
    const nombre = document.querySelector(".post-username");
    const contenido = document.querySelector("#post-detail .post-description p");
    const imagen = document.querySelector("#post-detail .post-image");
    const fecha = document.querySelector("#post-detail .post-time");
    const likes = document.querySelector("#post-detail .post-actions button");

    titulo.textContent = obtenerTitulo(publicacion);
    nombre.textContent = obtenerNombre(usuario) + " · " + obtenerProfesion(usuario);
    if (nombre.tagName === "A") {
        nombre.href = `#/usuario/${encodeURIComponent(usuario.id)}`;
    }
    contenido.textContent = obtenerContenido(publicacion);
    fecha.textContent = formatearFecha(obtenerFecha(publicacion));
    fecha.dateTime = obtenerFecha(publicacion) || "";
    likes.dataset.likeId = publicacion.id;
    likes.dataset.likes = publicacion.likes || 0;
    likes.setAttribute("aria-pressed", estaGustada(publicacion.id) ? "true" : "false");
    likes.setAttribute("aria-label", `Me gusta: ${publicacion.likes || 0} me gusta`);
    likes.textContent =
        `${estaGustada(publicacion.id) ? "♥" : "♡"} ${publicacion.likes || 0} Likes`;

    const imagenPublicacion = obtenerImagen(publicacion);
    const img = document.createElement("img");
    img.src = imagenPublicacion || "img/postVacio.avif";
    img.alt = imagenPublicacion ? obtenerTitulo(publicacion) : "";

    imagen.replaceChildren(img);
    imagen.hidden = false;
}

export function buscarPublicaciones(texto, categoria, orden = "fecha-desc") {
    const parametros = new URLSearchParams();
    const textoBusqueda = texto.trim();

    if (textoBusqueda) {
        parametros.set("q", textoBusqueda);
    }

    if (categoria) {
        parametros.set("categoria", categoria);
    }

    const [campo, direccion] = orden.split("-");
    parametros.set("_sort", campo);
    parametros.set("_order", direccion);

    return parametros;
}

export function pintarEnlaces(contenedor, enlaces) {
    if (!contenedor) {
        return null;
    }

    contenedor.replaceChildren();

    enlaces.forEach(enlace => {
        const link = document.createElement("a");
        link.textContent = enlace.texto;
        link.href = enlace.ruta;
        contenedor.appendChild(link);
    });

    return contenedor;
}
