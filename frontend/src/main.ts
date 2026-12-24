import './index.css';
import { renderAnnotate } from './pages/annotate';
import { renderHome } from './pages/home';
import { Router } from './router';

const outlet = document.getElementById('app')!;

const router: Router = new Router(outlet, [
  { path: '/', render: (el) => renderHome(el, (p) => router.navigate(p)) },
  { path: '/annotate/:sessionId', render: (el, { sessionId }) => renderAnnotate(el, sessionId) },
]);

router.start();
