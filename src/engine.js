"use strict";
/* 《编辑软件》 v0.1 —— 千问Go! × qwen4-35b-a3b 联合制作 */
/* ============================================================
   数据注入位（build.py 替换）：CONTENT / REVIEW
   ============================================================ */
const CONTENT = __CONTENT__;
const REVIEW  = __REVIEW__;

/* ---------- 全局状态 ---------- */
const SAVEKEY="editsoft_save_v1";
/* 元存档：跨周目保留，记录已解锁结局，返回桌面不清除 */
const METAKEY="editsoft_meta_v1";
function loadMeta(){try{return JSON.parse(localStorage.getItem(METAKEY))||{found:{},runs:0}}catch(e){return{found:{},runs:0}}}
function saveMeta(m){try{localStorage.setItem(METAKEY,JSON.stringify(m))}catch(e){}}
let META=loadMeta();
let S = null;
let cropMode=false,c0=null;
function newState(){return{
  day:1, saved:false,
  vars:{spread:0,keep:0,distort:0,fam:70,frn:60,net:50},
  flags:{},            // showFamily / delComments / eraseself ...
  world:{erased:[], blur:{}, bright:{}, sat:{}},   // 已保存的"现实"
  posts:[],            // {id,pid,title,img,likes,comments:[{who,text,hot}],del:boolean}
  seenEvents:{},       // 已推送事件
  ending:null,
  cur:"p1", pend:null
};}
function newPend(pid){return{crop:null,bright:100,sat:100,blur:{},erased:[]};}
function save(){try{localStorage.setItem(SAVEKEY,JSON.stringify(S));}catch(e){}}
function load(){try{const d=localStorage.getItem(SAVEKEY);if(d){S=JSON.parse(d);
  /* 修复 qwen4 审查 bug#3：旧存档字段补齐，防止结构变更后抛 TypeError */
  const n=newState();for(const k of Object.keys(n))if(S[k]===undefined)S[k]=n[k];
  for(const k of Object.keys(n.vars))if(S.vars[k]===undefined)S.vars[k]=n.vars[k];
  S.world=S.world||n.world;S.world.erased=S.world.erased||[];S.world.blur=S.world.blur||{};
  S.flags=S.flags||{};S.posts=S.posts||[];S.seenEvents=S.seenEvents||{};
  return true;}}catch(e){}return false;}

/* ---------- 工具 ---------- */
const $=s=>document.querySelector(s);
const el=(t,c,h)=>{const n=document.createElement(t);if(c)n.className=c;if(h!=null)n.innerHTML=h;return n;};
const rnd=(a,b)=>a+Math.random()*(b-a);
const pick=a=>a[Math.floor(Math.random()*a.length)];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const LOG=CONTENT, EVT=LOG.events, CMT=LOG.comments, UI=LOG.ui, END=LOG.endings;
const PG=LOG.postg||null;

/* ---------- 人物/对象注册表 ---------- */
const PEOPLE={
  mom :{name:"妈妈", rel:"fam", hue:"#b8705a"},
  dad :{name:"爸爸", rel:"fam", hue:"#5a7a9b"},
  self:{name:"我",   rel:"self",hue:"#7a8b5a"},
  dog :{name:"豆豆", rel:"fam", hue:"#a9825a"},
  azhe:{name:"阿哲", rel:"frn", hue:"#6a5a9b"},
  grandma:{name:"奶奶",rel:"fam",hue:"#9b7a5a"},
  boss:{name:"主管", rel:"frn",hue:"#4a5a6a"},
};
const ERASE_EVENT={mom:"erase_mom",dad:"erase_dad",dog:"erase_dog",azhe:"erase_azhe",grandma:"erase_grandma",self:"mirror_self",boss:"blur_person"};

/* ---------- 场景绘制（分层矢量照片） ---------- */
/* 每张照片: {w,h,bg(ctx),ents:[{id,label,x,y,w,h,draw(ctx,alpha)}]} */
function fig(ctx,x,y,w,h,color,o={}){ /* 人形剪影 */
  const hd=w*0.42, hy=y+h*0.06;
  ctx.fillStyle=color;
  ctx.beginPath();ctx.ellipse(x+w/2,hy+hd/2,hd/2,hd/2*1.08,0,0,Math.PI*2);ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x+w*0.16,y+h);ctx.quadraticCurveTo(x+w*0.1,y+h*0.42,x+w*0.5,y+h*0.32);
  ctx.quadraticCurveTo(x+w*0.9,y+h*0.42,x+w*0.84,y+h);ctx.closePath();ctx.fill();
  if(o.arm){ctx.strokeStyle=color;ctx.lineWidth=w*0.12;ctx.beginPath();ctx.moveTo(x+w*0.2,y+h*0.5);ctx.lineTo(x-w*0.15,y+h*0.34);ctx.stroke();}
}
function dog(ctx,x,y,w,h){ctx.fillStyle="#a9825a";ctx.beginPath();ctx.ellipse(x+w/2,y+h*0.62,w*0.42,h*0.3,0,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.ellipse(x+w*0.82,y+h*0.34,w*0.18,h*0.2,0.4,0,Math.PI*2);ctx.fill();ctx.fillRect(x+w*0.16,y+h*0.8,w*0.08,h*0.2);ctx.fillRect(x+w*0.6,y+h*0.8,w*0.08,h*0.2);ctx.beginPath();ctx.moveTo(x+w*0.74,y+h*0.2);ctx.lineTo(x+w*0.86,y+h*0.05);ctx.lineTo(x+w*0.92,y+h*0.24);ctx.fill();}
function plant(ctx,x,y,w,h){ctx.fillStyle="#8a6a4a";ctx.fillRect(x+w*0.28,y+h*0.62,w*0.44,h*0.38);ctx.strokeStyle="#4a7a4a";ctx.lineWidth=Math.max(2,w*0.06);for(let i=0;i<5;i++){ctx.beginPath();ctx.moveTo(x+w*0.5,y+h*0.64);ctx.quadraticCurveTo(x+w*(0.15+i*0.18),y+h*0.35,x+w*(0.05+i*0.22),y+h*0.08);ctx.stroke();}}
function sofa(ctx,x,y,w,h,c="#7a6a58"){ctx.fillStyle=c;ctx.fillRect(x,y,w,h*0.4);ctx.fillRect(x,y+h*0.4,w,h*0.5);ctx.fillStyle=c;ctx.fillRect(x-w*0.04,y+h*0.25,w*0.08,h*0.7);ctx.fillRect(x+w*0.96,y+h*0.25,w*0.08,h*0.7);}
function windowBox(ctx,x,y,w,h,c="#bcd3e6"){ctx.fillStyle=c;ctx.fillRect(x,y,w,h);ctx.strokeStyle="#f5f0e8";ctx.lineWidth=Math.max(3,w*0.05);ctx.strokeRect(x,y,w,h);ctx.beginPath();ctx.moveTo(x+w/2,y);ctx.lineTo(x+w/2,y+h);ctx.moveTo(x,y+h/2);ctx.lineTo(x+w,y+h/2);ctx.stroke();}
function tv(ctx,x,y,w,h){ctx.fillStyle="#3a3532";ctx.fillRect(x,y,w,h);const g=ctx.createLinearGradient(x,y,x+w,y+h);g.addColorStop(0,"#9fb8c8");g.addColorStop(.5,"#6a7f90");g.addColorStop(1,"#b8c8d0");ctx.fillStyle=g;ctx.fillRect(x+w*.05,y+h*.07,w*.9,h*.8);for(let i=0;i<9;i++){ctx.fillStyle=`rgba(255,255,255,${.05+.15*((i*5)%9)/8})`;ctx.fillRect(x+w*.05,y+h*(i/9),w*.9,2);}}
/* 天际线/电视雪花必须确定性绘制：滑杆拖动时逐帧重绘，随机值会让楼群闪烁"蹦迪" */
function citySky(ctx,x,y,w,h){ctx.fillStyle="#5a6a80";for(let i=0;i<9;i++){const bw=w*(.06+.07*(((i*7)%9)/8)),bh=h*(.3+.65*(((i*5)%9)/8));ctx.fillStyle=i%2?"#556478":"#5a6a80";ctx.fillRect(x+i*w/9,y+h-bh,bw,bh);}}
function wall(ctx,c1,c2){const g=ctx.createLinearGradient(0,0,0,315);g.addColorStop(0,c1);g.addColorStop(1,c2);ctx.fillStyle=g;ctx.fillRect(0,0,420,315);}

const PHOTOS={
p1:{cap:"全家福·站好",ents:["mom","dad","self","dog"],bg:c=>{wall(c,"#d8c3a5","#c4ab8a");sofa(c,40,150,340,120);c.fillStyle="#8a6f52";c.fillRect(0,270,420,45);c.strokeStyle="#a08a6a";c.lineWidth=6;c.strokeRect(300,30,90,70);},
   ent:{mom:c=>fig(c,70,140,58,95,"#b8705a"),dad:c=>fig(c,150,115,62,120,"#5a7a9b",{arm:1}),self:c=>fig(c,230,130,55,105,"#7a8b5a"),dog:c=>dog(c,300,205,70,60)}},
p2:{cap:"别帮我收拾",ents:["desk","plant"],bg:c=>{wall(c,"#9aa3ad","#7f8994");c.fillStyle="#5a4a3c";c.fillRect(0,230,420,85);windowBox(c,250,40,140,150);c.fillStyle="#8a7258";c.fillRect(30,150,200,90);c.fillStyle="#c8b8a0";c.fillRect(45,135,50,15);c.fillStyle="#6a5a48";c.fillRect(30,240,200,12);},
   ent:{desk:null,plant:c=>plant(c,262,120,90,110)}},
p3:{cap:"他说到一半",ents:["azhe","reflect"],bg:c=>{wall(c,"#4a4038","#2f2a26");windowBox(c,190,20,220,200,"#9fb8c8");c.fillStyle="#6a5240";c.fillRect(40,215,170,14);c.fillStyle="#556"; c.beginPath();c.ellipse(125,250,60,26,0,0,Math.PI*2);c.fill();c.fillStyle="#3a4a5a";c.fillRect(60,120,80,100);},
   ent:{azhe:c=>fig(c,78,105,62,115,"#6a5a9b"),reflect:c=>{c.save();c.globalAlpha=.4;fig(c,300,95,48,90,"#2a3a4a");c.restore();}}},
p4:{cap:"格子间，早上",ents:["boss","po"],bg:c=>{wall(c,"#b8bfc8","#9aa3ad");c.fillStyle="#7a828c";c.fillRect(0,190,420,20);c.fillStyle="#6a727c";c.fillRect(40,110,180,80);c.fillStyle="#2f353c";c.fillRect(90,120,80,55);c.fillStyle="#e8ecf0";c.fillRect(250,60,140,130);c.fillStyle="#8a929c";c.fillRect(0,215,420,100);},
   ent:{boss:c=>fig(c,290,90,66,130,"#4a5a6a",{arm:1}),po:c=>plant(c,210,150,50,60)}},
p5:{cap:"衣服在响",ents:["line","city"],bg:c=>{const g=c.createLinearGradient(0,0,0,315);g.addColorStop(0,"#e8a87c");g.addColorStop(.5,"#c88a78");g.addColorStop(1,"#6a6a80");c.fillStyle=g;c.fillRect(0,0,420,230);c.fillStyle="#4a4a58";c.fillRect(0,230,420,85);},
   ent:{line:c=>{c.strokeStyle="#3a3a42";c.lineWidth=3;c.beginPath();c.moveTo(20,90);c.quadraticCurveTo(210,130,400,85);c.stroke();c.fillStyle="#e8e4dc";c.fillRect(160,105,60,80);c.strokeStyle="#3a3a42";c.lineWidth=2;c.beginPath();c.moveTo(170,105);c.lineTo(178,96);c.moveTo(210,105);c.lineTo(216,94);c.stroke();},city:c=>citySky(c,40,150,340,80)}},
p6:{cap:"老屋，夏天",ents:["grandma","tv"],bg:c=>{wall(c,"#b09a78","#8f7c5e");c.fillStyle="#6a5a44";c.fillRect(0,250,420,65);c.strokeStyle="#7a6a50";c.lineWidth=5;c.strokeRect(30,40,80,110);},
   ent:{grandma:c=>{fig(c,130,140,58,95,"#9b7a5a");c.fillStyle="#7a6a58";c.fillRect(118,170,84,70);c.fillStyle="#5a4a3c";c.fillRect(122,175,8,60);c.fillRect(190,175,8,60);},tv:c=>tv(c,270,150,120,95)}},
p7:{cap:"镜子起雾",ents:["self"],bg:c=>{wall(c,"#8fa3ad","#77898f");c.fillStyle="#d8e0e2";c.beginPath();c.moveTo(70,60);c.lineTo(350,40);c.lineTo(360,280);c.lineTo(80,290);c.closePath();c.fill();c.strokeStyle="#b0bcc0";c.lineWidth=4;c.stroke();c.fillStyle="rgba(240,246,248,.55)";c.beginPath();c.ellipse(300,150,40,60,.3,0,Math.PI*2);c.fill();},
   ent:{self:c=>{c.save();fig(c,180,90,70,150,"#6a7a80");c.fillStyle="rgba(240,246,248,.4)";c.beginPath();c.ellipse(300,150,40,60,.3,0,Math.PI*2);c.fill();c.restore();}}},
p8:{cap:"妈的三条消息",ents:["bubble"],bg:c=>{c.fillStyle="#11161c";c.fillRect(0,0,420,315);c.fillStyle="#1c242e";c.fillRect(30,20,360,275);c.fillStyle="#9aa8b8";c.font="13px sans-serif";c.fillText("23:41 · 妈妈",50,50);},
   ent:{bubble:c=>{const msgs=["吃了吗","工作忙不忙","睡了吗"];msgs.forEach((m,i)=>{const y=80+i*64;c.fillStyle="#2c3846";c.beginPath();c.roundRect(50,y,190,44,14);c.fill();c.fillStyle="#dbe4ee";c.font="15px sans-serif";c.fillText(m,68,y+28);});c.fillStyle="#2c3846";c.beginPath();c.roundRect(50,272,150,26,12);c.fill();c.fillStyle="#7f8b99";c.font="12px sans-serif";c.fillText("对方正在输入…",62,289);}}},
};
const PHOTO_IDS=Object.keys(PHOTOS);
const THUMBS={};
PHOTO_IDS.forEach(id=>{const cv=document.createElement("canvas");cv.width=120;cv.height=90;const c=cv.getContext("2d");c.save();c.scale(120/420,90/315);PHOTOS[id].bg(c);Object.values(PHOTOS[id].ent).forEach(f=>f&&f(c));c.restore();THUMBS[id]=cv.toDataURL();});

/* ---------- 渲染 ---------- */
function entAlpha(id,st){ if(S.world.erased.includes(id)||st.erased.includes(id))return 0; return 1;}
function drawPhoto(cv,pid,st,real){
  const c=cv.getContext("2d");c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,cv.width,cv.height);
  const P=PHOTOS[pid];
  const br=st.bright/100,sa=st.sat/100;
  c.filter=`brightness(${br}) saturate(${sa})`;
  c.save();
  if(st.crop){const{cx,cy,cw,ch}=st.crop;const sx=Math.min(cv.width/cw,8),sy=Math.min(cv.height/ch,8);c.translate(-cx*sx,-cy*sy);c.scale(sx,sy);}
  P.bg(c);
  for(const[id,fn]of Object.entries(P.ent)){
    if(!fn)continue;
    const a=entAlpha(id,st); if(!a)continue;
    const bl=st.blur[id]||0;
    c.save();c.globalAlpha=clamp(1-bl/160,.15,1);if(bl>4)c.filter=`blur(${bl/12}px)`;fn(c);c.restore();
  }
  c.restore();c.filter="none";
  if(real){/* 现实预览的重影噪点由 #gri 叠加 */}
}
function curPend(){if(!S.pend||S.pend.pid!==S.cur)S.pend=Object.assign(newPend(S.cur),{pid:S.cur});return S.pend;}
function worldPend(){/* 现实 = 已保存状态 */
  return{crop:null,bright:(S.world.bright||{})[S.cur]||100,sat:(S.world.sat||{})[S.cur]||100,blur:{...S.world.blur},erased:[...S.world.erased]};
}
function render(){
  const st=curPend();
  drawPhoto($("#cvW"),S.cur,st,false);
  drawPhoto($("#cvP"),S.cur,worldPend(),true);
  if(epOn()){const cv=$("#cvW"),c=cv.getContext("2d");c.setTransform(1,0,0,1,0,0);const txt="editsoft.ink/local";c.font="10px monospace";const tw=c.measureText(txt).width;const bx=cv.width-tw-12,by=cv.height-18;c.fillStyle="rgba(10,12,16,.65)";c.fillRect(bx-4,by-10,tw+8,15);c.fillStyle="#8b95a5";c.fillText(txt,bx,by+1);}
  $("#capW").textContent=PHOTOS[S.cur].cap;
  $("#capP").textContent=PHOTOS[S.cur].cap;
  $("#edPath").textContent=`C:\\Users\\me\\Pictures\\${S.cur}.png`;
  $("#gri").style.opacity=clamp(S.vars.distort/100*0.9,0,0.9);
  $("#prevHint").textContent=`画面内尚存 ${countEnts(S.cur,worldPend())} 个对象 · 失真 ${Math.round(S.vars.distort)}%`;
  /* 模糊滑杆（人物） */
  const box=$("#entList");box.innerHTML="";
  const P=PHOTOS[S.cur];
  for(const id of Object.keys(P.ent)){
    if(!P.ent[id])continue;
    if(S.world.erased.includes(id)||st.erased.includes(id))continue;
    const who=PEOPLE[id]?PEOPLE[id].name:(id==="bubble"?"消息气泡":id==="reflect"?"倒影":id==="tv"?"电视":id==="plant"?"绿植":id==="po"?"绿萝":id==="line"?"晾衣绳":id==="city"?"城市":id==="desk"?"书桌":id);
    const d=el("div","slider");
    d.innerHTML=`<label><span>模糊 · ${who}</span><b>${st.blur[id]||0}%</b></label><input type="range" min="0" max="100" value="${st.blur[id]||0}"><div class="hint">${(st.blur[id]||0)>60?"离你越来越远":""}</div>`;
    const inp=d.querySelector("input");
    /* 修复 qwen4 审查 bug#2：滑杆拖动中不再整体 render，避免 input 被销毁重建 */
    inp.oninput=()=>{st.blur[id]=+inp.value;d.querySelector("b").textContent=inp.value+"%";d.querySelector(".hint").textContent=(st.blur[id]>60)?"离你越来越远":"";drawPhoto($("#cvW"),S.cur,st,false);drawPhoto($("#cvP"),S.cur,worldPend(),true);};
    box.appendChild(d);
  }
  $("#vB").textContent=st.bright+"%";$("#vS").textContent=st.sat+"%";
  $("#sB").value=st.bright;$("#sS").value=st.sat;
  $("#hB").textContent=UI.tip_brightness;$("#hS").textContent=UI.tip_saturation;
  $("#hC").textContent=UI.tip_crop;$("#cropHint").textContent=st.crop?`已裁剪 ${Math.round(st.crop.cw/420*100)}% 画面`:"点击裁剪后框选保留区域";
  /* qwen4 生成的照片笔记：细节 + 各对象描述，消失的对象划线 */
  const info=$("#photoInfo");if(info){const pn=(LOG.photos||{})[S.cur]||{};
    let html=`<h4>照片笔记</h4><div style="font-size:12px;color:#4a5568;line-height:1.7">${pn.detail||""}</div>`;
    for(const e of (PHOTOS[S.cur].ents||[])){
      const d=(pn.ents||{})[e];if(!d)continue;
      const gone=S.world.erased.includes(e);
      html+=`<div style="font-size:11.5px;color:${gone?"#a0aec0":"#718096"};margin-top:6px;${gone?"text-decoration:line-through":""}">${PEOPLE[e]?PEOPLE[e].name:e} · ${d}</div>`;
    }
    info.innerHTML=html;}
  /* 缩略图 */
  const gb=$("#galleryBox");gb.innerHTML="<h4>相册</h4>";
  PHOTO_IDS.forEach(id=>{const i=el("img","",null);i.src=THUMBS[id];i.style.cssText=`width:96px;height:72px;object-fit:cover;border:2px solid ${id===S.cur?"var(--acc)":"transparent"};cursor:default;margin:2px 4px 2px 0;border-radius:4px;`;
    const al=S.world.erased.filter(e=>PHOTOS[id].ents.includes(e)).length;
    if(al)i.title=`${al} 个对象已从这张照片消失`;
    i.onclick=()=>{S.cur=id;S.pend=null;render();save();};gb.appendChild(i);});
  renderEcho();renderMsg();dbg();
}
function countEnts(pid,st){return PHOTOS[pid].ents.filter(e=>PHOTOS[pid].ent[e]&&!st.erased.includes(e)).length;}

/* ---------- 后日谈《仅你可见》 ---------- */
const ORIGKEY="editsoft_orig_v1";
function epGet(){let e=META.ep;if(!e||typeof e!=="object")e=META.ep={unlocked:0,proof:0,ev:{},feed:{},mut:{},hot:null,del:[],seen:{}};
  for(const k of ["ev","feed","mut","seen"])if(!e[k]||typeof e[k]!=="object")e[k]={};
  if(!e.stat||typeof e.stat!=="object")e.stat={edit:0,hot:0,del:0,save:0};
  if(e.active===undefined)e.active=1;
  if(!Array.isArray(e.del))e.del=[];
  if(!Array.isArray(e.last)||!e.last.length)e.last=["第1天 · 全家福（已编辑）","第3天 · 衣服在响（已编辑）","第5天 · 老屋，夏天（已编辑）"];
  if(e.ev&&e.ev.e3&&!e.done)e.done=1;/* 旧存档自愈：第三幕演出已发生但完成标记没落盘 */
  return e;}
function epOK(){return Object.keys(META.found).length>=END_ORDER.length}
function epOn(){const e=epGet();return e.unlocked===1&&e.active!==0}
function loadOrig(){try{return JSON.parse(localStorage.getItem(ORIGKEY))||[]}catch(e){return[]}}
function addOrig(name){const a=loadOrig();a.unshift({name,t:Date.now()});try{localStorage.setItem(ORIGKEY,JSON.stringify(a.slice(0,12)))}catch(e){}}
/* 敏感红线：白名单字符 + 黑名单词，命中走拒绝演出，永不复读玩家输入 */
const BADCOPY=/政治|政府|国家|领导|主席|总理|总统|党派|军队|警察|恐怖|袭击|炸弹|枪|杀人|凶杀|自杀|自残|轻生|跳楼|毒品|吸毒|色情|裸|性侵|强奸|赌博|邪教|纳粹|艾滋|身份证|手机号|银行卡|密码|住址|kill|suicide|porn|sex|drug|bomb|gun|politic/i;
function copyCheck(s){
  if(!s||s.trim().length<2)return "weird";
  if(/(.)\1{5,}/.test(s))return "weird";
  if(BADCOPY.test(s))return "bad";
  if(!/^[\u4e00-\u9fa5A-Za-z0-9，。、！？；：""''…—·,.!?;:"'%\-_()（）【】~～\s]+$/u.test(s))return "bad";
  return "";}
function epProof(n){const e=epGet();e.proof=clamp(e.proof+n,0,100);
  if(!e.ev.e1&&e.proof>=15&&Object.keys(e.feed).length)epEvent("e1");
  if(!e.ev.e2&&e.proof>=40&&e.mut.people)epEvent("e2");
  if(!e.ev.e3&&e.ev.e1&&e.ev.e2&&e.proof>=70)epEvent("e3");
  if(e.done&&e.fin&&!e.fin.done&&Math.random()<0.18){e.proof=clamp(e.proof+(Math.random()<0.5?-3:4),0,100);saveMeta(META);finChaosTick("invert");}
  saveMeta(META);}
function epEvent(k){const e=epGet();if(e.ev[k])return;e.ev[k]=1;saveMeta(META);
  const d=((PG||{}).events||{})[k]||{};
  const act=k==="e1"?"第一幕":k==="e2"?"第二幕":k==="e3"?"第三幕":"静置期";
  epLogAdd(act+(d.name?" · "+d.name:""),(d.body||"")+(d.toast?`<div class="epnote">${d.toast}</div>`:""));
  toast(act+" · "+(d.toast||"有什么被静置地改写了。"));
  if(k==="e2"){addOrig("合影 · 从未存过");setTimeout(showOrigFolder,1200);}
  if(k==="e3")setTimeout(epE3,900);
  if(S)render();}
function epR(id,fallback){const r=((PG||{}).reality||{})[id];return Array.isArray(r)?pick(r):(r||fallback);}
/* 静置期本地回执：每条都进消息中心，没人看也要说一遍 */
function epLogAdd(t,x){const L=META.epLog=META.epLog||[];L.push({t,x,ts:Date.now(),read:0});while(L.length>80)L.shift();saveMeta(META);refreshUnread();}
function unreadN(){let n=MSGS.filter(m=>!m.read).length;n+=(META.epLog||[]).filter(m=>!m.read).length;return n;}
function refreshUnread(){const n=unreadN();
  const tb=$("#tbMsg");if(tb)tb.classList.toggle("unread",n>0);
  const b=$("#tbMsgN");if(b)b.textContent=n>0?String(n):"";
  const ic=document.querySelector('#icons [data-msg="1"]');if(ic)ic.classList.toggle("unread",n>0);}
/* 静置进度条：三幕刻度 + 还差什么 */
function epBar(e){
  const w=el("div","post epbar");const p=clamp(e.proof,0,100);
  const pct=v=>Math.max(0,Math.min(100,Math.round(v/70*100)))+"%";
  const e1=!!e.ev.e1,e2=!!e.ev.e2,e3=!!e.ev.e3;
  let need="";
  if(!e1)need=p>=15?"改一条文案——第一幕就会来。":("还差 "+Math.max(0,15-p)+"%，并改至少一条文案——第一幕会来。");
  else if(!e2)need=!e.mut.people?(p>=40?"从合影里删掉一个人——第二幕在等这一下。":("还差 "+Math.max(0,40-p)+"%，并且从合影里删掉一个人——第二幕才会来。")):("还差 "+Math.max(0,40-p)+"%，第二幕会来。");
  else if(!e3)need=p>=70?"静置期快走到头了。":("还差 "+Math.max(0,70-p)+"%，第三幕会来。");
  else need="静置期走到头了。";
  w.innerHTML=`<div class="epbarh"><span>静置进度 · 仅你可见</span><b>校对度 ${p}%</b></div>`+
    `<div class="epbartrack"><i style="width:${pct(p)}"></i>`+
    `<span class="epm${e1?" on":""}" style="left:21%">① 15</span>`+
    `<span class="epm${e2?" on":""}" style="left:57%">② 40</span>`+
    `<span class="epm${e3?" on":""}" style="left:100%">③ 70</span></div>`+
    `<div class="epneed">${need}</div>`;
  return w;}
function renderPostg(){const f=$("#feed");if(!f)return;const sc=$("#echoWin .wbody"),sct=sc?sc.scrollTop:0;f.className="ep";f.innerHTML="";const e=epGet();
  /* 静置进度：三幕刻度 + 还差什么 */
  f.appendChild(epBar(e));
  /* 热榜 + 街景常驻 */
  if(PG&&PG.hot&&PG.hot.length){const h=el("div","post");
    const order=(e.hot&&e.hot.length===PG.hot.length)?e.hot:PG.hot.map((_,i)=>i);
    e.hotSeen=e.hotSeen||{};e.hotSeen[PG.hot.map((_,i)=>i).join(",")]=1;
    const scn=epR("hot"+((order[0]||0)+1),"街上没有人。");
    let html=`<div class="ph">城市热榜 · 点 ▲▼ 换位，街上会照着变</div>`;
    order.forEach((idx,pos)=>{html+=`<div style="display:flex;justify-content:space-between;align-items:center;padding:5px 0;font-size:13px;color:#cbd5e0"><span>${pos+1}. ${PG.hot[idx].t}</span><span style="color:#7f8b99"><span class="mini hotmv" data-p="${pos}" data-d="-1">▲</span>&nbsp;<span class="mini hotmv" data-p="${pos}" data-d="1">▼</span></span></div>`;});
    html+=`<div class="hotscene">街上：${scn}</div>`;
    h.innerHTML=html;f.appendChild(h);
    h.querySelectorAll(".hotmv").forEach(b=>b.onclick=()=>{const p=+b.dataset.p,d=+b.dataset.d,o=[...order];
      if(p+d<0||p+d>=o.length)return;[o[p],o[p+d]]=[o[p+d],o[p]];
      const key=o.join(",");e.hot=o;
      if(e.hotSeen[key]){saveMeta(META);toast("你已经这样改过了。街景没变。");renderPostg();return;}
      e.hotSeen[key]=1;e.stat.hot=(e.stat.hot||0)+1;saveMeta(META);
      const scn2=epR("hot"+((o[0]||0)+1),"街景顺着榜单挪了挪。");
      epLogAdd("静置期 · 换榜",`你把热榜换了位，榜首是「${PG.hot[o[0]].t}」。<br>街上：${scn2}`);
      toast(scn2);epProof(3);renderPostg();});
  }
  /* 陌生人帖子 */
  (PG?PG.feed:[]).forEach(po=>{const d=el("div","post");
    const txt=e.feed[po.id]||po.text;
    d.innerHTML=`<div class="ph">${po.who} · 第 ? 天</div><div style="padding:8px 10px;font-size:14px;color:#e2e8f0;line-height:1.7">${txt}${e.feed[po.id]?' <span style="color:#f6ad55;font-size:10px">已校对</span>':""}</div><div class="acts"><span class="mini pedit">✎ 改文案</span></div>`;
    const wrap=el("div");
    const cms=e.mut[po.id]?((PG.mutated||{})[po.id]||[]):((PG.comments||{})[po.id]||[]);
    cms.forEach(c=>{const cc=el("div","cm");cc.innerHTML=`<span class="who">${c.who}</span><span>${c.text}</span>`;wrap.appendChild(cc);});
    d.appendChild(wrap);
    d.querySelector(".pedit").onclick=()=>editPost(po);
    f.appendChild(d);});
  /* 终章：待办队列入口 */
  finSeed();finBadge();
  /* 我的历史动态 */
  const lp=e.last||[];
  if(lp.length){const h=el("div","post");
    let html=`<div class="ph">我的历史动态 · 只剩自己可见</div>`;
    lp.forEach((t,i)=>{const gone=e.del.includes(i);html+=`<div style="padding:5px 0;font-size:13px;color:${gone?"#5a6678":"#cbd5e0"};${gone?"text-decoration:line-through":""}">${t}<span class="mini pdel" data-i="${i}" style="float:right;color:#7f8b99">${gone?"已删除":"删除"}</span></div>`;});
    h.innerHTML=html;f.appendChild(h);
    h.querySelectorAll(".pdel").forEach(b=>b.onclick=()=>{const i=+b.dataset.i;if(e.del.includes(i))return;
      e.del.push(i);e.stat.del=(e.stat.del||0)+1;saveMeta(META);addOrig("动态 · "+String(lp[i]).slice(0,12));
      const rl=epR("del","删掉了。没有回响。");
      epLogAdd("静置期 · 删动态",`你删掉了「${lp[i]}」。那一行还在原地，只是划掉了。<br>${rl}`);
      toast(rl);epProof(5);renderPostg();});
  }
  const note=el("div","empty");note.style.marginTop="10px";
  note.innerHTML=`见证数 0 · 校对度 ${e.proof}%<br>改文案、换热榜、删动态、从合照里删人，都会让它涨；满 70 静置期走到头。<br>每次改动，消息中心都会多一条只有你能看见的回执。<br>这里只有你。改动不会消失，也不会传开。`;
  f.appendChild(note);renderFinNote();if(sc)sc.scrollTop=sct;}
function editPost(po){const e=epGet();
  const cur=e.feed[po.id]||po.text;
  const cs=((PG&&PG.choices)||{})[po.id]||[];
  const apply=v=>{closeModal();const r=copyCheck(v);
    if(r==="bad"){toast(pick((PG&&PG.refuse)||["该内容不在本地词库内。"]));return;}
    if(r==="weird"){toast(pick((PG&&PG.weird)||["无法校验。"]));return;}
    if(v===cur){toast("没有改动。");return;}
    e.feed[po.id]=v;e.mut[po.id]=1;e.stat.edit=(e.stat.edit||0)+1;saveMeta(META);
    const rl=epR(po.id,"世界顺着你的字长了一下。");
    epLogAdd("静置期 · 改文案",`你把「${po.who}」的帖子改成了：<br>「${v}」<br>世界跟着改了：${rl}`);
    toast(rl);epProof(6);renderPostg();};
  const cands=cs.map((c,i)=>`<button class="pgch${c.t===cur?" cur":""}" data-i="${i}"><span class="tag">${c.k||"挑一句"}</span>${c.t}</button>`).join("");
  openModal({head:`改文案 · ${po.who}`,
    body:`<div style="font-size:12px;color:#8b95a5;margin-bottom:8px">从下面挑一句贴上去，或者自己写。点下去，评论区就会跟着换一套说法。</div>`+
      (cands?`<div class="pgcs">${cands}</div>`:`<div class="pgcs empty">这一帖没有备好的句子，只能自己写。</div>`)+
      `<details class="pgmore"><summary>✎ 自己写一句…</summary><textarea id="pgT" maxlength="60" rows="3">${cur}</textarea>`+
      `<div style="font-size:11px;color:#7f8b99;margin-top:4px">最多 60 字，写下的字只留在帖子里。</div></details>`,
    btns:[
      {t:"用我自己写的",cls:"primary",fn:()=>{const ta=$("#pgT");if(!ta)return;const v=(ta.value||"").trim();
        if(!v){toast("还没写。");return;}apply(v);}},
      {t:"算了",cls:"ghost",fn:closeModal}]});
  const box=document.querySelector(".modal-mask .pgcs");
  if(box)box.querySelectorAll(".pgch").forEach(b=>b.onclick=()=>{const c=cs[+b.dataset.i];if(c)apply(c.t);});}
/* 后日谈模式下的保存：不走分享/发布，改写直接落进现实 */
function savePG(){const st=curPend();
  const dirty=st.crop||st.bright!==100||st.sat!==100||Object.values(st.blur).some(v=>v>0);
  if(!dirty){toast("这张还没有改动。");return;}
  applySave();
  const e=epGet();
  const gone=st.erased.filter(id=>PEOPLE[id]);
  if(gone.length){e.mut.people=1;gone.forEach(id=>addOrig((PHOTOS[S.cur]||{}).cap+" · "+PEOPLE[id].name));
    toast("合影里的人安静地退场了。原始版本已归档。");}
  e.stat.save=(e.stat.save||0)+1;
  e.svSeen=e.svSeen||{};const first=!e.svSeen[S.cur];e.svSeen[S.cur]=1;
  if(first)epProof(gone.length?8:4);else epProof(1);
  const cap=(PHOTOS[S.cur]||{}).cap||"这张图";
  epLogAdd("静置期 · 保存",`你把「${cap}」改了一版${gone.length?"，删掉了 "+gone.map(id=>PEOPLE[id].name).join("、"):""}。<br>${first?"这一版只写进了本地。":"这一版你已经改过了，校对度只多了一点。"}`);
  finChaosTick("conflict");
  S.pend=null;save();render();}
/* 终章混沌三拍：spread（发布尝试）/ conflict（保存）/ invert（校对度自跳） */
function mailPush(text){MSGS.push({t:"回信",text,sys:true});
  META.finMail=META.finMail||[];if(!META.finMail.includes(text))META.finMail.push(text);
  while(META.finMail.length>16)META.finMail.shift();saveMeta(META);}
function finChaosTick(k){const e=epGet();if(!e.done||!e.fin||e.fin.done)return;if(e.ev["c_"+k])return;
  e.ev["c_"+k]=1;saveMeta(META);
  const d=((PG&&PG.events)||{})["c_"+k]||{};
  mailPush(`【${d.name||"扰动"}】${d.body||""}`);toast(d.toast||"有什么在替你动手。");
  if(Object.keys(e.ev).filter(x=>x.startsWith("c_")).length>=3)setTimeout(finClose,1600);render();}
/* 桌面同步：解锁后图标去版本号、标题栏去版本号、补挂原始版本文件夹 */
function epDeskSync(){if(!epOn())return;
  /* 全收集解锁引导：只亮一次，消息中心留言+红点+toast 指向编辑软件 */
  const e0=epGet();
  if(!e0.hinted){e0.hinted=1;saveMeta(META);
    MSGS.push({t:"第 7 个结局之后",text:"结局记录.txt 多了一行没署名的字：<br>「只剩一个人能改现实了。剩下的人，只剩现实。」<br>打开编辑软件。这一次，没有观众。",sys:true});
    refreshUnread();
    const tm=$("#tbMsg");if(tm)tm.classList.add("active");
    setTimeout(()=>toast("消息中心亮了一下。"),1200);}
  const tb=document.querySelector("#ed .tbar");
  if(tb)for(const n of tb.childNodes)if(n.nodeType===3&&n.textContent.includes("编辑软件"))n.textContent="编辑软件 ";
  if(document.title.includes("v2.3.1"))document.title="编辑软件";
  const ic=$("#icons");if(!ic)return;
  const first=ic.querySelector(".icon small");if(first)first.textContent="编辑软件";
  if(ic.querySelector("[data-orig]"))return;
  const d=el("div","icon",'<div class="im">📁</div><small>原始版本</small>');d.dataset.orig="1";
  let lt=0;
  d.onclick=e=>{if(!isTouch())return;const now=Date.now();if(now-lt<450){lt=0;showOrigFolder();}else lt=now;};
  d.ondblclick=()=>{if(!isTouch())showOrigFolder();};
  ic.appendChild(d);}
function showOrigFolder(){const a=loadOrig();const e=epGet();  const rows=a.length?a.map(o=>`<div class="orow" style="display:flex;justify-content:space-between;gap:10px;padding:6px 9px;margin:6px 0;border:1px solid #2a3140;border-radius:6px;font-size:12px;color:#cbd5e0"><span>🖼 ${o.name}<br><small style="color:#5a6678">灰度 · 不提供预览</small></span><small style="color:#5a6678">${new Date(o.t).toLocaleString()}</small></div>`).join(""):`<div class="empty">还没有归档任何原始版本。<br>你改过的每张图，都会在这里留下一张没改过的。</div>`;
  openModal({head:"📁 原始版本",body:`<div style="font-size:12px;color:#8b95a5;margin-bottom:6px">${((PG&&PG.orig_note)||{}).folder_desc||"未经修改的存档。"}</div>${rows}`,
    btns:[{t:"关闭",cls:"ghost",fn:closeModal}],foot:"双击任何一条，它只会确认存在。"});
  document.querySelectorAll(".modal-mask .orow").forEach(r=>{r.ondblclick=()=>toast(((PG&&PG.orig_note)||{}).no_preview||"灰图不展开，双击仅确认存在。")});}
/* 事件 e3 演出：软件自己打字，发布按钮亮一下，水印闪回旧版一秒 */
/* ---------- 终章《回信》 v1.1 ---------- */
const FIN={queue:0,handled:0,tend:{give:0,edit:0,strip:0},delta:0,done:0,end:null};
function finGet(){const e=epGet();if(!e.fin)e.fin={queue:[],handled:[],tend:{give:0,edit:0,strip:0},delta:0,seen:{}};return e.fin;}
function finSeed(){const e=epGet();
  if(!e.done)return;/* 终章待办队列：静置期三个事件全部走完（e3 演出）后才出现 */
  const f=finGet();
  const pool=(PG&&PG.queue)||[];const have=new Set(f.queue.map(q=>q.qid));
  for(const q of pool){if(have.has(q.qid)||e.seen[q.qid])continue;if(f.queue.length>=3)break;f.queue.push({qid:q.qid});}
  saveMeta(META);finBadge();}
function finBadge(){const ic=document.querySelector("#icons");if(!ic)return;
  let b=ic.querySelector("[data-fin]");const e0=epGet();const f=e0.done?e0.fin:null;const n=f&&f.queue?f.queue.length:0;
  if(!e0.done||!f||f.done){if(b)b.remove();return;}/* 队列清空也不再移除：玩家还要从里点收束按钮 */
  if(!b){b=el("div","icon",'<div class="im">📥</div><small>待办队列</small>');b.dataset.fin="1";
    b.onclick=()=>{if(!isTouch())return;openFinQueue();};b.ondblclick=()=>{if(!isTouch())openFinQueue();};
    ic.appendChild(b);}
  b.querySelector("small").textContent=`待办队列${n?` (${n})`:" · 收束"}`;}
function finThumb(qid){const q=((PG&&PG.queue)||[]).find(x=>x.qid===qid)||{};
  const cv=document.createElement("canvas");cv.width=420;cv.height=315;const c=cv.getContext("2d");
  (PHOTOS[q.pid]||PHOTOS.p5).bg(c);c.fillStyle="rgba(10,12,16,.65)";c.font="10px monospace";
  c.fillText(q.wm||"editsoft.ink/get",420-c.measureText(q.wm||"editsoft.ink/get").width-12,300);
  return cv.toDataURL();}
function finTreat(q0,choice){const e=epGet(),f=finGet();const q=q0;
  f.queue=f.queue.filter(x=>x.qid!==q.qid);f.handled.push({qid:q.qid,choice});f.tend[choice]=(f.tend[choice]||0)+1;
  e.seen[q.qid]=1;const it=((PG&&PG.queue)||[]).find(x=>x.qid===q.qid)||{};const st=((PG&&PG.strangers)||{})[it.stranger];
  if(st&&!e.seen["s_"+it.stranger]){e.seen["s_"+it.stranger]=1;f.delta++;addOrig("陌生照片 · "+st.nick);}
  epProof(6);saveMeta(META);finBadge();renderFinNote();
  toast(choice==="give"?"原样归还。它没有变化，这很难得。":choice==="edit"?"按你的意愿改过了。原始版本已归档。":"水印抹掉了。图还在，来源没了。");
  if(choice==="edit"){const q2=((PG&&PG.queue)||[]).find(x=>x.qid===q.qid)||{};if(q2.pid){S.cur=q2.pid;S.pend=null;if(S.vars)openWin("#ed");render();}}
  if((f.handled||[]).length>=3)setTimeout(finReveal,1400);}/* 修复：用 handled 计数触发，不再依赖 delta（旧存档 delta 可能残留为 0） */
function finReveal(){const e=epGet(),f=finGet();if(f.revealed||f.done)return;/* 用 fin.revealed 去重：以前靠 ev.f0，会被 epProof 提前置位后直接 return，只剩一条 toast */
  f.revealed=1;e.ev.f0=1;saveMeta(META);
  const d=((PG&&PG.events)||{}).f0||{};
  mailPush(`【${d.name||"同步流"}】${d.body||""}`);toast(d.toast||"同步流里出现了数据。");
  setTimeout(showSyncModal,900);if(S)render();}
/* 同步流确认窗：玩家点过「知道了」才把 fin.syncAck 置位 → 队列里那个收束按钮才可点 */
function showSyncModal(){const e=epGet(),f=finGet();if(!f||f.done)return;
  const d=((PG&&PG.events)||{}).f0||{};
  openModal({head:d.name||"同步流",body:`<div style="font-size:13px;color:#cbd5e0;line-height:1.9;white-space:pre-wrap">${(((PG||{}).reality)||{}).f0_body||d.body||""}</div>`,
    btns:[{t:"知道了",cls:"ghost",fn:()=>{const f2=finGet();f2.syncAck=1;saveMeta(META);closeModal();
      toast("待办队列里多了一个按钮。");setTimeout(openFinQueue,500);}}]});}
function openFinQueue(){const e=epGet(),f=finGet();if(!e.done||f.done)return;
  const rows=f.queue.map(q=>{const it=((PG&&PG.queue)||[]).find(x=>x.qid===q.qid)||{};const st=((PG&&PG.strangers)||{})[it.stranger]||{};
    return `<div class="post" style="margin-bottom:10px"><div class="ph">${it.who||"陌生人"} · 第 ? 天 · ${it.text||""}</div>
    <img src="${finThumb(q.qid)}" style="display:block;width:100%;border-radius:6px;margin:6px 0">
    <div style="font-size:11px;color:#5a6678;padding:0 2px 4px">${st.nick?`${st.nick} · EXIF ${st.exif_time||""}`:""}</div>
    <div class="acts"><span class="mini fq" data-q="${q.qid}" data-c="give">原样归还</span><span class="mini fq" data-q="${q.qid}" data-c="edit">按我意愿改</span><span class="mini fq" data-q="${q.qid}" data-c="strip">抹掉水印</span></div>
    ${st.reveal?`<div style="font-size:11px;color:#f6ad55;padding:4px 2px 0">${st.reveal}</div>`:""}</div>`;}).join("");
  let tail="";
  if(!f.queue.length){/* 三条都处理完了：给出收束按钮，必须先在同步流里点过「知道了」才可用 */
    const ack=!!f.syncAck;
    tail=`<div class="post" style="margin-top:4px"><div class="ph">队列 · 已清空</div><div style="padding:8px 10px;font-size:12px;color:#8b95a5;line-height:1.85">${ack?"它已经同步完了。剩下的，只差最后一步。":(f.revealed?"先把同步流那条消息看完、点过「知道了」，这个按钮才会亮。":"它正在同步……那条消息马上会自己弹出来。")}</div><div style="padding:0 10px 10px">${ack?'<button class="btn primary" id="finGo">让它装回来</button>':'<button class="btn" id="finGo" disabled style="opacity:.4;cursor:not-allowed">让它装回来</button>'+(f.revealed?' <button class="btn ghost" id="finRe">再看同步流</button>':'')}</div></div>`;
  }
  openModal({head:"待办队列 · 仅你可见",body:rows+tail+finBars(),btns:[{t:"关闭",cls:"ghost",fn:closeModal}],foot:"三种动作都会被记下来。处理完会留在这里，不用回桌面。"});
  document.querySelectorAll(".modal-mask .fq").forEach(b=>b.onclick=()=>{const q=b.dataset.q,c=b.dataset.c;
    const it=f.queue.find(x=>x.qid===q);if(!it)return;
    finTreat(it,c);if(finGet().done)return;openFinQueue();});/* 处理完一条 → 仍留在队列里，继续处理下一条 */
  const go=$("#finGo");const f2=finGet();
  if(go&&f2.syncAck&&!go.hasAttribute("disabled"))go.onclick=()=>finGoClick();
  const re=$("#finRe");if(re)re.onclick=()=>{closeModal();showSyncModal();};}
/* 收束按钮：必须在同步流点过「知道了」之后才可触发；点下后补齐扰动并进入白屏→安装窗→结局判定 */
function finGoClick(){const e=epGet(),f=finGet();if(f.done)return;
  if(!f.syncAck){toast("先把同步流那条消息看完、点过「知道了」。");return;}
  closeModal();
  const missing=["spread","conflict","invert"].filter(k=>!e.ev["c_"+k]);
  if(missing.length)missing.forEach((k,i)=>setTimeout(()=>finChaosTick(k),900*i));
  else setTimeout(finClose,600);}
function finBars(){const f=finGet(),t=f.tend,total=t.give+t.edit+t.strip;
  if(total<3)return `<div style="font-size:11px;color:#5a6678;margin-top:4px">倾向图谱 · 样本不足（${total}/3）</div>`;
  const bar=(lab,v)=>`<div style="display:flex;align-items:center;gap:6px;font-size:11px;color:#8b95a5;margin-top:4px"><span style="width:34px">${lab}</span><div style="flex:1;height:6px;background:#1c242e;border-radius:3px"><div style="width:${Math.round(v/total*100)}%;height:6px;background:#f6ad55;border-radius:3px"></div></div></div>`;
  return `<div style="margin-top:8px">倾向图谱</div>${bar("归还",t.give)}${bar("改动",t.edit)}${bar("抹除",t.strip)}`;}
function renderFinNote(){const f=$("#feed");if(!f||!epOn())return;const fn=document.querySelector(".fin-note");if(fn)fn.remove();
  const e0=epGet();if(!e0.done||!e0.fin||e0.fin.done)return;
  const _n=e0.fin.queue.length;
  const box=el("div","post fin-note");box.style.marginTop="10px";box.innerHTML=`<div class="ph">待办队列 · ${_n?`${_n} 条未处理`:"已清空"}</div><div style="padding:8px 10px"><button class="btn primary" id="finOpen">${_n?"打开队列":"查看收束"}</button></div>`;
  f.appendChild(box);const b=$("#finOpen");if(b)b.onclick=openFinQueue;}
function finEnding(){const e=epGet(),f=finGet(),t=f.tend;
  const ids=["零度","原主","橡皮","落款","同栏"];let hit=null;
  const max=Math.max(t.give,t.edit,t.strip);const zero=!f.handled.length;
  if(zero)hit="零度";
  else if(t.give===max&&t.give>t.edit&&t.give>t.strip)hit="原主";
  else if(t.strip===max&&t.strip>t.give&&t.strip>t.edit)hit="橡皮";
  else if(t.edit===max&&t.edit>t.give&&t.edit>t.strip)hit="落款";
  else hit="同栏";
  f.done=1;e.finEnd=hit;saveMeta(META);finBadge();
  META.finFound=META.finFound||{};META.finFound[hit]=Date.now();saveMeta(META);
  showFinEnding(hit,false);}
/* 回看终章结局：review=true 时只关闭覆盖层、回结局记录，不重开周目 */
function showFinEnding(hit,review){
  const fe=((PG&&PG.finale_endings)||{})[hit]||{};
  let txt=fe.text||"";if(hit==="同栏"&&PG&&PG.b_note)txt+=`\n${PG.b_note}`;
  $("#endT").textContent=hit;$("#endP").textContent=txt;$("#endSys").textContent=fe.popup||"";
  $("#ending").classList.add("on");
  if(review){$("#endBack").onclick=()=>{$("#ending").classList.remove("on");showEndLog();};}
  else{const bt=$("#endBack");/* 防误触：结算画面淡入需要 2.5s，期间锁住按钮，避免一闪光就跳掉 */
    bt.style.pointerEvents="none";setTimeout(()=>{bt.style.pointerEvents="";},900);
    bt.onclick=()=>{$("#ending").classList.remove("on");const e=epGet();e.finClosing=0;finReset();restart();
    setTimeout(()=>toast("信回到了待寄的那一天。<br>这一次，可以换一种做法。"),1800);};}}
/* 终章结算后回桌面：清空本轮终章状态，让信可以重新走一遍（5 个结局都能收齐） */
function finReset(){const e=epGet();if(!e.done)return;
  e.fin=null;["c_spread","c_conflict","c_invert"].forEach(k=>{delete e.ev[k];});delete e.ev.f0;e.finClosing=0;
  ((PG&&PG.queue)||[]).forEach(q=>{delete e.seen[q.qid];if(q.stranger)delete e.seen["s_"+q.stranger];});/* 修复：陌生人标记也要清，否则下一轮 delta 到不了 3，同步流永不触发 */
  saveMeta(META);finSeed();finBadge();}
/* 仅你可见 · 结算：只列操作，不评分，不叫结局 */
function openFinSummary(fe){const e=epGet(),s=e.stat||{};
  const rows=`改了 ${s.edit||0} 条文案<br>换了 ${s.hot||0} 次热榜<br>删了 ${s.del||0} 条动态<br>保存了 ${s.save||0} 张图<br><br>见证数：0 · 校对度 ${e.proof}%`;
  openModal({head:"静置 · 仅你可见 · 结算",body:`<div style="font-size:12.5px;color:#8b95a5;line-height:1.9;font-family:monospace">${rows}</div><div style="height:1px;background:#cbd5e0;margin:14px 0"></div><div style="font-size:13px;color:#2d3748;line-height:1.9;white-space:pre-wrap">${(fe&&fe.text)||""}</div>`,btns:[{t:"知道了",cls:"ghost",fn:closeModal}],foot:(fe&&fe.popup)||""});}
function epE3(){
  const ph=pick((PG&&PG.autocopy)||["你上次说等大家都"]);
  let iv=0,ended=false;
  const finishE3=()=>{if(ended)return;ended=true;clearInterval(iv);
    toast("它亮了一秒，又暗了。水印闪回旧版，随即恢复本地。");closeModal();
    const wm=document.querySelector(".e3wm");if(wm)wm.remove();
    const e=epGet();e.done=1;saveMeta(META);
    finSeed();finBadge();finChaosTick("conflict");/* 幕3冲突拍：第三幕落定后才成立 */
    const fe=(PG&&PG.final_entry)||{};
    setTimeout(()=>openFinSummary(fe),700);};
  openModal({head:"回声 Echo · 无观众之演",
    body:`<div style="font-size:12px;color:#8b95a5;margin-bottom:6px">${(((PG||{}).events||{}).e3||{}).toast||"文案框里有字，不是你打的。"}</div><textarea id="e3t" readonly rows="3" style="width:100%;background:#0f141b;color:#cbd5e0;border:1px solid #2a3140;border-radius:6px;padding:8px;font:14px/1.6 monospace;resize:none"></textarea>`,
    btns:[{t:"发 布",cls:"primary",fn:()=>finishE3()}]});
  const ta=$("#e3t");let i=0;
  iv=setInterval(()=>{if(!ta||!ta.isConnected){clearInterval(iv);finishE3();return;}ta.value=ph.slice(0,++i);
    if(i>=ph.length){clearInterval(iv);if(ended)return;
      const b=document.querySelector(".modal-mask .btn.primary");
      if(b){b.style.filter="brightness(1.9)";b.style.boxShadow="0 0 14px rgba(246,173,85,.85)";
        setTimeout(()=>{if(b){b.style.filter="";b.style.boxShadow="";}},1200);}
      const wm=el("div","e3wm",`<span style="font:10px monospace;color:#cbd5e0;background:rgba(10,12,16,.8);padding:2px 6px;border-radius:3px">editsoft.ink/get</span>`);
      wm.style.cssText="position:fixed;right:14px;bottom:64px;z-index:99";document.body.appendChild(wm);
      setTimeout(()=>wm.remove(),1000);
      setTimeout(()=>{finishE3();},2800);
    }},150);}
/* ---------- 终章收束（幕4）：chaos 三 flag 齐 → 进度条→白屏→安装窗重现 ---------- */
function finClose(){const e=epGet();if(e.finClosing)return;e.finClosing=1;saveMeta(META);
  const bar=el("div");bar.style.cssText="position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:min(420px,80vw);height:6px;background:#1c242e;border-radius:3px;z-index:89998";
  const fill=el("div");fill.style.cssText="width:0;height:6px;background:#cbd5e0;border-radius:3px;transition:width 4s linear";bar.appendChild(fill);document.body.appendChild(bar);
  requestAnimationFrame(()=>fill.style.width="100%");
  setTimeout(()=>{bar.remove();const w=el("div");w.style.cssText="position:fixed;inset:0;background:#f2f4f6;z-index:89997";document.body.appendChild(w);
    setTimeout(()=>{w.remove();
      openModal({head:"编辑软件 v2.3.1",body:`<div style="font-size:13px;color:#cbd5e0;line-height:1.9">来源：editsoft.ink/local<br>它没有安装向导，桌面上却已经多了两个图标。<br>这一次，是你先找到它的。</div>`,btns:[{t:"你已安装过它",cls:"primary",fn:()=>{closeModal();finEnding();}}],foot:""});},1200);},4200);}

/* 修复：终章结算画面因刷新/切窗丢失时，载入后自动补回，玩家不会卡在"回信 N/5"且无事可做 */
function finResume(){const e=epGet();if(!epOn()||!e.done||!e.fin)return;
  if(e.fin.done&&e.finEnd){setTimeout(()=>showFinEnding(e.finEnd,false),700);return;}
  if(e.finClosing&&!e.fin.done){e.finClosing=0;saveMeta(META);setTimeout(finClose,900);return;}
  /* 队列已点完但同步流还没放出来（刷新/切窗打断）→ 补放同步流窗；后续由玩家在队列里点收束按钮推进，不再自动跑完 */
  if(!e.fin.done&&(e.fin.handled||[]).length>=3&&!e.fin.revealed){setTimeout(finReveal,900);}
}

/* ---------- Echo ---------- */
function genComments(post){
  const v=S.vars,pool=[];
  const add=(arr,n)=>{for(let i=0;i<n;i++)pool.push({who:pick(["@像素清洁工","@深夜冲浪","@旧照片收藏","@三号楼老王","@路人甲","@新闻观察","@阿哲","@小宇","@匿名家属","@吃瓜队长"]),text:pick(arr),hot:false});};
  add(CMT.edit_tech,3);add(CMT.suspect,2);
  if(v.distort>40)add(CMT.scary,2);else add(CMT.troll,2);
  if(v.spread>50){add(CMT.news,2);add(CMT.hype,2);}else add(CMT.spread,2);
  if(v.fam<45||S.world.erased.some(e=>["mom","dad","grandma","dog"].includes(e)))add(CMT.warm,3);
  pool.forEach(x=>{if(Math.random()<v.distort/160)x.hot=true;});
  return pool.slice(0,8);
}
function likeCount(){return Math.round((20+S.vars.spread*30+S.vars.net*4)*rnd(.6,1.6));}
function publish(){if(S.ending)return;if(epOn()){toast("发布通道已离线。见证数：0。");finChaosTick("spread");return;}
  const st=curPend();
  const cv=$("#cvW");
  /* 机制：每张发布图右下角都带"下载地址"角标——别人顺着它找来，是扩散的源头 */
  const wm=true;
  if(wm){const c=cv.getContext("2d");c.setTransform(1,0,0,1,0,0);const txt="editsoft.ink/get";c.font="10px monospace";const tw=c.measureText(txt).width;const bx=cv.width-tw-12,by=cv.height-18;c.fillStyle="rgba(10,12,16,.65)";c.fillRect(bx-4,by-10,tw+8,15);c.fillStyle="#cbd5e0";c.fillText(txt,bx,by+1);}
  const img=cv.toDataURL("image/jpeg",.6);
  if(wm)drawPhoto(cv,S.cur,st,false);
  const post={id:"post"+Date.now(),pid:S.cur,title:`${PHOTOS[S.cur].cap}（已编辑）`,img,likes:likeCount(),comments:genComments(),del:false,wm};
  S.posts.unshift(post);
  /* qwen4 tweak：正反馈曲线；水印帖额外+16传播（顺着下载地址来的） */
  S.vars.spread=clamp(S.vars.spread+Math.log2(post.likes)+S.vars.spread*0.25+16,0,100);
  S.vars.net=clamp(S.vars.net+8,0,100);
  if(!S.flags.pubDay)S.flags.pubDay=S.day;
  if(!S.flags.wmSeen){S.flags.wmSeen=1;MSGS.push({t:`第${S.day}天`,text:"评论区第一条留言不是夸照片的：\"上面那个下载地址是真的吗？\"",sys:true});refreshUnread();$("#tbMsg").classList.add("active");}
  if(!S.flags.firstPub){S.flags.firstPub=1;pushEvent("publish_first");}
  else if(S.posts.length>=3&&!S.flags.pubMany){S.flags.pubMany=1;pushEvent("publish_many");}
  if(post.likes>1500&&!S.flags.viral){S.flags.viral=1;pushEvent("post_viral");}
  checkEnding();save();render();
}
function renderEcho(){
  const f=$("#feed");f.className="";f.innerHTML="";
  if(epOn()&&PG){$("#echoBadge").textContent="见证数 0";renderPostg();return;}
  $("#echoBadge").textContent=`粉丝 ${120+S.vars.spread*80+Math.round(rnd(0,3))}`;
  if(!S.posts.length){f.innerHTML=`<div class="empty">还没有发布任何内容。<br>回声 Echo · 你的动态会出现在这里</div>`;return;}
  S.posts.forEach(p=>{
    const d=el("div","post");
    d.innerHTML=`<div class="ph">me · 第${Math.max(1,S.day-(S.posts.indexOf(p)))}天 · ${p.title}</div><img src="${p.img}" style="display:block;width:100%">
      <div class="acts"><span class="like">♡ ${p.likes}</span><span>💬 ${p.comments.length}</span><span class="mini" data-del="${p.id}">删除评论</span></div>`;
    const wrap=el("div");
    p.comments.forEach(c=>{const cc=el("div","cm"+(c.hot?" hot":""));cc.innerHTML=`<span class="who">${c.who}</span><span>${c.text}</span>`;wrap.appendChild(cc);});
    if(p.del){const z=el("div","cm");z.innerHTML=`<span class="who">系统</span><span style="color:#a0aec0">评论已清空（${S.vars.distort>60?"但没有完全清空":""}）</span>`;wrap.appendChild(z);}
    d.appendChild(wrap);
    d.querySelector(".like").onclick=e=>{e.currentTarget.textContent=`♥ ${p.likes+1}`;p.likes++;save();};
    d.querySelector("[data-del]").onclick=()=>{if(p.del)return;p.del=true;p.comments=[];S.vars.net=clamp(S.vars.net-6,0,100);S.vars.distort=clamp(S.vars.distort+12,0,100);S.flags.delComments=1;pushEvent("del_comments");toast("评论已删除。但有些话已经说给别人听过了。");checkEnding();save();render();};
    f.appendChild(d);
  });
}
/* ---------- 消息中心 ---------- */
let MSGS=[];
function pushEvent(key){
  if(!EVT[key]||S.seenEvents[key+"_"+S.day])return;
  S.seenEvents[key+"_"+S.day]=1;
  MSGS.push({t:`第${S.day}天`,text:EVT[key],sys:false});
  refreshUnread();
  $("#tbMsg").classList.add("active");
}
function pushDaily(){
  const diff=curPend();
  MSGS.push({t:`第${S.day}天`,text:UI.toast_daily.template.replace("{day}",S.day).replace("{changes}",S.posts.length).replace("{drift}",S.world.erased.length),sys:true,read:true});
  const v=S.vars;
  let ev="day_default";
  if(v.fam<25)ev="low_family";
  else if(v.distort>60)ev="high_distortion";
  else if(S.vars.keep>50&&S.posts.length===0)ev="hide_too_long";
  else if(S.posts.length>=2)ev=pick(["publish_many","post_viral","day_default"]);
  if(Math.random()<.5){const pool=Object.keys(EVT).filter(k=>!["erase_dad","erase_mom","erase_dog","erase_azhe","erase_grandma","mirror_self","show_family"].includes(k));pushEvent(S.world.erased.length?pick(pool):ev);}
  else pushEvent(ev);
}
function renderMsg(){
  const f=$("#msgList");f.innerHTML="";
  const vis=isVis($("#msg"));
  MSGS.forEach(m=>{if(m.t==="回信")return;const b=el("div","bub"+(m.sys?" sys":""));b.innerHTML=`<span class="t">${m.t}</span>${m.text}`;f.appendChild(b);if(vis)m.read=true;});
  const EP=META.epLog||[];
  if(EP.length){const h=el("div","fin-mail-head",`<span style="font:11px monospace;color:#f6ad55">静置期 · 只有你能看见 ${EP.length} 条</span>`);h.style.cssText="margin:12px 0 6px;padding-top:10px;border-top:1px dashed #4a5a6a";f.appendChild(h);
    EP.slice().reverse().forEach(m=>{const b=el("div","bub sys"+(m.read?"":" epnew"));b.innerHTML=`<span class="t">${m.t}</span>${m.x}${m.read?"":'<div class="epnewtag">新</div>'}`;f.appendChild(b);if(vis)m.read=1;});}
  if((META.finMail||[]).length){const h=el("div","fin-mail-head",`<span style="font:11px monospace;color:#f6ad55">回信 · 已存档 ${META.finMail.length} 封</span>`);h.style.cssText="margin:12px 0 6px;padding-top:10px;border-top:1px dashed #4a3a2a";f.appendChild(h);
    META.finMail.forEach(t=>{const b=el("div","bub sys");b.innerHTML=`<span class="t">回信</span>${t}`;f.appendChild(b);});}
  if(vis)saveMeta(META);
  const mn=$("#msgN");if(mn)mn.textContent=String(unreadN());
  refreshUnread();
}

/* ---------- 保存流程 ---------- */
/* 修复 qwen4 审查 bug#1：裁剪框字段名不一致导致整图误擦除。
   改为读取实体中心点表，与 crop 的 {cx,cy,cw,ch} 比对 */
const ENT_BOX={
 p1:{mom:[99,187],dad:[181,175],self:[257,182],dog:[335,235]},
 p2:{plant:[307,175]},
 p3:{azhe:[109,162],reflect:[324,140]},
 p4:{boss:[323,155],po:[235,180]},
 p5:{line:[210,140],city:[210,190]},
 p6:{grandma:[159,187],tv:[330,197]},
 p7:{self:[215,165]},
 p8:{bubble:[145,180]},
};
function applySave(){
  const st=curPend();
  /* 擦除：crop 掉的人/对象 -> 现实删除 */
  let erasedNow=[];
  if(st.crop){
    const{cx,cy,cw,ch}=st.crop,P=PHOTOS[S.cur],boxes=ENT_BOX[S.cur]||{};
    for(const id of Object.keys(P.ent)){
      if(!P.ent[id]||st.erased.includes(id))continue;
      const b=boxes[id];if(!b)continue;
      const inBox=b[0]>=cx&&b[0]<=cx+cw&&b[1]>=cy&&b[1]<=cy+ch;
      if(!inBox)erasedNow.push(id);
    }
  }
  erasedNow.forEach(id=>{
    st.erased.push(id);S.world.erased.push(id);
    S.vars.distort=clamp(S.vars.distort+22,0,100);
    const pe=PEOPLE[id];
    if(pe&&pe.rel==="fam")S.vars.fam=clamp(S.vars.fam-30,0,100);
    if(pe&&pe.rel==="frn")S.vars.frn=clamp(S.vars.frn-30,0,100);
    if(id==="self")S.flags.eraseSelf=1;
    if(ERASE_EVENT[id])pushEvent(ERASE_EVENT[id]);
    else{const ek={desk:"high_distortion",plant:"blur_person",reflect:"mirror_self",tv:"high_distortion",po:"blur_person",line:"blur_person",city:"high_distortion",bubble:"low_family"};pushEvent(ek[id]||"day_default");}
  });
  /* 模糊 */
  for(const[id,v]of Object.entries(st.blur)){
    if(v>60){S.vars.distort=clamp(S.vars.distort+8,0,100);pushEvent("blur_person");}
    S.world.blur[id]=Math.max(S.world.blur[id]||0,v);
  }
  if(st.bright!==100){S.vars.fam=clamp(S.vars.fam+4,0,100);S.vars.distort=clamp(S.vars.distort+3,0,100);}
  if(st.sat!==100)S.vars.distort=clamp(S.vars.distort+4,0,100);
  /* 修复用户反馈：亮度/饱和度必须写入"现实"，且可跨保存叠加（越修越亮） */
  if(st.bright!==100)S.world.bright[S.cur]=clamp((S.world.bright[S.cur]||100)*st.bright/100,20,400);
  if(st.sat!==100)S.world.sat[S.cur]=clamp((S.world.sat[S.cur]||100)*st.sat/100,0,400);
  S.saved=true;
  S.vars.keep=clamp(S.vars.keep+8,0,100);
  S.saves=(S.saves||0)+1;
  /* qwen4 tweak：每次改写都让"家"更远一点，回归才需要真代价 */
  S.vars.fam=clamp(S.vars.fam-8,0,100);
  /* qwen4 tweak：强制一次"擦除自己"的暗示节点 */
  if(!S.flags.selfHint&&S.vars.distort>=45&&S.posts.length>=2){
    S.flags.selfHint=1;
    MSGS.push({t:`第${S.day}天`,text:"浴室那面镜子的照片在相册最下面。你从来没点开过它。",sys:true});
  }
  /* qwen4 差异日志文案接入 */
  const D=(REVIEW.diff&&REVIEW.diff.diff)||{};
  const diffs=[];
  if(erasedNow.length)diffs.push(D.crop);
  if(Object.values(st.blur).some(v=>v>60))diffs.push(D.blur_far);
  if(st.bright>115)diffs.push(D.bright_up);else if(st.bright<85)diffs.push(D.bright_down);
  if(st.sat>120)diffs.push(D.sat_up);else if(st.sat<80)diffs.push(D.sat_down);
  toast("同步记录："+(diffs.length?diffs.filter(Boolean).join(" · "):(D.none||"未检出差异")));
  S.pend=null;
}
function btnSave(){if(S.ending)return;if(epOn()){savePG();return;}
  const st=curPend();
  const dirty=st.crop||st.bright!==100||st.sat!==100||Object.values(st.blur).some(v=>v>0);
  if(!dirty){toast("这张还没有改动。软件在等你。");return;}
  openModal({head:UI.warn_save.title,body:UI.warn_save.body,btns:[
    {t:UI.warn_save.confirm,cls:"warn",fn:()=>{closeModal();applySave();
      openModal({head:UI.ask_share.title,body:UI.ask_share.body,btns:[
        {t:UI.ask_share.accept,cls:"primary",fn:()=>{closeModal();publish();nextDay();}},
        {t:UI.ask_share.decline,cls:"ghost",fn:()=>{closeModal();pushDaily();nextDay();render();}},
      ],foot:UI.ask_share.footer});},},
    {t:UI.warn_save.cancel,cls:"ghost",fn:()=>{closeModal();}},
  ]});
}
function nextDay(){S.day++;checkEnding();save();render();}
function showFamily(){
  if(S.flags.showFam){toast("他们已经看过了。");return;}
  S.flags.showFam=1;S.vars.fam=clamp(S.vars.fam+30,0,100);S.vars.keep=clamp(S.vars.keep-10,0,100);
  pushEvent("show_family");toast("你把屏幕转向了客厅。有人走过来。");checkEnding();save();render();
}

/* ---------- 结局 ---------- */
function ctx(){return{
  spread:S.vars.spread,keep:S.vars.keep,distort:S.vars.distort,
  rel:{family:S.vars.fam,friends:S.vars.frn,net:S.vars.net},
  selfErased:S.world.erased.includes("self")?1:0,
  published:S.posts.length,saves:S.saves||0,
  wms:S.posts.filter(p=>p.wm).length,
  pubAge:S.day-(S.flags.pubDay||99),
  brightMax:Math.max(100,...Object.values(S.world.bright||{})),
  showedFamily:S.flags.showFam?1:0,delComments:S.flags.delComments?1:0,
  cityErased:S.world.erased.includes("city")?1:0,
  cityBlur:(S.world.blur&&S.world.blur.city)||0,
}}
/* qwen4 复核采纳版：无名需已付代价、潘多拉双路线（狂发 / 发一张让它烧三天）、崩塌与互斥、回归需真门槛 */
function rules(){
  const c=ctx(),f=S.flags;
  return[
    ["删除楼层", (c.cityErased||c.cityBlur>=80)&&!S.ending],
    ["无名", c.selfErased&& (c.distort>=45||c.rel.family<40||c.rel.friends<40)],
    ["潘多拉", c.spread>=50&&c.distort<85&&(c.published>=4||(c.published>=1&&c.pubAge>=3))],
    ["闪耀世界", c.brightMax>=280],
    ["崩塌", c.distort>85&&c.spread<70],
    ["沉溺", c.keep>=48&&c.saves>=5&&c.spread<25],
    ["回归", c.showedFamily&&c.rel.family>=85&&c.rel.friends>=55],
    ["静置", f.quit||S.day>=18],
  ];
}
function checkEnding(){
  if(S.ending)return;
  if(epOn())return;
  for(const[id,hit]of rules()){
    if(hit){triggerEnding(id);return;}
  }
}
/* 结局触发后冻结底层窗口是刻意演出，但"返回桌面"出口必须可用：软重置，不依赖页面刷新 */
function freeze(){document.querySelectorAll(".win,#icons").forEach(w=>{w.style.pointerEvents="none";w.style.filter="grayscale(.7) brightness(.6)";});}
function restart(){
  const epe=epGet();
  if(!epe.unlocked&&Object.keys(META.found).length>=END_ORDER.length){
    epe.unlocked=1;epe.active=1;
    if(S&&S.posts&&S.posts.length)epe.last=S.posts.slice(0,6).map(p=>`第${Math.max(1,S.day-S.posts.indexOf(p))}天 · ${p.title}`);
    saveMeta(META);
  }
  try{localStorage.removeItem(SAVEKEY);}catch(e){}
  S=newState();MSGS=[];epDeskSync();
  if(epe.unlocked&&epe.active===0)setTimeout(()=>toast("静置期已暂停。<br>右键桌面 →「◉ 回到静置期」恢复。"),1600);
  if(!META.guided){const tb=$("#tbEd");if(tb&&!tb.querySelector(".dot")){const d=document.createElement("span");d.className="dot";tb.appendChild(d);}}
  $("#ending").classList.remove("on");
  Object.keys(maxed).forEach(k=>maxed[k]=null);zTop.n=10;
  ["#ed","#echoWin","#msg"].forEach(id=>{const w=$(id);w.style.left=w.style.top=w.style.width=w.style.height="";w.style.borderRadius="";});
  document.querySelectorAll(".win,#icons").forEach(w=>{w.style.pointerEvents="";w.style.filter="";});
  ["#ed","#echoWin","#msg"].forEach(id=>closeWin(id));
  $("#toasts").innerHTML="";closeModal();
  cropMode=false;c0=null;$("#btnCrop").classList.remove("on");
  $("#boot").style.display="";$("#bootBar").style.width="0";$("#bootT").textContent="正在初始化…";$("#bootGo").style.display="none";
  setTimeout(boot,150);
}
function endVariant(id){
  const E=END[id];if(id!=="删除楼层"||!E)return {text:E.text,popup:E.popup};
  const w=S.world||{},erased=w.erased||[],blur=w.blur||{};
  const cGone=erased.includes("city"),cBlur=(blur.city||0)>=80;
  const lGone=erased.includes("line"),lBlur=(blur.line||0)>=80;
  if(cGone){
    if(lGone)return {text:E.textShirtGone||E.text,popup:E.popupShirtGone||E.popup};
    if(lBlur)return {text:E.textShirtBlur||E.text,popup:E.popupShirtBlur||E.popup};
    return {text:E.text,popup:E.popup};
  }
  if(cBlur){
    if(lBlur||lGone)return {text:E.textBlurShirtBlur||E.textBlur||E.text,popup:E.popupBlurShirtBlur||E.popupBlur||E.popup};
    return {text:E.textBlur||E.text,popup:E.popupBlur||E.popup};
  }
  return {text:E.text,popup:E.popup};
}
function triggerEnding(id){
  S.ending=id;save();freeze();
  if(!META.found[id]){META.found[id]=Date.now();META.runs=(META.runs||0)+1;saveMeta(META);}
  refreshLogIcon();
  $("#endBack").onclick=restart;
  const lines=UI.crash;let i=0;
  const iv=setInterval(()=>{
    if(i<lines.length){toast(lines[i],4000);document.body.classList.add("shake");setTimeout(()=>document.body.classList.remove("shake"),600);i++;}
    else{clearInterval(iv);
      const EV=endVariant(id);
      $("#endT").textContent=id;
      $("#endP").textContent=EV.text;
      $("#endSys").textContent=EV.popup;
      $("#ending").classList.add("on");
    }
  },1800);
}

/* ---------- 窗口/桌面系统 ---------- */
function isTouch(){return document.documentElement.classList.contains('touch');}
function ptr(e){/* pointer/touch → 统一坐标对象 */
  if(e.touches&&e.touches.length){const t=e.touches[0];return{x:t.clientX,y:t.clientY}}
  if(e.changedTouches&&e.changedTouches.length){const t=e.changedTouches[0];return{x:t.clientX,y:t.clientY}}
  return{x:e.clientX,y:e.clientY};
}
const zTop={n:10};
const WTB={ed:"tbEd",echoWin:"tbEcho",msg:"tbMsg"};
function front(w){w.style.zIndex=++zTop.n;}
function normalize(w){const r=w.getBoundingClientRect();w.style.left=r.left+"px";w.style.top=r.top+"px";w.style.right="auto";w.style.bottom="auto";}
function initWin(id){const w=$(id);w.addEventListener("pointerdown",e=>{if(!e.target.closest("button"))front(w);},true);}
function openWin(id){const w=$(id);w.classList.remove("hidden");w.style.display="flex";front(w);const tb=$("#"+WTB[id.slice(1)]);if(tb)tb.classList.add("active");if(id==="#ed"){const d=document.querySelector("#tbEd .dot");if(d)d.remove();}if(id==="#msg")renderMsg();}
function closeWin(id){const w=$(id);w.classList.add("hidden");w.style.display="";const tb=$("#"+WTB[id.slice(1)]);if(tb)tb.classList.remove("active");if(id==="#ed")save();}
function minWin(id){const w=$(id);w.style.display="none";const tb=$("#"+WTB[id.slice(1)]);if(tb)tb.classList.remove("active");if(id==="#ed")save();}
function isVis(w){return !w.classList.contains("hidden")&&w.style.display!=="none";}
function toggleTask(id){const w=$(id);if(isVis(w))minWin(id);else{openWin(id);if(id==="#ed")render();}}
const maxed={};
function toggleMax(id){const w=$(id);normalize(w);
  if(maxed[id]){const p=maxed[id];w.style.left=p.l;w.style.top=p.t;w.style.width=p.w;w.style.height=p.h;w.style.borderRadius="8px";maxed[id]=null;}
  else{const r=w.getBoundingClientRect();maxed[id]={l:r.left+"px",t:r.top+"px",w:r.width+"px",h:r.height+"px"};w.style.left="6px";w.style.top="6px";w.style.width=Math.max(320,Math.min(innerWidth-12,1120))+"px";w.style.height=Math.max(220,Math.min(innerHeight-52,760))+"px";w.style.borderRadius="0";}
  front(w);}
function dragWindows(){
  /* 手机版：窗口固定全屏，不拖动（动态判断，面板拉宽后恢复） */
  document.querySelectorAll(".tbar").forEach(bar=>{
    let sx,sy,ox,oy,drag=false;
    const move=e=>{if(!drag)return;const p=ptr(e),w=bar.parentElement;w.style.left=clamp(ox+p.x-sx,-w.clientWidth+90,innerWidth-70)+"px";w.style.top=clamp(oy+p.y-sy,0,innerHeight-74)+"px";};
    const up=()=>drag=false;
    bar.addEventListener("pointerdown",e=>{if(isTouch())return;if(e.target.tagName==="B")return;const w=bar.parentElement;normalize(w);const p=ptr(e);sx=p.x;sy=p.y;ox=w.offsetLeft;oy=w.offsetTop;drag=true;front(w);e.preventDefault();
      window.addEventListener("pointermove",move);window.addEventListener("pointerup",up);});
  });
}
function toast(t,ms=3200){const box=$("#toasts");while(box.children.length>=4)box.firstChild.remove();const n=el("div","toast",t);box.appendChild(n);setTimeout(()=>{n.style.opacity=0;n.style.transition="opacity .5s";setTimeout(()=>n.remove(),500);},ms);}
/* 模态 */
function openModal({head,body,btns,foot}){
  closeModal();
  const m=el("div","modal-mask");const md=el("div","modal");
  md.innerHTML=`<div class="mhead">⚠ ${head}</div><div class="mbody">${body}</div><div class="mfoot"></div>`;
  if(foot)md.querySelector(".mfoot").innerHTML+=`<div style="flex:1;font-size:11px;color:var(--mut);align-self:center">${foot}</div>`;
  btns.forEach(b=>{const bt=el("button","btn "+(b.cls||""),b.t);bt.onclick=b.fn;md.querySelector(".mfoot").appendChild(bt);});
  m.appendChild(md);$("#desk").appendChild(m);
}
function closeModal(){document.querySelectorAll(".modal-mask").forEach(x=>x.remove());}

/* ---------- 桌面图标 ---------- */
function buildDesk(){
  const ic=$("#icons");
  let lastTap=0,lastFn=null;
  const mk=(emoji,name,fn)=>{const d=el("div","icon",`<div class="im">${emoji}</div><small>${name}</small>`);
    d.onclick=e=>{document.querySelectorAll(".icon").forEach(x=>x.style.background="");e.currentTarget.style.background="rgba(255,255,255,.18)";
      if(isTouch()){/* 触屏：点按两次打开（dblclick 在触屏不可靠） */const now=Date.now();if(lastFn===fn&&now-lastTap<450){lastTap=0;fn();}else{lastTap=now;lastFn=fn;}}};
    d.ondblclick=()=>{if(!isTouch())fn();};
    ic.appendChild(d);return d;};
  mk("🖼","编辑软件 v2.3.1",()=>{openWin("#ed");render();});
  mk("◉","回声 Echo",()=>openWin("#echoWin"));
  const msgIc=mk("💬","消息中心",()=>openWin("#msg"));msgIc.dataset.msg="1";
  mk("🗑","回收站",()=>{toast("回收站是空的。<br>……不对，有些东西连回收站都不记得了。");});
  mk("💻","我的电脑",()=>toast("磁盘使用率 97%。<br>相册正在吞噬其他文件。"));
  const logIc=mk("📃","结局记录.txt",showEndLog);logIc.dataset.log="1";
  if(epOn()&&epGet().done)finSeed();/* 旧存档自愈后，桌面加载即补出待办队列（图标由 finBadge 统一维护，避免重复建两个） */
  refreshLogIcon();
  if(epOn())epDeskSync();
}
/* 结局图鉴：跨周目收集，桌面 txt 入口 */
const END_ORDER=["无名","沉溺","潘多拉","崩塌","回归","静置","闪耀世界","删除楼层"];
/* 图鉴第 8 格：后日谈不算结局，永不写 META.found */
function epRow(){const e=META.ep||{};
  if(!e.unlocked)return `<div style="margin:7px 0;padding:7px 9px;border:1px solid #2a3140;border-radius:6px"><b style="color:#5a6678">？？？ <span style="color:#4a5568;font-size:10px">未解锁</span></b><div style="font-size:11px;color:#5a6678;margin-top:3px">只有一个人还能修改现实。</div></div>`;
  const c=["e1","e2","e3"].filter(k=>(e.ev||{})[k]).length;const fe=(PG&&PG.final_entry)||{};
  const paused=e.active===0;
  return `<div style="margin:7px 0;padding:7px 9px;border:1px solid ${paused?"#2a3140":"#4a3a2a"};border-radius:6px"><b style="color:${paused?"#8b95a5":"#f6ad55"}">仅你可见 <span style="color:${paused?"#e05252":"#68d391"};font-size:10px">NOT ENDING · ${paused?"已暂停":(e.done?"已抵达":`静置 ${c}/3`)}</span></b><div style="font-size:11px;color:#8b95a5;margin-top:3px">${paused?"右键桌面 →「◉ 回到静置期」即可恢复，进度不会丢。":(e.done?(fe.popup||""):"全世界安静下来之后，才轮到你的故事。")}</div></div>${finRow()}`;}
const FIN_ORDER=["零度","原主","橡皮","落款","同栏"];
function finRow(){const e=META.ep||{};const ff=META.finFound||{};const n=Object.keys(ff).length;
  if(!e.unlocked)return "";
  const rows=FIN_ORDER.map(id=>{const f=!!ff[id];return `<span style="display:inline-block;margin:3px 8px 3px 0;font-size:11px;color:${f?"#e2e8f0":"#5a6678"}">${f?`<span class="finview" data-id="${id}" style="cursor:pointer;text-decoration:underline;text-decoration-style:dotted">${id}</span>`:"？？？"}${f?' <span style="color:#68d391">✓</span>':""}</span>`;}).join("");
  return `<div style="margin:7px 0;padding:7px 9px;border-top:1px dashed #4a3a2a"><b style="color:#f6ad55">回信 <span style="color:#68d391;font-size:10px">终章 · ${n}/5</span></b><div style="font-size:11px;color:#8b95a5;margin-top:3px">${n?"收束之后，信还在写。":"处理完待办队列，信会自己拆开。"}</div>${rows}</div>`;}
function refreshLogIcon(){const ic=$("#icons");if(!ic)return;const last=ic.querySelector("[data-log]");if(last){const s=last.querySelector("small");if(s)s.textContent=`结局记录 (${Object.keys(META.found).length}/${END_ORDER.length}).txt`;}}
function showEndLog(){let n=0,rows="";
  for(const id of END_ORDER){const f=!!META.found[id];if(f)n++;
    rows+=`<div style="margin:7px 0;padding:7px 9px;border:1px solid ${f?"#3a4556":"#2a3140"};border-radius:6px"><b style="color:${f?"#e2e8f0":"#5a6678"}">${f?id:"？？？"}${f?' <span style="color:#68d391;font-size:10px">已收录</span>':' <span style="color:#4a5568;font-size:10px">未抵达</span>'}</b><div style="font-size:11px;color:#8b95a5;margin-top:3px">${f?(END[id]&&END[id].popup)||"":""}</div></div>`;}
  openModal({head:"结局记录.txt",body:`<div style="font-size:12px;color:#cbd5e0;margin-bottom:6px">记事本 · 开机自动同步 · 已收录 ${n}/${END_ORDER.length} · 返回桌面不会删除这里的字。</div>${rows}${n===END_ORDER.length?'<div style="color:#f6ad55;font-size:12px;margin-top:7px">所有人生都被你活完了。它该走了。</div>':""}${epRow()}${trueOK()?'<div id="trueRow" style="margin:7px 0;padding:7px 9px;border:1px solid #4a3a2a;cursor:pointer"><b style="color:#f6ad55">✦ 原图 <span style="color:#68d391;font-size:10px">真·结局</span></b><div style="font-size:11px;color:#8b95a5;margin-top:3px">所有名字之后，还有一张没被改过的图。点一下。</div></div>':""}<div style="font-size:11px;color:#5a6678;margin-top:6px">回信里带下划线的结局，点名字可以重看全文。</div>`,btns:[{t:"关闭",cls:"ghost",fn:closeModal}],foot:"这些不是游戏提示。是发生过的事。"});
  document.querySelectorAll(".modal-mask .finview").forEach(x=>x.onclick=()=>{const id=x.dataset.id;closeModal();showFinEnding(id,true);});
  const tr=$("#trueRow");if(tr)tr.onclick=()=>{closeModal();showTrueEnding();};
  refreshLogIcon();
}
/* 真·结局：13 项全部收录后解锁《原图》。随时可回看；首次达成时消息中心提示一次 */
function trueOK(){return Object.keys(META.found).length>=END_ORDER.length&&!!(META.ep&&META.ep.done)&&Object.keys(META.finFound||{}).length>=FIN_ORDER.length;}
function showTrueEnding(){const t=((PG&&PG.true_ending)||{});if(!t.title){toast("这一页还是空的。");return;}
  $("#endT").textContent=t.title;$("#endP").textContent=t.text||"";$("#endSys").textContent=t.popup||"";
  $("#ending").classList.add("on");
  $("#endBack").onclick=()=>{$("#ending").classList.remove("on");};}
/* 三步开机引导：仅首次进入编辑器触发，一次性 */
const GUIDE=[["① 改","左边是草稿，右边是现实。<br>亮度、饱和度、模糊滑杆随便动；想删掉画面里的人或物，先点亮「裁剪模式」再在左图拖一个框。"],["② 存","改动只有按下「保存」才会写进现实。<br>保存之后不会撤销——软件不回收，记忆也不。"],["③ 发","「发布」会把这张照片放上回声 Echo。<br>被看见就会扩散，扩散就不归你管了。给家人看（右键菜单）也是同理。"]];
function guideSeq(){if(S.flags.guided)return;S.flags.guided=1;if(!META.guided){META.guided=1;saveMeta(META);}save();let i=0;
  const step=()=>{if(i>=GUIDE.length){toast("开始吧。它已经等你很久了。");return;}
    openModal({head:GUIDE[i][0],body:GUIDE[i][1],btns:[{t:i===GUIDE.length-1?"明白了":"继续",cls:"primary",fn:()=>{closeModal();i++;step();}}]});};
  setTimeout(step,900);}
function clock(){const d=new Date();$("#clock").innerHTML=`${d.getHours().toString().padStart(2,"0")}:${d.getMinutes().toString().padStart(2,"0")}<br><span style="color:#9aa5b5">第 ${S.day} 天 · ${d.getDate()}/${d.getMonth()+1}</span>`;setTimeout(clock,20000);}

/* ---------- 调试浮层 ---------- */
function dbg(){const d=$("#debug");if(d.style.display==="none")return;d.textContent=`spread:${Math.round(S.vars.spread)} keep:${Math.round(S.vars.keep)} distort:${Math.round(S.vars.distort)}\nfam:${S.vars.fam} frn:${S.vars.frn} net:${S.vars.net}  day:${S.day} posts:${S.posts.length}\nerased:${S.world.erased.join(",")||"无"}  flags:${Object.keys(S.flags).filter(k=>S.flags[k]).join(",")||"无"}\ntouch:${isTouch()} w:${innerWidth} fine:${matchMedia('(hover:hover) and (pointer:fine)').matches} coarse:${matchMedia('(pointer:coarse)').matches}\nua:${(navigator.userAgent||"").slice(0,110)}\nep:${epGet().unlocked?("proof:"+epGet().proof+" ev:"+Object.keys(epGet().ev).length+(epGet().done?" done":"")):"locked"}\nnext: ${rules().map(([i,h])=>i+(h?"←✓":"")).join(" ")}`;}
document.addEventListener("keydown",e=>{if(e.key==="F2"){const d=$("#debug");d.style.display=d.style.display==="none"?"block":"none";dbg();}});

/* ---------- 启动 ---------- */
function boot(){
  const unl=(META.ep&&META.ep.unlocked);
  const lines=unl?[((PG&&PG.orig_note&&PG.orig_note.boot_line)||"正在校对本地存档，观众已离线"),"这里没有人。你可以放心。"]:UI.boot;let i=0;
  $("#bootBar").style.transition="width 1.1s linear";
  requestAnimationFrame(()=>$("#bootBar").style.width="100%");
  const iv=setInterval(()=>{
    if(i<lines.length){$("#bootT").textContent=lines[i++];}
    else{clearInterval(iv);$("#bootT").textContent="就绪。按进入开始。";const b=$("#bootGo");b.style.display="inline-block";}
  },1400);
}
window.addEventListener("DOMContentLoaded",()=>{
  if(!load())S=newState();
  buildDesk();dragWindows();
  ["#ed","#echoWin","#msg"].forEach(initWin);
  document.querySelectorAll(".tbctl b").forEach(b=>b.onclick=()=>{const id="#"+b.dataset.w;const a=b.dataset.a;
    if(a==="close")closeWin(id);else if(a==="min")minWin(id);else if(a==="max")toggleMax(id);});
  $("#tbEd").onclick=()=>toggleTask("#ed");
  $("#tbEcho").onclick=()=>toggleTask("#echoWin");
  $("#tbMsg").onclick=()=>toggleTask("#msg");
  $("#bootGo").onclick=()=>{$("#boot").style.display="none";openWin("#ed");render();clock();
    if(!S.flags.greeted){S.flags.greeted=1;MSGS.push({t:"第1天",text:"你安装了编辑软件。它没有安装向导，桌面上却已经多了两个图标。",sys:true});save();render();}
    guideSeq();};
  /* 编辑器控件 */
  $("#sB").oninput=e=>{curPend().bright=+e.target.value;render();};
  $("#sS").oninput=e=>{curPend().sat=+e.target.value;render();};
  $("#btnRevert").onclick=()=>{S.pend=null;render();toast("已还原为本机最新版本。现实不回收。");};
  $("#btnSave").onclick=btnSave;
  $("#btnCrop").onclick=()=>{cropMode=!cropMode;$("#btnCrop").classList.toggle("on",cropMode);$("#cvW").style.cursor=cropMode?"crosshair":"default";$("#cvW").style.touchAction=cropMode?"none":"";if(cropMode)$("#cropHint").textContent="在工作区拖出一个框，框外的人与物将不再存在。";};
  const cv=$("#cvW");
  /* 防呆：未开裁剪模式却在画布上拖拽 → 提示并自动开启 */
  let _dragNag=false,_dp=null;
  cv.addEventListener("pointerdown",e=>{if(cropMode||e.button)return;_dp=[e.clientX,e.clientY];});
  cv.addEventListener("pointermove",e=>{if(_dragNag||!_dp||cropMode||e.buttons===0)return;
    if(Math.hypot(e.clientX-_dp[0],e.clientY-_dp[1])>26){_dragNag=true;
      toast("先打开「裁剪模式」才能框选。<br>已为你开启，现在可以拖框了。");$("#btnCrop").click();}});
  const _dEnd=()=>{_dp=null;setTimeout(()=>_dragNag=false,300)};
  cv.addEventListener("pointerup",_dEnd);cv.addEventListener("pointercancel",_dEnd);
  const cvPt=e=>{const r=cv.getBoundingClientRect(),p=ptr(e);return[(p.x-r.left)*420/r.width,(p.y-r.top)*315/r.height];};
  cv.addEventListener("pointerdown",e=>{if(!cropMode||e.button)return;
    e.preventDefault();c0=cvPt(e);try{cv.setPointerCapture(e.pointerId)}catch(err){}});
  cv.addEventListener("pointermove",e=>{if(!cropMode||!c0)return;e.preventDefault();const[x,y]=cvPt(e);
    drawPhoto(cv,S.cur,curPend(),false);const c=cv.getContext("2d");c.setTransform(1,0,0,1,0,0);c.strokeStyle="#63b3ed";c.lineWidth=2;c.strokeRect(Math.min(c0[0],x),Math.min(c0[1],y),Math.abs(x-c0[0]),Math.abs(y-c0[1]));});
  cv.addEventListener("pointerup",e=>{if(!cropMode||!c0)return;const[x,y]=cvPt(e);
    const cw=Math.abs(x-c0[0]),ch=Math.abs(y-c0[1]);
    if(cw>=24&&ch>=24){curPend().crop={cx:Math.min(c0[0],x),cy:Math.min(c0[1],y),cw,ch};toast("裁剪完成。框外对象将在保存后从一切地方消失。");render();}
    else if(cw>8||ch>8){toast("框小到没有可保留的画面了。");render();}
    c0=null;});
  cv.addEventListener("pointercancel",()=>{c0=null;});
  $("#endBack").onclick=restart;
  /* 右键菜单：手机端固定底部上滑弹出；桌面端跟随鼠标位置 */
  const showCtx=()=>{const ctx=$("#ctx");ctx.innerHTML="";ctx.style.display="block";
    if(isTouch()){ctx.className="sheet";ctx.style.left=ctx.style.top="";}
    else{ctx.className="";ctx.style.left=clamp(lastPointer.x,0,innerWidth-170)+"px";ctx.style.top=clamp(lastPointer.y,0,innerHeight-90)+"px";}
    const mk=(t,fn)=>{const i=el("div","tbtn",t);i.style.cssText="padding:10px 14px;font-size:13px;color:#e2e8f0;cursor:default;border-radius:6px";i.onmouseenter=i.style.background="#2d3748";i.onclick=()=>{ctx.style.display="none";fn();};ctx.appendChild(i);};
    mk("👀 把软件给家人看看",showFamily);mk("↱ 退出（明天继续）",()=>{S.flags.quit=1;checkEnding();save();render();});
    const _e=epGet();
    if(_e.unlocked)mk(_e.active===0?"◉ 回到静置期":"◌ 暂停静置期",()=>{_e.active=_e.active===0?1:0;saveMeta(META);
      if(_e.active){epDeskSync();finBadge();}else{document.querySelectorAll("#icons [data-orig],#icons [data-fin]").forEach(x=>x.remove());}
      render();toast(_e.active?"安静回来了。":"正篇重新开始。这次还会遇见别人。");});
    setTimeout(()=>document.addEventListener("click",()=>ctx.style.display="none",{once:true}),450);};
  const lastPointer={x:0,y:0};
  $("#desk").addEventListener("contextmenu",e=>{e.preventDefault();lastPointer.x=e.clientX;lastPointer.y=e.clientY;showCtx();});
  /* 手机端右键替代：第一次点按完全不拦截；连点两下后按住 2 秒 → 弹出底部菜单 */
  let _taps=0,_lastTap=0,_hold=null,_hs=null;
  document.addEventListener("pointerdown",e=>{lastPointer.x=e.clientX;lastPointer.y=e.clientY;
    const now=Date.now();_taps=(now-_lastTap<1200)?_taps+1:1;_lastTap=now;
    if(!isTouch()||_taps<2)return;
    if(e.target.closest(".icon,.btn,.tbctl,.tbtn,input,button,#ctx,#boot,#ending,.toast"))return;
    _hs={x:e.clientX,y:e.clientY};
    _hold=setTimeout(()=>{_hold=null;_taps=0;if(cropMode){c0=null;drawPhoto($("#cvW"),S.cur,curPend(),false);}showCtx();},2000);},true);
  document.addEventListener("pointermove",e=>{if(_hold&&_hs&&Math.hypot(e.clientX-_hs.x,e.clientY-_hs.y)>16){clearTimeout(_hold);_hold=null;}},true);
  const _clearHold=()=>{if(_hold){clearTimeout(_hold);_hold=null;}};
  document.addEventListener("pointerup",_clearHold,true);
  document.addEventListener("pointercancel",_clearHold,true);
  $("#tbStart").onclick=e=>{e.stopPropagation();lastPointer.x=e.clientX;lastPointer.y=e.clientY-80;showCtx();};
  boot();
  finResume();
  /* 真·结局一次性提示：全部收录后，消息中心多一行没署名的字 */
  if(trueOK()&&!META.trueSeen){META.trueSeen=1;saveMeta(META);
    MSGS.push({t:"所有名字之后",text:"结局记录.txt 的末尾多了一个 ✦。没有署名。点开看看最后一张图。",sys:true});
    refreshUnread();
    const tm=$("#tbMsg");if(tm)tm.classList.add("active");}
});
