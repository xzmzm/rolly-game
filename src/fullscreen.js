import { t } from './language.js';
import { icon } from './icons.js';

// The canvas, menus and touch controls are siblings. Keep them all in view.
export function fullscreenButton() {
  const root = document.documentElement;
  const button = document.createElement('button');
  button.id = 'fullscreen';
  button.type = 'button';
  button.setAttribute('aria-keyshortcuts', 'F');
  const hint = document.getElementById('screenHint');
  const active = () => document.fullscreenElement || document.webkitFullscreenElement;
  let timer;

  function shortcut() {
    button.title = button.getAttribute('aria-label') + (document.body.classList.contains('pad') ? '' : ' (F)');
  }

  function sync() {
    const full = !!active();
    const label = t(full ? 'Exit fullscreen' : 'Enter fullscreen');
    button.setAttribute('aria-label', label);
    shortcut();
    button.innerHTML = icon(full ? 'shrink' : 'expand') + '<span>' + (full ? label : t('Fullscreen')) + '</span>';
    hint.textContent = '';
  }

  function unavailable() {
    clearTimeout(timer);
    if (active()) hint.textContent = t('Use your browser’s controls to exit fullscreen.');
    else if (navigator.standalone) hint.textContent = t('Rolly is already open as a Home Screen app.');
    else if (navigator.standalone === false || /iPhone|iPad|iPod/.test(navigator.userAgent))
      hint.textContent = t('To hide the browser bars, use Share → Add to Home Screen in Safari. Open Rolly from that icon.');
    else hint.textContent = t('Fullscreen is unavailable here. Open Rolly in a browser or use its fullscreen menu.');
    timer = setTimeout(() => { hint.textContent = ''; }, 6500);
  }

  async function toggle() {
    try {
      if (active()) {
        if (document.fullscreenElement && document.exitFullscreen) await document.exitFullscreen();
        else await document.webkitExitFullscreen();
      } else if (root.requestFullscreen && document.fullscreenEnabled !== false) {
        await root.requestFullscreen({ navigationUI: 'hide' });
      } else if (root.webkitRequestFullscreen && document.webkitFullscreenEnabled !== false) {
        await root.webkitRequestFullscreen();
      } else unavailable();
    } catch {
      unavailable();
    }
  }

  button.addEventListener('click', e => {
    if (e.detail) button.blur(); // Space should jump after a pointer click.
    toggle();
  });
  button.addEventListener('keydown', e => {
    if (e.code === 'Space') e.stopPropagation(); // Keyboard activation must not also charge a jump.
  });
  document.addEventListener('keydown', e => {
    if (e.code !== 'KeyF' || e.repeat || e.ctrlKey || e.metaKey || e.altKey ||
        e.target.closest?.('input, select, textarea, [contenteditable]') || !button.getClientRects().length) return;
    toggle();
  });
  document.addEventListener('fullscreenchange', sync);
  document.addEventListener('webkitfullscreenchange', sync);
  document.addEventListener('webkitfullscreenerror', unavailable);
  sync();
  return { button, sync, shortcut };
}
