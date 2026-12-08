const API_URL = "http://localhost:3000";

async function solicitar(ruta, opciones = {}) {
    const respuesta = await fetch(`${API_URL}${ruta}`, {
        headers: {
            "Content-Type": "application/json",
            ...opciones.headers
        },
        ...opciones
    });

    if (!respuesta.ok) {
        const detalle = await respuesta.text();
        throw new Error(
            `Error ${respuesta.status} en la API: ${detalle || respuesta.statusText}`
        );
    }

    if (respuesta.status === 204) {
        return null;
    }

    return respuesta.json();
}

async function obtenerColeccion(coleccion) {
    return solicitar(`/${coleccion}`);
}

async function obtenerElemento(coleccion, id) {
    const respuesta = await fetch(
        `${API_URL}/${coleccion}/${encodeURIComponent(id)}`
    );

    if (respuesta.status === 404) {
        return null;
    }

    if (!respuesta.ok) {
        throw new Error(`Error ${respuesta.status} al consultar ${coleccion}.`);
    }

    return respuesta.json();
}

async function crearElemento(coleccion, dato) {
    const datosSinId = { ...dato };
    delete datosSinId.id;

    return solicitar(`/${coleccion}`, {
        method: "POST",
        body: JSON.stringify(datosSinId)
    });
}

async function actualizarElemento(coleccion, id, nuevosDatos) {
    const datosSinId = { ...nuevosDatos };
    delete datosSinId.id;

    const respuesta = await fetch(
        `${API_URL}/${coleccion}/${encodeURIComponent(id)}`,
        {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(datosSinId)
        }
    );

    if (respuesta.status === 404) {
        return null;
    }

    if (!respuesta.ok) {
        throw new Error(`Error ${respuesta.status} al actualizar ${coleccion}.`);
    }

    return respuesta.json();
}

async function eliminarElemento(coleccion, id) {
    const respuesta = await fetch(
        `${API_URL}/${coleccion}/${encodeURIComponent(id)}`,
        { method: "DELETE" }
    );

    if (respuesta.status === 404) {
        return false;
    }

    if (!respuesta.ok) {
        throw new Error(`Error ${respuesta.status} al eliminar de ${coleccion}.`);
    }

    return true;
}

// Usuarios
export function obtenerTodos() {
    return obtenerColeccion("usuarios");
}

export function obtenerPorId(id) {
    return obtenerElemento("usuarios", id);
}

export function crear(dato) {
    return crearElemento("usuarios", dato);
}

export function actualizar(id, nuevosDatos) {
    return actualizarElemento("usuarios", id, nuevosDatos);
}

export function eliminar(id) {
    return eliminarElemento("usuarios", id);
}

// Publicaciones
export function obtenerTodasLasPublicaciones() {
    return obtenerColeccion("publicaciones");
}

export function obtenerPublicacionPorId(id) {
    return obtenerElemento("publicaciones", id);
}

export function crearPublicacion(dato) {
    return crearElemento("publicaciones", dato);
}

export function actualizarPublicacion(id, nuevosDatos) {
    return actualizarElemento("publicaciones", id, nuevosDatos);
}

export function eliminarPublicacion(id) {
    return eliminarElemento("publicaciones", id);
}

// Mensajes
export function obtenerMensajes() {
    return obtenerColeccion("mensajes");
}

export function obtenerMensajePorId(id) {
    return obtenerElemento("mensajes", id);
}

export function crearMensaje(dato) {
    return crearElemento("mensajes", dato);
}

export function actualizarMensaje(id, nuevosDatos) {
    return actualizarElemento("mensajes", id, nuevosDatos);
}

export function eliminarMensaje(id) {
    return eliminarElemento("mensajes", id);
}
