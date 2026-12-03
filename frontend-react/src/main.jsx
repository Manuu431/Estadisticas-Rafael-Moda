import { createRoot } from 'react-dom/client'
import 'bootstrap/dist/css/bootstrap.min.css';
import 'bootstrap-icons/font/bootstrap-icons.min.css';
// Fuentes servidas desde la propia app (paquetes @fontsource), no desde Google Fonts: el navegador no avisa a
// Google cada vez que se abre el panel. Solo los pesos que usa DESIGN.md.
import '@fontsource/figtree/400.css';
import '@fontsource/figtree/500.css';
import '@fontsource/figtree/600.css';
import '@fontsource/figtree/700.css';
import '@fontsource/instrument-serif/400.css';
import 'bootstrap/dist/js/bootstrap.bundle.min.js';
import './App.css';
import App from './App.jsx'
import './config/axios.js';

createRoot(document.getElementById('root')).render(
    <App />
)