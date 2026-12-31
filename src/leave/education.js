
/* Education V8: independent UI; no mutation of existing work/leave modules. */
(function(){'use strict';
let A, E={batches:[],roster:[],conflicts:[],alt:[],editor:false,active:null,changed:false,unmatched:[],file:'',month:''};
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>Array.from(r.querySelectorAll(s));
const uid=()=>`e${Date.now().toString(36)}${Math.random().toString(36).slice(2,8)}`;
const ymd=(y,m,d)=>`${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
const md=d=>d?`${+d.slice(5,7)}/${+d.slice(8,10)}`:'미정';
const wd=d=>d?['일','월','화','수','목','금','토'][new Date(d+'T12:00:00').getDay()]:'';
const editor=()=>E.editor;
const sessions=()=>E.active?.sessions||[];
const eduMonthOK=m=>/^20\d\d-(0[1-9]|1[0-2])$/.test(m||'');
const eduMonthDefault=()=>A?.S?.today?.slice(0,7)||new Date().toISOString().slice(0,7);
const eduMonth=()=>eduMonthOK(E.month)?E.month:eduMonthDefault();
function eduMonthShift(delta){const [y,m]=eduMonth().split('-').map(Number);const d=new Date(Date.UTC(y,m-1+delta,1));return d.getUTCFullYear()+'-'+String(d.getUTCMonth()+1).padStart(2,'0');}
function eduSelectMonth(month){
 if(!eduMonthOK(month))return;
 // 다른 묶음에 해당 월 일정이 있는 경우, 미저장 변경이 없을 때만 전환한다.
 const own=(E.active?.sessions||[]).some(x=>x.date?.startsWith(month));
 if(!own){const other=E.batches.find(b=>b.id!==E.active?.id&&(b.sessions||[]).some(x=>x.date?.startsWith(month)));
   if(other){if(E.changed){A.toast('다른 교육 편성으로 이동하려면 먼저 저장하세요',true);return;}E.active=other;E.unmatched=[];}}
 E.month=month;draw();
}

const myName=()=>A.S.me?.name||'';
const norm=s=>String(s||'').replace(/\s/g,'').toLowerCase();
// Confirmed assembly-team aliases. Additional mappings are saved on this browser.
const nameLinkKey='pcassembly.education.nameLinks.v1';
const defaultNameLinks={
 [norm('이진영')]:{source:'이진영',name:'이진영2'},
 [norm('김현준')]:{source:'김현준',name:'김현준3'}
};
function savedNameLinks(){try{const v=JSON.parse(localStorage.getItem(nameLinkKey)||'{}');return v&&typeof v==='object'&&!Array.isArray(v)?v:{};}catch(_){return {};}}
function nameLinks(){return {...defaultNameLinks,...savedNameLinks()};}
function exactPerson(name){const list=E.roster.filter(p=>norm(p.name)===norm(name));return list.length===1?list[0]:null;}
function linkedPerson(link){if(!link||typeof link.name!=='string')return null;const list=E.roster.filter(p=>norm(p.name)===norm(link.name)&&(!link.id||String(p.id||'')===link.id)&&(link.grp===undefined||p.grp===link.grp));return list.length===1?list[0]:null;}
function findPerson(name){const key=norm(name),links=nameLinks();if(Object.prototype.hasOwnProperty.call(links,key)&&links[key])return linkedPerson(links[key]);return exactPerson(name);}
function rememberName(source,p){const links=savedNameLinks();links[norm(source)]={source:String(source).trim(),name:p.name,grp:p.grp,id:String(p.id||'')};try{localStorage.setItem(nameLinkKey,JSON.stringify(links));return true;}catch(_){A.toast('배정은 가능하지만 이름 연결을 이 브라우저에 저장하지 못했습니다',true);return false;}}
function disableNameLink(source){const links=savedNameLinks();links[norm(source)]=null;try{localStorage.setItem(nameLinkKey,JSON.stringify(links));return true;}catch(_){A.toast('이름 연결 변경을 저장하지 못했습니다',true);return false;}}
function manageNameLinks(){const links=Object.entries(nameLinks()).filter(([,p])=>p&&typeof p.name==='string');
 A.modal(`<h3>교육 엑셀 이름 연결</h3><p class="muted">다음 엑셀 업로드부터 적용됩니다. 현재 편성은 바뀌지 않습니다.<br>기본 연결 2건은 공통으로 적용됩니다. 추가·변경한 연결은 이 브라우저에만 저장됩니다.</p><div class="edu-link-list">${links.map(([key,p],i)=>`<div class="edu-name-link"><span><b>${esc(p.source||key)}</b> → <b>${esc(p.name)}</b>${p.grp?` · ${esc(p.grp)}`:''}${linkedPerson(p)?'':' <em>현재 직원 명단 확인 필요</em>'}</span><button data-link-remove="${i}">연결 해제</button></div>`).join('')||'<p>저장된 이름 연결이 없습니다.</p>'}</div><div class="edu-edit-grid"><label>엑셀에 적힌 이름<input id="edu-link-source" maxlength="100" placeholder="예: 홍길동"></label><label>사이트 직원 이름<input id="edu-link-target" list="edu-link-roster" maxlength="100" placeholder="예: 홍길동2"></label></div><datalist id="edu-link-roster">${E.roster.map(p=>`<option value="${esc(p.name)}">${esc(p.grp)}</option>`).join('')}</datalist><div class="acts"><button data-n>닫기</button><button class="primary" data-y>연결 저장</button></div>`,(bg,close)=>{
  $('[data-n]',bg).onclick=close;
  $('[data-y]',bg).onclick=()=>{const source=$('#edu-link-source',bg).value.trim(),p=exactPerson($('#edu-link-target',bg).value);if(!source||!p)return A.toast('엑셀 이름과 정확한 사이트 직원 이름을 입력하세요',true);if(!rememberName(source,p))return;close();manageNameLinks();};
  $$('[data-link-remove]',bg).forEach(b=>b.onclick=()=>{if(!disableNameLink(links[+b.dataset.linkRemove][0]))return;close();manageNameLinks();});
 });
}
const mkPerson=r=>({name:r.name,grp:r.grp,title:r.title||'사원',id:r.id||''});
const hits=(p,date)=>[...E.conflicts,...E.alt].filter(v=>norm(v.name)===norm(p.name)&&date>=v.date&&date<=(v.end||v.date));
const count=s=>(s.staff||[]).length;
const allCount=()=>sessions().reduce((n,s)=>n+count(s),0);
const unresolved=()=>E.unmatched.length;
const fmtDate=s=>`${md(s.date)}(${wd(s.date)})`;
function setChanged(){E.changed=true;status();}
function status(){let e=$('#edustatus');if(e)e.textContent=E.changed?'● 변경사항 미저장':E.active?.state==='published'?'● 확정 일정 (수정 시 재확정 필요)':'● 임시 편성';}
function inputFile(){const e=document.createElement('input');e.type='file';e.accept='.xlsx,.xls,.xlsm';e.onchange=()=>{if(e.files?.[0])upload(e.files[0]);};e.click();}
function parseDateText(txt,year){let m=String(txt||'').match(/(\d{1,2})\s*월\s*(\d{1,2})\s*일/);return m?ymd(year,+m[1],+m[2]):null;}
function parseTime(txt){let m=String(txt||'').match(/(\d{1,2})\s*:\s*(\d{2})\s*[~～\-]\s*(\d{1,2})\s*:\s*(\d{2})/);return m?[`${m[1].padStart(2,'0')}:${m[2]}`,`${m[3].padStart(2,'0')}:${m[4]}`]:['10:05','10:35'];}
// Fixed template coordinates must include empty leading rows and columns.
// sheet_to_json otherwise starts at !ref (for example B2), shifting every index.
function educationRows(sheet,options={}){if(!sheet?.['!ref'])return [];const X=window.XLSX,end=X.utils.decode_range(sheet['!ref']).e;return X.utils.sheet_to_json(sheet,{header:1,defval:'',...options,range:{s:{r:0,c:0},e:end}});}
function excelYear(wb){for(const name of wb.SheetNames){const rows=educationRows(wb.Sheets[name]).slice(0,8);for(const row of rows){for(const cell of row){const match=String(cell||'').match(/(20\d{2})년/);if(match)return +match[1];}}}return +(A.S.today||'2026').slice(0,4);}
function parseWorkbook(wb){const X=window.XLSX,year=excelYear(wb);let out=[],unknown=[];let source='';
 // 0. 2026-12 양식: '인원리스트_조립팀' 시트 · 교육일/성명 열 쌍(C:D, H:I) · 교육일은 세로 병합(첫 칸만 값).
 {const tsheet=wb.SheetNames.find(n=>/인원리스트.*조립|조립팀.*인원리스트/.test(n));
 if(tsheet){const rows=educationRows(wb.Sheets[tsheet],{raw:false});let hr=-1;
  for(let i=0;i<Math.min(rows.length,15);i++){const r=rows[i]||[];if(r.some(v=>String(v).replace(/\s/g,'')==='교육일')&&r.some(v=>String(v).replace(/\s/g,'')==='성명')){hr=i;break;}}
  if(hr>=0){source=tsheet;const H=rows[hr].map(v=>String(v).replace(/\s/g,''));
   let cs=wb.SheetNames.find(n=>/CS교육일정/.test(n)),topic='';
   if(cs){const ar=educationRows(wb.Sheets[cs],{raw:false}).find(r=>r.some(v=>String(v).includes('조립팀')));if(ar){const ti=ar.findIndex(v=>String(v).includes('조립팀'));topic=String(ar[ti+1]||'').trim();}}
   const pairs=[];H.forEach((v,c)=>{if(v==='교육일'){const nc=H.findIndex((x,j)=>j>c&&x==='성명');if(nc>c)pairs.push([c,nc]);}});
   const placeRow=rows.slice(0,hr).reverse().find(r=>r.some(v=>/회의실|교육실/.test(String(v))))||[];
   for(const [dc,nc] of pairs){let cur=null;const pl=String(placeRow.slice(Math.max(0,dc-1),nc+1).find(v=>/회의실|교육실/.test(String(v)))||'본사 3층 B1 회의실').trim();
    for(let i=hr+1;i<rows.length;i++){const txt=String(rows[i]?.[dc]||'');const date=parseDateText(txt,year);
     if(date){const [start,end]=parseTime(txt);const tm=txt.match(/\[([^\]]+)\]/);cur={key:uid(),date,start,end,topic:topic||(tm?tm[1]:'교육일정'),place:pl,staff:[]};out.push(cur);}
     const name=String(rows[i]?.[nc]||'').trim();if(!name||name==='성명'||!cur)continue;
     const p=findPerson(name);if(p){if(!cur.staff.some(x=>x.name===p.name))cur.staff.push(mkPerson(p));}else unknown.push({name,date:cur.date,reason:'사원 명단 불일치'});}}
   out.sort((a,b)=>a.date.localeCompare(b.date));}}}
 if(!out.length){ // 1. October master workbook: assembly section U:W:X; V date inherited from first row of session.
 const main=wb.SheetNames.find(n=>/사내 교육 인원리스트_본점/.test(n));
 if(main){source=main;const rows=educationRows(wb.Sheets[main],{raw:false});let cur=null;
 let header=wb.SheetNames.find(n=>/CS교육일정/.test(n));let summary=header?educationRows(wb.Sheets[header]):[];
 const assemblyRow=summary.find(r=>r.some(v=>String(v).includes('조립팀')))||[];
 const topic=String(assemblyRow[4]||'CS 교육'),room=String(rows[3]?.[20]||'본사 3층 B1 회의실');
 for(let i=5;i<rows.length;i++){
  const r=rows[i],txt=String(r[21]||'');let date=parseDateText(txt,year);
  if(date){const [start,end]=parseTime(txt);cur={key:uid(),date,start,end,topic,place:room,staff:[]};out.push(cur);}
  const name=String(r[22]||'').trim();if(!name||name==='성명'||!cur)continue;
  const p=findPerson(name);if(p){if(!cur.staff.some(x=>x.name===p.name))cur.staff.push(mkPerson(p));}else unknown.push({name,date:cur.date,reason:'사원 명단 불일치'});
 }
 }}
 // 2. Date-per-column workbook (11~12월). First row weekdays; second row dates; names from third row.
 if(!out.length){const wide=wb.SheetNames.find(n=>/11월12월|11~12|11월.?12월/.test(n));if(wide){source=wide;const rows=educationRows(wb.Sheets[wide],{raw:false});const topic=String(rows[11]?.[2]||'교육일정'),place=String(rows[14]?.[2]||'본사 3층 교육실 B1');
 const [start,end]=parseTime(String(rows[13]?.[2]||'10:05~10:35').replace(/시\s*/g,':').replace(/분/g,''));
 (rows[1]||[]).forEach((cell,i)=>{if(i<1)return;const date=parseDateText(cell,year);if(!date)return;const s={key:uid(),date,start,end,topic,place,staff:[]};out.push(s);
 for(let ri=2;ri<Math.min(rows.length,11);ri++){const name=String(rows[ri]?.[i]||'').trim();if(!name)continue;const p=findPerson(name);if(p)s.staff.push(mkPerson(p));else unknown.push({name,date,reason:'사원 명단 불일치'});}});
 }}
 // 3. Date/name pairs on general workbook 10월 H:R side-by-side.
 if(!out.length){const m=wb.SheetNames.find(n=>/10월/.test(n));if(m){source=m;const rows=educationRows(wb.Sheets[m],{raw:false});for(const [dc,nc] of [[8,9],[13,14],[18,19]]){let cur=null;for(let i=2;i<rows.length;i++) {const date=parseDateText(rows[i]?.[dc],year);if(date){const [start,end]=parseTime(rows[i]?.[dc]);cur={key:uid(),date,start,end,topic:'교육일정',place:'본사 3층 교육실 B1',staff:[]};out.push(cur);}let name=String(rows[i]?.[nc]||'').trim();if(!name||!cur||name==='성명')continue;const p=findPerson(name);if(p)cur.staff.push(mkPerson(p));else unknown.push({name,date:cur.date,reason:'사원 명단 불일치'});}}}}
 out=out.filter(s=>s.staff.length||unknown.some(u=>u.date===s.date));
 return {out,unknown,source};}
async function upload(file){try{await A.loadLib('XLSX','https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js');let book=XLSX.read(await file.arrayBuffer(),{type:'array',raw:false,cellDates:false});const result=parseWorkbook(book);if(!result.out.length){A.toast('조립팀 교육 명단을 찾지 못했습니다. 업로드 양식을 확인하세요',true);return;}
 if(E.changed&&!await A.confirmBox('저장하지 않은 기존 편성을 엑셀 내용으로 교체할까요?','교체'))return;
 E.active={id:null,title:'교육일정',sourceFile:file.name,revision:0,state:'draft',sessions:result.out};E.file=file.name;E.unmatched=result.unknown;E.month=result.out[0]?.date?.slice(0,7)||eduMonth();setChanged();draw();A.toast(`교육 ${result.out.length}회·${allCount()}명 분석${result.unknown.length?' · 확인 필요 '+result.unknown.length+'명':''}`);
 }catch(ex){A.toast('엑셀 분석 실패: '+ex.message,true);}}
function render(host){host.innerHTML='<div class="edubody"><div class="card">교육일정을 불러오는 중입니다…</div></div>';load(host);}
async function load(host){try{const r=await A.api('eduList');E.batches=r.batches||[];E.roster=r.roster||[];E.conflicts=r.conflicts||[];E.alt=r.alt||[];E.editor=!!r.editor;
 if(!E.active||!E.changed){E.active=E.batches.find(b=>b.id===E.active?.id)||E.batches[0]||null;E.unmatched=[];E.changed=false;}if(!eduMonthOK(E.month))E.month=eduMonthDefault();draw();
 }catch(ex){host.innerHTML=`<div class="card">교육일정 데이터 연결을 확인해 주세요. <b>${esc(ex.message)}</b><div class="muted" style="margin-top:10px">V8 SQL 패치가 아직 실행되지 않았다면 교육일정 API를 먼저 설치해야 합니다.</div></div>`;}}
function chooseBatch(id){if(E.changed){A.toast('변경사항을 먼저 저장하세요',true);return;}E.active=E.batches.find(x=>x.id===+id)||null;E.unmatched=[];if(E.active?.sessions?.length&&!E.active.sessions.some(x=>x.date?.startsWith(eduMonth())))E.month=E.active.sessions[0].date.slice(0,7);draw();}
function memberRow(p,si,pi,s){const cs=hits(p,s.date),hit=cs.length;const role=p.title||'사원';return `<div class="edu-person${hit?' conflict':''}" draggable="${editor()}" data-si="${si}" data-pi="${pi}" title="${hit?'휴무 충돌 · 클릭해서 확인':'이름을 옆 회차로 드래그 이동'}"><span class="edu-grip">${editor()?'⠿':''}</span><span class="edu-role">${esc(role)}</span><b class="edu-nm">${esc(p.name)}</b><span class="edu-grp">${A.gdot?A.gdot(p.grp):esc(p.grp)}</span>${hit?`<button class="edu-hit" data-hit="${si}:${pi}">휴무 충돌</button>`:'<span class="edu-ok"> </span>'}${editor()?`<button class="edu-del" data-del="${si}:${pi}" title="인원 제거">×</button>`:''}</div>`;}
function eduInfo(s){return {t:`${s.start||''}~${s.end||''}`,c:s.topic||E.active?.title||'',p:s.place||'장소 미정'};}
function eduCommon(list){if(!list.length)return null;const a=list.map(eduInfo),f=a[0];const same=k=>a.every(x=>x[k]===f[k]);return {t:same('t')?f.t:null,c:same('c')?f.c:null,p:same('p')?f.p:null};}
function sessionCard(s,i,cm){const x=eduInfo(s),dif=cm?[cm.t?'':x.t,cm.c?'':x.c,cm.p?'':x.p].filter(Boolean):null;const det=!cm?`<div class="edu-details">${esc(s.start)}~${esc(s.end)} · ${esc(s.topic||E.active.title)}<small>${esc(s.place||'장소 미정')}</small></div>`:(dif.length?`<div class="edu-details edu-dif">${dif.map(esc).join(' · ')}</div>`:'');return `<section class="edu-session" data-session="${i}"><div class="edu-session-head"><div><b>${fmtDate(s)}</b><span>${count(s)}명</span></div>${editor()?`<button class="sm edu-edit" data-edit="${i}" title="교육 날짜·시간·내용·장소 수정">✎</button>`:''}</div>${det}<div class="edu-members">${(s.staff||[]).map((p,j)=>memberRow(p,i,j,s)).join('')||'<div class="edu-empty">배정 인원 없음 · 여기로 드래그</div>'}</div>${editor()?`<button class="edu-add" data-add="${i}">+ 인원 추가</button>`:''}</section>`;}
function draw(){const host=$('#main');if(!host||A.S.view!=='education')return;
 const month=eduMonth(),monthly=sessions().map((s,i)=>({s,i})).filter(v=>v.s.date?.startsWith(month));
 const n=allCount(),monthlyCount=monthly.reduce((t,v)=>t+count(v.s),0),all=sessions();
 const batchOpts=E.batches.map(x=>`<option value="${x.id}" ${x.id===E.active?.id?'selected':''}>${esc(x.title)} · ${x.id}</option>`).join('');
 host.innerHTML=`<div class="edu-wrap">${A.pageHead('교육일정', '<span class="muted">엑셀 자동 편성 · 월별 일정 확인 · 날짜별 인원 이동</span>')}
 <div class="edu-toolbar card"><div class="edu-sum"><b>${esc(E.active?.title||'교육 편성')}</b><span>전체 ${all.length}회</span><span>배정 ${n}명</span><span id="edustatus"></span></div><div class="edu-actions">
 ${editor()?`<select id="edu-batches" aria-label="저장된 교육 목록"><option value="" ${!E.active?'selected':''}>새 편성</option>${batchOpts}</select><button id="edu-file">📄 엑셀 업로드</button><button id="edu-name-links">이름 연결</button><button id="edu-new">+ 회차</button><button id="edu-save">편성 저장</button><button class="primary" id="edu-pub">최종 확정</button>`:(E.batches.length>1?`<select id="edu-batches" aria-label="교육 목록 선택">${batchOpts}</select>`:'')}
 </div></div>
 <div class="edu-monthnav card" aria-label="교육일정 월 이동"><span class="monthtitle">교육 월별 보기</span>
 <div class="controls"><button id="edu-prev" aria-label="이전 달" title="이전 달">〈</button><input id="edu-month" type="month" value="${month}" aria-label="교육일정 연월 선택"><button id="edu-next" aria-label="다음 달" title="다음 달">〉</button><button id="edu-today" title="현재 월로 이동">이번 달</button></div>
 <span class="monthsum">${+month.slice(5)}월 교육 ${monthly.length}회 · 대상 ${monthlyCount}명</span></div>
 ${E.unmatched.length?`<div class="edu-warning"><b>확인 필요 ${unresolved()}명</b> · 기존 직원명과 일치하지 않습니다. 아래에서 수정하거나 제외한 후 저장·확정하세요. <button id="edu-unresolved">명단 확인</button></div>`:''}
 ${(()=>{const cm=eduCommon(monthly.map(v=>v.s));if(!cm||!(cm.t||cm.c||cm.p))return '';return `<div class="edu-common card"><span class="edu-ctag">교육 내용</span>${[cm.t,cm.c,cm.p].filter(Boolean).map(esc).join('<i>·</i>')}</div>`;})()}
 <div class="edu-board">${(()=>{const cm=eduCommon(monthly.map(v=>v.s));return monthly.map(({s,i})=>sessionCard(s,i,cm&&(cm.t||cm.c||cm.p)?cm:null)).join('');})()||`<div class="card edu-empty-month"><b>${month.replace('-','년 ')}월 교육일정이 없습니다.</b>${editor()?'[+ 회차]를 누르면 선택한 월에 교육일정을 등록할 수 있습니다.':'다른 월을 선택하거나 교육 목록을 변경해 주세요.'}</div>`}</div>
 ${editor()?'<div class="edu-note">⠿ 직원을 잡고 다른 날짜로 드래그해 이동 · 다른 달 일정은 월 이동 버튼으로 조회 · 수정 후 저장·최종 확정 시 알림 배포</div>':'<div class="edu-note">확정된 교육 일정만 표시됩니다. 알림은 교육 하루 전부터 나타납니다.</div>'}</div>`;
 if(A.pageHead.slim()){const t=$('.edu-toolbar',host),n=$('.edu-monthnav',host),c=$('.controls',n),m=$('.monthsum',n);t.prepend(c);const b=$('.edu-common',host);if(b){m.classList.add('edu-ms');b.append(m);}else $('.edu-sum',t).append(m);n.remove();}   // v37.82 : 월 이동을 위 줄에 합침
 status();
 $('#edu-prev').onclick=()=>eduSelectMonth(eduMonthShift(-1));
 $('#edu-next').onclick=()=>eduSelectMonth(eduMonthShift(1));
 $('#edu-month').onchange=e=>eduSelectMonth(e.target.value);
 $('#edu-today').onclick=()=>eduSelectMonth(eduMonthDefault());
 if($('#edu-batches'))$('#edu-batches').onchange=e=>{if(e.target.value)chooseBatch(e.target.value);else if(editor()&&!E.changed){E.active={id:null,title:'교육일정',sessions:[],revision:0,state:'draft'};draw();}else{A.toast('먼저 저장하세요',true);draw();}};
 if(editor()){
 $('#edu-file').onclick=inputFile;
 $('#edu-name-links').onclick=manageNameLinks;
 $('#edu-new').onclick=()=>editSession(-1);
 $('#edu-save').onclick=save;
 $('#edu-pub').onclick=publish;
 $$('[data-edit]').forEach(el=>el.onclick=()=>editSession(+el.dataset.edit));
 $$('[data-add]').forEach(el=>el.onclick=()=>addPerson(+el.dataset.add));
 $$('[data-del]').forEach(el=>el.onclick=()=>removePerson(...el.dataset.del.split(':').map(Number)));
 $$('[draggable=true]').forEach(el=>{el.ondragstart=ev=>{ev.dataTransfer.setData('text/plain',`${el.dataset.si}:${el.dataset.pi}`);ev.dataTransfer.effectAllowed='move';};});
 $$('.edu-session').forEach(el=>{el.ondragover=e=>{e.preventDefault();el.classList.add('edu-drop');};el.ondragleave=()=>el.classList.remove('edu-drop');el.ondrop=e=>{e.preventDefault();el.classList.remove('edu-drop');const [si,pi]=String(e.dataTransfer.getData('text/plain')).split(':').map(Number);movePerson(si,pi,+el.dataset.session);};});
 if($('#edu-unresolved'))$('#edu-unresolved').onclick=resolveUnknown;
 }
 $$('[data-hit]').forEach(el=>el.onclick=e=>{e.stopPropagation();const [si,pi]=el.dataset.hit.split(':').map(Number),s=all[si],p=s?.staff[pi];if(!p)return;const info=hits(p,s.date);A.modal(`<h3>${esc(p.name)} · 휴무 충돌</h3><div class="muted" style="margin:8px 0">교육 ${esc(fmtDate(s))}</div>${info.map(x=>`<div class="edu-conflict-item">${esc(x.kind)} · ${esc(x.date)}${x.end&&x.end!==x.date?' ~ '+esc(x.end):''}${x.half?' · '+esc(x.half):''}</div>`).join('')}<div class="acts"><button data-n>닫기</button></div>`,bg=>{$('[data-n]',bg).onclick=()=>bg.remove();});});
}
function movePerson(si,pi,to){if(si===to||!sessions()[si]?.staff[pi]||!sessions()[to])return;const p=sessions()[si].staff[pi];if(sessions()[to].staff.some(x=>x.name===p.name)){A.toast('이 날짜에 이미 같은 직원이 배정돼 있습니다',true);return;}sessions()[si].staff.splice(pi,1);sessions()[to].staff.push(p);setChanged();draw();}
function removePerson(si,pi){const p=sessions()[si]?.staff[pi];if(!p)return;sessions()[si].staff.splice(pi,1);setChanged();draw();A.toast(`${p.name} 편성에서 제거됨 · 저장 전`);}
function editSession(i){if(i<0&&!E.active)E.active={id:null,title:'교육일정',sessions:[],revision:0,state:'draft'};const pickedMonth=eduMonth();const defaultDate=pickedMonth===A.S.today?.slice(0,7)?A.S.today:pickedMonth+'-01';const s=sessions()[i]||{date:defaultDate,start:'10:05',end:'10:35',topic:E.active?.title||'교육일정',place:'본사 3층 교육실 B1',staff:[]};A.modal(`<h3>교육 회차 ${i<0?'추가':'수정'}</h3><div class="edu-edit-grid"><label>교육 날짜<input id="e-date" type="date" value="${esc(s.date)}"></label><label>시작 시간<input id="e-start" type="time" value="${esc(s.start)}"></label><label>종료 시간<input id="e-end" type="time" value="${esc(s.end)}"></label><label>교육 주제<input id="e-topic" maxlength="200" value="${esc(s.topic)}"></label><label>장소<input id="e-place" maxlength="200" value="${esc(s.place)}"></label></div><div class="acts">${i>=0?'<button class="danger" id="e-remove">회차 삭제</button>':''}<button data-n>취소</button><button class="primary" data-y>적용</button></div>`,(bg,close)=>{
 $('[data-n]',bg).onclick=close;
 $('[data-y]',bg).onclick=()=>{const date=$('#e-date',bg).value,st=$('#e-start',bg).value,en=$('#e-end',bg).value;if(!date||!st||!en||st>=en)return A.toast('날짜·시간을 확인하세요',true);const v={...s,date,start:st,end:en,topic:$('#e-topic',bg).value.trim(),place:$('#e-place',bg).value.trim(),key:s.key||uid()};if(i>=0)sessions()[i]=v;else sessions().push(v);E.month=date.slice(0,7);setChanged();close();draw();};
 if($('#e-remove',bg))$('#e-remove',bg).onclick=async()=>{if(!(await A.confirmBox('회차와 배정 인원을 함께 제거할까요?','삭제')))return;sessions().splice(i,1);setChanged();close();draw();};
 });}
function addPerson(si){const used=new Set(sessions()[si].staff.map(x=>x.name));const opts=E.roster.filter(p=>!used.has(p.name));let filtered=opts;A.modal(`<h3>교육 대상자 추가</h3><div class="muted" style="margin-bottom:10px">${fmtDate(sessions()[si])} · 현재 ${count(sessions()[si])}명<br>이 회차에 배정된 직원만 제외됩니다. 다른 회차에 배정된 직원도 표시됩니다.</div><input id="edu-find" placeholder="직원 이름 검색" autocomplete="off" style="width:100%"><div id="edu-findlist" class="edu-findlist"></div><div class="acts"><button data-n>닫기</button></div>`,(bg,close)=>{
 const drawResults=()=>{$('#edu-findlist',bg).innerHTML=filtered.slice(0,50).map(p=>`<button data-name="${esc(p.name)}"><b>${esc(p.name)}</b> <small>${esc(p.title)} · ${esc(p.grp)}</small>${hits(p,sessions()[si].date).length?' <em>휴무 충돌</em>':''}</button>`).join('')||'<div class="muted">일치하는 직원이 없습니다</div>';
 $$('[data-name]',bg).forEach(el=>el.onclick=()=>{const p=E.roster.find(v=>v.name===el.dataset.name);if(!p)return;sessions()[si].staff.push(mkPerson(p));setChanged();close();draw();});};
 $('#edu-find',bg).oninput=e=>{filtered=opts.filter(p=>norm(p.name).includes(norm(e.target.value))||norm(p.grp).includes(norm(e.target.value)));drawResults();};$('[data-n]',bg).onclick=close;drawResults();$('#edu-find',bg).focus();});}
function resolveUnknown(){A.modal(`<h3>엑셀에서 인식하지 못한 직원</h3><p class="muted">명단에서 직원 이름을 수정해 배정하거나 잘못된 행을 제외하세요. 배정한 이름 연결은 이 브라우저에 기억해 다음 엑셀 업로드에 사용합니다.</p><div id="edu-unknown-list">${E.unmatched.map((x,i)=>`<div class="edu-unknown"><b>${esc(x.name)}</b><span>${esc(x.date)}</span><input data-uncorrect="${i}" list="edunames" placeholder="정확한 이름 입력"><button data-unfix="${i}">배정</button><button data-undel="${i}">제외</button></div>`).join('')}</div><datalist id="edunames">${E.roster.map(p=>`<option value="${esc(p.name)}">`).join('')}</datalist><div class="acts"><button data-n>닫기</button></div>`,(bg,close)=>{ $$('[data-unfix]',bg).forEach(b=>b.onclick=()=>{const i=+b.dataset.unfix,n=$(`[data-uncorrect="${i}"]`,bg).value,p=exactPerson(n),u=E.unmatched[i];if(!p)return A.toast('정확한 직원 이름을 선택하세요',true);const target=sessions().find(x=>x.date===u.date);if(!target)return A.toast('교육 회차를 찾지 못했습니다',true);if(target.staff.some(x=>x.name===p.name))return A.toast('이미 배정된 직원입니다',true);target.staff.push(mkPerson(p));rememberName(u.name,p);E.unmatched.splice(i,1);setChanged();close();draw();if(unresolved())resolveUnknown();});$$('[data-undel]',bg).forEach(b=>b.onclick=()=>{E.unmatched.splice(+b.dataset.undel,1);setChanged();close();draw();if(unresolved())resolveUnknown();});$('[data-n]',bg).onclick=close;});}
function validate(){if(unresolved())throw Error('인식되지 않은 직원 '+unresolved()+'명을 먼저 처리하세요');if(!sessions().length)throw Error('등록된 교육 회차가 없습니다');for(const s of sessions()){if(!s.date||!s.start||!s.end||s.start>=s.end)throw Error('교육 날짜·시간을 확인하세요');if(!s.staff.length)throw Error(`${fmtDate(s)} 배정 인원이 없습니다`);}
 const seen=new Set();for(const s of sessions())for(const p of s.staff){const k=`${s.date}|${p.name}`;if(seen.has(k))throw Error(`${p.name} 직원이 ${s.date}에 중복 배정돼 있습니다`);seen.add(k);}}
async function save(){try{validate();const s=E.active;const r=await A.api('eduSave',{id:s.id||null,revision:s.revision,title:s.title||'교육일정',sourceFile:s.sourceFile||E.file||'',sessions:s.sessions});s.id=r.id;s.revision=r.revision;E.changed=false;const updated={...s};E.batches=[updated,...E.batches.filter(x=>x.id!==s.id)];A.toast('교육 편성 임시저장 완료 · 아직 알림은 발송되지 않습니다');draw();}catch(ex){A.toast(ex.message,true);}}
async function publish(){try{if(E.changed){await save();if(E.changed)return;}validate();const s=E.active;if(!s.id)return A.toast('먼저 저장하세요',true);const conflicts=sessions().flatMap(x=>x.staff.filter(p=>hits(p,x.date).length).map(p=>`${p.name} ${x.date}`));let override=false;
 if(conflicts.length){override=await A.confirmBox(`연차·휴무 충돌 <b>${conflicts.length}건</b>입니다.<br><span class="muted">${esc(conflicts.slice(0,12).join(', '))}</span><br>확정하면 교육 하루 전부터 알림이 표시됩니다. 충돌을 확인하고도 확정하시겠습니까?`,'충돌 확인 후 확정');if(!override)return;}
 else if(!await A.confirmBox(`교육 ${sessions().length}회 · ${allCount()}명을 최종 확정할까요?<br>확정 후 교육 하루 전부터 대상자와 담당 매니저에게 알림이 표시됩니다.`,'최종 확정'))return;
 const r=await A.api('eduConfirm',{id:s.id,revision:s.revision,overrideConflict:override});if(r.needsOverride)return A.toast('휴무 충돌 '+r.conflicts+'건 확인 필요',true);s.revision=r.revision;s.state='published';s.publishedAt=new Date().toISOString();E.changed=false;A.toast('교육 일정 확정 완료');draw();if(A.updateBadge)A.updateBadge();
 }catch(ex){A.toast(ex.message,true);}}
function reset(){E={batches:[],roster:[],conflicts:[],alt:[],editor:false,active:null,changed:false,unmatched:[],file:'',month:''};}
function guard(){return !E.changed?Promise.resolve(true):A.confirmBox('교육 편성에서 저장되지 않은 변경사항이 있습니다. 이동할까요?','이동');}
async function notice(){const r=await A.api('eduNotice');return r.items||[];}
// 교육 D-1 / 당일 알림: 좁은 2열 명단, 그룹 순서, 본인 강조. 확인 API는 그대로 유지한다.
const eduNoticeGroupOrder=['1그룹','2그룹','3그룹','4그룹','라인','제조','안정화','업무지원','지원','영상','출력','매니저','팀장'];
function eduNoticePeople(people){
  const rank=g=>{const k=eduNoticeGroupOrder.indexOf(String(g||'').trim());return k<0?eduNoticeGroupOrder.length:k;};
  return [...(Array.isArray(people)?people:[])].sort((a,b)=>rank(a.grp)-rank(b.grp)
    ||String(a.grp||'').localeCompare(String(b.grp||''),'ko')
    ||String(a.name||'').localeCompare(String(b.name||''),'ko'));
}
function noticePop(items){
  if(!items?.length)return;
  const x=items[0],people=eduNoticePeople(x.people),n=people.length;
  const self=norm(myName());
  const memberMarkup=people.map(p=>{
    const mine=self&&norm(p.name)===self;
    const title=mine?' title="로그인한 본인"':'';
    return `<div class="edu-notice-person${mine?' mine':''}"${title}><b>${esc(p.name||'이름 미정')}</b><span>${esc(p.grp||'미지정')}</span></div>`;
  }).join('');
  const headline=x.date===A.S.today?'오늘 교육이 있습니다':'내일 교육이 있습니다';
  const dateText=x.date?`${md(x.date)}(${wd(x.date)})`:'날짜 미정';
  A.modal(`<section class="edu-notice" aria-label="교육일정 알림">
    <h3 class="edu-notice-heading"><span aria-hidden="true">🔔</span> ${esc(headline)}</h3>
    <div class="edu-notice-info">
      <div class="edu-notice-topic">${esc(x.topic||x.title||'교육일정')}</div>
      <div class="edu-notice-when">${esc(dateText)} · ${esc(x.start||'--:--')}~${esc(x.end||'--:--')}</div>
      <div class="edu-notice-place">${esc(x.place||'장소 미정')}</div>
    </div>
    ${n?`<div class="edu-notice-list-head"><b>교육 대상자</b><span>총 ${n}명</span></div><div class="edu-notice-grid">${memberMarkup}</div>`:''}
    <div class="acts edu-notice-acts"><button type="button" data-n title="확인 처리 없이 닫습니다">닫기</button><button type="button" class="primary" data-y>확인</button></div>
  </section>`,(bg,close)=>{
    $('[data-n]',bg).onclick=close;
    $('[data-y]',bg).onclick=async()=>{
      try{
        await A.api('eduAck',{batchId:x.batchId,sessionKey:x.sessionKey});
        close();A.updateBadge?.();
        if(items.length>1)noticePop(items.slice(1));
      }catch(ex){A.toast(ex.message,true);}
    };
  },'edu-notice-modal');
}
window.addEventListener('beforeunload',e=>{if(E.changed){e.preventDefault();e.returnValue='';}});   // v28.51 : 새로고침·창 닫기
window.EDU={init(o){A=o;},render,reset,guard,notice,noticePop};
})();

