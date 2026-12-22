import './load-engine.js';   // precisa ser o primeiro import: define o global "Chess"
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { startGame } from './app/game';
import './styles/base.css';
import './styles/board.css';
import './styles/panel.css';
import './styles/coach.css';

startGame();   // antes do render: os componentes assumem que já existe uma posição
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
