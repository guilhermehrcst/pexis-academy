// /notes/?view=…: takes the student to the page of that place (src/lib/notes/views.ts). Going back does not fall here again.
import { url } from '../study/app.ts';
import { VIEWS, viewOf } from '../../lib/notes/views.ts';

const view = viewOf(location.search);
if (view) location.replace(url(VIEWS[view]) + location.hash);
else {
  if (new URLSearchParams(location.search).has('view')) history.replaceState(history.state, '', url('/notes/'));
  document.documentElement.removeAttribute('data-wait');
}
