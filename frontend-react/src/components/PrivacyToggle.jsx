// El nombre accesible es fijo y el estado lo da aria-pressed (true = datos a la vista);
// así un lector no oye dos veces lo mismo al cambiar el texto visible.
function PrivacyToggle({ visible, onToggle }) {
    return (
        <button type="button" className="panel-btn privacy-btn" aria-pressed={visible} aria-label="Mostrar datos" onClick={onToggle}>
            <i className={`bi ${visible ? 'bi-eye-slash' : 'bi-eye'}`} aria-hidden="true" />
            {visible ? 'Ocultar datos' : 'Mostrar datos'}
        </button>
    );
}

export default PrivacyToggle;
