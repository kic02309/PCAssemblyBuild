  // 프리미엄 사전안내 UI 패턴 기반. 기존 데이터 모듈과 별도 관리. 요청은 기존 public.api 라우터로만 전달.
  const dfCan = () => !!(S.me && S.df && S.df.role && (!S.pv || S.pv.mode==='lead') && !S.mpv);
  const dfCanEdit = () => !!(dfCan() && ['editor','manager','admin'].includes(S.df.role) && !isRO());
  const dfCanCfg = () => !!(dfCan() && ['manager','admin'].includes(S.df.role) && !isRO());
  const DF_STATE = {check:'확인중',replace:'진행중',done:'완료'};
  const DF_VERDICT = [['','선택하세요'],['initial','부품 초기불량'],['assembly','조립 불량'],['none','점검 이상 없음'],['unknown','원인 미확정'],['other','기타']];
  const DF_CAUSE = [['compatibility','호환성'],['bios','BIOS·설정'],['driver','드라이버·업데이트'],['','점검 중'],['initial','초기불량 확인'],['assembly','조립 문제'],['none','이상 없음'],['unknown','원인 미확정'],['other','기타']];
  const DF_OPTS = [['재연결','재연결'],['BIOS 업데이트·설정','BIOS 업데이트·설정'],['드라이버 설치','드라이버 설치'],['OS 재설치','OS 재설치'],['재안정화','재안정화'],['','조치 선택'],['교체','부품 교체'],['재장착','재장착'],['수정','연결·설정 수정'],['확인','점검만 진행'],['기타','기타']];
  async function dfLoadAuth() {
    try { const r=await api('defect',{op:'can'}); S.df={role:S.pv?.mode==='lead' && ['admin','manager','viewer'].includes(r.role)?'viewer':r.role||''}; }
    catch(e){ S.df={role:'',error:e.message}; }
  }
  const dfNewItem = () => ({symptom:'',symptom_note:'',part:'',code:'',name:'',cause:'',action:'',note:''});
  const dfNewForm = () => ({id:null,revision:null,request_key:crypto.randomUUID(),pc_kind:'order',pc_ref:'',state:'check',verdict:'',feedback:'',details:[dfNewItem()]});
  const dfCopyForm = c => ({legacy: String(c.request_key||'').startsWith('legacy-xlsx-'),id:c.id,revision:c.revision,pc_kind:c.pc_kind,pc_ref:c.pc_ref,state:c.state,verdict:c.verdict,feedback:c.feedback,details:(c.details||[]).map(x=>Object.assign(dfNewItem(),x))});
  const dfT = v => esc(v || '');
  const dfOptions = (items,val) => items.map(([v,label])=>`<option value="${esc(v)}"${v===val?' selected':''}>${esc(label)}</option>`).join('');
  // 기존 분류가 설정에서 제거되어도 기존 기록 수정 시 선택값을 조용히 잃지 않도록 보존.
  const dfPlainOpts = (items,val,placeholder) => `<option value="">${esc(placeholder||'선택')}</option>`+
    (val && !items.includes(val)?`<option value="${esc(val)}" selected>${esc(val)} (과거 분류)</option>`:'')+
    items.map(x=>`<option value="${esc(x)}"${x===val?' selected':''}>${esc(x)}</option>`).join('');
  const dfH = (F,k)=> dfT(F[k]);
  const dfStatCan = () => !!(S.df && ['admin','manager','viewer','observer'].includes(S.df.role));
  const dfCaseCan = () => !!(S.df && ['admin','manager','observer'].includes(S.df.role));
  const dfData = () => S.dfv || (S.dfv={date:S.today,tab:'work',filter:'all',sel:'',rows:[],form:null,dirty:false,loading:false,stats:null,settings:null});
  async function dfGuard() {
    const P=S.dfv;
    return !P || !P.dirty || await confirmBox('저장하지 않은 불량 처리 내용이 있습니다.<br>변경사항을 버리고 이동하시겠습니까?','이동','취소');
  }
  async function renderDf() {
    if(!dfCan())return go('dash');
    const P=dfData();
    if(!P.date)P.date=S.today;
    // 보기 전용 관리자는 서버 조회 권한도 통계로 제한. 처리 목록 API 요청을 보내지 않음.
    if(S.df.role==='viewer'){
      P.tab='stats';
      if(!P.stats)await dfStatsLoad(); else dfDraw();
      return;
    }
    if(!P.loaded)await dfFetch(false);
    else dfDraw();
  }
  async function dfFetch(keep) {
    const P=dfData(),token=S.token;
    const chosen=keep?P.sel:'';
    P.loading=true;
    $('#main').innerHTML=pageHead('조립 불량 관리')+'<div class="pgb"><div class="card" style="padding:20px">불량 처리 목록을 확인 중입니다…</div></div>';
    try {
      const data=await api('defect',{op:'get',date:P.date});
      if(token!==S.token||S.view!=='df')return;
      P.rows=data.rows||[];P.cfg=data.cfg||{};P.primary_name=data.primary_name||'';P.role=data.role;P.loaded=true;P.loading=false;P.dirty=false;
      if(chosen && P.rows.some(x=>String(x.id)===String(chosen))) P.sel=chosen;
      else P.sel=(P.rows.find(x=>x.state!=='done')||P.rows[0]||{}).id||'';
      P.form=P.sel?dfCopyForm(P.rows.find(x=>String(x.id)===String(P.sel))):dfCanEdit()&&P.date===S.today?dfNewForm():null;
      dfDraw();
    }catch(e){P.loading=false;$('#main').innerHTML=pageHead('조립 불량 관리')+`<div class="pgb"><div class="warn">${esc(e.message)}<p>SQL 적용 여부와 계정 권한을 확인해 주세요.</p></div></div>`;}
  }
  // v29.83: display-only labels; persisted check/replace/done values are unchanged.
  const dfTagTone = (value,kind) => {
    const parts={CPU:0,'메인보드':1,'메모리':2,SSD:3,HDD:3,'그래픽카드':4,'파워':5,'쿨러':1,'기타':6};
    const symptoms={'부팅 불량':0,'전원 불량':5,'화면 출력 불량':2,'인식 불량':4,'블루스크린':3,'발열·소음':4,'기타':6};
    const dict=kind==='part'?parts:symptoms;
    if(Object.hasOwn(dict,value))return dict[value];
    let h=0;for(const ch of String(value))h=(h*31+ch.codePointAt(0))>>>0;return h%7;
  };
  const dfChip = (value,kind) => `<span class="df-chip k-${kind} df-tone-${dfTagTone(value,kind)}" data-v="${esc(value)}">${esc(value)}</span>`;
  function dfHead(P) {
    const same=P.rows.filter(x=>x.work_date===P.date),count=k=>same.filter(x=>x.state===k).length;
    return `<section class="df-hd"><div class="df-title"><small>ASSEMBLY QUALITY</small><h2>조립 불량 관리</h2><div class="df-headmeta"><span class="df-datenav"><button type="button" data-dfday="-1" aria-label="이전 날">◀</button><b>${esc(dLabel(P.date))}</b><button type="button" data-dfday="1" aria-label="다음 날"${P.date>=S.today?' disabled':''}>▶</button>${P.date!==S.today?'<button type="button" data-dfday="0">오늘</button>':''}</span><span class="df-owner"><span>담당</span><b>${esc(P.primary_name||'미지정')}</b></span></div></div>
      <div class="df-tiles">${[['all','전체',same.length],['check','확인중',count('check')],['replace','진행중',count('replace')],['done','완료',count('done')]].map(([v,l,n])=>`<button type="button" class="df-tile state-${v} ${P.filter===v?'on':''}" data-dffilter="${v}" aria-pressed="${P.filter===v}"><small>${l}</small><strong>${n}<em>건</em></strong></button>`).join('')}</div>
      <div class="df-actions">${dfCanEdit()?'<button type="button" class="primary" id="df-new">＋ 신규 처리</button>':''}<div>${dfStatCan()?'<button type="button" id="df-tab-stats">▥ 불량 통계</button>':''}${dfCanCfg()?'<button type="button" id="df-tab-settings">⚙ 설정</button>':''}</div></div></section>`;
  }
  function dfLeft(P){
    const q=(P.q||'').trim().toLowerCase();
    const rows=P.rows.filter(x=>(P.filter==='all'||x.state===P.filter)&&(!q||String(x.pc_ref||'').toLowerCase().includes(q)||String(x.id).includes(q)));
    const previous=P.rows.filter(x=>x.work_date<P.date&&x.state!=='done').length;
    const el=rows.map(x=>{
      const parts=[...new Set((x.details||[]).map(d=>d.part).filter(Boolean))];
      const symptoms=[...new Set((x.details||[]).map(d=>d.symptom).filter(Boolean))];
      return `<button type="button" class="df-record ${String(P.sel)===String(x.id)?'on':''}" data-dfsel="${esc(x.id)}" aria-pressed="${String(P.sel)===String(x.id)}"><span class="df-rec-top"><b>${esc(x.pc_ref)}</b><span class="df-state s-${esc(x.state)}">${DF_STATE[x.state]||'-'}</span></span><span class="df-tags">${parts.map(v=>dfChip(v,'part')).join('')}${symptoms.map(v=>dfChip(v,'symptom')).join('')}</span><small>${x.pc_kind==='order'?'주문 PC':'제조 PC'} · 접수 ${esc(x.work_date)}${x.work_date!==P.date?' · 이전 미완료':''}</small></button>`;
    }).join('');
    return `<section class="df-listpanel"><div class="df-list-title"><b>처리 목록</b><small>당일 접수 · 이전 미완료</small></div><div class="df-listsearch"><input id="df-search" type="search" aria-label="주문번호·제조명 검색" placeholder="⌕ 주문번호 · 제조명 검색" value="${esc(P.q||'')}"><input id="df-day" type="date" aria-label="조회 날짜" value="${esc(P.date)}" max="${esc(S.today)}"></div>${previous?`<div class="df-carry">이전 미완료 <b>${previous}건</b></div>`:''}<div class="df-list" id="df-list">${el||'<div class="df-empty">표시할 처리 건이 없습니다.</div>'}</div></section>`;
  }
  function dfRight(P){
    const F=P.form;if(!F)return '<section class="df-form"><div class="df-empty">왼쪽에서 처리 건을 선택하세요.</div></section>';
    const edit=dfCanEdit(),dis=edit?'':' disabled';
    const step=(n,title,content,action='')=>`<section class="df-step"><div class="df-step-title"><span>${n}</span><strong>${title}</strong>${action}</div>${content}</section>`;
    const symptoms=P.cfg.symptoms||['부팅 불량','전원 불량','화면 출력 불량','인식 불량','기타'];
    const parts=P.cfg.parts||['CPU','메인보드','메모리','SSD','그래픽카드','기타'];
    const field=(i,key,label,value,options)=>`<label>${label}${options?`<select data-dfi="${i}" data-dfk="${key}"${dis}>${options}</select>`:`<input data-dfi="${i}" data-dfk="${key}" value="${dfT(value)}" maxlength="${({code:80,name:240,note:1000})[key]||700}"${dis}>`}</label>`;
    const detail=F.details.map((o,i)=>`<div class="df-issue"><span class="df-issue-number">증상 ${i+1}</span><label class="df-sr">발생 증상 ${i+1}</label><select data-dfi="${i}" data-dfk="symptom" aria-label="발생 증상 ${i+1}"${dis}>${dfPlainOpts(symptoms,o.symptom,'증상 선택')}</select><input data-dfi="${i}" data-dfk="symptom_note" aria-label="증상 ${i+1} 메모" value="${dfT(o.symptom_note)}" maxlength="700" placeholder="증상 메모 (선택)"${dis}>${edit?`<button type="button" data-dfremove="${i}" class="df-mutedbtn" aria-label="증상 ${i+1} 및 관련 부품 제거"${F.details.length===1?' disabled':''}>제거</button>`:''}</div>`).join('');
    const products=F.details.map((o,i)=>`<div class="df-product"><div class="df-issue-head"><b>증상 ${i+1} 관련 부품</b><small>확인 전에는 비워둘 수 있습니다</small></div><div class="df-productrow">${field(i,'part','부품 카테고리',o.part,dfPlainOpts(parts,o.part,'부품 선택'))}${field(i,'code','제품코드',o.code)}${field(i,'name','모델명',o.name)}</div><div class="df-productrow">${field(i,'cause','원인 분류',o.cause,dfOptions(DF_CAUSE,o.cause))}${field(i,'action','조치',o.action,dfOptions(DF_OPTS,o.action))}${field(i,'note','추가 점검 내용',o.note)}</div></div>`).join('');
    const footer=`<div class="df-footer"><span id="df-dirty" class="df-dirty" role="status">${P.dirty?'● 저장 전':F.id?'저장됨':'신규 작성'}</span><label class="df-finalcause">최종 원인<select id="df-verdict"${dis}>${dfOptions(DF_VERDICT,F.verdict)}</select></label><div class="df-statebuttons" role="group" aria-label="진행 상태">${Object.entries(DF_STATE).map(([k,v])=>`<button type="button" data-dfstate="${k}" class="s-${k}${F.state===k?' on':''}" aria-pressed="${F.state===k}"${dis}>${v}</button>`).join('')}</div>${edit?'<button type="button" id="df-save" class="primary">저장</button>':''}</div>`;
    return `<section class="df-form"><div class="df-formtitle"><div><h3 title="${esc(F.pc_ref||'신규 불량 처리')}">${esc(F.pc_ref||'신규 불량 처리')}</h3><small>${F.id?'#'+esc(F.id)+' · 수정':'신규 작성'}</small></div>${edit&&F.id?'<button type="button" id="df-delete" class="df-delete">삭제</button>':''}<span class="df-kindtag">${F.pc_kind==='order'?'주문 PC':'제조 PC'}</span><span class="df-state s-${esc(F.state)}">${DF_STATE[F.state]}</span></div>
      <div class="df-scroll">${step('1','접수 정보',`<div class="df-intake"><label>PC 구분<div class="df-switch">${[['order','주문 PC'],['mfg','제조 PC']].map(([k,v])=>`<button type="button" data-dfkind="${k}" aria-pressed="${F.pc_kind===k}" class="${F.pc_kind===k?'on':''}"${dis}>${v}</button>`).join('')}</div></label><label>${F.pc_kind==='order'?'주문번호':'제조 PC 모델명'} <em>*</em><input id="df-ref" maxlength="120" value="${dfH(F,'pc_ref')}" placeholder="${F.pc_kind==='order'?'주문번호 입력':'제조명 입력'}"${dis}></label></div>`)}
      ${step('2','발생 증상',detail,edit?'<button type="button" id="df-add" class="df-add">증상 +</button>':'')}
      ${step('3','불량 부품 확인',products)}
      ${step('4','최종 확인',`<label class="df-feedbacklabel">최종 확인 내용<textarea id="df-feedback" rows="2" maxlength="2000" placeholder="교체 결과·재점검 내용을 입력하세요"${dis}>${dfH(F,'feedback')}</textarea></label><p class="df-help">초기불량 확정 시 부품의 원인 분류와 하단 최종 원인을 모두 확인하세요. 상태 선택 후 저장하면 반영됩니다.</p>`)}
      </div>${footer}</section>`;
  }
  function dfDraw(){
    if(S.view!=='df')return;
    const P=dfData(),main=$('#main');
    P.members=P.members||{};
    if(P.tab==='stats')return dfDrawStats();
    if(P.tab==='settings')return dfDrawSettings();
    main.innerHTML=`<div class="pgb df-root">${dfHead(P)}<div class="df-layout">${dfLeft(P)}${dfRight(P)}</div></div>`;
    dfBind();dfExtraBind();workFitSoon();
  }
  function dfMark(){const P=dfData();P.dirty=true;const x=$('#df-dirty');if(x)x.textContent='● 저장되지 않은 변경사항';}
  function dfBind(){
    const P=dfData();
    $$('[data-dffilter]').forEach(b=>b.onclick=()=>{P.filter=b.dataset.dffilter;dfDraw();});
    $('#df-search').oninput=e=>{P.q=e.target.value;const list=$('#df-list'),dummy=document.createElement('div');dummy.innerHTML=dfLeft(P);list.innerHTML=dummy.querySelector('#df-list').innerHTML;$$('[data-dfsel]',list).forEach(b=>b.onclick=()=>dfSelect(b.dataset.dfsel));};
    $('#df-day').onchange=async e=>{const d=e.target.value;if(!d||d>S.today)return;if(!await dfGuard()){e.target.value=P.date;return;}P.date=d;P.loaded=false;P.tab='work';await dfFetch(false);};
    $$('[data-dfsel]').forEach(b=>b.onclick=()=>dfSelect(b.dataset.dfsel));
    if($('#df-new'))$('#df-new').onclick=async()=>{if(!await dfGuard())return;if(P.date!==S.today){P.date=S.today;await dfFetch(false);}P.sel='';P.form=dfNewForm();P.dirty=false;dfDraw();};
    if($('#df-tab-stats'))$('#df-tab-stats').onclick=async()=>{if(!await dfGuard())return;P.tab='stats';await dfStatsLoad();};
    if($('#df-tab-settings'))$('#df-tab-settings').onclick=async()=>{if(!await dfGuard())return;P.tab='settings';await dfSettingsLoad();};
    if(!P.form||!dfCanEdit())return;
    const F=P.form;
    $$('[data-dfkind]').forEach(b=>b.onclick=()=>{F.pc_kind=b.dataset.dfkind;dfMark();dfDraw();});
    $('#df-ref').oninput=e=>{F.pc_ref=e.target.value;dfMark();};
    $$('[data-dfi]').forEach(b=>b.addEventListener(b.tagName==='SELECT'?'change':'input',e=>{F.details[+b.dataset.dfi][b.dataset.dfk]=e.target.value;dfMark();}));
    $('#df-verdict').onchange=e=>{F.verdict=e.target.value;dfMark();};
    $$('[data-dfstate]').forEach(b=>b.onclick=()=>{F.state=b.dataset.dfstate;dfMark();$$('[data-dfstate]').forEach(x=>{x.classList.toggle('on',x===b);x.setAttribute('aria-pressed',String(x===b));});const tag=$('.df-formtitle .df-state');tag.textContent=DF_STATE[F.state];tag.className='df-state s-'+F.state;});
    $('#df-feedback').oninput=e=>{F.feedback=e.target.value;dfMark();};
    $('#df-add').onclick=()=>{if(F.details.length>=12)return toast('증상은 12개까지 추가할 수 있습니다',true);F.details.push(dfNewItem());dfMark();dfDraw();};
    $$('[data-dfremove]').forEach(b=>b.onclick=async()=>{if(F.details.length<=1)return;const i=+b.dataset.dfremove,o=F.details[i];if(Object.values(o).some(v=>String(v||'').trim())&&!await confirmBox('이 증상과 연결된 부품 입력을 제거할까요?','제거','취소'))return;F.details.splice(i,1);dfMark();dfDraw();});
    $('#df-save').onclick=()=>dfSave(false);
  }
  async function dfSelect(id){
    const P=dfData();if(!await dfGuard())return;
    const c=P.rows.find(x=>String(x.id)===String(id));if(!c)return;
    P.sel=c.id;P.form=dfCopyForm(c);P.dirty=false;dfDraw();
  }
  async function dfSave(finish){
    const P=dfData(),F=P.form;
    if(!F||!dfCanEdit()||P.saving)return;
    if(!F.pc_ref.trim())return toast(F.pc_kind==='order'?'주문번호를 입력하세요':'제조 모델명을 입력하세요',true);
    if(F.details.some(x=>!String(x.symptom||'').trim()))return toast('발생 증상을 선택하세요',true);
    if(!F.legacy&&F.details.some(x=>(x.code||x.name||x.part||x.cause==='initial')&&(!String(x.code||'').trim()||!String(x.name||'').trim()||!String(x.part||'').trim())))return toast('확인된 부품은 제품코드·제품명·분류를 모두 입력하세요',true);
    const input=JSON.parse(JSON.stringify(F));if(finish)input.state='done';
    input.pc_ref=String(input.pc_ref||'').trim();
    input.details.forEach(d=>{
      ['symptom','symptom_note','part','name','cause','action','note'].forEach(k=>{d[k]=String(d[k]||'').trim();});
      d.code=String(d.code||'').trim().toUpperCase();
    });
    if(input.state==='done'&&!input.verdict)return toast('점검 완료 시 최종 원인 판단을 선택하세요',true);
    if(input.state==='done'&&input.verdict==='initial'&&!input.details.some(x=>x.cause==='initial'))return toast('초기불량 제품의 원인 분류를 확인하세요',true);
    if(input.state==='done'&&input.verdict!=='initial'&&input.details.some(x=>x.cause==='initial'))return toast('초기불량 부품이 있으면 최종 판단도 부품 초기불량으로 선택하세요',true);
    const buttons=['#df-save','#df-done'].map(x=>$(x)).filter(Boolean);P.saving=true;buttons.forEach(b=>b.disabled=true);
    try{
      let result=await api('defect',{op:'save',data:input});
      if(result.duplicate){
        const existing=(result.existing||[]).map(x=>'#'+esc(x.id)+' · '+esc(x.work_date)+' · '+esc(DF_STATE[x.state]||x.state)).join('<br>');
        if(!await confirmBox('같은 주문번호·제조명의 접수 기록이 있습니다.<br>'+existing+'<br><br>기존 본체라면 취소하고 해당 기록을 이어서 처리하세요.<br>실제로 다른 본체일 때만 별도 접수하세요.','다른 본체로 접수','취소'))return;
        input.confirm_duplicate=true;
        result=await api('defect',{op:'save',data:input});
      }
      P.dirty=false;P.sel=result.row.id;toast('불량 처리 내용이 저장됐습니다');await dfFetch(true);
    }catch(e){toast(e.message,true);}
    finally{P.saving=false;buttons.forEach(b=>b.disabled=false);}
  }
  function dfBackBar(title){return `<div class="df-subhead">${S.df?.role==='viewer'?'':'<button id="df-back">‹ 불량 처리</button>'}<h2>${title}</h2></div>`;}
  async function dfChangeDate(date){
    const P=dfData();if(!date||date>S.today||date===P.date)return;
    if(!await dfGuard())return;P.date=date;P.loaded=false;P.tab='work';await dfFetch(false);
  }
  function dfExtraBind(){
    const P=dfData();
    $$('[data-dfday]').forEach(b=>b.onclick=()=>dfChangeDate(+b.dataset.dfday===0?S.today:C.addDays(P.date,+b.dataset.dfday)));
    const del=$('#df-delete');if(del)del.onclick=()=>{
      if(P.saving)return;
      const F=P.form;if(!F?.id||!dfCanEdit())return;
      modal(`<h3>불량 접수 삭제</h3><p><b>${esc(F.pc_ref)}</b> · #${esc(F.id)}</p><p class="muted">목록과 통계에서 제외되며, 원본과 삭제 사유는 이력에 보관됩니다.</p><label for="df-delete-reason">삭제 사유 (필수)</label><textarea id="df-delete-reason" rows="3" maxlength="500" placeholder="잘못 등록한 내용 등 삭제 사유를 입력하세요"></textarea><div class="btns"><button type="button" data-c>취소</button><button type="button" id="df-delete-confirm" class="dng">사유를 남기고 삭제</button></div>`,(bg,close)=>{
        $('[data-c]',bg).onclick=close;
        $('#df-delete-confirm',bg).onclick=async()=>{
          const reason=$('#df-delete-reason',bg).value.trim();if(reason.length<2)return toast('삭제 사유를 2자 이상 작성하세요',true);
          const b=$('#df-delete-confirm',bg);b.disabled=true;bg._lock=true;P.saving=true;
          try{await api('defect',{op:'delete',id:F.id,revision:F.revision,reason});P.dirty=false;close();toast('삭제 사유와 이력을 보관했습니다');await dfFetch(false);}
          catch(e){b.disabled=false;bg._lock=false;toast(e.message,true);}finally{P.saving=false;}
        };
        $('#df-delete-reason',bg).focus();
      });
    };
  }
  const dfStatsParams=()=>{const P=dfData();return {from:P.from,to:P.to,code:P.statCode||'',part:P.statPart||'',symptom:P.statSymptom||''};};
  async function dfStatsLoad(){
    const P=dfData(),token=S.token,seq=P.statsSeq=(P.statsSeq||0)+1;
    P.from=P.from||P.date.slice(0,7)+'-01';P.to=P.to||P.date;P.statsError='';P.caseSeq=(P.caseSeq||0)+1;
    const query=dfStatsParams();$('#main').innerHTML='<div class="pgb df-root">'+dfBackBar('불량 통계')+'<div class="df-empty">기간과 분류를 확인 중입니다…</div></div>';
    try{
      const data=await api('defect',{op:'stats',...query});
      if(token!==S.token||S.view!=='df'||seq!==P.statsSeq)return;
      P.stats=data;P.statFacets=data.facets||{};P.statsQuery=query;dfDrawStats();
    }catch(e){if(token!==S.token||S.view!=='df'||seq!==P.statsSeq)return;P.stats=null;P.statsError=e.message;dfDrawStats();}
  }
  function dfDrawStats(){
    const P=dfData(),R=P.stats||{},facets=P.statFacets||{};
    // v37.45 : 막대 · 고르기 단추 = 목록 꼬리표(v37.31)와 같은 부품 · 증상 색
    const palette={part:['#64748b','#344b75','#7d5cc7','#2a8a80','#c2557f','#8a6d12','#6b7280'],symptom:['#4f7fb8','#8a6d12','#7d5cc7','#2a8a80','#b07a4f','#c83229','#6b7280']};
    const tone=(name,kind)=>kind==='part'&&name==='쿨러'?'#4f7fb8':palette[kind][dfTagTone(name,kind)%7];
    const pills=(kind,values,current)=>['',...new Set([...(values||[]),...(current?[current]:[])])].map(v=>`<button type="button" class="df-filter-pill${v===current||(!v&&!current)?' on':''}" data-dffilter="${kind}" data-dfvalue="${esc(v)}" aria-pressed="${v===(current||'')}"${v?` style="--df-accent:${tone(v,kind==='part'?'part':'symptom')}"`:''}>${esc(v||'전체')}</button>`).join('');
    // v37.63 : 한 화면 — 세 목록을 나란히. 처음에는 앞줄만 보이고 나머지는 [더 보기]로 펼침 (안쪽 스크롤 없음)
    const can=dfCaseCan(),total=Number(R.total)||0,LIM={categories:10,symptoms:10,products:8},open=P.statOpen=P.statOpen||{};
    const card=(rows,title,note,kind)=>{
      const max=Math.max(1,...rows.map(x=>Number(x.count))),lim=LIM[kind],more=rows.length-lim>1?rows.length-lim:0,tag=can?'button':'div';
      return `<section class="df-reportcard df-chartcard${kind==='products'?' pdcard':''}"><div class="df-chart-title"><h3>${title}</h3><small>${note}</small><button type="button" data-dfcsv="${kind}">엑셀</button></div><div class="df-chartrows${more&&!open[kind]?' few':''}">${rows.map((x,i)=>{
        const count=Number(x.count)||0,share=total?count/total*100:0,xt=more&&i>=lim?' xt':'',at=can?` type="button" data-dfchart="${kind}" data-dfchartindex="${i}" aria-label="${esc(kind==='products'?x.code:x.name)} ${count}건 내역 보기"`:'';
        return kind==='products'?`<${tag}${at} class="df-chartrow pd${xt}"><span class="df-chartname"><b>${esc(x.code)}</b><span>${esc(x.name||'')}</span></span>${dfChip(x.part||'미분류','part')}<span class="df-chartvalue"><b>${count}<em>건</em></b></span></${tag}>`
        :`<${tag}${at} class="df-chartrow${xt}" style="--df-accent:${tone(x.name,kind==='categories'?'part':'symptom')}"><span class="df-chartname">${esc(x.name)}</span><span class="df-charttrack"><span style="width:${count/max*100}%"></span></span><span class="df-chartvalue"><b>${count}<em>건</em></b><small>${share.toFixed(1)}%</small></span></${tag}>`;
      }).join('')||'<div class="df-empty">해당 조건의 기록이 없습니다.</div>'}</div>${more?`<button type="button" class="df-stmore" data-dfmore="${kind}" data-n="${more}" aria-expanded="${!!open[kind]}">${open[kind]?'접기 ▴':more+'개 더 보기 ▾'}</button>`:''}</section>`;
    };
    $('#main').innerHTML=`<div class="pgb df-root df-report">${dfBackBar('불량 통계')}
      <section class="df-statfilters"><div class="df-strow"><div class="df-statpresets">${[['month','이번 달'],['7','최근 7일'],['30','최근 30일']].map(([k,t])=>`<button type="button" data-dfperiod="${k}">${t}</button>`).join('')}</div>
        <div class="df-stat-tools"><label>시작일<input type="date" id="df-from" value="${esc(P.from)}"></label><label>종료일<input type="date" id="df-to" value="${esc(P.to)}"></label><label>제품코드<input type="search" id="df-stat-code" maxlength="80" placeholder="코드 전체 입력" value="${esc(P.statCode||'')}"></label><button type="button" id="df-stat-apply" class="primary">조회</button><button type="button" id="df-stat-reset">초기화</button></div></div>
        <div class="df-filter-line"><b>부품 카테고리</b><div class="df-filter-buttons" role="group" aria-label="부품 카테고리 선택">${pills('part',facets.parts,P.statPart)}</div></div>
        <div class="df-filter-line"><b>발생 증상</b><div class="df-filter-buttons" role="group" aria-label="발생 증상 선택">${pills('symptom',facets.symptoms,P.statSymptom)}</div></div>
      </section>
      ${P.statsError?`<p class="warn" role="alert">${esc(P.statsError)}</p>`:''}
      <div class="df-stsum"><span>선택 조건의 불량 본체</span><strong id="df-total">${P.stats?total:'—'}<em>건</em></strong>${can?'<button type="button" id="df-cases-all">전체 내역 보기</button><small>줄을 누르면 해당 처리 내역을 봅니다.</small>':''}<details class="df-strule"><summary>집계 기준</summary><p>최초 접수일 기준이고 삭제한 기록은 뺍니다. 확인중·진행중·완료를 포함한 접수 본체 기준입니다.<br>한 본체의 같은 항목은 한 번 집계합니다. 여러 부품·증상이 있는 본체는 각 항목에 포함되므로 항목별 합계가 전체보다 클 수 있습니다. 비율은 선택 조건의 전체 본체 대비입니다.<br>제품코드는 완료·초기불량 확정 부품 중 코드가 기록된 건만 집계합니다. 코드 미기록 과거 자료는 포함되지 않습니다.</p></details></div>
      <div class="df-stcards">${card(R.categories||[],'카테고리별','접수 본체','categories')}${card(R.symptoms||[],'증상별','접수 본체','symptoms')}${card(R.products||[],'제품코드별','초기불량 확정 부품','products')}</div>
      <div id="df-stat-details" class="df-stat-details"></div></div>`;
    if($('#df-back'))$('#df-back').onclick=async()=>{P.tab='work';await dfFetch(true);};
    const take=()=>{P.from=$('#df-from').value;P.to=$('#df-to').value;P.statCode=$('#df-stat-code').value.trim().toUpperCase();};
    $('#df-stat-apply').onclick=()=>{take();dfStatsLoad();};
    $$('[data-dffilter]').forEach(b=>b.onclick=()=>{take();P[b.dataset.dffilter==='part'?'statPart':'statSymptom']=b.dataset.dfvalue;dfStatsLoad();});
    $('#df-stat-code').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();take();dfStatsLoad();}};
    $('#df-stat-reset').onclick=()=>{P.statPart=P.statSymptom=P.statCode='';P.from=P.date.slice(0,7)+'-01';P.to=P.date;dfStatsLoad();};
    $$('[data-dfperiod]').forEach(b=>b.onclick=()=>{take();P.to=S.today;P.from=b.dataset.dfperiod==='month'?S.today.slice(0,7)+'-01':C.addDays(S.today,1-Number(b.dataset.dfperiod));dfStatsLoad();});
    $$('[data-dfmore]').forEach(b=>b.onclick=()=>{const k=b.dataset.dfmore,on=open[k]=!open[k];b.previousElementSibling.classList.toggle('few',!on);b.setAttribute('aria-expanded',String(on));b.textContent=on?'접기 ▴':b.dataset.n+'개 더 보기 ▾';});
    $$('[data-dfchart]').forEach(b=>b.onclick=()=>{const kind=b.dataset.dfchart,x=(R[kind]||[])[+b.dataset.dfchartindex];dfShowCases({...P.statsQuery,...(kind==='products'?{code:x.code}:kind==='symptoms'?{symptom:x.name}:{part:x.name})},1,kind==='products');});
    if($('#df-cases-all'))$('#df-cases-all').onclick=()=>dfShowCases(P.statsQuery,1,false);
    $$('[data-dfcsv]').forEach(btn=>btn.onclick=async()=>{
      const tab=btn.dataset.dfcsv,data=R[tab]||[];btn.disabled=true;try{
        const X=await loadXLSX(),rows=tab==='products'?[['제품코드','모델명','카테고리','초기불량건수'],...data.map(x=>[String(x.code),String(x.name||''),String(x.part||''),Number(x.count)])]:[[tab==='symptoms'?'발생 증상':'카테고리','본체 접수건수'],...data.map(x=>[String(x.name),Number(x.count)])];
        const ws=X.utils.aoa_to_sheet(rows);for(let i=1;i<rows.length;i++)for(let j=0;j<rows[i].length-1;j++)ws[X.utils.encode_cell({r:i,c:j})]={t:'s',v:rows[i][j],z:'@'};
        const wb=X.utils.book_new();X.utils.book_append_sheet(wb,ws,'불량통계');X.writeFile(wb,'조립불량_'+tab+'_'+P.from+'_'+P.to+'.xlsx');
      }catch(e){toast(e.message,true);}finally{btn.disabled=false;}
    });
  }
  // Display-only cleanup. Stored feedback and source notes remain unchanged.
  function dfCaseSummary(c, items) {
    const raw=String(c.feedback||'').trim();
    const legacy=/^\[엑셀 과거 기록 이관\s*·[^\]\n]*\]/.test(raw);
    const unique=xs=>[...new Set(xs.map(x=>x.trim()).filter(Boolean))];
    if(!legacy)return {text:raw,legacy:false,raw};
    const useful=items.flatMap(d=>String(d.note||'').split(/\r?\n/).filter(s=>/^(불량원인|최종처리|재검수)\s*:/.test(s)).map(s=>(items.length>1?(d.part||'미분류')+' · ':'')+s));
    const extra=raw.split(/\r?\n/).filter(s=>s.trim()&&!/^\[엑셀 과거 기록 이관\s*·/.test(s)&&!/^원본 행 \d+ \/ 등록일 /.test(s)&&!/^(조립자|검수자|원인부품 분류|불량제품명\(모델명\)|상품코드|처리시간|처리결과|귀책분류|기존 원본시트|기존 담당자 원문)\s*:/.test(s));
    return {text:unique([...useful,...extra]).join('\n'),legacy:true,raw};
  }
  function dfCaseFeedback(c,items){
    const v=dfCaseSummary(c,items),text=v.text||'최종 처리 내용 미기록';
    const summary=`<span class="df-case-preview">${esc(text)}</span>`;
    const source=v.legacy?[v.raw,...items.map(d=>(d.part||'미분류')+'\n'+(d.note||''))].filter(Boolean).join('\n\n'):text;
    return v.legacy||text.length>100||text.split('\n').length>2?`<details class="df-case-note"><summary>${summary}<small>${v.legacy?'상세 · 이관 원문':'더 보기'}</small></summary><div class="df-case-full">${esc(source)}</div></details>`:`<div class="df-case-plain">${esc(text)}</div>`;
  }
  function dfCaseRow(c,items){
    const state=['check','replace','done'].includes(c.state)?c.state:'check';
    return `<tr><td class="df-case-date">${esc(c.work_date)}</td><td class="df-case-ref"><b>${esc(c.pc_ref)}</b></td><td><span class="df-case-state ${state}">${esc(DF_STATE[c.state]||c.state)}</span></td><td>${items.map(d=>`<div class="df-case-product"><div>${dfChip(d.symptom,'symptom')} ${d.part?dfChip(d.part,'part'):''}</div><div class="df-case-model">${d.code?`<b>${esc(d.code)}</b> · `:''}${esc(d.name||'제품명 미기록')}</div></div>`).join('')}</td><td>${dfCaseFeedback(c,items)}</td></tr>`;
  }

  async function dfShowCases(query,page,initial){
    const P=dfData(),panel=$('#df-stat-details'),seq=P.caseSeq=(P.caseSeq||0)+1,token=S.token;
    if(!panel||!dfCaseCan())return;panel.innerHTML='<p>처리 내역을 조회 중입니다…</p>';
    const wrap=panel.closest('.df-report'),shut=()=>{P.caseSeq++;panel.innerHTML='';wrap?.classList.remove('cases');};wrap?.classList.add('cases');
    try{
      const data=await api('defect',{op:initial?'productCases':'cases',...query,page});
      if(token!==S.token||S.view!=='df'||seq!==P.caseSeq||!panel.isConnected)return;
      const rows=data.rows||[],pages=Math.max(1,Math.ceil(data.total/data.page_size));
      const filtered=c=>(c.details||[]).filter(d=>(!query.code||d.code===query.code)&&(!query.part||(d.part||'미분류')===query.part)&&(!query.symptom||d.symptom===query.symptom)&&(!initial||d.cause==='initial'));
      const what=[query.code,query.part,query.symptom].filter(Boolean).join(' · ')||'전체';
      panel.innerHTML=`<div class="df-casehd"><button type="button" id="df-cases-shut">‹ 통계로</button><h4>처리 내역 · ${esc(what)} · ${data.total}건</h4></div><div class="df-tablewrap"><table class="df-case-table"><colgroup><col style="width:108px"><col style="width:138px"><col style="width:78px"><col style="width:36%"><col></colgroup><thead><tr><th>접수일</th><th>주문번호 / 제조명</th><th>상태</th><th>증상 · 부품 · 제품코드</th><th>최종 확인</th></tr></thead><tbody>${rows.map(c=>dfCaseRow(c,filtered(c))).join('')||'<tr><td colspan="5">조건에 맞는 내역이 없습니다.</td></tr>'}</tbody></table></div><div class="df-casepages"><button type="button" data-dfpage="-1"${page<=1?' disabled':''}>이전</button><span>${page} / ${pages} 페이지 · ${data.page_size}건씩 표시</span><button type="button" data-dfpage="1"${page>=pages?' disabled':''}>다음</button></div>`;
      $$('[data-dfpage]',panel).forEach(b=>b.onclick=()=>dfShowCases(query,page+Number(b.dataset.dfpage),initial));$('#df-cases-shut').onclick=shut;
    }catch(e){if(panel.isConnected&&seq===P.caseSeq){panel.innerHTML=`<div class="df-casehd"><button type="button" id="df-cases-shut">‹ 통계로</button></div><p class="warn">${esc(e.message)}</p>`;$('#df-cases-shut').onclick=shut;}}
  }

  async function dfSettingsLoad(){
    const P=dfData();$('#main').innerHTML='<div class="pgb df-root">'+dfBackBar('불량 관리 설정')+'<div class="df-empty">설정을 불러오는 중…</div></div>';
    try{P.settings=await api('defect',{op:'settings'});P.role=P.settings.role;dfDraw();}catch(e){toast(e.message,true);P.tab='work';dfDraw();}
  }
  function dfDrawSettings(){
    const P=dfData(),r=P.settings||{},cfg=r.cfg||{},users=r.users||[];
    const opt=(selected,filter)=>'<option value="">미지정</option>'+users.filter(filter||(()=>true)).map(x=>`<option value="${esc(x.id)}"${x.id===selected?' selected':''}>${esc(x.name)} (${esc(x.group)} · ${esc(x.role)})</option>`).join('');
    let selected=new Set(cfg.deputy_ids||[]);
    $('#main').innerHTML=`<div class="pgb df-root df-settings">${dfBackBar('불량 관리 설정')}<div class="df-configgrid"><section class="df-configcard"><h3>담당자 지정</h3><p>정·부 담당자는 불량 처리를, 담당 매니저는 담당자·분류 설정을 관리합니다.</p><label>담당(정)<select id="df-c-primary">${opt(cfg.primary_id)}</select></label><label for="df-deputy-search">담당(부)</label><div class="df-picker"><input id="df-deputy-search" type="search" placeholder="이름을 검색해 추가하세요" autocomplete="off" aria-controls="df-deputy-results"><div id="df-deputy-results" class="df-picker-results" aria-label="이름 검색 결과" hidden></div></div><div id="df-deputy-selected" class="df-selected" aria-live="polite"></div>${P.role==='admin'?`<label>담당 매니저<select id="df-c-manager">${opt(cfg.manager_id,x=>x.role==='매니저')}</select></label>`:''}<div class="df-configinfo">선택한 담당자만 표시합니다. 같은 이름은 그룹을 확인해 선택하세요.</div></section><section class="df-configcard"><h3>입력 분류 관리</h3><p>한 줄에 항목 하나씩 입력합니다. 기존 기록은 변경되지 않습니다.</p><label>발생 증상<textarea id="df-c-symptoms" rows="7">${esc((cfg.symptoms||[]).join('\n'))}</textarea></label><label>부품 카테고리<textarea id="df-c-parts" rows="7">${esc((cfg.parts||[]).join('\n'))}</textarea></label><p class="df-help">과거 분류를 지워도 기존 기록은 유지됩니다. 색상은 분류 이름에 따라 일관되게 표시됩니다.</p></section></div><div class="df-configfoot"><span id="df-dirty" class="df-dirty" role="status"></span><button type="button" id="df-config-save" class="primary">설정 저장</button></div></div>`;
    const search=$('#df-deputy-search'),results=$('#df-deputy-results');
    const paint=()=>{
      $('#df-deputy-selected').innerHTML=`<small>선택 ${selected.size}명</small>`+[...selected].map(id=>{const u=users.find(x=>x.id===id);return `<span class="df-personchip"><b>${esc(u?.name||'계정 확인 필요')}</b><small>${esc(u?.group||'')}</small><button type="button" data-dfdeputy-remove="${esc(id)}" aria-label="${esc(u?.name||id)} 부담당자 해제">×</button></span>`;}).join('');
      $$('[data-dfdeputy-remove]').forEach(b=>b.onclick=()=>{selected.delete(b.dataset.dfdeputyRemove);dfMark();paint();});
      const q=search.value.trim().toLocaleLowerCase();results.hidden=!q;
      if(!q){results.innerHTML='';return;}
      const matches=users.filter(u=>u.id!==$('#df-c-primary').value&&!selected.has(u.id)&&u.name.toLocaleLowerCase().includes(q));
      results.innerHTML=matches.slice(0,8).map(u=>`<button type="button" data-dfdeputy-add="${esc(u.id)}"><span><b>${esc(u.name)}</b><small>${esc(u.group)} · ${esc(u.role)}</small></span><em>＋ 추가</em></button>`).join('')||'<p>추가할 검색 결과가 없습니다.</p>';
      if(matches.length>8)results.innerHTML+='<p>검색 결과가 많습니다. 이름을 더 입력하세요.</p>';
      $$('[data-dfdeputy-add]').forEach(b=>b.onclick=()=>{if(selected.size>=15)return toast('부담당자는 최대 15명입니다',true);selected.add(b.dataset.dfdeputyAdd);search.value='';dfMark();paint();search.focus();});
    };
    search.oninput=paint;search.onkeydown=e=>{if(e.key==='Escape'){search.value='';paint();}if(e.key==='Enter'){e.preventDefault();const b=results.querySelector('[data-dfdeputy-add]');if(b)b.click();}};
    $('#df-c-primary').onchange=e=>{selected.delete(e.target.value);dfMark();paint();};
    ['#df-c-symptoms','#df-c-parts','#df-c-manager'].forEach(s=>{const x=$(s);if(x)x.addEventListener(x.tagName==='SELECT'?'change':'input',dfMark);});
    paint();
    $('#df-back').onclick=async()=>{if(!await dfGuard())return;P.dirty=false;P.tab='work';await dfFetch(true);};
    $('#df-config-save').onclick=async()=>{
      const split=id=>$('#'+id).value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
      const data={primary_id:$('#df-c-primary').value,deputy_ids:[...selected],symptoms:split('df-c-symptoms'),parts:split('df-c-parts')};
      if(P.role==='admin')data.manager_id=$('#df-c-manager').value;
      const b=$('#df-config-save');b.disabled=true;
      try{await api('defect',{op:'settingsSave',data,revision:cfg.revision});P.dirty=false;toast('설정을 저장했습니다');await dfLoadAuth();if(!dfCan()){await go('dash');return;}await dfSettingsLoad();}
      catch(e){b.disabled=false;toast(e.message,true);}
    };
  }

  // v29.92: authorized, read-only schedule reminder and attribution-month report.
  const loginScheduleRows=(D,today,me)=>(D.ev||[]).filter(e=>e.d<=today&&e.e>=today&&(e.grp==='전체'||me.role==='관리자'||(me.mg||[]).includes(e.grp)||e.owner===me.id)).sort((a,b)=>String(a.tm||'~').localeCompare(String(b.tm||'~'))||String(a.id).localeCompare(String(b.id)));
  const loginPopupAllowed = token => token === S.token && !!S.me && !S.pv && !S.mpv && !APPCAM;   // v31.76 : 검수 카메라 앱에서는 로그인 알림 팝업 없음
  async function waitForLoginDialogs(token) {
    for(let n=0;document.querySelector('.modal-bg,.hr-ov');n++){
      if(n>=240||!loginPopupAllowed(token))return false;
      await new Promise(r=>setTimeout(r,500));
    }
    return loginPopupAllowed(token);
  }
  async function loginAttendancePopup(token) {
    const groups=S.me?.mg||[];
    if(!loginPopupAllowed(token)||!isMgrUser()||isRO()||!groups.length)return;
    const ym=curPeriod()?.ym, range=periodRange(ym);
    const yesterday=C.addDays(S.today,-1);
    if(!range||!adjOn(ym)||yesterday<range.from)return;
    if(!S._adj?.[ym])await adjPrep(range.from,yesterday);
    if(!loginPopupAllowed(token)||!await waitForLoginDialogs(token))return;
    const rows=(teamDays(ym,range.from,yesterday)||[]).filter(r=>groups.includes(r.grp)&&r.pend&&!r.conf);
    if(rows.length)confirmModal(rows,ym,()=>{
      if(!loginPopupAllowed(token))return;
      if(S.view==='dash')renderDash();
      else if(S.view==='manage')renderManage();
    },true);
  }
  function dutyRotation(dates, order, assigned, unavailable, previousQueue = []) {
    const queue = [...new Set([...previousQueue.filter(id => order.includes(id)), ...order])];
    const rows = {...assigned};
    for (const date of dates) {
      const existing = rows[date];
      const candidate = existing || queue.find(id => !(unavailable[date] || []).includes(id));
      if (!candidate) continue;
      rows[date] = candidate;
      const ix = queue.indexOf(candidate);
      if (ix !== -1) queue.push(...queue.splice(ix, 1));
    }
    return {rows, queue};
  }
  async function dutyApi(op, data = {}) {
    if (S.pv || S.mpv || !S.token || (op === 'save' && isRO())) throw Error('현재 화면에서는 당직표에 접근할 수 없습니다');
    const token = S.token;
    const response = await fetch(SB_URL + '/rest/v1/rpc/manager_duty', {
      method: 'POST', headers: API_HEADERS(), signal: AbortSignal.timeout(12000),
      body: JSON.stringify({req:{...data,op,token}})
    });
    const result = await response.json();
    if (token !== S.token || !response.ok || !result.ok) throw Error(result.message || '당직 스케줄을 불러오지 못했습니다');
    return result;
  }
  function dutyDates(start,end) {
    const dates=[];
    for(let d=start;d<=end;d=C.addDays(d,1)) dates.push(d);
    return dates;
  }
  function dutyPreviousQueue(data,order) {
    const originals=data.previousRotation.filter(id=>order.includes(id));
    if (originals.join()!==order.join()) return order;
    return dutyRotation(Object.keys(data.previous).sort(),order,data.previous,{}).queue;
  }
