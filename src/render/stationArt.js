import * as T from 'three';
import { t } from '../language.js';
import { mouseFace, patch, mats } from './core.js';
import { hash } from './mb.js';

const ink = '#281f29', red = '#b52426', gold = '#c08737', tau = Math.PI * 2;
function stock(w, h, draw, roughness = .39, glow = 0) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw?.(c.getContext('2d'), w, h);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
  return patch(new T.MeshStandardMaterial({ map, roughness, vertexColors: true,
    emissive: '#ffcc85', emissiveMap: map, emissiveIntensity: glow, polygonOffset: true, polygonOffsetFactor: -1 }));
}
function age(g, w, h) {
  g.save();
  const bg = g.createRadialGradient(w/2,h/2,0,w/2,h/2,h*.64);
  bg.addColorStop(0, '#ffefdc00'); bg.addColorStop(.6, '#d5a56c12'); bg.addColorStop(1, '#63330d65');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 9000; i++) {
    const x = hash(i + 31)*w, y = hash(i + 2020)*h;
    const r = Math.pow(hash(i * 3 + 7), 16) * 28 + .6;
    g.fillStyle = i%2 ? '#61250006' : '#fffbe708';
    g.beginPath(); g.arc(x, y, r, 0, tau); g.fill();
  }
  g.restore();
}
function suit(g, x, y, size, heart) {
  g.save(); g.translate(x, y); g.scale(size, size);
  g.fillStyle = heart ? red : ink;
  if (!heart) {
    g.beginPath(); g.moveTo(0,0); g.lineTo(-.37,.96); g.quadraticCurveTo(0,.83,.37,.96); g.closePath(); g.fill();
    g.scale(1,-.86); g.translate(0,.26);
  }
  g.beginPath(); g.moveTo(0,.98);
  g.bezierCurveTo(-.12,.68,-1.04,.07,-.95,-.46);
  g.bezierCurveTo(-.88,-1.06,-.25,-1.13,0,-.56);
  g.bezierCurveTo(.25,-1.13,.88,-1.06,.95,-.46);
  g.bezierCurveTo(1.04,.07,.12,.68,0,.98); g.fill(); g.restore();
}
function court(i) {
  return stock(768, 1280, (g,w,h) => {
    const back = i === 3;
    g.fillStyle = back ? '#5a1a21' : '#fff1cc';
    g.fillRect(0,0,w,h);
    g.strokeStyle = back ? '#f5c576' : '#c99d5e'; g.lineWidth = 3;
    g.beginPath(); g.roundRect(23,23,w-46,h-46,22); g.stroke();
    if (back) {
      g.save();
      g.beginPath(); g.rect(37,37,w-74,h-74); g.clip();
      for (let j = -30; j < 30; j++) {
        g.beginPath(); g.moveTo(0,j*65); g.lineTo(w,j*65+w); g.moveTo(0,j*65); g.lineTo(w,j*65-w); g.stroke();
      }
      g.restore();
      g.fillStyle='#752c24'; g.beginPath(); g.arc(w/2,h/2,215,0,tau); g.fill(); g.stroke();
      mouseFace(g,w/2,h/2,167,'#e3bc6b','#ab5841');
    } else {
      const heart = i === 0 || i === 4;
      for (let side = 0; side < 2; side++) {
        g.save();
        if (side) { g.translate(w,h); g.rotate(Math.PI); }
        g.font = '104px "RollyDisplay", Impact'; g.textAlign='center'; g.fillStyle = heart ? red : ink;
        g.fillText(['A','K','9','','4'][i], 98, 137);
        suit(g,98,207,46,heart);
        if (i === 1) {
          g.save(); g.translate(384,394);
          g.strokeStyle = gold; g.lineWidth = 6;
          g.strokeRect(-222,-256,444,506);
          mouseFace(g,0,38,180,'#8b4c30','#e89877');
          g.fillStyle = gold; g.beginPath(); g.moveTo(-82,-98); g.lineTo(-110,-201); g.lineTo(-54,-155);
          g.lineTo(0,-224); g.lineTo(54,-155); g.lineTo(110,-201); g.lineTo(82,-98); g.closePath(); g.fill();
          g.restore();
        }
        if (i >= 2) for (const x of [239,529]) {
          suit(g,x,214,87,heart);
          if (i === 2) suit(g,x,494,87,heart);
        }
        g.restore();
      }
      if (i === 0) suit(g,w/2,h/2,245,true);
      if (i === 2) suit(g,w/2,h/2,90,false);
    }
    age(g,w,h);
  }, .34);
}
export function stationArt() {
  if (mats.card0) return;
  for (let i = 0; i < 5; i++) mats['card' + i] = court(i);
  mats.ruler = stock(512, 1536, (g,w,h) => {
    g.fillStyle = '#edbc5e'; g.fillRect(0,0,w,h);
    g.fillStyle = '#4e271b'; g.textAlign = 'center'; g.font = '44px RollyText';
    for (let i = 0; i <= 120; i++) {
      const y = h - h * i / 120;
      const k = i % 10 ? i % 5 ? 30 : 54 : 88;
      g.fillRect(0,y-2,k,4); g.fillRect(w-k,y-2,k,4);
      if (k === 88 && i && i < 120) g.fillText(i / 10,128,y+13);
    }
    g.translate(w * .63, h / 2); g.rotate(-Math.PI / 2);
    g.font = 'bold 45px RollyText'; g.letterSpacing = '12px'; g.fillText('LANTERN  SUPPLY  CO.',0,0);
  });
  mats.spines = stock(1024, 1024, (g,w,h) => {
    g.fillStyle = '#fff6d1'; g.fillRect(0,0,w,h);
    for (let i=0;i<500;i++) {
      g.fillStyle = 'rgba(100,68,30,' + hash(i*2+1)*.36 + ')'; g.fillRect(0,hash(i)*h,w,2.1);
    }
  }, .72);
  mats.books = stock(1024, 1024, (g,w,h) => {
    g.fillStyle='#e3b461'; g.fillRect(0,0,w,h);
    g.strokeStyle='#ffe0a2'; g.fillStyle='#522e1a';
    g.font='bold 80px RollyText'; g.textAlign='center'; g.textBaseline='middle';
    ['NOCTURNES','A FIELD GUIDE','THE NIGHT SHIFT','MOON & RIND','DISTANCE','LANTERN HALL'].forEach((name,i) => {
      g.lineWidth=4; g.strokeRect(9,i*170+8,1006,154);
      g.fillText(name,w/2,85+i*170,900);
    });
    age(g,w,h);
  }, .56);
}
export function drawSign(map, text) {
  const canvas = map.image, g = canvas.getContext('2d');
  const { width: w, height: h } = canvas;
  g.fillStyle='#321d19'; g.fillRect(0,0,w,h); g.fillStyle = '#ffd793';
  g.font='700 56px RollyText, system-ui, sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.letterSpacing = '6px';
  g.fillText(t(text).toUpperCase(),w/2,h/2,710);
  g.strokeStyle = '#c5934e'; g.lineWidth=3; g.strokeRect(4,4,w-8,h-8);
  map.needsUpdate = true;
}
export function signTexture(text) {
  const material = stock(768, 96, null, .6, .35);
  drawSign(material.map, text);
  return material;
}
