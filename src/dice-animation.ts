import { damageText, OUTCOME_LABEL } from './dice';
import type { LogEntry } from './validate';
import './dice-animation.css';

type Vec = [number, number, number];
type Face = { points: Vec[]; normal: Vec; center: Vec; index: number };
const dot = (a: Vec, b: Vec) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const subtract = (a: Vec, b: Vec): Vec => [a[0]-b[0], a[1]-b[1], a[2]-b[2]];
const cross = (a: Vec, b: Vec): Vec => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
const unit = (v: Vec): Vec => { const length = Math.hypot(...v); return [v[0]/length,v[1]/length,v[2]/length]; };

// A ten-faced pentagonal trapezohedron (the usual percentile die shape).
const height = .84;
const offset = height * (1-Math.cos(Math.PI/5))/(1+Math.cos(Math.PI/5));
const ring: Vec[] = Array.from({ length: 10 }, (_, i) => [Math.cos(i*Math.PI/5), Math.sin(i*Math.PI/5), i%2 ? offset : -offset]);
const faces: Face[] = ring.map((point, index) => {
  const points: Vec[] = [[0,0,index%2 ? -height : height],ring[(index+9)%10],point,ring[(index+1)%10]];
  const center: Vec = [points.reduce((s,p)=>s+p[0],0)/4, points.reduce((s,p)=>s+p[1],0)/4, points.reduce((s,p)=>s+p[2],0)/4];
  let normal = unit(cross(subtract(points[1],points[0]),subtract(points[2],points[0])));
  if (dot(normal,center)<0) normal = [-normal[0],-normal[1],-normal[2]];
  return { points, normal, center, index };
});

function rotate(v: Vec, x: number, y: number, z: number): Vec {
  const cy=Math.cos(y), sy=Math.sin(y), cx=Math.cos(x), sx=Math.sin(x), cz=Math.cos(z), sz=Math.sin(z);
  const a=v[0]*cy+v[2]*sy, b=v[1], c=-v[0]*sy+v[2]*cy;
  const d=b*cx-c*sx, e=b*sx+c*cx;
  return [a*cz-d*sz,a*sz+d*cz,e];
}

function drawDie(ctx: CanvasRenderingContext2D, cx: number, cy: number, radius: number, progress: number, result: number, tens: boolean, damage = false) {
  // The pole of each kite defines its local up direction. Align the winning face
  // with the camera, then rotate around its normal so its number lands upright.
  const up = (face: Face) => unit(subtract(face.points[0], face.points[2]));
  const n = faces[result].normal;
  const yFinal = -Math.atan2(n[0],n[2]);
  const xFinal = Math.atan2(n[1],Math.hypot(n[0],n[2]));
  const pole = rotate(up(faces[result]),xFinal,yFinal,0);
  const remaining = (1-progress)**2;
  const spin = remaining*Math.PI;
  const x = xFinal + spin*(tens ? 4.4 : -5.2);
  const y = yFinal + spin*(tens ? -5.1 : 4.5);
  const z = Math.atan2(pole[0],pole[1]) + (tens ? -.09 : .08) + spin*1.35;
  // Successively shorter, lower parabolic hops.
  const impacts = [0,.38,.65,.83,.94,1];
  let lift = 0;
  for (let i=1;i<impacts.length;i++) {
    const dt = impacts[i]-impacts[i-1];
    const t = (progress-impacts[i-1])/dt;
    if (t>=0 && t<=1) lift = 24*dt*dt*t*(1-t);
  }
  ctx.save();
  ctx.translate(cx,cy+radius*.79);
  ctx.scale(radius*(1+lift*.28),radius*.28);
  const shadow=ctx.createRadialGradient(0,0,0,0,0,1.15);
  shadow.addColorStop(0,`rgba(0,0,0,${.72-lift*.45})`);
  shadow.addColorStop(1,'transparent');
  ctx.fillStyle=shadow; ctx.fillRect(-1.2,-1.2,2.4,2.4); ctx.restore();
  cy -= lift*radius;
  radius *= 1 + lift*.09;
  const transform = (v: Vec) => rotate(v,x,y,z);
  const project = (v: Vec): [number, number] => {
    const scale = radius*3.4/(3.4-v[2]);
    return [cx+v[0]*scale,cy-v[1]*scale];
  };
  const visible = faces.map(face => ({ face, normal: transform(face.normal), center: transform(face.center) }))
    .filter(face => face.normal[2]*3.4 > dot(face.normal,face.center)).sort((a,b)=>a.center[2]-b.center[2]);
  for (const {face,normal,center} of visible) {
    const points = face.points.map(point=>project(transform(point)));
    const light = Math.max(.18,dot(normal,unit([-0.45,.65,1])));
    const gloss = Math.pow(Math.max(0,dot(normal,unit([-.25,.32,1]))),14);
    const base = (tens ? 12 : 6) + light*19;
    const gradient = ctx.createLinearGradient(...points[0],...points[2]);
    gradient.addColorStop(0,`hsl(208 13% ${base+gloss*34+12}%)`);
    gradient.addColorStop(.52,`hsl(210 15% ${base+gloss*17}%)`);
    gradient.addColorStop(1,`hsl(214 17% ${base-6}%)`);
    ctx.fillStyle = gradient;
    ctx.strokeStyle = `hsl(205 16% ${32+light*48}%)`;
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(1,radius*.019);
    ctx.beginPath(); ctx.moveTo(...points[0]);
    for (const point of points.slice(1)) ctx.lineTo(...point);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.save();
    ctx.clip();
    const [tx,ty] = project(center);
    ctx.beginPath();
    for (const [px,py] of points) ctx.lineTo(tx+(px-tx)*.87,ty+(py-ty)*.87);
    ctx.closePath(); ctx.lineWidth=.8; ctx.strokeStyle='#e7f2ff55'; ctx.stroke();
    // Jacobian of the perspective projection, evaluated in the face tangent plane.
    const vertical=transform(up(face));
    const horizontal=cross(vertical,normal);
    const distance=3.4-center[2];
    const tangent = (v: Vec): [number,number] => [
      (v[0]+center[0]*v[2]/distance)*3.4/distance,
      -(v[1]+center[1]*v[2]/distance)*3.4/distance,
    ];
    const [a,b]=tangent(horizontal), [c,d]=tangent(vertical);
    ctx.transform(a,b,-c,-d,tx,ty);
    const number=tens ? String(face.index*10).padStart(2,'0') : String(damage && !face.index ? 10 : face.index);
    ctx.font = `bold ${radius*(tens || damage ? .37 : .43)}px system-ui`;
    ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.strokeStyle='#0a111c'; ctx.lineWidth=radius*.025;
    ctx.strokeText(number,0,0);
    ctx.fillStyle='#f6fbff'; ctx.fillText(number,0,0);
    if (!tens && (number==='6'||number==='9')) ctx.fillRect(-radius*.08,radius*.19,radius*.16,radius*.016);
    ctx.restore();
  }
}

export const DICE_DURATION = 4200;

/** A visual roll of the exact W100 value from the shared roll event. */
export function playDice(entry: LogEntry, onDone?: () => void): () => void {
  const overlay = document.createElement('div'); overlay.className='dice-overlay';
  const canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden','true');
  const result = document.createElement('div'); result.className=`dice-outcome ${entry.outcome}`;
  result.setAttribute('role','status');
  const title = document.createElement('span'); title.textContent=`${entry.char} · ${entry.skill}`;
  const total = document.createElement('strong'); total.textContent=String(entry.total);
  const modifier = entry.under ? -entry.bonus : entry.bonus;
  const calculation = document.createElement('span'); calculation.textContent=`W100 ${entry.natural} ${entry.under ? '−' : '+'} ${entry.value}${entry.modifier ? ' ' + (entry.modifier > 0 ? '+' : '') + entry.modifier : ''}${modifier ? ` ${modifier>0?'+':'−'} ${Math.abs(modifier)}` : ''} gegen ${entry.target} · ${OUTCOME_LABEL[entry.outcome]}`;
  result.append(title,total,calculation);
  if (entry.attack) {
    const damage = document.createElement('b');
    damage.textContent = damageText(entry);
    result.append(damage);
  }
  overlay.append(canvas,result); document.body.append(overlay);
  const ctx=canvas.getContext('2d');
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const start=performance.now();
  const value=entry.natural%100;
  let raf=0;
  let done=false;
  const close=()=>{ if(done)return; done=true; cancelAnimationFrame(raf); clearTimeout(timeout); overlay.remove(); onDone?.(); };
  const timeout=window.setTimeout(close,DICE_DURATION);
  function frame(now: number) {
    const t=Math.max(0,Math.min(1,(now-start)/1950));
    const p=reduced ? 1 : t;
    const travel=1-(1-p)**2;
    const w=overlay.clientWidth,h=overlay.clientHeight, dpr=Math.min(window.devicePixelRatio || 1,2);
    if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)) { canvas.width=Math.round(w*dpr); canvas.height=Math.round(h*dpr); }
    if(ctx) {
      ctx.setTransform(dpr,0,0,dpr,0,0); ctx.clearRect(0,0,w,h);
      const radius=Math.min(94,w*.12,h*.15);
      const left=w*.5-radius*1.22, right=w*.5+radius*1.22;
      const targetY=h*.41;
      drawDie(ctx,-radius+(left+radius)*travel,h*.29+(targetY-h*.29)*travel,radius,p,Math.floor(value/10),true);
      drawDie(ctx,w+radius+(right-w-radius)*travel,h*.63+(targetY-h*.63)*travel,radius,p,value%10,false);
      if (entry.damage && entry.weaponClass) {
        const d = Math.min(1,Math.max(0,(p-.52)/.48));
        drawDie(ctx, w*.5, -radius+(h*.16+radius)*(1-(1-d)**2),radius*.64,d,(entry.damage-entry.weaponClass)%10,false,true);
      }
    }
    if (p>=1 || !ctx) result.classList.add('visible');
    if (!done && p<1) raf=requestAnimationFrame(frame);
  }
  raf=requestAnimationFrame(frame);
  return close;
}
