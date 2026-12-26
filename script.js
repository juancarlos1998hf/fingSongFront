var STORAGE_KEY = "findsong-custom-songs";
var canciones = [];
var selectedSongId = null;


var lyrics = document.getElementById("lyrics");
var input = document.getElementById("buscador");
var btnSolo = document.getElementById("verSolo");
var btnSoloFloating = document.getElementById("verSoloFloating");
var lista = document.getElementById("listaCanciones");
var tituloCancionActual = document.getElementById("tituloCancionActual");
var formNuevaCancion = document.getElementById("formNuevaCancion");
var nombreCancionInput = document.getElementById("nombreCancion");
var contenidoCancionInput = document.getElementById("contenidoCancion");
var limpiarFormularioBtn = document.getElementById("limpiarFormulario");
var mensajeEstado = document.getElementById("mensajeEstado");
var descargarJsonBtn = document.getElementById("descargarJson");

function setOnlyLyrics(enabled) {
    if (enabled) {
        document.body.className = "only-lyrics";
    } else {
        document.body.className = "";
    }

    if (btnSolo) {
        btnSolo.innerHTML = enabled ? "Salir" : "Ver solo";
    }
}

function escapeHtml(str) {
    return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function highlightChords(text) {
    var escaped;
    var chordRegex;

    if (!text) {
        return "";
    }

    escaped = escapeHtml(text);
    chordRegex = /\b([A-G](?:#|b)?(?:m|maj|sus|dim|aug|add)?\d*(?:\/[A-G])?)\b/g;
    return escaped.replace(chordRegex, '<span class="chord">$1</span>');
}

function normalizarContenido(texto) {
    return (texto || "")
        .replace(/\r\n/g, "\n")
        .replace(/\r/g, "\n")
        .replace(/\u00a0/g, " ");
}

function normalizarCancion(cancion) {
    return {
        idSong: Number(cancion.idSong),
        nombre: String(cancion.nombre || "").trim(),
        contenido: normalizarContenido(cancion.contenido || "")
    };
}

function cargarCancionesGuardadas() {
    var guardadas;

    try {
        guardadas = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "[]");
    } catch (error) {
        guardadas = [];
    }

    return guardadas.map(normalizarCancion).filter(function (cancion) {
        return cancion.nombre && cancion.contenido;
    });
}



function obtenerSiguienteId() {
    var maxId = 0;

    canciones.forEach(function (cancion) {
        if (Number(cancion.idSong) > maxId) {
            maxId = Number(cancion.idSong);
        }
    });

    return maxId + 1;
}

function actualizarCatalogo(base) {
    var personalizadas = cargarCancionesGuardadas();
    canciones = base.concat(personalizadas);
}

function mostrarEstado(mensaje, esError) {
    mensajeEstado.textContent = mensaje;
    mensajeEstado.style.color = esError ? "#b42318" : "";
}

function seleccionarCancion(idSong) {
    var cancionSeleccionada = null;

    canciones.forEach(function (cancion) {
        if (String(cancion.idSong) === String(idSong)) {
            cancionSeleccionada = cancion;
        }
    });

    if (!cancionSeleccionada) {
        return;
    }

    selectedSongId = cancionSeleccionada.idSong;
    tituloCancionActual.textContent = cancionSeleccionada.nombre;
    lyrics.innerHTML = highlightChords(cancionSeleccionada.contenido || "");
    mostrarCanciones(filtrarLista(input ? input.value : ""));
}

function mostrarCanciones(listaCanciones) {
    lista.innerHTML = "";

    listaCanciones.forEach(function (cancion) {
        var li = document.createElement("li");
        li.innerHTML = `
            <span>${escapeHtml(cancion.nombre)}</span>
            <span class="material-symbols-outlined espacioSvg">delete</span>
        `;
        if (String(cancion.idSong) === String(selectedSongId)) {
            li.className = "active";
        }
        li.setAttribute("data-id", cancion.idSong);
        li.onclick = function () {
            seleccionarCancion(cancion.idSong);
        };
        li.querySelector(".espacioSvg").addEventListener("click", async (e) => {
            const li = e.target.closest("li");
            const id = li.dataset.id;
            await eliminarCancion(id);
        });

        lista.appendChild(li);
    });
}

function filtrarLista(texto) {
    var query = String(texto || "").toLowerCase();

    return canciones.filter(function (cancion) {
        return cancion.nombre.toLowerCase().indexOf(query) !== -1;
    });
}

function filtrarCanciones() {
    mostrarCanciones(filtrarLista(input.value));
}

function descargarJsonActualizado() {
    var contenido = JSON.stringify(canciones, null, 2);
    var blob = new Blob([contenido], { type: "application/json;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var link = document.createElement("a");

    link.href = url;
    link.download = "songs.updated.json";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}

function procesarNuevaCancion(event) {
    var titulo;
    var contenido;
    var personalizadas;
    var nuevaCancion;

    event.preventDefault();

    titulo = String(nombreCancionInput.value || "").trim();
    contenido = normalizarContenido(contenidoCancionInput.value);

    if (!titulo) {
        mostrarEstado("Escribe el titulo de la cancion.", true);
        nombreCancionInput.focus();
        return;
    }

    if (!contenido.trim()) {
        mostrarEstado("Pega la letra o los acordes antes de guardar.", true);
        contenidoCancionInput.focus();
        return;
    }

    personalizadas = cargarCancionesGuardadas();
    nuevaCancion = {
        idSong: obtenerSiguienteId(),
        nombre: titulo,
        contenido: contenido
    };

    personalizadas.push(nuevaCancion);
    actualizarCatalogo(cancionesBase);
    filtrarCanciones();
    seleccionarCancion(nuevaCancion.idSong);
    formNuevaCancion.reset();
    mostrarEstado("Cancion guardada. Los espacios y saltos de linea quedaron preservados.", false);
}

function leerContenidoArchivo(ruta) {
    return fetch(ruta).then(function (response) {
        if (!response.ok) {
            throw new Error("No se pudo leer " + ruta);
        }

        return response.text();
    });
}



const API_URL = "https://fingsong.onrender.com/songs";

const CACHE_CANCIONES = "mis_canciones";
const EXPIRACION_CANCIONES = 5 * 24 * 60 * 60 * 1000; // 5 días

async function obtenerCanciones() {

    const ahora = Date.now();

    // 1. Buscar información guardada
    const cacheGuardado = localStorage.getItem(CACHE_CANCIONES);

    if (cacheGuardado) {

        const cache = JSON.parse(cacheGuardado);

        // 2. Verificar si todavía está vigente
        if (ahora - cache.fecha < EXPIRACION_CANCIONES) {
            console.log("Canciones obtenidas desde LocalStorage");
            return cache.datos;
        }

        // 3. Si venció, actualizar en segundo plano
        console.log("Caché vencido. Actualizando canciones...");

        actualizarCanciones();

        // Mientras tanto, devolver información anterior
        return cache.datos;
    }

    // 4. Si no existe caché, consultar el servicio
    console.log("Consultando canciones desde API...");

    return await actualizarCanciones();
}


// Función para consultar y guardar
async function actualizarCanciones() {

    try {

        const response = await fetch(API_URL);

        if (!response.ok) {
            throw new Error("Error al obtener las canciones");
        }

        const canciones = await response.json();

        localStorage.setItem(CACHE_CANCIONES, JSON.stringify({
            datos: canciones,
            fecha: Date.now()
        }));

        console.log("Canciones actualizadas en LocalStorage");

        return canciones;

    } catch (error) {
        console.error("Error:", error);
        throw error;
    }
}

document.getElementById("actualizarCanciones")?.addEventListener("click", async () => {

    const boton = document.getElementById("actualizarCanciones");

    try {

        boton.disabled = true;
        boton.textContent = "Actualizando...";

        // Consulta directamente el servicio y reemplaza el caché
        const canciones = await actualizarCanciones();

        // Actualiza la información visual
        mostrarCanciones(canciones);

        boton.textContent = "¡Actualizado!";

    } catch (error) {

        alert("No fue posible actualizar las canciones");

        boton.textContent = "🔄 Actualizar canciones";

    } finally {

        boton.disabled = false;

    }

});


async function guardarCancion() {
    try {
        var nombreCancion =  document.getElementById("nombreCancion").value;
        var contenidoCancion = document.getElementById("contenidoCancion").value;
        const payLoad = [{
            nombre: nombreCancion,
            contenido: contenidoCancion
        }];

        const response = await fetch(`${API_URL}/song`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Accept": "application/json"
            },
            body: JSON.stringify(payLoad)
        });

        if (!response.ok) {
            throw new Error("Error al guardar canción");
        }

        return await response.json();

    } catch (error) {
        console.error("Error:", error);
    }
}
const btnGuardar = document.getElementById("guardarCancion");

if (btnGuardar) {
    btnGuardar.addEventListener("click", guardarCancion);
}

function initCanciones() {
    obtenerCanciones().then(function (catalogo) {
        cancionesBase = catalogo;
        actualizarCatalogo(cancionesBase);
        filtrarCanciones();

        if (canciones.length) {
            seleccionarCancion(canciones[0].idSong);
        }
    }).catch(function () {
        cancionesBase = cancionesFallback.slice();
        actualizarCatalogo(cancionesBase);
        filtrarCanciones();

        if (canciones.length) {
            seleccionarCancion(canciones[0].idSong);
        }

        mostrarEstado("Se uso el catalogo local embebido. Si publicas con servidor, tambien podra leer songs.json.", false);
    });
}

if (btnSolo) {
    btnSolo.onclick = function () {
        var enabled = document.body.className.indexOf("only-lyrics") === -1;
        setOnlyLyrics(enabled);
    };
}

if (btnSoloFloating) {
    btnSoloFloating.onclick = function () {
        setOnlyLyrics(false);
    };
}

if (input) {
    input.onkeyup = filtrarCanciones;
    input.oninput = filtrarCanciones;
}

if (formNuevaCancion) {
    formNuevaCancion.addEventListener("submit", procesarNuevaCancion);
}

if (limpiarFormularioBtn) {
    limpiarFormularioBtn.onclick = function () {
        formNuevaCancion.reset();
        mostrarEstado("", false);
    };
}

if (descargarJsonBtn) {
    descargarJsonBtn.onclick = descargarJsonActualizado;
}

initCanciones();



const eliminarCancion = async (id) => {
    try {
        var a = `${API_URL}/delete/${id}`;
        const response = await fetch(a, {
            method: "DELETE"
        });
        if (!response.ok) {
            throw new Error("Error al eliminar la canción");
        }
        document.querySelector(`li[data-id="${id}"]`)?.remove();
    } catch (error) {
        console.error(error);
    }
};