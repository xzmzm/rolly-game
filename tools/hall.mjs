// Capture the actual offline build at selected rides and stations.
// node tools/hall.mjs /tmp/prefix [station:ride:yaw:pitch,...] [1280x720]
// Set HUD=1 to include the controls and current ride name.
import { chromium } from 'playwright-core';
const [out, shots = '0:1,0:3:1.3,1:2,2:5,5:4', size = '1280x720'] = process.argv.slice(2);
const [width, height] = size.split('x').map(Number);
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
try {
  const p = await b.newPage({ viewport: { width, height } });
  p.on('console', m => ['warning','error'].includes(m.type()) && console.log(m.text().slice(0,1000)));
  p.on('pageerror', e => console.log(e.stack?.slice(0,1000)));
  const t0 = Date.now();
  await p.goto(new URL('../Rolly.html?debug&hall&dpr=1', import.meta.url).href);
  await p.waitForFunction(() => window.__r, null, {timeout: 60000});
  await p.evaluate(() => { __r.manual = true; });
  console.log('Loaded in', Date.now()-t0, 'ms');
  await p.waitForTimeout(550);
  for (const [i, arg] of shots.split(',').entries()) {
    const [station, ride = 1, yaw = 0, pitch = 0] = arg.split(':').map(Number);
    const info = await p.evaluate(({station, ride, yaw, pitch, ui}) => {
      const r=window.__r, s=r.sim, c=r.cam;
      if (ui) {
        r.act.station(station); r.act.ride(ride-1);
      } else {
        document.getElementById('free').hidden=true;
        s.teleport(station); s.select(ride-1); r.rider.w.choose(ride-1,true);
      }
      c.oy=s.lookYaw+yaw; c.op=pitch; c.snap=true; c.ty=null;
      const gl=r.R.getContext(), px=new Uint8Array(4);
      const frame=()=>{r.tick(1/60);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);};
      frame(); frame(); const start=performance.now();
      for(let i=0;i<8;i++)frame();
      return { ms: +((performance.now()-start)/8).toFixed(1), draws:r.R.info.render.calls, tris:r.R.info.render.triangles };
    }, {station,ride,yaw,pitch,ui:!!process.env.HUD});
    console.log(arg,info);
    await p.waitForTimeout(300);
    await p.screenshot({path:out+'_'+i+'.png'});
  }
} finally { await b.close(); }
