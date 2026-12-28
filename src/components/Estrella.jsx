// ★ de favoritos: vacía sin guardar, llena si está guardada
export default function Estrella({ llena }) {
    return <i className={`${llena ? "fa-solid" : "fa-regular"} fa-star`} aria-hidden="true"></i>;
}
