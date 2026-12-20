// Bake the SVGs and the preview engine into sheets. Only the build needs Chromium.
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const launch = require('./chromium.cjs');
const dest = '.build/art';

async function generate() {
  const browser = await launch();
  try {
    const page = await browser.newPage({reducedMotion:'no-preference'});
    page.on('pageerror', e => console.error(e));
    await page.addInitScript(() => {
      let seed = 20261219;
      Math.random = () => ((seed = Math.imul(1664525,seed)+1013904223 >>> 0) / 4294967296);
      window.renderPlumouseAssets = (items,canvas,start,mark) => { window.assets = {items,canvas,start,mark}; };
    });
    await page.goto(pathToFileURL(path.resolve('ui/index.html')).href);
    fs.mkdirSync(dest, {recursive:true});
    const items = await page.evaluate(() => window.assets.items);
    for (let i=0; i<items.length; ++i) {
      const {cursor, burst, trail, impacts} = await page.evaluate(async index => {
        const {items,canvas,start,mark} = window.assets;
        const item = items[index];
        const sheet = (w,h) => {
          const el = document.createElement('canvas');
          el.width = w; el.height = h;
          return el.getContext('2d');
        };
        const defs = document.querySelector('svg.defs defs').outerHTML;
        const src = document.getElementById(item.id).content.firstElementChild;
        const frames = sheet(192*4,192*4);
        const serialize = new XMLSerializer();
        const exportPng = ctx => ctx.canvas.toDataURL('image/png').split(',')[1];
        for (let f=0; f<16; f++) {
          const phase = Math.PI*f/8, k = .5+.5*Math.cos(phase);
          const svg = src.cloneNode(true);
          svg.setAttribute('width', '256');
          svg.setAttribute('height', '256');
          svg.insertAdjacentHTML('afterbegin',defs);
          for (const el of svg.querySelectorAll('.twinkle,.bladeFlash')) {
            el.setAttribute('opacity', String(.24+.76*k*k));
          }
          const wing = svg.querySelector('.wing');
          if (wing) wing.setAttribute('transform','translate(128 126) scale('+(.65+.35*k)+' 1) translate(-128 -126)');
          const ribbon = svg.querySelector('.ribbon');
          // The preview lets the tassel extend below the SVG. Fit that overflow
          // inside the Windows bitmap without moving the tip of the blade.
          if (ribbon) ribbon.setAttribute('transform','translate(0 274) rotate('+(6*Math.sin(phase))+') scale(.46) translate(0 -274)');
          const image = new Image();
          image.src = 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(serialize.serializeToString(svg));
          await image.decode();
          frames.save();
          frames.translate(f%4*192,Math.floor(f/4)*192);
          frames.beginPath(); frames.rect(0,0,192,192); frames.clip();
          frames.shadowColor = '#030515ef'; frames.shadowBlur = 4; frames.shadowOffsetY = 3;
          frames.drawImage(image,0,0,192,192);
          frames.shadowColor = item.hue+'88'; frames.shadowOffsetY = 0; frames.shadowBlur = 6+3*k;
          frames.drawImage(image,0,0,192,192);
          frames.restore();
        }
        // Pack only visible pixels. Keep offsets relative to the original
        // hotspot so each cropped frame stays at exactly the same click.
        const paint = start(index), size = canvas.width;
        const fx = canvas.getContext('2d'), impacts = [];
        const atlas = sheet(2048,size*18);
        let x=0, y=0, row=0;
        for (let f=0; f<72; f++) {
          paint(f*1000/60);
          const pixels = fx.getImageData(0,0,size,size).data;
          let l=size, t=size, r=-1, b=-1;
          for (let j=0; j<size; j++) {
            for (let k=0; k<size; k++) {
              if (!pixels[4*(j*size+k)+3]) continue;
              l=Math.min(l,k); r=Math.max(r,k);
              t=Math.min(t,j); b=j;
            }
          }
          if (r<0) break;
          const w=r-l+1, h=b-t+1;
          if (x+w>atlas.canvas.width) { x=0; y+=row+2; row=0; }
          atlas.drawImage(canvas,l,t,w,h,x,y,w,h);
          impacts.push([x,y,l-size/2,t-size/2,w,h]);
          row=Math.max(row,h);
          x+=w+2;
        }
        if (!impacts.length || y+row>atlas.canvas.height) throw new Error('Invalid impact atlas');
        const effects = sheet(atlas.canvas.width,y+row);
        effects.drawImage(atlas.canvas,0,0);
        const trail = sheet(64*16,64);
        for (let f=0; f<16; f++) {
          mark((f+.5)/16);
          trail.drawImage(canvas,0,0,64,64,f*64,0,64,64);
        }
        return {cursor:exportPng(frames), burst:exportPng(effects), trail:exportPng(trail), impacts};
      }, i);
      for (const [kind,png] of Object.entries({cursor,burst,trail})) {
        fs.writeFileSync(path.join(dest,kind+i+'.png'),Buffer.from(png,'base64'));
      }
      items[i].impacts=impacts;
      console.log(items[i].name, '16 cursor frames,',impacts.length,'impact frames at 60 Hz, 16 trail frames');
    }
    fs.writeFileSync(path.join(dest,'themes.json'), JSON.stringify(items.map(({name,tip,pitch,hue,light,a,impacts})=>({name,tip,pitch,hue,light,a,impacts}))));
  } finally {
    await browser.close();
  }
}
generate().catch(error=>{console.error(error);process.exitCode=1});
