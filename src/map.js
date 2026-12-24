// An overhead plan for the station picker. Follow the actual positions, yaw
// and paths of the hall, including marbles and fallen tiles.
import { t } from './language.js';
import { BAY, XMAX, ZMAX } from './sim/hall.js';

const angle = (x,z) => Math.atan2(z,x) * 180 / Math.PI;
const pt = v => v.x.toFixed(1) + ',' + v.z.toFixed(1);
const percent = (v,limit) => (50 + 50 * v / limit).toFixed(2) + '%';

export function floorPlan(sim) {
  const level = sim.level, p = sim.pl;
  const drawing = [];
  for (const a of level.statics) if (a.surf === 'pillar' && a.hh < 1)
    drawing.push(`<circle cx="${a.c.x}" cy="${a.c.z}" r="1.4" fill="#f6c38a" opacity=".41"/>`);
  for (const item of level.pieces) {
    if (item.rows) {
      const sides = [...item.rows.map(r=>r[0]), ...item.rows.map(r=>r.at(-1)).reverse()];
      drawing.push(`<polygon points="${sides.map(pt).join(' ')}" fill="#7f654c"/>`);
      continue;
    }
    const a = item.c;
    if (a.r) {
      drawing.push(`<circle cx="${a.c.x}" cy="${a.c.z}" r="${a.r}" fill="#694534" stroke="#9c7853" stroke-width=".55"/>`);
    } else {
      const face = a.face?.on ? a.face : a;
      const length = Math.hypot(face.Z.x,face.Z.z) * face.h.z + Math.abs(face.Y.z) * face.h.y;
      const color = item.type === 'key' ? '#9c8465' : item.type === 'blackKey' ? '#36241a' : '#71513a';
      drawing.push(`<rect x="${-face.h.x}" y="${-length}" width="${2*face.h.x}" height="${2*length}" rx=".6"
        fill="${color}" stroke="#281d15" stroke-width=".26" transform="translate(${pt(face.c)}) rotate(${angle(face.X.x,face.X.z)})"/>`);
    }
  }
  for (const m of level.marbles)
    drawing.push(`<circle cx="${m.p.x}" cy="${m.p.z}" r="${m.r}" fill="#cc8f4a"/>`);
  const markers = level.bells.map((bell,i) => {
    const start = level.stations[i+1].pos;
    const middle = start.clone().lerp(bell.pos,.5);
    drawing.push(`<path d="M${pt(start)} L${pt(bell.pos)}" stroke="#fbd998" stroke-dasharray="1.5 1.5" stroke-width=".56"/>`);
    return `<button class="pin ${sim.rung.has(i)?'rung':''}" data-a="pin" data-v="${i+1}" tabindex="-1"
      title="${t(bell.name)}" aria-label="${t('Go to {name}', {name:t(bell.name)})}"
      style="left:${percent(middle.x,XMAX)};top:${percent(middle.z,ZMAX)}">${i+1}</button>`;
  }).join('');
  const direction = angle(p.f.x,p.f.z) + 90;
  return `<div class="floorPlan">
    <svg viewBox="${-XMAX} ${-ZMAX} ${XMAX*2} ${ZMAX*2}" aria-hidden="true">
      <defs><pattern id="bay" patternUnits="userSpaceOnUse" width="${BAY}" height="${BAY}" x="${BAY/2}" y="${BAY/2}">
        <path d="M0 ${BAY} V0 H${BAY}" stroke="#dab488" stroke-width=".7" opacity=".21" fill="none"/>
      </pattern></defs>
      <rect x="${-XMAX}" y="${-ZMAX}" width="100%" height="100%" fill="url(#bay)"/>
      ${drawing.join('')}
    </svg>
    ${markers}
    <i class="location" title="${t('Your position')}" style="left:${percent(p.p.x,XMAX)};top:${percent(p.p.z,ZMAX)};transform:translate(-50%,-50%) rotate(${direction}deg)"></i>
  </div>`;
}
