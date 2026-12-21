import { OUTCOME_LABEL } from './dice';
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

function drawDie(ctx: CanvasRenderingContext2D, cx: number, cy: number, radius: number, progress: number, result: number, tens: boolean) {
  const remaining = (1-progress)**2;
  const n = faces[result].normal;
  const yFinal = -Math.atan2(n[0],n[2]);
  const xFinal = Math.atan2(n[1],Math.hypot(n[0],n[2]));
  const x = xFinal + remaining * Math.PI * (tens ? 8 : -7);
  const y = yFinal + remaining * Math.PI * (tens ? -7 : 9);
  const z = (tens ? -.2 : .17) + remaining*Math.PI*4;
  const bounce = Math.abs(Math.sin(progress*Math.PI*4))*remaining*radius*.7;
  ctx.fillStyle = `rgba(0,0,0,${.35 - remaining*.12})`;
  ctx.beginPath(); ctx.ellipse(cx,cy+radius*.79,radius*.98,radius*.23,0,0,Math.PI*2); ctx.fill();
  cy -= bounce;
  const transform = (v: Vec) => rotate(v,x,y,z);
  const project = (v: Vec): [number, number] => {
    const scale = radius*3.4/(3.4-v[2]);
    return [cx+v[0]*scale,cy-v[1]*scale];
  };
  const visible = faces.map(face => ({ face, normal: transform(face.normal), center: transform(face.center) }))
    .filter(face => face.normal[2] > 0.02).sort((a,b)=>a.center[2]-b.center[2]);
  for (const {face,normal,center} of visible) {
    const points = face.points.map(point=>project(transform(point)));
    const light = Math.max(.18,dot(normal,unit([-0.45,.65,1])));
    const hue = 211;
    const brightness = tens ? 9 : 0;
    const gradient = ctx.createLinearGradient(cx-radius,cy-radius,cx+radius,cy+radius);
    gradient.addColorStop(0,`hsl(${hue} 9% ${25+light*31+brightness}%)`);
    gradient.addColorStop(1,`hsl(${hue} 9% ${10+light*24+brightness}%)`);
    ctx.fillStyle = gradient;
    ctx.strokeStyle = `hsl(${hue} 10% ${35+light*28+brightness}%)`;
    ctx.lineWidth = Math.max(1,radius*.016);
    ctx.beginPath(); ctx.moveTo(...points[0]);
    for (const point of points.slice(1)) ctx.lineTo(...point);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    if (normal[2] > .21) {
      const [tx,ty] = project(center);
      ctx.fillStyle = '#f2f6fa';
      ctx.font = `700 ${Math.max(9,radius*.46*Math.sqrt(normal[2]))}px system-ui`;
      ctx.textAlign='center'; ctx.textBaseline='middle';
      ctx.fillText(tens ? String(face.index*10).padStart(2,'0') : String(face.index),tx,ty);
    }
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
  const calculation = document.createElement('span'); calculation.textContent=`W100 ${entry.natural} + ${entry.value}${entry.bonus ? ` + ${entry.bonus}` : ''} · ${OUTCOME_LABEL[entry.outcome]}`;
  result.append(title,total,calculation); overlay.append(canvas,result); document.body.append(overlay);
  const ctx=canvas.getContext('2d');
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const start=performance.now();
  const value=entry.natural%100;
  let raf=0;
  let done=false;
  const close=()=>{ if(done)return; done=true; cancelAnimationFrame(raf); clearTimeout(timeout); overlay.remove(); onDone?.(); };
  const timeout=window.setTimeout(close,DICE_DURATION);
  function frame(now: number) {
    const t=Math.min(1,(now-start)/2100);
    const p=reduced ? 1 : t;
    const travel=1-(1-p)**3;
    const w=overlay.clientWidth,h=overlay.clientHeight, dpr=Math.min(window.devicePixelRatio || 1,2);
    if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)) { canvas.width=Math.round(w*dpr); canvas.height=Math.round(h*dpr); }
    if(ctx) {
      ctx.setTransform(dpr,0,0,dpr,0,0); ctx.clearRect(0,0,w,h);
      const radius=Math.min(94,w*.12,h*.15);
      const left=w*.5-radius*1.22, right=w*.5+radius*1.22;
      const targetY=h*.41;
      drawDie(ctx,-radius+(left+radius)*travel,h*.16+(targetY-h*.16)*travel,radius,p,Math.floor(value/10),true);
      drawDie(ctx,w+radius+(right-w-radius)*travel,h*.63+(targetY-h*.63)*travel,radius,p,value%10,false);
    }
    if (p>=1 || !ctx) result.classList.add('visible');
    if (!done) raf=requestAnimationFrame(frame);
  }
  raf=requestAnimationFrame(frame);
  return close;
}
