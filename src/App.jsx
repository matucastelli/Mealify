import { useEffect, useRef, useState } from "react";
import { alNoPoderGuardar, local } from "./lib/almacen.js";
import { leerConocida, leerReceta, obtenerRecetaCacheada, recordarReceta } from "./lib/cacheRecetas.js";
import { armarListaCompras, contarCompras, porcionesEnElPlan, sumarPropios } from "./lib/listaCompras.js";
import { porcionesACocinar } from "./lib/porciones.js";
import { SIN_FILTROS } from "./lib/filtros.js";
import { crearPlanVacio, getPlanes, getVistaPlan, guardarVistaPlan, hayAlgoGuardado, recordarBusqueda } from "./lib/storage.js";
import { claveDeSemana, comidaEnFrase, contarRecetas, describirCantidad, diaDeHoy, diaSiguiente, lugaresDe, MAXIMO_ADELANTE, proximaComida, proponerComida, rangoDeSemana, resumirLugares, siguienteLibre, sumarSemanas, ultimaSemanaConRecetas } from "./lib/semana.js";
import { esSimple, nombreSimple } from "./lib/simples.js";
import { CLAVE_SESION, cuentasPrendidas } from "./lib/supabase.js";
import { borrarCuenta, cerrarSesion, PARAMETRO_VUELTA } from "./lib/cuenta.js";
import { AVISO_CUENTA_CREADA } from "./lib/ingreso.js";
import { enfocarEnPlan, enfocarTitulo } from "./lib/foco.js";
import { descartarPendiente, guardarPendiente, tomarPendiente } from "./lib/pendiente.js";
import { useBusqueda } from "./hooks/useBusqueda.js";
import { useFavoritos } from "./hooks/useFavoritos.js";
import { usePlanSemanal } from "./hooks/usePlanSemanal.js";
import { useSemana } from "./hooks/useSemana.js";
import { useCompras } from "./hooks/useCompras.js";
import { useRecetasDetalle } from "./hooks/useRecetasDetalle.js";
import { useAlergias } from "./hooks/useAlergias.js";
import { usePerfil } from "./hooks/usePerfil.js";
import { useConexion } from "./hooks/useConexion.js";
import { useNavegacion } from "./hooks/useNavegacion.js";
import { useSesion } from "./hooks/useSesion.js";
import { haySinSubir, terminarDeGuardar, useSincronizacion } from "./hooks/useSincronizacion.js";
import Landing from "./components/Landing.jsx";
import EnlacesPie from "./components/EnlacesPie.jsx";
import Header from "./components/Header.jsx";
import Aviso from "./components/Aviso.jsx";
import Cortina from "./components/Cortina.jsx";
import SinConexion from "./components/SinConexion.jsx";
import { adelantarPartes, cargarAparte } from "./components/Aparte.jsx";

const Buscar = cargarAparte(() => import("./components/Buscar.jsx"));
const Favoritos = cargarAparte(() => import("./components/Favoritos.jsx"));
const Planificador = cargarAparte(() => import("./components/Planificador.jsx"));
const ListaCompras = cargarAparte(() => import("./components/ListaCompras.jsx"));
const MiProgreso = cargarAparte(() => import("./components/MiProgreso.jsx"));
const Ejemplo = cargarAparte(() => import("./components/Ejemplo.jsx"));
const InvitacionCuenta = cargarAparte(() => import("./components/InvitacionCuenta.jsx"));
const Bienvenida = cargarAparte(() => import("./components/Bienvenida.jsx"), { esVentana: true });
const ModalReceta = cargarAparte(() => import("./components/ventanas.js"), { nombre: "ModalReceta", esVentana: true });
const ModalAsignar = cargarAparte(() => import("./components/ventanas.js"), { nombre: "ModalAsignar", esVentana: true });
const ModalRepetir = cargarAparte(() => import("./components/ventanas.js"), { nombre: "ModalRepetir", esVentana: true });
const ModalElegirReceta = cargarAparte(() => import("./components/ventanas.js"), { nombre: "ModalElegirReceta", esVentana: true });
const ModalFiltros = cargarAparte(() => import("./components/ventanas.js"), { nombre: "ModalFiltros", esVentana: true });
const ModalSimple = cargarAparte(() => import("./components/ventanas.js"), { nombre: "ModalSimple", esVentana: true });
const ModalCalendario = cargarAparte(() => import("./components/ventanas.js"), { nombre: "ModalCalendario", esVentana: true });
const ModalVaciarPlan = cargarAparte(() => import("./components/ventanas.js"), { nombre: "ModalVaciarPlan", esVentana: true });
const ModalIngreso = cargarAparte(() => import("./components/ventanasCuenta.js"), { nombre: "ModalIngreso", esVentana: true });
const ModalContrasena = cargarAparte(() => import("./components/ventanasCuenta.js"), { nombre: "ModalContrasena", esVentana: true });
const ModalBorrarCuenta = cargarAparte(() => import("./components/ventanasCuenta.js"), { nombre: "ModalBorrarCuenta", esVentana: true });
const ModalMigracion = cargarAparte(() => import("./components/ventanasCuenta.js"), { nombre: "ModalMigracion", esVentana: true });

const vuelveDeGoogle = cuentasPrendidas && new URLSearchParams(window.location.search).has(PARAMETRO_VUELTA);

// Con qué se abre la app: null es la portada. Quien ya la usa la saltea: va al plan si esta semana tiene algo y, si no
// (o al volver de la página de Google), a Buscar. Con las cuentas prendidas y sin sesión, el plan es el de ejemplo
function seccionInicial() {
    if (vuelveDeGoogle) return "buscar";
    if (cuentasPrendidas && local.leer(CLAVE_SESION) == null) return null;
    if (contarRecetas(getPlanes()[claveDeSemana()]) > 0) return "planificador";
    return cuentasPrendidas || hayAlgoGuardado() ? "buscar" : null;
}
const inicio = seccionInicial();
// Si se recargó o se volvió atrás en medio del ingreso, no se retoma nada
if (!vuelveDeGoogle) descartarPendiente();

export default function App() {
    const [recetaDetalle, setRecetaDetalle] = useState(null);
    // { dia, franja, porciones } si la receta se abrió desde el plan, o null
    const [lugarDetalle, setLugarDetalle] = useState(null);
    const [modalRecetaAbierto, setModalRecetaAbierto] = useState(false);
    // Sin sección se ve la portada. `termino` es lo que se buscó
    const { seccion, termino, irA } = useNavegacion({
        inicio,
        receta: modalRecetaAbierto ? recetaDetalle : null,
        onAbrirReceta: abrirRecetaDeEnlace,
        onDejarDeAbrir: dejarDeCargarReceta,
    });
    const mostrarApp = seccion != null;
    const seccionActiva = seccion ?? "buscar";

    // Al cambiar de sección el foco va a su título: si no, los lectores de pantalla no se enteran y el teclado
    // empieza de cero. Al cargar la página no
    const seccionEnfocada = useRef(seccion);
    useEffect(() => {
        if (seccionEnfocada.current === seccion) return;
        seccionEnfocada.current = seccion;
        enfocarTitulo();
    }, [seccion]);

    // Lo demás se baja después de lo que se ve
    useEffect(() => {
        const cuandoPueda = window.requestIdleCallback ?? (funcion => setTimeout(funcion, 1000));
        const alCargar = () => cuandoPueda(adelantarPartes);
        if (document.readyState === "complete") alCargar();
        else window.addEventListener("load", alCargar, { once: true });
        return () => window.removeEventListener("load", alCargar);
    }, []);

    // Lo escrito en el buscador. Con Atrás vuelve lo que se había buscado
    const [textoBusqueda, setTextoBusqueda] = useState(termino);
    useEffect(() => setTextoBusqueda(termino), [termino]);

    // Una comida del plan es siempre { semana, dia, franja }.
    // Comida para la que se busca, si se llegó desde "+ Agregar" del plan, o null. Con `agregada` (el nombre de la
    // receta) ya se eligió, y se pregunta cómo seguir
    const [destinoBusqueda, setDestinoBusqueda] = useState(null);
    // Filtros de Buscar: no se guardan, valen hasta cerrar la app
    const [filtros, setFiltros] = useState(SIN_FILTROS);
    const [filtrosAbiertos, setFiltrosAbiertos] = useState(false);
    // Receta de "Agregar al plan", o null
    const [recetaParaAsignar, setRecetaParaAsignar] = useState(null);
    // La semana que se ve en el plan y en la lista de compras. Al abrir la app, la actual
    const { semana, actual, elegir: elegirSemana } = useSemana();
    // Comida de "Agregar al plan": el día y la comida se recuerdan entre aperturas. `dias` está solo si se eligen varios
    const [seleccionAsignar, setSeleccionAsignar] = useState(() => ({ semana: actual, dia: diaDeHoy(), franja: "almuerzo" }));
    // Día que muestra el planificador en el celular
    const [diaPlan, setDiaPlan] = useState(() => diaDeHoy());
    // En el celular, un día ("dia") o los siete en resumen ("semana"). Se recuerda la que se elige con los botones
    const [vistaPlan, setVistaPlan] = useState(getVistaPlan);
    // { item, origen, destino } mientras está abierto "Mover receta"
    const [movimiento, setMovimiento] = useState(null);
    // { item, semana, dias, franja } mientras está abierto "Repetir receta"
    const [repeticion, setRepeticion] = useState(null);
    // Comida del "+ Agregar" abierto, o null
    const [franjaParaAgregar, setFranjaParaAgregar] = useState(null);
    // Ese "+ Agregar" muestra la lista de cosas simples en lugar de las recetas
    const [eligiendoSimple, setEligiendoSimple] = useState(false);
    // { alVaciar, alDeshacer } mientras está abierta la pregunta de "Vaciar esta semana"
    const [vaciado, setVaciado] = useState(null);
    // { paraCopiar, alCopiar } mientras está abierto el calendario. `paraCopiar`: el mes en que abre
    const [calendario, setCalendario] = useState(null);
    // Error del modal de día y comida (solo hay uno abierto a la vez)
    const [errorAsignar, setErrorAsignar] = useState("");
    const [idCargandoDetalle, setIdCargandoDetalle] = useState(null);
    const ultimoDetalle = useRef(0);
    const [aviso, setAviso] = useState(null);
    const [bienvenidaAbierta, setBienvenidaAbierta] = useState(false);
    // Fase de la cortina naranja entre la portada y la app: "cubriendo", "descubriendo" o null
    const [faseCortina, setFaseCortina] = useState(null);
    // Ventana de la cuenta abierta: "ingreso", "crear" (el ingreso, en crear la cuenta), "contrasena", "borrar" o null
    const [ventanaCuenta, setVentanaCuenta] = useState(null);
    // Lo que se quiso hacer sin cuenta, mientras está abierto el ingreso (ver lib/pendiente.js)
    const [pendiente, setPendiente] = useState(null);
    const cuentaCreada = useRef(false);
    const { estado: estadoSesion, usuario } = useSesion();
    // Con la cuenta abierta lo que se carga igual va a la cuenta
    useEffect(() => alNoPoderGuardar(() => {
        if (estadoSesion !== "conCuenta") setAviso({ texto: "No pudimos guardar en este dispositivo. Lo que cargues se va a perder al cerrar la página.", largo: true });
    }), [estadoSesion]);
    const conRed = useConexion();
    const { migracion, cargada, esperando, elegirPlan } = useSincronizacion({ estado: estadoSesion, usuario }, setAviso);
    // Sin cuenta solo se puede buscar y ver recetas. Mientras se lee la sesión todavía no se sabe
    const sinCuenta = cuentasPrendidas && estadoSesion === "sinCuenta";
    const faltaAvisarVuelta = useRef(vuelveDeGoogle);

    const { favoritos, alternarFavorito, restaurarFavorito } = useFavoritos();
    const { planes, plan, asignar, asignarVarios, eliminar, eliminarVarios, restaurar: restaurarEnPlan, mover, elegirPorciones, reemplazar: reemplazarPlan } = usePlanSemanal(semana);
    const { marcadas, ocultas, faltan, propios, personas, agregar: agregarACompras, quitar: quitarDeCompras, alternarCompra, anotarQueFalta, anotarQueHay, pasar: pasarCompras, mostrar, borrar: borrarCompras, reponer, cambiarPersonas, revisar: revisarCompras, faltaMas, volverATildar } = useCompras(usuario?.id, semana);
    const { perfil, objetivo, pesos, omitido, guardar: guardarPerfil, cargarPeso, borrarPeso, omitir: omitirPerfil } = usePerfil();
    const { alergias, alternar: alternarAlergia, sumar: sumarAlergias } = useAlergias();
    const busqueda = useBusqueda({
        activa: mostrarApp && seccionActiva === "buscar",
        termino,
        filtros,
        alergias,
        franja: destinoBusqueda?.franja ?? null,
        alFallarMas: () => setAviso({ texto: "No pudimos cargar más recetas. Probá de nuevo." }),
    });

    const enElPlan = porcionesEnElPlan(plan);
    // Sin cuenta el plan no se ve: no hace falta pedir sus recetas
    const idsPlan = sinCuenta ? [] : [...enElPlan.keys()];
    const { recetas: recetasPlan, fallidas, cargando: cargandoPlan, reintentando, reintentar } = useRecetasDetalle(idsPlan);
    // Para ver el plan alcanza con el nombre, la foto y las calorías: si una falló, se usa lo que ya se sabe.
    // Mientras carga también, pero solo si están las calorías: si no, diría "Sin datos" por un momento
    const favoritoDe = (id) => favoritos.find(fav => String(fav.id) === id);
    const recetasALaVista = new Map(recetasPlan);
    for (const id of idsPlan) {
        const conocida = leerConocida(id);
        if (fallidas.has(id)) recetasALaVista.set(id, conocida ?? favoritoDe(id) ?? null);
        else if (!recetasPlan.has(id) && conocida?.macros) recetasALaVista.set(id, conocida);
    }
    const noDisponibles = idsPlan.filter(id => recetasPlan.get(id) === null && !fallidas.has(id)).length;
    const ingredientes = armarListaCompras(idsPlan.map(id => recetasPlan.get(id)), [], { enElPlan, personas });
    const lista = sumarPropios({ ingredientes, marcadas, ocultas }, propios);
    // Con alguna receta sin cargar no se sabe cuánto falta comprar
    const cuantoComprar = cargandoPlan || reintentando || fallidas.size > 0 ? null : contarCompras(lista.ingredientes, { ...lista, faltan });
    // Al agregar, mover o repetir se puede elegir otra semana: hacen falta los nombres de lo que ya tiene
    const planDe = (enSemana) => planes[enSemana] ?? crearPlanVacio();
    const semanaElegida = (recetaParaAsignar && seleccionAsignar.semana) ?? movimiento?.destino.semana ?? repeticion?.semana ?? semana;
    useRecetasDetalle(semanaElegida !== semana ? [...porcionesEnElPlan(planDe(semanaElegida)).keys()] : []);
    // Dónde está en el plan la receta abierta: primero, el lugar desde el que se abrió
    const esElLugar = ({ dia, franja }) => dia === lugarDetalle?.dia && franja === lugarDetalle?.franja;
    const lugaresDetalle = sinCuenta || recetaDetalle == null ? [] : lugaresDe(recetaDetalle.id, plan).sort((a, b) => esElLugar(b) - esElLugar(a));

    // Empezó otra semana con la app abierta: si se pasó a ella, se ve el día de hoy
    const semanaActual = useRef(actual);
    useEffect(() => {
        if (semanaActual.current === actual) return;
        semanaActual.current = actual;
        if (semana === actual) setDiaPlan(diaDeHoy());
    }, [actual, semana]);

    // El aviso de lo que ya no alcanza, con su "Deshacer", es de la semana que se veía
    useEffect(() => {
        setAviso(anterior => anterior?.esDeCompras ? anterior.previo ?? null : anterior);
    }, [semana]);

    // Cambiaron las recetas, las porciones o las personas: lo ya comprado puede no alcanzar, y vuelve a pendientes.
    // Con alguna receta sin cargar no se sabe. Si no cambió nada, no hace nada
    useEffect(() => {
        if (sinCuenta || cargandoPlan || reintentando || fallidas.size > 0) return;
        const faltan = revisarCompras(ingredientes);
        if (faltan != null) avisarFaltantes(faltan);
    });

    // La pregunta de cómo seguir es de Buscar y Favoritos: al irse ya no hace falta
    useEffect(() => {
        if (seccionActiva !== "buscar" && seccionActiva !== "favoritos") setDestinoBusqueda(destino => destino?.agregada ? null : destino);
    }, [seccionActiva]);

    // "Ver plan" ya no hace falta si se llegó por otro lado
    useEffect(() => {
        if (seccionActiva === "planificador") setAviso(anterior => anterior?.accion?.esParaIr ? null : anterior);
    }, [seccionActiva]);

    // Cuando ya se sabe si Google dejó la sesión iniciada: avisa y limpia la dirección
    useEffect(() => {
        if (!faltaAvisarVuelta.current || estadoSesion === "cargando") return;
        faltaAvisarVuelta.current = false;
        window.history.replaceState(window.history.state, "", window.location.pathname + window.location.hash);
        setAviso({ texto: estadoSesion === "conCuenta" ? "Ya entraste a tu cuenta" : "No pudimos entrar con Google. Probá de nuevo." });
    }, [estadoSesion]);

    // Con cuentas, al entrar y cuando ya se sabe qué tiene la cuenta se retoma lo que quedó pendiente
    const hayVentana = ventanaCuenta != null || migracion != null || modalRecetaAbierto
        || recetaParaAsignar != null || movimiento != null || repeticion != null || franjaParaAgregar != null || vaciado != null || calendario != null || filtrosAbiertos;
    const puedeSeguir = cargada && mostrarApp && faseCortina == null && !hayVentana && !bienvenidaAbierta && idCargandoDetalle == null;
    useEffect(() => {
        if (!puedeSeguir) return;
        const retomada = tomarPendiente();
        if (retomada?.tipo === "plan") {
            // Si se estaba eligiendo para una comida, va ahí
            pedirAsignar(retomada.receta);
            if (cuentaCreada.current) setAviso({ texto: AVISO_CUENTA_CREADA });
        } else if (retomada) guardarFavoritoPendiente(retomada.receta);
        cuentaCreada.current = false;
    }, [puedeSeguir, usuario]);

    function guardarFavoritoPendiente(receta) {
        const texto = restaurarFavorito(receta)
            ? `Guardamos ${receta.title} en favoritos`
            : `${receta.title} ya estaba en tus favoritos`;
        // Taparía el aviso de la cuenta nueva: van juntos
        setAviso({ texto: cuentaCreada.current ? `${AVISO_CUENTA_CREADA}. ${texto}` : texto });
    }

    // No se llegó a entrar, o la sesión se cerró (quizás desde otra pestaña): no queda nada pendiente
    // ni abierto que necesite la cuenta
    useEffect(() => {
        if (!sinCuenta) return;
        descartarPendiente();
        cuentaCreada.current = false;
        setBienvenidaAbierta(false);
        setRecetaParaAsignar(null);
        setMovimiento(null);
        setRepeticion(null);
        setFranjaParaAgregar(null);
        setVaciado(null);
        setCalendario(null);
        setDestinoBusqueda(null);
        setFiltros(SIN_FILTROS);
        setFiltrosAbiertos(false);
        elegirSemana(actual);
        // Un "Deshacer" de antes escribiría en el dispositivo datos de la cuenta que se cerró
        setAviso(actual => actual?.accion ? null : actual);
    }, [sinCuenta]);

    // Cada búsqueda es una entrada del historial. Buscar otra vez lo que falló lo vuelve a pedir
    function buscar(texto) {
        const nuevo = texto.trim();
        setTextoBusqueda(nuevo);
        if (nuevo === termino && ["error", "sinConexion"].includes(busqueda.estado)) busqueda.reintentar();
        irA("buscar", nuevo);
    }

    // `lugar` es { dia, franja, porciones }, si se abre desde el plan. Devuelve false si no se pudo abrir
    async function abrirDetalleReceta(id, lugar = null) {
        // Si se toca otra receta mientras carga, la respuesta vieja se descarta
        const idPedido = ++ultimoDetalle.current;
        setIdCargandoDetalle(id);
        let receta;
        try {
            // La ventana también puede faltar bajarse. Si no llega, lo dice ella
            [receta] = await Promise.all([obtenerRecetaCacheada(id), ModalReceta.cargar().catch(() => {})]);
        } catch {
            receta = undefined;
        }
        if (idPedido !== ultimoDetalle.current) return false;
        setIdCargandoDetalle(null);

        if (receta === undefined) {
            setAviso({
                texto: "No pudimos cargar la receta.",
                accion: { texto: "Reintentar", onClick: () => abrirDetalleReceta(id, lugar) },
            });
        } else if (receta === null) {
            setAviso({ texto: "No encontramos el detalle de esta receta." });
        } else {
            setRecetaDetalle(receta);
            setLugarDetalle(lugar);
            setModalRecetaAbierto(true);
            return true;
        }
        return false;
    }

    function dejarDeCargarReceta() {
        ultimoDetalle.current++;
        setIdCargandoDetalle(null);
        setAviso(anterior => anterior?.abriendo ? null : anterior);
    }

    // La dirección es la de una receta: se recargó, se abrió un enlace o se volvió con Adelante
    async function abrirRecetaDeEnlace(id) {
        setAviso({ texto: "Abriendo la receta…", abriendo: true });
        const seAbrio = await abrirDetalleReceta(id);
        setAviso(anterior => anterior?.abriendo ? null : anterior);
        return seAbrio;
    }

    // En el celular se abre ese día, aunque se estuviera viendo la semana entera
    function verDia(dia) {
        setDiaPlan(dia);
        setVistaPlan("dia");
    }

    function verSemana(enSemana, dia) {
        elegirSemana(enSemana);
        verDia(dia);
    }

    function volverAEstaSemana() {
        elegirSemana(actual);
        setDiaPlan(diaDeHoy());
    }

    function elegirVistaPlan(vista) {
        setVistaPlan(vista);
        guardarVistaPlan(vista);
    }

    const comoItem = (idReceta) => ({ id: String(idReceta), porciones: 1 });

    // Devuelve false si ya estaba en esa comida
    function guardarEnPlan(item, comida) {
        if (!asignar(item, comida)) return false;
        // Desde otra sección, el plan se abre en ese día
        if (seccionActiva !== "planificador") setDiaPlan(comida.dia);
        volverAMostrarIngredientes(item.id, comida.semana);
        return true;
    }

    function agregarAlPlan(item, comida) {
        if (!guardarEnPlan(item, comida)) return false;
        const donde = comidaEnFrase(comida, actual);
        setAviso({
            texto: esSimple(item.id) ? `Agregamos ${nombreSimple(item)} al ${donde}` : `Agregada al ${donde}`,
            // Desde el planificador no hace falta ofrecer ir al plan
            accion: seccionActiva === "planificador"
                ? undefined
                : { texto: "Ver plan", esParaIr: true, onClick: () => { verSemana(comida.semana, comida.dia); irA("planificador"); } },
        });
        return true;
    }

    // Si alguno de sus ingredientes se había tildado o limpiado, vuelve a pendientes. En la semana que
    // se ve, solo los que no estaban en la lista: de los demás se sabe si lo comprado alcanza
    async function volverAMostrarIngredientes(idReceta, enSemana) {
        if (esSimple(idReceta)) return;
        const enLaLista = enSemana === semana ? ingredientes.map(ingrediente => ingrediente.clave) : [];
        const receta = await obtenerRecetaCacheada(idReceta).catch(() => null);
        if (receta == null) return;
        const claves = armarListaCompras([receta], []).map(ingrediente => ingrediente.clave).filter(clave => !enLaLista.includes(clave));
        if (claves.length > 0) mostrar(claves, enSemana);
    }

    // Si se estaba eligiendo para una comida del plan va directo; si no, pregunta día y comida
    function pedirAsignar(receta) {
        if (destinoBusqueda == null || destinoBusqueda.agregada) {
            abrirAsignar(receta);
            return;
        }
        recordarReceta(receta);
        if (guardarEnPlan(comoItem(receta.id), destinoBusqueda)) {
            setDestinoBusqueda({ ...destinoBusqueda, agregada: receta.title });
            setAviso(null);
        } else setAviso({ texto: `Esa receta ya está en el ${comidaEnFrase(destinoBusqueda, actual)}. Elegí otra.` });
    }

    // Después de elegir para una comida: a esa comida del plan
    function volverAlPlan() {
        const { semana, dia, franja } = destinoBusqueda;
        verSemana(semana, dia);
        setDestinoBusqueda(null);
        irA("planificador");
        enfocarEnPlan({ dia, franja, indice: planes[semana][dia][franja].length - 1 });
    }

    // Empieza en la semana que se ve y el último día elegido. La comida sale del tipo de receta, en un lugar libre
    function abrirAsignar(receta) {
        const { dia, franja } = seleccionAsignar;
        setSeleccionAsignar(proponerComida(receta.dishTypes, plan, { semana, dia, id: String(receta.id), recordada: franja }));
        setRecetaParaAsignar(receta);
    }

    function nombreEnPlan(item) {
        if (esSimple(item.id)) return nombreSimple(item);
        const { id } = item;
        return (leerReceta(id) ?? leerConocida(id) ?? favoritoDe(id))?.title ?? "Receta sin cargar";
    }

    function fotoEnPlan(id) {
        return (recetasALaVista.get(id) ?? favoritoDe(id))?.image;
    }

    // Lo que muestran las ventanas de mover y de repetir
    const recetaEnPlan = (item) => ({
        title: nombreEnPlan(item),
        image: fotoEnPlan(item.id),
        icono: esSimple(item.id) ? "fa-apple-whole" : undefined,
    });

    // `dias` son los elegidos donde todavía no está, o el único
    function confirmarAsignacion(dias) {
        if (recetaParaAsignar == null) return;
        if (dias.length === 0) {
            setErrorAsignar("Elegí al menos un día.");
            return;
        }
        recordarReceta(recetaParaAsignar);
        const item = comoItem(recetaParaAsignar.id);
        const { semana, franja } = seleccionAsignar;
        const comidas = dias.map(dia => ({ semana, dia, franja }));
        if (comidas.length > 1) agregarVarias(item, comidas);
        else if (!agregarAlPlan(item, comidas[0])) {
            setErrorAsignar("Esa receta ya está asignada a este día y comida. Podés cambiar sus porciones en el plan.");
            return;
        }
        cerrarModalAsignar();
    }

    function agregarVarias(item, comidas) {
        asignarVarios(item, comidas);
        if (seccionActiva !== "planificador") setDiaPlan(comidas[0].dia);
        volverAMostrarIngredientes(item.id, comidas[0].semana);
        setAviso({
            texto: `Agregada en ${comidas.length} días`,
            accion: { texto: "Deshacer", onClick: () => eliminarVarios(item.id, comidas) },
        });
    }

    function cerrarModalAsignar() {
        setRecetaParaAsignar(null);
        setErrorAsignar("");
    }

    function abrirMover(item, dia, franja) {
        const origen = { semana, dia, franja };
        setMovimiento({ item, origen, destino: origen });
    }

    // Empieza con la misma comida del día siguiente: después del domingo, el lunes de la otra semana
    function abrirRepetir(item, dia, franja) {
        const siguiente = sumarSemanas(semana, 1);
        const enLaOtra = dia === "domingo" && siguiente <= sumarSemanas(actual, MAXIMO_ADELANTE);
        setRepeticion({ item, semana: enLaOtra ? siguiente : semana, dias: [diaSiguiente(dia)], franja });
    }

    // Se cierra el detalle antes, como en agregarAlPlanDesdeDetalle
    function desdeDetalle(abrir) {
        const [{ item, dia, franja }] = lugaresDetalle;
        setModalRecetaAbierto(false);
        abrir(item, dia, franja);
    }

    function cambiarRepeticion(cambios) {
        setRepeticion({ ...repeticion, ...cambios });
        setErrorAsignar("");
    }

    // `dias` son los elegidos donde todavía no está
    function confirmarRepeticion(dias) {
        const { item, semana: enSemana, franja } = repeticion;
        if (dias.length === 0) {
            setErrorAsignar("Elegí al menos un día.");
            return;
        }
        const comidas = dias.map(dia => ({ semana: enSemana, dia, franja }));
        asignarVarios(item, comidas);
        if (enSemana !== semana) volverAMostrarIngredientes(item.id, enSemana);
        cerrarRepetir();
        setAviso({
            texto: `${esSimple(item.id) ? `Repetimos ${nombreSimple(item)}` : "Repetida"} ${dias.length === 1 ? `el ${comidaEnFrase(comidas[0], actual)}` : `en ${dias.length} días${enSemana === semana ? "" : ` de la semana del ${rangoDeSemana(enSemana)}`}`}`,
            accion: { texto: "Deshacer", onClick: () => eliminarVarios(item.id, comidas) },
        });
    }

    function cerrarRepetir() {
        setRepeticion(null);
        setErrorAsignar("");
    }

    const textoYaEsta = (item) => `${esSimple(item.id) ? nombreSimple(item) : "Esa receta"} ya está en ese día y comida.`;

    function confirmarMovimiento() {
        const { item, origen, destino } = movimiento;
        if (["semana", "dia", "franja"].every(parte => origen[parte] === destino[parte])) {
            setErrorAsignar("Ya está ahí. Elegí otro día u otra comida.");
            return;
        }
        const indice = lugarEnPlan(item.id, origen);
        const alFinal = planDe(destino.semana)[destino.dia][destino.franja].length;
        if (!mover(item.id, origen, destino)) {
            setErrorAsignar(textoYaEsta(item));
            return;
        }
        cerrarModalMover();
        avisarMovida(item, origen, destino, indice);
        // El botón que abrió la ventana se fue con la receta. A otra semana no se la sigue: se ve la que estaba
        if (destino.semana !== semana) {
            volverAMostrarIngredientes(item.id, destino.semana);
            enfocarEnPlan({ ...origen, indice });
        } else enfocarEnPlan({ ...destino, indice: alFinal }, { ...origen, indice });
    }

    const lugarEnPlan = (id, { dia, franja }) => plan[dia][franja].findIndex(item => item.id === id);

    function avisarMovida(item, origen, destino, indice) {
        const donde = comidaEnFrase(destino, actual);
        setAviso({
            texto: esSimple(item.id) ? `Pasamos ${nombreSimple(item)} al ${donde}` : `Movida al ${donde}`,
            accion: {
                texto: "Deshacer",
                onClick: () => {
                    verSemana(origen.semana, origen.dia);
                    mover(item.id, destino, origen, indice);
                    enfocarEnPlan({ ...origen, indice });
                },
            },
        });
    }

    function cerrarModalMover() {
        setMovimiento(null);
        setErrorAsignar("");
    }

    function soltarEnPlan(id, diaOrigen, franjaOrigen, diaDestino, franjaDestino, indiceDestino) {
        const origen = { semana, dia: diaOrigen, franja: franjaOrigen };
        const destino = { semana, dia: diaDestino, franja: franjaDestino };
        const indice = lugarEnPlan(id, origen);
        const item = plan[diaOrigen][franjaOrigen][indice];
        if (!mover(id, origen, destino, indiceDestino)) setAviso({ texto: textoYaEsta(item) });
        // Cambiar el orden dentro de la misma comida no se avisa: se ve
        else if (diaOrigen !== diaDestino || franjaOrigen !== franjaDestino) avisarMovida(item, origen, destino, indice);
    }

    // `alDeshacer` lleva el foco a la receta que volvió: el botón "Deshacer" desaparece
    function avisarQuitada(titulo, deshacer, alDeshacer) {
        setAviso({
            texto: `Quitamos ${titulo ?? "la receta"}`,
            accion: { texto: "Deshacer", onClick: () => { deshacer(); alDeshacer(); } },
        });
    }

    function quitarDelPlan({ item, titulo, dia, franja, indice }, alDeshacer) {
        const comida = { semana, dia, franja };
        eliminar(item.id, comida);
        avisarQuitada(titulo, () => { verSemana(semana, dia); restaurarEnPlan(item, comida, indice); }, alDeshacer);
    }

    // Cambia todo el plan de la semana que se ve. Lo tildado en la lista de compras era de las recetas
    // de antes: se borra
    function cambiarSemanaEntera(nuevoPlan, texto, alDeshacer) {
        const anterior = { plan, marcadas, ocultas, faltan };
        reemplazarPlan(semana, nuevoPlan);
        borrarCompras(semana);
        setAviso({
            texto,
            accion: {
                texto: "Deshacer",
                onClick: () => {
                    elegirSemana(semana);
                    reemplazarPlan(semana, anterior.plan);
                    borrarCompras(semana);
                    reponer(semana, anterior);
                    alDeshacer();
                },
            },
        });
    }

    function vaciarSemana() {
        setVaciado(null);
        cambiarSemanaEntera(crearPlanVacio(), propios.length > 0 ? "Vaciamos la semana. Lo tuyo sigue en Compras" : "Vaciamos la semana y su lista de compras", vaciado.alDeshacer);
        vaciado.alVaciar();
    }

    function copiarSemana(desde, alDeshacer) {
        cambiarSemanaEntera(planes[desde], `Copiamos ${describirCantidad(planes[desde])} de la semana del ${rangoDeSemana(desde)}`, alDeshacer);
    }

    // Abre en el mes de la última semana con recetas o, si no hay anteriores, en el de la primera
    function elegirSemanaParaCopiar(alCopiar) {
        setCalendario({ paraCopiar: ultimaSemanaConRecetas(planes, semana) ?? Object.keys(planes).sort()[0], alCopiar });
    }

    function elegirEnCalendario(enSemana, dia) {
        const { paraCopiar, alCopiar } = calendario;
        setCalendario(null);
        if (!paraCopiar) {
            verSemana(enSemana, dia);
            return;
        }
        copiarSemana(enSemana, alCopiar);
        alCopiar();
    }

    // Lo tildado que ya no alcanza volvió a pendientes. Si había un aviso de recién (por ejemplo,
    // "Agregada al plan"), se le suma; si después alcanza, ya no hay nada para deshacer
    function avisarFaltantes(total) {
        const texto = `${total === 1 ? "1 ingrediente volvió" : `${total} ingredientes volvieron`} a pendientes: ahora hace falta más`;
        setAviso(anterior => {
            const previo = anterior?.previo ?? (anterior?.esDeCompras ? null : anterior);
            if (total === 0) return anterior?.esDeCompras ? previo : anterior;
            if (previo && seccionActiva !== "compras") return { ...previo, esDeCompras: true, previo, texto: `${previo.texto}. ${texto}` };
            return { esDeCompras: true, texto, accion: { texto: "Deshacer", onClick: volverATildar } };
        });
    }

    // Desmarcar no avisa, y cierra el aviso de lo último que se tildó. `enSuRenglon`: en la lista ya se ve cómo deshacerlo
    function tildarCompra(ingrediente, { enSuRenglon = false } = {}) {
        const { clave, nombre, esDespensa } = ingrediente;
        const seTilda = !lista.marcadas.includes(clave);
        alternarCompra(ingrediente);
        if (!seTilda || enSuRenglon) {
            setAviso(anterior => anterior?.tildado ? null : anterior);
            return;
        }
        setAviso({
            tildado: true,
            texto: `Tildaste ${nombre}`,
            accion: { texto: "Deshacer", onClick: () => mostrar([clave], semana, esDespensa ? [clave] : []) },
        });
    }

    // De "Seguro ya tenés" a su pasillo
    function sumarQueFalta({ clave, nombre }) {
        anotarQueFalta(clave);
        setAviso({
            tildado: true,
            texto: `Sumamos ${nombre} a tu lista`,
            accion: { texto: "Deshacer", onClick: () => anotarQueHay(clave, semana) },
        });
    }

    // Devuelve false si ya estaba en la lista
    function agregarCompra(nombre) {
        const seAgrego = agregarACompras(nombre);
        if (seAgrego) setAviso(anterior => anterior?.tildado ? null : anterior);
        return seAgrego;
    }

    function quitarCompra({ clave, nombre }) {
        const reponerCompra = quitarDeCompras(clave);
        setAviso({ texto: `Quitamos ${nombre} de tu lista`, accion: { texto: "Deshacer", onClick: reponerCompra } });
    }

    // La ventana de compartir del teléfono o, si no hay, se copia. No pasa por ningún servidor nuestro
    async function compartirCompras(texto) {
        if (navigator.share) {
            try {
                await navigator.share({ text: texto });
                return;
            } catch (error) {
                // Se cerró sin elegir a quién
                if (error.name === "AbortError") return;
            }
        }
        try {
            await navigator.clipboard.writeText(texto);
            setAviso({ texto: "Copiamos tu lista: pegala donde quieras" });
        } catch {
            setAviso({ texto: "Este navegador no nos deja compartir ni copiar la lista. Probá con otro." });
        }
    }

    // Lo agregado a mano puede no ser un ingrediente
    const contarCosas = (cantidad) => cantidad === 1 ? "1 cosa" : `${cantidad} cosas`;

    function limpiarCompras() {
        const claves = lista.marcadas;
        const visibles = lista.ingredientes.filter(({ clave }) => claves.includes(clave)).length;
        pasarCompras(claves, "ocultas");
        setAviso({
            texto: `Limpiamos ${contarCosas(visibles)}`,
            accion: { texto: "Deshacer", onClick: () => pasarCompras(claves, "marcadas", semana) },
        });
    }

    // Lo limpiado vuelve a "Ya comprados", que es donde estaba
    function restaurarCompras() {
        const claves = lista.ocultas;
        const visibles = lista.ingredientes.filter(({ clave }) => claves.includes(clave)).length;
        pasarCompras(claves, "marcadas");
        setAviso({
            texto: `${visibles === 1 ? "Volvió" : "Volvieron"} ${contarCosas(visibles)} a "Ya comprados"`,
            accion: { texto: "Deshacer", onClick: () => pasarCompras(claves, "ocultas", semana) },
        });
    }

    // Desde Buscar y desde la receta. En Favoritos la tarjeta desaparece y el foco va a otro lado
    function alternarConAviso(receta) {
        if (favoritos.some(fav => fav.id === receta.id)) quitarDeFavoritos(receta, () => {});
        else alternarFavorito(receta);
    }

    function quitarDeFavoritos(receta, alDeshacer) {
        alternarFavorito(receta);
        avisarQuitada(receta.title, () => restaurarFavorito(receta), alDeshacer);
    }

    // En desayuno, merienda y colaciones se empieza por la lista de cosas simples; en las demás, por las recetas
    function abrirAgregar(dia, franja) {
        setEligiendoSimple(["desayuno", "merienda", "colaciones"].includes(franja));
        setFranjaParaAgregar({ semana, dia, franja });
    }

    // Devuelve false, y queda abierto, si ya estaba en esa comida
    function elegirParaFranja(item) {
        if (!agregarAlPlan(item, franjaParaAgregar)) return false;
        setFranjaParaAgregar(null);
        return true;
    }

    // Lleva a buscar, con sugerencias para esa comida. Arriba queda a la vista para cuál se está eligiendo
    function buscarParaFranja() {
        setDestinoBusqueda(franjaParaAgregar);
        setFranjaParaAgregar(null);
        setTextoBusqueda("");
        irA("buscar", "");
    }

    // "Empezar ahora" solo arranca la cortina; el cambio a la app se hace cuando tapa todo. Con
    // "Ya tengo cuenta", al terminar se abre el ingreso
    const ingresarAlLlegar = useRef(false);
    function empezar(ingresar) {
        ingresarAlLlegar.current = ingresar;
        if (faseCortina == null) setFaseCortina("cubriendo");
    }

    function terminarFaseCortina(fase) {
        if (fase === "cubriendo") {
            // Se viene de tocar un plan: se busca para la próxima comida, que ya queda elegida
            if (!ingresarAlLlegar.current && destinoBusqueda == null) setDestinoBusqueda(proximaComida(planes));
            irA("buscar");
            setFaseCortina("descubriendo");
            return;
        }
        setFaseCortina(null);
        // Recién ahora, así no queda debajo de la cortina. Con Atrás se pudo volver a la portada
        if (!mostrarApp) return;
        if (ingresarAlLlegar.current && sinCuenta) pedirIngreso();
    }

    function volverAlInicio() {
        setTextoBusqueda("");
        setFiltros(SIN_FILTROS);
        setDestinoBusqueda(null);
        irA("buscar", "");
    }

    function verPortada() {
        setTextoBusqueda("");
        setDestinoBusqueda(null);
        irA(null, "");
    }

    // Con los filtros nuevos, lo escrito sin buscar también cuenta
    function cambiarFiltros(nuevos) {
        setFiltros(nuevos);
        setFiltrosAbiertos(false);
        const texto = textoBusqueda.trim();
        if (texto !== termino) recordarBusqueda(texto);
        irA("buscar", texto);
    }

    // Favoritos guarda la misma forma que traen los resultados de búsqueda, no la receta
    // completa con ingredientes y pasos
    function alternarFavoritoDetalle() {
        const { id, title, image, imageType } = recetaDetalle;
        alternarConAviso({ id, title, image, imageType });
    }

    // Se cierra el detalle antes de abrir "Agregar al plan": así no quedan dos modales
    // apilados y, al terminar, el foco vuelve al botón que abrió el detalle
    function agregarAlPlanDesdeDetalle() {
        setModalRecetaAbierto(false);
        pedirAsignar(recetaDetalle);
    }

    // `queda` es lo que se retoma al entrar. Si está abierto el detalle, se cierra antes: así no
    // quedan dos ventanas apiladas
    function abrirIngreso(queda, ventana = "ingreso") {
        if (queda) guardarPendiente(queda);
        else descartarPendiente();
        setPendiente(queda);
        setModalRecetaAbierto(false);
        setVentanaCuenta(ventana);
    }

    const pedirIngreso = () => abrirIngreso(null);
    const pedirCuentaNueva = () => abrirIngreso(null, "crear");
    const pedirIngresoPara = tipo => receta => abrirIngreso({ tipo, receta });

    function cerrarIngreso() {
        // Al elegir la contraseña nueva ya se entró: lo pendiente se retoma igual
        if (sinCuenta) descartarPendiente();
        setVentanaCuenta(null);
    }

    function terminarIngreso(texto, esNueva) {
        cuentaCreada.current = esNueva;
        terminarVentanaCuenta(texto);
    }

    function terminarVentanaCuenta(texto) {
        setVentanaCuenta(null);
        setAviso({ texto });
    }

    async function terminarMigracion(plan) {
        await elegirPlan(plan);
        setAviso({ texto: plan === "cuenta" ? "Listo: seguís con lo de tu cuenta" : "Listo: pasamos este plan a tu cuenta" });
    }

    // Devuelve si se cerró
    async function cerrarLaSesion(texto) {
        // Si la cuenta rechazó lo último, ya salió el aviso: no se cierra para que se pueda repetir
        if (!await terminarDeGuardar()) {
            if (haySinSubir()) setAviso({ texto: "Tenés cambios sin subir a tu cuenta. Cerrá sesión cuando vuelva la conexión, así no los perdés.", largo: true });
            return false;
        }
        try {
            await cerrarSesion();
            setAviso({ texto });
            return true;
        } catch (error) {
            setAviso({ texto: error.message });
            return false;
        }
    }

    // Con la sesión abierta la portada se saltea: al cerrarla se vuelve ahí
    async function salir() {
        if (!await cerrarLaSesion("Cerraste sesión")) return;
        setTextoBusqueda("");
        irA(null, "");
    }

    async function borrarMiCuenta() {
        // Que no quede un guardado a medias: fallaría y avisaría de más
        await terminarDeGuardar();
        await borrarCuenta();
        terminarVentanaCuenta("Borramos tu cuenta y tus datos");
    }

    const cuenta = cuentasPrendidas ? {
        estado: estadoSesion,
        usuario,
        onEntrar: pedirIngreso,
        onCambiarContrasena: () => setVentanaCuenta("contrasena"),
        onSalir: salir,
        onBorrar: () => setVentanaCuenta("borrar"),
    } : null;

    const selectorSemana = {
        semana,
        actual,
        onCambiarSemana: elegirSemana,
        onAbrirCalendario: () => setCalendario({}),
        onVolver: volverAEstaSemana,
    };

    // La comida del plan para la que se elige, en Buscar y en Favoritos (ver DestinoElegido)
    const eleccion = {
        destino: destinoBusqueda,
        siguiente: destinoBusqueda && siguienteLibre(planes[destinoBusqueda.semana] ?? crearPlanVacio(), destinoBusqueda),
        onCancelar: () => setDestinoBusqueda(null),
        onSeguir: setDestinoBusqueda,
        onVolver: volverAlPlan,
    };

    // Lo de antes de las cuentas, que sigue en el dispositivo
    const delDispositivo = { favoritos, planes, pesos, perfil, alergias };

    // Con cuentas, recién cuando se sabe si ya tiene perfil
    const ofertaObjetivo = perfil == null && !omitido && (!cuentasPrendidas || cargada)
        ? { onCalcular: () => setBienvenidaAbierta(true), onOmitir: omitirPerfil }
        : null;

    const accionesReceta = {
        enPlanDe: (id) => sinCuenta ? "" : resumirLugares(lugaresDe(id, plan), semana, actual),
        onToggleFavorito: sinCuenta ? pedirIngresoPara("favorito") : alternarConAviso,
        onVerReceta: abrirDetalleReceta,
        onAgregarPlan: sinCuenta ? pedirIngresoPara("plan") : pedirAsignar,
    };

    return (
        <>
            <Landing oculto={mostrarApp} conSesion={estadoSesion === "conCuenta"} onEmpezar={() => empezar(false)} onYaTengoCuenta={() => empezar(true)} />

            <div id="app" className={mostrarApp ? "" : "oculto"}>
                {/* Un botón y no un enlace: la dirección es la de la sección */}
                <button type="button" className="saltar-contenido" onClick={enfocarTitulo}>Ir al contenido</button>
                <Header seccionActiva={seccionActiva} onCambiarSeccion={irA} onClickMarca={volverAlInicio} cuenta={cuenta} />
                <SinConexion visible={!conRed || esperando} titulo={conRed ? "No podemos conectar con tu cuenta." : "Sin conexión."}>
                    {sinCuenta ? "Podés seguir viendo lo que ya se cargó."
                        : `Podés seguir: lo que cambies se guarda${cuentasPrendidas ? " y se sube cuando vuelva" : " en este dispositivo"}.`}
                </SinConexion>
                <main>
                    <Buscar
                        oculto={seccionActiva !== "buscar"}
                        texto={textoBusqueda}
                        onCambiarTexto={setTextoBusqueda}
                        onBuscar={buscar}
                        busqueda={busqueda}
                        termino={termino}
                        filtros={filtros}
                        alergias={alergias}
                        onAbrirFiltros={() => setFiltrosAbiertos(true)}
                        onCambiarFiltros={cambiarFiltros}
                        eleccion={eleccion}
                        favoritos={favoritos}
                        idCargandoDetalle={idCargandoDetalle}
                        accionesReceta={accionesReceta}
                    />
                    {sinCuenta ? (
                        <>
                            {(seccionActiva === "favoritos" || seccionActiva === "progreso") && (
                                <InvitacionCuenta seccion={seccionActiva} datos={delDispositivo} onCrearCuenta={pedirCuentaNueva} onEntrar={pedirIngreso} />
                            )}
                            <Ejemplo
                                seccion={seccionActiva}
                                semana={semana}
                                diaVisible={diaPlan}
                                onCambiarDia={setDiaPlan}
                                datos={delDispositivo}
                                onVerReceta={abrirDetalleReceta}
                                onIrAlPlan={() => irA("planificador")}
                                onIrACompras={() => irA("compras")}
                                onCompartir={compartirCompras}
                                onCrearCuenta={pedirCuentaNueva}
                                onEntrar={pedirIngreso}
                            />
                        </>
                    ) : (
                        <>
                            <Favoritos
                                oculto={seccionActiva !== "favoritos"}
                                favoritos={favoritos}
                                alergias={alergias}
                                eleccion={eleccion}
                                idCargandoDetalle={idCargandoDetalle}
                                accionesReceta={accionesReceta}
                                onQuitar={quitarDeFavoritos}
                                onIrABuscar={() => irA("buscar")}
                            />
                            <Planificador
                                alergias={alergias}
                                personas={personas}
                                oculto={seccionActiva !== "planificador"}
                                {...selectorSemana}
                                onCopiar={copiarSemana}
                                onElegirParaCopiar={elegirSemanaParaCopiar}
                                planes={planes}
                                plan={plan}
                                recetas={recetasALaVista}
                                fallidas={fallidas}
                                reintentando={reintentando}
                                onReintentar={reintentar}
                                objetivo={objetivo}
                                ofertaObjetivo={ofertaObjetivo}
                                onIrAProgreso={() => irA("progreso")}
                                onVerReceta={abrirDetalleReceta}
                                onEliminar={quitarDelPlan}
                                onCambiarPorciones={(id, dia, franja, porciones) => elegirPorciones(id, { semana, dia, franja }, porciones)}
                                onSoltar={soltarEnPlan}
                                onAbrirMover={abrirMover}
                                onAbrirRepetir={abrirRepetir}
                                diaVisible={diaPlan}
                                onCambiarDia={setDiaPlan}
                                vista={vistaPlan}
                                onCambiarVista={elegirVistaPlan}
                                onVerDia={verDia}
                                compras={cuantoComprar}
                                onIrACompras={() => irA("compras")}
                                onVaciar={setVaciado}
                                onAbrirAgregar={abrirAgregar}
                            />
                            <ListaCompras
                                alergias={alergias}
                                oculto={seccionActiva !== "compras"}
                                {...selectorSemana}
                                sinRecetas={idsPlan.length === 0}
                                planVacio={contarRecetas(plan) === 0}
                                ingredientes={lista.ingredientes}
                                cargando={cargandoPlan}
                                fallidas={fallidas.size}
                                noDisponibles={noDisponibles}
                                reintentando={reintentando}
                                onReintentar={reintentar}
                                marcadas={lista.marcadas}
                                ocultas={lista.ocultas}
                                faltan={faltan}
                                onMeFalta={sumarQueFalta}
                                personas={personas}
                                faltaMas={faltaMas}
                                onCambiarPersonas={cambiarPersonas}
                                onToggleCompra={tildarCompra}
                                onAgregar={agregarCompra}
                                onQuitar={quitarCompra}
                                onCompartir={compartirCompras}
                                onLimpiar={limpiarCompras}
                                onRestaurar={restaurarCompras}
                                onIrAlPlan={() => irA("planificador")}
                            />
                            <MiProgreso
                                oculto={seccionActiva !== "progreso"}
                                perfil={perfil}
                                objetivo={objetivo}
                                pesos={pesos}
                                alergias={alergias}
                                onAlternarAlergia={alternarAlergia}
                                onSumarAlergias={sumarAlergias}
                                onGuardar={guardarPerfil}
                                onCargarPeso={cargarPeso}
                                onBorrarPeso={borrarPeso}
                                onAviso={setAviso}
                            />
                        </>
                    )}
                </main>
                <footer className="pie-app"><EnlacesPie onVerPortada={verPortada} /></footer>
            </div>

            <ModalReceta
                oculto={!modalRecetaAbierto}
                abierto={modalRecetaAbierto}
                receta={recetaDetalle}
                alergias={alergias}
                porcionesPlan={lugarDetalle && porcionesACocinar(lugarDetalle.porciones, personas, recetaDetalle?.macros?.calorias)}
                enPlan={lugaresDetalle.map(({ dia, franja }) => comidaEnFrase({ semana, dia, franja }, actual))}
                onRepetir={() => desdeDetalle(abrirRepetir)}
                onMover={() => desdeDetalle(abrirMover)}
                esFavorito={favoritos.some(fav => fav.id === recetaDetalle?.id)}
                onToggleFavorito={sinCuenta ? () => pedirIngresoPara("favorito")(recetaDetalle) : alternarFavoritoDetalle}
                onAgregarPlan={sinCuenta ? () => pedirIngresoPara("plan")(recetaDetalle) : agregarAlPlanDesdeDetalle}
                onCerrar={() => setModalRecetaAbierto(false)}
            />
            {filtrosAbiertos && (
                <ModalFiltros filtros={filtros} propias={alergias} sinCuenta={sinCuenta} onAplicar={cambiarFiltros} onCerrar={() => setFiltrosAbiertos(false)} />
            )}
            {recetaParaAsignar && (
                <ModalAsignar
                    etiqueta="Agregar al plan"
                    accion="Agregar"
                    receta={recetaParaAsignar}
                    conVarios
                    actual={actual}
                    plan={planDe(seleccionAsignar.semana)}
                    nombreDe={nombreEnPlan}
                    seleccion={seleccionAsignar}
                    error={errorAsignar}
                    onCambiarSeleccion={(seleccion) => { setSeleccionAsignar(seleccion); setErrorAsignar(""); }}
                    onConfirmar={confirmarAsignacion}
                    onCerrar={cerrarModalAsignar}
                />
            )}
            {movimiento && (
                <ModalAsignar
                    etiqueta={`Mover${esSimple(movimiento.item.id) ? "" : " receta"}`}
                    accion="Mover"
                    receta={recetaEnPlan(movimiento.item)}
                    actual={actual}
                    origen={movimiento.origen}
                    plan={planDe(movimiento.destino.semana)}
                    nombreDe={nombreEnPlan}
                    seleccion={movimiento.destino}
                    error={errorAsignar}
                    onCambiarSeleccion={(destino) => { setMovimiento({ ...movimiento, destino }); setErrorAsignar(""); }}
                    onConfirmar={confirmarMovimiento}
                    onCerrar={cerrarModalMover}
                />
            )}
            {repeticion && (
                <ModalRepetir
                    {...repeticion}
                    receta={recetaEnPlan(repeticion.item)}
                    plan={planDe(repeticion.semana)}
                    actual={actual}
                    nombreDe={nombreEnPlan}
                    error={errorAsignar}
                    onCambiar={cambiarRepeticion}
                    onConfirmar={confirmarRepeticion}
                    onCerrar={cerrarRepetir}
                />
            )}
            {franjaParaAgregar && (eligiendoSimple ? (
                <ModalSimple
                    destino={franjaParaAgregar}
                    alergias={alergias}
                    onElegir={elegirParaFranja}
                    onElegirReceta={() => setEligiendoSimple(false)}
                    onCerrar={() => setFranjaParaAgregar(null)}
                />
            ) : (
                <ModalElegirReceta
                    destino={franjaParaAgregar}
                    favoritos={favoritos}
                    alergias={alergias}
                    idsEnFranja={(planes[franjaParaAgregar.semana]?.[franjaParaAgregar.dia][franjaParaAgregar.franja] ?? []).map(item => item.id)}
                    onElegir={(idReceta) => elegirParaFranja(comoItem(idReceta))}
                    onBuscar={buscarParaFranja}
                    onElegirSimple={() => setEligiendoSimple(true)}
                    onCerrar={() => setFranjaParaAgregar(null)}
                />
            ))}
            {vaciado && (
                <ModalVaciarPlan
                    rango={semana === actual ? null : rangoDeSemana(semana)}
                    plan={plan}
                    hayComprados={marcadas.length + ocultas.length > 0}
                    hayPropios={propios.length > 0}
                    onVaciar={vaciarSemana}
                    onCerrar={() => setVaciado(null)}
                />
            )}
            {calendario && (
                <ModalCalendario
                    semana={semana}
                    dia={diaPlan}
                    actual={actual}
                    planes={planes}
                    paraCopiar={calendario.paraCopiar}
                    onElegir={elegirEnCalendario}
                    onCerrar={() => setCalendario(null)}
                />
            )}
            <Bienvenida
                // Con otra cuenta arranca de cero, sin lo que cargó la anterior
                key={usuario?.id}
                oculto={!bienvenidaAbierta}
                abierta={bienvenidaAbierta}
                objetivo={objetivo}
                ultimoPeso={pesos.at(-1)?.kg}
                onGuardar={guardarPerfil}
                onCerrar={() => setBienvenidaAbierta(false)}
            />
            {(ventanaCuenta === "ingreso" || ventanaCuenta === "crear") && <ModalIngreso pendiente={pendiente} crear={ventanaCuenta === "crear"} onCerrar={cerrarIngreso} onListo={terminarIngreso} />}
            {ventanaCuenta === "contrasena" && <ModalContrasena email={usuario?.email} onCerrar={() => setVentanaCuenta(null)} onListo={terminarVentanaCuenta} />}
            {ventanaCuenta === "borrar" && <ModalBorrarCuenta onBorrar={borrarMiCuenta} onCerrar={() => setVentanaCuenta(null)} />}
            {/* Espera a que se vea la app: no va sobre la portada ni sobre otra ventana */}
            {migracion && mostrarApp && faseCortina == null && !bienvenidaAbierta && ventanaCuenta == null && (
                <ModalMigracion
                    {...migracion}
                    onElegir={terminarMigracion}
                    onCancelar={() => cerrarLaSesion("No entraste: tus datos siguen en este dispositivo")}
                />
            )}
            <Cortina fase={faseCortina} onTerminarFase={terminarFaseCortina} />
            <Aviso aviso={aviso} onCerrar={() => setAviso(null)} />
        </>
    );
}
