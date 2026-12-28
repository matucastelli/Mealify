// Va donde se muestra el objetivo (Mi progreso y el final de la bienvenida), siempre a la vista
export default function AvisoProfesional() {
    return (
        <p className="aviso-profesional">
            <i className="fa-solid fa-user-doctor" aria-hidden="true"></i>
            <span>Es una estimación para orientarte. Para seguir un plan de alimentación, consultá siempre con un profesional de la nutrición.</span>
        </p>
    );
}
