'use strict';
(() => {
const $=q=>document.querySelector(q);
const root=document.documentElement,stage=$('#stage'),field=$('#field'),hero=$('#hero'),pointer=$('#pointer');
const help=$('#help'), themes=$('#themes'), size=$('#size'),play=$('#play'), trail=$('#trail'),sound=$('#sound');
const sky=$('#sky').getContext('2d'),aura=$('#aura').getContext('2d'),dust=$('#dust').getContext('2d'),fx=$('#fx').getContext('2d');
const items=[
 {id:'blade',name:'青锋',en:'Jade Blade',desc:'剑气斩击',tip:[16,12],rgb:'104,248,213',hue:'#68f8d5',light:'#acfff0',a:'#00e8bd',b:'#0084b9',c:'#ffcf73',base:'#060e18',pitch:[1175,1760,2349]},
 {id:'paw',name:'奶糖',en:'Sugar Paw',desc:'软萌爪印',tip:[140,155],rgb:'255,160,199',hue:'#ffa0c7',light:'#ffebdb',a:'#ff528a',b:'#b04be7',c:'#ffcb90',base:'#190e1a',pitch:[523,784,1047]},
 {id:'butterfly',name:'幻蝶',en:'Luna Wings',desc:'蝶影流光',tip:[128,126],rgb:'199,161,255',hue:'#c7a1ff',light:'#f9c8ff',a:'#a464ff',b:'#475eff',c:'#79eaff',base:'#0e0b1e',pitch:[880,1319,1976]},
 {id:'star',name:'流火',en:'Solar Rush',desc:'星火迸发',tip:[99,98],rgb:'255,193,99',hue:'#ffc163',light:'#fff4bc',a:'#ff8514',b:'#ff3737',c:'#ffb848',base:'#170e11',pitch:[659,988,1319]},
 {id:'hammer',name:'雷神之锤',en:'Thunder Hammer',desc:'蓄力落雷',tip:[9,103],rgb:'109,218,255',hue:'#6ddaff',light:'#ceffff',a:'#168eff',b:'#495cf7',c:'#ffc060',base:'#07122f',pitch:[148,397,880],onRelease:true},
 {id:'pink',name:'粉色线稿',en:'Pink Splash',desc:'双手挤压',tip:[128,10],rgb:'255,155,204',hue:'#ff9bcc',light:'#fffdf6',a:'#e4559c',b:'#815bce',c:'#ffe0e8',base:'#20132f',pitch:[450,684,870],onRelease:true}
];
const electric=lightning(fx);
const marks=['shard','heart','fly','sun','bolt','drop'];
const TAU=Math.PI*2, rand=Math.random, sin=Math.sin,cos=Math.cos;
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),out=t=>1-(1-clamp(t))**3;
const ease=t=>.5-.5*cos(Math.PI*clamp(t));
let manualCalm=false;
const platformMotion=matchMedia('(prefers-reduced-motion: reduce)');
const motion={get matches(){return manualCalm||platformMotion.matches}};
const touch=matchMedia('(hover:none) and (pointer:coarse)');
const rg=(a,b,r=rand)=>a+(b-a)*r(),part=(arr,r=rand)=>arr[Math.floor(r()*arr.length)];
function seeded(s){return ()=>((s=(Math.imul(1664525,s)+1013904223)>>>0)/4294967296)}
let W=0,H=0,S=0,X=0,Y=0,dpr=1,idx=0,theme=items[0],live=false,down=false,demo=null;
let reduced=motion.matches,trailOn=!reduced, muted=true, particles=[],track=[],hits=[],twinkles=[],cursor,frame=0;
let tipX=W/2,tipY=H/2,active=null,press=0,prevHit=-1000;
function art(item){
 const d=document.createElement('div');d.className='piece';
 d.append($('#'+item.id).content.cloneNode(true));return d;
}
// The desktop host uses a dedicated WebView2 profile and local origin.
const all=q=>[...document.querySelectorAll(q)];
const sceneUrls=items.map(item=>'../preview/scenes/'+item.id+'.webp');
const surfaces=['scene','sky','light','dark'];
const backgrounds=$('#surfaces'),panel=$('.panel'),shelf=$('#shelf'),profiles=$('#profiles');
const powerButtons=all('[data-power]'),duration=$('#duration'),volume=$('#volume');
const effect=$('#effect'),calm=$('#calm'),remember=$('#remember');
const icons=(name)=>'<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><use href="#ico-'+name+'"/></svg>';
const storageKey='plumouse.studio.v1';
const keys=['theme','size','power','effects','trail','length','sound','volume','bg'];
function valid(s) {
 return s&&Number.isInteger(s.theme)&&!!items[s.theme]&&[0,1,2].includes(s.power)
  &&[s.effects,s.trail,s.sound].every(b=>typeof b==='boolean')
  &&[s.size,s.length,s.volume].every(Number.isInteger)
  &&s.size>=24&&s.size<=96&&s.size%4===0&&s.length>=1&&s.length<=9
  &&s.volume>=1&&s.volume<=100&&surfaces.includes(s.bg);
}
function loadLibrary(){
 let data={};
 try{data=JSON.parse(localStorage.getItem(storageKey))||{}}catch{}
 return {
  likes:Array.isArray(data.likes)?data.likes.filter(n=>Number.isInteger(n)&&items[n]):[],
  presets:Array.isArray(data.presets)?data.presets.filter(s=>valid(s)&&typeof s.name==='string'):[],
  last:valid(data.last)?data.last:null,remember:data.remember!==false,
  calm:!!data.calm,view:data.view==='list'?'list':'grid'
 };
}
let tab='all',effects=true,power=1,toastTimer,saveQueued=false;
const state=loadLibrary();
const snapshot=()=>({theme:idx,size:+size.value,power,effects,trail:requestedTrail,length:+duration.value,sound:!muted,volume:+volume.value,bg:stage.dataset.bg});
function same(config){
 const current=snapshot();
 return keys.every(k=>current[k]===config[k]);
}
function saveLibrary(){
 state.last=state.remember?snapshot():null;
 try{localStorage.setItem(storageKey,JSON.stringify(state));return true}
 catch{return false}
}
function modified(){
 if(tab==='saved')markSelections();
 if(!saveQueued){
  saveQueued=true;
  queueMicrotask(()=>{saveQueued=false;desktop?.refresh();saveLibrary()});
 }
}
function notify(text,action='',fn=null){
 const t=$('#toast'),b=$('#toast button');
 clearTimeout(toastTimer);
 $('#toast span').textContent=text;b.textContent=action;b.hidden=!action;
 b.onclick=()=>{t.hidden=true;fn?.()};
 t.hidden=false;toastTimer=setTimeout(()=>t.hidden=true,action?5400:2400);
}
function option(group,key,value){
 for(const b of group)b.setAttribute('aria-pressed',String(b.dataset[key]===String(value)));
}
function tileFor(i,profile=null){
 const item=items[i],wrap=document.createElement('article'),button=document.createElement('button');
 const action=document.createElement('button');
 wrap.className='tile';wrap.style.setProperty('--t',item.rgb);
 wrap.style.setProperty('--cover','url("'+sceneUrls[i]+'")');
 button.type='button';button.className='theme';button.setAttribute('aria-pressed','false');
 button.innerHTML='<span class="thumb"></span><span class="info"><b></b><small></small></span><span class="check">'+icons('check')+'</span>';
 button.querySelector('b').textContent=profile?profile.name:item.name;
 button.querySelector('small').textContent=profile?item.name+' · '+profile.size+' px':item.desc;
 if(profile)button.title=profile.name;
 const thumb=button.firstElementChild;
 if(item.id==='pink'){
   thumb.innerHTML='<span class="mature">18+</span>';
   button.title=(profile?profile.name+' · ':'')+'粉色线稿含成人图案，选择后预览';
 }else thumb.append(art(item));
 for(let j=1;j<4;j++)thumb.insertAdjacentHTML('beforeend','<svg class="glint g'+j+'" viewBox="-15 -15 30 30" aria-hidden="true"><use href="#gleam"/></svg>');
 action.type='button';action.className='miniaction '+(profile?'delete':'heart');action.innerHTML=icons(profile?'trash':'heart');
 if(profile){
  action.title='移除方案「'+profile.name+'」';action.setAttribute('aria-label',action.title);
  button.addEventListener('click',()=>{apply(profile);notify('已载入「'+profile.name+'」')});
  action.addEventListener('click',()=>{
   const at=state.presets.indexOf(profile);
   if(at<0)return;
   state.presets.splice(at,1);saveLibrary();showShelf();
   notify('已移除方案','撤销',()=>{
    if(state.presets.every(s=>s.name!==profile.name))state.presets.splice(at,0,profile);
    saveLibrary();showShelf();
   });
  });
 }else{
  button.dataset.choice=item.name;
  button.addEventListener('click',()=>choose(i));
  action.addEventListener('click',()=>{
    const liked=state.likes.includes(i);
    state.likes=liked?state.likes.filter(j=>i!==j):[...state.likes,i];
    const saved=saveLibrary();showShelf();
    notify(!saved?'收藏仅在本次预览有效':item.name+(liked?'已移出收藏':'已加入收藏'));
  });
 }
 wrap.append(button,action);return wrap;
}
function markSelections(){
 all('#themes .theme').forEach((button,i)=>button.setAttribute('aria-pressed',String(i===idx)));
 all('#profiles .theme').forEach((button,i)=>button.setAttribute('aria-pressed',String(!!state.presets[i]&&same(state.presets[i]))));
}
function showShelf(){
 option(all('nav button'),'tab',tab);option(all('.views button'),'view',state.view);
 shelf.dataset.view=state.view;
 const hasProfiles=tab==='saved',favorite=tab==='favorites';
 $('#shelf-title').textContent=hasProfiles?'我的方案':favorite?'我的收藏':'全部指针';
 const n=hasProfiles?state.presets.length:favorite?state.likes.length:items.length;
 $('#count').textContent=n;themes.hidden=hasProfiles;profiles.hidden=!hasProfiles;
 [...themes.children].forEach((tile,i)=>{
   const liked=state.likes.includes(i),action=tile.lastElementChild;
   action.setAttribute('aria-pressed',String(liked));action.title=liked?'取消收藏':'收藏';
   action.setAttribute('aria-label',action.title+items[i].name);tile.hidden=favorite&&!liked;
 });
 profiles.replaceChildren(...(hasProfiles?state.presets.map(p=>tileFor(p.theme,p)):[]));
 $('#empty').hidden=n>0;
 $('#empty p').textContent=hasProfiles?'调整好指针后，点击「保存方案」即可在这里找到它。':'点一下指针卡片上的爱心，把喜欢的指针收在这里。';
 markSelections();
}
function openShelf(next){
 tab=next;showShelf();
 if(window.innerWidth<=820)shelf.closest('section').scrollIntoView({block:'nearest'});
}
items.forEach((item,i)=>themes.append(tileFor(i)));
all('nav button').forEach(b=>b.onclick=()=>openShelf(b.dataset.tab));
all('.views button').forEach(b=>b.onclick=()=>{state.view=b.dataset.view;showShelf();saveLibrary()});
$('#empty button').onclick=()=>openShelf('all');
window.addEventListener('storage',event=>{
 if(event.key!==storageKey)return;
 const other=loadLibrary();
 state.likes=other.likes;state.presets=other.presets;showShelf();
});
function background(mode){
 stage.dataset.bg=mode;option(all('#surfaces button'),'bg',mode);
 modified();
}
function surfaceMenu(open){
 backgrounds.hidden=!open;$('#background').setAttribute('aria-expanded',String(open));
}
$('#background').onclick=()=>surfaceMenu(backgrounds.hidden);
all('#surfaces button').forEach(b=>b.onclick=()=>{background(b.dataset.bg);surfaceMenu(false);$('#background').focus({preventScroll:true})});
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.stage-tools'))surfaceMenu(false)});
document.addEventListener('focusin',e=>{if(!e.target.closest('.stage-tools'))surfaceMenu(false)});
function setPower(value){
 power=value;option(powerButtons,'power',power);modified();
}
function setEffects(on){
 effects=on;
 effect.setAttribute('aria-checked',String(on));effect.closest('.block').classList.toggle('disabled',!on);
 for(const b of powerButtons)b.disabled=!on;
 if(!on){hits=[];particles=particles.filter(p=>p.trail);paintEffects(performance.now())}
 modified();setHint();
}
effect.onclick=()=>setEffects(!effects);
powerButtons.forEach(b=>b.onclick=()=>setPower(+b.dataset.power));
function adjustSlider(el){
 const percent=(+el.value-Number(el.min))/(Number(el.max)-Number(el.min))*100;
 el.style.setProperty('--progress',percent+'%');
 if(el===volume)el.setAttribute('aria-valuetext',el.value+'%');
}
for(const el of [duration,volume])el.addEventListener('input',()=>{adjustSlider(el);modified()});
volume.addEventListener('change',()=>playSound());
let requestedTrail=true;
function apply(config){
 duration.value=config.length;volume.value=config.volume;size.value=config.size;
 adjustSlider(duration);adjustSlider(volume);adjustSize();
 setTrail(config.trail);setPower(config.power);setEffects(config.effects);mute(!config.sound,true);
 background(config.bg);choose(config.theme);saveLibrary();
}
$('#reset').onclick=()=>{
 apply({theme:idx,size:56,power:1,effects:true,trail:true,length:6,sound:false,volume:45,bg:'scene'});
 notify('已恢复默认效果');
};
// Dialogs and saved configurations
const prefs=$('#prefs'),about=$('#about'),saveDialog=$('#saveDialog'),presetName=$('#presetName');
function showDialog(dialog){
 if(demo)stopDemo();
 cancelPointer();surfaceMenu(false);$('#toast').hidden=true;
 dialog.showModal();
}
function updatePrefs(){
 root.dataset.calm=String(motion.matches);
 remember.setAttribute('aria-checked',String(state.remember));
 calm.setAttribute('aria-checked',String(motion.matches));calm.disabled=platformMotion.matches;
 $('#calmHint').textContent=platformMotion.matches?'已跟随系统的减少动态效果设置。':'关闭背景漂浮和拖尾，简化点击动画。';
}
$('#identity').onclick=()=>showDialog(about);
$('#settings').onclick=()=>showDialog(prefs);
$('.about-entry').onclick=()=>{prefs.close();showDialog(about)};
remember.onclick=()=>{state.remember=!state.remember;updatePrefs();saveLibrary()};
calm.onclick=()=>{manualCalm=state.calm=!state.calm;syncMotion();updatePrefs();saveLibrary()};
for(const dialog of all('dialog:not(#help)')){
 dialog.querySelector('.x').onclick=()=>dialog.close();
 dialog.onclick=e=>{if(e.target===dialog&&!dialog.matches(':hover'))dialog.close()};
}
$('#saveDialog .cancel').onclick=()=>saveDialog.close();
function matchingPreset(){
 return state.presets.findIndex(p=>p.name===presetName.value.trim());
}
function updateSaveForm(){
 const duplicate=matchingPreset()!==-1;
 $('#saveNote').textContent=duplicate?'保存后将更新同名方案。':'保存在本机，可从「我的方案」随时切换。';
 $('#saveForm .primary').textContent=duplicate?'更新方案':'保存';
 presetName.setCustomValidity(presetName.value.trim()?'':'请输入方案名称');
}
$('#save').onclick=()=>{
 $('#sample').replaceChildren(art(theme));
 $('.save-sample b').textContent=theme.name;
 $('.save-sample p').textContent=size.value+' px · '+(effects?['轻柔','标准','强烈'][power]+'特效':'无特效')+' · '+(trailOn?'有拖尾':'无拖尾');
 const base=theme.name+' · '+size.value+' px';
 let n=1;
 presetName.value=base;
 while(matchingPreset()!==-1)presetName.value=base+' ('+(++n)+')';
 updateSaveForm();showDialog(saveDialog);presetName.select();
};
presetName.oninput=updateSaveForm;
$('#saveForm').onsubmit=e=>{
 e.preventDefault();
 const at=matchingPreset(),entry={...snapshot(),name:presetName.value.trim()};
 if(!entry.name){updateSaveForm();presetName.reportValidity();return}
 if(at!==-1)state.presets.splice(at,1);
 state.presets.unshift(entry);
 const stored=saveLibrary();
 saveDialog.close();showShelf();
 notify(stored?(at===-1?'已保存到「我的方案」':'方案已更新'):'存储不可用，仅本次预览有效','查看',()=>openShelf('saved'));
};
// Particle engine
function dot(c,x,y,r,col,opacity){
 c.globalAlpha=clamp(opacity);c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,TAU);c.fill();
}
function glow(c,x,y,r,col,alpha,stretch=1,angle=0){
 if(r<=0||alpha<=0)return;
 c.save();c.translate(x,y);c.rotate(angle);c.scale(1,stretch);
 let g=c.createRadialGradient(0,0,0,0,0,r);
 g.addColorStop(0,col);g.addColorStop(.23,col+'99');g.addColorStop(.55,col+'3d');g.addColorStop(1,col+'00');
 c.globalAlpha=clamp(alpha);c.fillStyle=g;c.fillRect(-r,-r,r*2,r*2);c.restore();
}
function star(c,x,y,r,col,opacity,rot=0,scale=1){
 if(r<=0)return;
 c.save();c.translate(x,y);c.rotate(rot);c.scale(scale,1);c.globalAlpha=clamp(opacity);
 c.fillStyle=col;c.beginPath();c.moveTo(0,-r);
 for(let m=0;m<4;m++){
  c.bezierCurveTo(.09*r,-.13*r,.1*r,-.11*r,r,0);c.rotate(TAU/4);
 }
 c.closePath();c.fill();c.restore();
}
function form(c,shape,x,y,r,col,opacity,rot=0,stretch=1){
 if(r<=0||opacity<=0)return;
 c.save();c.translate(x,y);c.rotate(rot);c.scale(r*stretch,r);c.globalAlpha=clamp(opacity);c.fillStyle=col;
 if(shape==='heart')c.fill(heart);
 else if(shape==='fly')c.fill(fly);
 else if(shape==='stamp')c.fill(stamp);
 else if(shape==='sun')c.fill(sun);
 else if(shape==='bolt')c.fill(bolt);
 else if(shape==='drop')c.fill(drop);
 else{c.beginPath();c.moveTo(-1,0);c.lineTo(.34,-.18);c.lineTo(.97,0);c.lineTo(.25,.07);c.fill();
 c.fillStyle='#edffff';c.globalAlpha*=.85;c.beginPath();c.moveTo(-1,0);c.lineTo(.34,-.18);c.lineTo(.23,-.05);c.fill();}
 c.restore();
}
const bolt=new Path2D('M.11-1L-.73 .12H-.13L-.43 1 .74-.21H.15L.52-1Z');
const drop=new Path2D('M0-1C-.2-.59-.68-.03-.68 .32A.68 .68 0 1 0 .68 .32C.68-.03 .2-.59 0-1Z');
const heart=new Path2D('M0-.22C-.62-1.3-1.83-.16 0 1C1.83-.16 .62-1.3 0-.22');
const fly=new Path2D('M0 0C-.35-.7-1.3-1.3-.94-.49Q-.99-.18-.6-.03Q-1 .4-.57 .52L-.61 .99L-.39 .61Q-.1 .71 0 .14Q.1 .71 .39 .61L.61 .99L.57 .52Q1 .4 .6-.03Q.99-.18 .94-.49Q1.3-1.3 .35-.7 0 0');
const stamp=new Path2D('M-.19.62C-1 .85-.49.17-.28.01Q0-.27 .28.01C.49.17 1 .85 .19.62Q0 .51-.19 .62');
for(const [x,y,a] of [[-.63,-.15,-.42],[-.24,-.54,-.25],[.24,-.54,.25],[.63,-.15,.42]]){
 const bean=new Path2D();bean.ellipse(x,y,.177,.24,a,0,TAU);stamp.addPath(bean);
}
const sun=new Path2D();
for(let i=0;i<10;i++){
 let a=i*TAU/10-Math.PI/2, r=i%2?.49:1;
 sun.lineTo(cos(a)*r,sin(a)*r);
}
sun.closePath();
// Paint the sky only on a theme or size change. The moving specks have a separate small update pass.
function backdrop(){
 const r=seeded(733+idx),{base,a,b,c,hue,light}=theme;
 const rr=(lo,hi)=>rg(lo,hi,r);
 sky.globalAlpha=1;sky.fillStyle=base;sky.fillRect(0,0,W,H);
 sky.globalCompositeOperation='lighter';
 const angle=idx===3?.42:-.42;
 glow(sky,X,Y,S*2.3,b,.16,.45,angle);
 glow(sky,X+.24*S,Y-.1*S,S*1.34,a,.24,.65,angle);
 glow(sky,X-.1*S,Y+.12*S,S*.77,b,.24,.77,angle);
 glow(sky,X,Y,S*.92,a,.22,.87);
 glow(sky,X,Y,S*.41,a,.24);
 glow(sky,X-.31*S,Y-.34*S,S*.37,a,.28);
 glow(sky,X-.61*S,Y+.38*S,S*.66,a,.13,.48,angle);
 glow(sky,X+.7*S,Y-.49*S,S*1.17,b,.16,.39,angle);
 glow(sky,X+W*.42,Y+H*.16,W*.36,a,.055,.68);
 for(let k=0;k<30;k++){
  const u=rr(-1.65,1.65),v=rr(-.33,.31);
  glow(sky,X+u*S,Y+(v+.49*u*Math.sign(angle)+.2*sin(u*3.7))*S,rr(.09,.53)*S,r()<.47?a:b,rr(.025,.079),rr(.28,.8),angle);
 }
 // Soft beams and scattered tiny stars, not part of the pointer hit map.
 for(let n=0;n<90;n++){
  const x=X+rr(-1.7,1.7)*S;
  glow(sky,x,Y+rr(-.8,.8)*S,S*rr(.32,1.1),r()<.7?b:a,rr(.004,.022),rr(.001,.045),angle-.09);
 }
 twinkles=[];
 for(let n=0;n<Math.min(1450,W*H/630);n++){
  const x=r()*W,y=r()*H,d=Math.hypot((x-X)/W*1.5,(y-Y)/H);
  const z=1-clamp(d),rad=.28+1.55*(r()**9),opacity=(r()**2*.75+.13)*(.25+z);
  const col=part([hue,light,b,a,'#ffffff',c],r);
  if(r()<.09&&d<.64){twinkles.push({x,y,rad,opacity,col,t:rr(0,TAU)});continue}
  if(rad>1.22)glow(sky,x,y,6*rad,col,.31*opacity);
  dot(sky,x,y,rad,col,opacity);
 }
 sky.globalAlpha=1;sky.globalCompositeOperation='source-over';
 const v=sky.createRadialGradient(X,Y,S*.48,X,Y,Math.max(W*.63,H*.64,S*.56));
 v.addColorStop(0,'#02030a00');v.addColorStop(1,'#05071080');sky.fillStyle=v;sky.fillRect(0,0,W,H);
 // Airborne flecks and calligraphic light ribbons. Coordinates are relative to the large cursor.
 const p=aura;
 p.clearRect(0,0,W,H);p.save();p.translate(X,Y);p.scale(S/320,S/320);p.globalCompositeOperation='lighter';
 function streak(points,col,width,alpha,shine=false){
   const g=p.createLinearGradient(points[0],points[1],points[6],points[7]);
   g.addColorStop(0,col+'00');g.addColorStop(.28,col+'70');g.addColorStop(.52,col);g.addColorStop(.8,col+'91');g.addColorStop(1,col+'00');
   p.globalAlpha=alpha;p.strokeStyle=g;p.lineWidth=width;p.beginPath();
   p.moveTo(points[0],points[1]);p.bezierCurveTo(...points.slice(2));p.stroke();
   if(shine){p.globalAlpha=alpha*.19;p.lineWidth=width+5;p.stroke();p.globalAlpha=alpha*.09;p.lineWidth=width+15;p.stroke()}
 }
 const sweep=idx===3?1:-1;
 for(let k=0;k<58;k++){
  const e=k/58;
  streak([-820,148*e-82,-298,480*e-292,164,-375*e+230,810,-222*e-8],
    k%2?a:b,rr(.35,1.6),.017+.024*sin(Math.PI*e));
 }
 if(idx===0){
  // Crescent edges over an inclined, open ellipse.
  p.save();p.rotate(-.43);
  for(let sign of [1,-1]){
    p.save();if(sign<0){p.rotate(Math.PI);p.scale(.93,.88)}
    for(let i=0;i<26;i++){
     let t=rr(0,1);
     streak([-385-204*t,-60+83*t,-218+60*t,143+101*t,211,122-84*t,379+117*t,-58-114*t],
      i%4===0?b:a,rr(1,6),rr(.022,.061));
    }
    streak([-545,-67,-217,219,246,84,525,-223],a,1.65,.4,true);
    streak([-464,-84,-207,182,222,113,432,-179],hue,.76,.73);
    streak([-323,51,-142,133,287,61,423,-128],light,1.8,.62,true);
    streak([-307,32,-42,183,286,32,411,-115],a,1.1,.48,true);
    streak([-450,195,-284,50,19,203,474,-92],b,1,.36);
    streak([-288,88,-45,174,256,60,358,-54],hue,.74,.39);
    streak([-320,135,13,134,217,76,366,-52],c,.67,.37);
    p.restore();
  }
  p.restore();
 }else if(idx===3){
  for(let n=0;n<72;n++){
    const x=rr(-670,670),y=rr(-250,270),l=rr(60,370);
    streak([x-l,y-l*.61,x-l*.45,y-l*.32,x,y,x+l*.09,y+l*.07],n%2?a:b,rr(.4,2.2),rr(.04,.42),n%3===0);
    if(n%3===0)glow(p,x-l*.7,y-l*.44,27,c,.19,.26,.59);
  }
  for(let n=0;n<9;n++)streak([-485,-301,-30,-47,157,238+5*n,512,176+17*n],n%2?a:b,1.3,.24,true);
 }else{
  for(let i=0;i<2;i++){
    p.save();if(i)p.scale(-.9,-.91);p.rotate(idx===2?-.36:-.22);
    for(let k=0;k<18;k++){
     const n=k/17;
     streak([-650,20,-353,244-n*130,-120,-162+n*137,516,-45],n>.56?a:b,k%6?.68:1.1,k%6?.065:.19,k%6===0);
    }
    streak([-329,-50,-227,210,249,146,274,-67],c,.88,.46,true);
    streak([-312,-60,-174,234,277,112,235,-110],a,1.34,.42,true);p.restore();
  }
 }
 for(let n=0;n<225;n++){
   const x=rr(-432,432),y=rr(-173,173)+sweep*.25*x;
   const col=part([a,a,hue,light,c],r);
   const r1=rr(.42,1.75);
   glow(p,x,y,r1*5,col,.23);
   dot(p,x,y,r1,col,rr(.23,.92));
 }
 const symbols=[[-.63,-.19,13],[-.84,.27,8],[-.53,.43,9],[-.28,.54,6],[.48,-.37,17],[.82,-.24,7],[.61,.23,12],[.43,.51,8],[.17,-.52,7],[-.98,.025,5]];
 symbols.forEach(([x,y,r1],i)=>{
   let color=part([a,hue,light,c],r);x*=320;y*=320;
   if(!idx){r1*=rr(1.1,2.05);color=i%3?hue:c}
   glow(p,x,y,r1*3.2,color,.24);
   form(p,marks[idx],x,y,r1,color,rr(.51,.9),idx?rr(-.71,.65):rr(-.95,-.28));
 });
 for(const [x,y,k] of [[-162,-134,10],[-295,52,13],[212,-98,14],[146,62,9],[-106,126,12],[66,-164,7],[334,-24,8],[-46,-95,5]]){
   glow(p,x,y,k*3,hue,.43);star(p,x,y,k,light,.91,.12,.82);
 }
 p.restore();
}
function setFocus(){
 const p=clamp((1.99-W/H)*2.35);
 stage.style.setProperty('--focus',(50+p*[36,34,25,32,0,0][idx])+'%');
}
function layout(){
 const b=stage.getBoundingClientRect();W=b.width;H=b.height;X=W*.5;Y=H*(W<550?.446:.473);
 stage.style.setProperty('--cy',Y+'px');
 setFocus();
 dpr=Math.min(devicePixelRatio||1,2);
 S=Math.min(H*.59,W*.5,475);
 stage.style.setProperty('--art',S+'px');
 for(const ctx of [sky,aura,dust,fx]){
   ctx.canvas.width=Math.round(W*dpr);ctx.canvas.height=Math.round(H*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
 }
 backdrop();
}
// Impacts keep the position of the click, even if the pointer is already elsewhere.
function arc(c,x,y,r,angle,sweep,col,width,alpha){
 if(r<=0||width<=0||alpha<=0)return;
 c.globalAlpha=clamp(alpha);c.strokeStyle=col;c.lineWidth=width;c.lineCap='round';
 c.beginPath();c.arc(x,y,r,angle,angle+sweep);c.stroke();
}
function slash(x,y,len,theta,alpha,col,k){
 fx.save();fx.translate(x,y);fx.rotate(theta);
 const grad=fx.createLinearGradient(-len,0,len,0);
 grad.addColorStop(0,col+'00');grad.addColorStop(.23,col);grad.addColorStop(.51,'#ffffff');grad.addColorStop(.82,col);grad.addColorStop(1,col+'00');
 fx.fillStyle=grad;
 for(const [w,a] of [[.19,.09],[.082,.24],[.035,.86],[.01,1]]){
   fx.globalAlpha=clamp(a*alpha);fx.beginPath();fx.moveTo(-len,-len*k);
   fx.quadraticCurveTo(0,len*(k+w),len,-len*k);
   fx.quadraticCurveTo(0,len*(k-w),-len,-len*k);fx.fill();
 }
 fx.restore();
}
function impact(x,y,now,strength=1,reverse=false,energy=0,chain=false){
 if(!effects)return;
 strength*=[.66,1,1.32][power];
 const s=(65+Number(size.value)*.83)*strength*(motion.matches?.48:1);
 const t=theme;
 if(t.onRelease){
   const spray=idx===5?splash.burst(energy):null;
   hits.push({x,y,now,energy,chain,spray,zoom:s/116,life:motion.matches?300:idx===4?840:720});
   if(hits.length>8)hits.shift();
   return;
 }
 hits.push({x,y,now,s,rot:(reverse?1:-1)*rg(.39,.8),life:motion.matches?410:[840,1250,1090,890][idx]});
 if(hits.length>16)hits.shift();
 if(motion.matches)return;
 const count=Math.round([38,22,32,44][idx]*[.44,1,1.48][power]);
 for(let i=0;i<count;i++){
   const angle=TAU*(i+rg(-.32,.32))/count;
   const main=i%[3,3,5,4][idx]===0;
   let kind=main?marks[idx]:i%3===1?'star':'spark';
   const c=main?part([t.hue,t.c,t.light]):part([t.hue,t.a,t.light,'#ffffff',t.c]);
   let d=s*rg(.44,1.33);
   if(idx===0)d*=.76+Math.abs(cos(angle+.52))*.48;
   if(idx===2&&main)d=s*rg(1,1.58);
   particles.push({x,y,born:now+rg(0,54),life:rg(475,940)*(idx===2?1.74:idx===1?1.31:1),kind,c,
    s:rg(.65,1.4)*(main?[15,10,12.2,9][idx]:kind==='star'?5.5:1.75)*Math.sqrt(strength),
    dx:cos(angle)*d,dy:sin(angle)*d,spin:rg(-1.6,1.6),angle,trail:false});
 }
 if(particles.length>400)particles.splice(0,particles.length-400);
}
function paintHit(h,now){
 if(theme.onRelease){
   const age=now-h.now;
   fx.save();
   fx.globalAlpha=1;fx.globalCompositeOperation='source-over';
   fx.lineCap=fx.lineJoin='round';
   fx.translate(h.x,h.y);
   if(motion.matches)arc(fx,0,0,18,0,TAU,theme.hue,2,1-age/300);
   else if(h.spray){
     fx.scale(h.zoom*.86,h.zoom*.86);
     splash.paint(fx,h.spray,age+8);
   }else{
     fx.scale(h.zoom,h.zoom);
     const event={x:0,y:0,size:56,power:h.energy,chain:h.chain,seed:h.chain?1703:16513};
     electric.impact(event,age,false);
     electric.flash(event,age);
   }
   fx.restore();
   return;
 }
 const {x,y,s,rot,life}=h,t=clamp((now-h.now)/life),q=out(t),alpha=1-ease((t-.13)/.87);
 const {a,c,hue,light}=theme;
 const r=s*(.08+q*.92),lightness=Math.max(0,1-t*2.9);
 glow(fx,x,y,s*.72,a,.66*alpha);
 if(idx===0){
   slash(x,y,s*(.74+q*.95),rot+.25*t,alpha,hue,-.145);
   if(t>.075)slash(x,y,s*(.42+q*.92),rot+1.18-.31*t,alpha*.69,light,.18);
   arc(fx,x,y,r*.79,-2.5+q*3,TAU*.74,hue,1.5,alpha*.56);
   arc(fx,x,y,r*.86,.8-q*3,TAU*.43,c,1.2,alpha*.75);
   star(fx,x,y,s*(.49-.47*t),light,alpha,.16+.31*t,.46);
 }else if(idx===1){
   arc(fx,x,y,r*.75,0,TAU,hue,(1-t)*3,alpha*.75);
   arc(fx,x,y,r*.64,0,TAU,light,1.3,alpha*.55);
   const k=s*(.32+.12*out(t*6)+.064*sin(t*24)*Math.exp(-6*t));
   fx.save();fx.globalCompositeOperation='source-over';
   form(fx,'stamp',x,y,k*1.1,'#ffdeeb',alpha*.92,rot*.49);
   form(fx,'stamp',x,y,k*1.02,'#ff468b',alpha,rot*.49);
   form(fx,'stamp',x,y-1,k*.91,hue,alpha*.82,rot*.49);
   fx.restore();
   star(fx,x+k*.49,y+k*.41,k*.39,light,alpha,.25);
 }else if(idx===2){
   fx.save();fx.translate(x,y);fx.rotate(t*.98+rot);
   for(let j=0;j<6;j++){
    fx.rotate(TAU/6);
    fx.beginPath();fx.ellipse(r*.34,0,r*.41,r*.15,.24,0,TAU);
    fx.strokeStyle=j%2?hue:c;fx.lineWidth=1.3;fx.globalAlpha=.66*alpha;fx.stroke();
    star(fx,r*.76,r*.11,s*(.08-.07*t),j%2?light:c,alpha,.6);
   }
   fx.restore();
   arc(fx,x,y,r*.96,.73+q*2,TAU*.7,hue,1.24,alpha*.72);
   star(fx,x,y,s*.35*(1-t),light,alpha,-t*.7);
 }else{
   for(let i=0;i<3;i++)arc(fx,x,y,r*(.61+.18*i),i*TAU/3+t,TAU*(.6+.1*i),i===1?hue:a,Math.max(.1,(3-i)*alpha),alpha*.87);
   for(let i=0;i<4;i++)slash(x,y,r*.93,i*Math.PI/4+.17*q,alpha*.63,hue,0);
   form(fx,'sun',x,y,s*(.39-.34*t),hue,alpha,-.34+q*1.55);
   form(fx,'sun',x,y,s*(.31-.28*t),light,alpha,-.34+q*1.55);
 }
 glow(fx,x,y,s*.48,light,(idx===1?.25:.82)*lightness);
 star(fx,x,y,lightness*s*.43,'#ffffff',lightness);
}
function paintParticle(p,now){
 const t=clamp((now-p.born)/p.life);
 if(!t)return;
 const u=p.trail?t:1-(1-t)**(idx===2?1.85:3.55),a=1-ease((t-.13)/.87);
 const slide=sin(t*Math.PI),s=p.s*(.52+.63*slide)*(1-t*.4);
 let x=p.x+p.dx*u,y=p.y+p.dy*u;
 if(!p.trail){
   if(idx===2){x+=sin(10*t+p.spin)*slide*17;y-=t*t*54}
   if(idx===1){x+=sin(t*6)*9;y-=t*t*43}
   if(idx===3)y+=t*t*66;
 }
 if(p.kind==='spark'){
   dot(fx,x,y,s,p.c,a);
   if(!p.trail)glow(fx,x,y,s*5,p.c,a*.5);
 }else if(p.kind==='star'){
   star(fx,x,y,s,p.c,a,t*1.3);
 }else{
   const angle=p.kind==='shard'?p.angle:p.kind==='fly'?p.angle*.14+p.spin*.3:p.spin*(t+.21);
   if(!p.trail)glow(fx,x,y,s*2.96,p.c,a*.32);
   fx.save();if(p.kind==='heart'||p.kind==='fly')fx.globalCompositeOperation='source-over';
   form(fx,p.kind,x,y,s,p.c,a,angle,p.kind==='fly'?.24+.8*Math.abs(cos(t*18+p.spin)):1);
   if(p.kind==='sun'||p.kind==='heart')star(fx,x-.14*s,y-.2*s,s*.44,'#fffbe8',a);
   fx.restore();
 }
}
let lastTrail=0,lastStamp=0;
function addTrail(x,y,now){
 if(!trailOn)return;
 const prev=track[track.length-1];
 if(prev&&Math.hypot(x-prev.x,y-prev.y)<1.1)return;
 if(prev&&now-prev.now>116)track=[];
 const t=theme;
 if(now-lastTrail>=12){
   lastTrail=now;
   const n=down?3:1;
   for(let i=0;i<n;i++){
    const kind=rand()<(theme.onRelease ? .38 : .15)?marks[idx]:rand()<.48?'spark':'star';
    particles.push({x:x+rg(-6,6),y:y+rg(-5,5),born:now,life:rg(235,571)*(.22+.13*Number(duration.value)),kind,
      c:part([t.hue,t.light,t.c,t.a]),s:kind==='spark'?rg(1,2.35):rg(3,8),
      dx:rg(-15,15),dy:rg(-28,7),spin:rg(-1,1),angle:-.58,trail:true});
   }
 }
 if(idx===1&&down&&now-lastStamp>95){
   lastStamp=now;
   particles.push({x,y,kind:'stamp',c:t.hue,s:15,born:now,life:585*(.22+.13*Number(duration.value)),dx:0,dy:0,spin:-.6,trail:true});
 }
 track.push({x,y,now});if(track.length>58)track.shift();
}
function paintTrail(now){
 const ttl=(down?314:235)*(.22+.13*Number(duration.value));
 track=track.filter(p=>now-p.now<ttl);
 if(track.length<2)return;
 fx.lineCap='round';
 for(let i=1;i<track.length;i++){
   const a=track[i-1],b=track[i],f=1-clamp((now-b.now)/ttl);
   if(Math.hypot(b.x-a.x,b.y-a.y)>Math.max(340,W*.52))continue;
   if(idx===4&&Math.hypot(b.x-a.x,b.y-a.y)>12){
     fx.globalAlpha=1;electric.arc([a.x,a.y],[b.x,b.y],1.1,f*.8,Math.floor(b.now));
     continue;
   }
   fx.beginPath();fx.moveTo(a.x,a.y);fx.lineTo(b.x,b.y);
   for(const [color,w,alpha] of [[theme.a,14,.09],[theme.a,6,.3],[theme.light,2,.86]]){
    fx.strokeStyle=color;fx.globalAlpha=f*f*alpha;fx.lineWidth=w*f*(down?1.55:1);fx.stroke();
   }
 }
}
function charge(now){
 if(theme.onRelease){
   if(idx===4&&!dragged&&!motion.matches&&now-press>155){
     fx.globalAlpha=1;
     electric.charge(tipX,tipY,Number(size.value),clamp((now-press-155)/700),now);
   }
   return;
 }
 const p=clamp((now-press-160)/770);if(!p)return;
 const r=(.64*Number(size.value)+21)*(1-.23*p);
 glow(fx,tipX,tipY,r*1.8,theme.a,.31*p);
 const phase=motion.matches?0:now*.004;
 for(let i=0;i<3;i++){
  let a=phase+TAU*i/3;
  arc(fx,tipX,tipY,r,a,TAU*.225,theme.hue,1.8,p);
  star(fx,tipX+r*cos(a),tipY+r*sin(a),p*7,theme.light,p,a);
 }
 if(!motion.matches)for(let j=0;j<10;j++){
  const k=(phase*.36+j*.13)%1,a=j*2.4+phase*.44,d=r*(1-k)*2.5;
  dot(fx,tipX+d*cos(a),tipY+d*sin(a),1.5,theme.light,p*sin(k*Math.PI));
 }
}
function paintEffects(now){
 fx.clearRect(0,0,W,H);
 fx.save();fx.globalCompositeOperation='lighter';
 if(trailOn)paintTrail(now);
 hits=hits.filter(h=>now-h.now<h.life);
 for(const h of hits)paintHit(h,now);
 particles=particles.filter(p=>now-p.born<p.life);
 for(const p of particles)paintParticle(p,now);
 if(down&&effects)charge(now);
 fx.restore();
}
let dustTime=-100;
function paintSky(now){
 if(motion.matches||!['scene','sky'].includes(stage.dataset.bg)||now-dustTime<46)return;
 dustTime=now;
 dust.clearRect(0,0,W,H);
 for(let i=0;i<twinkles.length;i++){
   const p=twinkles[i],t=now*.001+p.t,x=p.x+9*sin(t*.47),y=p.y+14*cos(t*.37);
   const a=clamp(.54+.46*sin(1.7*t))*p.opacity;
   if(i%4===0)star(dust,x,y,6*p.rad,p.col,a,.11);
   else dot(dust,x,y,p.rad,p.col,a);
 }
}
let soundContext;
function playSound(strong=false){
 if(muted)return;
 try{
  const ctx=soundContext??=new AudioContext();
  if(ctx.state==='suspended')ctx.resume().catch(()=>{});
  const now=ctx.currentTime;
  theme.pitch.forEach((hz,i)=>{
   const osc=ctx.createOscillator(),gain=ctx.createGain(),at=now+i*[.018,.046,.077,.034,.023,.058][idx];
   const length=[.38,.15,.5,.24,.62,.19][idx];
   osc.type=idx===3?'triangle':'sine';
   osc.frequency.setValueAtTime(hz*(strong?.8:1),at);
   osc.frequency.exponentialRampToValueAtTime(hz*[.97,1.4,1.06,.55,.265,1.68][idx],at+length*.43);
   gain.gain.setValueAtTime(.00001,at);gain.gain.exponentialRampToValueAtTime(.047*Number(volume.value)/45/(i+1),at+.009);
   gain.gain.exponentialRampToValueAtTime(.00001,at+length);
   osc.connect(gain).connect(ctx.destination);osc.start(at);osc.stop(at+length+.02);
  });
 }catch{mute(true);sound.title='未能播放音效'}
}
// The hotspot is a point on the drawing, not a corner of the DOM box.
let gesture=null,dismiss=0,lastPressX=0,lastPressY=0;
let grip=null,dragged=false,rebound=null,priorTap=null;
let pointerSize=0;
function move(x,y,now,s=Number(size.value),draw=true){
 const hx=theme.tip[0]/256,hy=theme.tip[1]/256;
 if(pointerSize!==s){pointer.style.width=pointer.style.height=s+'px';pointerSize=s}
 pointer.style.transform='translate3d('+(x-hx*s)+'px,'+(y-hy*s)+'px,0)';
 tipX=x;tipY=y;
 if(down&&theme.onRelease&&!dragged&&Math.hypot(x-lastPressX,y-lastPressY)>8){
   dragged=true;priorTap=null;grip?.(0);gesture?.cancel();setHint();
 }
 if(draw)addTrail(x,y,now);
}
function pose(frames,duration){
 if(gesture)gesture.cancel();
 const sequence=frames.map((transform,i)=>({transform,filter:'brightness('+(i===1?1.31:1)+') drop-shadow(0 1px 1px #02050e) drop-shadow(0 0 5px '+theme.a+'a0)'}));
 gesture=cursor.animate(sequence,{duration:motion.matches?113:duration,fill:'forwards',easing:'cubic-bezier(.17,.48,.34,1)'});
}
function pressAt(now,reverse=false){
 if(down)return;
 const dbl=now-prevHit<310&&Math.hypot(tipX-lastPressX,tipY-lastPressY)<37;
 down=true;press=prevHit=now;lastPressX=tipX;lastPressY=tipY;
 if(theme.onRelease){
   dragged=false;rebound=null;
   if(!motion.matches&&idx===4)pose(['none','rotate(-10deg)','rotate(-19deg)'],850);
   setHint();return;
 }
 const anim=[
  ['none','rotate(-18deg) scale(.64)','rotate(8deg) scale(1.12)','rotate(-9deg) scale(.9)'],
  ['none','rotate(-13deg) scale(1.21,.61)','rotate(5deg) scale(.85,1.08)','rotate(-5deg) scale(1.05,.81)'],
  ['none','rotate(-20deg) scale(.22,1.09)','rotate(12deg) scale(1.22)','rotate(6deg) scale(.82,1)'],
  ['none','rotate(53deg) scale(.62)','rotate(104deg) scale(1.14)','rotate(126deg) scale(.82)']
 ];
 pose(motion.matches?['none','scale(.92)']:anim[idx],idx===2?380:286);
 impact(tipX,tipY,now,dbl?1.36:reverse?1.15:1,reverse);
 playSound(dbl||reverse);
 setHint();
}
function release(now,cancel=false){
 if(!down)return;
 const length=now-press;
 down=false;
 if(theme.onRelease){
   if(cancel||dragged){
     priorTap=null;gesture?.cancel();grip?.(0);setHint();return;
   }
   const chain=idx===4&&length<230&&!!priorTap&&now-priorTap.now<=335&&
     Math.hypot(tipX-priorTap.x,tipY-priorTap.y)<=24;
   priorTap=chain||length>=230?null:{x:tipX,y:tipY,now};
   const energy=idx===4?clamp((length-155)/700):clamp((length-180)/670);
   impact(tipX,tipY,now,1,false,energy,chain);
   playSound(energy>.5||chain);
   if(!motion.matches){
     if(idx===4)pose([getComputedStyle(cursor).transform,'rotate(13deg)','rotate(-4deg)','none'],302);
     else if(effects)rebound={now,length:Math.max(length,75)};
   }
   setHint();return;
 }
 if(!cancel&&length>=345){
  impact(tipX,tipY,now,1+clamp((length-270)/885)*.83,true);playSound(true);
 }
 const start=getComputedStyle(cursor).transform;
 const anim=[
  ['rotate(12deg) scale(1.22)','rotate(-5deg) scale(.96)','none'],
  ['rotate(7deg) scale(.94,1.29)','rotate(-5deg) scale(1.09,.96)','none'],
  ['rotate(21deg) scale(1.3,1.08)','rotate(-9deg) scale(.57,1.1)','rotate(8deg) scale(1.12,1)','none'],
  ['rotate(236deg) scale(1.35)','rotate(335deg) scale(.95)','rotate(360deg) scale(1)']
 ];
 // Even a press shorter than one frame should show the contact.
 if(!cancel&&!motion.matches&&length<96){
  const squash=['rotate(-18deg) scale(.64)','rotate(-10deg) scale(1.21,.61)','rotate(-20deg) scale(.25,1.06)','rotate(53deg) scale(.56)'];
  anim[idx].unshift(squash[idx]);
 }
 pose(motion.matches?[start,'none']:[start,...anim[idx]],idx===2?608:468);setHint();
}
function setHint(){
 $('#mode').textContent=demo?'演示中':stage.classList.contains('measuring')?'实际大小 · '+size.value+' px':'实时预览';
 if(theme.onRelease&&effects&&!demo&&!motion.matches){
   $('#hint').textContent=down?(dragged?'已取消蓄力':'松开释放蓄力效果'):
     idx===4?'单击落雷，双击连雷，长按蓄力':'单击试喷，长按挤压，松开加量';
   return;
 }
 $('#hint').textContent=demo?'点击画布，接手演示':!effects?'点击或拖动，体验指针动画':down?'松开释放蓄力效果':live?'点击、长按蓄力，或按住拖动':touch.matches?'轻点画布，长按蓄力或拖动':'移入画布，试试点击、长按或拖动';
}
function setLive(value){
 if(live===value)return;
 live=value;stage.classList.toggle('live',value);setHint();
 if(!live)track.length=0;
}
function leave(){
 clearTimeout(dismiss);
 if(active===null&&!demo)setLive(false);
}
function point(e){
 const b=field.getBoundingClientRect();
 return [e.clientX-b.left,e.clientY-b.top];
}
function inside(e){
 const [x,y]=point(e);
 return x>=0&&x<=W&&y>=0&&y<=H;
}
function take(e){
 endMeasure();
 clearTimeout(dismiss);
 if(demo)stopDemo(true);
 const [x,y]=point(e);
 setLive(true);move(x,y,performance.now());
}
field.addEventListener('pointermove',e=>{
 if(active!==null&&e.pointerId!==active)return;
 if(demo&&active===null)return;
 if(e.pointerType==='touch'&&active===null)return;
 if(!live&&e.movementX===0&&e.movementY===0&&e.pointerType==='mouse')return;
 take(e);
});
field.addEventListener('pointerdown',e=>{
 if(active!==null||!e.isPrimary||(e.button!==0&&e.button!==2))return;
 e.preventDefault();field.focus({preventScroll:true});
 active=e.pointerId;field.setPointerCapture(e.pointerId);take(e);pressAt(performance.now(),e.button===2);
});
function endPointer(e){
 if(active!==e.pointerId)return;
 const cancelled=e.type!=='pointerup',now=performance.now();
 if(!cancelled){const [x,y]=point(e);move(x,y,now)}
 active=null;release(now,cancelled||!inside(e));
 if(cancelled||!inside(e))leave();
 else if(e.pointerType!=='mouse')dismiss=setTimeout(leave,850);
}
for(const t of ['pointercancel','pointerup','lostpointercapture'])field.addEventListener(t,endPointer);
field.addEventListener('pointerleave',e=>{if(active===null&&e.pointerType!=='touch')leave()});
field.addEventListener('contextmenu',e=>e.preventDefault());
field.addEventListener('click',e=>{if(e.detail===0&&e.isTrusted)toggleDemo()});
function cancelPointer(){
 if(active!==null&&field.hasPointerCapture(active))field.releasePointerCapture(active);
 active=null;
 if(!demo)release(performance.now(),true);leave();
}
window.addEventListener('blur',()=>{if(demo)stopDemo();cancelPointer()});
function clearEffects(){
 particles=[];hits=[];track=[];prevHit=-1000;
 rebound=priorTap=null;dragged=false;grip?.(0);
 fx.clearRect(0,0,W,H);
 if(gesture){gesture.cancel();gesture=null}
}
function demoUI(){
 stage.classList.toggle('demo',!!demo);
 $('#play use').setAttribute('href',demo?'#i-stop':'#i-play');
 $('#play span').textContent=demo?'停止演示':'播放演示';
 play.title=$('#play span').textContent+' (空格)';
 setHint();
}
function stopDemo(clear=true){
 if(!demo)return;
 demo=null;down=false;
 if(clear)clearEffects();
 demoUI();
}
function toggleDemo(){
 endMeasure();
 if(demo){stopDemo();return}
 cancelPointer();clearEffects();
 demo={start:performance.now(),step:0};
 demoUI();demoTick(demo.start);
}
function demoTick(now){
 const dt=now-demo.start;
 if(theme.onRelease){
   const steps=idx===4?[460,555,684,771,1620,2640]:[460,555,1620,2640];
   const p=ease(dt/460),q=ease((dt-950)/660),z=ease((dt-3140)/620);
   move(X+Math.min(W*.31,H*.67)*(p-1.44+1.04*q-.60*z),Y+H*(.08-.10*p+.05*q-.09*sin(q*Math.PI)),now);
   while(demo.step<steps.length&&dt>=steps[demo.step]){
     const at=demo.start+steps[demo.step++];
     if(demo.step%2)pressAt(at);else release(at);
   }
   if(dt>3900)stopDemo(false);
   return;
 }
 const steps=[[475,'tap'],[620,'up'],[1550,'tap'],[2780,'up']];
 const w=Math.min(W*.31,H*.67),h=Math.min(W*.22,H*.24);
 const p=ease(dt/475),q=ease((dt-680)/790),r=ease((dt-2070)/710),z=ease((dt-2840)/655);
 const x=X+w*(-.85+.37*p+1.02*q-.46*r-.58*z);
 const y=Y+h*(.32-.54*p+.03*q+.66*r-.95*z-.62*sin(q*Math.PI)+.17*sin(r*Math.PI));
 move(x,y,now);
 while(demo.step<steps.length&&dt>=steps[demo.step][0]){
   const action=steps[demo.step++][1];if(action==='tap')pressAt(now);else release(now);
 }
 if(dt>3920)stopDemo(false);
}
play.addEventListener('click',toggleDemo);
let measureTimer;
function endMeasure(){
 if(!stage.classList.contains('measuring'))return;
 clearTimeout(measureTimer);stage.classList.remove('measuring');setHint();
}
function measure(){
 if(demo||live)return;
 clearTimeout(measureTimer);
 stage.style.setProperty('--actual-size',size.value+'px');
 stage.classList.add('measuring');setHint();
 measureTimer=setTimeout(endMeasure,1250);
}
function adjustSize(){
 const percent=(Number(size.value)-Number(size.min))/(Number(size.max)-Number(size.min))*100;
 size.style.setProperty('--progress',percent+'%');
 $('#px').value=size.value+' px';modified();
 size.setAttribute('aria-valuetext',size.value+' 像素');
 if(live||demo)move(tipX,tipY,performance.now(),Number(size.value),false);
}
function choose(i){
 endMeasure();
 const resume=live&&active===null;
 if(demo)stopDemo();
 if(active!==null)cancelPointer();
 clearEffects();idx=i;theme=items[i];
 root.style.setProperty('--accent',theme.hue);root.style.setProperty('--rgb',theme.rgb);root.style.setProperty('--glow',theme.a);
 pointer.style.setProperty('--hx',theme.tip[0]/256*100+'%');pointer.style.setProperty('--hy',theme.tip[1]/256*100+'%');
 $('#name').textContent=theme.name;$('#english').textContent=theme.en.toUpperCase();
 hero.firstElementChild.replaceChildren(art(theme));cursor=art(theme);pointer.replaceChildren(cursor);
 grip=idx===5?pinkGrip(cursor):null;
 root.style.setProperty('--scene','url("'+sceneUrls[idx]+'")');
 setFocus();
 markSelections();modified();
 if(W===0)layout();else backdrop();
 if(resume)move(tipX,tipY,performance.now(),Number(size.value),false);
 else if(!motion.matches)hero.firstElementChild.firstElementChild.animate([{opacity:.25,transform:'scale(.77) rotate(-10deg)'},{opacity:1,transform:'scale(1) rotate(0deg)'}],{duration:370,easing:'cubic-bezier(.18,.85,.28,1.14)'});
 setHint();
}
function mute(val,quiet=false){
 muted=val;
 sound.setAttribute('aria-checked',String(!muted));
 $('#volumeBox').hidden=muted;modified();
 sound.title=muted?'开启音效 (M)':'关闭音效 (M)';
 $('#audioIcon').setAttribute('href',muted?'#i-mute':'#i-on');
 if(!val&&!quiet)playSound();
}
function setTrail(val){
 requestedTrail=val;
 trailOn=val&&!motion.matches;
 trail.setAttribute('aria-checked',String(trailOn));
 trail.title=motion.matches?'已按减少动态效果设置关闭':'移动拖尾 (T)';
 duration.disabled=!trailOn;trail.disabled=motion.matches;
 trail.closest('.block').classList.toggle('disabled',!trailOn);modified();
 if(!trailOn){track=[];particles=particles.filter(p=>!p.trail);paintEffects(performance.now())}
}
size.addEventListener('input',()=>{adjustSize();measure()});
sound.addEventListener('click',()=>mute(!muted));
trail.addEventListener('click',()=>setTrail(!trailOn));
function syncMotion(){
 if(reduced===motion.matches)return;
 reduced=motion.matches;
 setTrail(requestedTrail);updatePrefs();dust.clearRect(0,0,W,H);
}
function expanded(){return document.fullscreenElement===stage||stage.classList.contains('expand')}
function syncExpand(){
 surfaceMenu(false);
 const on=expanded(),label=on?'退出全屏':'全屏预览';
 $('#expand use').setAttribute('href',on?'#i-exit':'#i-full');
 $('#expand').setAttribute('aria-label',label);
 $('#expand').title=label+' (F)';
}
async function expand(){
 if(active!==null)return;
 if(document.fullscreenElement===stage){await document.exitFullscreen();return}
 if(stage.classList.contains('expand'))stage.classList.remove('expand');
 else{
  try{await stage.requestFullscreen()}
  catch{stage.classList.add('expand')}
 }
 syncExpand();
}
$('#expand').addEventListener('click',expand);
document.addEventListener('fullscreenchange',syncExpand);
function openHelp(){
 if(active!==null)return;
 if(demo)stopDemo();
 if(!expanded())showDialog(help);
}
$('#keyboard').addEventListener('click',openHelp);
$('#close').addEventListener('click',()=>help.close());
help.addEventListener('click',e=>{if(e.target===help&&!help.matches(':hover'))help.close()});
document.addEventListener('keydown',e=>{
 if(e.altKey||e.metaKey||e.ctrlKey||e.isComposing||$('dialog[open]'))return;
 if(e.key==='Escape'&&!backgrounds.hidden){surfaceMenu(false);$('#background').focus();e.preventDefault();return}
 const key=e.key.toLowerCase();
 if(key==='escape'){
  if(demo)stopDemo();
  if(active!==null)cancelPointer();
  if(stage.classList.contains('expand'))expand();
  return;
 }
 if(e.repeat&&key!=='-'&&key!=='+'&&key!=='=')return;
 if(active!==null)return;
 if(/^[1-6]$/.test(key)){
   const i=Number(key)-1;choose(i);
 }else if(key===' '){
   if(e.target.tagName==='BUTTON'&&e.target.matches(':focus-visible'))return;
   toggleDemo();
 }else if(key==='enter'&&e.target===field)toggleDemo();
 else if(key==='m')mute(!muted);
 else if(key==='t'&&!motion.matches)setTrail(!trailOn);
 else if(key==='f')expand();
 else if(key==='?')openHelp();
 else if(key==='-'||key==='+'||key==='='){
  if(key==='-')size.stepDown();else size.stepUp();adjustSize();measure();
 }else return;
 e.preventDefault();
});
let dirty=false;
function render(now){
 syncMotion();
 if(demo)demoTick(now);
 if(grip){
   if(motion.matches||!effects){if(down||rebound)grip(0);rebound=null}
   else if(down&&!dragged)grip(now-press);
   else if(rebound){
     const age=now-rebound.now;
     if(age>320){grip(0);rebound=null}
     else grip(rebound.length,age);
   }
 }
 paintSky(now);
 const needs=!!(down||hits.length||particles.length||track.length);
 if(needs||dirty)paintEffects(now);
 dirty=needs;
 frame=requestAnimationFrame(render);
}
// Expose the exact same canvas renderer to the offline artwork build.
if (window.renderPlumouseAssets) {
 window.renderPlumouseAssets(items,fx.canvas,(i,variant='tap')=>{
   idx=i;theme=items[i];W=H=384;fx.canvas.width=W;fx.canvas.height=H;
   hits=[];particles=[];size.value=56;
   impact(192,192,0,1,false,variant==='charged'?1:0,variant==='chain');
   return paintEffects;
 },(t)=>{
   // Reuse the same particle paths for the small marks along desktop trails.
   fx.clearRect(0,0,64,64);
   glow(fx,32,32,32,theme.a,.48*(1-t));
   paintParticle({x:32,y:32,born:0,life:1,dx:0,dy:0,trail:true,
     kind:idx===1?'stamp':marks[idx],c:theme.light,s:25,angle:-.6,spin:idx===1?-.6:.9},t);
 });
 return;
}
let desktop=null;
manualCalm=state.calm;
reduced=motion.matches;updatePrefs();
if(state.remember&&state.last)apply(state.last);
else{choose(0);adjustSize();setTrail(true);setEffects(true);adjustSlider(duration);adjustSlider(volume);setPower(1);background('scene')}
showShelf();
desktop=connectDesktop(items,()=>({...snapshot(),trail:trailOn,calm:motion.matches}),notify);
let resizeId;
function resize(){
 cancelAnimationFrame(resizeId);resizeId=requestAnimationFrame(()=>{
  const b=stage.getBoundingClientRect();
  if(b.width===W&&b.height===H&&dpr===Math.min(2,window.devicePixelRatio||1))return;
  if(!demo)cancelPointer();clearEffects();layout();
 });
}
new ResizeObserver(resize).observe(stage);window.addEventListener('resize',resize);
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){
  cancelAnimationFrame(frame);if(demo)stopDemo();cancelPointer();clearEffects();
 }else{cancelAnimationFrame(frame);frame=requestAnimationFrame(render)}
});
render(performance.now());
})();
