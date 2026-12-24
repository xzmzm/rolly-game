// Small inline drawings used in the garage, tuner and HUD.
const ring = (x,y,r,fill,stroke='none',w=1) => '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+w+'"/>';
const repeat = (n, shape) => Array.from({length:n},(_,i)=>'<g transform="rotate('+(i*360/n)+' 32 32)">'+shape+'</g>').join('');
const cream='#fff4ca';
const art = [
  ring(32,34,26,'#8a1817') + repeat(21,'<path d="M27 10l2-6h6l2 6" fill="#ec3834"/>') +
    ring(32,32,22,'#d52322','#ff7461',2) + ring(32,32,18,'none',cream,1.2) +
    '<text x="32" y="37" fill="#fff1c1" font-family="RollyDisplay" font-size="14" text-anchor="middle" transform="rotate(-10 32 32)">POP</text>',
  ring(32,34,28,'#10447a') + ring(32,31,27,'#1376c8','#57b8f2',1.5) + repeat(32,ring(32,9,1,'#65b8ee')) +
    ring(32,32,19,'#115fa6','#b0dcf9',1.4) + '<g transform="rotate(-33 32 32)">'+ring(32,26,8,'#fff0be')+ring(32,37,8,'#fff0be')+ring(32,26,4,'#e9ae68')+ring(32,37,4,'#e9ae68')+'</g>',
  ring(32,35,19,'none','#b45d22',17) + ring(32,32,19,'none','#ed9d47',18) + ring(32,31,19,'none','#ffe1c3',16) +
    repeat(7,'<path d="M28 9l4 2M36 14l1 3" stroke="#ed6582" stroke-width="2.7" stroke-linecap="round"/><path d="M26 17l4-2" stroke="#c93d4a" stroke-width="2.4" stroke-linecap="round"/>'+ring(40,10,1.7,'#287fbc')),
  ring(32,34,28,'#392050') + ring(32,31,27,'#724294','#f4cb74',2) +
    repeat(12,ring(32,11,2,'#ffcf71')) + ring(32,32,15,'#4b296f','#fdd17d',1.4) +
    repeat(6,ring(32,25,4,'#f9d896')) + ring(32,32,4,'#f4ae42'),
  ring(32,34,28,'#ab5b12') + ring(32,31,27,'#ffbd31','#ffd55a',2) +
    [[21,18,5],[40,15,3],[46,34,7],[20,39,5],[33,47,4],[32,27,4]].map(([x,y,r])=>ring(x,y+1,r,'#ffdb53')+ring(x,y,r,'#d77917')).join(''),
];
export const rideIcon = i => '<svg class="rideIcon" aria-hidden="true" viewBox="0 0 64 64">'+art[i]+'</svg>';
const glyphs = {
  dpad: '<path fill="currentColor" stroke="none" d="M8 2h8v6h6v8h-6v6H8v-6H2V8h6z"/>',
  adjust: '<path d="M3 12h18m-5-5 5 5-5 5M8 7l-5 5 5 5"/>',
  play: '<path fill="currentColor" stroke="none" d="M6 3q0-2 2-1l14 9q2 1 0 2L8 22q-2 1-2-1z"/>',
  arrow: '<path d="M4 12h16m-7-7 7 7-7 7"/>',
  back: '<path d="M20 12H4m7-7-7 7 7 7"/>',
  pause: '<path stroke-width="4" d="M8 5v14M16 5v14"/>',
  language: '<circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19M12 2.5c-5.6 4.5-5.6 14.5 0 19 5.6-4.5 5.6-14.5 0-19Z"/>',
  expand: '<path d="M9 3H3v6m12-6h6v6M3 15v6h6m6 0h6v-6"/>',
  shrink: '<path d="M3 9h6V3m6 0v6h6M9 21v-6H3m18 0h-6v6"/>',
  close: '<path d="m5 5 14 14M19 5 5 19"/>',
  tune: '<path d="M3 6h4m4 0h10M3 18h9m4 0h5M3 12h12m4 0h2"/><circle cx="9" cy="6" r="2"/><circle cx="17" cy="12" r="2"/><circle cx="14" cy="18" r="2"/>',
  map: '<path d="M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3zM9 2v17m6-14v17"/>',
  courses: '<path d="M5 22V3m0 2c6-6 9 4 16-1v11c-8 5-10-5-16 0"/>',
  bell: '<path d="M5 10a7 7 0 0 1 14 0c0 7 3 5 3 8H2c0-3 3-1 3-8ZM10 21q2 2 4 0M12 3V1"/>',
  garage: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="1.8"/>',
  reset: '<path d="M3 11a9 9 0 1 1 2 7M3 4v7h7"/>',
  check: '<path d="m4 12 5 5L21 5"/>',
};
export const icon = name => '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.15" stroke-linecap="round" stroke-linejoin="round">'+glyphs[name]+'</svg>';
