// Opens the game in the browser page.
import { startGame } from './render/app';

const root = document.getElementById('app');
if (root) void startGame(root);
