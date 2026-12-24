// This small script runs inline before any external file has to arrive.
import { getPreference, resolveLanguage } from './locale.js';

const lang = document.documentElement.lang = resolveLanguage(getPreference());
const tr = (en, hans, hant) => lang === 'en' ? en : lang === 'zh-Hans' ? hans : hant;
const steps = [
  tr('Downloading game files', '正在加载游戏文件', '正在載入遊戲檔案'),
  tr('Loading the mouse and rides', '正在加载小老鼠和座驾', '正在載入小老鼠和座駕'),
  tr('Building the scene', '正在搭建场景', '正在建立場景'),
  tr('Lighting the scene', '正在点亮场景', '正在點亮場景'),
];
const el = id => document.getElementById(id);
const box = el('load'), note = el('loadNote'), retry = el('loadRetry');
const title = el('loadTitle'), stage = el('loadStage');
title.textContent = tr('Loading Rolly…', '游戏加载中…', '遊戲載入中…');
retry.textContent = tr('Try again', '重新加载', '重新載入');
retry.onclick = () => location.reload();
let done = false;
const slow = setTimeout(() => {
  note.textContent = tr('Still loading. The first visit can take a little longer.', '仍在加载中，首次打开可能要多等一会儿。', '仍在載入中，首次開啟可能要多等一會兒。');
}, 7500);
const waiting = setTimeout(() => { retry.hidden = false; }, 25000);
function stop() {
  done = true;
  clearTimeout(slow);
  clearTimeout(waiting);
}
function fail(graphics = false) {
  if (done) return;
  stop();
  box.classList.add('failed');
  title.textContent = tr('Couldn’t start Rolly', '无法启动游戏', '無法啟動遊戲');
  stage.textContent = graphics
    ? tr('Rolly needs WebGL 2. Try a compatible browser.', '请使用支持 WebGL 2 的浏览器。', '請使用支援 WebGL 2 的瀏覽器。')
    : tr('Check your connection and try again.', '请检查网络连接后重试。', '請檢查網路連線後重試。');
  note.textContent = '';
  retry.hidden = false;
}
function step(index) {
  if (done) return;
  stage.textContent = steps[index];
  el('loadCount').textContent = (index + 1) + ' / ' + steps.length;
  // Put the marker within the current stage until the first rendered frame.
  box.style.setProperty('--progress', (index + .5) / steps.length);
}
function finish() {
  if (done) return;
  stop();
  box.style.setProperty('--progress', 1);
  box.classList.add('off');
  box.inert = true;
  setTimeout(() => { box.hidden = true; }, 350);
}
step(0);
window.rollyLoader = { step, fail, finish, get failed() { return box.classList.contains('failed'); } };
