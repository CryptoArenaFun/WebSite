import { pressFeedback } from '../theme/motion';
import './tap.css';

// Reuse only the touch handler. The app, layout and palette come from the home entry.
if (CSS.supports('selector(button:has(> .wave))')) pressFeedback();
