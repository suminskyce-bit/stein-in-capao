import '@fontsource/lilita-one/400.css';
import '@fontsource/nunito/600.css';
import '@fontsource/nunito/700.css';
import '@fontsource/nunito/800.css';
import './styles.css';
import { Game } from './core/Game.js';

const game = new Game(document.getElementById('game'), document.getElementById('ui'));
try {
  game.boot();
} catch (e) {
  console.error(e);
  const msg = document.querySelector('#boot .boot-msg');
  if (msg) msg.textContent = 'Seu navegador não conseguiu iniciar o WebGL. Tente o Chrome, Edge ou Firefox atualizados.';
}
const params = new URLSearchParams(location.search);
if (params.has('debug') || import.meta.env.DEV) window.__STEIN__ = game.debugApi();
