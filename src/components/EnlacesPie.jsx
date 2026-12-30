const APARTE = { target: "_blank", rel: "noopener noreferrer" };

// Al pie de la portada y de cada sección
export default function EnlacesPie() {
    return (
        <div className="footer-links">
            <a href="https://github.com/matucastelli" {...APARTE}>
                <i className="fa-brands fa-github" aria-hidden="true"></i> GitHub
            </a>
            <a href="https://www.linkedin.com/in/matias-castelli-68a2342a2" {...APARTE}>
                <i className="fa-brands fa-linkedin" aria-hidden="true"></i> LinkedIn
            </a>
            <a href="mailto:mealifyapp16@gmail.com">
                <i className="fa-solid fa-envelope" aria-hidden="true"></i> Contacto
            </a>
            <a href="/privacidad.html">
                <i className="fa-solid fa-shield-halved" aria-hidden="true"></i> Privacidad
            </a>
            <a href="/terminos.html">
                <i className="fa-solid fa-file-lines" aria-hidden="true"></i> Términos
            </a>
            {/* El plan gratis de Spoonacular exige este link: no sacarlo */}
            <a href="https://spoonacular.com/food-api" {...APARTE}>
                <i className="fa-solid fa-utensils" aria-hidden="true"></i> Recetas de spoonacular
            </a>
        </div>
    );
}
