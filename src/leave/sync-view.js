(function(root){
 'use strict';const C=root.AttendanceCore,S=root.ActualSyncCore;let state=null;
 const labels={add:'추가',change:'변경',delete:'삭제',same:'일치'};
 const fmt=v=>Array.isArray(v)?v.map(x=>x[0]+(x[1]&&x[1]!=='확정'?' ('+x[1]+')':'')).join(' / '):v||'-';
 function render(host,ctx){
  const A=ctx.A,esc=A.esc;if(!state||state.token!==A.S.token)state={token:A.S.token,text:'',plan:null,result:null,busy:false,message:''};
  const U=state,active=()=>state===U&&U.token===A.S.token&&host.isConnected,may=()=>!!ctx.data.canEdit&&!A.S.me?.ro;
  U.repaint=()=>{if(active())show();};
  const repaint=()=>{if(state===U&&U.token===A.S.token)U.repaint();};
  async function read(){
   const p=C.parse(U.text,null);if(p.errors.length)throw Error(p.errors.join('\n'));
   if(!p.months.length||new Set(p.months.map(m=>m.slice(0,4))).size!==1)throw Error('한 연도의 월간 전체 자료를 복사해주세요.');
   const data=await A.api('lvGet',{year:+p.months[0].slice(0,4)});if(!active())return null;ctx.data=data;
   const plan=S.prepare(p,data);if(plan.errors.length)throw Error(plan.errors.slice(0,5).join('\n'));
   return {plan,p};
  }
  function show(){
   const report=U.result||U.plan,rows=report?.rows?.filter(r=>r.status!=='same')||[];
   const count=report?(report.counts||report):null;
   host.innerHTML=`<section class="card actual-import"><b>실근무현황 업데이트</b><button type="button" id="actualUnreg" class="unrg" style="display:none;float:right"></button><p class="muted" style="margin:12px 0">선택 월을 실제 자료로 맞추고, 현재 명단 밖 기존 기록도 정리합니다.</p>
    <textarea id="actualText" rows="5" aria-label="실제 근무현황 붙여넣기" placeholder="월간 전체 근무현황을 붙여넣으세요." ${U.busy?'disabled':''}>${esc(U.text)}</textarea>
    <div class="row" style="justify-content:flex-end;gap:8px;flex-wrap:wrap;margin-top:10px"><button id="actualCompare" ${U.busy||!U.text.trim()?'disabled':''}>비교하기</button><button id="actualUpdate" class="primary" ${U.busy||!U.text.trim()||!may()?'disabled':''}>${U.busy?'처리 중…':'실제 내용으로 업데이트'}</button></div>
    <div id="actualReport">${U.message?'<div role="status" class="actual-message" style="margin-top:12px;white-space:pre-wrap">'+esc(U.message)+'</div>':''}
    ${report?.preservedDates?.length?'<p class="muted">명단이 없는 휴일·주말 및 원본에 빠진 날짜는 기존 기록 유지 (동기화 대상 제외): '+esc(report.preservedDates.join(', '))+'</p>':''}
    ${!may()?'<p class="muted">기존 연차·토요 관리 권한으로 업데이트할 수 있습니다.</p>':''}
    ${count?'<div style="margin:14px 0">추가 '+count.add+' · 변경 '+count.change+' · 삭제 '+count.delete+' · 일치 '+count.same+'</div>':''}
    ${report?'<div class="actual-tablewrap"><table class="list actual-table"><thead><tr><th class="l">구분</th><th>날짜</th><th>이름</th><th>기존 내용</th><th>실제 내용</th></tr></thead><tbody>'+rows.map(r=>'<tr><td>'+labels[r.status]+'</td><td>'+esc(r.date)+'</td><td>'+esc(r.name)+'</td><td>'+esc(fmt(r.before))+'</td><td>'+esc(fmt(r.after))+'</td></tr>').join('')+(rows.length?'':'<tr><td colspan="5">차이 없음</td></tr>')+'</tbody></table></div>':''}
    </div></section>`;
   const $=s=>host.querySelector(s);
   if(root.lvUnregPop&&may())A.api('lvUnreg',{op:'list'}).then(x=>{const b=$('#actualUnreg');if(!b||!x.list.length)return;b.style.display='';b.textContent='⚠ 관리툴 미등록 '+x.list.length+'건';b.onclick=()=>root.lvUnregPop(A);}).catch(()=>{});
   $('#actualText').oninput=e=>{U.text=e.target.value;U.plan=null;U.result=null;U.message='';$('#actualReport').replaceChildren();$('#actualCompare').disabled=!U.text.trim();$('#actualUpdate').disabled=!U.text.trim()||!may();};
   $('#actualCompare').onclick=async()=>{
    if(U.busy)return;U.busy=true;U.message='';show();
    try{const r=await read();if(!r)return;U.plan=r.plan;U.result=null;U.message='비교 완료 · 아직 반영 전입니다.';}
    catch(e){if(active())U.message=e.message;}finally{U.busy=false;repaint();}
   };
   $('#actualUpdate').onclick=async()=>{
    if(U.busy||!may())return;U.busy=true;U.message='';show();
    try{
     const r=await read();if(!r)return;if(!may())throw Error('연차·토요 관리 권한이 필요합니다.');
     U.plan=r.plan;
     const info=await A.api('lvActualSyncInfo',{});
     if(!active())return;
     if(info?.syncVersion!==3||info.importRevision!==4||info.coverageVersion!==3)throw Error('휴일·주말 안전 보존 SQL을 먼저 적용해주세요. 아직 저장하지 않았습니다.');
     if(r.plan.events.some(e=>e.k==='유계결근')&&!info.supportedKinds?.includes('유계결근'))throw Error('유계결근 처리 SQL을 먼저 적용해주세요. 아직 저장하지 않았습니다.');
     const result=await A.api('lvActualSync',{syncVersion:3,months:r.plan.months,scope:r.plan.scope,cleanupScope:r.plan.cleanupScope,events:r.plan.events,coverage:r.plan.coverage});
     if(!result.verified||result.syncVersion!==3)throw Error('전체 기록의 최종 일치 검증 결과를 확인하지 못했습니다.');
     U.text='';U.plan=null;U.result=result;U.message=result.preservedDates?.length?'업데이트 완료 · 검증된 날짜만 반영 · 미펼친 휴일·주말과 누락 날짜는 기존 기록 유지 · 복사 원문 폐기':'업데이트 완료 · 실제 자료와 일치 · 복사 원문 폐기';
     if(state!==U||U.token!==A.S.token)return;
     if(result.unreg&&root.lvUnregPop)setTimeout(()=>root.lvUnregPop(A),300);   // v34.88 : 관리툴 미등록 = 남기고 담당자에게 팝업
     try{await ctx.reload(+r.plan.months[0].slice(0,4));}catch(e){U.message+='\n달력은 화면을 다시 열어 확인해주세요.';}
    }catch(e){if(active())U.message='업데이트하지 못했습니다: '+e.message;}
    finally{U.busy=false;repaint();}
   };
  }
  show();
 }
  root.ActualAttendance={render,reset:()=>state=null};
  // v34.88 : 관리툴 미등록 팝업 — 업데이트 담당자 한 명만 확인 · 메시지 복사 · 취소된 것만 삭제
  root.lvUnregPop=async function(A){
   let r;try{r=await A.api('lvUnreg',{op:'list'});}catch(e){return;}
   const L0=r.list||[];if(!L0.length)return;const esc=A.esc,GC={'1그룹':'#2563eb','2그룹':'#e2701e','3그룹':'#7c3aed','4그룹':'#db2777','라인':'#0891b2','제조':'#a16207','안정화':'#4d7c0f','지원':'#64748b','출력':'#c2410c'},GO=Object.keys(GC);
   const W='일월화수목금토',md=d=>+d.slice(5,7)+'/'+ +d.slice(8)+'('+W[new Date(d+'T00:00:00').getDay()]+')',kn=k=>k==='주말근무'?'토요근무':k==='대체주휴일'?'대체휴무':k==='연차휴가'?'연차':k;
   const gs=[...new Set(L0.map(x=>x.grp))].sort((a,b)=>((GO.indexOf(a)+1)||99)-((GO.indexOf(b)+1)||99));
   const ppl=new Set(L0.map(x=>x.name)).size;
   const msg='📢 관리툴 휴무 미등록 안내 — 아래 인원은 관리툴에 등록 부탁드립니다\n'+gs.map(g=>'['+g+'] '+[...new Set(L0.filter(x=>x.grp===g).map(x=>x.name))].map(n=>n+' '+L0.filter(x=>x.grp===g&&x.name===n).map(x=>md(x.d)+' '+kn(x.k)).join(', ')).join(' · ')).join('\n');
   const bg=document.createElement('div');bg.className='modal-bg';
   bg.innerHTML=`<div class="modal unrgp"><h3>⚠ 관리툴 미등록 확인</h3><div class="sub">웹에서 확정됐는데 관리툴(실근무현황)에 없는 기록 · 지우지 않고 남겨 두었습니다</div>
    <div class="warn">미등록 <b>${L0.length}</b>건 · ${ppl}명</div><div class="lst">${gs.map(g=>`<div class="gh" style="color:${GC[g]||'#64748b'}">● ${esc(g||'기타')} <small>${L0.filter(x=>x.grp===g).length}건</small></div>`+L0.filter(x=>x.grp===g).map(x=>`<div class="it"><b>${esc(x.name)}</b><span>${md(x.d)}</span><span class="k k${esc(kn(x.k))}">${esc(kn(x.k))}</span><label><input type="checkbox" data-uc="${x.id}"> 취소된 것</label></div>`).join('')).join('')}</div>
    <div class="bt"><button type="button" id="ucL">나중에 확인</button><button type="button" id="ucM">📋 메시지 복사</button><button type="button" class="primary" id="ucO">확인 (취소 체크분 삭제)</button></div></div>`;
   document.body.appendChild(bg);const q=s=>bg.querySelector(s);
   q('#ucL').onclick=()=>bg.remove();
   q('#ucM').onclick=async()=>{try{await navigator.clipboard.writeText(msg);A.toast('메시지를 복사했습니다');}catch(e){prompt('복사하세요',msg);}};
   q('#ucO').onclick=async()=>{const ids=[...bg.querySelectorAll('[data-uc]:checked')].map(x=>+x.dataset.uc);if(ids.length&&!confirm(ids.length+'건을 취소된 것으로 보고 삭제할까요?'))return;
    try{if(ids.length){await A.api('lvUnreg',{op:'cancel',ids});A.toast(ids.length+'건 삭제했습니다');}bg.remove();}catch(e){A.toast(e.message,true);}};
  };

})(window);
