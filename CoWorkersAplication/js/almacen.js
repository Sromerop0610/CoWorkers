const URL_API = "http://localhost:3000";

function urlDeColeccion(coleccion, parametros) {
    const url = new URL(`${URL_API}/${coleccion}`);

    if (parametros) {
        const consulta = parametros instanceof URLSearchParams
            ? parametros
            : new URLSearchParams(parametros);

        consulta.forEach((valor, clave) => url.searchParams.set(clave, valor));
    }

    return url.toString();
}

function comprobarRespuesta(respuesta, operacion, coleccion) {
    if (!respuesta.ok) {
        throw new Error(
            `Error ${respuesta.status} al ${operacion} en ${coleccion}.`
        );
    }
}

// GET: devuelve todos los elementos de una colección.
export async function obtenerTodos(coleccion = "usuarios", parametros) {
    const respuesta = await fetch(urlDeColeccion(coleccion, parametros), {
        method: "GET"
    });

    comprobarRespuesta(respuesta, "consultar", coleccion);
    return respuesta.json();
}

// GET: devuelve un elemento por identificador.
export async function obtenerPorId(coleccion, id) {
    if (id === undefined) {
        id = coleccion;
        coleccion = "usuarios";
    }

    const respuesta = await fetch(
        `${URL_API}/${coleccion}/${encodeURIComponent(id)}`,
        { method: "GET" }
    );

    comprobarRespuesta(respuesta, "consultar", coleccion);
    return respuesta.json();
}

// POST: el servidor genera el identificador.
export async function crear(coleccion, dato) {
    if (dato === undefined) {
        dato = coleccion;
        coleccion = "usuarios";
    }

    const datosSinId = { ...dato };
    delete datosSinId.id;

    const respuesta = await fetch(`${URL_API}/${coleccion}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(datosSinId)
    });

    comprobarRespuesta(respuesta, "crear", coleccion);
    return respuesta.json();
}

// PUT: sustituye el registro completo.
export async function actualizar(coleccion, id, dato) {
    if (dato === undefined) {
        dato = id;
        id = coleccion;
        coleccion = "usuarios";
    }

    const datosCompletos = { ...dato, id };
    const respuesta = await fetch(
        `${URL_API}/${coleccion}/${encodeURIComponent(id)}`,
        {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(datosCompletos)
        }
    );

    comprobarRespuesta(respuesta, "actualizar", coleccion);
    return respuesta.json();
}

// PATCH: modifica solo los campos enviados.
export async function actualizarParcial(coleccion, id, cambios) {
    const datosSinId = { ...cambios };
    delete datosSinId.id;

    const respuesta = await fetch(
        `${URL_API}/${coleccion}/${encodeURIComponent(id)}`,
        {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(datosSinId)
        }
    );

    comprobarRespuesta(respuesta, "actualizar parcialmente", coleccion);
    return respuesta.json();
}

// DELETE: borra un elemento y devuelve el registro eliminado.
export async function eliminar(coleccion, id) {
    if (id === undefined) {
        id = coleccion;
        coleccion = "usuarios";
    }

    const respuesta = await fetch(
        `${URL_API}/${coleccion}/${encodeURIComponent(id)}`,
        { method: "DELETE" }
    );

    comprobarRespuesta(respuesta, "eliminar", coleccion);

    if (respuesta.status === 204) {
        return true;
    }

    await respuesta.json();
    return true;
}

// Adaptadores de compatibilidad para usuarios, publicaciones y mensajes.
export function obtenerTodasLasPublicaciones(parametros) {
    return obtenerTodos("publicaciones", parametros);
}

export function obtenerPublicacionPorId(id) {
    return obtenerPorId("publicaciones", id);
}

export function crearPublicacion(dato) {
    return crear("publicaciones", dato);
}

export function actualizarPublicacion(id, dato) {
    return actualizarParcial("publicaciones", id, dato);
}

export function actualizarPublicacionParcial(id, cambios) {
    return actualizarParcial("publicaciones", id, cambios);
}

export function eliminarPublicacion(id) {
    return eliminar("publicaciones", id);
}

export function obtenerMensajes(parametros) {
    return obtenerTodos("mensajes", parametros);
}

export function obtenerMensajePorId(id) {
    return obtenerPorId("mensajes", id);
}

export function crearMensaje(dato) {
    return crear("mensajes", dato);
}

export function actualizarMensaje(id, dato) {
    return actualizar("mensajes", id, dato);
}

export function actualizarMensajeParcial(id, cambios) {
    return actualizarParcial("mensajes", id, cambios);
}

export function eliminarMensaje(id) {
    return eliminar("mensajes", id);
}
