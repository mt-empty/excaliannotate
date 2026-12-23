import './index.css';
import { Router } from './router';
import { renderHome } from './pages/home';
import { renderAnnotate } from './pages/annotate';

const outlet = document.getElementById('app')!;

const router: Router = new Router(outlet, [
  { path: '/', render: (el) => renderHome(el, (p) => router.navigate(p)) },
  { path: '/annotate/:sessionId', render: (el, { sessionId }) => renderAnnotate(el, sessionId) },
]);

router.start();
