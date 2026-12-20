import './lib/polyfills';

// web only: the page can never scroll sideways, whatever is inside it. The document is pinned to the screen width and
// clipped on the horizontal axis, so a field, a card or the character can never make the browser scale the page down.
if (typeof document !== 'undefined') {
  const pin = (el: HTMLElement) => {
    el.style.width = '100%';
    el.style.maxWidth = '100%';
    el.style.overflowX = 'hidden';
    // pulling the page past its end must never make the browser reload it: the app is one screen and the list scrolls
    // inside it, so an overscroll at the top of the list used to reach the browser's own pull-to-refresh and reload
    el.style.overscrollBehaviorY = 'none';
    el.style.overscrollBehaviorX = 'none';
  };
  pin(document.documentElement);
  if (document.body) pin(document.body);
  else document.addEventListener('DOMContentLoaded', () => pin(document.body));

  // Every sheet and dialog is mounted by the framework in a bare <div> it appends to <body>, with no z-index of its own,
  // while the character's layer sits above the page at 40. Without this they would open underneath her: a dialog would
  // dim the screen and she would stay bright on top of it. These divs are lifted above her (60) and nothing else changes,
  // because the box inside them is fixed to the viewport whatever their own position is.
  // which build the page is running, in one attribute, so a stale tab is told apart from a fresh one without guessing
  document.documentElement.setAttribute('data-build', 'mascot-4');

  const lift = document.createElement('style');
  lift.textContent = 'body > div:not([style]):not([id]){position:relative;z-index:60}';
  (document.head || document.documentElement).appendChild(lift);
}
import { registerRootComponent } from 'expo';

import App from './App';

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(App);
