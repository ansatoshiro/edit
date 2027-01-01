/* 调试面板 — 仅 debug.html 注入，正篇 index.html 不含此代码 */
(function(){
  const css="position:fixed;left:8px;bottom:8px;width:min(640px,94vw);max-height:62vh;overflow:auto;background:rgba(13,17,23,.95);border:1px solid #f6ad55;border-radius:8px;z-index:2147483000;padding:10px 12px;font:12px/1.7 monospace;color:#cbd5e0";
  const box=document.createElement("div");box.style.cssText=css;
  box.innerHTML='<div style="color:#f6ad55;font-weight:bold;margin-bottom:4px">DEBUG · F3 收起/展开 · 正篇无此面板</div><pre id="dbgState" style="white-space:pre-wrap;margin:0 0 8px;color:#9ae6b4"></pre><div id="dbgBtns" style="display:flex;flex-wrap:wrap;gap:6px"></div>';
  document.body.appendChild(box);
  const B=(t,fn)=>{const b=document.createElement("button");b.textContent=t;b.style.cssText="font:11px monospace;padding:4px 8px;border:1px solid #4a5568;border-radius:5px;background:#1c242e;color:#e2e8f0;cursor:pointer";b.onclick=fn;box.querySelector("#dbgBtns").appendChild(b);};
  const st=()=>{
    const e=META.ep||{};const f=e.fin||{};const t=f.tend||{};
    const L=[];
    L.push("found "+Object.keys(META.found||{}).length+"/7: "+(Object.keys(META.found||{}).join(",")||"无")+"  guided:"+META.guided+" runs:"+(META.runs||0));
    L.push("ep: unlocked:"+e.unlocked+" active:"+e.active+" done:"+e.done+" proof:"+e.proof+" hinted:"+e.hinted+" ev=["+(Object.keys(e.ev||{}).join(",")||"")+"]");
    L.push("fin: queue:"+((f.queue||[]).length)+" handled:"+((f.handled||[]).length)+" tend g"+(t.give||0)+"/e"+(t.edit||0)+"/s"+(t.strip||0)+" delta:"+f.delta+" done:"+f.done+" end:"+(e.finEnd||"")+" closing:"+e.finClosing);
    L.push("finFound: ["+(Object.keys(META.finFound||{}).join(",")||"")+"]  orig:"+(typeof loadOrig==="function"?loadOrig().length:"?"));
    if(S)L.push("S: day:"+S.day+" ending:"+S.ending+" posts:"+S.posts.length+"  "+["spread","keep","distort","fam","frn","net"].map(k=>k+Math.round(S.vars[k])).join(" "));
    else L.push("S: null（未开局）");
    return L.join("\n");};
  B("集齐全部结局",()=>{END_ORDER.forEach(id=>{if(!META.found[id])META.found[id]=Date.now()});saveMeta(META);refreshLogIcon();});
  B("解锁后日谈",()=>{const e=epGet();e.unlocked=1;e.active=1;saveMeta(META);epDeskSync();finSeed();finBadge();});
  B("暂停/恢复静置",()=>{const e=epGet();if(!e.unlocked){alert("未解锁");return;}e.active=e.active===0?1:0;saveMeta(META);
    if(e.active){epDeskSync();finSeed();finBadge();}else{document.querySelectorAll("#icons [data-orig],#icons [data-fin]").forEach(x=>x.remove());}});
  B("置静置完成",()=>{const e=epGet();e.unlocked=1;e.active=1;e.done=1;e.proof=Math.max(e.proof||0,70);e.ev=e.ev||{};["e1","e2","e3"].forEach(k=>e.ev[k]=1);saveMeta(META);epDeskSync();finSeed();finBadge();renderEcho();});
  B("补待办队列",()=>{const e=epGet();e.done=1;saveMeta(META);finSeed();finBadge();});
  B("触发收束",()=>{const e=epGet();e.finClosing=0;["c_spread","c_conflict","c_invert"].forEach(k=>e.ev[k]=1);saveMeta(META);finClose();});
  B("直接结局判定",()=>{finEnding();});
  B("打开待办队列",()=>{openFinQueue();});
  B("打开结局记录",()=>{showEndLog();});
  B("清周目",()=>{localStorage.removeItem(SAVEKEY);location.reload();});
  B("清全部存档",()=>{localStorage.removeItem(SAVEKEY);localStorage.removeItem(METAKEY);location.reload();});
  document.addEventListener("keydown",ev=>{if(ev.key==="F3"){ev.preventDefault();box.style.display=box.style.display==="none"?"":"none";}});
  setInterval(()=>{const p=box.querySelector("#dbgState");if(p&&box.style.display!=="none")p.textContent=st();},700);
})();
