import '@fontsource/barlow-condensed/500.css';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700-italic.css';
import '@fontsource/barlow-condensed/800-italic.css';
import './style.css';
import { createRoot } from 'react-dom/client';
import Game from './components/Game';

createRoot(document.getElementById('root')).render(<Game />);
