  const LO = { data:null,date:null,seat:null,timer:null,clock:null,epoch:0,last:0,offset:0,online:false,busy:false,pending:null,autoWorkBatch:null,selectedBatch:null,starting:null,held:new Set(),blockedUntil:0,sourceRows:[],stats:null,requestSeq:0,notifications:null,notifyConnected:false,notifyDirty:false,syncing:null };
  const canLine = () => canProd() || !!S.loCan;
  const loId = () => 'lo_' + (globalThis.crypto?.randomUUID?.() || (Date.now().toString(36)+'_'+Math.random().toString(36).slice(2)));
  const LO_TERMINAL_OPS = new Set(['can','get','probe','watch','complete','terminalBind','terminalUnbind']);
  const loMonSeat = (() => {   // v31.62 : 모니터 연동로 열린 모니터 창 — #loMon=자리ID
    try {
      const h=new URLSearchParams(location.hash.slice(1)),id=h.get('loMon');
      if(id&&/^[A-Za-z0-9_-]{1,64}$/.test(id)){
        sessionStorage.setItem('lineWorkSeat',JSON.stringify({id,mode:'work'}));sessionStorage.setItem('lastView','line');
        sessionStorage.setItem('loMonSeat',id);sessionStorage.setItem('loMonN',h.get('loMonN')||'');sessionStorage.removeItem('loMonW');
        if(h.has('x'))sessionStorage.setItem('loMonRect',JSON.stringify([+h.get('x'),+h.get('y'),+h.get('w'),+h.get('h')]));
        history.replaceState(history.state,'',location.pathname+location.search);
      }
      const rc=JSON.parse(sessionStorage.getItem('loMonRect')||'null');
      if(rc&&sessionStorage.getItem('loMonSeat')){const mv=()=>{try{window.moveTo(rc[0],rc[1]);window.resizeTo(rc[2],rc[3]);}catch(e){}};mv();setTimeout(mv,600);setTimeout(mv,2000);}   // v31.65 : 창이 스스로 자기 모니터로 이동
      return sessionStorage.getItem('loMonSeat')||'';
    }catch(e){return '';}
  })();
  const loCentralSession = (() => {
    const valid=info=>info&&(info.overview===true||(/^[A-Za-z0-9_-]{1,64}$/.test(info.id||'')&&
      Number.isInteger(info.port)&&info.port>0&&info.port<=65535&&/^[a-f0-9]{64}$/.test(info.key||'')));
    try {
      const hash=new URLSearchParams(location.hash.slice(1));
      if(hash.has('pcabStation')||hash.has('pcabOverview')){
        const info=hash.get('pcabOverview')==='1'?{overview:true}:{
          id:hash.get('pcabStation'),port:Number(hash.get('pcabPort')),key:hash.get('pcabKey')
        };
        if(!valid(info))return null;
        history.replaceState(history.state,'',location.pathname+location.search);
        sessionStorage.setItem('pcabLineSession',JSON.stringify(info));
        return info;
      }
      const saved=JSON.parse(sessionStorage.getItem('pcabLineSession')||'null');
      return valid(saved)?saved:null;
    }catch(e){return null;}
  })();

  function loCentralWork(st) {
    const cur=st?.current;
    return cur?{BatchID:cur.batchId,Sequence:Number(cur.seq),Stage:Number(cur.stage),Version:Number(cur.ver),Config:Number(LO.data.cfgVer)}:null;
  }
  function loCentralSame(a,b) {
    return !!a&&!!b&&a.BatchID===b.BatchID&&a.Sequence===b.Sequence&&a.Stage===b.Stage&&a.Version===b.Version&&a.Config===b.Config;
  }
  function loCentralReady(st) {
    const id=loCentralSession?.id,btn=document.getElementById('loDone');
    return !!id&&LO.data?.terminalStation===id&&st?.id===id&&loCanWork(st)&&!!btn&&!btn.disabled&&
      !st.supervisedComplete&&!document.hidden&&!document.querySelector('.modal-bg')&&!!S.token&&S.view==='line';
  }
  function loCentralWatch(epoch) {
    const session=loCentralSession;
    if(!session?.id||!globalThis.crypto?.getRandomValues)return;
    const browser=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
    const active=()=>S.view==='line'&&epoch===LO.epoch&&!!S.token;
    let warned=false;
    async function local(Action,extra){
      const response=await fetch('http://127.0.0.1:'+session.port+'/production-seat',{
        method:'POST',mode:'cors',credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',
        headers:{'Content-Type':'application/json','X-Line-Key':session.key},
        body:JSON.stringify({Action,ID:session.id,Browser:browser,...extra}),signal:AbortSignal.timeout(3500)
      });
      if(!response.ok)throw new Error('중앙 실행기 연결 오류');
      return response.json();
    }
    async function poll() {
      if(!active())return;
      let delay=850;
      try{
        const st=loCurrentSeat();
        const linked=LO.data?.terminalStation===session.id&&!!LO.data?.stations.find(x=>x.id===session.id&&x.canComplete&&!x.supervisedComplete);
        const {command}=await local('status',{Linked:linked,Work:loCentralReady(st)?loCentralWork(st):null});
        warned=false;
        if(command){
          let outcome='rejected';
          if(active()&&Date.now()<command.Expires&&/^lo_[a-f0-9]{64}$/.test(command.ID))
            outcome=await loComplete(false,command);
          await local('result',{Command:command.ID,Result:outcome});
        }
      }catch(e){
        delay=4000;
        if(active()&&!warned){
          warned=true;
          toast('중앙 실행기 연결을 확인하세요. Edge에서 로컬 네트워크 접근을 묻는 경우 허용해 주세요.',true);
        }
      }finally{
        if(active())setTimeout(poll,delay);
      }
    }
    void poll();
  }
  const loTerminalToken = () => { try{return localStorage.getItem('lineTerminalToken');}catch(e){return null;} };
  const loCallReal = (op,data) => {
    const terminalToken=LO_TERMINAL_OPS.has(op)?loTerminalToken():null;
    return api('lo',{...data,op,...(terminalToken?{terminalToken}:{})});
  };
  // v32.57 : 라인 연습 모드 — 서버에는 읽기만(제조건·자리·담당자), 준비·시작·완료는 이 PC 브라우저 안에서만 (localStorage 'loPrac' · 모니터 창·스위치 공유)
  const LOP_KEY='loPrac';
  const lopToday=()=>new Date(Date.now()+9*3600e3).toISOString().slice(0,10);
  function lopLoad(){let p=null;try{p=JSON.parse(localStorage.getItem(LOP_KEY)||'null');}catch(e){}
    if(!p||!p.on)return null;
    if(p.day!==lopToday()||Date.now()-(p.startedAt||0)>14*3600e3){try{localStorage.removeItem(LOP_KEY);}catch(e){}return null;}   // 날짜가 바뀌면 자동으로 꺼짐
    return p;}
  const lopOn=()=>!!lopLoad();
  function lopSave(p){p.rev=(p.rev||0)+1;try{localStorage.setItem(LOP_KEY,JSON.stringify(p));}catch(e){throw new Error('연습 기록을 저장할 공간이 부족합니다. 연습을 끝내고 다시 시작하세요');}
    setTimeout(()=>{if(S.view==='line')loRefresh(LO.epoch,true);},30);}
  function lopStart(date){const p={on:true,day:lopToday(),startedAt:Date.now(),srcDate:date,rev:0,cfg:null,cfgVer:null,prep:[],batches:[],units:[],events:[],meta:{},src:{}};lopSave(p);}
  function lopStop(){try{localStorage.removeItem(LOP_KEY);}catch(e){}setTimeout(()=>{if(S.view==='line')loRefresh(LO.epoch,true);},30);}
  const lopFail=m=>{throw new Error(m);};
  const lopNow=()=>new Date().toISOString();
  const lopStages=b=>(b.set_data?.stages||[]).length;
  function lopSlots(cfg,line,stage){return (cfg.stations||[]).filter(x=>x.line===line&&+x.stage===stage&&x.userId).map(x=>x.id).sort();}
  function lopActivate(p){
    const bat=id=>p.batches.find(b=>b.id===id);
    const busy=new Set(p.units.filter(u=>u.active).map(u=>u.station));
    const cand=p.units.filter(u=>u.station&&!busy.has(u.station)&&bat(u.batch_id)&&u.stage<lopStages(bat(u.batch_id))&&!bat(u.batch_id).paused_at);
    const by={};cand.forEach(u=>{(by[u.station]=by[u.station]||[]).push(u);});
    Object.values(by).forEach(L=>{L.sort((x,y)=>{const a=bat(x.batch_id),b=bat(y.batch_id);return (a.rank-b.rank)||String(x.ready_at).localeCompare(y.ready_at)||a.at.localeCompare(b.at)||a.id.localeCompare(b.id)||x.seq-y.seq;});const u=L[0];u.active=true;u.active_at=lopNow();});
  }
  function lopNext(p,sid){
    const bat=id=>p.batches.find(b=>b.id===id);
    const L=p.units.filter(u=>u.station===sid&&u.active&&bat(u.batch_id)&&u.stage<lopStages(bat(u.batch_id)));
    L.sort((x,y)=>{const a=bat(x.batch_id),b=bat(y.batch_id);return (a.rank-b.rank)||a.at.localeCompare(b.at)||a.id.localeCompare(b.id)||x.seq-y.seq;});
    const u=L[0];if(!u)return null;const b=bat(u.batch_id);
    return {batchId:u.batch_id,seq:u.seq,stage:u.stage,ver:u.ver,readyAt:u.ready_at,activeAt:u.active_at||u.ready_at,pausedAt:b.paused_at||null};
  }
  async function lopSources(p,date,real){
    const r=await real('sources',{date});
    const rows=(r.rows||[]).map(x=>{const k=date+'|'+x.item.id,m=p.meta[k];
      const alloc=p.batches.filter(b=>b.d===date&&b.row_id===x.item.id).reduce((n,b)=>n+b.q,0)+p.prep.filter(z=>z.request.date===date&&z.request.rowId===x.item.id).reduce((n,z)=>n+z.request.q,0);
      return {...x,allocated:alloc,meta:m?{...(x.meta||{}),...m}:x.meta};});
    p.src[date]=rows.map(x=>({id:x.item.id,item:x.item,hash:x.sourceHash,meta:x.meta}));
    try{localStorage.setItem(LOP_KEY,JSON.stringify(p));}catch(e){}
    return {...r,rows};
  }
  async function lopCall(op,data,real){
    const p=lopLoad();if(!p)return real(op,data);
    data=data||{};
    if(p.srcDate&&data.date&&['get','probe','sources','prepare','meta'].includes(op))data={...data,date:p.srcDate};   // v32.67 : 연습 중에는 항상 연습 날짜의 제조건·라인 사용
    if(['can','watch','modelPhraseGet','stats'].includes(op))return real(op,data);   // 읽기만
    if(op==='sources')return lopSources(p,data.date,real);
    if(op==='get'||op==='probe'){
      const base=await real('get',data);
      const cfg=p.cfg||base.cfg,me=S.me?.id;
      const nm=id=>(base.users||[]).find(u=>u.id===id)?.name||(base.stations||[]).find(s=>s.userId===id)?.assignedName||'';
      const today=lopToday();
      const stations=(cfg.stations||[]).map(x=>{const bs=(base.stations||[]).find(s=>s.id===x.id&&s.userId===x.userId);const mine=!!x.userId&&x.userId===me;
        const can=bs?bs.canComplete:(!!x.userId&&(mine||base.terminalStation===x.id));
        return {...x,assignedName:nm(x.userId),current:lopNext(p,x.id),mine,canComplete:can,supervisedComplete:!!(can&&x.userId!==me),
          todayCount:p.events.filter(e=>e.station===x.id&&e.assigned_id===x.userId&&new Date(Date.parse(e.at)+9*3600e3).toISOString().slice(0,10)===today).length};});
      const batches=p.batches.map(b=>{const n=lopStages(b),U=p.units.filter(u=>u.batch_id===b.id),ev=p.events.some(e=>e.batch_id===b.id);
        return {...b,snapshot:b.snapshot,sourceChanged:false,currentSource:b.snapshot,currentSourceHash:b.source_hash,canDelete:!!base.manage,hasStageTexts:!!b._texts,
          canOrder:false,canCancel:!!base.manage&&!ev&&U.every(u=>u.stage===0),meta:{...(b.meta_snapshot||{}),serialCount:0},
          counts:Array.from({length:n},(_,k)=>({stage:k,done:U.filter(u=>u.stage>k).length,waiting:U.filter(u=>u.stage===k).length})),final:U.filter(u=>u.stage===n).length};});
      const prepared=base.manage?p.prep.map(z=>({id:z.id,line:z.line,label:z.label,request:z.request,serials:[]})):[];
      const preparedPreview=p.prep.map(z=>({id:z.id,line:z.line,date:z.request.date,q:z.request.q,rank:z.request.rank,no:z.item.no,model:z.item.model,stageTexts:z.request.stageTexts||null,meta:{specs:z.meta?.specs||[],code:z.meta?.code||'',note:z.meta?.note||''}}));
      const out={...base,cfg,cfgVer:p.cfgVer??base.cfgVer,revision:'P'+p.rev,allPausedAt:null,stations,batches,prepared,preparedPreview,practice:true};
      return op==='probe'?{revision:out.revision,sourceSig:base.sourceSig,serverAt:base.serverAt}:out;
    }
    if(op==='config'){p.cfg=structuredClone(data.cfg);p.cfgVer=(p.cfgVer??(+data.ver||0))+1;lopSave(p);return {saved:true};}
    if(op==='meta'){const k=data.date+'|'+data.rowId,v=((p.meta[k]?.ver)||(+data.metaVer||0))+1;p.meta[k]={...(data.meta||{}),ver:v};lopSave(p);return {saved:true,metaVer:v};}
    if(op==='saveStagePhrases')return {version:(+data.version||0)+1};
    if(op==='modelPhraseSave')return {saved:true};
    if(op==='prepare'){
      const cfg=p.cfg||LO.data?.cfg;if(!cfg)lopFail('상황판을 다시 불러오세요');
      if(p.prep.some(z=>z.line===data.line&&z.id!==data.batchId))lopFail('해당 라인에 시작 대기 작업이 있습니다. 준비를 열어 수정하거나 해제하세요');
      let rows=p.src[data.date];if(!rows){await lopSources(p,data.date,real);rows=p.src[data.date];}
      const row=(rows||[]).find(x=>x.id===data.rowId);if(!row)lopFail('원본 제조건을 찾을 수 없습니다');
      const ln=cfg.lines.find(l=>l.id===data.line),set=cfg.sets.find(s=>s.id===ln?.setId);if(!set)lopFail('라인과 세트를 고르세요');
      for(let i=0;i<set.stages.length;i++)if(!lopSlots(cfg,data.line,i).length)lopFail('모든 공정에 담당자가 있는 자리가 필요합니다');
      if(!(+data.q>=1&&+data.q<=5000))lopFail('수량을 확인하세요');
      const request={batchId:data.batchId,date:data.date,rowId:data.rowId,sourceHash:data.sourceHash,line:data.line,q:+data.q,rank:+data.rank||1,metaVer:data.metaVer||0,cfgVer:data.cfgVer,serialMode:'reference',...(data.stageTexts?{stageTexts:data.stageTexts}:{})};
      const z={id:data.batchId,line:data.line,label:[row.item.no,row.item.model].filter(Boolean).join(' · '),request,item:(({ops,...o})=>o)(row.item),meta:data.meta||row.meta||{}};
      p.prep=p.prep.filter(x=>x.id!==z.id).concat([z]);lopSave(p);return {saved:true,batchId:z.id};
    }
    if(op==='discardPreparation'){const n=p.prep.length;p.prep=p.prep.filter(z=>z.id!==data.batchId);if(n===p.prep.length)lopFail('[충돌] 시작 대기 작업을 다시 확인하세요');lopSave(p);return {discarded:true};}
    if(op==='startPrepared'){
      const z=p.prep.find(x=>x.id===data.batchId);if(!z){if(p.batches.some(b=>b.id===data.batchId))return {batchId:data.batchId,replayed:true};lopFail('저장된 작업준비가 없습니다');}
      const cfg=p.cfg||LO.data?.cfg,ln=cfg.lines.find(l=>l.id===z.line),set=structuredClone(cfg.sets.find(s=>s.id===ln?.setId));if(!set)lopFail('라인과 세트를 고르세요');
      const T=z.request.stageTexts;if(T)set.stages=set.stages.map((s,i)=>T[i]&&T[i].name===s.name?{...s,instructions:T[i].instructions||'',caution:T[i].caution||'',expectedSeconds:T[i].expectedSeconds??null}:s);
      const slots=lopSlots(cfg,z.line,0);if(!slots.length)lopFail('모든 공정에 담당자가 있는 자리가 필요합니다');
      const t=lopNow(),d=z.request.date;
      p.batches.push({id:z.id,d,row_id:z.request.rowId,line:z.line,rank:z.request.rank,q:z.request.q,snapshot:z.item,source_hash:z.request.sourceHash,set_data:set,ym:d.slice(0,7),by_id:S.me?.id||'',at:t,
        meta_snapshot:{specs:z.meta?.specs||[],code:z.meta?.code||'',note:z.meta?.note||''},paused_at:null,pause_ver:0,paused_total:'00:00:00',paused_by_all:false,_texts:!!T});
      for(let k=1;k<=z.request.q;k++)p.units.push({batch_id:z.id,seq:k,stage:0,station:slots[(k-1)%slots.length],ready_at:t,ver:0,active:false,active_at:null});
      p.prep=p.prep.filter(x=>x.id!==z.id);lopActivate(p);lopSave(p);return {batchId:z.id};
    }
    if(op==='complete'){
      const cfg=p.cfg||LO.data?.cfg,st=(cfg.stations||[]).find(x=>x.id===data.station);
      if(!st||!st.userId)lopFail('현재 작업대 담당 계정이 유효한지 확인하세요');
      const old=p.events.find(e=>e.request_id===data.requestId);if(old)return {replayed:true,at:old.at,revision:'P'+p.rev};
      const cur=lopNext(p,st.id);
      if(!cur||cur.batchId!==data.batchId||cur.seq!==+data.seq||cur.stage!==+data.stage||cur.ver!==+data.ver)lopFail('[충돌] 작업·자리 배정이 변경되었습니다. 새로 불러오세요');
      const b=p.batches.find(x=>x.id===cur.batchId),u=p.units.find(x=>x.batch_id===b.id&&x.seq===cur.seq),t=lopNow();
      if(u.stage!==+st.stage||b.line!==st.line)lopFail('공정 배정 오류');
      p.events.push({request_id:data.requestId,batch_id:b.id,seq:u.seq,stage:u.stage,station:st.id,user_id:S.me?.id||'',user_name:S.me?.name||'',assigned_id:st.userId,at:t});
      let nx=null;if(u.stage+1<lopStages(b)){const sl=lopSlots(cfg,b.line,u.stage+1);if(!sl.length)lopFail('다음 공정의 담당자를 배정하세요');nx=sl[(u.seq-1)%sl.length];}
      Object.assign(u,{stage:u.stage+1,station:nx,ready_at:t,active_at:null,ver:u.ver+1,active:false});
      lopActivate(p);lopSave(p);return {at:t,revision:'P'+p.rev};
    }
    if(op==='cancel'||op==='deleteBatch'){
      if(op==='cancel'&&(p.events.some(e=>e.batch_id===data.batchId)||p.units.some(u=>u.batch_id===data.batchId&&u.stage!==0)))lopFail('공정 완료 기록이 있는 작업은 취소할 수 없습니다');
      p.batches=p.batches.filter(b=>b.id!==data.batchId);p.units=p.units.filter(u=>u.batch_id!==data.batchId);p.events=p.events.filter(e=>e.batch_id!==data.batchId);
      lopActivate(p);lopSave(p);return op==='cancel'?{cancelled:true}:{deleted:true};
    }
    if(op==='batchSerials'){const b=p.batches.find(x=>x.id===data.batchId);if(!b)lopFail('배치 제조건을 찾을 수 없습니다');return {no:b.snapshot.no,model:b.snapshot.model,meta:b.meta_snapshot,date:b.d,reference:true,serials:[]};}
    if(op==='pause'||op==='resume'){const b=p.batches.find(x=>x.id===data.batchId);if(!b)lopFail('[충돌] 배치를 다시 불러오세요');b.paused_at=op==='pause'?lopNow():null;b.pause_ver++;if(op==='pause')p.units.forEach(u=>{if(u.batch_id===b.id&&u.active)u.ver++;});lopActivate(p);lopSave(p);return {pausedAt:b.paused_at};}
    lopFail('연습 모드에서는 쓸 수 없는 기능입니다 (연습을 끝낸 뒤 사용하세요)');
  }
  function lopPaint(){   // 빨간 띠 — 상황판·모니터 창 모두 (전체화면이면 그 안에)
    document.querySelectorAll('.lo-prac-band').forEach(x=>x.remove());
    const p=lopLoad();if(!p||S.view!=='line')return;
    const el=document.createElement('div');el.className='lo-prac-band';
    el.innerHTML=`<b>연습 모드</b><span>저장되지 않습니다 · 제조건 ${esc(p.srcDate||'')}</span>${!loMonSeat&&LO.data?.manage?'<button type="button" data-lop-end>연습 끝내기</button>':''}`;
    (document.fullscreenElement||document.body).appendChild(el);
    const bt=el.querySelector('[data-lop-end]');if(bt)bt.onclick=async()=>{if(!(await confirmBox('연습을 끝낼까요?<br><span class="muted">연습으로 만든 준비·작업·완료 기록이 모두 지워집니다. 서버 데이터는 그대로입니다.</span>','연습 끝내기')))return;lopStop();LO.date=lopToday();toast('연습을 끝냈습니다. 실제 상황판으로 돌아왔습니다.');};
  }
  function lopModal(){
    if(lopOn())return lopPaint();
    const y=new Date(Date.now()+9*3600e3-864e5).toISOString().slice(0,10);
    modal(`<h3>라인 연습 모드</h3><ul class="lo-prac-list"><li><b>기존 제조건</b>을 불러와 작업준비 → 작업 시작 → 스위치 완료까지 실제처럼 해 봅니다.</li><li>서버에는 <b>아무것도 저장되지 않습니다</b> (실적·통계·제조건 그대로).</li><li>이 PC의 상황판·모니터 창·스위치에서만 보입니다.</li><li>[연습 끝내기]를 누르거나 날짜가 바뀌면 연습 기록은 사라집니다.</li><li>연습 중에는 실제 작업 진행 상황이 보이지 않습니다.</li></ul>
      <label class="lo-prac-date">연습에 쓸 제조건 날짜 <input type="date" id="lopDate" value="${esc(LO.date&&LO.date<lopToday()?LO.date:y)}" max="${esc(lopToday())}"></label>
      <div class="acts"><button data-c>취소</button><button class="primary" data-lop-go>연습 시작</button></div>`,(bg,close)=>{
      $('[data-c]',bg).onclick=close;
      $('[data-lop-go]',bg).onclick=()=>{const d=$('#lopDate',bg).value;if(!d)return toast('날짜를 고르세요',true);lopStart(d);LO.date=d;close();toast('연습 모드를 시작했습니다. [작업준비]에서 제조건을 고르세요.');};
    });
  }
  document.addEventListener('fullscreenchange',()=>{if(lopOn())lopPaint();});setInterval(()=>{if(S.view!=='line')document.querySelectorAll('.lo-prac-band').forEach(x=>x.remove());},1500);
  window.addEventListener('storage',e=>{if(e.key===LOP_KEY&&S.view==='line'){LO.notifyDirty=true;setTimeout(()=>{if(S.view==='line'){if(!lopOn()&&e.newValue===null)LO.date=lopToday();loRefresh(LO.epoch,true);}},60);}});   // 다른 창(모니터)의 연습 변화 반영
  const loCall = (op,data) => lopCall(op,data,loCallReal);   // v32.57 : 연습 중이면 이 PC 안에서 처리

  const loStamp = x => x ? new Date(x).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',hour12:false}) : '—';
  const loLineName = id => id==='front'?'라인A':id==='back'?'라인B':LO.data?.cfg.lines.find(x=>x.id===id)?.name||id;
  const loLineLabel = (id,cfg) => {   // v31.72 : "라인A (상단)" — 라인에 걸린 작업 세트 이름을 같이 표시
    const c=cfg||LO.data?.cfg,set=c?.sets?.find(s=>s.id===c?.lines?.find(l=>l.id===id)?.setId);
    const sh=set?String(set.name||'').replace(/앞\s*라인|[뒷뒤]\s*라인/g,'').replace(/\s*조립\s*$/,'').trim():'';
    return loLineName(id)+(sh?` (${sh})`:'');
  };
  const loSetName = name => String(name||'').replace(/앞\s*라인/g,'라인A').replace(/[뒷뒤]\s*라인/g,'라인B');
  const loSum = (rows,k) => rows.reduce((n,x)=>n+(+x[k]||0),0);
  function loSpecKind(s) {
    if (/CPU\s*쿨러|CPU쿨러|Laminar|RM1|공랭|수랭|수냉|AIO|AG400|DT120/i.test(s)) return 'CPU쿨러';
    if (/미니타워|미들타워|빅타워|슬림|케이스|HTPC/i.test(s)) return '케이스';
    if (/\d{3,4}\s*W\b|80PLUS|파워|SFX/i.test(s)) return '파워';
    if (/메인보드|M-ATX|ITX|PRIME\s+[ABHXZ]|PRO\s+[ABHXZ]|[ABHXZ]\d{3}M/i.test(s)) return '메인보드';
    if (/GeForce|지포스|라데온|RTX\s*\d|GTX\s*\d|Radeon|그래픽카드/i.test(s)) return '그래픽카드';
    if (/SSD|NVMe|M\.2|HDD|저장장치|SATA.*[GT]B/i.test(s)) return /HDD/i.test(s)?'HDD':'SSD';
    if (/DDR[345]|메모리|PC[345]-/i.test(s)) return '메모리';
    if (/Core\s*Ultra|코어\s*(?:i[3579]|Ultra|울트라)|라이젠|Ryzen|CPU|Ultra\s*5\s*225/i.test(s)) return 'CPU';
    return '기타';
  }
  function loSpecCells(line) {
    const markdown=line.trimStart().startsWith('|');
    const value=markdown?line.trim().replace(/^\||\|$/g,''):line;
    return value.split(markdown||!value.includes('\t')?/\|/:/\t/).map(cell=>
      cell.replace(/&#(?:xA0|x20|x9|160|32|9);/gi,' ').trim().replace(/^\*\*(.*?)\*\*$/,'$1').trim());
  }
  function loSpecPartName(name) {
    return !!name&&/[a-z가-힣]/i.test(name)&&
      !/^(?:가재|본재|가조|조부|실재고|당일구매)\s*(?:[:：]|$)/.test(name)&&
      !/^(?:제품명|상품명|부품명|제품코드|상품코드|수량|합계|소계|시리얼\s*번호|담당자|구분|KEY ID|MAESTRO KEY|매입완료시간|조립시간\s*\(분\)|제품확인|자동완료|매입완료|자동확인|확인|image\b|※)(?:\s|$)/i.test(name)&&
      !/^※|조립비|용산출고.*가산출고.*조립부품/.test(name);
  }
  function loSpecSerials(lines) {
    const serials=[];
    for(let i=0;i<lines.length;i++){
      const [label,...cells]=loSpecCells(lines[i]);
      if(!/^시리얼\s*번호$/.test(label))continue;
      for(let j=i+1;!cells.length&&j<lines.length;j++){
        const next=lines[j].trim();
        if(!/^[A-Z0-9][A-Z0-9._/-]{3,79}$/i.test(next)||!/[0-9]/.test(next))break;
        serials.push(next.toUpperCase());
      }
      for(const cell of cells){
        if(/^[A-Z0-9][A-Z0-9._/-]{3,79}$/i.test(cell)&&/[0-9]/.test(cell))serials.push(cell.toUpperCase());
      }
    }
    return serials;
  }
  function loSpecContext(lines) {
    let number='',modelName='',modelQty='',code='';
    for(let i=0;i<lines.length;i++){
      const line=lines[i];
      const cells=loSpecCells(line);
      if(!number){
        number=line.match(/제조번호\s*[:：]\s*([A-Za-z0-9-]+)/)?.[1]||
          cells.find(cell=>/^\[\d{8,12}\]$/.test(cell))?.slice(1,-1)||'';
      }
      if(!modelQty)modelQty=Number(line.match(/제조\s*(?:개수|수량)\s*[:：]\s*(\d+)/)?.[1])||'';
      if(!code)code=line.match(/(?:^|\s)(?:모델\s*)?제품\s*코드\s*[:：]\s*([A-Za-z0-9-]+)/)?.[1]||'';
      if(!modelName){
        const title=line.match(/제조\s*제품명\s*[:：]\s*(.+)/)?.[1];
        const modelCell=cells.find(cell=>/^\[컴퓨존\].*(?:아이웍스|조립\s*PC|사무용|게이밍)/i.test(cell)&&!/조립비/.test(cell));
        modelName=(title||modelCell||'').replace(/^\[컴퓨존\]\s*/,'').replace(/\s+수량$/,'').trim();
        if(modelCell&&!modelQty&&(cells.includes('수량')||cells.filter(Boolean).length===1)){
          const next=loSpecCells(lines[i+1]||'').filter(Boolean);
          if(next.length===1&&/^\d{1,4}$/.test(next[0]))modelQty=+next[0];
        }
      }
    }
    return {number,modelName,modelQty,code};
  }
  function loSpecColumns(cells) {
    const labels=cells.map(x=>x.replace(/\s/g,''));
    const name=labels.findIndex(x=>/^(?:제품명(?:·사양)?|상품명|부품명)$/.test(x));
    const code=labels.findIndex(x=>/^(?:제품코드|상품코드|코드)$/.test(x));
    if(name<0||code<0)return null;
    return {name,code,q:labels.indexOf('수량'),kind:labels.findIndex(x=>/^(?:구분|품목|분류)$/.test(x))};
  }
  function loReadSpecTable(lines) {
    const splitStockHeading=lines.findIndex((line,index)=>
      [line,...lines.slice(index+1,index+5)].map(value=>value.trim()).join(' ')==='제품코드 제품명 수량 실재고 당일구매');
    if(splitStockHeading>=0){
      lines=[...lines.slice(0,splitStockHeading),'제품코드\t제품명\t수량\t실재고\t당일구매',...lines.slice(splitStockHeading+5)];
    }
    const productCode=value=>{
      const clean=(value||'').replace(/\s+\[image\]\([^)]*\)\s*$/i,'');
      return /^[A-Z0-9][A-Z0-9-]{4,29}$/i.test(clean)&&/\d/.test(clean)?clean:'';
    };
    const isQuantity=value=>/^\d+(?:\s*개)?$/.test(value||'');
    const isModel=(name,kind)=>/^(?:모델|완제품|본체)$/.test(kind)||(/^\[컴퓨존\]/.test(name)&&/(?:아이웍스|조립\s*PC|사무용|게이밍|추천\s*PC)/i.test(name));
    const specs=[];
    const context=loSpecContext(lines);
    let {modelName,modelQty,code}=context;
    const add=(name,pc,q,kind='')=>{
      if(!loSpecPartName(name))return;
      if(isModel(name,kind)){
        modelName=name.replace(/^\[컴퓨존\]\s*/,'');
        if(!modelQty&&isQuantity(q))modelQty=parseInt(q,10);
        if(productCode(pc))code=productCode(pc);
        return;
      }
      specs.push({kind:kind||loSpecKind(name),name,code:productCode(pc),q:isQuantity(q)?q.replace(/\s*개$/,''):''});
    };
    const cellsByLine=lines.map(loSpecCells);
    const columnsByLine=cellsByLine.map(loSpecColumns);
    const qtyHeading=columnsByLine.findIndex(columns=>columns&&columns.q>=0);
    const heading=qtyHeading>=0?qtyHeading:columnsByLine.findIndex(Boolean);
    if(heading>=0){
      const columns=columnsByLine[heading];
      const stockTable=cellsByLine[heading].includes('실재고')||cellsByLine[heading].includes('당일구매');
      let pending='';
      for(let i=heading+1;i<lines.length;i++){
        const cells=cellsByLine[i];
        if(cells.some(cell=>/^(?:시리얼\s*번호|KEY ID|MAESTRO KEY)$/i.test(cell)))break;
        const name=cells[columns.name],pc=cells[columns.code],q=cells[columns.q];
        if(columnsByLine[i])continue;
        if(loSpecPartName(name)&&(productCode(pc)||(!stockTable&&isQuantity(q)))){
          add(name,pc,q,cells[columns.kind]);
          pending='';
          continue;
        }
        if(!stockTable)continue;
        const values=cells.filter(Boolean);
        if(/^\d{5,9}$/.test(pc||'')&&!loSpecPartName(name)){
          pending=pc;
          continue;
        }
        if(pending&&/^\[[^\]]+\]/.test(values[0]||'')&&loSpecPartName(values[0])){
          const next=cellsByLine[i+1]?.filter(Boolean)||[];
          add(values[0],pending,values[1]||(next.length===1&&/^\d{1,4}$/.test(next[0])?next[0]:''));
          pending='';
        }
        if(values.some(value=>/^(?:가재|본재|가조|조부)\s*[:：]|용산출고.*가산출고.*조립부품/.test(value)))pending='';
      }
    }else{
      // 일부 관리툴 브라우저는 표를 셀마다 줄을 바꾼 텍스트로 복사합니다.
      const nameAt=lines.findIndex(line=>/^(?:제품명|상품명|부품명)$/.test(line));
      if(nameAt<0||!/^(?:제품코드|상품코드)$/.test(lines[nameAt+1]||''))return null;
      const hasQuantity=lines[nameAt-1]==='수량';
      const hasOrder=hasQuantity&&lines[nameAt-2]==='순서';
      for(let i=nameAt+2;i<lines.length-1;i++){
        const name=lines[i],pc=lines[i+1];
        if(/^(?:시리얼\s*번호|KEY ID|MAESTRO KEY)$/i.test(name))break;
        if(!productCode(pc)||!loSpecPartName(name))continue;
        const q=hasQuantity&&(!hasOrder||!isModel(name,'')||isQuantity(lines[i-2]))?lines[i-1]:'';
        add(name,pc,q);
        i++;
      }
    }
    return specs.length||heading>=0?{specs,code,modelName,modelQty,number:context.number,serials:loSpecSerials(lines)}:null;
  }
  function prSpecClipboardText(plain,html) {
    if(!html||!plain||(plain.match(/제조번호\s*[:：]/g)||[]).length>1)return '';
    const fragment=document.createElement('template');
    fragment.innerHTML=html;
    const tables=Array.from(fragment.content.querySelectorAll('table'),table=>
      Array.from(table.rows,row=>Array.from(row.cells,cell=>{
        const copy=cell.cloneNode(true);
        copy.querySelectorAll('table,select,script,style,[hidden]').forEach(el=>el.remove());
        const content=copy.textContent.replace(/\s+/g,' ').trim();
        const input=copy.querySelector('input[type="text"],input[type="number"],input:not([type])');
        return content||input?.getAttribute('value')?.trim()||'';
      }).join('\t')));
    const candidates=tables.map(rows=>({rows,parts:loReadSpecTable(rows)?.specs.length||0})).filter(candidate=>candidate.parts);
    if(candidates.length!==1)return '';
    const lines=plain.replace(/\r/g,'').split('\n');
    const original=loReadSpecTable(lines);
    if((original?.specs.length||0)>candidates[0].parts)return '';
    const context=loSpecContext(lines);
    const htmlSerials=loSpecSerials(tables.flat());
    const textSerials=loSpecSerials(lines);
    const serials=htmlSerials.length>=textSerials.length?htmlSerials:textSerials;
    return [context.number&&'제조번호 : '+context.number,context.modelName&&'제조 제품명 : '+context.modelName,
      context.modelQty&&'제조 개수 : '+context.modelQty,context.code&&'모델 제품코드 : '+context.code,
      ...candidates[0].rows,serials.length&&['시리얼 번호',...serials].join('\t')].filter(Boolean).join('\n');
  }
  function loPasteSpecClipboard(event) {
    const clipboard=event.clipboardData,input=event.currentTarget;
    const text=clipboard&&prSpecClipboardText(clipboard.getData('text/plain'),clipboard.getData('text/html'));
    if(!text)return;
    event.preventDefault();
    input.setRangeText(text,input.selectionStart,input.selectionEnd,'end');
    input.dispatchEvent(new Event('input',{bubbles:true}));
  }
  function loParseSpecs(txt) {
    const raw=String(txt||'').replace(/\r/g,'').replace(/\u00a0/g,' '),lines=raw.split('\n').map(x=>x.replace(/^ +| +$/g,'')).filter(x=>x.trim()),specs=[];
    const table=loReadSpecTable(lines);
    if(table)return {...table,raw,note:''};
    let code='',columns=null;
    const modelCodes=new Set();
    const mc=raw.match(/(?:모델\s*)?제품\s*코드\s*[:：]\s*([A-Za-z0-9-]+)/);if(mc)code=mc[1];
    // 표의 탭/파이프 구분을 우선하며 제품명 앞뒤의 코드·수량을 보존합니다.
    for(let i=0;i<lines.length;i++) {
      const l=lines[i];if(/제조번호\s*[:：]/i.test(l))continue;
      let cells=l.split(/\t|\s*\|\s*/).map(x=>x.trim()),kind='',name='',pc='',q='';
      const nameCol=cells.findIndex(x=>/^(?:제품명(?:\s*·\s*사양)?|상품명|부품명)$/.test(x));
      if(nameCol>=0){columns={name:nameCol,kind:cells.findIndex(x=>/^(?:구분|품목|분류)$/.test(x)),code:cells.findIndex(x=>/^(?:제품코드|상품코드|코드)$/.test(x)),q:cells.findIndex(x=>/^수량$/.test(x))};continue;}
      const tableName=columns ? cells[columns.name]||'' : '';
      const tableKind=columns ? cells[columns.kind]||'' : '';
      const modelRow=/^(?:모델|완제품|본체)$/.test(tableKind)||(/^\[컴퓨존\]/.test(tableName)&&/(?:아이웍스|조립\s*PC|사무용|게이밍)/i.test(tableName)&&!/조립비|추가 조립/.test(tableName));
      if(columns&&modelRow){
        const modelCode=cells[columns.code]||'';
        if(/^[A-Za-z0-9-]+$/.test(modelCode))modelCodes.add(modelCode);
        continue;
      }
      if(/^\[컴퓨존\].*(?:아이웍스|조립PC)/i.test(l))continue;
      const known=/^(CPU|메인보드|메모리|SSD|HDD|저장장치|그래픽카드|케이스|파워|CPU\s*쿨러|기타|부속품)$/i;
      if(columns&&cells.length>columns.name&&cells[columns.name]){name=cells[columns.name];kind=cells[columns.kind]||loSpecKind(name);pc=cells[columns.code]||'';q=cells[columns.q]||'';}
      else if(cells.length>=2 && known.test(cells[0])) {
        kind=cells.shift().replace(/\s/g,'');name=cells.shift()||'';
        if(/^\d{5,9}$/.test(name)&&cells[0]&&!/^\d+$/.test(cells[0])){pc=name;name=cells.shift();q=cells[0]||'';}
        else if(cells.length>=2){pc=cells[0];q=cells[1];}else if(cells.length)pc=cells[0];
      } else if(/^\[[^\]]+\]/.test(l) && !/^\[컴퓨존\]/.test(l)) {
        name=cells[0];kind=loSpecKind(name);
        if(cells.length>=3){pc=cells[1];q=cells[2];}
        else {const tail=lines.slice(i+1,i+4);if(/^\d{5,9}$/.test(tail[0]||'') && /^\d+$/.test(tail[1]||'')){pc=tail[0];q=tail[1];}}
      } else if(known.test(l) && lines[i+1] && !known.test(lines[i+1])) {
        kind=l.replace(/\s/g,'');name=lines[++i];if(/^\d{5,9}$/.test(lines[i+1]||''))pc=lines[++i];if(/^\d+$/.test(lines[i+1]||''))q=lines[++i];
      }
      if(loSpecPartName(name)){if(kind==='저장장치')kind=loSpecKind(name);specs.push({kind:kind==='부속품'?'기타':kind,name,code:pc,q:q||''});}
    }
    if(modelCodes.size===1)code=[...modelCodes][0];
    else if(modelCodes.size>1)code='';
    return {specs,code,raw,note:'',serials:loSpecSerials(lines)};
  }
  function loParseSerials(raw) {
    const lines=String(raw||'').replace(/\r/g,'').split('\n').map(x=>x.trim()).filter(Boolean),out=[],unknown=[];
    let col=-1;
    for(const l of lines){
      const cells=l.split(/\t|\s*\|\s*/).map(x=>x.trim());
      const header=cells.findIndex(x=>/^(?:시리얼(?:\s*번호)?|S\/?N|Serial(?:\s*No\.?)?)$/i.test(x));
      if(header>=0){col=header;continue;}
      if(/^(?:합계|총\s*수량|총\s*\d+\s*건)/.test(l))continue;
      let s=col>=0?cells[col]:cells.length===1?cells[0]:cells.length===2&&/^\d+$/.test(cells[0])?cells[1]:'';
      s=String(s||'').trim().toUpperCase();
      if(/^[A-Z0-9][A-Z0-9._/-]{3,79}$/.test(s))out.push(s);else unknown.push(l);
    }
    const seen=new Set(),duplicates=new Set();
    for(const value of out){if(seen.has(value))duplicates.add(value);else seen.add(value);}
    return {serials:out,duplicates:[...duplicates],unknown};
  }
  function loStop(reset) {
    loStopPartFit();
    LO.monitor?.close();
    LO.notifications?.close();LO.notifications=null;LO.notifyConnected=false;LO.notifyDirty=false;LO.syncing=null;
    clearTimeout(LO.timer);clearInterval(LO.clock);LO.epoch++;LO.online=false;LO.held.clear();
    if(document.fullscreenElement?.id==='loWork')document.exitFullscreen().catch(()=>{});
    document.getElementById('loWork')?.remove();document.body.classList.remove('lo-work-open');LO.seat=null;
    if(reset){LO.date=null;LO.statsFrom=null;LO.statsTo=null;LO.data=null;LO.pending=null;LO.autoWorkBatch=null;LO.selectedBatch=null;LO.starting=null;LO.busy=false;S.loCan=false;try{sessionStorage.removeItem('linePending');sessionStorage.removeItem('lineWorkSeat');}catch(e){}}
  }
  async function renderLine() {
    loStop();LO.date=LO.date||(lopOn()?lopLoad()?.srcDate:'')||S.today;   // v32.67 : 새로고침(F5) 후에도 연습 날짜 유지
    const epoch=LO.epoch;
    $('#main').innerHTML=pageHead('상황판')+'<div class="pgb"><div class="card">상황판을 불러오는 중입니다…</div></div>';
    try{const p=JSON.parse(sessionStorage.getItem('linePending')||'null');if(p?.uid===S.me.id)LO.pending=p.request;}catch(e){}
    await loRefresh(epoch,true);
    if(epoch===LO.epoch&&S.view==='line'){
      let raw='';
      try{raw=sessionStorage.getItem('lineWorkSeat')||'';}catch(e){}
      let remembered;
      try{remembered=JSON.parse(raw);}catch(e){remembered={id:raw,mode:'view'};}
      const st=LO.data?.stations.find(x=>x.id===remembered?.id);
      if(st)loOpen(st.id,remembered.mode==='work'&&st.canComplete?'work':'view',false);
      if(loMonSeat&&!LO.monShown){LO.monShown=true;   // v31.62 : 모니터 창 — 큰 번호로 어느 모니터인지 표시 · 한 번 클릭하면 전체화면
        const n=sessionStorage.getItem('loMonN')||'',ms=LO.data?.stations.find(x=>x.id===loMonSeat);
        document.title=`모니터 ${n} · ${loMonSeat}`;
        const bd=document.createElement('div');bd.className='lo-mon-badge';bd.innerHTML=`<b>${esc(n)}</b><span>${ms?esc(loMonSeat+' · '+loLineName(ms.line)+' '+(+ms.stage+1)+'공정'+(ms.assignedName?' · '+ms.assignedName:'')):esc(loMonSeat)+' · 작업 안 함 (이 자리는 오늘 사용하지 않습니다)'}</span>`;
        document.body.appendChild(bd);setTimeout(()=>bd.remove(),7000);
        const monFs=e=>{if(e.type==='keydown'&&(e.ctrlKey||e.metaKey||e.key==='F11'))return;if(e.target.closest?.('.lo-snd-chip'))return;sndInit();if(!document.fullscreenElement)document.documentElement.requestFullscreen?.().catch(()=>{});document.removeEventListener('pointerdown',monFs);document.removeEventListener('keydown',monFs);};   // v32.64 : 클릭뿐 아니라 아무 키(Enter 등)로도 전체화면
        document.addEventListener('pointerdown',monFs);document.addEventListener('keydown',monFs);
        const monAutoFs=async()=>{try{if(document.fullscreenElement)return;let o={};try{const sd=await window.getScreenDetails?.();if(sd?.currentScreen)o={screen:sd.currentScreen};}catch(e){}await document.documentElement.requestFullscreen(o);LO.monAutoFs=1;}catch(e){}};   // v32.65 : 창이 열리면 사용자 조작 없이 전체화면 시도 (되면 클릭 불필요, 안 되면 키/클릭 한 번)
        [900,2600,5000].forEach(t=>setTimeout(monAutoFs,t));
        setInterval(async()=>{if(document.hidden||LO.busy||S.view!=='line'||!S.token)return;const d=LO.data,ep=LO.epoch;if(d&&d.revision!=null&&!LO.pending&&Date.now()-(LO.full||0)<180000){try{const q=await loCall('probe',{date:LO.date});if(ep===LO.epoch&&q&&q.revision===d.revision&&q.sourceSig===d.sourceSig){LO.last=Date.now();if(q.serverAt)LO.offset=new Date(q.serverAt).getTime()-LO.last;LO.online=true;return;}}catch(e){}}loRefresh(ep,true);},8000);   // v35.96 : 8초마다 작은 확인(probe)만 · 바뀌었거나 3분 지나면 전체 받기 (서버 부하·전송량 줄임)   // v33.33 : 알림이 빠져도 8초 안에 시간·상태를 다시 맞춤
        setInterval(async()=>{try{const v=await window.__verLatest();if(v&&v!==APP_VER&&!document.querySelector('.modal-bg'))location.reload();}catch(e){}},60000);   // v33.33 : 새 버전이 올라오면 모니터 창이 스스로 다시 불러옴
        const chip=document.createElement('button');chip.type='button';chip.className='lo-snd-chip';chip.textContent='🔊 소리';chip.onclick=()=>{sndInit();sndSettings();};document.body.appendChild(chip);
      }
      loWatch(epoch);
      hubAuto();   // v31.15 : 중앙 실행기 대신 버튼 직접 연결
    }
  }
  async function loRefresh(epoch,force) {
    const token=S.token;if(!token||S.view!=='line'||epoch!==LO.epoch)return;
    const seq=++LO.requestSeq;
    try {
      const r=await loCall('get',{date:LO.date,pendingBatchId:LO.pending?.batchId});
      if(epoch!==LO.epoch||token!==S.token||seq!==LO.requestSeq||S.view!=='line')return;
      LO.data=r;LO.full=Date.now();LO.last=Date.now();LO.offset=new Date(r.serverAt).getTime()-LO.last;LO.online=true;if(loMonSeat){sndCheck(r);document.getElementById('loMonPrep')?.remove();}
      loDrawBoard();
      if(loMonSeat&&!LO.seat){const ms=r.stations.find(x=>x.id===loMonSeat);if(ms)loOpen(loMonSeat,ms.canComplete?'work':'view',false);}   // v33.26 : 모니터 창은 작업 화면이 사라져도 자동으로 다시 엶
      if(LO.seat)loDrawWork();else loFollowTerminal(r);LO.monitor?.refresh();lopPaint();
    }catch(e){if(epoch!==LO.epoch||token!==S.token)return;LO.online=false;loStatus();if(!LO.data)$('#main').innerHTML=pageHead('상황판')+`<div class="pgb"><div class="warn">${esc(e.message)} <button id="loTry">다시 불러오기</button></div></div>`;if($('#loTry'))$('#loTry').onclick=()=>loRefresh(LO.epoch,true);}
  }
  function createLineNotifications(options) {
    let stopped=false, socket=null, retryTimer=null, heartbeatTimer=null, deadline=null, expiryTimer=null;
    let joined=false, attempt=0, reference=0, topic='', pendingHeartbeat=null;

    const setState=connected=>{
      joined=connected;
      options.onState(connected);
    };
    const clearConnection=()=>{
      clearInterval(heartbeatTimer);
      clearTimeout(deadline);
      clearTimeout(expiryTimer);
      pendingHeartbeat=null;
      const old=socket;
      socket=null;
      if(old){old.onclose=null;old.onerror=null;old.onmessage=null;old.close();}
    };
    const reconnect=()=>{
      clearConnection();
      setState(false);
      if(stopped)return;
      clearTimeout(retryTimer);
      const delay=Math.min(30000,1000*2**Math.min(attempt++,5));
      retryTimer=setTimeout(connect,delay);
    };
    const send=(event,payload,channel=topic)=>{
      const ref=String(++reference);
      socket.send(JSON.stringify({topic:channel,event,payload,ref}));
      return ref;
    };
    async function connect() {
      if(stopped)return;
      try {
        const access=await options.watch();
        if(stopped)return;
        if(!/^lo-change-[0-9a-f]{64}$/.test(access.topic))throw new Error('알림 채널을 확인할 수 없습니다');
        topic='realtime:'+access.topic;
        const url=options.url.replace(/^http/,'ws')+'/realtime/v1/websocket?apikey='+encodeURIComponent(options.key)+'&vsn=1.0.0';
        socket=new WebSocket(url);
        const current=socket;
        deadline=setTimeout(reconnect,12000);
        current.onopen=()=>{
          if(stopped||socket!==current)return;
          const payload={config:{broadcast:{ack:false,self:false},presence:{enabled:false},postgres_changes:[],private:false}};
          if(options.key.startsWith('eyJ'))payload.access_token=options.key;
          const joinRef=send('phx_join',payload);
          current.onmessage=event=>{
            if(stopped||socket!==current)return;
            let message;
            try{message=JSON.parse(event.data);}catch{return;}
            if(message.event==='phx_error'||message.event==='phx_close'){reconnect();return;}
            if(message.event==='phx_reply'&&message.ref===joinRef){
              if(joined)return;
              if(message.payload?.status!=='ok'){reconnect();return;}
              clearTimeout(deadline);
              attempt=0;
              setState(true);
              options.onReady();
              heartbeatTimer=setInterval(()=>{
                if(stopped||socket!==current)return;
                pendingHeartbeat=send('heartbeat',{},'phoenix');
                deadline=setTimeout(reconnect,10000);
              },25000);
              const expires=Date.parse(access.expiresAt)-(Date.parse(access.serverAt)||Date.now());
              if(Number.isFinite(expires))expiryTimer=setTimeout(()=>{
                clearConnection();
                setState(false);
                options.onExpired();
                connect();
              },Math.max(0,expires));
              return;
            }
            if(message.event==='phx_reply'&&message.ref===pendingHeartbeat){
              clearTimeout(deadline);
              pendingHeartbeat=null;
              if(message.payload?.status!=='ok')reconnect();
              return;
            }
            if(joined&&message.topic===topic&&message.event==='broadcast'&&message.payload?.event==='invalidate')options.onChange();
          };
        };
        current.onclose=reconnect;
        current.onerror=reconnect;
      }catch(error){
        if(error.serverRejected){
          stopped=true;
          clearConnection();setState(false);
          options.onError(error);
        }else reconnect();
      }
    }
    connect();
    return {
      get connected(){return joined&&!stopped&&socket?.readyState===1;},
      close(){stopped=true;clearTimeout(retryTimer);clearConnection();setState(false);}
    };
  }

  async function loSyncFromNotification(epoch) {
    if(epoch!==LO.epoch||S.view!=='line'||!S.token)return;
    LO.notifyDirty=true;
    if(LO.syncing===epoch||LO.busy||document.hidden)return;
    LO.syncing=epoch;
    try {
      do {
        LO.notifyDirty=false;
        await loRefresh(epoch,true);
      }while(LO.notifyDirty&&!LO.busy&&!document.hidden&&epoch===LO.epoch&&S.view==='line');
    }finally{if(LO.syncing===epoch)LO.syncing=null;}
  }

  function loWatch(epoch) {
    const token=S.token;
    const active=()=>epoch===LO.epoch&&S.view==='line'&&token===S.token;
    LO.online=false;
    LO.notifications=createLineNotifications({
      url:SB_URL,key:SB_KEY,
      watch:()=>loCall('watch'),
      onState:connected=>{if(active()){LO.notifyConnected=connected;if(!connected)LO.online=false;loStatus();}},
      onReady:()=>{if(active())loSyncFromNotification(epoch);},
      onChange:()=>{
        if(!active())return;
        LO.notifyDirty=true;
        clearTimeout(LO.timer);
        LO.timer=setTimeout(()=>{if(active())loSyncFromNotification(epoch);},100);
      },
      onExpired:()=>{if(active())loSyncFromNotification(epoch);},
      onError:error=>{if(active()){LO.online=false;loStatus();toast(error.message,true);}}
    });
  }

  function loStatus() {
    const fresh=(lopOn()||(LO.online&&LO.notifyConnected))&&navigator.onLine!==false;   // v32.57 : 연습 중엔 실시간 연결 없이도 진행
    const connection=document.getElementById('loWorkConnection');
    if(connection)connection.hidden=fresh;
    document.querySelectorAll('[data-lo-status]').forEach(x=>{x.textContent=fresh?'● 연결 정상':'● 연결 확인 중';x.title='마지막 갱신 '+(LO.last?new Date(LO.last).toLocaleTimeString('ko-KR',{hour12:false}):'없음')+(fresh?'':' · 완료 제한');x.classList.toggle('lo-error',!fresh);});
    const st=loCurrentSeat(),b=LO.data?.batches.find(x=>x.id===st?.current?.batchId);
    const btn=document.getElementById('loDone');if(btn)btn.disabled=!!LO.data?.allPausedAt||!fresh||LO.busy||!loCanWork(st)||!st?.current||!!b?.paused_at||!!b?.sourceChanged||!!LO.pending||Date.now()<LO.blockedUntil;
    $$('[data-lo-start-prepared]').forEach(button=>{button.disabled=!loCanStart();});
    $$('[data-lo-startall]').forEach(button=>{button.disabled=!loCanStart()||!(LO.data?.prepared||[]).length;});
  }
  function loStageHue(name) {
    let hash=2166136261;
    const key=String(name||'').normalize('NFC').replace(/\s+/g,'').toLowerCase();
    for(const char of key)hash=Math.imul(hash^char.codePointAt(0),16777619);
    return (hash>>>0)%360;
  }
  function loPageLinks(active) {
    if (!canLine() || active === 'prod') return '';
    if (active === 'linestats') return '<button class="lo-nav-board" data-go="line">‹ 상황판으로</button>';
    if (S.loStatsCan===false) return '';
    return '<button class="lo-nav-stats" data-go="linestats">상황판 통계</button>';
  }
  function loStageNumber(stages,index) {
    let number=0;
    for(let first=0;first<=index;){
      let end=first+1;
      const group=stages[first]?.groupId;
      while(group&&stages[end]?.groupId===group)end++;
      number++;
      if(index<end)return end-first>1?`${number}-${index-first+1}`:String(number);
      first=end;
    }
    return String(index+1);
  }
  function loGuideProgress(step) {
    return `<nav class="lo-guide-progress" aria-label="작업준비">${['공정 순서','담당자 확인','제조건 선택','최종 확인'].map((name,i)=>`<button type="button" data-lo-step="${i+1}" data-step-state="${i+1<step?'done':i+1===step?'current':'next'}" ${i+1===step?'aria-current="step"':''}><span class="lo-step-mark" aria-hidden="true">${i+1<step?'✓':i+1}</span><span>${name}</span></button>`).join('')}</nav>`;
  }
  function loGuideSplit(guide,index) {
    const stages=loLineStages(guide.line,guide.cfg);
    if(!stages[index]||stages.length>=8)return;
    const selected=stages[index],groupId=selected.groupId||loId();
    const groupName=selected.groupName||selected.name;
    if(!selected.groupId)Object.assign(selected,{groupId,groupName,name:`${groupName.slice(0,54)} 세부 1`});
    const end=stages.findIndex((stage,i)=>i>index&&stage.groupId!==groupId);
    const insert=end<0?stages.length:end;
    stages.splice(insert,0,{name:`${groupName.slice(0,53)} 세부 ${insert-stages.findIndex(stage=>stage.groupId===groupId)+1}`,focus:[...selected.focus],groupId,groupName});
    guide.cfg.stations.filter(st=>st.line===guide.line&&st.stage>=insert).forEach(st=>st.stage++);
    guide.dirty=true;
  }
  function loGuideRemove(guide,index,registeredStations) {
    const line=guide.line;
    const stages=loLineStages(line,guide.cfg),group=stages[index]?.groupId;
    if(!group)return false;
    if(stages.length===1){toast('작업 세트에는 공정이 하나 이상 필요합니다.',true);return false;}
    const inUse=guide.cfg.stations.some(st=>st.line===line&&+st.stage===index
      &&(st.userId||registeredStations.includes(st.id)));
    if(inUse){
      toast('이 세부 작업에 연결된 담당자 또는 공용 PC 지정부터 해제해 주세요.',true);
      return false;
    }
    if(!loGuideEditStages(guide))return false;
    const draft=loLineStages(line,guide.cfg);
    let first=index,last=index+1;
    while(first>0&&draft[first-1].groupId===group)first--;
    while(draft[last]?.groupId===group)last++;
    draft.splice(index,1);
    const remaining=draft.slice(first,last-1);
    remaining.forEach((stage,i)=>{
      const generated=/ 세부 [1-8]$/.test(stage.name)
        &&[53,54].some(limit=>stage.name.slice(0,-5)===stage.groupName?.slice(0,limit));
      if(generated)stage.name=remaining.length===1?stage.groupName:`${stage.groupName.slice(0,i===0?54:53)} 세부 ${i+1}`;
      if(remaining.length===1){delete stage.groupId;delete stage.groupName;}
    });
    guide.cfg.stations=guide.cfg.stations.filter(st=>st.line!==line||+st.stage!==index);
    guide.cfg.stations.filter(st=>st.line===line&&+st.stage>index).forEach(st=>st.stage=+st.stage-1);
    guide.dirty=true;
    return true;
  }
  function loGuideEditStages(guide) {
    const line=guide.cfg.lines.find(x=>x.id===guide.line);
    const set=guide.cfg.sets.find(x=>x.id===line.setId);
    if(!guide.cfg.lines.some(x=>x.id!==line.id&&x.setId===set.id))return true;
    if(guide.cfg.sets.length>=12){toast('작업 세트가 가득 찼습니다. 기존 설정에서 사용하지 않는 세트를 정리하세요.',true);return false;}
    const id=loId();
    guide.cfg.sets.push({...structuredClone(set),id,name:`${loLineName(line.id)} · ${loSetName(set.name)}`.slice(0,60)});
    line.setId=id;
    guide.dirty=true;
    return true;
  }
  function loGuideAssign(guide,stage,id,userId) {
    const stations=guide.cfg.stations,existing=stations.find(st=>st.id===id);
    if(userId&&stations.some(st=>st!==existing&&st.userId===userId))return false;
    if(existing){
      if(existing.userId!==userId){existing.userId=userId;guide.dirty=true;}
      return true;
    }
    if(!userId)return true;
    if(stations.length>=40)return false;
    const prefix=guide.line==='front'?'A':'B',ids=new Set(stations.map(st=>st.id.toUpperCase()));
    let number=1;
    while(ids.has(`${prefix}-${String(number).padStart(2,'0')}`))number++;
    stations.push({id:`${prefix}-${String(number).padStart(2,'0')}`,line:guide.line,stage,userId});
    guide.dirty=true;
    return true;
  }
  const loDraftKey = () => 'lineGuideDraft:'+(S.me?.id||'');
  function loSaveGuideDraft(guide,step) {
    guide.step=step;
    try{sessionStorage.setItem(loDraftKey(),JSON.stringify(guide));}catch(e){}
  }
  function loLoadGuideDraft() {
    try{const saved=JSON.parse(sessionStorage.getItem(loDraftKey())||'null');if(saved?.ver===LO.data?.cfgVer)return saved;}catch(e){}
    return null;
  }
  // v31.59 : 빠른 작업준비 — 한 화면에서 라인(1~8 하나로 / 나눠서) · 작업 세트 · 담당자 · 제조건 · 수량 → 준비 저장 / 바로 시작
  async function loQuick() {
    const r=LO.data;
    if(!r?.manage||LO.starting)return;
    if(!Array.isArray(r.registeredStations))return toast('서버 반영 후 작업준비를 사용할 수 있습니다.',true);
    let src;
    try{src=await loCall('sources',{date:LO.date});LO.sourceRows=src.rows;}catch(e){return toast(e.message,true);}
    let last={};try{last=JSON.parse(localStorage.getItem('loQuickLast')||'{}')||{};}catch(e){}
    const Q={cfg:structuredClone(r.cfg),ver:r.cfgVer,dirty:false,date:LO.date,rows:src.rows,
      mode:last.mode==='one'||last.mode==='split'?last.mode:(r.cfg.lines.length>1?'split':'one'),
      single:r.cfg.lines.some(l=>l.id===last.single)?last.single:r.cfg.lines[0].id,pick:{},qty:{},open:{},busy:false,st:{},mp:{},mpHit:{},sel:null};
    const users=[...r.users].sort((a,b)=>a.name.localeCompare(b.name,'ko'));
    const lineCrew=users.filter(u=>/라인/.test(u.group||''));   // v31.60 : 담당자 목록은 라인 그룹만 (다른 그룹은 '다른 그룹에서 찾기')
    const crewOpts=(cur,taken)=>{const list=lineCrew.some(u=>u.id===cur)||!cur?lineCrew:[...lineCrew,...users.filter(u=>u.id===cur)];
      return '<option value="">담당자 선택</option>'+list.map(u=>`<option value="${esc(u.id)}" ${u.id===cur?'selected':taken(u.id)?'disabled':''}>${esc(u.name)}${/라인/.test(u.group||'')?'':' · '+esc(u.group||'')}</option>`).join('')+'<option value="__more">＋ 다른 그룹에서 찾기…</option>';};
    const prepOf=line=>(r.prepared||[]).find(p=>p.line===line);
    const active=()=>Q.mode==='split'?Q.cfg.lines.map(l=>l.id):[Q.single];
    const btnRange=line=>{const m=hubMap(r),ns=Object.keys(m).filter(n=>r.stations.find(s=>s.id===m[n])?.line===line).map(Number).sort((a,b)=>a-b);
      return ns.length?(ns.length>1&&ns.at(-1)-ns[0]===ns.length-1?ns[0]+'~'+ns.at(-1):ns.join('·')):'';};
    const remain=row=>Math.max(0,(+row.item.q||0)-(+row.allocated||0)-Object.entries(Q.pick).filter(([l,id])=>id===row.item.id&&active().includes(l)).reduce((n,[l])=>n+(+Q.qty[l]||0),0));
    const rowOf=line=>Q.rows.find(x=>x.item.id===Q.pick[line]);
    // v31.92 : 공정 카드 — 담당자는 이름 버튼 한 번(이미 다른 자리면 서로 바꿈), 문구는 모델별로 기억해 자동으로 채움
    const nameOf=id=>users.find(u=>u.id===id)?.name||'기존 계정';
    const textsOf=line=>{
      if(!Q.st[line]){const stages=loLineStages(line,Q.cfg),keep=Q.keep?.[line]||[],mp=Q.mp[line]||{};let hit=0;
        const base=loGuidePhrases({cfg:Q.cfg,line},stages).map((x,i)=>{const k=keep[i];return k&&k.name===x.name&&(k.instructions||k.caution||k.expectedSeconds)?{...k}:x;});   // 직접 적은 문구는 유지
        Q.st[line]=base.map(x=>{const m=mp[x.name];if(m&&(m.instructions||m.caution||m.expectedSeconds))hit++;return m?{name:x.name,instructions:m.instructions||'',caution:m.caution||'',expectedSeconds:m.expectedSeconds??x.expectedSeconds??null}:{...x};});Q.mpHit[line]=hit;}
      return Q.st[line];
    };
    const loadMP=async line=>{const row=rowOf(line),model=row?.item?.model;(Q.keep=Q.keep||{})[line]=Q.st[line];Q.mp[line]=null;Q.st[line]=null;if(!model)return;
      try{const x=await loCall('modelPhraseGet',{model});if(rowOf(line)===row){Q.mp[line]=x.phrases||{};Q.st[line]=null;}}catch(e){console.warn('modelPhrase',e);}};
    const assign=(line,i,u)=>{
      const S2=Q.cfg.stations,seats=loStageSeats(line,i,S2),mine=seats.find(s=>s.userId===u);
      if(u&&mine){mine.userId='';Q.dirty=true;return true;}            // 이미 이 공정 → 빼기
      const other=u?S2.find(s=>s.userId===u):null;
      if(!seats.length){if(other)other.userId='';const g={cfg:Q.cfg,line,dirty:false};if(!loGuideAssign(g,i,'',u)){toast('자리를 더 만들 수 없습니다.',true);return false;}Q.dirty=true;return true;}
      const st=seats.find(s=>!s.userId)||seats[0],prev=st.userId;
      st.userId=u;if(other)other.userId=prev||'';Q.dirty=true;return true;
    };
    const cardsHtml=line=>{
      const stages=loLineStages(line,Q.cfg),tx=textsOf(line);
      return `<div class="loq-cards">${stages.map((stage,i)=>{const names=loStageSeats(line,i,Q.cfg.stations).filter(s=>s.userId).map(s=>nameOf(s.userId)),x=tx[i]||{},sel=Q.sel&&Q.sel.line===line&&Q.sel.i===i;
        return `${i?'<i class="loq-arr">→</i>':''}<button type="button" class="loq-card ${names.length?'':'empty'} ${sel?'sel':''}" data-loq-card="${esc(line)}|${i}"><small>${esc(loStageNumber(stages,i))}</small><b>${esc(stage.name)}</b><span class="who">${names.length?names.map(esc).join(', '):'담당자 없음'}</span>${x.caution?`<span class="tx tw">⚠ ${esc(x.caution)}</span>`:x.instructions?`<span class="tx">${esc(x.instructions)}</span>`:''}</button>`;}).join('')}</div>`;
    };
    const panelHtml=line=>{
      if(!Q.sel||Q.sel.line!==line)return '';
      const stages=loLineStages(line,Q.cfg),i=Q.sel.i,stage=stages[i];if(!stage)return '';
      const x=textsOf(line)[i],row=rowOf(line);
      const chips=lineCrew.concat(users.filter(u=>!/라인/.test(u.group||'')&&Q.cfg.stations.some(s=>s.userId===u.id))).map(u=>{const at=Q.cfg.stations.find(s=>s.userId===u.id),here=at&&at.line===line&&+at.stage===i;
        const where=at&&!here?`<small>${esc(loLineName(at.line))} ${esc(loStageNumber(loLineStages(at.line,Q.cfg),+at.stage))}</small>`:'';
        return `<button type="button" class="${here?'on':''} ${at&&!here?'busy':''}" data-loq-pick="${esc(u.id)}">${esc(u.name)}${where}</button>`;}).join('');
      return `<div class="loq-panel"><div class="loq-ph"><b>${esc(loStageNumber(stages,i))} · ${esc(stage.name)}</b><button type="button" data-loq-unsel>닫기</button></div>
        <div class="loq-pl">담당자 <small>누르면 이 공정에 배정 · 다른 자리에 있던 사람이면 서로 바뀜 · 한 번 더 누르면 빠짐</small></div>
        <div class="loq-chips">${chips}<button type="button" class="more" data-loq-pick="__more">+ 다른 그룹에서 찾기</button></div>
        <div class="loq-txs"><label>완료 기준<input data-loq-tx="instructions" maxlength="200" value="${esc(x.instructions||'')}" placeholder="예: 케이블 고정 후 다음 작업대로"></label>
        <label>주의사항<input data-loq-tx="caution" maxlength="200" value="${esc(x.caution||'')}" placeholder="예: 전면 커넥터 손상 주의"></label>
        <label class="sec">한 대 예상시간(초)<input type="number" min="1" max="3600" data-loq-tx="expectedSeconds" value="${x.expectedSeconds??''}"></label></div>
        <div style="margin:8px 0 2px"><button type="button" class="primary" data-loq-savetx="${esc(line)}">💾 ${esc(loLineName(line))} 문구·시간 저장</button> <button type="button" data-loq-order>📋 순서표 편집</button> <small>제조건·준비 완료 없이 바로 저장 (이 라인의 기본값 · 모든 공정)</small></div>
        <small class="loq-sub">${row?.item?.model?`문구는 이 모델(${esc(row.item.model)})에 기억돼 다음 작업준비 때 자동으로 채워집니다.`:'제조건을 고르면 그 모델에 쓴 문구가 자동으로 채워집니다.'}</small></div>`;
    };
    const lineHtml=line=>{
      const prep=prepOf(line),bn=btnRange(line);
      const head=`<div class="loq-hd"><b>${esc(loLineLabel(line,Q.cfg))}</b>${bn?`<span class="loq-tg">모니터 · 버튼 ${bn}</span>`:''}</div>`;
      if(prep)return `<section class="loq-line">${head}<div class="loq-ready">준비 완료 · 시작 대기 — ${esc(prep.label)} · ${prep.request.q}대 <button type="button" data-loq-discard="${esc(prep.id)}">준비 해제</button></div></section>`;
      const stages=loLineStages(line,Q.cfg),setId=Q.cfg.lines.find(l=>l.id===line)?.setId,miss=loMissingAssignments(line,Q.cfg);
      const seats=stages.map((stage,i)=>({stage,i,seats:loStageSeats(line,i,Q.cfg.stations)}));
      const row=rowOf(line),spec=row?loSourceSpec(row):null,own=row?(+Q.qty[line]||0):0,left=row?remain(row)+own:0;
      const rowOpts='<option value="">제조건 고르기</option>'+Q.rows.map(x=>{const rest=remain(x)+(x.item.id===Q.pick[line]?own:0);const n=loSourceSpec(x).specs.length;
        return `<option value="${esc(x.item.id)}" ${x.item.id===Q.pick[line]?'selected':''} ${rest<1&&x.item.id!==Q.pick[line]?'disabled':''}>${esc(x.item.no||'')} · ${esc(x.item.model||'모델명 없음')} · 남은 ${rest}대${n?'':' · 사양 없음'}</option>`;}).join('');
      return `<section class="loq-line" data-loq-line="${esc(line)}">${head}
        <div class="loq-r"><span class="loq-l">공정 구성</span><span><select data-loq-set="${esc(line)}">${Q.cfg.sets.map(s=>`<option value="${esc(s.id)}" ${s.id===setId?'selected':''}>${esc(loSetName(s.name))} · ${s.stages.length}공정</option>`).join('')}</select></span></div>
        <div class="loq-r loq-r-cards"><span class="loq-l">공정 · 담당자<small class="loq-sub">${miss.length?`<b class="loq-bad">${miss.length}곳 비어 있음</b>`:`<b class="loq-ok">${seats.reduce((n,x)=>n+x.seats.filter(s=>s.userId).length,0)}명 ✓</b>`}</small></span><span>${cardsHtml(line)}<small class="loq-sub">카드를 누르면 담당자 · 문구를 바꿀 수 있습니다${Q.mpHit[line]?` · <b class="loq-ok">이 모델의 지난 문구 ${Q.mpHit[line]}개 불러옴</b>`:''}</small></span></div>
        ${panelHtml(line)}
        <div class="loq-r"><span class="loq-l">제조건</span><span><select data-loq-row="${esc(line)}">${rowOpts}</select></span></div>
        ${row?`<div class="loq-r"><span class="loq-l">수량</span><span><input type="number" min="1" max="${Math.min(5000,left)}" step="1" inputmode="numeric" data-loq-qty="${esc(line)}" value="${esc(Q.qty[line]||'')}"> 대 <small class="loq-sub">남은 ${left}대</small></span></div>
        <div class="loq-r"><span class="loq-l">사양</span><span>${spec.specs.length?`<b class="loq-ok">사양 ${spec.specs.length}개${spec.serials.length?' · 시리얼 '+spec.serials.length+'개':''} 불러옴 ✓</b>`:`<b class="loq-bad">사양 없음</b> <button type="button" data-loq-spec="${esc(line)}">사양 붙여넣기</button>`}</span></div>`:''}
      </section>`;
    };
    const problems=line=>{
      if(prepOf(line))return null;
      const row=rowOf(line);if(!row)return '제조건';
      if(loMissingAssignments(line,Q.cfg).length)return '담당자';
      const q=+Q.qty[line];if(!Number.isInteger(q)||q<1||q>Math.min(5000,remain(row)+q))return '수량';
      if(!loSourceSpec(row).specs.length)return '사양';
      return '';
    };
    modal('<div id="loQuickBox"></div>',(bg,close)=>{
      bg._lock=true;const box=$('#loQuickBox',bg);
      const draw=()=>{
        const lines=active(),todo=lines.filter(l=>problems(l)==='').length,blocked=lines.some(l=>{const p=problems(l);return p&&p!=='제조건';});
        box.innerHTML=`<div class="loq-top"><h3>작업준비 · ${esc(Q.date.slice(5).replace('-','/'))}</h3><button type="button" id="loqDetail">⚙ 라인 구성 설정</button></div>
          <div class="loq-seg"><button type="button" data-loq-mode="one" aria-pressed="${Q.mode==='one'}">하나로</button><button type="button" data-loq-mode="split" aria-pressed="${Q.mode==='split'}" ${Q.cfg.lines.length<2?'disabled':''}>${esc(Q.cfg.lines.map(l=>loLineLabel(l.id,Q.cfg)).join(' + '))} 나눠서</button></div>
          ${Q.mode==='one'?`<label class="loq-pickline">작업할 라인 <select id="loqSingle">${Q.cfg.lines.map(l=>`<option value="${esc(l.id)}" ${l.id===Q.single?'selected':''}>${esc(loLineLabel(l.id,Q.cfg))}</option>`).join('')}</select></label>`:''}
          ${lines.map(lineHtml).join('')}
          <p class="loq-msg ${blocked?'loq-bad':''}">${blocked?'빨간 항목을 채우면 준비할 수 있습니다.':todo?`${todo}개 라인 준비 가능${todo<lines.filter(l=>!prepOf(l)).length?' · 제조건을 고른 라인만 준비합니다':''}`:'제조건을 고르세요.'}</p>
          <div class="acts"><button type="button" data-c>닫기</button><button type="button" class="primary" id="loqSave" ${todo&&!blocked&&!Q.busy?'':'disabled'}>준비 완료</button></div>`;
        $('[data-c]',box).onclick=close;
        $('#loqDetail',box).onclick=async()=>{if(Q.dirty&&!await confirmBox('이 화면에서 바꾼 담당자 · 구성은 저장되지 않습니다.<br>라인 구성 설정으로 갈까요?','구성 설정으로'))return;close();loConfig(()=>loQuick());};
        $$('[data-loq-mode]',box).forEach(b=>b.onclick=()=>{Q.mode=b.dataset.loqMode;draw();});
        if($('#loqSingle',box))$('#loqSingle',box).onchange=e=>{Q.single=e.target.value;draw();};
        $$('[data-loq-set]',box).forEach(s=>s.onchange=()=>{const ln=Q.cfg.lines.find(l=>l.id===s.dataset.loqSet);if(r.batches.some(b=>b.line===ln.id&&+b.final<+b.q)){toast('진행 중인 배치가 있어 공정 구성을 바꿀 수 없습니다.',true);return draw();}ln.setId=s.value;Q.st[ln.id]=null;if(Q.keep)Q.keep[ln.id]=null;if(Q.sel?.line===ln.id)Q.sel=null;Q.dirty=true;draw();});
        $$('[data-loq-card]',box).forEach(b=>b.onclick=()=>{const [line,i]=b.dataset.loqCard.split('|');Q.sel=Q.sel&&Q.sel.line===line&&Q.sel.i===+i?null:{line,i:+i};draw();});
        $$('[data-loq-unsel]',box).forEach(b=>b.onclick=()=>{Q.sel=null;draw();});
        $$('[data-loq-pick]',box).forEach(b=>b.onclick=()=>{const {line,i}=Q.sel||{};if(line==null)return;const u=b.dataset.loqPick;
          if(u==='__more'){const st=loStageSeats(line,i,Q.cfg.stations);const g={cfg:Q.cfg,line,dirty:false};return loSearchGuidePerson(g,i,(st.find(s=>!s.userId)||st[0])?.id||'',users,()=>{Q.dirty=Q.dirty||g.dirty;draw();});}
          assign(line,i,u);
          const stages=loLineStages(line,Q.cfg),next=stages.findIndex((s,k)=>!loStageSeats(line,k,Q.cfg.stations).some(x=>x.userId));
          if(next>=0&&next!==i&&loStageSeats(line,i,Q.cfg.stations).some(x=>x.userId))Q.sel={line,i:next};   // 다음 빈 자리로
          draw();});
        $$('[data-loq-tx]',box).forEach(inp=>inp.onchange=()=>{const {line,i}=Q.sel||{};if(line==null)return;const x=textsOf(line)[i],k=inp.dataset.loqTx;
          if(k==='expectedSeconds'){const v=Math.round(+inp.value);x[k]=inp.value===''||!(v>0)?null:Math.min(3600,v);}else x[k]=inp.value.trim();draw();});
        $$('[data-loq-order]',box).forEach(b=>b.onclick=()=>{if(Q.dirty)return toast('이 화면에 저장하지 않은 변경이 있습니다. 먼저 저장하거나 준비를 마쳐 주세요.',true);loOrderTable(()=>draw());});
        $$('[data-loq-savetx]',box).forEach(b=>b.onclick=async()=>{   // v32.72 : 제조건 없이 공정 기본 문구·예상시간 바로 저장
          const line=b.dataset.loqSavetx,cur=LO.data.cfg,setId=cur.lines.find(x=>x.id===line)?.setId,stg=loLineStages(line,cur),ph=textsOf(line).map(x=>({name:x.name,instructions:x.instructions||'',caution:x.caution||'',expectedSeconds:x.expectedSeconds??null}));
          if(stg.length!==ph.length||stg.some((g,i)=>g.name!==ph[i].name))return toast('공정 이름·구성을 바꾼 상태입니다. 먼저 이번 작업으로 저장한 뒤 문구를 저장하세요.',true);
          b.disabled=true;
          try{const prev=(LO.data.stagePhrases||[]).find(x=>x.line===line&&x.set_id===setId);
            const res=await loCall('saveStagePhrases',{line,setId,version:prev?.ver||0,phrases:ph});
            LO.data.stagePhrases=(LO.data.stagePhrases||[]).filter(x=>x.line!==line||x.set_id!==setId);LO.data.stagePhrases.push({line,set_id:setId,ver:res.version,phrases:ph});
            toast(loLineName(line)+' 문구·예상시간을 저장했습니다');}
          catch(e){toast(e.message||'저장하지 못했습니다',true);}
          b.disabled=false;});
        $$('[data-loq-who]',box).forEach(b=>b.onclick=()=>{Q.open[b.dataset.loqWho]=!Q.open[b.dataset.loqWho];draw();});
        $$('[data-loq-seat]',box).forEach(s=>s.onchange=()=>{
          const g={cfg:Q.cfg,line:s.dataset.loqLn,dirty:false},stage=+s.dataset.loqStage,seat=s.dataset.loqSeat;
          if(s.value==='__more')return loSearchGuidePerson(g,stage,seat,users,()=>{Q.dirty=Q.dirty||g.dirty;draw();});
          if(!loGuideAssign(g,stage,seat,s.value))toast('이미 다른 자리에 배정됐거나 작업대 한도에 도달했습니다.',true);
          Q.dirty=Q.dirty||g.dirty;draw();});
        $$('[data-loq-row]',box).forEach(s=>s.onchange=async()=>{const line=s.dataset.loqRow;Q.pick[line]=s.value||undefined;Q.qty[line]='';const row=rowOf(line);if(row)Q.qty[line]=String(Math.min(5000,remain(row)));Q.mpHit[line]=0;draw();await loadMP(line);draw();});
        $$('[data-loq-qty]',box).forEach(i=>i.onchange=()=>{Q.qty[i.dataset.loqQty]=i.value;draw();});
        $$('[data-loq-spec]',box).forEach(b=>b.onclick=()=>{const row=rowOf(b.dataset.loqSpec);close();loMeta(Q.date,row,null);});
        $$('[data-loq-discard]',box).forEach(b=>b.onclick=async()=>{b.disabled=true;try{await loCall('discardPreparation',{batchId:b.dataset.loqDiscard});await loRefresh(LO.epoch,true);r.prepared=LO.data.prepared;draw();}catch(e){toast(e.message,true);b.disabled=false;}});
        $$('[data-lo-start-prepared]',box).forEach(b=>b.onclick=()=>{close();loStartPrepared(b.dataset.loStartPrepared);});
        const run=async start=>{
          const lines=active().filter(l=>problems(l)==='');if(!lines.length||Q.busy)return;
          if(start){const mo=loMonAutoOpen();if(mo)toast(`모니터 창 ${mo}개를 같이 열었습니다 · 각 모니터를 한 번씩 클릭하면 전체화면`);}
          Q.busy=true;draw();
          try{localStorage.setItem('loQuickLast',JSON.stringify({mode:Q.mode,single:Q.single}));}catch(e){}
          const ids=[];let ver=Q.ver;
          try{
            if(Q.dirty){const c=await loCall('config',{ver,cfg:Q.cfg});await loRefresh(LO.epoch,true);ver=LO.data.cfgVer;Q.dirty=false;void c;}
            let rank=1+Math.max(0,...(LO.data?.batches||[]).map(b=>+b.rank||0));
            for(const line of lines){
              const row=rowOf(line),spec=loSourceSpec(row),id=loId();
              await loCall('prepare',{date:Q.date,rowId:row.item.id,sourceHash:row.sourceHash,batchId:id,line,q:+Q.qty[line],rank:rank++,metaVer:row.meta?.ver||0,
                cfgVer:ver,stageTexts:textsOf(line).map(x=>({name:x.name,instructions:x.instructions||'',caution:x.caution||'',expectedSeconds:x.expectedSeconds??null})),serialMode:'reference',meta:{...spec,serials:spec.serials}});
              ids.push(id);
              if(row.item?.model){const ph={};textsOf(line).forEach(x=>{ph[x.name]={instructions:x.instructions||'',caution:x.caution||'',expectedSeconds:x.expectedSeconds??null};});loCall('modelPhraseSave',{model:row.item.model,phrases:ph}).catch(e=>console.warn('modelPhraseSave',e));}
            }
            if(start)for(const id of ids)await loCall('startPrepared',{batchId:id});
            close();await loRefresh(LO.epoch,true);
            toast(start?`${ids.length}개 라인 작업을 시작했습니다.`:`${ids.length}개 라인 준비 완료 · 상황판에서 [작업 화면 열기] → [작업 시작]`);
          }catch(e){
            toast(e.message,true);Q.busy=false;
            if(ids.length){close();await loRefresh(LO.epoch,true);toast('일부 라인은 준비됐습니다. 상황판에서 확인하세요.',true);}else draw();
          }
        };
        $('#loqSave',box).onclick=()=>run(false);
      };
      draw();
    },'wide loq-modal');
  }
  function loGuideMove(guide,step,close) {
    if(step>2&&loMissingAssignments(guide.line,guide.cfg).length)return toast('먼저 모든 공정의 담당자를 배정하세요.',true);
    if(step===4&&!guide.rowId)return toast('먼저 제조건을 선택하세요.',true);
    loSaveGuideDraft(guide,step);close();
    if(step<=2)loGuide(guide,step);
    else loSources(guide.date||LO.date,step===4?guide.rowId:null,guide);
  }
  function loGuideNav(bg,guide,step,close,save) {
    bg._lock=true;
    $$('[data-lo-step]',bg).forEach(button=>button.onclick=()=>{const target=+button.dataset.loStep;if(target!==step&&save())loGuideMove(guide,target,close);});
  }
  function loGuidePhrases(guide,stages) {
    const setId=guide.cfg.lines.find(x=>x.id===guide.line)?.setId;
    const defaults=(LO.data.stagePhrases||[]).find(x=>x.line===guide.line&&x.set_id===setId)?.phrases||[];
    return stages.map((stage,i)=>{
      const saved=guide.stageTexts?.[i], preset=defaults[i];
      const text=saved?.name===stage.name?saved:preset?.name===stage.name?preset:stage;
      return {name:stage.name,instructions:text.instructions||'',caution:text.caution||'',expectedSeconds:text.expectedSeconds??null};
    });
  }
  function loPhraseSettings(guide,phrases,bg) {
    const current=LO.data.cfg, setId=current.lines.find(x=>x.id===guide.line)?.setId;
    const stages=loLineStages(guide.line,current);
    if(stages.length!==phrases.length||stages.some((stage,i)=>stage.name!==phrases[i].name)){
      toast('공정 구조를 바꾼 경우 이번 작업으로 저장한 뒤 기본 문구를 설정하세요.',true);return;
    }
    const previous=(LO.data.stagePhrases||[]).find(x=>x.line===guide.line&&x.set_id===setId);
    modal('<h3>공정 문구 설정</h3><p>현재 입력한 완료 기준, 주의사항, 예상시간을 '+esc(loLineName(guide.line))+' 기본 문구로 저장합니다.</p><div class="acts"><button data-c>닫기</button><button data-s class="primary">기본 문구로 저장</button></div>',(box,close)=>{
      box._lock=true;$('[data-c]',box).onclick=close;
      $('[data-s]',box).onclick=async e=>{
        e.target.disabled=true;
        try{
          const result=await loCall('saveStagePhrases',{line:guide.line,setId,version:previous?.ver||0,phrases});
          LO.data.stagePhrases=(LO.data.stagePhrases||[]).filter(x=>x.line!==guide.line||x.set_id!==setId);
          LO.data.stagePhrases.push({line:guide.line,set_id:setId,ver:result.version,phrases});
          $('#loPhraseStatus',bg).textContent='기본 문구 저장 완료';
          close();toast('공정 기본 문구를 저장했습니다.');
        }catch(error){toast(error.message,true);e.target.disabled=false;}
      };
    });
  }
  function loSearchGuidePerson(guide,stage,seat,users,onSelect) {
    modal('<h3>다른 담당자 이름 검색</h3><label>이름<input id="loCrewQuery" type="search" placeholder="이름을 입력하세요"></label><div id="loCrewResults" class="lo-source-list"></div><div class="acts"><button data-c>닫기</button></div>',(bg,close)=>{
      bg._lock=true;const input=$('#loCrewQuery',bg), results=$('#loCrewResults',bg);
      const draw=()=>{
        const query=input.value.trim().toLowerCase();
        const matches=query?users.filter(u=>u.name.toLowerCase().includes(query)).slice(0,25):[];
        results.innerHTML=matches.map(u=>{
          const assigned=guide.cfg.stations.find(st=>st.userId===u.id&&st.id!==seat);
          return `<button type="button" data-lo-crew="${esc(u.id)}" ${assigned?'disabled':''}>${esc(u.name)} · ${esc(u.group||'')}${assigned?' · '+esc(assigned.id)+' 배정됨':''}</button>`;
        }).join('')||(query?'<p>일치하는 이름이 없습니다.</p>':'');
        $$('[data-lo-crew]',results).forEach(button=>button.onclick=()=>{
          if(!loGuideAssign(guide,stage,seat,button.dataset.loCrew))return toast('이미 다른 자리에 배정됐거나 작업대 한도에 도달했습니다.',true);
          close();onSelect();
        });
      };
      input.oninput=draw;$('[data-c]',bg).onclick=close;input.focus();
    });
  }
  function loGuide(guide,step=1) {
    const r=LO.data;
    if(!r?.manage||LO.starting)return;
    if(!Array.isArray(r.registeredStations))return toast('서버 반영 후 작업준비를 사용할 수 있습니다.',true);
    if(!guide){
      const cfg=structuredClone(r.cfg);
      const line=cfg.lines.find(x=>!loMissingAssignments(x.id,cfg).length)||cfg.lines[0];
      guide={cfg,line:line.id,ver:r.cfgVer,dirty:false};
    }
    const {cfg,line}=guide,stages=loLineStages(line,cfg),locked=r.batches.some(b=>+b.final<+b.q);
    const phrases=loGuidePhrases(guide,stages);
    const lineUsers=new Set([...r.cfg.stations,...cfg.stations].filter(s=>s.line===line&&s.userId).map(s=>s.userId));
    const users=[...r.users].sort((a,b)=>a.name.localeCompare(b.name,'ko'));
    const options=seat=>'<option value="">담당자 선택</option>'+users.filter(u=>lineUsers.has(u.id)).map(u=>`<option value="${esc(u.id)}" ${u.id===seat.userId?'selected':cfg.stations.some(s=>s!==seat&&s.userId===u.id)?'disabled':''}>${esc(u.name)} · ${esc(u.group||'')}</option>`).join('');
    const structure=stages.map((stage,i)=>`<div class="lo-guide-row" ${stage.groupId?'data-lo-sub':''}>
      <strong>${esc(loStageNumber(stages,i))} · ${esc(stage.groupName||stage.name)}</strong>
      <label>작업 이름<input data-lo-guide-name="${i}" maxlength="60" value="${esc(stage.name)}" ${locked?'disabled':''}></label>
      <label class="lo-guide-criteria">완료 기준 (선택)<input data-lo-guide-instructions="${i}" maxlength="300" value="${esc(phrases[i].instructions)}" placeholder="예: 케이블을 고정한 뒤 다음 작업대로 넘기기"></label>
      <label class="lo-guide-caution">작업 주의사항 (선택)<input data-lo-guide-caution="${i}" maxlength="300" value="${esc(phrases[i].caution)}" placeholder="예: 케이스 전면 커넥터 손상 주의"></label>
      <label class="lo-guide-eta">한 대 예상시간 (초, 선택)<input type="number" min="1" max="9999" step="1" inputmode="numeric" data-lo-guide-expected value="${esc(phrases[i].expectedSeconds??'')}" placeholder="예: 90"></label>
      ${locked?'':`<div class="lo-guide-row-actions">${stages.length>=8?'':`<button type="button" data-lo-split="${i}">+ 이어서 할 세부 작업 추가</button>`}${stage.groupId?`<button type="button" class="danger" data-lo-remove="${i}" aria-label="${esc(loStageNumber(stages,i))} 세부 작업 삭제">세부 작업 삭제</button>`:''}</div>`}
    </div>`).join('');
    const assignments=stages.map((stage,i)=>{
      const seats=loStageSeats(line,i,cfg.stations);
      return `<div class="lo-guide-row"><strong>${esc(loStageNumber(stages,i))} ${esc(stage.name)}</strong>${(seats.length?seats:[{id:'',userId:''}]).map(seat=>`<label>${seat.id?`${esc(seat.id)} · ${r.registeredStations.includes(seat.id)?'공용 PC 지정됨':'개인 로그인 가능 · 공용 PC 미지정'}`:'새 작업대 · ID 자동 부여'}<select data-lo-guide-seat="${esc(seat.id)}" data-lo-guide-stage="${i}" ${locked&&!seat.id?'disabled':''}>${options(seat)}</select></label><button type="button" data-lo-name-search="${i}" data-lo-search-seat="${esc(seat.id)}" ${locked&&!seat.id?'disabled':''}>이름 검색</button>`).join('')}</div>`;
    }).join('');
    modal(`<div class="lo-guide-head"><div class="lo-guide-titlebar"><h3 id="loGuideTitle">작업준비</h3>${step===1?'<button id="loPhraseSettings" type="button">공정 문구 설정</button>':''}</div>${loGuideProgress(step)}</div>
      <div class="lo-guide-body">
      ${step===1?`<label>작업할 라인 <select id="loGuideLine" ${guide.dirty?'disabled':''}>${cfg.lines.map(x=>`<option value="${esc(x.id)}" ${x.id===line?'selected':''}>${esc(loLineName(x.id))}</option>`).join('')}</select></label>
        <p class="lo-guide-summary">${locked?'진행 중인 배치가 있어 공정 순서는 현재 설정을 사용합니다.':'현재 설정을 불러왔습니다. 본체를 다음 사람에게 넘기는 지점에서만 세부 작업을 추가하세요. 최대 8개 작업을 설정할 수 있습니다.'}</p>
        <div class="lo-guide-tools"><button id="loGuideConfig" type="button" ${guide.dirty?'disabled':''}>자리 · 작업 세트 설정</button> <button id="loGuideOrder" type="button" ${guide.dirty?'disabled':''}>📋 순서표 편집</button><small>세트를 바꾸거나 자리 구조를 관리할 때만 사용합니다.</small></div>
        <p class="lo-meta-help" id="loPhraseStatus">문구와 예상시간은 이번 작업에 적용됩니다. [공정 문구 설정]에서 라인별 기본값으로 저장할 수 있습니다.</p><div class="lo-guide-rows">${structure}</div>`:`<p class="lo-guide-summary">${esc(loLineName(line))} · 오늘 작업할 사람을 순서대로 확인하세요.</p>
        <div class="lo-guide-tools">${loTermAdmin(r)?'<button id="loGuideTerminal" type="button">이 PC 작업대 지정</button>':''}<small>공용 PC 지정은 사용할 PC에서 합니다. 새 작업대는 설정이 적용된 뒤 지정할 수 있습니다.</small></div>
        <div class="lo-guide-rows">${assignments}</div>`}
      </div>
      <div class="lo-guide-foot">${step===2?'<p id="loGuideMissing" class="lo-error" role="status"></p>':''}
        <div class="acts"><button data-c>닫기</button>${step===2?'<button id="loGuideBack">이전 · 공정 순서</button>':''}<button id="loGuideNext" class="primary">${step===1?'다음 · 담당자 확인':'다음 · 제조건 선택'}</button></div>
      </div>`,(bg,close)=>{
      const dialog=$('.lo-guide-dialog',bg);
      dialog.setAttribute('role','dialog');
      dialog.setAttribute('aria-modal','true');
      dialog.setAttribute('aria-labelledby','loGuideTitle');
      const next=$('#loGuideNext',bg);
      const go=page=>loGuideMove(guide,page,close);
      const collect=(allowBlank=false)=>{
        if(step!==1)return true;
        const names=$$('[data-lo-guide-name]',bg).map(x=>x.value.trim());
        const notes=$$('[data-lo-guide-instructions]',bg).map(x=>x.value.trim());
        const cautions=$$('[data-lo-guide-caution]',bg).map(x=>x.value.trim());
        const expected=$$('[data-lo-guide-expected]',bg).map(x=>x.value===''?null:Number(x.value));
        if(expected.some(value=>value!==null&&(!Number.isInteger(value)||value<1||value>9999))){
          toast('한 대 예상시간은 공정별로 1~9999초 사이로 입력하세요.',true);return false;
        }
        if(!allowBlank&&names.some(name=>!name)){toast('작업 이름을 입력하세요.',true);return false;}
        if(!locked&&names.some((name,i)=>name!==stages[i].name)){
          if(!loGuideEditStages(guide))return false;
          loLineStages(line,cfg).forEach((stage,i)=>{stage.name=names[i];});guide.dirty=true;
        }
        guide.stageTexts=names.map((name,i)=>({name,instructions:notes[i],caution:cautions[i],expectedSeconds:expected[i]}));
        return true;
      };
      loGuideNav(bg,guide,step,close,collect);
      $('[data-c]',bg).onclick=()=>{if(collect(true)){loSaveGuideDraft(guide,step);close();}};
      if(step===1){
        $('#loPhraseSettings',bg).onclick=()=>{if(collect())loPhraseSettings(guide,guide.stageTexts,bg);};
        const select=$('#loGuideLine',bg);
        select.onchange=()=>{if(collect()&&!guide.dirty){guide.line=select.value;guide.stageTexts=null;guide.rowId=null;guide.finalDraft=null;go(1);}else{select.value=line;if(guide.dirty)toast('현재 라인에 변경한 설정이 있습니다. 라인을 바꾸려면 창을 닫고 다시 열어 주세요.');}};
        $('#loGuideOrder',bg).onclick=()=>{if(!collect())return;if(guide.dirty)return toast('이 화면에 변경한 설정이 있습니다. 먼저 준비를 마치거나 창을 닫아 주세요.');loOrderTable(()=>{close();loGuide({cfg:structuredClone(LO.data.cfg),line,ver:LO.data.cfgVer,dirty:false});});};
        $('#loGuideConfig',bg).onclick=()=>{
          if(!collect())return;
          if(guide.dirty)return toast('이 화면에 변경한 설정이 있습니다. 먼저 준비를 마치거나 창을 닫아 주세요.');
          loConfig(()=>{close();loGuide({cfg:structuredClone(LO.data.cfg),line,ver:LO.data.cfgVer,dirty:false});});
        };
        $$('[data-lo-split]',bg).forEach(b=>b.onclick=()=>{
          if(!collect()||!loGuideEditStages(guide))return;
          loGuideSplit(guide,+b.dataset.loSplit);go(1);
        });
        $$('[data-lo-remove]',bg).forEach(b=>b.onclick=()=>{
          if(collect(true)&&loGuideRemove(guide,+b.dataset.loRemove,r.registeredStations))go(1);
        });
        next.onclick=()=>{if(collect())go(2);};
      }else{
        $$('[data-lo-name-search]',bg).forEach(button=>button.onclick=()=>loSearchGuidePerson(guide,+button.dataset.loNameSearch,button.dataset.loSearchSeat,users,()=>go(2)));
        const terminal=$('#loGuideTerminal',bg);
        if(terminal)terminal.onclick=()=>loTerminalSettings(()=>go(2),line);
        const missing=loMissingAssignments(line,cfg);
        $('#loGuideMissing',bg).textContent=missing.length?`담당자 배정 필요 · ${missing.join(', ')}`:'';
        next.disabled=!!missing.length;
        $$('[data-lo-guide-stage]',bg).forEach(select=>select.onchange=()=>{
          const {loGuideSeat,loGuideStage}=select.dataset;
          if(!loGuideAssign(guide,+loGuideStage,loGuideSeat,select.value))toast('이미 다른 자리에 배정됐거나 작업대 한도에 도달했습니다.',true);
          go(2);
        });
        $('#loGuideBack',bg).onclick=()=>go(1);
        next.onclick=()=>go(3);
      }
    },'wide lo-guide-dialog');
  }

  function loLineStages(line,cfg=LO.data?.cfg) {
    const setId=cfg?.lines.find(x=>x.id===line)?.setId;
    return cfg?.sets.find(x=>x.id===setId)?.stages||[];
  }
  function loMissingAssignments(line,cfg=LO.data?.cfg) {
    const stages=loLineStages(line,cfg);
    if(!stages.length)return ['작업 세트 설정'];
    return stages.flatMap((stage,index)=>cfg.stations.some(st=>st.line===line&&+st.stage===index&&st.userId)?[]:[`${loStageNumber(stages,index)} ${stage.name}`]);
  }
  function loCanStart() {
    return !!LO.data?.manage&&!LO.data.allPausedAt&&!LO.starting&&(lopOn()||(LO.online&&LO.notifyConnected))&&navigator.onLine!==false;
  }
  async function loStartAll(btn) {   // v31.71 : 준비된 라인 모두 한 번에 시작
    const list=[...(LO.data?.prepared||[])].sort((a,b)=>(+a.request.rank||0)-(+b.request.rank||0));
    if(!list.length)return toast('준비된 작업이 없습니다',true);
    if(!loCanStart())return toast('실시간 연결 후 시작할 수 있습니다. 잠시 뒤 다시 눌러 주세요.',true);
    if(btn)btn.disabled=true;LO.starting='all';loStatus();
    let ok=0;
    try{for(const p of list){await loCall('startPrepared',{batchId:p.id});ok++;}toast(`${ok}개 라인 작업을 시작했습니다`);}
    catch(e){toast(e.message,true);}
    finally{LO.starting=null;loStatus();await loRefresh(LO.epoch,true);if(btn)btn.disabled=false;}
  }
  async function loStartPrepared(id) {
    if(!loCanStart())return;
    const mo=loMonAutoOpen();if(mo)toast(`모니터 창 ${mo}개를 같이 열었습니다 · 각 모니터를 한 번씩 클릭하면 전체화면`);
    LO.starting=id;loStatus();
    const token=S.token;
    try{
      await loCall('startPrepared',{batchId:id});
      if(S.token!==token)return;
      await loRefresh(LO.epoch,true);
      toast('작업을 시작했습니다. 첫 공정에 전달했습니다.');
    }catch(error){if(S.token===token)toast(error.message,true);}
    finally{if(S.token===token&&LO.starting===id){LO.starting=null;loStatus();}}
  }
  async function loToggleAll(button) {
    if(!LO.data?.manage||!LO.online||button.disabled)return;
    const resume=!!LO.data.allPausedAt;
    button.disabled=true;
    try{
      const result=await loCall(resume?'resumeAll':'pauseAll');
      await loRefresh(LO.epoch,true);
      if(result.idle)return toast('진행 중인 배치가 없습니다.');
      toast(resume?'라인 A·B 작업을 재개했습니다.':'라인 A·B를 모두 멈췄습니다.');
    }catch(error){toast(error.message,true);}
    finally{button.disabled=false;}
  }
  function loAllButton(r) {
    if(!r.manage||!r.batches.some(b=>b.final<b.q&&(r.allPausedAt?b.paused_by_all:!b.paused_at)))return '';
    return '<button type="button" data-lo-toggle-all>'+ (r.allPausedAt?'전체 재개':'전체 멈춤') +'</button>';
  }
  function loStartButton(plan) {
    return '<button type="button" class="primary" data-lo-start-prepared="'+esc(plan.id)+'" '+(loCanStart()?'':'disabled')+'>시작</button>';
  }
  function loBindControls(root) {
    $$('[data-lo-start-prepared]',root).forEach(button=>button.onclick=()=>loStartPrepared(button.dataset.loStartPrepared));
    $$('[data-lo-toggle-all]',root).forEach(button=>button.onclick=()=>loToggleAll(button));
  }
  function loFollowTerminal(r) {
    const seat=r.stations.find(st=>st.id===r.terminalStation);
    if(!seat||!seat.canComplete)return;
    const batch=r.batches.find(b=>b.id===seat.current?.batchId)||r.batches.find(b=>b.line===seat.line&&b.final<b.q);
    if(!batch||batch.id===LO.autoWorkBatch)return;
    LO.autoWorkBatch=batch.id;
    if(!LO.seat)loOpen(seat.id,'work',false);
  }
  function loStageSeats(line,stage,stations=LO.data?.stations||[]) {
    return stations.filter(st=>st.line===line&&+st.stage===stage).sort((a,b)=>a.id.localeCompare(b.id,'ko',{numeric:true}));
  }
  function loSeatLabel(st,stations,stages=loLineStages(st.line)) {
    const seats=loStageSeats(st.line,+st.stage,stations),number=loStageNumber(stages,+st.stage);
    if(seats.length<=1)return number;
    const order=seats.findIndex(x=>x.id===st.id)+1;
    return number.includes('-')?`${number} · 자리 ${order}`:`${number}-${order}`;
  }
  function loSeatTitle(st,name) {
    return `${name||'공정'} ${loSeatLabel(st)}`;
  }
  function loOpenStage(line,stage) {
    const seats=loStageSeats(line,stage);
    if(seats.length===1)return loOpen(seats[0].id,'view');
    if(!seats.length)return;
    const name=loLineStages(line)[stage]?.name;
    modal(`<h3>${esc(loLineName(line))} · ${esc(name||'공정')} 조회 화면</h3><div class="lo-source-list">${seats.map(st=>`<button type="button" data-lo-choose-seat="${esc(st.id)}">${esc(loSeatTitle(st,name))} · ${esc(st.assignedName||'미배정')} (${esc(st.id)})</button>`).join('')}</div><div class="acts"><button data-c>닫기</button></div>`,(bg,close)=>{
      $('[data-c]',bg).onclick=close;
      $$('[data-lo-choose-seat]',bg).forEach(button=>button.onclick=()=>{close();loOpen(button.dataset.loChooseSeat,'view');});
    });
  }
  function loTerminalSettings(onUpdated,lineId,expectedStation) {
    const r=LO.data;
    if(!r?.admin)return;
    const choices=r.cfg.lines.filter(line=>!lineId||line.id===lineId).flatMap(line=>r.stations.filter(st=>st.line===line.id&&(!expectedStation||st.id===expectedStation)).map(st=>{
      const group=r.cfg.sets.find(set=>set.id===line.setId)?.stages[st.stage];
      return `<option value="${esc(st.id)}" ${st.id===r.terminalStation?'selected':''}>${esc(loLineName(line.id))} · ${esc(loSeatLabel(st))} ${esc(group?.name||'공정')} · ${esc(st.assignedName||'미배정')} (${esc(st.id)})</option>`;
    })).join('');
    modal(`<h3>이 PC 작업대 지정</h3><p>공용 PC의 스위치는 지정한 자리에서 사용합니다. 실적은 자리의 현재 담당자에게 집계되고, 로그인 계정도 기록됩니다. 같은 자리를 새 PC에 지정하면 기존 PC 지정은 해제됩니다.</p><label>완료 처리할 자리<select id="loTerminalChoice"><option value="">선택하세요</option>${choices}</select></label><div class="acts">${loTerminalToken()?'<button id="loTerminalClear">이 PC 지정 해제</button>':''}<button data-c>닫기</button><button id="loTerminalSave" class="primary" ${choices?'':'disabled'}>이 PC에 지정</button></div>`,(bg,close)=>{
      const save=$('#loTerminalSave',bg),clear=$('#loTerminalClear',bg);
      $('[data-c]',bg).onclick=close;
      async function update(station){
        if(bg._lock)return;
        bg._lock=true;save.disabled=true;if(clear)clear.disabled=true;
        try{
          if(station){
            const result=await loCall('terminalBind',{station});
            localStorage.setItem('lineTerminalToken',result.terminalToken);
          }else{
            await loCall('terminalUnbind');
            localStorage.removeItem('lineTerminalToken');
          }
          bg._lock=false;close();
          await loRefresh(LO.epoch,true);
          onUpdated?.();
          toast(station?'이 PC의 작업대를 지정했습니다.':'이 PC의 작업대 지정을 해제했습니다.');
        }catch(error){toast(error.message,true);}
        finally{bg._lock=false;save.disabled=!choices;if(clear)clear.disabled=false;}
      }
      save.onclick=()=>{const station=$('#loTerminalChoice',bg).value;if(station)update(station);else toast('이 PC에서 완료 처리할 자리를 선택하세요.',true);};
      if(clear)clear.onclick=()=>update('');
    });
  }
  function loStageCard(line,stage,index,focus) {
    const seats=loStageSeats(line,index),count=focus?.counts?.[index];
    const title=`<strong>${esc(loStageNumber(loLineStages(line),index))} · ${esc(stage.name)}</strong>`;
    const tally=`<div class="lo-stage-tally"><span>완료<b>${count?.done??0}</b></span><span>대기<b>${count?.waiting??0}</b></span></div>`;
    const owner=st=>`<span class="lo-stage-owner">${esc(st.assignedName||'미배정')} · ${esc(st.id)}</span>`;
    const card=seats.length===1?`<button type="button" class="lo-stage-card" data-lo-seat="${esc(seats[0].id)}">${title}${owner(seats[0])}${tally}</button>`
      :`<div class="lo-stage-card">${title}${tally}${seats.map(st=>`<button type="button" data-lo-seat="${esc(st.id)}">${owner(st)}</button>`).join('')||'<small>자리 미설정</small>'}</div>`;
    return `<div class="lo-stage lo-stage-tint" style="--lo-stage-hue:${loStageHue(stage.name)}">${card}</div>`;
  }
  function loBatchProgress(batch,expanded) {
    const counts=batch.counts||[];
    const render=(c,i)=>`<span class="lo-batch-chip"><span>${esc(batch.set_data.stages[i]?.name||'공정 '+(i+1))}</span><b>${esc(c.done)} / ${esc(c.waiting)}</b></span>`;
    const active=counts.flatMap((c,i)=>+c.done||+c.waiting?[render(c,i)]:[]);
    const idle=counts.flatMap((c,i)=>+c.done||+c.waiting?[]:[render(c,i)]);
    return `${active.length?`<div class="lo-batch-chips">${active.join('')}</div>`:'<span class="muted">진행 수량 없음</span>'}${idle.length?`<details class="lo-batch-all" data-lo-progress="${esc(batch.id)}" ${expanded?'open':''}><summary>미진행 공정 ${idle.length}개</summary><div class="lo-batch-chips">${idle.join('')}</div></details>`:''}`;
  }
  function loBoardLines(lines,batches,openIdle,previews,selected) {
    const panels=lines.map(line=>{
      const stages=loLineStages(line.id),name=esc(loLineName(line.id));
      const batch=batches.filter(b=>b.line===line.id);
      const plan=loSum(batch,'q'),done=loSum(batch,'final'),remaining=plan-done;
      const ready=previews.find(p=>p.line===line.id);
      const focus=selected?.line===line.id?selected:batch.find(x=>x.final<x.q)||ready;
      const progress=`계획 ${plan} · 최종 완료 ${done} · 미완료 ${remaining}`;
      const cards=`<div class="lo-stages">${stages.map((stage,i)=>loStageCard(line.id,stage,i,focus)).join('')}</div>`;
      return {running:remaining>0||!!ready,html:remaining>0||ready
        ?`<section class="lo-line"><h2>${name} <small>${remaining?progress:'준비 완료 · 시작 대기 '+ready.q+'대'}</small></h2>${cards}</section>`
        :`<details class="lo-line lo-line-idle" data-lo-idle="${esc(line.id)}" ${openIdle.has(line.id)?'open':''}><summary><b>${name}</b> ${plan?progress:'배치 없음'} · 작업대 보기</summary>${cards}</details>`};
    });
    const running=panels.filter(panel=>panel.running),idle=panels.filter(panel=>!panel.running);
    return `<div class="lo-lines${running.length>1?' lo-lines-pair':''}">${[...running,...idle].map(panel=>panel.html).join('')}</div>`;
  }
  function loBatchTools(r,b) {
    const id=esc(b.id);
    const detail=r.monitor?`<button type="button" class="lo-monitor-open" data-lo-monitor="${id}">상세 현황</button>`:'';
    const more=r.manage?`<button type="button" data-lo-more="${id}" aria-label="배치 도구 더 보기">⋯</button><div class="lo-batch-more" popover id="lo-more-${id}">
      <button type="button" data-lo-meta="${id}">사양·시리얼 확인</button>
      ${b.canOrder?`<button type="button" data-lo-order="${id}">순서 변경</button>`:''}
      ${b.sourceChanged?`<button type="button" data-lo-ack="${id}">기존 배치 유지 확인</button>`:''}
      ${loPauseButton(b)}
      ${b.canCancel?`<button type="button" data-lo-cancel="${id}">작업 취소</button>`:''}
      ${b.canDelete?`<button type="button" class="danger" data-lo-delete="${id}">작업 삭제</button>`:''}</div>`:'';
    return `<div class="lo-batch-actions">${detail}${more}</div>`;
  }
  function loBatchPopover(button) {
    const pop=document.getElementById('lo-more-'+button.dataset.loMore);
    if(pop.matches(':popover-open')){pop.hidePopover();return;}
    pop.showPopover();const rect=button.getBoundingClientRect();
    pop.style.left=Math.max(8,rect.right-pop.offsetWidth)+'px';
    pop.style.top=(rect.bottom+pop.offsetHeight+8<innerHeight?rect.bottom+5:Math.max(8,rect.top-pop.offsetHeight-5))+'px';
  }
  async function loViewBatchSerials(id) {
    try{
      const data=await loCall('batchSerials',{batchId:id});
      const parts=(data.meta?.specs||[]).map(p=>`<li>${esc(p.kind)} · ${esc(p.name)} · ${esc(p.code||'—')}</li>`).join('');
      const serials=data.serials||[];
      const counts=new Map();
      serials.forEach(sn=>counts.set(sn,(counts.get(sn)||0)+1));
      const list=serials.map(sn=>'<li>'+esc(sn)+(counts.get(sn)>1?' <small>· 목록 내 중복</small>':'')+'</li>').join('');
      modal(`<h3>사양·시리얼 확인</h3><p>${esc(data.no||'')} · ${esc(data.model||'')}</p><h4>부품 사양</h4><ul>${parts||'<li>사양 없음</li>'}</ul><details class="lo-reference-serials"><summary>${data.reference?'원본 참고 시리얼':'배정 시리얼'} · ${serials.length}개</summary>${data.registeredAt?`<p>원본 등록 ${esc(loStamp(data.registeredAt))} · ${esc(data.registeredBy||'—')}</p>`:''}<ol>${list||'<li>시리얼 없음</li>'}</ol></details><div class="acts"><button data-c>닫기</button></div>`,(bg,close)=>{$('[data-c]',bg).onclick=close;},'wide');
    }catch(error){toast(error.message,true);}
  }
  function loCentralManagerAllowed(r) {
    return r?.admin===true&&S.me?.role==='관리자'&&!S.pv&&!S.mpv&&!isRO();
  }
  function loCentralManager() {
    if(!loCentralManagerAllowed(LO.data))return;
    modal(`<h3>중앙 실행기 관리</h3>
      <p><b>Windows 운영용 중앙 실행기 v1.0.0</b></p>
      <p>메인 PC에서 모니터와 Arduino 버튼을 운영 작업대에 배정하세요. 설치할 때 Windows 로그인 시 자동 시작을 선택할 수 있습니다.</p>
      <p>작업대 등록과 화면 배치 후 Arduino 입력을 켜면 기존 라인생산 완료 절차에 따라 운영 실적에 기록됩니다.</p>
      <div class="acts"><button type="button" data-c>닫기</button><a id="loCentralSetupDownload" style="display:inline-flex;align-items:center;padding:7px 13px;border-radius:8px;background:var(--blue);color:#fff;font-weight:700;text-decoration:none" href="downloads/PCAssemblyLine-Setup-v1.0.0.zip" download>Windows 운영용 다운로드</a></div>`,(bg,close)=>{
      $('[data-c]',bg).onclick=close;
    });
  }
  // v31.15 : 상황판 버튼 연결 — 아두이노(LINE1~LINE8 · 9600)를 Edge/크롬이 직접 읽어 N번 자리 완료 (중앙 실행기 없이)
  const HUB = { port: null, reader: null, on: false, stop: false, last: {}, q: [], busy: false, log: [], test: true, cnt: {}, raw: [] };
  try { HUB.test = localStorage.getItem('loHubTest') !== '0'; } catch (e) { }   // v31.61 : 테스트/운영 모드도 이 PC에 기억
  const hubOk = () => !!(navigator.serial && window.isSecureContext);
  // v31.62 : 모니터 연동 — 연결된 모니터를 읽어 모니터마다 자리 작업 화면 창을 띄움 (이 PC에 배정 저장)
  const LO_MON={wins:{}};
  function loMonMap(){try{return JSON.parse(localStorage.getItem('loMonMap')||'{}')||{};}catch(e){return {};}}
  function loMonSwGet(){try{return JSON.parse(localStorage.getItem('loMonSw')||'{}')||{};}catch(e){return {};}}   // v32.62 : 모니터(줄) → 스위치 번호 (자리가 없어도 기억)
  function loMonStations(r){const ord=(r?.cfg?.lines||[]).map(l=>l.id);return [...(r?.stations||[])].sort((a,b)=>(ord.indexOf(a.line)-ord.indexOf(b.line))||(+a.stage-+b.stage)||String(a.id).localeCompare(String(b.id)));}
  function loMonBlocked(){   // v31.66 : 팝업 차단 안내 (토스트 대신 창으로)
    modal(`<h3>⚠ 브라우저가 창을 막았습니다</h3><p>모니터마다 창을 띄우려면 이 사이트의 <b>팝업</b>을 한 번 허용해야 합니다.</p>
      <ol style="line-height:1.9;padding-left:20px"><li>주소창 <b>왼쪽 아이콘</b>(자물쇠 또는 조절 모양)을 누릅니다.</li><li><b>사이트 설정</b>을 누릅니다.</li><li><b>팝업 및 리디렉션 → 허용</b>, <b>창 관리 → 허용</b>으로 바꿉니다.</li><li>이 화면으로 돌아와 <b>F5(새로고침)</b> 후 다시 [모니터 맞추기]를 누릅니다.</li></ol>
      <p class="muted">주소창 오른쪽에 팝업 차단 표시가 보이면 눌러서 <b>항상 허용</b>을 골라도 됩니다.</p><div class="acts"><button class="primary" data-c>확인</button></div>`,(bg,close)=>{$('[data-c]',bg).onclick=close;});
  }
  function loMonSaveRects(screens){try{const o={};screens.forEach((s,i)=>{o[i+1]=[s.availLeft,s.availTop,s.availWidth,s.availHeight];});localStorage.setItem('loMonRects',JSON.stringify(o));}catch(e){}}
  function loMonAutoOpen(){   // v31.68 : 상황판 PC에서 [시작]을 누를 때, 닫혀 있는 모니터 창을 같이 엶 (클릭 순간에 바로 호출해야 함)
    if(loMonSeat||isPhone())return 0;
    let map={},rects={};try{map=JSON.parse(localStorage.getItem('loMonMap')||'{}')||{};rects=JSON.parse(localStorage.getItem('loMonRects')||'{}')||{};}catch(e){return 0;}
    let opened=0;
    Object.entries(map).forEach(([n,seat])=>{
      const rc=rects[n];if(!seat||!rc)return;
      const old=LO_MON.wins[n];if(old&&!old.closed)return;
      let w=null;try{w=window.open('','loMon'+n,`popup=yes,left=${rc[0]},top=${rc[1]},width=${rc[2]},height=${rc[3]}`);}catch(e){}
      if(!w)return;LO_MON.wins[n]=w;
      let blank=true;try{blank=!w.location.href||w.location.href==='about:blank';}catch(e){blank=false;}
      if(blank){loMonOpenOne({availLeft:rc[0],availTop:rc[1],availWidth:rc[2],availHeight:rc[3]},seat,+n);opened++;}
    });
    // v32.70 : 자리가 없는 모니터(작업 안 함)도 '전체 열기'에서 같이 엶 — 이 PC(주 모니터)는 제외
    let sw={};try{sw=JSON.parse(localStorage.getItem('loMonSw')||'{}')||{};}catch(e){}
    Object.entries(rects).forEach(([n,rc])=>{
      if(map[n]||!rc)return;
      const cx=(window.screenX||0)+(window.outerWidth||0)/2,cy=(window.screenY||0)+(window.outerHeight||0)/2;
      if(cx>=rc[0]&&cx<rc[0]+rc[2]&&cy>=rc[1]&&cy<rc[1]+rc[3])return;
      const old=LO_MON.wins[n];if(old&&!old.closed)return;
      if(loMonIdle({availLeft:rc[0],availTop:rc[1],availWidth:rc[2],availHeight:rc[3]},+n,sw[n]))opened++;
    });
    return opened;
  }
  function loMonOpenOne(s,seat,n){
    const hmN=(()=>{try{const hm=hubMap(LO.data);return +Object.keys(hm).find(k=>hm[k]===seat)||n;}catch(e){return n;}})();   // v32.58 : 모니터 번호 = 그 자리의 스위치 번호 (윈도우 모니터 순서가 아니라 표지 번호로 표시)
    const url=location.origin+location.pathname+'#loMon='+encodeURIComponent(seat)+'&loMonN='+hmN+'&x='+s.availLeft+'&y='+s.availTop+'&w='+s.availWidth+'&h='+s.availHeight;
    const old=LO_MON.wins[n];let w=null;
    if(old&&!old.closed){try{old.location.replace(url);w=old;}catch(e){w=null;}}   // v31.65 : 이미 열린 창은 주소만 바꿈 (팝업 차단 안 걸림)
    if(!w)w=window.open(url,'loMon'+n,`popup=yes,left=${s.availLeft},top=${s.availTop},width=${s.availWidth},height=${s.availHeight}`);
    if(w){LO_MON.wins[n]=w;try{w.moveTo(s.availLeft,s.availTop);w.resizeTo(s.availWidth,s.availHeight);}catch(e){}}
    return !!w;
  }
  function loMonIdle(s,n,d){   // v32.61 : 자리가 없는 모니터 — "작업 안 함" 대기 화면 (앱을 불러오지 않는 정적 창)
    let w=null;try{w=window.open('about:blank','loMon'+n,`popup=yes,left=${s.availLeft},top=${s.availTop},width=${s.availWidth},height=${s.availHeight}`);}catch(e){}
    if(!w)return false;LO_MON.wins[n]=w;
    try{w.moveTo(s.availLeft,s.availTop);w.resizeTo(s.availWidth,s.availHeight);}catch(e){}
    try{w.document.open();w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>작업없음 ${n} · 모니터 ${d||n}</title></head><body style="margin:0;background:#1c2430;color:#dbe4ee;height:100vh;display:flex;flex-direction:column;font-family:system-ui,'Malgun Gothic',sans-serif;cursor:pointer;overflow:hidden"><div style="display:flex;justify-content:space-between;align-items:center;background:#2a3646;padding:2.2vh 3.5vw"><div style="font-size:9vh;font-weight:800;letter-spacing:.02em">조립팀 라인 생산</div><div style="font-size:9vh;font-weight:800;color:#9fc3e8">${d||n}번 모니터</div></div><div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center"><svg viewBox="0 0 100 100" style="height:38vh;width:38vh" fill="none" stroke="#9fb3c8" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><rect x="12" y="18" width="76" height="50" rx="5"/><path d="M38 84H62M50 68V84"/><path d="M38 43H62"/></svg><div style="font-size:17vh;font-weight:800;line-height:1.05;margin-top:1vh">작업 없음</div><div style="font-size:5vh;margin-top:2.5vh;color:#8fa3b8">이 자리는 오늘 작업이 없습니다</div></div><script>function af(){try{if(document.fullscreenElement)return;var p=window.getScreenDetails?window.getScreenDetails().then(function(sd){return {screen:sd.currentScreen};}).catch(function(){return {};}):Promise.resolve({});p.then(function(o){return document.documentElement.requestFullscreen(o);}).catch(function(){});}catch(e){}}setTimeout(af,900);setTimeout(af,2600);function f(){if(!document.fullscreenElement&&document.documentElement.requestFullscreen)document.documentElement.requestFullscreen().catch(function(){});document.removeEventListener('pointerdown',f);document.removeEventListener('keydown',f);}document.addEventListener('pointerdown',f);document.addEventListener('keydown',f);<\/script></body></html>`);w.document.close();}catch(e){}
    return true;
  }
  // v31.64 : 모니터 맞추기 — 모니터마다 창을 띄우고, 차례로 "이 모니터 앞 스위치 누르기"(또는 자리 클릭)로 실제 자리를 맞춤
  function loMonCalibrate(screens,sts,map0){
    const r=LO.data,hm=hubMap(r),res={},wins=[],sw={};let cur=0;{const g=loMonSwGet();screens.forEach((x,j)=>{if(g[j+1])sw[j]=+g[j+1];});}
    const seatTxt=id=>{const st=sts.find(x=>x.id===id);return st?`${loLineName(st.line)} ${+st.stage+1}공정 ${loLineStages(st.line)[st.stage]?.name||''} · ${st.assignedName||'담당 없음'}`:id;};
    const css='body{margin:0;font-family:system-ui,sans-serif;background:#0f172a;color:#e2e8f0;height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}'+
      '.n{font-size:160px;font-weight:900;line-height:1}.m{font-size:34px;font-weight:800;margin:18px 30px}.s{font-size:20px;color:#94a3b8}.g{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;margin:26px 40px 0}'+
      'button{font-size:20px;font-weight:700;padding:12px 18px;border-radius:12px;border:2px solid #475569;background:#1e293b;color:#e2e8f0;cursor:pointer}button.on{border-color:#22c55e;background:#14532d}.x{margin-top:22px;font-size:16px;background:none;border:1px solid #475569}'+
      'body.cur{background:#713f12}body.cur .m{color:#fde047}body.ok{background:#14532d}.w{font-size:88px;font-weight:900;color:#dcfce7;margin:6px 30px 0;line-height:1.1}.ok .n{color:#86efac}.ok .m{font-size:30px;color:#bbf7d0}';
    const paint=i=>{const w=wins[i];if(!w||w.closed)return;const d=w.document,b=d.body;if(!b)return;
      const done=res[i]!==undefined;b.className=done?'ok':i===cur?'cur':'';
      const swn=sw[i]||(id=>+Object.keys(hm).find(k=>hm[k]===id)||0)(res[i]);
      b.innerHTML=`<div class="n">${done?(swn||(res[i]?'✓':'–')):'?'}</div>${done&&res[i]?`<div class="w">${esc(sts.find(x=>x.id===res[i])?.assignedName||'담당 없음')}</div>`:''}<div class="m">${done?(res[i]?'✓ 연동 완료 · 스위치 '+(swn||'')+'번 · '+esc(seatTxt(res[i])):(sw[i]?'✓ 스위치 '+sw[i]+'번 연결됨 · 오늘은 자리 없음 (작업 안 함)':'이 모니터는 사용 안 함')):i===cur?'지금 이 모니터 앞의 스위치를 눌러 주세요':'잠시 기다려 주세요'}</div>
        <div class="s">${i===cur&&!done?'스위치가 없으면 아래에서 이 모니터 자리를 누르세요':'자리를 바꾸려면 아래에서 누르세요'}</div>
        <div class="g">${sts.map(st=>`<button data-s="${esc(st.id)}" class="${res[i]===st.id?'on':''}">${esc(seatTxt(st.id))}</button>`).join('')}<button data-s="">사용 안 함</button></div>
        <button class="x" data-q>그만하기</button>`;
      if(done&&!d.fullscreenElement){try{const o={};const sc=w.screen;d.documentElement.requestFullscreen(o).catch(()=>{});}catch(e){}}   // v32.66 : 연동되면 그 모니터 창 전체화면 시도 (크롬이 막으면 그대로 둠)
      b.querySelectorAll('[data-s]').forEach(x=>x.onclick=()=>{const v=x.dataset.s,k=v?(+Object.keys(hm).find(k=>hm[k]===v)||0):0;if(k)sw[i]=k;else delete sw[i];pick(i,v);});
      b.querySelector('[data-q]').onclick=()=>stop(true);
    };
    const next=()=>{cur=screens.findIndex((s,i)=>res[i]===undefined);if(cur<0)return finish();wins.forEach((w,i)=>paint(i));};
    const persist=()=>{try{const o=loMonMap();screens.forEach((x,j)=>{if(res[j]!==undefined)o[j+1]=res[j]||'';else if(o[j+1]!==undefined&&!(j in res))o[j+1]=o[j+1];});localStorage.setItem('loMonMap',JSON.stringify(o));const so={};Object.keys(sw).forEach(j=>{so[+j+1]=sw[j];});localStorage.setItem('loMonSw',JSON.stringify(so));loMonSaveRects(screens);}catch(e){}};   // v32.60 : 한 칸 맞출 때마다 바로 저장 (끝까지 안 가도 유지)
    const pick=(i,seat)=>{const o0=loMonMap();if(seat)Object.keys(res).forEach(k=>{if(res[k]===seat&&+k!==i){delete res[k];o0[+k+1]='';}});Object.keys(o0).forEach(k=>{if(seat&&+k!==i+1&&o0[k]===seat&&res[+k-1]===undefined)o0[k]='';});try{localStorage.setItem('loMonMap',JSON.stringify(o0));}catch(e){}res[i]=seat;persist();next();};
    const stop=closeAll=>{LO_MON.cal=null;if(closeAll)wins.forEach(w=>{try{w.close();}catch(e){}});};
    const finish=()=>{
      const o={};screens.forEach((s,i)=>{o[i+1]=res[i]||'';});
      try{localStorage.setItem('loMonMap',JSON.stringify(o));}catch(e){}
      loMonSaveRects(screens);stop(false);
      screens.forEach((s,i)=>{if(o[i+1])loMonOpenOne(s,o[i+1],i+1);else if(!s.isPrimary)loMonIdle(s,i+1,sw[i]);else{try{wins[i].close();}catch(e){}}});
      toast('모니터 맞추기 완료 · 각 모니터에 작업 화면을 열었습니다');
    };
    for(let i=0;i<screens.length;i++){
      const s=screens[i],w=window.open('about:blank','loMon'+(i+1),`popup=yes,left=${s.availLeft},top=${s.availTop},width=${s.availWidth},height=${s.availHeight}`);
      if(!w){wins.forEach(x=>{try{x.close();}catch(e){}});return loMonBlocked();}
      try{w.moveTo(s.availLeft,s.availTop);w.resizeTo(s.availWidth,s.availHeight);}catch(e){}
      setTimeout(()=>{try{w.moveTo(s.availLeft,s.availTop);w.resizeTo(s.availWidth,s.availHeight);}catch(e){}},400);
      w.document.open();w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>모니터 ${i+1} 맞추기</title><style>${css}</style></head><body></body></html>`);w.document.close();
      wins.push(w);LO_MON.wins[i+1]=w;
    }
    LO_MON.cal=n=>{if(cur<0||!screens[cur])return;sw[cur]=n;pick(cur,hm[n]||'');};   // v32.62 : 자리가 없는 스위치도 모니터와 연결 (자리는 나중에 생기면 [화면 열기]에서 자동 연결)
    next();
  }
  // v31.67 : 모니터 창 소리 — 자기 자리에 작업이 도착하면 '시작' 소리 (스위치 번호별 A~D) · 모니터 스피커 선택
  const SND={ac:null,out:null};
  const sndVol=()=>{try{const v=localStorage.getItem('loSndVol');return v==null?0.7:Math.max(0,Math.min(1,+v));}catch(e){return 0.7;}};
  const sndMonN=()=>sessionStorage.getItem('loMonN')||'';
  async function sndInit(){
    if(!SND.ac){const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;SND.ac=new AC();SND.out=SND.ac.createGain();const lp=SND.ac.createBiquadFilter();lp.type='lowpass';lp.frequency.value=7000;SND.out.connect(lp);lp.connect(SND.ac.destination);
      const d=SND.ac.createDelay();d.delayTime.value=0.09;const fb=SND.ac.createGain();fb.gain.value=0.22;const w=SND.ac.createGain();w.gain.value=0.15;lp.connect(d);d.connect(fb);fb.connect(d);d.connect(w);w.connect(SND.ac.destination);
      let sink='';try{sink=localStorage.getItem('loMonSink'+sndMonN())||'';}catch(e){}
      if(sink&&SND.ac.setSinkId){try{await SND.ac.setSinkId(sink);}catch(e){console.warn('sink',e);}}}
    try{if(SND.ac.state!=='running')await SND.ac.resume();}catch(e){}
    return SND.ac;
  }
  function sndEnv(g,t,a,peak,dec){g.gain.setValueAtTime(0.0001,t);g.gain.linearRampToValueAtTime(peak*sndVol(),t+a);g.gain.exponentialRampToValueAtTime(0.0001,t+a+dec);}
  function sndOsc(f,t,a,peak,dec,type,glide){const ac=SND.ac,o=ac.createOscillator(),g=ac.createGain();o.type=type||'sine';o.frequency.setValueAtTime(f,t);if(glide)o.frequency.exponentialRampToValueAtTime(glide,t+dec*0.6);sndEnv(g,t,a,peak,dec);o.connect(g).connect(SND.out);o.start(t);o.stop(t+a+dec+0.05);}
  const SND_KIND={
    A:t=>{[[1319,0,0.7],[1976,0.09,0.9]].forEach(([f,d,dec])=>[[1,1],[2.76,0.18],[5.4,0.05]].forEach(([m,a])=>sndOsc(f*m,t+d,0.004,0.32*a,dec/(m>1?2.2:1))));},   // 글라스
    B:t=>{sndOsc(520,t,0.008,0.38,0.16,'sine',1040);sndOsc(780,t+0.13,0.008,0.38,0.22,'sine',1560);},   // 물방울
    C:t=>{[[659,0,0.32],[988,0.12,0.45]].forEach(([f,d,dec])=>{sndOsc(f,t+d,0.02,0.34,dec);sndOsc(f*2,t+d,0.02,0.06,dec,'triangle');});},   // 소프트 체크
    D:t=>{[1047,1319,1568].forEach((f,i)=>[[1,1],[3,0.22],[6.2,0.08]].forEach(([m,a])=>sndOsc(f*m,t+i*0.07,0.002,0.3*a,m>1?0.135:0.45)));}   // 실로폰
  };
  function sndLetter(r){   // 스위치 번호 1·5=A 2·6=B 3·7=C 4·8=D (스위치 없으면 모니터 번호)
    const m=hubMap(r);let n=+Object.keys(m).find(k=>m[k]===loMonSeat)||+sndMonN()||1;return 'ABCD'[(n-1)%4];
  }
  async function sndPlay(letter){const ac=await sndInit();if(!ac||ac.state!=='running')return;SND_KIND[letter]?.(ac.currentTime+0.02);}
  function loMonPrepBar(r){   // v31.71 : 모니터 창 — 준비된 작업이 있으면 위에 [▶ 작업 시작] (관리자 · 라인 담당자)
    let bar=document.getElementById('loMonPrep');const list=r?.manage?(r.prepared||[]):[];
    if(!list.length){bar?.remove();return;}
    if(!bar){bar=document.createElement('div');bar.id='loMonPrep';bar.className='lo-mon-prep';document.body.appendChild(bar);}
    bar.innerHTML=`<span><b>준비됨</b> ${list.map(p=>esc(loLineName(p.line)+' · '+p.label+' · '+p.request.q+'대')).join('<br>')}</span><button type="button" ${loCanStart()?'':'disabled'}>▶ 작업 시작</button>`;
    bar.querySelector('button').onclick=e=>loStartAll(e.currentTarget);
  }
  // v31.90 : 안내 음성 (전체 멈춤 / 재개) — 모니터마다 정한 스피커로, 효과(울림) 없이 또렷하게
  const SND_VOICE={pause:'sounds/lo_pause.mp3',resume:'sounds/lo_resume.mp3'};
  async function sndVoice(name){
    const ac=await sndInit();if(!ac||ac.state!=='running'||!SND_VOICE[name])return;
    SND.buf=SND.buf||{};
    try{if(!SND.buf[name]){const res=await fetch(SND_VOICE[name]+'?v=2');SND.buf[name]=await ac.decodeAudioData(await res.arrayBuffer());}
      const src=ac.createBufferSource(),g=ac.createGain();src.buffer=SND.buf[name];g.gain.value=Math.min(1,sndVol()*1.25);src.connect(g).connect(ac.destination);src.start(ac.currentTime+0.05);}catch(e){console.warn('voice',e);}
  }
  function sndCheck(r){   // 자기 자리에 새 작업(본체)이 도착하면 시작 소리 · 관리자가 전체 멈춤/재개하면 안내 음성
    const st=r?.stations?.find(x=>x.id===loMonSeat),c=st?.current,k=c&&!c.pausedAt?`${c.batchId}:${c.seq}:${c.stage}`:'';
    const all=r?.allPausedAt?'p':'r';
    if(LO.sndAll!==undefined&&all!==LO.sndAll)sndVoice(all==='p'?'pause':'resume');
    LO.sndAll=all;
    if(LO.sndKey!==undefined&&k&&k!==LO.sndKey&&all!=='p')sndPlay(sndLetter(r));
    LO.sndKey=k;
  }
  async function sndSettings(){
    const r=LO.data;let outs=[],err='';
    try{if(navigator.mediaDevices?.getUserMedia){const s=await navigator.mediaDevices.getUserMedia({audio:true});s.getTracks().forEach(t=>t.stop());}}catch(e){err='마이크 권한을 허용해야 스피커 이름을 읽을 수 있습니다 (녹음은 하지 않습니다).';}
    try{outs=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='audiooutput');}catch(e){}
    let cur='';try{cur=localStorage.getItem('loMonSink'+sndMonN())||'';}catch(e){}
    const can=!!(window.AudioContext&&AudioContext.prototype.setSinkId);
    modal(`<h3>🔊 모니터 ${esc(sndMonN())} 소리</h3><p class="muted">이 자리에 작업이 도착하면 <b>시작 ${sndLetter(r)}</b> 소리가 납니다.</p>
      ${can?`<label>스피커<select id="sndOut"><option value="">윈도우 기본 스피커</option>${outs.filter(d=>d.deviceId&&d.deviceId!=='default').map(d=>`<option value="${esc(d.deviceId)}" ${d.deviceId===cur?'selected':''}>${esc(d.label||'스피커')}</option>`).join('')}</select></label>`:'<p class="lo-error">이 브라우저는 스피커 선택을 지원하지 않아 기본 스피커로 나옵니다.</p>'}
      ${err?`<p class="lo-error">${esc(err)}</p>`:''}
      <label>음량 (모든 모니터 공통)<input type="range" id="sndVol" min="0" max="100" step="5" value="${Math.round(sndVol()*100)}"></label>
      <div class="acts" style="justify-content:flex-start"><button data-vp>🔈 '멈춤' 안내 듣기</button><button data-vr>🔈 '재개' 안내 듣기</button></div>
      <div class="acts"><button data-c>닫기</button><button data-t>소리 테스트</button><button class="primary" data-s>저장</button></div>`,(bg,close)=>{
      $('[data-c]',bg).onclick=close;
      const apply=async()=>{const id=$('#sndOut',bg)?.value||'';try{localStorage.setItem('loMonSink'+sndMonN(),id);localStorage.setItem('loSndVol',String(+$('#sndVol',bg).value/100));}catch(e){}
        const ac=await sndInit();if(ac?.setSinkId){try{await ac.setSinkId(id);}catch(e){toast('스피커를 바꾸지 못했습니다: '+e.message,true);}}};
      $('[data-t]',bg).onclick=async()=>{await apply();sndPlay(sndLetter(r));};
      $('[data-vp]',bg).onclick=async()=>{await apply();sndVoice('pause');};$('[data-vr]',bg).onclick=async()=>{await apply();sndVoice('resume');};
      $('[data-s]',bg).onclick=async()=>{await apply();close();toast('소리 설정을 저장했습니다 (이 모니터)');};
    });
  }
  async function loMonitors(){
    const r=LO.data;if(!r?.manage)return;
    if(!('getScreenDetails' in window))return toast('이 브라우저는 여러 모니터 창 배치를 지원하지 않습니다. 크롬 또는 엣지 최신 버전을 사용하세요.',true);
    let sd;
    try{sd=await window.getScreenDetails();}catch(e){return toast('[창 관리] 권한을 허용해야 모니터를 읽을 수 있습니다. 주소창 왼쪽 자물쇠 → 사이트 설정 → 창 관리 → 허용',true);}
    const screens=[...sd.screens].sort((a,b)=>(a.top-b.top)||(a.left-b.left));
    const sts=loMonStations(r),map=loMonMap();
    const hmI=hubMap(r),swMap=loMonSwGet(),swNo=id=>+Object.keys(hmI).find(k=>hmI[k]===id)||0;   // v32.59 : 자리 이름 앞에 스위치(표지) 번호
    const seatName=st=>`${swNo(st.id)?swNo(st.id)+'번 · ':''}${st.id} · ${loLineLabel(st.line)} ${+st.stage+1}공정${st.assignedName?' · '+st.assignedName:''}`;
    const opts=cur=>'<option value="">사용 안 함</option>'+sts.map(st=>`<option value="${esc(st.id)}" ${st.id===cur?'selected':''}>${esc(seatName(st))}</option>`).join('');
    modal(`<h3>🖥 모니터 연동</h3>
      <div class="lo-mon-easy"><b>처음이거나 화면이 엉뚱한 모니터에 뜨면</b> → <button type="button" class="primary" data-mc>🎯 모니터 맞추기</button>
        <ol><li>모든 모니터에 큰 번호가 뜨고, <b>노란 화면</b>이 차례로 넘어갑니다.</li><li>노란 화면이 된 모니터 앞의 <b>스위치를 누르세요</b>. <small>스위치가 없으면 그 모니터에서 자리를 마우스로 클릭</small></li><li>모두 끝나면 자동으로 작업 화면이 열리고, 다음부터는 <b>[화면 열기]</b> 한 번이면 됩니다.</li></ol></div>
      <details class="lo-mon-manual" open><summary>직접 고르기 (모니터 ${screens.length}대)</summary>
      <div style="margin:8px 0"><button type="button" class="primary" data-mid>🔢 모니터 번호 보기</button> <small>누르면 모든 모니터에 5초간 큰 번호가 뜹니다. 모니터에 뜬 번호가 아래 같은 번호 줄입니다 → 그 모니터의 표지 번호에 맞는 자리를 고르세요</small></div>
      <div class="lo-mon-list">${screens.map((s,i)=>`<label class="lo-mon-row"><span class="lo-mon-no">${i+1}</span><span class="lo-mon-info">${s.isPrimary?'<b>주 모니터</b> · ':''}${esc(s.label||'모니터')}<small>위치 ${s.left}, ${s.top} · ${s.width}×${s.height}</small></span><select data-lo-mon="${i+1}">${opts((map[i+1]||(swMap[i+1]&&hmI[swMap[i+1]])||map[i+1])??(s===sd.currentScreen?'':(sts[i-(screens.indexOf(sd.currentScreen)>=0&&screens.indexOf(sd.currentScreen)<i?1:0)]?.id||'')))}</select></label>`).join('')}</div></details>
      <details class="lo-mon-manual"><summary>🔊 모니터 내장 스피커 맞추기</summary>
      <div style="margin:8px 0"><button type="button" class="primary" data-sndload>🔊 스피커 불러오기</button> <small>누르면 모니터마다 [🔈 테스트] 소리가 나는 스피커를 고를 수 있습니다. 한 번 저장하면 이 PC에 남습니다 (소리 종류 A~D는 스위치 번호로 자동)</small></div>
      <div id="loSndList" class="lo-mon-list"></div></details>
      <p id="loMonMsg" class="lo-error" role="status"></p>
      <div class="acts"><button data-c style="margin-right:auto">닫기</button><button data-mx>열린 창 모두 닫기</button><button data-ms>배정 저장</button><button class="primary" data-mo>화면 열기</button></div>`,(bg,close)=>{
      $('[data-c]',bg).onclick=close;
      $('[data-sndload]',bg).onclick=async()=>{   // v32.71 : 모니터별 내장 스피커 선택을 연동 창 한 곳에서
        let err='',outs=[];
        try{const st=await navigator.mediaDevices.getUserMedia({audio:true});st.getTracks().forEach(t=>t.stop());}catch(e){err='마이크 권한을 허용해야 스피커 이름이 보입니다 (녹음은 하지 않습니다).';}
        try{outs=(await navigator.mediaDevices.enumerateDevices()).filter(x=>x.kind==='audiooutput'&&x.deviceId&&x.deviceId!=='default'&&x.deviceId!=='communications');}catch(e){}
        const can=!!(window.AudioContext&&AudioContext.prototype.setSinkId);
        const list=$('#loSndList',bg);
        if(!can||!outs.length){list.innerHTML=`<p class="lo-error">${esc(err||(can?'스피커를 찾지 못했습니다.':'이 브라우저는 스피커 선택을 지원하지 않습니다 (크롬·엣지 최신 버전).'))}</p>`;return;}
        const keyOf=i=>swMap[i+1]||(map[i+1]&&swNo(map[i+1]))||i+1;
        const guess=s=>{const l=String(s.label||'').trim().toLowerCase();if(!l||l.length<3)return '';return outs.find(o=>String(o.label||'').toLowerCase().includes(l))?.deviceId||'';};
        list.innerHTML=(err?`<p class="lo-error">${esc(err)}</p>`:'')+screens.map((s,i)=>{
          if(s.isPrimary||s===sd.currentScreen)return '';
          const k=keyOf(i);let cur='';try{cur=localStorage.getItem('loMonSink'+k)||'';}catch(e){}
          const sel=cur||guess(s);
          return `<label class="lo-mon-row"><span class="lo-mon-no">${k}</span><span class="lo-mon-info">모니터 ${k}번 스피커</span><select data-snd="${k}"><option value="">윈도우 기본 스피커</option>${outs.map(o=>`<option value="${esc(o.deviceId)}" ${o.deviceId===sel?'selected':''}>${esc(o.label||'스피커')}</option>`).join('')}</select><button type="button" data-sndt="${k}">🔈 테스트</button></label>`;}).join('')+'<div class="acts"><button type="button" class="primary" data-sndsave>스피커 저장</button></div>';
        $$('[data-sndt]',list).forEach(b=>b.onclick=async()=>{
          const id=$(`[data-snd="${b.dataset.sndt}"]`,list).value;
          try{const ac=new (window.AudioContext||window.webkitAudioContext)();if(ac.setSinkId)await ac.setSinkId(id);await ac.resume();
            [[880,0],[1320,0.18]].forEach(([f,d])=>{const o=ac.createOscillator(),g=ac.createGain();o.frequency.value=f;g.gain.setValueAtTime(0.0001,ac.currentTime+d);g.gain.linearRampToValueAtTime(0.4*sndVol(),ac.currentTime+d+0.01);g.gain.exponentialRampToValueAtTime(0.0001,ac.currentTime+d+0.5);o.connect(g).connect(ac.destination);o.start(ac.currentTime+d);o.stop(ac.currentTime+d+0.55);});
            setTimeout(()=>ac.close().catch(()=>{}),1500);}catch(e){toast('소리를 내지 못했습니다: '+e.message,true);}
        });
        $('[data-sndsave]',list).onclick=()=>{$$('[data-snd]',list).forEach(x=>{try{localStorage.setItem('loMonSink'+x.dataset.snd,x.value);}catch(e){}});toast('모니터별 스피커를 저장했습니다 (이 PC) · 모니터 창을 다시 열면 적용됩니다');};
      };
      const collect=()=>{const o={};$$('[data-lo-mon]',bg).forEach(x=>{o[x.dataset.loMon]=x.value;});try{localStorage.setItem('loMonMap',JSON.stringify(o));}catch(e){}loMonSaveRects(screens);return o;};
      $('[data-mid]',bg).onclick=()=>{   // v32.59 : 모든 모니터에 윈도우 모니터 번호를 크게 5초간 표시
        const ws=[];
        screens.forEach((s,i)=>{let w=null;try{w=window.open('about:blank','loMonId'+(i+1),`popup=yes,left=${s.availLeft},top=${s.availTop},width=${s.availWidth},height=${s.availHeight}`);}catch(e){}
          if(!w)return;ws.push(w);
          try{w.moveTo(s.availLeft,s.availTop);w.resizeTo(s.availWidth,s.availHeight);}catch(e){}
          try{w.document.open();w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>모니터 ${i+1}</title></head><body style="margin:0;background:#0f172a;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;height:100vh;font-family:system-ui,sans-serif;text-align:center"><div style="font-size:320px;font-weight:900;line-height:1">${i+1}</div><div style="font-size:34px;color:#94a3b8;margin-top:14px">목록의 ${i+1}번 줄 · 5초 뒤 자동으로 닫힙니다</div></body></html>`);w.document.close();}catch(e){}
        });
        $('#loMonMsg',bg).textContent=ws.length<screens.length?`창 ${screens.length-ws.length}개가 막혔습니다. 주소창 오른쪽 팝업 차단 표시 → 항상 허용 후 다시 누르세요.`:'';
        setTimeout(()=>ws.forEach(w=>{try{w.close();}catch(e){}}),5000);
      };
      $('[data-ms]',bg).onclick=()=>{collect();toast('모니터 배정을 저장했습니다 (이 PC)');};
      $('[data-mc]',bg).onclick=()=>{if(!HUB.on)toast('스위치가 연결되어 있지 않아 마우스 클릭으로 맞춥니다. 각 모니터에서 자리를 눌러 주세요.');close();loMonCalibrate(screens,sts,map);};
      $('[data-mx]',bg).onclick=()=>{Object.values(LO_MON.wins).forEach(w=>{try{w.close();}catch(e){}});LO_MON.wins={};toast('열린 작업 화면 창을 닫았습니다');};
      $('[data-mo]',bg).onclick=()=>{
        const o=collect(),fail=[];
        if(!Object.values(o).some(Boolean))return toast('띄울 자리를 하나 이상 고르세요',true);
        screens.forEach((s,i)=>{const seat=o[i+1];if(seat){if(!loMonOpenOne(s,seat,i+1))fail.push(i+1);}else if(s!==sd.currentScreen&&!s.isPrimary&&!loMonIdle(s,i+1,swMap[i+1]))fail.push(i+1);});   // v32.61 : 자리 없는 모니터는 '작업 안 함' 화면 (이 PC 모니터는 제외)
        if(fail.length){
          $('#loMonMsg',bg).innerHTML=`브라우저가 창 ${fail.length}개를 막았습니다. 주소창 오른쪽 <b>팝업 차단 표시 → 항상 허용</b> 후 다시 누르거나, 아래 버튼으로 하나씩 여세요.<br>${fail.map(n=>`<button type="button" data-mone="${n}">모니터 ${n} 열기</button>`).join(' ')}`;
          $$('[data-mone]',bg).forEach(b=>b.onclick=()=>{const n=+b.dataset.mone;if(o[n]?loMonOpenOne(screens[n-1],o[n],n):loMonIdle(screens[n-1],n,swMap[n]))b.remove();});
        } else {close();toast(`모니터 ${Object.values(o).filter(Boolean).length}대에 작업 화면을 열었습니다`);}
      };
    },'lo-mon-modal');
  }
  function hubDefaultMap(r) {
    const ord = (r?.cfg?.lines || []).map(l => l.id);
    const st = [...(r?.stations || [])].sort((a, b) => (ord.indexOf(a.line) - ord.indexOf(b.line)) || (+a.stage - +b.stage) || String(a.id).localeCompare(String(b.id)));
    const m = {}; st.slice(0, 8).forEach((x, i) => { m[i + 1] = x.id; }); return m;
  }
  // v33.67 : 1대당 버튼 횟수 (초록판 2판 쓰는 공정 = 2번) — 이 PC(스위치 PC)에 자리별로 기억 · 1/2 상태도 기억 (취소 없음)
  const hubPressGet = () => { try { const o = JSON.parse(localStorage.getItem('loHubPress') || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } };
  const hubPressOf = sid => +hubPressGet()[sid] === 2 ? 2 : 1;
  const hubHalfGet = () => { try { const o = JSON.parse(localStorage.getItem('loHubHalf') || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } };
  function hubHalfSet(sid, key) { const o = hubHalfGet(); if (key) o[sid] = key; else delete o[sid]; try { localStorage.setItem('loHubHalf', JSON.stringify(o)); } catch (e) { } loHalfShow(sid, !!key); }
  // v35.60 : 완료가 거부되면 그 자리 작업 모니터에 빨간 글씨로 이유 표시 (같은 PC 창끼리 저장값으로 전달)
  function hubErrSet(sid, msg) { try { if (msg) localStorage.setItem('loHubErr', JSON.stringify({ sid, msg, t: Date.now() })); else { const o = JSON.parse(localStorage.getItem('loHubErr') || 'null'); if (o && o.sid === sid) localStorage.removeItem('loHubErr'); } } catch (e) { } loErrPaint(); }
  function loErrPaint() {
    let o = null; try { o = JSON.parse(localStorage.getItem('loHubErr') || 'null'); } catch (e) { }
    const root = document.getElementById('loWork'), old = document.getElementById('loErrBand'); if (old) old.remove();
    if (!root || !o || o.sid !== loCurrentSeat()?.id || Date.now() - o.t > 120000) return;
    const d = document.createElement('div'); d.id = 'loErrBand'; d.textContent = '⚠ 완료되지 않았습니다 · ' + o.msg; document.body.appendChild(d);
    setTimeout(() => { if (d.isConnected) d.remove(); }, Math.max(1000, 120000 - (Date.now() - o.t)));
  }
  window.addEventListener('storage', e => { if (e.key === 'loHubErr') loErrPaint(); });
  function hubMap(r) { let m = null; try { m = JSON.parse(localStorage.getItem('loHubMap') || 'null'); } catch (e) { } return m && typeof m === 'object' ? m : hubDefaultMap(r); }
  function hubStName(r, id) { const st = r?.stations?.find(x => x.id === id); return st ? `${loLineName(st.line)} ${+st.stage + 1}공정 · ${st.assignedName || '담당 없음'}` : ''; }
  function hubPaint() {
    const el = document.getElementById('loHubSt'); if (!el) return;
    const l = HUB.log.find(x => x.n !== '-');
    el.className = 'lo-hub-st' + (HUB.on ? ' on' : '');
    el.className += HUB.on && HUB.test ? ' test' : '';
    el.innerHTML = HUB.lost && !HUB.on ? `⚠ 스위치 연결 끊김 · 다시 연결 중${HUB.drops ? ' · 오늘 ' + HUB.drops + '번 끊김' : ''}` : HUB.on ? `● 스위치 연결됨${HUB.test ? (lopOn() ? ' · 라인 연습 중' : ' · 신호 확인 모드') : ''}${l ? ` · ${esc(l.t)} ${l.n}번 ${esc(HUB.test ? '신호' : l.ok ? '완료' : l.msg)}` : ' · 대기 중'}` : '○ 스위치 연결 안 됨';
  }
  function hubAdd(n, ok, msg, st) {
    HUB.log.unshift({ n, ok, msg, st: st?.id || '', t: new Date().toLocaleTimeString('ko-KR', { hour12: false }) }); HUB.log.length = Math.min(HUB.log.length, 30);
    hubPaint(); if (ok) toast(`${n}번 버튼 · ${st?.id || ''} 완료`); else toast(`${n}번 버튼 · ${msg}`, true);
  }
  async function hubDo(n, again) {
    const r = LO.data; if (!r) return;
    const sid = hubMap(r)[n], st = r.stations?.find(x => x.id === sid);
    if (!sid || !st) return hubAdd(n, false, '연결된 자리가 없습니다');
    if (!st.current) return hubAdd(n, false, `${st.id} 진행 중인 작업 없음`);
    const unitKey = `${st.current.batchId}|${st.current.seq}|${st.current.stage}`;
    if (!again && hubPressOf(sid) === 2) {
      if (hubHalfGet()[sid] !== unitKey) { hubHalfSet(sid, unitKey); HUB.log.unshift({ n, ok: true, msg: '', st: st.id + ' 1/2', t: new Date().toLocaleTimeString('ko-KR', { hour12: false }) }); HUB.log.length = Math.min(HUB.log.length, 30); hubPaint(); toast(`${n}번 버튼 · ${st.id} 1/2 (한 번 더)`); return; }
      hubHalfSet(sid, '');
    }
    try {
      await loCall('complete', Object.assign({}, st.current, { station: st.id, requestId: 'btn_' + loId(), cfgVer: r.cfgVer, hub: '1' }));
      hubAdd(n, true, '', st); hubErrSet(sid, '');
    } catch (e) {
      const tries = +again || 0;   // v35.60 : 충돌(화면이 오래됨)은 새로 불러와 3번까지 다시 시도
      if (tries < 3 && /충돌/.test(e.message || '')) { await loRefresh(LO.epoch, true); return hubDo(n, tries + 1); }
      if (hubPressOf(sid) === 2) hubHalfSet(sid, unitKey);   // 완료 실패 = 1/2 상태로 되돌림 (다시 누르면 완료 시도)
      hubAdd(n, false, e.message || '완료 실패'); hubErrSet(sid, e.message || '완료 실패');
    } finally { await loRefresh(LO.epoch, true); }
  }
  async function hubPump() { if (HUB.busy) return; HUB.busy = true; try { while (HUB.q.length) await hubDo(HUB.q.shift()); } finally { HUB.busy = false; } }
  function hubLamp(n) {
    const el = document.querySelector(`.lo-hublamp [data-lp="${n}"]`); if (el) { el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit'); const c = el.querySelector('em'); if (c) c.textContent = (HUB.cnt[n] || 0) + '회'; }
    const hr = document.querySelector(`.lo-hubmap2 [data-hbrow="${n}"]`); if (hr) { hr.classList.remove("hit"); void hr.offsetWidth; hr.classList.add("hit"); }   // v31.63 : 누른 스위치 줄도 깜빡
    const rw = document.getElementById('loHubRaw'); if (rw) rw.textContent = HUB.raw.slice(0, 8).join('\n') || '(아직 받은 신호 없음)';
  }
  function hubHit(n) {
    HUB.cnt[n] = (HUB.cnt[n] || 0) + 1; hubLamp(n);
    if (LO_MON.cal) { LO_MON.cal(n); return; }   // v31.64 : 모니터 맞추기 중 = 완료 안 하고 자리 맞추기에만 사용
    loSwPress(n);   // v32.74 : 화면의 스위치 그림 눌림 표시
    if (HUB.test && !lopOn()) { HUB.log.unshift({ n, ok: true, msg: '', st: '테스트', t: new Date().toLocaleTimeString('ko-KR', { hour12: false }) }); HUB.log.length = Math.min(HUB.log.length, 30); hubPaint(); return; }   // 테스트 모드 = 완료 안 함
    const now = Date.now(); if (now - (HUB.last[n] || 0) < 1200) return; HUB.last[n] = now;   // 같은 버튼 1.2초 안 = 무시
    if (S.view !== 'line' || !LO.data?.manage) { hubAdd(n, false, '상황판 화면이 아니라 무시했습니다'); return; }
    HUB.q.push(n); hubPump();
  }
  async function hubRead() {
    const port = HUB.port, dec = new TextDecoderStream(), closed = port.readable.pipeTo(dec.writable).catch(() => { });
    const rd = dec.readable.getReader(); HUB.reader = rd; let buf = '';
    try {
      for (;;) { const { value, done } = await rd.read(); if (done) break; buf += value; let i;
        while ((i = buf.indexOf('\n')) >= 0) { const ln = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (ln) { HUB.raw.unshift(new Date().toLocaleTimeString('ko-KR', { hour12: false }) + '  ' + ln.slice(0, 40)); HUB.raw.length = Math.min(HUB.raw.length, 20); const rw = document.getElementById('loHubRaw'); if (rw) rw.textContent = HUB.raw.slice(0, 8).join('\n'); } const m = ln.match(/^LINE\s*([1-8])$/i); if (m) hubHit(+m[1]); }
        if (buf.length > 200) buf = ''; }
    } catch (e) { console.warn('hub', e); }
    finally { try { rd.releaseLock(); } catch (e) { } await closed; try { await port.close(); } catch (e) { } HUB.on = false; HUB.reader = null; const manual = HUB.stop; HUB.stop = false; if (!manual) hubLost(); else hubPaint(); }
  }
  // v33.69 : 연결이 끊기면 바로 자동 다시 연결 (0.3초 → 이후 1초 간격, 계속) · 끊김/복구 시각 기록 · 끊긴 동안 빨간 띠
  function hubEvt(msg, ok) { HUB.log.unshift({ n: '-', ok: !!ok, msg, st: ok ? msg : '', t: new Date().toLocaleTimeString('ko-KR', { hour12: false }) }); HUB.log.length = Math.min(HUB.log.length, 30); }
  function hubBand() { document.body.classList.toggle('lo-hub-lost', !!HUB.lost); }
  function hubLost() {
    if (!HUB.lost) { HUB.lost = Date.now(); HUB.drops = (HUB.drops || 0) + 1; hubEvt('연결 끊김'); toast('스위치 연결 끊김 · 자동으로 다시 연결합니다', true); }
    hubBand(); hubPaint(); clearTimeout(HUB.rt); HUB.rt = setTimeout(hubRetry, 300);
  }
  async function hubRetry() {
    if (HUB.on || !HUB.lost) return;
    try { const ps = await navigator.serial.getPorts(); if (ps[0]) { await hubOpen(ps[0]); return; } } catch (e) { }
    clearTimeout(HUB.rt); HUB.rt = setTimeout(hubRetry, 1000);
  }
  async function hubOpen(port) {
    if (HUB.on) return;
    await port.open({ baudRate: 9600 }); HUB.port = port; HUB.on = true; HUB.stop = false; HUB.last = {};
    try { localStorage.setItem('loHub', '1'); } catch (e) { }   // v31.61 : 이 PC 기억 → 재부팅 후 자동 연결
    if (HUB.lost) { const sec = Math.round((Date.now() - HUB.lost) / 100) / 10; hubEvt(`다시 연결됨 (${sec}초 끊김)`, true); toast(`스위치 다시 연결됨 (${sec}초)`); HUB.lost = 0; clearTimeout(HUB.rt); hubBand(); }
    hubPaint(); hubRead();
  }
  async function hubClose() { HUB.stop = true; HUB.lost = 0; clearTimeout(HUB.rt); hubBand(); try { localStorage.removeItem('loHub'); } catch (e) { } try { await HUB.reader?.cancel(); } catch (e) { } }
  async function hubAuto() {   // 이 창에서 한 번 연결했으면 새로고침 · USB 다시 꽂을 때 자동으로 다시 연결
    if (!hubOk() || HUB.on || loMonSeat) return; let want = false; try { want = localStorage.getItem('loHub') === '1' || sessionStorage.getItem('loHub') === '1'; } catch (e) { } if (!want) return;
    try { const ps = await navigator.serial.getPorts(); if (ps[0]) { await hubOpen(ps[0]); toast('버튼(아두이노) 자동 연결됨 · ' + (HUB.test ? '신호 확인 모드 (완료 안 됨)' : '실제 모드'), HUB.test); } } catch (e) { console.warn('hub auto', e); }
  }
  if (navigator.serial) navigator.serial.addEventListener('connect', () => { if (HUB.lost) { clearTimeout(HUB.rt); HUB.rt = setTimeout(hubRetry, 200); } else setTimeout(hubAuto, 1500); });   // v33.69 : 끊긴 뒤 USB가 다시 보이면 바로 연결
  function hubModal() {
    const r = LO.data; if (!r) return;
    if (!hubOk()) { modal(`<h3>🔌 버튼 연결</h3><p>이 브라우저는 USB 버튼(아두이노) 연결을 지원하지 않습니다.<br><b>Edge</b> 또는 <b>크롬</b>에서 열어 주세요.</p><div class="acts"><button data-c>닫기</button></div>`, (bg, close) => { $('[data-c]', bg).onclick = close; }); return; }
    const m = hubMap(r), sName = x => `${loLineLabel(x.line)} ${+x.stage + 1}공정 ${loLineStages(x.line)[x.stage]?.name || ''} · ${x.assignedName || '담당 없음'} (${x.id})`, opts = id => `<option value="">연결 안 함</option>` + loMonStations(r).map(x => `<option value="${esc(x.id)}"${x.id === id ? ' selected' : ''}>${esc(sName(x))}</option>`).join('');
    modal(`<h3>🔌 스위치 연결 <span class="muted" style="font-size:13px;font-weight:500">${HUB.on ? '● 연결됨' : '○ 연결 안 됨'}</span></h3>
      <ol class="lo-hubsteps"><li><b>[아두이노 연결]</b>을 누릅니다. <small>처음 한 번만 · 다음부터 자동 연결</small></li><li>스위치를 하나 눌러 보고, <b>불이 켜진 번호</b>를 확인합니다.</li><li>아래 그 번호 줄에서 <b>그 스위치가 있는 자리</b>를 고르고 <b>[저장]</b>합니다.</li></ol>
      <div class="lo-hubtest"><label><input type="checkbox" id="loHubTest"${HUB.test ? ' checked' : ''}> <b>신호 확인 모드</b> — 켜 두면 스위치를 눌러도 <b>작업 완료가 안 됩니다</b> (불만 켜짐). 라인 연습 모드 중에는 눌렀을 때 연습 작업이 완료됩니다.</label>
        <div class="lo-hublamp">${[1, 2, 3, 4, 5, 6, 7, 8].map(n => `<div data-lp="${n}"><b>${n}</b><em>${HUB.cnt[n] || 0}회</em></div>`).join('')}</div>
        <div class="muted" style="font-size:12px;margin:4px 0 0">누른 스위치 번호에 불이 켜집니다 · 숫자는 누른 횟수</div>
        <details class="lo-hubraw"><summary>받은 신호 보기 (문제 확인용)</summary><pre id="loHubRaw">${esc(HUB.raw.slice(0, 8).join('\n') || '(아직 받은 신호 없음)')}</pre></details></div>
      <div class="lo-hubmap2"><div class="h">스위치를 누르면 완료될 자리</div>${[[1, 2, 3, 4], [5, 6, 7, 8]].map(G => `<div class="col">${G.map(n => `<label data-hbrow="${n}"><b>스위치 ${n}</b><select data-hb="${n}">${opts(m[n])}</select><select data-hp="${n}" title="1대가 다음 공정으로 넘어가는 데 필요한 버튼 횟수"><option value="1"${m[n] && hubPressOf(m[n]) === 2 ? '' : ' selected'}>1대당 1번</option><option value="2"${m[n] && hubPressOf(m[n]) === 2 ? ' selected' : ''}>1대당 2번</option></select></label>`).join('')}</div>`).join('')}</div>
      ${HUB.log.length ? `<details class="lo-hublog"><summary>최근 스위치 기록 ${HUB.log.length}건</summary><ul>${HUB.log.map(l => `<li>${esc(l.t)} · ${l.n === '-' ? (l.ok ? '🔌 ' : '⚠ ') + esc(l.msg) : `스위치 ${l.n} · ${l.ok ? '✓ ' + esc(l.st) + ' 완료' : '✕ ' + esc(l.msg)}`}</li>`).join('')}</ul></details>` : ''}
      <div class="acts"><button data-c style="margin-right:auto">닫기</button><button data-hr>처음 값으로</button><button data-hs>저장</button>${HUB.on ? '<button data-hx>연결 끊기</button>' : '<button class="primary" data-ho>아두이노 연결</button>'}</div>`, (bg, close) => {
      $('[data-c]', bg).onclick = close;
      $('#loHubTest', bg).onchange = e => { HUB.test = e.target.checked; try { localStorage.setItem('loHubTest', HUB.test ? '1' : '0'); } catch (x) { } hubPaint(); toast(HUB.test ? '신호 확인 모드 : 스위치를 눌러도 완료되지 않습니다' : '실제 모드 : 스위치를 누르면 그 자리 작업이 완료됩니다', !HUB.test); };
      $('[data-hs]', bg).onclick = () => { const o = {}, pr = {}; $$('[data-hb]', bg).forEach(x => { if (x.value) { o[x.dataset.hb] = x.value; if ($(`[data-hp="${x.dataset.hb}"]`, bg).value === '2') pr[x.value] = 2; } }); localStorage.setItem('loHubMap', JSON.stringify(o)); localStorage.setItem('loHubPress', JSON.stringify(pr)); const hf = hubHalfGet(); Object.keys(hf).forEach(sid => { if (pr[sid] !== 2) hubHalfSet(sid, ''); }); toast('스위치 자리 · 버튼 횟수를 저장했습니다 (이 PC)'); close(); };
      $('[data-hr]', bg).onclick = () => { localStorage.removeItem('loHubMap'); close(); hubModal(); };
      if ($('[data-hx]', bg)) $('[data-hx]', bg).onclick = async () => { await hubClose(); close(); };
      if ($('[data-ho]', bg)) $('[data-ho]', bg).onclick = async () => { try { const port = await navigator.serial.requestPort(); await hubOpen(port); toast('버튼 연결됨 · 1~8번을 눌러 확인하세요'); close(); hubModal(); } catch (e) { if (e && e.name !== 'NotFoundError') toast('연결 실패: ' + (e.message || e), true); } };
    }, 'lohub');
  }
  function loDrawBoard() {
    const r=LO.data;if(!r||S.view!=='line')return;
    const bs=r.batches||[],prepared=r.prepared||[];
    const showTools=r.manage||r.monitor;
    const previews=r.preparedPreview||[];
    const all=[...bs,...previews];
    const selected=all.find(b=>b.id===LO.selectedBatch)||bs.find(b=>b.final<b.q)||previews[0]||bs[0];
    LO.selectedBatch=selected?.id||null;
    const isReady=!!selected&&selected.final==null;
    const plan=isReady?0:selected?.q||0,done=isReady?0:selected?.final||0;
    const openProgress=new Set($$('.lo-batch-all[open]').map(el=>el.dataset.loProgress));
    const openIdle=new Set($$('.lo-line-idle[open]').map(el=>el.dataset.loIdle));
    $('#main').innerHTML=pageHead('라인 상황판',`<input id="loDate" type="date" value="${esc(LO.date)}">`,`${r.manage?'<button id="loMainStart" type="button" class="primary">작업준비</button>':''}${r.manage&&!loMonSeat&&!isPhone()?'<button id="loOpenMonAll" type="button" class="lo-openmon-btn" title="설정해 둔 모니터 창을 모두 엽니다">🖥 작업 화면 열기</button>':''}${loPageLinks('line')}${r.manage&&!loMonSeat?`<button id="loPracBtn" type="button" class="lo-prac-btn${r.practice?' on':''}">${r.practice?'🧪 연습 중':'🧪 연습 모드'}</button>`:''}<button id="loReload">새로고침</button>${r.manage?'<span id="loHubSt" class="lo-hub-st"></span><span class="lo-setwrap"><button type="button" id="loSetBtn" aria-haspopup="menu">⚙ 설정 ▾</button><div class="lo-setpop" popover id="loSetPop" role="menu"><button type="button" role="menuitem" id="loHub"><b>🔌 스위치 연결</b><small>스위치 번호 ↔ 자리 · 연습/실제 모드</small></button><button type="button" role="menuitem" id="loMonBtn"><b>🖥 모니터 연동</b><small>모니터 ↔ 자리 · 소리</small></button><button type="button" role="menuitem" id="loFsBtn"><b>⬇ 전체화면 실행 파일</b><small>내려받아 더블클릭 → 모니터 1~8 F11</small></button></div></span>':''}`)+`<div class="pgb lo-board">
    <div class="lo-banner"><div class="lo-banner-main">${selected?`<div class="lo-picked-work"><span>선택 작업 · ${esc(loLineName(selected.line))} · ${isReady?'시작 대기':selected.final>=selected.q?'작업 완료':selected.paused_at?'일시정지':'진행 중'}</span><strong>${esc(selected.snapshot?.model||selected.model||'—')}</strong><span>제조번호 ${esc(selected.snapshot?.no||selected.no||'—')} · ${selected.q}대</span></div>`:''}${r.manage?`<div class="lo-prepared lo-banner-prepared">${prepared.length?prepared.map(p=>`<div><b class="lo-status-badge ready">준비 완료 · 시작 대기</b> ${esc(p.request.date)} · ${esc(p.label)} · ${esc(loLineName(p.line))} · ${p.request.q}대 <button data-lo-edit-prepared="${esc(p.id)}">준비 수정</button> <button data-lo-discard="${esc(p.id)}">준비 해제</button></div>`).join('')+`<div class="lo-go-row"><button type="button" class="lo-go-scr" data-lo-openmon>🖥 작업 화면 열기</button><button type="button" class="lo-go-start" data-lo-startall ${loCanStart()?'':'disabled'}>▶ 작업 시작</button><small>화면을 확인한 뒤 시작 · 시작한 순간부터 시간 기록</small></div>`:'<span class="muted">상단 [작업준비]에서 새 제조건을 준비하세요.</span>'}</div>`:''}</div>${loAllButton(r)}${r.allPausedAt?'<strong class="lo-error">전체 멈춤</strong>':''}<div class="lo-metric lo-metric-plan">계획<b>${plan}</b></div><div class="lo-metric lo-metric-done">최종 완료<b>${done}</b></div><div class="lo-metric lo-metric-pending">미완료<b>${plan-done}</b></div><span class="lo-connection-badge" data-lo-status></span></div>
    ${loBoardLines(r.cfg.lines,bs,openIdle,previews,selected)}
    <section class="card lo-batches"><h3>준비·배치 제조건</h3><div class="lo-scroll"><table class="list lo-batch-table"><colgroup><col><col><col><col><col><col><col>${showTools?'<col>':''}</colgroup><thead><tr><th>작업 순서</th><th>원본 일자</th><th>제조번호</th><th>모델명</th><th>라인 · 상태</th><th>계획 / 완료 / 미완료</th><th>공정별 완료 · 대기</th>${showTools?'<th>배치 도구</th>':''}</tr></thead><tbody>${previews.map(p=>`<tr data-lo-select="${esc(p.id)}" tabindex="0" aria-selected="${p.id===LO.selectedBatch}"><td>${p.rank}</td><td>${esc(p.date)}</td><td><b>${esc(p.no)}</b></td><td>${esc(p.model||'—')}</td><td><b>${esc(loLineName(p.line))}</b><br><span class="lo-status-badge ready">준비 완료 · 시작 대기</span></td><td>준비 <b>${p.q}</b>대</td><td>작업 시작 대기</td>${showTools?'<td>—</td>':''}</tr>`).join('')}${bs.sort((a,b)=>a.rank-b.rank||a.at.localeCompare(b.at)).map(b=>`<tr data-lo-select="${esc(b.id)}" tabindex="0" aria-selected="${b.id===LO.selectedBatch}"><td>${b.rank}</td><td>${esc(b.d)}</td><td><b>${esc(b.snapshot.no)}</b></td><td>${esc(b.snapshot.model)}${b.sourceChanged?'<div class="lo-error">원본 변경·삭제 · 기존 배치 사양·수량 유지 중</div>':''}</td><td><b>${esc(loLineName(b.line))}</b> · ${esc(loSetName(b.set_data.name))}<br><span class="lo-status-badge ${b.final>=b.q?'done':b.paused_at?'paused':'running'}">${b.final>=b.q?'작업 완료':b.paused_at?'일시정지':'진행 중'}</span></td><td><div class="lo-count-pills"><span>계획 <b>${b.q}</b></span><span>완료 <b>${b.final}</b></span><span>미완료 <b>${b.q-b.final}</b></span></div></td><td class="lo-batch-progress">${loBatchProgress(b,openProgress.has(b.id))}</td>${showTools?`<td>${loBatchTools(r,b)}</td>`:''}</tr>`) .join('')||(previews.length?'':`<tr><td colspan="${showTools?8:7}">준비하거나 배치한 제조건이 없습니다.</td></tr>`)}</tbody></table></div></section>
    <p class="lo-foot">FIFO 공정 기록입니다. 순번은 실물 시리얼을 식별하지 않습니다. 중간 제외 수량은 자동 보정하지 않으며 마지막 공정에서만 생산 1대로 집계합니다.</p></div>`;
    $('#loDate').onchange=async e=>{LO.date=e.target.value;await loRefresh(LO.epoch,true);};$('#loReload').onclick=()=>loRefresh(LO.epoch,true);if($('#loPracBtn'))$('#loPracBtn').onclick=lopModal;
    const sp=document.getElementById('loSetPop'),hidePop=()=>{try{sp?.hidePopover();}catch(e){}};
    if($('#loSetBtn'))$('#loSetBtn').onclick=e=>{if(sp.matches(':popover-open'))return hidePop();sp.showPopover();const rc=e.currentTarget.getBoundingClientRect();sp.style.left=Math.max(8,rc.right-sp.offsetWidth)+'px';sp.style.top=(rc.bottom+6)+'px';};   // v31.70 : 스위치 · 모니터 설정은 [⚙ 설정] 안으로
    if($('#loHub')){$('#loHub').onclick=()=>{hidePop();hubModal();};hubPaint();}
    if($('#loMonBtn'))$('#loMonBtn').onclick=()=>{hidePop();loMonitors();};
    if($('#loFsBtn'))$('#loFsBtn').onclick=()=>{hidePop();   // v32.68 : 모니터 창 1~8을 차례로 앞으로 가져와 F11을 누르는 윈도우 실행 파일 (.bat 1개)
      const txt='@echo off\r\npowershell -NoProfile -ExecutionPolicy Bypass -EncodedCommand QQBkAGQALQBUAHkAcABlACAALQBBAHMAcwBlAG0AYgBsAHkATgBhAG0AZQAgAFMAeQBzAHQAZQBtAC4AVwBpAG4AZABvAHcAcwAuAEYAbwByAG0AcwAKACQAcwBoACAAPQAgAE4AZQB3AC0ATwBiAGoAZQBjAHQAIAAtAEMAbwBtAE8AYgBqAGUAYwB0ACAAVwBTAGMAcgBpAHAAdAAuAFMAaABlAGwAbAAKAGYAdQBuAGMAdABpAG8AbgAgAEcAbwAoACQAdAApACAAewAKACAAIAAkAG8AawAgAD0AIAAkAHMAaAAuAEEAcABwAEEAYwB0AGkAdgBhAHQAZQAoACQAdAApAAoAIAAgAGkAZgAgACgAJABvAGsAKQAgAHsACgAgACAAIAAgAFMAdABhAHIAdAAtAFMAbABlAGUAcAAgAC0ATQBpAGwAbABpAHMAZQBjAG8AbgBkAHMAIAA4ADAAMAAKACAAIAAgACAAWwBTAHkAcwB0AGUAbQAuAFcAaQBuAGQAbwB3AHMALgBGAG8AcgBtAHMALgBTAGUAbgBkAEsAZQB5AHMAXQA6ADoAUwBlAG4AZABXAGEAaQB0ACgAIgB7AEYAMQAxAH0AIgApAAoAIAAgACAAIABTAHQAYQByAHQALQBTAGwAZQBlAHAAIAAtAE0AaQBsAGwAaQBzAGUAYwBvAG4AZABzACAAOAAwADAACgAgACAAIAAgAFcAcgBpAHQAZQAtAEgAbwBzAHQAIAAiACQAdAAgAATItMxU1nS6IACk0CAABMihwSIACgAgACAAfQAKACAAIAByAGUAdAB1AHIAbgAgACQAbwBrAAoAfQAKAGYAbwByAGUAYQBjAGgAIAAoACQAbgAgAGkAbgAgADEALgAuADgAKQAgAHsACgAgACAAJABhACAAPQAgAEcAbwAgACIAqLrIsjDRIAAkAG4AIAAiAAoAIAAgACQAYgAgAD0AIABHAG8AIAAiAJHHxcXGxUzHIAAkAG4AIAAiAAoAIAAgAGkAZgAgACgALQBuAG8AdAAgACQAYQAgAC0AYQBuAGQAIAAtAG4AbwB0ACAAJABiACkAIAB7ACAAVwByAGkAdABlAC0ASABvAHMAdAAgACIAJABuACAAiLwgAD3MRMcgAD7MwMkgALu6iNW1wsiy5LIiACAAfQAKAH0ACgBXAHIAaQB0AGUALQBIAG8AcwB0ACAAIgBdsKywtcLIsuSyLgAgAETFNLsgAKTQmLAgAASydLl0uiAA67KZ18iy5LIuACIACgAkAG4AdQBsAGwAIAA9ACAAJABIAG8AcwB0AC4AVQBJAC4AUgBhAHcAVQBJAC4AUgBlAGEAZABLAGUAeQAoACIATgBvAEUAYwBoAG8ALABJAG4AYwBsAHUAZABlAEsAZQB5AEQAbwB3AG4AIgApAAoA\r\n';
      const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([txt],{type:'application/octet-stream'}));a.download='모니터_전체화면.bat';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1500);
      toast('모니터_전체화면.bat 을 내려받았습니다. 바탕화면에 두고 모니터 창을 연 뒤 더블클릭하세요');};
    const expected=loCentralSession?.id;
    if(expected&&loTermAdmin(r)&&r.terminalStation!==expected&&r.stations.some(st=>st.id===expected)){
      const button=document.createElement('button');
      button.type='button';
      button.textContent='이 창을 '+expected+' 작업대로 지정';
      button.onclick=()=>loTerminalSettings(null,null,expected);
      $('#loCentralManager')?.after(button);
    }
    if($('#loMainStart'))$('#loMainStart').onclick=()=>loQuick();
    if($('#loOpenMonAll'))$('#loOpenMonAll').onclick=()=>{const n=loMonAutoOpen();toast(n?`모니터 창 ${n}개를 열었습니다 · 각 모니터를 한 번씩 클릭하면 전체화면`:'열 모니터 창이 없습니다 (이미 열려 있거나 [설정 › 모니터 연동]이 비어 있음)',!n);};   // v33.32 : 진행 중에도 항상 보이는 작업 화면 열기
    $$('[data-lo-openmon]').forEach(b=>b.onclick=()=>{const n=loMonAutoOpen();if(n)toast(`모니터 창 ${n}개를 열었습니다 · 각 모니터를 한 번씩 클릭하면 전체화면`);else{let has=false;try{has=Object.values(JSON.parse(localStorage.getItem('loMonMap')||'{}')).some(Boolean)&&!!localStorage.getItem('loMonRects');}catch(e){}if(has)toast('모니터 창이 이미 열려 있습니다');else loMonitors();}});
    $$('[data-lo-startall]').forEach(b=>b.onclick=()=>loStartAll(b));
    loBindControls($('#main'));
    $$('[data-lo-edit-prepared]').forEach(button=>button.onclick=()=>{const p=prepared.find(x=>x.id===button.dataset.loEditPrepared);if(p)loSources(p.request.date,p.request.rowId,{cfg:structuredClone(r.cfg),line:p.line,ver:r.cfgVer,dirty:false,preparation:p,rowId:p.request.rowId,stageTexts:p.request.stageTexts});});
    $$('[data-lo-discard]').forEach(button=>button.onclick=async()=>{if(!await confirmBox('시작 대기 작업과 선택 시리얼 배정을 해제할까요?','준비 해제'))return;try{await loCall('discardPreparation',{batchId:button.dataset.loDiscard});await loRefresh(LO.epoch,true);}catch(error){toast(error.message,true);}});
    $$('[data-lo-select]').forEach(row=>{
      const choose=()=>{if(LO.selectedBatch!==row.dataset.loSelect){LO.selectedBatch=row.dataset.loSelect;loDrawBoard();$('#main').querySelector('[aria-selected=true]')?.focus({preventScroll:true});}};
      row.onclick=e=>{if(!e.target.closest('button,summary,details,[popover]'))choose();};
      row.onkeydown=e=>{if(e.target===row&&(e.key==='Enter'||e.key===' ')){e.preventDefault();choose();}};
    });
    $$('[data-lo-seat]').forEach(b=>b.onclick=()=>{const id=b.dataset.loSeat,seat=r.stations.find(s=>s.id===id);loOpen(id,seat?.canComplete?'work':'view');});
    $$('[data-lo-monitor]').forEach(button=>button.onclick=()=>loMonitor(button.dataset.loMonitor));
    $$('[data-lo-more]').forEach(button=>button.onclick=()=>loBatchPopover(button));
    $$('[data-lo-meta]').forEach(x=>x.onclick=()=>{x.closest('[popover]')?.hidePopover();loViewBatchSerials(x.dataset.loMeta);});
    $$('[data-lo-order]').forEach(x=>x.onclick=()=>{x.closest('[popover]')?.hidePopover();loBatchAction('order',bs.find(b=>b.id===x.dataset.loOrder));});
    $$('[data-lo-ack]').forEach(x=>x.onclick=()=>{x.closest('[popover]')?.hidePopover();loBatchAction('ack',bs.find(b=>b.id===x.dataset.loAck));});
    $$('[data-lo-cancel]').forEach(button=>button.onclick=()=>{button.closest('[popover]')?.hidePopover();loCancelBatch(bs.find(b=>b.id===button.dataset.loCancel),button);});
    $$('[data-lo-delete]').forEach(button=>button.onclick=()=>{button.closest('[popover]')?.hidePopover();loDeleteBatch(bs.find(b=>b.id===button.dataset.loDelete),button);});
    $$('[data-lo-pause]').forEach(button=>button.onclick=()=>{button.closest('[popover]')?.hidePopover();loToggleBatchPause(bs.find(b=>b.id===button.dataset.loPause),button);});
    loStatus();
  }
  function loMonitorTime(milliseconds) {
    const seconds=Math.max(0,Math.floor(milliseconds/1000));
    const pad=value=>String(value).padStart(2,'0');
    const hours=Math.floor(seconds/3600);
    return `${hours?pad(hours)+':':''}${pad(Math.floor(seconds/60)%60)}:${pad(seconds%60)}`;
  }
  function loMonitorClock(start,end,serverAt) {
    const startMs=Date.parse(start),endMs=Date.parse(end||serverAt);
    return Number.isFinite(startMs)?`<b ${end?'':`data-lo-monitor-clock="${startMs}"`}>${loMonitorTime(endMs-startMs)}</b>`:'—';
  }
  function loMonitorView(data) {
    const stages=[];
    data.rows.forEach(row=>{stages[row.stage]=row;});
    const statusNames={active:'진행 중',waiting:'대기',paused:'일시정지',done:'완료'};
    const rows=data.rows.map(row=>{
      const status=row.stageDone?'done':data.pausedAt?'paused':row.seq?'active':'waiting';
      const current=row.seq?`<b>${esc(row.seq)}번</b><small>${loMonitorClock(row.activeAt,data.pausedAt,data.serverAt)}</small>`:'—';
      const average=row.averageMs==null?'—':loMonitorTime(row.averageMs);
      return `<tr><td><b>${loStageNumber(stages,row.stage)} · ${esc(row.name)}</b>${row.seat?`<small>${esc(row.seat)}</small>`:''}</td>
        <td>${esc(row.owner||'미배정')}</td><td><span class="lo-monitor-pill" data-state="${status}">${statusNames[status]}</span></td>
        <td>${current}</td><td><b>${row.completed}대</b>${row.waiting?`<small>대기 ${row.waiting}대</small>`:''}</td>
        <td><b>${average}</b>${row.completed>row.measured?`<small>측정 ${row.measured} / 완료 ${row.completed}건</small>`:''}</td></tr>`;
    }).join('');
    return `<div class="lo-monitor-summary">
      <div><small>${esc(loLineName(data.line))} · 제조번호 ${esc(data.manufactureNo||'—')}</small>
        <div class="lo-monitor-model">${esc(data.model||'—')} <span class="lo-monitor-code">제품코드 ${esc(data.productCode||'—')}</span></div>
        <small>${data.finishedAt?'최종 완료 '+esc(loStamp(data.finishedAt)):data.pausedAt?'제조건 일시정지':'배치 시작 '+esc(loStamp(data.startedAt))}</small></div>
      <div class="lo-monitor-metrics"><div><small>계획</small><b>${data.quantity}대</b></div><div><small>최종 완료</small><b>${data.final}대</b></div>
        <div><small>${data.finishedAt?'최종 작업 시간':'배치 작업 시간'}</small>${loMonitorClock(data.elapsedStartedAt||data.startedAt,data.finishedAt||data.pausedAt,data.serverAt)}</div></div>
      </div>
      <progress class="lo-monitor-progress" max="${data.quantity}" value="${data.final}" aria-label="배치 완료율"></progress>
      <div class="lo-scroll"><table class="list lo-monitor-table"><thead><tr><th>공정 · 자리</th><th>담당자</th><th>상태</th><th>현재 제품 · 시간</th><th>공정 완료</th><th>평균 작업 시간</th></tr></thead><tbody>${rows}</tbody></table></div>
      <p class="lo-monitor-note">배치 작업 시간은 일시정지 중 멈춥니다. 평균 작업 시간은 측정된 완료 건 기준입니다.</p>`;
  }
  function loMonitor(id) {
    LO.monitor?.close();
    modal('<div class="lo-monitor-head"><h3>배치 모니터링</h3><button type="button" data-close>닫기</button></div><div class="lo-monitor-error" role="status"></div><div class="lo-monitor-body">배치 정보를 불러오는 중입니다…</div>',(bg,remove)=>{
      const body=$('.lo-monitor-body',bg),message=$('.lo-monitor-error',bg);
      let timer,loading=false,pending=false,last=0,offset=0;
      const tick=()=>{
        const now=Date.now()+offset;
        $$('[data-lo-monitor-clock]',body).forEach(el=>{el.textContent=loMonitorTime(now-Number(el.dataset.loMonitorClock));});
      };
      const close=()=>{
        clearInterval(timer);remove();
        if(LO.monitor===monitor)LO.monitor=null;
      };
      const refresh=async()=>{
        if(!bg.isConnected||document.hidden)return;
        if(loading){pending=true;return;}
        loading=true;
        try{
          const data=await loCall('monitor',{batchId:id});
          if(!bg.isConnected)return;
          offset=Date.parse(data.serverAt)-Date.now();
          const previousScroll=body.scrollTop;
          const previousLeft=$('.lo-scroll',body)?.scrollLeft||0;
          body.innerHTML=loMonitorView(data);body.scrollTop=previousScroll;
          $('.lo-scroll',body).scrollLeft=previousLeft;
          message.textContent='';tick();
        }catch(error){
          if(bg.isConnected){
            body.innerHTML='';
            message.textContent=error.message;
          }
        }finally{
          loading=false;last=Date.now();
          if(pending){pending=false;refresh();}
        }
      };
      const monitor={close,refresh};LO.monitor=monitor;
      $('[data-close]',bg).onclick=close;
      timer=setInterval(()=>{
        if(!bg.isConnected){close();return;}
        if(document.hidden)return;
        tick();
        // Use the existing change notification first, with a periodic safety refresh.
        const interval=LO.notifyConnected&&LO.online&&!message.textContent?120000:12000;
        if(!loading&&Date.now()-last>=interval)refresh();
      },1000);
      refresh();
    },'wide lo-monitor-dialog');
  }
  function loCurrentSeat() {
    return LO.data?.stations.find(x=>x.id===LO.seat?.id);
  }
  function loCanWork(st) {
    return LO.seat?.mode==='work'&&!!st?.canComplete;
  }
  function loWorkUnit(st) {
    return loCanWork(st)&&LO.pending?.station===st.id?LO.pending:st?.current;
  }
  function loOpen(sid,mode='view',fullscreen=true) {
    const st=LO.data?.stations.find(x=>x.id===sid);if(!st)return;
    if(mode==='work'&&!st.canComplete)return;
    LO.seat={id:sid,mode};try{sessionStorage.setItem('lineWorkSeat',JSON.stringify(LO.seat));}catch(e){}
    loDrawWork();const root=document.getElementById('loWork');root.focus();if(fullscreen)root.requestFullscreen?.().catch(()=>toast('브라우저 전체화면이 제한되어 전용 화면으로 열었습니다'));
    clearInterval(LO.clock);
    let nextStatus=0;
    LO.clock=setInterval(()=>{
      loTick();
      const now=Date.now();
      if(now>=nextStatus){nextStatus=now+250;loStatus();}
    },100);   // v33.34 : 갱신 0.05초 → 0.1초
    loTick();
  }
  function loCloseWork() {
    if(loMonSeat)return;   // v33.26 : 모니터 창은 작업 화면 유지
    if(LO.busy)return toast('서버 응답을 기다리고 있습니다',true);
    loStopPartFit();
    const root=document.getElementById('loWork');if(document.fullscreenElement===root)document.exitFullscreen().catch(()=>{});
    root?.remove();LO.seat=null;clearInterval(LO.clock);document.body.classList.remove('lo-work-open');LO.held.clear();try{sessionStorage.removeItem('lineWorkSeat');}catch(e){}
  }
  function loPartKey(kind) {
    const key=String(kind||'').replace(/\s+/g,'').toLowerCase();
    return ({motherboard:'메인보드',보드:'메인보드',ram:'메모리',psu:'파워',파워서플라이:'파워',쿨러:'cpu쿨러',case:'케이스'})[key]||key;
  }
  function loWorkFocus(stage) {
    const assigned=stage?.focus||[];
    if(assigned.length)return assigned.map(loPartKey);
    const name=`${stage?.name||''} ${stage?.groupName||''}`;
    if(name.includes('케이스'))return ['케이스'];
    if(name.includes('보드'))return ['메인보드','메모리','ssd','cpu','cpu쿨러'];
    if(/파워.*장착/.test(name))return ['파워'];
    return [];
  }
  function loPartHue(kind) {
    const key=loPartKey(kind);
    return ({cpu:210,메인보드:173,메모리:278,ssd:38,케이스:330,파워:14,'cpu쿨러':111})[key]??loStageHue(key);
  }
  function loWorkPhrases(r,st,batch,stage,preview,meta) {
    const applied=preview?.stageTexts?.[st.stage];
    const setId=batch?.set_data?.id||r.cfg.lines.find(line=>line.id===st.line)?.setId;
    const saved=(r.stagePhrases||[]).find(p=>p.line===st.line&&p.set_id===setId)?.phrases?.[st.stage];
    const defaults=batch&&!batch.hasStageTexts&&saved?.name===stage?.name?saved:null;
    const caution=(applied?.caution??stage?.caution)||meta?.note;
    return {instructions:(applied?.instructions??stage?.instructions)||defaults?.instructions||'',
      caution:caution||defaults?.caution||'', defaultCaution:!caution&&!!defaults?.caution};
  }
  function loStopPartFit() {
    LO.partFit?.disconnect();
    LO.partFit=null;
  }
  function loFitPartLabels(root) {
    loStopPartFit();
    const scroll=$('.lo-spec-scroll',root);
    const items=$$('.lo-fit-part',scroll);
    if(!items.length)return;
    let width=-1;
    const fit=()=>{
      if(!scroll.isConnected||scroll.clientWidth===width)return;
      width=scroll.clientWidth;
      for(const label of items){
        label.style.fontSize='';
        label.style.whiteSpace='nowrap';
        const base=parseFloat(getComputedStyle(label).fontSize);
        const minimum=Math.min(base,width<460?11:14);
        const fits=()=>label.scrollWidth<=label.clientWidth;
        if(fits())continue;
        label.style.fontSize=minimum+'px';
        if(!fits()){label.style.whiteSpace='normal';continue;}
        let low=minimum,high=base;
        while(high-low>0.5){
          const size=(high+low)/2;label.style.fontSize=size+'px';
          if(fits())low=size;else high=size;
        }
        label.style.fontSize=low+'px';
      }
    };
    fit();
    LO.partFit=new ResizeObserver(fit);LO.partFit.observe(scroll);
  }
  const LO_SW_SVG='<svg viewBox="0 0 300 300" aria-hidden="true"><defs><linearGradient id="nwPl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a4058"/><stop offset="1" stop-color="#16263a"/></linearGradient><radialGradient id="nwDg" cx=".38" cy=".3" r=".9"><stop offset="0" stop-color="#9af5c6"/><stop offset=".45" stop-color="#3fd488"/><stop offset="1" stop-color="#17934f"/></radialGradient><radialGradient id="nwDr" cx=".4" cy=".35" r=".9"><stop offset="0" stop-color="#ff9a98"/><stop offset=".5" stop-color="#e24b4a"/><stop offset="1" stop-color="#a62625"/></radialGradient></defs>'+
    '<g class="si"><rect x="6" y="6" width="288" height="288" rx="46" fill="url(#nwPl)" stroke="#527c9d" stroke-width="5"/><circle cx="150" cy="150" r="118" fill="#0d1b2b" stroke="#3a5a7a" stroke-width="4"/><circle cx="150" cy="150" r="104" fill="#14532d"/><ellipse cx="150" cy="176" rx="96" ry="84" fill="#0c3a20"/><circle cx="150" cy="138" r="92" fill="url(#nwDg)"/><ellipse cx="118" cy="92" rx="44" ry="17" fill="#e8fff2" opacity=".55"/><text x="150" y="176" text-anchor="middle" font-size="130" font-weight="800" fill="#06361d" font-family="sans-serif">@N</text></g>'+
    '<g class="sp"><rect x="6" y="6" width="288" height="288" rx="46" fill="url(#nwPl)" stroke="#e24b4a" stroke-width="5"/><circle cx="150" cy="150" r="140" fill="#e24b4a" opacity=".22"/><circle cx="150" cy="150" r="118" fill="#0d1b2b" stroke="#e24b4a" stroke-width="4"/><circle cx="150" cy="150" r="104" fill="#5a1717"/><circle cx="150" cy="156" r="88" fill="url(#nwDr)"/><ellipse cx="124" cy="116" rx="38" ry="13" fill="#ffd5d4" opacity=".45"/><text x="150" y="194" text-anchor="middle" font-size="124" font-weight="800" fill="#fff" font-family="sans-serif">@N</text></g></svg>';
  const loTermAdmin=r=>!!(r&&(r.admin||(r.manage&&(r.cfg?.managers||[]).includes(S.me?.id))));   // v32.77 : 공용 PC 작업대 지정 = 관리자 + 라인 운영 관리자
  function loSwNo(st) {   // 이 모니터에 연결된 스위치 번호 (v33.35 : v33.33 변경 되돌림)
    try{const m=hubMap(LO.data),k=Object.keys(m).find(x=>m[x]===st.id);if(k)return k;}catch(e){}   // v33.35 : 자리에 연결된 스위치 번호를 먼저 (전에는 모니터 순번 표로 잘못 찾아 8번 자리가 1번으로 보였음)
    return sessionStorage.getItem('loMonN')||'';
  }
  function loNwScale(root) {   // 1920x1080 화면을 창 크기에 맞춰 줄이거나 늘림
    const c=root.querySelector('.nw-canvas');if(!c)return;
    const w=root.clientWidth||innerWidth,h=root.clientHeight||innerHeight,k=Math.min(w/1920,h/1080);
    c.style.transform=`translate(${Math.round((w-1920*k)/2)}px,${Math.round((h-1080*k)/2)}px) scale(${k})`;
  }
  function loSwFlash() {   // 스위치를 눌렀을 때 화면의 버튼 그림을 잠깐 적색으로
    LO.swUntil=Date.now()+800;const el=document.getElementById('loSw');if(el)el.dataset.pressed='true';
    clearTimeout(LO.swT);LO.swT=setTimeout(()=>{const e=document.getElementById('loSw');if(e)e.dataset.pressed='false';},800);
  }
  function loSwPress(n) {   // 8번 PC 본창에서 스위치 신호를 받으면 해당 자리 화면(자기 창 + 열린 모니터 창)에 알림
    let sid='';try{sid=hubMap(LO.data)[n];}catch(e){}if(!sid)return;
    if(loCurrentSeat()?.id===sid)loSwFlash();
    try{Object.values(LO_MON.wins||{}).forEach(w=>{try{if(w&&!w.closed)w.postMessage({loSwPress:sid},location.origin);}catch(e){}});}catch(e){}
  }
  window.addEventListener('message',e=>{const d=e.data;if(e.origin===location.origin&&d&&typeof d.loSwPress==='string'&&loCurrentSeat()?.id===d.loSwPress)loSwFlash();
    if(e.origin===location.origin&&d&&typeof d.loSwHalf==='string'){LO.half=LO.half||{};if(d.on)LO.half[d.loSwHalf]=1;else delete LO.half[d.loSwHalf];loHalfPaint();}});
  // v33.67 : 1대당 2번 자리 — 첫 번째 누름 뒤 스위치 칸 전체를 주황 '1/2'로 (두 번째 누르면 원래 화면)
  function loHalfShow(sid,on){LO.half=LO.half||{};if(on)LO.half[sid]=1;else delete LO.half[sid];loHalfPaint();
    try{Object.values(LO_MON.wins||{}).forEach(w=>{try{if(w&&!w.closed)w.postMessage({loSwHalf:sid,on:!!on},location.origin);}catch(e){}});}catch(e){}}
  function loHalfOn(st,u){if(!st||!u)return false;const k=hubHalfGet()[st.id];return !!k&&k===`${u.batchId}|${u.seq}|${u.stage}`;}   // 모니터 창도 같은 PC 저장값을 봄
  function loHalfPaint(){if(document.getElementById('loWork'))loDrawWork();}
  window.addEventListener('storage',e=>{if(e.key==='loHubHalf')loHalfPaint();});
  window.addEventListener('resize',()=>{const r=document.getElementById('loWork');if(r)loNwScale(r);});
  function loFitSpecNames(root) {   // v33.16 : 모델명 · 제품명 모두 항상 한 줄 풀네임 (줄임표 없음) — 한 줄에 들어가는 가장 큰 글씨로 맞춤
    const model=root.querySelector('.nw-model');
    if(model){let m=36;model.style.fontSize=m+'px';while(m>12&&model.scrollWidth>model.clientWidth+1){m-=1;model.style.fontSize=m+'px';}}   // 풀네임 · 한 줄 (넘치면 글씨를 줄임)
    const tbl=root.querySelector('.nw-tbl'),wrap=root.querySelector('.nw-tblwrap');if(!tbl||!wrap)return;
    const cells=[...tbl.querySelectorAll('td.n')];if(!cells.length)return;
    const set=s=>tbl.style.setProperty('--nfs',s+'px'),fit1=()=>cells.every(c=>c.scrollWidth<=c.clientWidth+1);
    cells.forEach(c=>c.classList.remove('wrap'));
    for(let fs=24;fs>=11;fs-=.5){set(fs);if(fit1())break;}   // 제품명은 항상 한 줄 풀네임 — 안 들어가면 글씨를 줄임
    const trs=[...tbl.querySelectorAll('tbody tr')],th=tbl.querySelector('thead')?.offsetHeight||0;   // 행 높이를 모두 똑같이
    if(trs.length){const h=Math.max(30,Math.floor((wrap.clientHeight-th-4)/trs.length));trs.forEach(tr=>{tr.style.height=h+'px';});}
  }
    function loDrawWork() {
    const r=LO.data,st=loCurrentSeat();if(!st){loStopPartFit();document.getElementById('loWork')?.remove();LO.seat=null;clearInterval(LO.clock);document.body.classList.remove('lo-work-open');return;}
    const u=loWorkUnit(st),b=r.batches.find(x=>x.id===u?.batchId);
    const lineWaiting=u?[]:r.batches.filter(batch=>batch.line===st.line&&batch.final<batch.q);
    const next=lineWaiting.length===1?lineWaiting[0]:null;
    const preview=!u&&!lineWaiting.length?(r.preparedPreview||[]).find(p=>p.line===st.line):null;
    const identity=b?.snapshot||next?.snapshot||preview;
    const meta=b?.meta||next?.meta||preview?.meta;
    const stage=b?.set_data.stages[u.stage]||next?.set_data?.stages?.[st.stage]||loLineStages(st.line)[st.stage],focus=loWorkFocus(stage);
    const {instructions,caution,defaultCaution}=loWorkPhrases(r,st,b||next,stage,preview,meta);
    const expectedSeconds=Number(stage?.expectedSeconds||preview?.stageTexts?.[st.stage]?.expectedSeconds||loStageDefault(loLineStages(st.line),+st.stage)?.sec||0);
    const editable=loCanWork(st),pendingHere=editable&&LO.pending?.station===st.id;
    const supervised=editable&&st.supervisedComplete;
    const plan=(r.prepared||[]).find(p=>p.line===st.line);
    const pauseControl=loAllButton(r)+(r.manage&&plan?loStartButton(plan):'');
    const linePaused=lineWaiting.some(batch=>!!batch.paused_at);
    const status=r.allPausedAt?'전체 멈춤':b?.paused_at?'제조건 일시정지':b?.sourceChanged?'원본 변경 확인 필요':pendingHere?'완료 결과 확인 필요':u?'':preview?'시작 대기 · 사양 미리보기':linePaused?'일시정지된 배치 있음':lineWaiting.length?'앞 공정 대기':'배치 대기';
    const seatNumber=loSeatLabel(st);
    let root=document.getElementById('loWork');if(!root){root=document.createElement('section');root.id='loWork';root.tabIndex=-1;document.body.append(root);}
    document.body.classList.add('lo-work-open');
    const swNo=loSwNo(st),EN={cpu:'CPU',메인보드:'MAINBOARD',메모리:'MEMORY',ssd:'STORAGE',그래픽카드:'GRAPHICS',vga:'GRAPHICS',gpu:'GRAPHICS',파워:'POWER',케이스:'CASE',cpu쿨러:'COOLER'};
    const dflt=loStageDefault(loLineStages(st.line),+st.stage),items=Array.isArray(stage?.items)&&stage.items.length?stage.items:dflt?dflt.items:(instructions?String(instructions).split(/\n+/).map(x=>x.trim()).filter(Boolean):[]);
    const per=(600-10*Math.max(0,items.length-1))/Math.max(1,items.length),fs=Math.max(22,Math.min(46,Math.floor(per*.52)));
    const specs=meta?.specs||[],isCool=x=>loPartKey(x.kind)==='cpu쿨러',ordered=[];
    specs.forEach(x=>{if(!isCool(x))ordered.push(x);if(loPartKey(x.kind)==='cpu')specs.filter(isCool).forEach(c=>ordered.push(c));});
    if(!specs.some(x=>loPartKey(x.kind)==='cpu'))specs.filter(isCool).forEach(c=>ordered.push(c));
    const letters=t=>[...t].map(c=>`<b>${esc(c)}</b>`).join('');
    // v33.15 : 사양표 수량은 주문 전체 수량 → 1세트 수량으로 나눠 보여 줌 (기준: 주문 제조 개수 → 메인보드·케이스·CPU 행 수량 → 이 작업 수량)
    const baseQ=(()=>{const snapQ=+((b||next)?.snapshot?.q)||0;if(snapQ>0)return snapQ;
      for(const k of ['메인보드','케이스','cpu']){const row=specs.find(x=>loPartKey(x.kind)===k&&+x.q>0);if(row)return +row.q;}
      return +((b||next||preview)?.q)||0;})();
    const perSet=q=>{const n=parseFloat(q);if(!(n>=0)||String(q).trim()==='')return '';if(!(baseQ>0))return n;const v=n/baseQ;return Number.isInteger(v)?v:Math.round(v*10)/10;};
    const specRows=ordered.map(x=>{const key=loPartKey(x.kind),cool=key==='cpu쿨러'&&ordered.some(y=>loPartKey(y.kind)==='cpu'),en=EN[key],q=String(x.q??'');
      const catCell=cool?'':key==='cpu'&&ordered.some(isCool)?`<td class="c" rowspan="${1+ordered.filter(isCool).length}"><div class="cat"><span class="l">${letters('CPU')}</span><em>+ COOLER</em></div></td>`:`<td class="c"><div class="cat"><span class="l">${letters(en||String(x.kind||'').replace(/\s+/g,''))}</span></div></td>`;
      const fc=focus.includes(key)||(cool&&focus.includes('cpu'));
      const pq=perSet(q);   // v33.15 : 사양표 수량 = 1세트 기준 (본체 20대여도 메모리 2개)
      return `<tr style="--h:${loPartHue(x.kind)}">${catCell}<td class="n f">${esc(x.name)}</td><td class="k">${esc(x.code||'—')}</td><td class="q">${pq>=2?`<span class="hi">${esc(pq)}</span>`:esc(pq===''?'미기록':pq)}</td></tr>`;}).join('')||'<tr><td colspan="4">앞 공정의 완료 또는 제조건 배치를 기다리고 있습니다.</td></tr>';
    // v33.15 : 현재 작업 숫자 유지 — 이 자리에서 마지막으로 진행한 번호를 같은 제조건이 이어지는 동안 계속 보여 줌 (모니터 창들이 같이 쓰도록 localStorage)
    const monBtns=loMonSeat&&r.manage&&(+st.stage===loLineStages(st.line).length-1)?`<div class="nw-mbtns"><button type="button" class="nw-go" data-lo-startall ${loCanStart()&&(r.prepared||[]).length?'':'disabled'}>▶ 작업 시작</button><button type="button" class="nw-st" data-lo-toggle-all ${r.batches.some(b=>b.final<b.q&&(r.allPausedAt?b.paused_by_all:!b.paused_at))?'':'disabled'}>${r.allPausedAt?'▶ 전체 재개':'⏸ 전체 멈춤'}</button></div>`:'';   // v33.26 : 모니터 창 전용 시작·멈춤 버튼
    const seqKey=(r.practice?'p:':'r:')+st.id;let seqShown=null;
    try{const all=JSON.parse(localStorage.getItem('loLastSeq')||'{}')||{},c=all[seqKey];
      if(u&&b){seqShown={seq:u.seq,q:b.q};if(!c||c.b!==b.id||c.seq!==u.seq){all[seqKey]={b:b.id,seq:u.seq};localStorage.setItem('loLastSeq',JSON.stringify(all));}}
      else if(c){const cb=r.batches.find(x=>x.id===c.b),other=(next&&next.id!==c.b)||(preview&&preview.id!==c.b);
        if(cb&&!other)seqShown={seq:c.seq,q:cb.q};}
    }catch(e){if(u&&b)seqShown={seq:u.seq,q:b.q};}
    // v33.28 : 화면 전체 상태 띠 — 전체 멈춤(주황) · 작업 준비중(파랑, 작업준비 저장 후 시작 전) · 작업 종료(빨강, 이 라인 모두 완료)
    const pmode=r.allPausedAt?'pause':(!u&&!pendingHere&&!lineWaiting.length)?(preview?'prep':(r.batches.some(x=>x.line===st.line)?'end':'')):'';
    const cautionText=caution||'',dur=Math.max(12,Math.round(cautionText.length*0.35+10));
    const stateLine=supervised?' · 담당자 대신 완료 가능':editable?'':' · 조회 전용';
    const html=`<div class="nw-canvas">${pmode?`<div class="nw-pband">${{pause:'⏸ 전체 멈춤<small>재개되면 이어서 진행</small>',prep:'작업 준비중<small>준비 완료 · 곧 시작합니다</small>',end:'✓ 작업 종료<small>'+(seqShown&&seqShown.seq>=seqShown.q?seqShown.seq+' / '+seqShown.q+' 완료':'이 라인 작업을 모두 마쳤습니다')+'</small>'}[pmode]}</div>`:''}<div class="nw-head"><div class="nw-who"><span class="no"><b>${esc(swNo||seatNumber)}</b>번 모니터</span><span class="nm">${esc(st.assignedName||'미배정')}</span><span class="ln">${esc(loLineName(st.line))} · ${esc(st.id)}${stateLine}</span></div><div class="nw-chips"><div class="nw-chip"><span class="cv"><small>제조</small><b>${esc(identity?.no||'—')}</b></span></div><div class="nw-chip"><span class="cv"><small>현재 작업</small><b>${seqShown?`${seqShown.seq}<span> / ${seqShown.q}</span>`:preview?`—<span> / ${preview.q}</span>`:next?`—<span> / ${next.q}</span>`:'—'}</b></span></div><div class="nw-chip code"><span class="cv"><small>제품코드</small><b>${esc(meta?.code||'—')}</b></span></div></div></div>
    <div class="nw-grid"><aside class="nw-steps"><div class="nw-title"><small>작업내용</small><h1>${esc(stage?.name||'공정')}</h1>${status?`<div class="lo-work-state">${status}</div>`:''}${monBtns}</div><ol style="font-size:${fs}px">${items.map((t,k)=>`<li><i style="width:${Math.round(fs*1.17)}px;height:${Math.round(fs*1.17)}px;font-size:${Math.round(fs*.65)}px">${k+1}</i><span>${esc(t)}</span></li>`).join('')}</ol></aside>
    <div class="nw-right"><section class="nw-spec"><div class="nw-model">${esc(identity?.model||'대기 작업 없음')}</div><div class="nw-tblwrap"><table class="nw-tbl"><colgroup><col style="width:15%"><col><col style="width:11%"><col style="width:6%"></colgroup><thead><tr><th class="sp">구분</th><th class="sp">제품명</th><th>제품코드</th><th>수량</th></tr></thead><tbody>${specRows}</tbody></table></div></section>
    <section class="nw-clock lo-stopwatch" data-running="${!!u?.readyAt&&!b?.paused_at}" data-paused="${!!b?.paused_at}"><div class="nw-clk-main"><div class="nw-lbl">⏱ 소요시간</div><div id="loElapsed" class="lo-elapsed" role="timer" aria-label="소요시간">${['분','초','1/10초'].map((label,k)=>`${k?'<span aria-hidden="true">:</span>':''}<span class="lo-time-part"><b data-lo-time>00</b><small>${label}</small></span>`).join('')}</div>${expectedSeconds>0?`<div class="nw-std"><div id="loBar" class="hp ok" data-seconds="${expectedSeconds}"><i></i><u></u><span class="tx"><b>${expectedSeconds}</b>초 <small>/ ${expectedSeconds}초</small></span></div></div>`:''}
    ${b?.paused_at?'<div class="nw-note">일시정지 · 재개하면 이어서 측정</div>':''}${pendingHere?'<div class="lo-result" role="status">이전 완료 요청의 결과를 확인하세요.</div><button id="loRetry" class="lo-retry">완료 결과 다시 확인</button>':''}<p id="loWorkConnection" class="nw-note" role="status" hidden>연결을 확인 중입니다. 연결이 복구되면 완료 처리가 가능합니다.</p></div>
    <div class="nw-sw${loHalfOn(st,u)?' half':''}" id="loSw" data-pressed="${Date.now()<(LO.swUntil||0)}">${LO_SW_SVG.replace(/@N/g,esc(swNo||seatNumber))}<div class="nw-half" aria-live="polite"><b>1/2</b><small>한 번 더 누르세요</small></div></div>${editable?`<button id="loDone" class="lo-done" hidden ${u?'':'disabled'}>✓</button>`:''}</section></div></div>
    ${cautionText?`<div class="nw-caution"><b>⚠ ${defaultCaution?'라인 기본 주의사항':'주의사항'}</b><div class="nw-tick"><span style="--dur:${dur}s">${esc(cautionText)}</span></div></div>`:''}</div>`;
    root.classList.add('nw');['pause','prep','end'].forEach(k=>root.classList.toggle('nw-pm-'+k,k===pmode));   // v33.27 : 전체 멈춤 — 위 띠 + 노란 테두리 + 어둡게
    if(LO.nwHtml===html&&root.firstElementChild){loNwScale(root);loTick();loStatus();return;}
    LO.nwHtml=html;root.innerHTML=html;loNwScale(root);loFitSpecNames(root);
    loBindControls(root);$$('[data-lo-startall]',root).forEach(button=>button.onclick=()=>loStartAll(button));
    if(editable)$('#loDone',root).onclick=()=>loComplete();
    if($('#loRetry',root))$('#loRetry',root).onclick=()=>loComplete(true);
    if(!document.querySelector('.modal-bg'))root.focus({preventScroll:true});
    loTick();loStatus();
  }
  function loTick() {
    const el=document.getElementById('loElapsed');
    if(!el)return;
    const unit=loWorkUnit(loCurrentSeat()),batch=LO.data?.batches.find(b=>b.id===unit?.batchId);
    const activeAt=Date.parse(unit?.activeAt||unit?.readyAt);
    const pausedAt=Date.parse(batch?batch.paused_at:unit?.pausedAt);
    const until=Number.isFinite(pausedAt)?pausedAt:Date.now()+LO.offset;
    const centiseconds=Number.isFinite(activeAt)?Math.max(0,Math.floor((until-activeAt)/10)):0;
    const bar=document.getElementById('loBar');
    if(bar){
      const total=Number(bar.dataset.seconds),sec=Math.floor(centiseconds/100);
      if(bar.dataset.sec!==String(sec)){   // 1초에 한 번만 갱신 (가벼움)
        bar.dataset.sec=String(sec);
        const over=sec>=total,left=Math.max(0,total-sec),pct=left/total*100;
        bar.className='hp '+(over?'over':pct>50?'ok':pct>=20?'mid':'low');
        bar.firstElementChild.style.transform=`scaleX(${over?1:Math.max(0,(left-1)/total)})`;
        bar.lastElementChild.innerHTML=over?`<b>+${sec-total}</b>초 <small>초과 / ${total}초</small>`:`<b>${left}</b>초 <small>/ ${total}초</small>`;
        el.closest('.lo-stopwatch').dataset.overdue=String(over);
      }
    }
    const parts=[Math.floor(centiseconds/6000),Math.floor(centiseconds/100)%60,Math.floor(centiseconds/10)%10];   // v33.34 : 1/100초 → 1/10초 (한 자리)
    el.querySelectorAll('[data-lo-time]').forEach((field,i)=>{
      const display=String(parts[i]).padStart(i===2?1:2,'0');
      if(field.textContent!==display)field.textContent=display;
    });
  }
  async function loComplete(retry, central) {
    if(LO.busy)return 'rejected';
    const st=loCurrentSeat();
    if(!loCanWork(st))return 'rejected';
    const b=LO.data?.batches.find(x=>x.id===st.current?.batchId);
    if(!retry&&(!st.current||b?.paused_at||b?.sourceChanged||LO.pending||!(lopOn()||(LO.online&&LO.notifyConnected))||navigator.onLine===false||Date.now()<LO.blockedUntil))return 'rejected';
    if(retry&&LO.pending?.station!==st.id)return 'rejected';
    if(central&&(!loCentralReady(st)||!loCentralSame(central.Work,loCentralWork(st))))return 'rejected';
    const req=retry?LO.pending:Object.assign({},st.current,{station:st.id,requestId:central?.ID||loId(),cfgVer:LO.data.cfgVer});
    const epoch=LO.epoch,tk=S.token,uid=S.me?.id;
    LO.pending=req;try{sessionStorage.setItem('linePending',JSON.stringify({uid,request:req}));}catch(e){}LO.busy=true;LO.blockedUntil=Date.now()+1000;loStatus();
    try {
      await loCall('complete',req);
      if(epoch!==LO.epoch||tk!==S.token||uid!==S.me?.id)return 'saved';
      LO.pending=null;try{sessionStorage.removeItem('linePending');}catch(e){}
      await loRefresh(epoch,true);
      return 'saved';
    }catch(e){if(epoch!==LO.epoch||tk!==S.token)return e.serverRejected?'rejected':'uncertain';LO.online=false;
      if(e.serverRejected){LO.pending=null;try{sessionStorage.removeItem('linePending');}catch(e){}await loRefresh(epoch,true);}
      // A definite rejection may be discarded only after explicit user action; uncertain transport failures keep the original request.
      loDrawWork();toast(e.message,true);
      return e.serverRejected?'rejected':'uncertain';
    }finally{if(epoch===LO.epoch&&tk===S.token){LO.busy=false;LO.blockedUntil=Date.now()+900;loDrawWork();loStatus();if(LO.notifyDirty)loSyncFromNotification(epoch);}}
  }
  function loSwitchConfig() {
    modal(`<h3>이 PC 스위치 입력 설정</h3><p>키보드 HID 방식 기기의 실제 입력을 이곳에서 확인하세요. 연결 기기·키는 아직 현장 검증 전입니다.</p><p>현재 키: <b id="loKeyNow"></b></p><button id="loCapture">다음 입력 키 감지</button><button id="loKeyOff">키 입력 사용 안 함</button><div class="note">전용 작업대에 포커스가 있을 때만 작동합니다. 입력칸·설정창·반복 입력은 완료로 처리하지 않습니다.</div><div class="acts"><button data-c>닫기</button></div>`,(bg,close)=>{
      let capture=false;const show=()=>$('#loKeyNow',bg).textContent=localStorage.getItem('lineSwitchCode')||'미설정';show();
      const listen=e=>{if(!capture)return;e.preventDefault();e.stopImmediatePropagation();if(['Escape','Tab','ShiftLeft','ShiftRight','ControlLeft','ControlRight','AltLeft','AltRight','MetaLeft','MetaRight'].includes(e.code))return;localStorage.setItem('lineSwitchCode',e.code);capture=false;show();$('#loCapture',bg).textContent='다음 입력 키 감지';};
      if(document.fullscreenElement?.id==='loWork')document.getElementById('loWork').append(bg);
      bg.addEventListener('keydown',listen,true);$('#loCapture',bg).onclick=()=>{capture=true;$('#loCapture',bg).textContent='스위치를 한 번 눌러 주세요';bg.tabIndex=-1;bg.focus();};$('#loKeyOff',bg).onclick=()=>{localStorage.removeItem('lineSwitchCode');show();};$('[data-c]',bg).onclick=()=>{close();document.getElementById('loWork')?.focus();};
    });
  }
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&LO.seat&&!loMonSeat&&!document.querySelector('.modal-bg')){loCloseWork();return;}   // v33.26 : 모니터 창은 Esc로 닫히지 않음
    const key=localStorage.getItem('lineSwitchCode');if(!key||e.code!==key||!LO.seat||!document.getElementById('loWork')||document.hidden)return;
    if(!document.getElementById('loWork').contains(e.target)||e.target.closest?.('input,textarea,select,[contenteditable="true"],.modal-bg')||document.querySelector('.modal-bg')||e.ctrlKey||e.altKey||e.metaKey)return;
    const st=loCurrentSeat();
    if(!loCanWork(st))return;
    e.preventDefault();if(st.supervisedComplete||e.repeat||LO.held.has(e.code))return;LO.held.add(e.code);loSwFlash();loComplete();
  });
  document.addEventListener('keyup',e=>{if(LO.held.has(e.code)){e.preventDefault();LO.held.delete(e.code);LO.blockedUntil=Math.max(LO.blockedUntil,Date.now()+400);}});
  window.addEventListener('blur',()=>{LO.held.clear();LO.blockedUntil=Date.now()+1000;});
  window.addEventListener('offline',()=>{LO.online=false;loStatus();});
  window.addEventListener('online',()=>{if(S.view==='line')loRefresh(LO.epoch,true);});
  document.addEventListener('visibilitychange',()=>{if(S.view==='line'){LO.online=false;loStatus();if(!document.hidden)loRefresh(LO.epoch,true);}});

  function loSourceBaseParts(item) {
    return [['케이스',item.case],['쿨러',item.cooler],['파워',item.psu]]
      .filter(([,name])=>typeof name==='string'&&name.trim())
      .map(([kind,name])=>({kind,name}));
  }
  function loSourceSpec(row) {
    const original=row.item.ops||{};
    const saved=row.meta||{};
    const current=row.meta||original;
    const serials=Array.isArray(saved.serials)?saved.serials:(original.serials||[]);
    const raw=current.raw||(!saved.specs?.length&&original.raw)||'';
    const parsed=raw&&(!current.specs?.length||!current.code)?loParseSpecs(raw):null;
    const specs=(saved.specs?.length?saved.specs:original.specs?.length?original.specs:parsed?.specs||[])
      .filter(part=>loSpecPartName(part.name));
    const code=saved.code||original.code||parsed?.code||'';
    return {...current,raw,specs,code,serials};
  }
  function loSourceSpecLabel(row) {
    const count=loSourceSpec(row).specs.length;
    if(count)return `전체 사양 ${count}개`;
    const basic=loSourceBaseParts(row.item).length;
    return basic?`기본 부품 ${basic}개 · 전체 사양 미저장`:'전체 사양 미저장';
  }
  async function loSources(date,rowId,guide) {
    try {
      const dt=date||LO.date,r=await loCall('sources',{date:dt});LO.sourceRows=r.rows;
      if(guide)guide.date=dt;
      if(rowId){const row=r.rows.find(x=>x.item.id===rowId);return row?loMeta(dt,row,guide):toast('사양을 편집할 원본 제조건을 찾을 수 없습니다.',true);}
      modal(`<div class="lo-guide-head"><h3 id="loSourceTitle">${guide?'제조건 선택':'저장된 제조건 준비'}</h3>${guide?loGuideProgress(3):''}</div><div class="lo-guide-body"><div class="note">${guide?`${esc(loLineName(guide.line))}에 배치할 제조건을 선택하세요.`:'기존 라인생산에서 저장한 제조건을 고르고 사양과 배치 조건을 확인하세요. 준비 완료 후 상황판에서 작업을 시작할 수 있습니다.'} 실적 저장·확정과 별개입니다.</div><label>원본 일자 <input type="date" id="loSrcDate" value="${esc(dt)}"></label><div id="loSrcRows" class="lo-source-list">${r.rows.map((x,i)=>`<button data-lo-source="${i}"><span class="lo-source-number">${i+1}</span><b>${esc(x.item.no||'제조번호 없음')} · ${esc(x.item.model||'모델명 없음')}</b><span>원본 ${esc(x.item.q)} · 배치 ${x.allocated} · 잔여 ${Math.max(0,(+x.item.q||0)-x.allocated)} · ${loSourceSpecLabel(x)}</span><small>${x.registeredAt?esc(loStamp(x.registeredAt))+' ('+esc(x.registeredBy||'—')+')':'등록 정보 없음'}</small></button>`).join('')||'<p>이 일자에 저장된 제조건이 없습니다.</p>'}</div></div><div class="lo-guide-foot"><div class="acts"><button data-c>${guide?'이전 · 담당자 확인':'닫기'}</button>${guide?'<button type="button" id="loSourceClose">닫기</button>':''}</div></div>`,(bg,close)=>{
        bg._lock=true;
        if(guide)loGuideNav(bg,guide,3,close,()=>true);
        $('#loSrcDate',bg).onchange=e=>{const d=e.target.value;if(guide){guide.date=d;guide.rowId=null;guide.finalDraft=null;loSaveGuideDraft(guide,3);}close();loSources(d,null,guide);};
        $$('[data-lo-source]',bg).forEach(b=>b.onclick=()=>{const x=r.rows[+b.dataset.loSource];if(guide){if(guide.rowId!==x.item.id)guide.finalDraft=null;guide.rowId=x.item.id;loSaveGuideDraft(guide,4);}close();loMeta(dt,x,guide);});
        $('[data-c]',bg).onclick=()=>{if(guide)loGuideMove(guide,2,close);else close();};
        if(guide)$('#loSourceClose',bg).onclick=()=>{loSaveGuideDraft(guide,3);close();};
      },'wide lo-guide-dialog');
    }catch(e){toast(e.message,true);}
  }
  function loMeta(dt, row, guide) {
    const item = row.item;
    if(guide){guide.rowId=item.id;guide.date=dt;}
    const draft=guide?.finalDraft?.rowId===item.id&&guide.finalDraft.date===dt?guide.finalDraft:null;
    const initial = draft?.meta||loSourceSpec(row);
    const baseParts = initial.specs.length ? [] : loSourceBaseParts(item);
    const meta = JSON.parse(JSON.stringify(initial));
    const remaining = Math.max(0, (+item.q || 0) - row.allocated);
    const qtyLimit = Math.min(5000,remaining);
    const nextRank = 1 + Math.max(0, ...(LO.data?.batches || []).map(batch => batch.rank));
    const cfg = guide?.cfg || LO.data.cfg;
    const launchLine = guide ? cfg.lines.find(line => line.id === guide.line) : null;
    modal(`
      <div class="lo-meta-head">
        <h3 id="loMetaTitle">${guide?'작업 시작 전 최종 확인':'제조건 사양 · 시리얼 목록'}</h3>
        ${guide?loGuideProgress(4):''}
        <div class="lo-meta-identity"><strong>${esc(item.model || '모델명 없음')}</strong><label class="lo-meta-code">모델 제품코드<input id="loModelCode" value="${esc(meta.code || '')}" maxlength="100" placeholder="미등록"></label></div>
        <p>제조번호 <b>${esc(item.no)}</b> · 원본 ${esc(item.q)}대${guide?` · 배치 가능 ${remaining}대`:''}</p>
      </div>
      <div class="lo-meta-body">
        ${guide?`<div class="lo-guide-summary"><b>작업 순서 · 담당자</b><br>${loLineStages(guide.line,cfg).map((stage,i)=>`${esc(loStageNumber(loLineStages(guide.line,cfg),i))} ${esc(stage.name)} · ${loStageSeats(guide.line,i,cfg.stations).filter(st=>st.userId).map(st=>esc(LO.data.users.find(u=>u.id===st.userId)?.name||'기존 담당자')).join(', ')}`).join(' → ')}</div>`:''}
        <fieldset class="lo-meta-edit">
          <details class="lo-meta-section lo-guide-review" ${!guide||!initial.specs.length?'open':''}>
            <summary>부품 사양 확인 ${initial.specs.length?'· '+initial.specs.length+'개':'· 입력 필요'}</summary>
            ${baseParts.length ? `<div class="lo-meta-original"><b>라인생산에 저장된 부품</b><ul>${baseParts.map(part => `<li><b>${part.kind}</b> ${esc(part.name)}</li>`).join('')}</ul><p>위 항목은 참고용입니다. 전체 사양표는 관리툴에서 붙여넣으세요.</p></div>` : ''}
            <details class="lo-meta-paste" ${!initial.specs.length||!initial.serials.length?'open':''}>
              <summary>사양 보완·교체</summary>
              ${!initial.specs.length||!initial.serials.length?'<p class="lo-meta-help">부품 사양 또는 시리얼이 누락된 경우 주문서를 확인해 보완하세요.</p>':''}
              <label>관리툴 사양표 붙여넣기<textarea id="loSpecRaw" rows="2" placeholder="사양표를 붙여넣으면 부품과 시리얼을 자동으로 읽습니다."></textarea></label>
              <div class="lo-guide-tools"><button type="button" id="loSpecParse">사양 읽기</button><p id="loSpecReadStatus" class="lo-meta-help" aria-live="polite"></p></div>
            </details>
            <div class="lo-scroll lo-meta-parts"><table class="list">
              <thead><tr><th>구분</th><th>제품명 · 사양</th><th>제품코드</th><th>수량</th><th></th></tr></thead>
              <tbody id="loSpecEdit"></tbody>
            </table></div>
            <button class="lo-meta-add" id="loSpecAdd">+ 부품 행 추가</button>
          </details>
          <details class="lo-meta-section lo-reference-serials">
            <summary>주문서 시리얼 참고 목록 <span id="loSerialCount"></span></summary>
            <p class="lo-meta-help">라인 배정이나 공정 완료에는 쓰지 않으며, 원본 주문서 검수에 사용합니다.</p>
            ${row.registeredAt?'<p class="lo-meta-help">원본 등록 '+esc(loStamp(row.registeredAt))+' · '+esc(row.registeredBy||'—')+'</p>':''}
            <div class="lo-meta-serial-tools">
              <p id="loSerialMsg" class="lo-meta-help" aria-live="polite"></p>
              <div id="loSerialNav" class="lo-meta-serial-nav" hidden><button type="button" id="loSerialPrev">이전</button><span id="loSerialRange" aria-live="polite"></span><button type="button" id="loSerialNext">다음</button></div>
            </div>
            <ol id="loSerialGrid" class="lo-meta-serial-grid" aria-label="주문서 시리얼"></ol>
            <details class="lo-meta-serial-editor" ${guide?'hidden':''}><summary>참고 목록 편집</summary><label><span class="lo-meta-help">시리얼은 한 줄에 하나씩 입력하세요.</span><textarea id="loSerialRaw" rows="5"></textarea></label></details>
          </details>
        </fieldset>
      </div>
      <div class="lo-meta-footer">
        <div class="lo-meta-save">
          <p id="loMetaStatus" class="lo-meta-status" aria-live="polite"></p>
          <button data-c>${guide?'이전 · 제조건 선택':'닫기'}</button>${guide?'':'<button id="loMetaSave" class="primary">사양 · 목록 저장</button>'}
        </div>
        ${guide?`<h4>실제 라인 투입 수량</h4>
        <div class="lo-meta-deploy">
          <label>작업할 라인<input value="${esc(loLineName(launchLine.id))}" readonly></label>
          <div class="lo-qty-field"><label class="lo-qty-required" for="loBatchQty">이번에 투입할 수량 <small>필수</small></label>
            <div class="lo-qty-controls"><input type="number" min="1" max="${qtyLimit}" id="loBatchQty" value="${esc(draft?.q??guide.preparation?.request.q??'')}" placeholder="수량 입력" inputmode="numeric" required aria-describedby="loBatchAssignmentStatus">
            ${remaining>0&&remaining<=qtyLimit?`<label class="lo-qty-all"><input type="checkbox" id="loBatchQtyAll"> 전체 ${remaining}대 투입</label>`:''}</div></div>
          <label>작업 순서 (작을수록 먼저)<input type="number" min="1" id="loBatchRank" value="${esc(draft?.rank??guide.preparation?.request.rank??nextRank)}"></label>
          <button id="loBatchPrepare" class="primary" disabled>저장 후 닫기</button>
        </div>
        <p id="loBatchAssignmentStatus" class="lo-meta-help" aria-live="polite"></p>`:''}
      </div>`, (bg, close) => {
      const dialog = $('.lo-meta-modal', bg);
      dialog.setAttribute('role', 'dialog');
      dialog.setAttribute('aria-modal', 'true');
      dialog.setAttribute('aria-labelledby', 'loMetaTitle');
      const editor = $('.lo-meta-edit', bg);
      const table = $('#loSpecEdit', bg);
      const raw = $('#loSpecRaw', bg);
      const codeInput = $('#loModelCode', bg);
      const pasteStatus = $('#loSpecReadStatus', bg);
      const serialInput = $('#loSerialRaw', bg);
      const serialGrid = $('#loSerialGrid', bg);
      const serialNav = $('#loSerialNav', bg);
      const serialPrev = $('#loSerialPrev', bg);
      const serialNext = $('#loSerialNext', bg);
      const serialRange = $('#loSerialRange', bg);
      const save = $('#loMetaSave', bg);
      const prepare = $('#loBatchPrepare', bg);
      const qty = $('#loBatchQty', bg);
      const allQty = $('#loBatchQtyAll', bg);
      const rank = $('#loBatchRank', bg);
      const status = $('#loMetaStatus', bg);
      const assignmentStatus = $('#loBatchAssignmentStatus', bg);
      let saved = !!meta.specs.length && meta.specs.length === row.meta?.specs?.length && meta.code === (row.meta.code || '');
      let metaVer = row.meta?.ver || 0;
      let busy = false;
      serialInput.value = draft?.serialText??(meta.serials || []).join('\n');
      const preparationId=draft?.id||guide?.preparation?.id||loId();
      let serialPage = 0;
      const serialPageSize = 40;

      const updateControls = () => {
        editor.disabled = busy;
        codeInput.disabled = busy;
        serialInput.disabled=busy;
        if(save)save.disabled = busy;
        if(guide){
          const qtyEmpty=qty.value===''&&!qty.validity.badInput;
          const validQty=Number.isInteger(+qty.value)&&+qty.value>=1&&+qty.value<=qtyLimit;
          const validRank=rank.value!==''&&Number.isInteger(+rank.value)&&+rank.value>=1;
          const missing=loMissingAssignments(guide.line,cfg);
          qty.disabled=rank.disabled=busy;
          prepare.disabled=busy||!validQty||!validRank||!!missing.length||!!LO.starting;
          if(allQty){
            allQty.disabled=busy;
            allQty.checked=validQty&&+qty.value===remaining;
          }
          qty.closest('.lo-qty-field').dataset.qtyState=validQty?'valid':qtyEmpty?'required':'invalid';
          qty.setAttribute('aria-invalid',String(!validQty&&!qtyEmpty));
          assignmentStatus.classList.toggle('lo-error',!!missing.length||(!validQty&&!qtyEmpty));
          assignmentStatus.textContent=missing.length?'담당자 배정 필요 · '+missing.join(', ')
            :!qtyLimit?'배치 가능한 수량이 없습니다.'
            :qtyEmpty?'이번에 투입할 수량을 입력해 주세요. (최대 '+qtyLimit+'대)'
            :!validQty?'1~'+qtyLimit+' 사이의 정수로 입력해 주세요.'
            :'투입 '+qty.value+'대 · 남는 수량 '+(remaining-Number(qty.value))+'대';
        }
        $('[data-c]', bg).disabled = busy;
        status.dataset.saved = String(saved);
        status.textContent = guide?'[저장 후 닫기]를 누르면 시작 대기로 저장됩니다.'
          : saved?'저장한 사양과 목록은 다음 배치에 적용됩니다.':'사양과 목록을 확인한 뒤 저장하세요. 저장한 변경은 다음 배치에 적용됩니다.';
      };
      const markUnsaved = () => { saved = false; updateControls(); };
      const collect = () => {
        meta.specs = $$('[data-part-row]', table).map(tr => {
          const [kind, name, code, q] = $$('input', tr).map(field => field.value.trim());
          return { kind, name, code, q };
        });
        meta.code = codeInput.value.trim();
      };
      const draw = () => {
        table.innerHTML = meta.specs?.length ? meta.specs.map((part, index) => `<tr data-part-row>
          <td><input value="${esc(part.kind)}" aria-label="부품 구분"></td>
          <td><input value="${esc(part.name)}" aria-label="제품명"></td>
          <td><input value="${esc(part.code || '')}" aria-label="제품코드"></td>
          <td><input value="${esc(part.q || '')}" aria-label="수량"></td>
          <td><button data-lo-del="${index}">삭제</button></td>
        </tr>`).join('') : '<tr><td colspan="5" class="lo-meta-empty">불러온 부품 사양이 없습니다. 위 사양표를 붙여넣거나 부품 행을 추가하세요.</td></tr>';
        $$('[data-lo-del]', table).forEach(button => button.onclick = () => {
          collect();
          meta.specs.splice(+button.dataset.loDel, 1);
          draw();
          markUnsaved();
        });
      };
      const readSerials = () => {
        const parsed = loParseSerials(serialInput.value);
        const message = $('#loSerialMsg', bg);
        message.textContent = `목록 ${parsed.serials.length}개 / 원본 ${item.q}개 · 중복 ${parsed.duplicates.length}개 · 미인식 ${parsed.unknown.length}행`;
        message.classList.toggle('lo-error', !!(parsed.duplicates.length || parsed.unknown.length));
        const total=parsed.serials.length;
        $('#loSerialCount',bg).textContent='· '+total+'개';
        serialPage=Math.max(0,Math.min(serialPage,Math.ceil(total/serialPageSize)-1));
        const start=serialPage*serialPageSize;
        serialGrid.innerHTML = parsed.serials.slice(start,start+serialPageSize).map((serial,i)=>`<li><small>${start+i+1}</small><code>${esc(serial)}</code></li>`).join('');
        serialNav.hidden=total<=serialPageSize;
        serialPrev.disabled=!serialPage;
        serialNext.disabled=start+serialPageSize>=total;
        serialRange.textContent=total?`${start+1}–${Math.min(start+serialPageSize,total)} / ${total}`:'';
        return parsed;
      };
      draw();
      readSerials();
      updateControls();
      if(draft)raw.value=draft.raw||'';
      editor.addEventListener('input', markUnsaved);
      codeInput.oninput=markUnsaved;
      serialInput.oninput=()=>{serialPage=0;readSerials();updateControls();};
      serialPrev.onclick=()=>{serialPage--;readSerials();};
      serialNext.onclick=()=>{serialPage++;readSerials();};
      if(guide){
        qty.oninput=updateControls;
        rank.oninput=updateControls;
        if(allQty)allQty.onchange=()=>{
          qty.value=allQty.checked?String(remaining):'';
          updateControls();
        };
      }
      const parseRaw = () => {
        if(!raw.value.trim())return false;
        const parsed = loParseSpecs(raw.value);
        if(!parsed.specs.length){pasteStatus.textContent='부품 사양을 읽지 못했습니다. 붙여넣은 표를 확인하세요.';pasteStatus.classList.add('lo-error');return false;}
        if(parsed.number&&item.no&&String(parsed.number)!==String(item.no)){pasteStatus.textContent='선택한 제조번호와 주문서의 제조번호가 다릅니다.';pasteStatus.classList.add('lo-error');return false;}
        meta.specs = parsed.specs;
        meta.raw = parsed.raw;
        if (parsed.code) codeInput.value = parsed.code;
        if (parsed.serials?.length) {
          const available=new Set(parsed.serials);for(const sn of selected)if(!available.has(sn))selected.delete(sn);
          serialInput.value = parsed.serials.join('\n');
          serialPage=0;
          readSerials();
        }
        raw.value='';
        pasteStatus.classList.remove('lo-error');
        pasteStatus.textContent=`부품 ${parsed.specs.length}개를 불러왔습니다.${parsed.serials?.length?` 전산 시리얼 ${parsed.serials.length}개.`:''}`;
        draw();
        markUnsaved();
        return true;
      };
      $('#loSpecParse', bg).onclick=parseRaw;
      raw.onpaste=event=>{
        loPasteSpecClipboard(event);
        if(event.defaultPrevented)parseRaw();
        else setTimeout(()=>{if(raw.isConnected)parseRaw();},0);
      };
      $('#loSpecAdd', bg).onclick = () => {
        collect();
        meta.specs.push({ kind: '기타', name: '', code: '', q: '' });
        draw();
        markUnsaved();
      };
      const saveMeta = async () => {
        if(raw.value.trim()&&!parseRaw())return false;
        collect();
        const parsed = readSerials();
        if (!meta.specs.length) return toast('전체 사양을 입력하세요', true);
        if (parsed.unknown.length) return toast('인식되지 않은 시리얼 행을 확인하세요', true);
        busy = bg._lock = true;
        updateControls();
        try {
          const result = await loCall('meta', { date: dt, rowId: item.id, metaVer, referenceOnly:true, serialMode:'reference', meta: { ...meta, serials: parsed.serials } });
          metaVer = result.metaVer;
          saved = true;
          if(!guide){
            await loRefresh(LO.epoch, true);
            toast('전체 사양과 전산 목록을 저장했습니다');
          }
          return true;
        } catch (error) { toast(error.message, true); }
        finally { busy = bg._lock = false; updateControls(); }
      };
      if(save)save.onclick = saveMeta;
      if(prepare)prepare.onclick = async () => {
        updateControls();
        if(prepare.disabled||raw.value.trim()&&!parseRaw())return;
        collect();
        const parsed=readSerials();
        if(!meta.specs.length)return toast('전체 사양을 입력하세요',true);
        busy=bg._lock=true;updateControls();
        try{
          await loCall('prepare',{date:dt,rowId:item.id,sourceHash:row.sourceHash,batchId:preparationId,line:guide.line,q:+qty.value,rank:+rank.value,metaVer,
            cfgVer:guide.ver,...(guide.dirty?{cfg:guide.cfg}:{}),stageTexts:loGuidePhrases(guide,loLineStages(guide.line,guide.cfg)),serialMode:'reference',meta:{...meta,serials:parsed.serials}});
          try{sessionStorage.removeItem(loDraftKey());}catch(e){}
          close();await loRefresh(LO.epoch,true);toast('작업준비를 저장했습니다. 시작 대기 중입니다.');
        }catch(error){toast(error.message,true);}
        finally{busy=false;bg._lock=!!guide;updateControls();}
      };
      const stash=()=>{if(busy)return false;collect();guide.finalDraft={rowId:item.id,date:dt,id:preparationId,q:qty.value,rank:rank.value,raw:raw.value,meta:{...meta,serials:loParseSerials(serialInput.value).serials},serialText:serialInput.value};return true;};
      if(guide)loGuideNav(bg,guide,4,close,stash);
      $('[data-c]', bg).onclick = ()=>{if(!guide)close();else if(stash())loGuideMove(guide,3,close);};
    }, 'wide lo-meta-modal');
  }
  async function loCancelBatch(batch,button) {
    if (!batch?.canCancel || button.disabled) return;
    button.disabled=true;
    const epoch=LO.epoch;
    try {
      if (!await confirmBox(`<b>${esc(batch.snapshot.no)} · ${esc(batch.snapshot.model||'')}</b> 배치 ${batch.q}대를 취소할까요?<br>취소한 수량은 원본 제조건에서 다시 배치할 수 있습니다.`,'작업 취소')) return;
      if (epoch!==LO.epoch || S.view!=='line') return;
      await loCall('cancel',{batchId:batch.id});
      await loRefresh(epoch,true);
      toast('작업을 취소했습니다. 원본 제조건에서 다시 배치할 수 있습니다.');
    } catch (error) {
      await loRefresh(epoch,true);
      toast(error.message,true);
    } finally { button.disabled=false; }
  }
  function loPauseButton(batch) {
    if(!LO.data?.manage||LO.data.allPausedAt||!batch?.paused_at||batch.paused_by_all||!Number.isInteger(batch.pause_ver)||batch.final>=batch.q)return '';
    return `<button type="button" data-lo-pause="${esc(batch.id)}">${batch.paused_at?'작업 재개':'작업 일시정지'}</button>`;
  }
  async function loToggleBatchPause(batch,button) {
    if(!LO.data?.manage||!Number.isInteger(batch?.pause_ver)||batch.final>=batch.q||button.disabled)return;
    button.disabled=true;
    const epoch=LO.epoch,op=batch.paused_at?'resume':'pause';
    try{
      await loCall(op,{batchId:batch.id,pauseVer:batch.pause_ver});
      await loRefresh(epoch,true);
      toast(op==='pause'?'이 배치의 모든 공정을 일시정지했습니다.':'이 배치의 작업을 재개했습니다.');
    }catch(error){await loRefresh(epoch,true);toast(error.message,true);}
    finally{button.disabled=false;}
  }
  async function loDeleteBatch(batch,button) {
    if(!LO.data?.manage||!batch?.canDelete||button.disabled)return;
    button.disabled=true;
    const epoch=LO.epoch;
    try{
      const confirmed=await new Promise(resolve=>{
        modal(`<h3>작업 삭제 확인</h3><b>${esc(batch.snapshot.no)} · ${esc(batch.snapshot.model||'')}</b>
          <div class="warn">이 배치 ${esc(batch.q)}대와 공정 완료 기록을 모두 삭제합니다. 최종 완료로 집계된 ${esc(batch.final)}대도 삭제됩니다. <b>삭제 후 복구할 수 없습니다.</b></div>
          <div class="acts"><button type="button" data-lo-delete-back>돌아가기</button><button type="button" class="danger" data-lo-delete-confirm>작업 전체 삭제</button></div>`,(bg,close)=>{
          bg._lock=true;
          $('[data-lo-delete-back]',bg).onclick=()=>{close();resolve(false);};
          $('[data-lo-delete-confirm]',bg).onclick=()=>{close();resolve(true);};
        });
      });
      if(!confirmed||epoch!==LO.epoch||S.view!=='line')return;
      await loCall('deleteBatch',{batchId:batch.id,confirmBatchId:batch.id});
      await loRefresh(epoch,true);
      toast('선택한 배치와 완료 기록을 삭제했습니다.');
    }catch(error){await loRefresh(epoch,true);toast(error.message,true);}
    finally{button.disabled=false;}
  }
  function loBatchAction(op,b) {
    modal(`<h3>${op==='ack'?'원본 변경 확인 · 기존 배치 유지':'작업 순서 변경'}</h3><p>${esc(b.snapshot.no)} · ${esc(b.snapshot.model)} · 기존 계획 ${b.q}</p>${op==='ack'?`<div class="warn">원본 수정·삭제 내용을 확인한 뒤 기존 배치의 사양·계획 수량을 유지합니다. 원본이나 기존 실적을 고치지 않습니다.</div><p>현재 원본: ${esc(b.currentSource?JSON.stringify({no:b.currentSource.no,model:b.currentSource.model,q:b.currentSource.q}):'삭제됨')}<br>배치 원본: ${esc(JSON.stringify({no:b.snapshot.no,model:b.snapshot.model,q:b.q}))}</p><label>확인 사유<input id="loActionValue" maxlength="300"></label>`:`<label>작업 순서<input id="loActionValue" type="number" value="${b.rank}"></label>`}<div class="acts"><button data-c>취소</button><button data-s class="primary">확인 · 저장</button></div>`,(bg,close)=>{const rev=LO.data.revision;$('[data-c]',bg).onclick=close;$('[data-s]',bg).onclick=async()=>{const btn=$('[data-s]',bg);btn.disabled=true;try{await loCall(op,{batchId:b.id,rev,sourceHash:b.currentSourceHash,reason:$('#loActionValue',bg).value,rank:+$('#loActionValue',bg).value});close();await loRefresh(LO.epoch,true);}catch(e){toast(e.message,true);}finally{btn.disabled=false;}};});
  }
  const LO_OT_DEFAULT=[   // 상단 조립(4공정) 기본 순서표 — 서버에 저장된 값이 없을 때만 쓰는 기본값
    {items:['케이스박스 분리','측면커버 분리','철사 제거','후면 브라켓 체결','스탠드 오프 체결','전면 패널 선정리','후면팬 선정리'],sec:120,people:1},
    {items:['i/0 쉴드체결','보드장착','전면패널연결','후면팬연결'],sec:120,people:1},
    {items:['파워장착','파워선정리','USB 3.0 연결'],sec:120,people:1},
    {items:['화면출력체크','제품상태확인','측면커버결합','스티커부착','제품포장','앵글적재'],sec:120,people:1}];
  const loStageDefault=(stages,i)=>stages?.length===4?LO_OT_DEFAULT[i]:null;
  function loOrderTable(onSaved) {   // v32.73 : 순서표 편집 — 공정별 세부 작업 목록 · 시간(초) · 인원 (작업 세트별)
    const r=LO.data;if(!r?.cfg)return toast('상황판을 불러온 뒤 열어 주세요.',true);
    if(!r.manage)return toast('라인 운영 관리자만 편집할 수 있습니다.',true);
    const cfg=JSON.parse(JSON.stringify(r.cfg));let setId=cfg.sets[0]?.id;
    modal(`<h3>📋 순서표 편집</h3><p class="lo-config-note">공정마다 세부 작업 · 시간(초) · 인원을 적습니다. 시간(초)은 작업 화면의 에너지바 기준 시간이 됩니다. 공정 추가 · 삭제 · 순서 변경은 [자리 · 작업 세트 설정]에서 합니다.</p>
      <div class="lo-ot-set"><label>작업 세트 <select id="loOtSet">${cfg.sets.map(x=>`<option value="${esc(x.id)}">${esc(x.name||x.id)}</option>`).join('')}</select></label></div>
      <div id="loOtBody" class="lo-ot-body"></div>
      <div class="acts"><small id="loOtMsg"></small><button data-c>닫기</button><button data-s class="primary">💾 순서표 저장</button></div>`,(bg,close)=>{
      bg._lock=true;
      let filled=false;
      cfg.sets.forEach(x=>x.stages.forEach((st,i)=>{const d=loStageDefault(x.stages,i);   // 비어 있는 공정은 기본 순서표로 채움 (저장해야 적용)
        if(d&&!(Array.isArray(st.items)&&st.items.length)&&!st.expectedSeconds&&!st.people){st.items=[...d.items];st.expectedSeconds=d.sec;st.people=d.people;filled=true;}}));
      if(filled)$('#loOtMsg',bg).textContent='기본 순서표가 채워져 있습니다. [순서표 저장]을 눌러야 적용됩니다.';
      const stages=()=>cfg.sets.find(x=>x.id===setId)?.stages||[];
      const draw=()=>{
        $('#loOtBody',bg).innerHTML=stages().map((st,i)=>{st.items=Array.isArray(st.items)?st.items:[];
          return `<section class="lo-ot-stage" data-ot="${i}"><div class="lo-ot-h"><b>${i+1}. ${esc(st.name||'공정')}</b>
            <label>시간(초)<input type="number" min="1" max="3600" data-otf="expectedSeconds" value="${st.expectedSeconds??''}"></label>
            <label>인원<input type="number" min="1" max="20" data-otf="people" value="${st.people??''}"></label></div>
            <ol>${st.items.map((t,j)=>`<li data-oi="${j}"><span class="n">${i+1}-${j+1}</span><input type="text" maxlength="80" data-oti value="${esc(t)}" placeholder="세부 작업"><button type="button" data-otup ${j?'':'disabled'}>↑</button><button type="button" data-otdn ${j<st.items.length-1?'':'disabled'}>↓</button><button type="button" data-otdel>✕</button></li>`).join('')}</ol>
            <button type="button" class="lo-ot-add" data-otadd>＋ 세부 작업 추가</button></section>`;}).join('')||'<p>이 세트에 공정이 없습니다.</p>';
        $$('[data-ot]',bg).forEach(sec=>{const st=stages()[+sec.dataset.ot];
          $$('[data-otf]',sec).forEach(inp=>inp.onchange=()=>{const k=inp.dataset.otf,v=Math.round(+inp.value);st[k]=inp.value===''||!(v>0)?null:Math.min(k==='people'?20:3600,v);inp.value=st[k]??'';});
          $$('[data-oti]',sec).forEach(inp=>inp.oninput=()=>{st.items[+inp.closest('li').dataset.oi]=inp.value;});
          const mv=(j,d)=>{const t=st.items[j];st.items.splice(j,1);st.items.splice(j+d,0,t);draw();};
          $$('[data-otup]',sec).forEach(b=>b.onclick=()=>mv(+b.closest('li').dataset.oi,-1));
          $$('[data-otdn]',sec).forEach(b=>b.onclick=()=>mv(+b.closest('li').dataset.oi,1));
          $$('[data-otdel]',sec).forEach(b=>b.onclick=()=>{st.items.splice(+b.closest('li').dataset.oi,1);draw();});
          $('[data-otadd]',sec).onclick=()=>{st.items.push('');draw();const L=$$('[data-oti]',$(`[data-ot="${sec.dataset.ot}"]`,bg));L[L.length-1]?.focus();};});
      };
      $('#loOtSet',bg).onchange=e=>{setId=e.target.value;draw();};
      $('[data-c]',bg).onclick=close;
      $('[data-s]',bg).onclick=async e=>{
        cfg.sets.forEach(x=>x.stages.forEach(st=>{st.items=(st.items||[]).map(t=>String(t).trim()).filter(Boolean);}));
        e.target.disabled=true;
        try{await loCall('config',{ver:r.cfgVer,cfg});await loRefresh(LO.epoch,true);
          const lost=cfg.sets.some(x=>x.stages.some((st,i)=>(st.items||[]).length&&!(LO.data.cfg.sets.find(y=>y.id===x.id)?.stages[i]?.items||[]).length));
          close();toast(lost?'저장은 됐지만 서버가 세부 작업 목록을 받지 않았습니다. 관리자에게 알려 주세요.':'순서표를 저장했습니다',lost);onSaved?.();}
        catch(err){toast(err.message||'저장하지 못했습니다',true);e.target.disabled=false;}
      };
      draw();
    },'lo-ot-modal');
  }
  function loConfig(onSaved) {
    const r=LO.data,cfg=JSON.parse(JSON.stringify(r.cfg));
    const users=[...r.users].sort((a,b)=>a.name.localeCompare(b.name,'ko')||String(a.group).localeCompare(String(b.group),'ko'));
    const locked=(r.batches||[]).some(b=>+b.final<+b.q), lock=locked?'disabled':'';
    const caption=u=>[u.name,u.group,u.role].filter(Boolean).join(' · ');
    const uopt=id=>{
      const used=new Set(cfg.stations.map(s=>s.userId));
      return '<option value="">미배정</option>'+users.map(u=>`<option value="${esc(u.id)}" ${u.id===id?'selected':used.has(u.id)?'disabled':''}>${esc(u.name)} · ${esc(u.group)}</option>`).join('')+(id&&!users.some(u=>u.id===id)?`<option value="${esc(id)}" selected>기존 배정 계정</option>`:'');
    };
    const nameKey=name=>String(name||'').normalize('NFC').replace(/\s+/g,'').toLowerCase();
    const openSets=new Set(cfg.sets.slice(0,1).map(s=>s.id));
    modal(`<div class="lo-config-head"><div><h3 id="loCfgTitle">자리 · 작업 세트 설정</h3><p>${locked?'미완료 배치가 있어 공정과 자리 구조는 고정됩니다. 작업자 교대는 가능합니다.':'공정 순서와 모니터 자리를 설정하고, 자리마다 작업자를 배정하세요.'}</p></div><button id="loCfgClose" aria-label="설정 닫기">✕</button></div>
      <div class="lo-config-body"><div class="lo-config-grid">
        <div><section class="lo-config-panel"><h4>작업 세트 · 공정 순서</h4><p class="lo-config-note">${locked?'모든 배치가 완료된 뒤 순서를 바꿀 수 있습니다.':'공정 왼쪽 손잡이를 끌거나 ↑↓ 버튼으로 순서를 바꿀 수 있습니다.'}</p><div id="loCfgSets"></div><div class="lo-copy-set"><label>복사할 세트<select id="loSetSource" ${lock}></select></label><button id="loSetAdd" ${lock}>+ 복사해서 추가</button></div><div id="loCfgLines" class="lo-config-lines"></div></section></div>
        <div><section class="lo-config-panel"><h4>세트별 작업자 배정</h4><p class="lo-config-note">라인에 지정한 세트의 공정이 순서대로 표시됩니다. 인원을 고르면 모니터 자리 ID가 자동으로 붙습니다.</p><div id="loCfgSeats"></div></section>
        ${r.admin?`<section class="lo-config-panel"><h4>라인 운영 관리자 지정</h4><p class="lo-config-note">자리·작업 세트 설정과 제조건 배치를 맡길 사람입니다. 작업자 배정은 위에서 합니다.</p><label class="lo-manager-search">이름 검색<input id="loManagerSearch" type="search" placeholder="추가할 사람의 이름 입력" autocomplete="off"></label><div id="loManagerChoices" class="lo-manager-choices" hidden></div><div id="loManagerSelected" class="lo-manager-selected"></div></section>`:''}</div>
      </div></div><div class="acts lo-config-foot"><small>설정 저장을 누르면 변경사항이 적용됩니다.</small><button data-c>취소</button><button data-s class="primary">설정 저장</button></div>`,(bg,close)=>{
      const dialog=$('.lo-config',bg);dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-labelledby','loCfgTitle');
      let drag=null, seatLine=cfg.lines[0].id, copySource=cfg.lines[0].setId;
      const previousStage=new WeakMap();
      const setFor=line=>cfg.lines.find(l=>l.id===line)?.setId;
      const stagesFor=line=>cfg.sets.find(s=>s.id===setFor(line))?.stages||[];
      const collect=()=>{
        cfg.sets=$$('[data-lo-set]',bg).map(el=>({id:el.dataset.loSet,name:$('.lo-set-name',el).value.trim(),stages:$$('[data-lo-stage]',el).map((tr,i)=>({...cfg.sets.find(s=>s.id===el.dataset.loSet)?.stages[i],name:$('.lo-stage-name',tr).value.trim(),focus:$('.lo-stage-focus',tr).value.split(',').map(x=>x.trim()).filter(Boolean)}))}));
        $$('[data-lo-seatrow]',bg).forEach(el=>{
          const seat=cfg.stations[+el.dataset.loSeatrow];
          seat.id=$('.lo-seat-id',el).value.trim();
          seat.userId=$('.lo-seat-user',el).value;
        });
      };
      const drawSeats=()=>{
        const line=cfg.lines.find(l=>l.id===seatLine);
        const set=cfg.sets.find(s=>s.id===line.setId);
        const lineSeats=cfg.stations.filter(s=>s.line===seatLine);
        const destinations=cfg.lines.flatMap(l=>stagesFor(l.id).map((stage,i)=>({value:`${l.id}:${i}`,label:`${loLineName(l.id)} · ${loStageNumber(stagesFor(l.id),i)} ${stage.name}`})));
        const renderSeat=seat=>{
          const index=cfg.stations.indexOf(seat);
          const number=stagesFor(seat.line)[seat.stage]?loSeatLabel(seat,cfg.stations,stagesFor(seat.line)):'—';
          return `<div data-lo-seatrow="${index}" class="lo-config-row"><b class="lo-seat-stage-number">${esc(number)}</b><input class="lo-seat-id" value="${esc(seat.id)}" aria-label="자리 ID" ${lock}><select class="lo-seat-user" aria-label="${esc(number)} 작업자">${uopt(seat.userId)}</select><select class="lo-seat-stage" aria-label="자리 이동" ${lock}><option value="">${seat.stage<0?'공정 선택':'자리 이동'}</option>${destinations.filter(d=>d.value!==`${seat.line}:${seat.stage}`).map(d=>`<option value="${esc(d.value)}">${esc(d.label)}</option>`).join('')}</select><button data-lo-seat-del="${index}" ${lock}>삭제</button></div>`;
        };
        const unresolved=lineSeats.filter(s=>!stagesFor(seatLine)[s.stage]);
        const box=$('#loCfgSeats',bg);
        box.innerHTML=`<div class="lo-seat-tabs">${cfg.lines.map(l=>`<button data-lo-seat-tab="${esc(l.id)}" aria-pressed="${l.id===seatLine}">${esc(loLineLabel(l.id,cfg))}</button>`).join('')}</div>
          <p class="lo-seat-set-name">${esc(set?.name||'세트 미지정')} <small>${set?.stages.length||0}공정</small></p>
          ${unresolved.length?`<section class="lo-seat-group"><strong>공정을 다시 지정할 자리</strong>${unresolved.map(renderSeat).join('')}</section>`:''}
          ${(set?.stages||[]).map((stage,i)=>`<section class="lo-seat-group lo-stage-tint" style="--lo-stage-hue:${loStageHue(stage.name)}" data-lo-seat-group="${i}"><div class="lo-seat-group-head"><strong><span class="lo-seat-stage-number">${esc(loStageNumber(set.stages,i))}</span> ${esc(stage.name)}</strong><button data-lo-add-worker="${i}" aria-expanded="false" aria-label="${i+1} ${esc(stage.name)} 인원 추가" ${locked||cfg.stations.length>=40?'disabled':''}>+ 인원 추가</button></div>${loStageSeats(seatLine,i,cfg.stations).map(renderSeat).join('')}</section>`).join('')}`;
        $$('[data-lo-seat-tab]',box).forEach(b=>b.onclick=()=>{collect();seatLine=b.dataset.loSeatTab;drawSeats();});
        const addWorker=(stage,userId)=>{
          collect();
          if(cfg.stations.some(s=>s.userId===userId)){drawSeats();return toast('이미 자리에 배정된 작업자입니다',true);}
          const prefix=seatLine==='front'?'A':'B';
          const usedIds=new Set(cfg.stations.map(s=>s.id.toUpperCase()));
          let number=1;
          while(usedIds.has(`${prefix}-${String(number).padStart(2,'0')}`))number++;
          const id=`${prefix}-${String(number).padStart(2,'0')}`;
          cfg.stations.push({id,line:seatLine,stage,userId});
          drawSeats();
          $(`[data-lo-seatrow="${cfg.stations.length-1}"] .lo-seat-user`,box)?.focus();
        };
        $$('[data-lo-add-worker]',box).forEach(button=>button.onclick=()=>{
          const wasOpen=button.getAttribute('aria-expanded')==='true';
          $('.lo-worker-picker',box)?.remove();
          $('[data-lo-add-worker][aria-expanded="true"]',box)?.setAttribute('aria-expanded','false');
          if(wasOpen)return;
          collect();
          const used=new Set(cfg.stations.map(s=>s.userId));
          const picker=document.createElement('div');
          picker.className='lo-worker-picker';
          picker.innerHTML='<label>이름 검색<input type="search" placeholder="다른 그룹 · 단기근무자도 이름으로 검색" autocomplete="off"></label><p class="lo-config-note" aria-live="polite"></p><div class="lo-worker-results"></div>';
          button.closest('.lo-seat-group-head').after(picker);
          button.setAttribute('aria-expanded','true');
          const search=$('input',picker),results=$('.lo-worker-results',picker);
          const showWorkers=()=>{
            const query=nameKey(search.value);
            const matches=users.filter(u=>query?nameKey(u.name).includes(query):u.group==='라인');
            $('.lo-config-note',picker).textContent=query?`이름 검색 결과 ${matches.length}명`:`라인생산 소속 ${matches.length}명`;
            results.innerHTML=matches.length?matches.map(u=>`<button data-lo-pick-worker="${esc(u.id)}" ${used.has(u.id)?'disabled':''}><b>${esc(u.name)}</b><small>${esc(u.group||'')}${used.has(u.id)?' · 배정됨':''}</small></button>`).join(''):'<span class="lo-config-note">표시할 작업자가 없습니다.</span>';
          };
          results.onclick=e=>{
            const choice=e.target.closest('[data-lo-pick-worker]');
            if(choice&&!choice.disabled)addWorker(+button.dataset.loAddWorker,choice.dataset.loPickWorker);
          };
          picker.onkeydown=e=>{
            if(e.key!=='Escape')return;
            e.preventDefault();e.stopPropagation();picker.remove();button.setAttribute('aria-expanded','false');button.focus();
          };
          search.oninput=showWorkers;
          showWorkers();search.focus();
        });
        $$('[data-lo-seatrow]',box).forEach(row=>{
          const index=+row.dataset.loSeatrow;
          $('.lo-seat-user',row).onchange=()=>{collect();drawSeats();$(`[data-lo-seatrow="${index}"] .lo-seat-user`,box)?.focus();};
          const destination=$('.lo-seat-stage',row);
          destination.onchange=()=>{
            if(!destination.value)return;
            collect();const [line,stage]=destination.value.split(':');
            Object.assign(cfg.stations[index],{line,stage:+stage});
            previousStage.delete(cfg.stations[index]);
            seatLine=line;drawSeats();
          };
          $('[data-lo-seat-del]',row).onclick=()=>{collect();cfg.stations.splice(index,1);drawSeats();};
        });
      };
      const move=(id,from,to)=>{
        if(locked||from===to)return;
        collect();const set=cfg.sets.find(s=>s.id===id);
        if(!set||Math.min(from,to)<0||Math.max(from,to)>=set.stages.length)return;
        const old=set.stages.slice();set.stages.splice(to,0,set.stages.splice(from,1)[0]);
        cfg.stations.filter(s=>setFor(s.line)===id).forEach(s=>{const index=set.stages.indexOf(old[s.stage]);if(index>=0)s.stage=index;});
        draw();
      };
      const clearDrop=()=>$$('.lo-drop-before,.lo-drop-after',bg).forEach(x=>x.classList.remove('lo-drop-before','lo-drop-after'));
      const draw=()=>{
        $('#loCfgSets',bg).innerHTML=cfg.sets.map(s=>`<details class="lo-set-edit" data-lo-set="${esc(s.id)}" ${openSets.has(s.id)?'open':''}><summary>${esc(loSetName(s.name)||'이름 없는 세트')} <small>${s.stages.length}공정</small></summary><label>세트명<input class="lo-set-name" value="${esc(loSetName(s.name))}" ${lock}></label><div>${s.stages.map((g,i)=>`<div data-lo-stage="${i}" class="lo-config-row"><span class="lo-config-step" ${locked?'':`draggable="true" title="${i+1}번 공정 끌어 옮기기"`}><span aria-hidden="true">⠿</span>${i+1}</span><input class="lo-stage-name" value="${esc(g.name)}" aria-label="공정명" ${lock}><input class="lo-stage-focus" value="${esc(g.focus.join(','))}" placeholder="강조 부품: CPU,메인보드" aria-label="강조 부품" ${lock}><span class="lo-stage-tools"><button data-lo-move="-1" title="위로 이동" aria-label="${i+1}번 공정 위로" ${locked||i===0?'disabled':''}>↑</button><button data-lo-move="1" title="아래로 이동" aria-label="${i+1}번 공정 아래로" ${locked||i===s.stages.length-1?'disabled':''}>↓</button><button data-lo-stage-del="${esc(s.id)}:${i}" ${lock}>삭제</button></span></div>`).join('')}</div><div class="lo-config-buttons"><button data-lo-stage-add="${esc(s.id)}" ${locked||s.stages.length>=8?'disabled':''}>+ 공정 추가</button><button data-lo-set-del="${esc(s.id)}" ${locked||cfg.sets.length<=1?'disabled':''}>세트 삭제</button></div></details>`).join('');
        $('#loCfgLines',bg).innerHTML=cfg.lines.map(l=>`<label>${esc(loLineName(l.id))} 세트 <small class="muted" data-lo-line-now="${esc(l.id)}">→ ${esc(loLineLabel(l.id,cfg))}</small><select data-lo-line="${esc(l.id)}" ${lock}>${cfg.sets.map(s=>`<option value="${esc(s.id)}" ${l.setId===s.id?'selected':''}>${esc(loSetName(s.name))}</option>`).join('')}</select></label>`).join('');
        if(!cfg.sets.some(s=>s.id===copySource))copySource=cfg.sets[0].id;
        $('#loSetSource',bg).innerHTML=cfg.sets.map(s=>`<option value="${esc(s.id)}" ${s.id===copySource?'selected':''}>${esc(loSetName(s.name))} · ${s.stages.length}공정</option>`).join('');
        drawSeats();
        $$('[data-lo-set]',bg).forEach(el=>{
          el.ontoggle=()=>{if(el.isConnected){if(el.open)openSets.add(el.dataset.loSet);else openSets.delete(el.dataset.loSet);}};
          $$('[data-lo-stage]',el).forEach(row=>{
            const id=el.dataset.loSet,index=+row.dataset.loStage,handle=$('.lo-config-step',row);
            row.classList.add('lo-stage-tint');
            row.style.setProperty('--lo-stage-hue',loStageHue($('.lo-stage-name',row).value));
            $$('[data-lo-move]',row).forEach(b=>b.onclick=()=>move(id,index,index+ +b.dataset.loMove));
            if(locked)return;
            handle.ondragstart=e=>{drag={id,index};e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',String(index));};
            handle.ondragend=()=>{drag=null;clearDrop();};
            const after=e=>e.clientY>row.getBoundingClientRect().top+row.offsetHeight/2;
            row.ondragover=e=>{if(!drag||drag.id!==id)return;e.preventDefault();e.dataTransfer.dropEffect='move';clearDrop();row.classList.add(after(e)?'lo-drop-after':'lo-drop-before');};
            row.ondragleave=e=>{if(!row.contains(e.relatedTarget))clearDrop();};
            row.ondrop=e=>{if(!drag||drag.id!==id)return;e.preventDefault();const from=drag.index,edge=index+(after(e)?1:0);drag=null;clearDrop();move(id,from,edge-(from<edge?1:0));};
          });
        });
        $$('[data-lo-line]',bg).forEach(select=>select.onchange=()=>{
          collect();
          const line=cfg.lines.find(l=>l.id===select.dataset.loLine);
          const oldStages=stagesFor(line.id);
          line.setId=select.value;
          $$('[data-lo-line-now]',bg).forEach(x=>{x.textContent='→ '+loLineLabel(x.dataset.loLineNow,cfg);});$$('[data-lo-seat-tab]',bg).forEach(b=>{b.textContent=loLineLabel(b.dataset.loSeatTab,cfg);});   // v31.73 : 세트 바꾸면 라인 이름도 바로
          const newStages=stagesFor(line.id);
          cfg.stations.filter(s=>s.line===line.id).forEach(seat=>{
            const name=oldStages[seat.stage]?.name||previousStage.get(seat);
            const matches=newStages.flatMap((stage,i)=>stage.name===name?[i]:[]);
            seat.stage=matches.length===1?matches[0]:-1;
            if(seat.stage===-1)previousStage.set(seat,name);
            else previousStage.delete(seat);
          });
          seatLine=line.id;drawSeats();
        });
        $$('[data-lo-stage-add]',bg).forEach(b=>b.onclick=()=>{collect();const id=b.dataset.loStageAdd;cfg.sets.find(s=>s.id===id).stages.push({name:'새 공정',focus:[]});openSets.add(id);draw();const section=$$('[data-lo-set]',bg).find(el=>el.dataset.loSet===id);$$('.lo-stage-name',section).at(-1)?.focus();});
        $$('[data-lo-stage-del]',bg).forEach(b=>b.onclick=()=>{collect();const [id,i]=b.dataset.loStageDel.split(':'),set=cfg.sets.find(s=>s.id===id),seats=cfg.stations.filter(s=>setFor(s.line)===id);if(set.stages.length<=1)return toast('작업 세트에는 공정이 하나 이상 필요합니다',true);if(seats.some(s=>s.stage===+i))return toast('이 공정의 자리를 다른 공정에 배정한 뒤 삭제하세요',true);set.stages.splice(+i,1);seats.forEach(s=>{if(s.stage>+i)s.stage--;});draw();});
        $$('[data-lo-set-del]',bg).forEach(b=>b.onclick=()=>{collect();if(cfg.lines.some(l=>l.setId===b.dataset.loSetDel))return toast('다른 작업 세트를 라인에 지정한 뒤 삭제하세요',true);cfg.sets=cfg.sets.filter(s=>s.id!==b.dataset.loSetDel);draw();});
        $('#loSetAdd',bg).disabled=locked||cfg.sets.length>=12;
      };
      draw();
      $('#loCfgSets',bg).oninput=e=>{
        const field=e.target;
        if(!field.matches('.lo-set-name,.lo-stage-name'))return;
        collect();
        if(field.matches('.lo-stage-name'))field.closest('[data-lo-stage]').style.setProperty('--lo-stage-hue',loStageHue(field.value));
        if(field.matches('.lo-set-name')){
          const section=field.closest('[data-lo-set]');
          const set=cfg.sets.find(s=>s.id===section.dataset.loSet);
          const label=loSetName(set.name)||'이름 없는 세트';
          section.querySelector('summary').firstChild.textContent=`${label} `;
          $$('[data-lo-line] option,#loSetSource option',bg).filter(option=>option.value===set.id).forEach(option=>{
            option.textContent=option.parentElement.id==='loSetSource'?`${label} · ${set.stages.length}공정`:label;
          });
        }
        drawSeats();
      };
      $('#loSetSource',bg).onchange=e=>{copySource=e.target.value;};
      $('#loSetAdd',bg).onclick=()=>{
        collect();
        const source=cfg.sets.find(s=>s.id===copySource);
        const id=loId();
        cfg.sets.push({id,name:`${source.name.slice(0,55)} 복사본`,stages:structuredClone(source.stages)});
        openSets.clear();openSets.add(id);draw();
        const name=$('[data-lo-set][open] .lo-set-name',bg);name.focus();name.select();
      };
      if(r.admin){
        const search=$('#loManagerSearch',bg),choices=$('#loManagerChoices',bg),selected=$('#loManagerSelected',bg);
        const drawManagers=()=>{
          const query=search.value.trim().toLocaleLowerCase('ko');
          const matches=query?users.filter(u=>!cfg.managers.includes(u.id)&&u.name.toLocaleLowerCase('ko').includes(query)):[];
          choices.hidden=!query;choices.innerHTML=matches.length?matches.map(u=>`<button data-lo-manager-add="${esc(u.id)}">+ ${esc(caption(u))}</button>`).join(''):'<span class="lo-config-note">추가할 사람이 없습니다.</span>';
          selected.innerHTML=cfg.managers.length?cfg.managers.map(id=>{const u=users.find(x=>x.id===id),name=u?caption(u):'기존 지정 계정';return `<button data-lo-manager-remove="${esc(id)}" aria-label="${esc(name)} 지정 해제">${esc(name)} ×</button>`;}).join(''):'<span class="lo-config-note">지정된 라인 운영 관리자가 없습니다.</span>';
        };
        search.oninput=drawManagers;
        choices.onclick=e=>{const b=e.target.closest('[data-lo-manager-add]');if(!b)return;cfg.managers.push(b.dataset.loManagerAdd);search.value='';drawManagers();search.focus();};
        selected.onclick=e=>{const b=e.target.closest('[data-lo-manager-remove]');if(!b)return;cfg.managers=cfg.managers.filter(id=>id!==b.dataset.loManagerRemove);drawManagers();search.focus();};
        drawManagers();
      }
      $('#loCfgClose',bg).onclick=$('[data-c]',bg).onclick=close;
      $('[data-s]',bg).onclick=async()=>{
        collect();
        const unresolved=cfg.stations.find(s=>!stagesFor(s.line)[s.stage]);
        if(unresolved){
          seatLine=unresolved.line;drawSeats();
          $(`[data-lo-seatrow="${cfg.stations.indexOf(unresolved)}"] .lo-seat-stage`,bg)?.focus();
          return toast('공정을 다시 지정할 자리의 공정을 선택하세요',true);
        }
        const btn=$('[data-s]',bg);
        btn.disabled=true;
        try{await loCall('config',{ver:r.cfgVer,cfg});close();await loRefresh(LO.epoch,true);toast('자리·작업 세트를 저장했습니다');onSaved?.();}
        catch(e){toast(e.message,true);}
        finally{btn.disabled=false;}
      };
    },'lo-config');
  }
  async function renderLineStats() {
    loStop();const p=(S.periods||[]).find(x=>x.status==='진행');const from=LO.statsFrom||p?.start||p?.start_date||S.today,to=LO.statsTo||S.today;
    $('#main').innerHTML=pageHead('상황판 통계',`<input id="loFrom" type="date" value="${esc(from)}"> ~ <input id="loTo" type="date" value="${esc(to)}"><button id="loStatsGo" class="primary">조회</button>`,loPageLinks('linestats'))+`<div class="pgb lo-stats"><div class="note">생산 수량은 마지막 공정 완료만 집계합니다. 배치 계획은 원본 일자, 시간대·작업자 처리는 완료일(한국시간) 기준입니다. 귀속월은 기존 기간 설정을 사용합니다. 자리 수신~완료 시간에는 대기가 포함될 수 있습니다.</div><div id="loStatsResult">불러오는 중…</div></div>`;
    $('#loStatsGo').onclick=()=>{LO.statsFrom=$('#loFrom').value;LO.statsTo=$('#loTo').value;loStatsLoad();};await loStatsLoad();
  }
  async function loStatsLoad() {
    const token=S.token,epoch=LO.epoch,seq=++LO.requestSeq,box=$('#loStatsResult');if(!box)return;
    const from=$('#loFrom').value,to=$('#loTo').value;
    try{const r=await loCall('stats',{from,to});if(token!==S.token||epoch!==LO.epoch||seq!==LO.requestSeq||S.view!=='linestats')return;LO.stats=r;
      const bs=r.batches,es=r.events,final=es.filter(e=>e.final),groups=new Map();
      const table=(heads,rows)=>`<div class="lo-scroll"><table class="list"><thead><tr>${heads.map(x=>`<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(x=>`<td>${esc(x)}</td>`).join('')}</tr>`).join('')||`<tr><td colspan="${heads.length}">기록 없음</td></tr>`}</tbody></table></div>`;
      for(const e of es){const k=(e.assigned_id||e.user_id)+'|'+e.station+'|'+(e.stageName||e.stage);if(!groups.has(k))groups.set(k,{name:e.assigned_name||e.user_name,station:e.station,stage:e.stageName||e.stage+1,n:0,last:0,secs:0});const g=groups.get(k);g.n++;g.last+=e.final?1:0;g.secs+=Math.max(0,(new Date(e.at)-new Date(e.received_at))/1000);}
      const hours=Array.from({length:24},(_,h)=>[String(h).padStart(2,'0')+'시',final.filter(e=>+new Date(e.at).toLocaleTimeString('en-GB',{timeZone:'Asia/Seoul',hour:'2-digit',hour12:false})===h).length]);
      box.innerHTML=`<section class="lo-stat-card lo-stat-line"><h3>라인별 계획 · 최종 완료 · 미완료 (원본 일자 기준)</h3>${table(['라인','계획','최종 완료','미완료'],['front','back'].map(l=>{const b=bs.filter(x=>x.line===l),p=loSum(b,'q'),d=loSum(b,'final');return [loLineName(l),p,d,p-d];}))}</section><section class="lo-stat-card lo-stat-model"><h3>제조번호 · 모델별 진행</h3>${table(['원본 일자','귀속월','제조번호','모델','라인','세트','계획','완료','미완료'],bs.map(b=>[b.d,b.ym||'미설정',b.snapshot.no,b.snapshot.model,loLineName(b.line),loSetName(b.set_data.name),b.q,b.final,b.q-b.final]))}</section><section class="lo-stat-card lo-stat-stage"><h3>공정별 완료 · 대기 (조회한 배치의 현재 상태)</h3>${table(['제조번호','공정','완료','대기'],bs.flatMap(b=>b.set_data.stages.map((s,i)=>[b.snapshot.no,s.name,b.counts?.[i]?.done||0,b.counts?.[i]?.waiting||0])))}</section><section class="lo-stat-card lo-stat-hour"><h3>시간대별 마지막 공정 완료 · 완료일 기준 합계 ${final.length}</h3>${table(['시간대','최종 완료'],hours.filter(x=>x[1]>0))}</section><section class="lo-stat-card lo-stat-worker"><h3>담당 작업자별 처리 (완료일 기준)</h3>${table(['담당 작업자','자리','공정','완료 신호','최종 완료','평균 수신~완료(분, 대기 포함)'],[...groups.values()].map(g=>[g.name,g.station,g.stage,g.n,g.last,(g.secs/g.n/60).toFixed(2)]))}</section><section class="lo-stat-card lo-stat-recent"><h3>최근 완료 기록 · 배정과 실제 작업자 구분</h3>${table(['서버 완료 시각','제조번호','모델','자리','공정','배정 이름','실제 로그인 작업자'],es.slice().sort((a,b)=>b.at.localeCompare(a.at)).slice(0,200).map(e=>[loStamp(e.at),e.no,e.model,e.station,e.stageName||e.stage+1,e.assigned_name,e.user_name]))}</section>`;
    }catch(e){if(token===S.token&&epoch===LO.epoch)box.innerHTML=`<div class="warn">${esc(e.message)}</div>`;}
  }

