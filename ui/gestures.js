'use strict';

function lightning(ctx) {
  const turn = 2 * Math.PI;
  const clamp = x => Math.min(1, Math.max(0, x));
  const random = seed => () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
  function glow(x, y, r, color, alpha, ratio = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(r, r * ratio);
    const g = ctx.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0, color);
    g.addColorStop(1, color + '00');
    ctx.fillStyle = g;
    ctx.globalAlpha *= clamp(alpha);
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  function stroke(points, color, width, opacity) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.globalAlpha *= clamp(opacity);
    ctx.beginPath();
    points.forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.stroke();
    ctx.restore();
  }
  function ring(r, width, opacity, color, start = 0, sweep = turn) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r, start, start + sweep);
    ctx.lineWidth = width;
    ctx.globalAlpha *= clamp(opacity);
    ctx.strokeStyle = color;
    ctx.stroke();
    ctx.restore();
  }
  // Subdivide with sideways displacements, keeping both endpoints locked.
  function arc(a, b, width, alpha, seed, forks = 0) {
    if (alpha <= .003) return;
    const rand = random(seed);
    const length = Math.hypot(a[0] - b[0], a[1] - b[1]);
    const pts = [a];
    function split(p, q, displacement) {
      if (displacement < 1) { pts.push(q); return }
      const dx = q[0]-p[0], dy = q[1]-p[1];
      const f = (rand() - .5) * displacement * 2 / (Math.hypot(dx, dy) || 1);
      const t = .36 + rand() * .28;
      const mid = [p[0]+dx*t-dy*f, p[1]+dy*t+dx*f];
      split(p, mid, displacement * .51);
      split(mid, q, displacement * .51);
    }
    split(a, b, length * .155);
    for (let i = 0; i < forks; ++i) {
      const p = pts[Math.floor((.17 + .62 * rand()) * pts.length)];
      const angle = Math.atan2(b[1]-a[1], b[0]-a[0]) + (i % 2 ? 1 : -1) * (.52 + .83 * rand());
      const r = length * (.13 + rand() * .29);
      arc(p, [p[0] + Math.cos(angle) * r, p[1] + Math.sin(angle) * r],
        width * .43, alpha * .78, seed + 911 * (i+1), forks > 3 && i === 1 ? 2 : 0);
    }
    stroke(pts, '#286fff', width * 6.2, alpha * .17);
    stroke(pts, '#359fff', width * 3.2, alpha * .55);
    stroke(pts, '#6bf2ff', width * 1.85, alpha * .93);
    stroke(pts, '#ffffff', width, alpha);
  }
  function sigil(x, y, r, alpha, phase) {
    ctx.save();
    ctx.translate(x,y);
    ctx.globalAlpha *= alpha;
    ctx.rotate(phase);
    ring(r,1,.8,'#8eceff');
    ring(r*.81,1,.65,'#84dbff');
    for (let i = 0; i < 32; ++i) {
      ctx.rotate(turn/32);
      if (i % 4 === 0) {
        stroke([[0,-1.067*r],[.038*r,-r],[0,-.928*r],[-.038*r,-r],[0,-1.067*r]],'#d6fbff',1.3,1);
        ring(r*.968,1.4,.75,'#b8ecff',-1.51,.66);
      }
      if (i % 2) {
        const d = .86*r, s = r*.044;
        const runes = [
          [[-s,-d],[0,-d-2*s],[s,-d],[0,-d-s],[-s,-d]],
          [[-s,-d-2*s],[0,-d-s],[s,-d-2*s],[0,-d-s],[0,-d]],
          [[-s,-d],[0,-d-s],[-s,-d-2*s],[s,-d-s],[s,-d]],
          [[-s,-d],[s,-d-2*s],[s,-d],[-s,-d-2*s]]
        ];
        stroke(runes[(i >> 1) % 4], '#aff8ff',1.3,.93);
      } else {
        stroke([[0,-r*.85],[0,-r*.9]], '#c2faff',1,.94);
      }
    }
    ctx.restore();
  }
  function charge(x, y, size, power, ms) {
    const r = Math.max(size * .55, 36) * (1 - power*.34);
    glow(x, y, r * 1.4, '#229bff', power * .85);
    ctx.save();
    ctx.translate(x,y);
    ring(r,.9,.53,'#76baff');
    ring(r,2.5,.85,'#a7ffff',-Math.PI/2,turn*power);
    const rand = random(3667);
    for (let i = 0; i < 28; ++i) {
      const k = (ms/560 + rand()) % 1;
      const a = rand()*turn + k*.4;
      const d = r*(1.85 - 1.75*k);
      const u = Math.cos(a), v = Math.sin(a);
      stroke([[d*u,d*v],[(d+12)*u,(d+12)*v]],'#acfaff',.6+rand(),Math.sin(k*Math.PI)*power);
    }
    for (let i = 0; i < 3; ++i) {
      const a = i * turn/3 + ms/300;
      arc([r*Math.cos(a),r*Math.sin(a)],[0,0],1.2,power,301*i+Math.floor(ms/74));
    }
    ctx.restore();
  }
  function impact(event, ms, calm) {
    const {x,y,size,power,chain,seed} = event;
    if (ms < 0 || ms > 840) return;
    const r = Math.max(57, size*.65)*(1+.32*power+.14*chain);
    ctx.save();
    ctx.translate(x,y);
    if (calm) {
      ring(12, 2, 1-ms/260,'#99efff');
      ctx.restore();
      return;
    }
    const k = clamp(ms/690), t = 1 - (1-k)**4;
    const bolt = (1-clamp(ms/335))**1.85;
    const seedFrame = seed + Math.min(2, Math.floor(ms/59))*176;
    const height = Math.min(163, r*2.5);
    const dx = r * (seed%2 ? -.26 : .34);
    const weight = (size < 105 ? 1.9 : 2.9) * (1 + power*.45);
    glow(0,-height*.48,r*.77,'#308bff',bolt*.74,1.65);
    arc([dx,-height],[0,0],weight,bolt,seedFrame,5);
    if (chain || power > .5) {
      for (const sign of [-1,1]) {
        const lag = sign > 0 ? 80 : 45;
        if (ms < lag) continue;
        const p = (1-clamp((ms-lag)/330))**1.7;
        const end = r*sign*(chain ? .66 : .93);
        arc([r*sign*1.22, -height*.94],[end,0],weight*.66,p,seedFrame+13*sign,3);
        arc([0,0],[end,0],weight*.48,p,seedFrame+183*sign,1);
        glow(end,0,r*.3,'#77f8ff',p,.42);
      }
    }
    glow(0,0,r*1.24,'#147dff',(1-k)**3);
    if (power > .6) sigil(0,0,r*(.43+.51*t),.81*Math.sin(Math.PI*k)**.7,-.16*t);
    const rand = random(seed * 7919);
    ctx.save();
    ctx.scale(1,.36);
    for (let i = 0; i < 11; i++) {
      const a = (i + rand()*.65) * turn / 11;
      const v = r * (.49 + rand()*.85);
      arc([0,0],[Math.cos(a)*v,Math.sin(a)*v],1.3,(1-k)**2,seed+i*103,1);
    }
    ring(r * (.11+1.08*t),7,(1-k)**2*.65,'#278aff');
    ring(r * (.11+1.08*t),2.3,(1-k)**1.2,'#b3faff');
    for (let i = 0; i < 7; i++) {
      ring(r * (.12+t*(.78+rand()*.57)),1.1,(1-k)**1.4,'#79cdff',i*turn/7+.19*k,.18+rand()*.42);
    }
    ctx.restore();
    for (let i = 0; i < 44+power*28; i++) {
      const a = rand()*turn, travel = r*(.35 + rand()*.94);
      const vx = travel * Math.cos(a), vy = travel * Math.sin(a)*.68;
      const weight = .6+rand()*1.8;
      const age = clamp(ms / (450 + rand()*380));
      if (age === 1) continue;
      const d = 1-(1-age)**2.8;
      const p = vx*d, q = vy*d+r*age*age*.58;
      const tail = .012 + .135*(1-age)**3;
      stroke([[p,q],[p-vx*tail,q-(vy+r*age)*tail]],i%5 ? '#99f7ff' : '#ffce78',weight,(1-age)**1.25);
    }
    ctx.restore();
  }
  function flash(event, ms) {
    if (ms < 0 || ms >= 300) return;
    const {x,y,size} = event;
    const opacity = (1-ms/300)**2;
    const r = Math.max(40,size*.35);
    glow(x,y,r*2,'#46a1ff',opacity,.21);
    glow(x,y,r*1.47,'#beffff',opacity,.055);
    glow(x,y,r*.52,'#efffff',opacity);
  }
  return {arc, sigil, charge, impact, flash};
}

const splash = (() => {
  const clamp = n => Math.max(0, Math.min(1, n));
  const tau = 2 * Math.PI;
  const ink = '#23182c';
  const milk = '#fffdf6';
  const gravity = 3920;

  function burst(power) {
    // All distances use a 200 px high splash. Time is in seconds.
    const height = 96 + 96 * power;
    const speed = Math.sqrt(2 * gravity * height);
    const jets = [
      [0, -.095, 1, 1],
      [.025, -.36, .7, .68],
      [.043, .41, .81, .76]
    ];
    if (power > .28) jets.push([.086, .14, .88, .82]);
    if (power > .62) jets.push([.11, -.55, .65, .55],[.126, .61, .58, .58]);
    const plumes = jets.map(([delay, drift, lift, weight]) => ({
      delay, vx: drift * speed, vy: lift * speed, r: (9.5 + 4.5 * power) * weight
    }));
    const drops = Array.from({length: 8 + Math.round(power * 16)}, (_, i) => {
      const spread = ((i * .618 + .14) % 1) * 2 - 1;
      const lift = .96 - .43 * Math.abs(spread) - .19 * ((i * .3) % 1);
      return {
        delay: .048 * (i % 3) + .009 * (i % 5),
        vx: spread * speed * .65, vy: lift * speed,
        r: (2.4 + 2.6 * ((i * .37) % 1)) * (1 + power * .34)
      };
    });
    return {plumes, drops, power};
  }

  function point(stream, t) {
    return {x: stream.vx * t, y: (.5 * gravity * t - stream.vy) * t};
  }

  // Sweep the neck along the same parabola as its tip, ending in a free drop.
  function strand(stream, t, power) {
    const life = 2 * stream.vy / gravity;
    if (t <= 0 || t >= life) return null;
    const head = point(stream,t);
    const radius = stream.r * clamp(t / .027) * clamp((life - t) / .1);
    const tail = Math.max(0, t - (.115 + power * .093) * clamp(1.8 - t / life * 3.95));
    const path = new Path2D();
    const end = point(stream,tail);
    const len = Math.hypot(head.x - end.x,head.y - end.y);
    if (len < radius * .55) {
      path.arc(head.x,head.y,radius,0,tau);
    } else {
      const pts = [];
      const length = t - tail;
      for (let i = 0; i <= 16; i++) {
        const u = i / 16, at = t - length * u;
        const p = point(stream,at);
        const angle = Math.atan2(gravity * at - stream.vy,stream.vx) + Math.PI / 2;
        const neck = .32 + .68 * Math.exp(-u * len / (1.4 * radius)) +
          .4 * u ** 3 * clamp(1 - tail / .1);
        const r = radius * (1 - (1 - neck) * clamp(len / (2 * radius)));
        pts.push({...p, angle, r, dx:r * Math.cos(angle), dy:r * Math.sin(angle)});
      }
      const first = pts[0], last = pts.at(-1);
      path.arc(first.x,first.y,first.r,first.angle - Math.PI,first.angle);
      for (const p of pts) path.lineTo(p.x + p.dx,p.y + p.dy);
      path.arc(last.x,last.y,last.r,last.angle,last.angle + Math.PI);
      for (const p of pts.reverse()) path.lineTo(p.x - p.dx,p.y - p.dy);
    }
    path.closePath();
    return {path,head,radius};
  }

  function paint(ctx, event, age) {
    ctx.save();
    ctx.lineCap = 'round';
    const seconds = age / 1000;
    for (const drop of event.drops) {
      const t = seconds - drop.delay;
      const life = 2 * drop.vy / gravity;
      if (t <= 0 || t >= life) continue;
      const p = point(drop,t);
      const r = drop.r * Math.min(1,t / .06,(life - t) / .096);
      const vy = t * gravity - drop.vy;
      ctx.beginPath();
      ctx.ellipse(p.x,p.y,r * (1 + Math.abs(vy) / 1200),r,
        Math.atan2(vy,drop.vx),0,tau);
      ctx.lineWidth = Math.min(r * .54,1.9);
      ctx.fillStyle = milk;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.stroke();
    }
    // Underpaint all outlines first for one connected splash at the point of contact.
    const jets = event.plumes.map(p => strand(p,seconds - p.delay,event.power)).filter(Boolean);
    ctx.lineJoin = 'round';
    ctx.fillStyle = milk;
    ctx.strokeStyle = ink;
    for (const {path,radius} of jets) {
      ctx.lineWidth = Math.min(4.6,radius * .8);
      ctx.stroke(path);
    }
    for (const {path} of jets) ctx.fill(path);
    for (const {head,radius} of jets) {
      if (radius <= 3.5) continue;
      ctx.beginPath();
      ctx.arc(head.x,head.y,radius * .64,.87 * Math.PI,1.29 * Math.PI);
      ctx.strokeStyle = '#d7dcf0';
      ctx.lineWidth = radius * .31;
      ctx.stroke();
    }
    ctx.restore();
  }

  return {burst, paint};
})();

function pinkGrip(cursor) {
  const find = s => cursor.querySelector(s);
  const body = find('.body'), drawing = find('.drawing'), middle = find('.middle');
  const edges = find('.edges'), inside = find('.inside'), hands = find('.hands');
  const grips = cursor.querySelectorAll('.grip');
  const clamp = x => Math.max(0, Math.min(1, x));
  const ease = x => 1 - (1 - clamp(x)) ** 3;
  const powerOf = ms => clamp((ms - 180) / 670);

  // The artwork uses the source's coordinates. Only the strip between y=248 and
  // y=409 bends under pressure. The unpressed pose always uses the intact drawing.
  function bend(amount) {
    if (Math.abs(amount) < .002) {
      drawing.removeAttribute('clip-path');
      middle.setAttribute('visibility','hidden');
      return;
    }
    drawing.setAttribute('clip-path','url(#pm-ends)');
    middle.setAttribute('visibility','visible');
    const l = 151.5 + 14 * amount, r = 247 - 14 * amount;
    const left = 'M151.5 247C151.5 283 ' + l + ' 279 ' + l + ' 323S151.5 373 151.5 410';
    const right = '247 410C247 374 ' + r + ' 371 ' + r + ' 332S247 279 247 247';
    inside.setAttribute('d',left + 'L' + right + 'Z');
    edges.setAttribute('d',left + 'M' + right);
  }

  function pose(duration, age = -1) {
    const energy = powerOf(duration);
    const recoil = age < 0 ? 1 : Math.exp(-age / 96) * Math.cos(age / 38);
    const pressIn = ease(duration / 95) * recoil;
    const retreat = clamp((age - 88) / 200);
    const reach = ease((duration - 150) / 176) * (1 - retreat * retreat * (3 - 2 * retreat));
    const squeeze = clamp((duration - 260) / 590) * recoil;
    const sx = 1 + .033 * pressIn, sy = 1 - .056 * pressIn + .06 * squeeze;
    body.setAttribute('transform','translate(199 96) scale(' + sx + ' ' + sy + ') translate(-199 -96)');
    bend(squeeze);
    hands.setAttribute('opacity',clamp(reach * 1.6));
    if (reach > 0) {
      const x = 199 - (54 - 14 * squeeze) * sx - 87 * (1 - reach);
      const curl = energy * clamp(1 - age / 200);
      const angle = 13 * (1 - reach) - 3 * curl;
      grips.forEach((grip,i) => {
        const y = 96 + (216 + 34 * i) * sy + (1 - reach) * 22;
        grip.setAttribute('transform','translate(' + x + ' ' + y + ') rotate(' + angle +
          ') scale(' + (1.23 - .3 * curl) + ' 1.17)');
      });
    }
  }
  return pose;
}
