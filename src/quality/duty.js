  const dutyDutyStyle = `
    .duty-tools,.duty-rotation-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
    .duty-tools{justify-content:space-between;margin:10px 0}.duty-top{padding-bottom:5px}
    .duty-modal{width:min(910px,94vw);max-width:94vw}.duty-modal h3{font-size:19px;margin:0 0 8px}
    .duty-headline{font-size:13px;font-weight:750}.duty-hint{font-size:12px;color:var(--sub)}
    .duty-counts{display:grid;grid-template-columns:repeat(auto-fit,minmax(96px,1fr));gap:6px;margin:7px 0 14px}
    .duty-counts .duty-person{display:flex;justify-content:space-between;align-items:center;gap:4px;min-width:0;padding:7px 8px;border:1px solid var(--line);border-radius:7px;background:var(--panel);font-size:13px;white-space:nowrap}
    .duty-person[draggable=true]{cursor:grab}.duty-person[draggable=true]:active{cursor:grabbing}.duty-person small{font-size:12px;color:var(--sub)}.duty-person b{color:var(--blue,#2563cb);font-size:12px}
    .duty-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:5px}.duty-week{text-align:center;font-size:12px;color:var(--sub);font-weight:750;padding:1px 0 4px}
    .duty-grid button.duty-day{display:grid;align-content:start;gap:3px;min-width:0;min-height:64px;height:100%;padding:6px 8px;text-align:left;line-height:1.22;border:1px solid var(--line);border-radius:8px;background:var(--panel);white-space:normal}
    .duty-grid button.duty-day:hover{border-color:var(--blue,#2563cb)}.duty-grid button.duty-day[aria-pressed=true],.duty-grid button.duty-drop{border-color:#3979dc;background:color-mix(in srgb,#4489ec 11%,var(--panel))}
    .duty-date-label{font-size:13px;font-weight:800}.duty-today{font-size:10px;margin-left:4px;color:var(--blue,#2563cb)}
    .duty-name{font-size:14px;font-weight:800;color:var(--blue,#2563cb);overflow-wrap:anywhere}.duty-empty{font-size:12px;color:var(--sub)}
    .duty-leave,.duty-holiday{color:#9b3333;overflow-wrap:anywhere}.duty-leave{background:color-mix(in srgb,#e36f6f 12%,var(--panel));border-radius:4px;padding:2px 4px;font-size:11px}
    .duty-grid button.duty-day.duty-offday{background:color-mix(in srgb,#e36868 13%,var(--panel));border-color:color-mix(in srgb,#dc6d6d 45%,var(--panel))}.duty-grid button.duty-offday[aria-pressed=true]{outline:2px solid #c45757;outline-offset:-2px}.duty-holiday{font-size:12px;font-weight:750}
    html[data-theme=dark] .duty-leave,html[data-theme=dark] .duty-holiday{color:#ffc0c0}
    .duty-detail,.duty-edit{margin-top:10px;padding:7px 0;border-top:1px solid var(--line)}.duty-edit details{margin-top:8px}.duty-select{min-width:160px}
    .duty-rotation-row{margin:5px 0}.duty-rotation-row span{min-width:95px}.duty-rotation-row button{padding:2px 8px}
    .schedule-login-head .duty-login-button{float:right;background:#25436a;color:#fff;border-color:#7599c7;margin:3px 0 5px 10px}.duty-login-reminder{padding:10px 18px;background:color-mix(in srgb,#4489ec 14%,var(--panel));font-weight:700}
    @media(max-width:530px){.duty-counts{grid-template-columns:repeat(3,minmax(0,1fr))}.duty-grid button.duty-day{padding:4px;min-height:62px}.duty-grid{gap:3px}.duty-name{font-size:12px}.duty-date-label{font-size:12px}.duty-today{display:none}}
    .duty-hi{background:color-mix(in srgb,#f59e0b 16%,var(--panel))!important;border-color:#e0a73a!important}.duty-lo{background:color-mix(in srgb,#4672b9 14%,var(--panel))!important;border-color:#9db3da!important}
    .duty-person.duty-hi b{color:#b45309}.duty-person.duty-lo b{color:#4672b9}small.duty-hi,small.duty-lo{background:none!important;border:0!important;font-weight:700}small.duty-hi{color:#b45309}small.duty-lo{color:#4672b9}
    .duty-legend{display:inline-flex;gap:3px;align-items:center;margin-left:8px}.duty-legend i{display:inline-block;width:9px;height:9px;border-radius:50%;margin-left:5px}.duty-legend i.hi{background:#f59e0b}.duty-legend i.lo{background:#4672b9}
    .duty-add-row{margin-top:10px;display:flex;gap:8px;align-items:center}.duty-addbtn{border-color:#3979dc!important;background:#e9f1ff;font-weight:700}.duty-rm{color:#9b3333}
    .duty-add{margin-top:10px;padding:10px 12px;border:1px solid #cfe0fb;border-radius:8px;background:color-mix(in srgb,#4489ec 7%,var(--panel))}.duty-add h4{margin:0 0 8px;font-size:13px}
    .duty-cand{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px;margin-bottom:8px}.duty-cand button{display:flex;justify-content:space-between;align-items:center;padding:7px 9px;border:1px solid var(--line);border-radius:7px;background:var(--panel);font-size:13px}
    .duty-cand button.on{border-color:#3979dc}.duty-cand button.no{opacity:.5}.duty-cand .n{color:var(--blue,#2563cb);font-size:11px;margin-right:5px}.duty-cand small{color:var(--sub);font-size:11px}
  `;
  function dutyCalendar(data) {
    const weekday=d=>(new Date(d+'T00:00:00Z').getUTCDay()+6)%7;
    const dates=dutyDates(data.start,data.end).filter(d=>weekday(d)<5);
    return {dates,lead:dates.length?weekday(dates[0]):0,holiday:d=>data.holidays.includes(d)};
  }
  function dutyAssignError(calendar,order,off,d,id) {
    if(!calendar.dates.includes(d)||calendar.holiday(d)) return '공휴일·휴무일에는 배정할 수 없습니다.';
    if(id&&!order.includes(id)) return '로테이션에 등록된 매니저를 선택하세요.';
    if(id&&(off[d]||[]).includes(id)) return '해당 날짜에 휴무인 매니저입니다.';
    return '';
  }
  async function openDutySchedule(initialYm = S.today.slice(0,7)) {
    const validMonth=ym=>/^20[0-9]{2}-(0[1-9]|1[0-2])$/.test(ym);
    const token=S.token;
    let selectedYm=validMonth(initialYm)?initialYm:S.today.slice(0,7), data, rows, extra={}, order, date, adding=false, editing=false, busy=false, seq=0, dirty=false, dragged='';
    modal(`<style>${dutyDutyStyle}</style><h3>당직 스케줄</h3><div class="duty-tools"><label>당직 월 <input type="month" min="2000-01" max="2099-12" value="${esc(selectedYm)}" data-duty-month></label><button data-duty-close>닫기</button></div><div data-duty-body aria-live="polite">당직표를 불러오는 중…</div>`,(bg,close)=>{
      const body=$('[data-duty-body]',bg), month=$('[data-duty-month]',bg);
      const staffName=id=>data.people.find(p=>p.id===id)?.name || '이전 담당자';
      const dutyCol=id=>{const g=data.people.find(p=>p.id===id)?.grp, c=g&&typeof GCOL!=='undefined'?GCOL[g]:'';return c?` style="color:${c};font-weight:800"`:'';};   // v35.59 : 매니저 그룹 색
      const blocked=d=>data.off[d]||[];
      const show=()=>{
        const calendar=dutyCalendar(data), {dates,lead}=calendar;
        if(!dates.includes(date))date=dates.includes(S.today)?S.today:dates[0];
        const displayIds=[...new Set([...order,...Object.values(rows)])];
        const cntOf=id=>Object.values(rows).filter(x=>x===id).length+Object.values(extra).filter(x=>x===id).length;
        const cv=order.map(cntOf), cmax=Math.max(0,...cv), cmin=cv.length?Math.min(...cv):0;
        const cls=id=>{if(!order.includes(id)||cmax===cmin)return '';const c=cntOf(id);return c===cmax?' duty-hi':c===cmin?' duty-lo':'';};
        const counts=displayIds.map(id=>{
          const label=`<span${dutyCol(id)}>${esc(staffName(id))}</span><b>${cntOf(id)}회</b>`;
          if(editing&&order.includes(id)) return `<button type="button" draggable="true" class="duty-person${cls(id)}" data-duty-drag="${esc(id)}" title="날짜로 끌어 배정"><small aria-hidden="true">⠿</small>${label}</button>`;
          return `<span class="duty-person${cls(id)}">${label}</span>`;
        }).join('');
        const status=editing?'편집 중 · 확정 후 알림 표시':data.revision?'확정':'미등록';
        const cards=dates.map(d=>{
          const holiday=calendar.holiday(d);
          const leaves=(data.leaveLabels?.[d]||[]).map(x=>`<span class="duty-leave">${esc(staffName(x.id))} · ${esc(x.kind)}</span>`).join('');
          const assignment=rows[d]?`<span class="duty-name"${dutyCol(rows[d])}>${esc(staffName(rows[d]))}</span>`+(extra[d]?`<span class="duty-name"${dutyCol(extra[d])}>${esc(staffName(extra[d]))}</span>`:''):!holiday?'<span class="duty-empty">미배정</span>':'';
          const conflict=(rows[d]&&blocked(d).includes(rows[d]))||(extra[d]&&blocked(d).includes(extra[d]))?'<span class="duty-leave">당직자 휴무 · 재배정 필요</span>':'';
          const closed=holiday?`<span class="duty-holiday">${esc(data.holidayLabels?.[d]||'공휴일·휴무일')}</span>`:'';
          return `<button type="button" data-duty-date="${d}" class="duty-day${holiday?' duty-offday':''}" aria-pressed="${d===date}"><span class="duty-date-label">${d.slice(5).replace('-','/')}${d===S.today?'<span class="duty-today">오늘</span>':''}</span>${assignment}${closed}${conflict}${leaves}</button>`;
        }).join('');
        const leaveKind=(d,id)=>(data.leaveLabels?.[d]||[]).find(x=>x.id===id)?.kind||'휴무';
        let addUi='';
        if(editing&&date&&rows[date]&&!calendar.holiday(date)){
          const mi=order.indexOf(rows[date]);
          const seq2=(mi<0?order:[...order.slice(mi+1),...order.slice(0,mi+1)]).filter(id=>id!==rows[date]);
          const cur=extra[date]||'';
          if(!adding) addUi=`<div class="duty-add-row">${cur?`<span>2번째 당직 <b class="duty-name">${esc(staffName(cur))}</b></span><button type="button" data-duty-extra-open>변경</button><button type="button" data-duty-extra-del class="duty-rm">빼기</button>`:'<button type="button" data-duty-extra-open class="duty-addbtn">+ 당직자 추가</button>'}</div>`;
          else addUi=`<div class="duty-add"><h4>두 번째 당직자 선택 <span class="duty-hint">로테이션 다음 차례 순 · 휴무자는 선택 불가</span></h4><div class="duty-cand">${seq2.map((id,i)=>{const bl=blocked(date).includes(id);return `<button type="button" data-duty-cand="${esc(id)}" class="${cur===id?'on':''}${bl?' no':''}" ${bl?'disabled':''}><span><b class="n">${i+1}</b>${esc(staffName(id))}</span><small class="${cls(id).trim()}">${bl?esc(leaveKind(date,id)):'이번 달 '+cntOf(id)+'회'}</small></button>`;}).join('')}</div><div class="duty-tools"><button type="button" data-duty-extra-cancel>취소</button></div></div>`;
        }
        const selector=editing&&date?`<div class="duty-edit"><label>선택한 날짜의 당직 매니저 <select class="duty-select" data-duty-person ${calendar.holiday(date)&&!rows[date]?'disabled':''}><option value="">미배정</option>${order.map(id=>`<option value="${esc(id)}" ${rows[date]===id?'selected':''} ${blocked(date).includes(id)||calendar.holiday(date)?'disabled':''}>${esc(staffName(id))}${blocked(date).includes(id)?' · 휴무':''}</option>`).join('')}</select></label>${addUi}<details><summary>로테이션 순서</summary>${order.map((id,i)=>`<div class="duty-rotation-row"><span>${i+1}. ${esc(staffName(id))}</span><button data-duty-rank="${i}" data-step="-1" aria-label="${esc(staffName(id))} 위로" ${i===0?'disabled':''}>↑</button><button data-duty-rank="${i}" data-step="1" aria-label="${esc(staffName(id))} 아래로" ${i===order.length-1?'disabled':''}>↓</button></div>`).join('')}</details><div class="duty-tools"><button data-duty-auto>자동 배정 초안</button><button data-duty-save class="primary">확정</button></div></div>`:'';
        body.innerHTML=`<div class="duty-tools duty-top"><span>${esc(dLabel(data.start))} ~ ${esc(dLabel(data.end))} · ${status}</span>${data.edit&&!editing?'<button data-duty-edit>배정 편집</button>':''}</div><div class="duty-tools"><b class="duty-headline">월별 당직 횟수</b><span class="duty-hint duty-legend"><i class="hi"></i>많음 <i class="lo"></i>적음</span>${editing?'<span class="duty-hint">이름을 날짜로 끌어 놓거나, 날짜를 눌러 배정</span>':''}</div><div class="duty-counts" aria-label="월별 당직 횟수">${counts}</div><div class="duty-grid" aria-label="당직 달력">${['월','화','수','목','금'].map(w=>`<span class="duty-week">${w}</span>`).join('')}${'<span></span>'.repeat(lead)}${cards}</div>${date?`<div class="duty-detail"><b>${esc(dLabel(date))}</b> · ${rows[date]?esc(staffName(rows[date]))+(extra[date]?' · '+esc(staffName(extra[date])):'')+' 매니저':calendar.holiday(date)?'공휴일·휴무일':'미배정'}</div>`:'<p>표시할 평일이 없습니다.</p>'}${selector}`;
        const focusDate=()=> $(`[data-duty-date="${date}"]`,body)?.focus({preventScroll:true});
        function assign(d,id,focus) {
          if(!data.edit||!editing||busy)return;
          const error = id ? dutyAssignError(calendar,order,data.off,d,id) : '';
          if(error){toast(error,true);return;}
          date=d;adding=false;
          if((rows[d]||'')!==id){if(id){rows[d]=id;if(extra[d]===id)delete extra[d];}else{delete rows[d];delete extra[d];}dirty=true;}
          show();if(focus==='select')$('[data-duty-person]',body)?.focus();else focusDate();
        }
        $$('[data-duty-date]',body).forEach(btn=>{
          const d=btn.dataset.dutyDate;
          btn.onclick=()=>{date=d;adding=false;show();focusDate();};
          if(!editing)return;
          btn.ondragover=e=>{
            if(!dragged||busy)return;
            e.preventDefault();
            const allowed=!dutyAssignError(calendar,order,data.off,d,dragged);
            e.dataTransfer.dropEffect=allowed?'copy':'none';
            btn.classList.toggle('duty-drop',allowed);
          };
          btn.ondragleave=()=>btn.classList.remove('duty-drop');
          btn.ondrop=e=>{e.preventDefault();btn.classList.remove('duty-drop');const id=dragged;dragged='';if(id)assign(d,id,'date');};
        });
        const edit=$('[data-duty-edit]',body);
        if(edit)edit.onclick=()=>{editing=true;show();};
        if(!editing||!date)return;
        $$('[data-duty-drag]',body).forEach(chip=>{
          chip.onclick=()=>{if(date)assign(date,chip.dataset.dutyDrag,'date');};
          chip.ondragstart=e=>{if(busy){e.preventDefault();return;}dragged=chip.dataset.dutyDrag;e.dataTransfer.setData('text/plain',staffName(dragged));e.dataTransfer.effectAllowed='copy';};
          chip.ondragend=()=>{dragged='';$$('.duty-drop',body).forEach(btn=>btn.classList.remove('duty-drop'));};
        });
        $('[data-duty-person]',body).onchange=e=>assign(date,e.target.value,'select');
        $$('[data-duty-extra-open]',body).forEach(b=>b.onclick=()=>{adding=true;show();});
        { const ed=$('[data-duty-extra-del]',body); if(ed)ed.onclick=()=>{delete extra[date];dirty=true;show();}; const ec=$('[data-duty-extra-cancel]',body); if(ec)ec.onclick=()=>{adding=false;show();}; }
        $$('[data-duty-cand]',body).forEach(b=>b.onclick=()=>{const id=b.dataset.dutyCand;const err=dutyAssignError(calendar,order,data.off,date,id)||(id===rows[date]?'첫 번째 당직자와 같은 사람입니다.':'');if(err){toast(err,true);return;}extra[date]=id;adding=false;dirty=true;show();});
        $$('[data-duty-rank]',body).forEach(btn=>btn.onclick=()=>{const i=+btn.dataset.dutyRank,j=i + +btn.dataset.step;[order[i],order[j]]=[order[j],order[i]];dirty=true;show();$('details',body).open=true;});
        $('[data-duty-auto]',body).onclick=()=>{
          const plan=dutyDates(data.start,data.end).filter(d=>rows[d]||(dates.includes(d)&&!calendar.holiday(d)));
          const next=dutyRotation(plan,order,rows,data.off,dutyPreviousQueue(data,order));
          const count=Object.keys(next.rows).length-Object.keys(rows).length;
          rows=next.rows;dirty ||= count>0;show();toast(count?`${count}일을 배정했습니다. 확인 후 확정하세요.`:'자동으로 배정할 빈 날짜가 없습니다.');
        };
        $('[data-duty-save]',body).onclick=async e=>{
          if(busy)return;busy=true;e.currentTarget.disabled=true;month.disabled=true;
          try {await dutyApi('save',{ym:selectedYm,revision:data.revision,assignments:rows,extra:Object.fromEntries(Object.entries(extra).filter(([k])=>rows[k])),rotation:order});dirty=false;toast('당직 스케줄을 확정했습니다.');await load();}
          catch(err){toast(err.message,true);if(bg.isConnected)show();}
          finally{busy=false;month.disabled=false;}
        };
      };
      async function load() {
        const n=++seq;
        body.textContent='당직표를 불러오는 중…';
        try {
          const loaded=await dutyApi('read',{ym:selectedYm});
          if(!bg.isConnected||token!==S.token||n!==seq)return;
          data=loaded;rows={...data.assignments};extra={...(data.extra||{})};adding=false;editing=false;dirty=false;dragged='';
          const ids=data.people.map(p=>p.id);
          order=[...new Set(data.rotation.filter(id=>ids.includes(id)))];
          show();
        } catch(err) {if(n===seq)body.textContent=err.message;}
      }
      month.onchange=async()=>{const next=month.value;if(!validMonth(next)){month.value=selectedYm;return;}if(dirty&&!await confirmBox('확정하지 않은 변경을 취소하고 다른 달을 열까요?','이동')){month.value=selectedYm;return;}selectedYm=next;date=null;await load();};
      $('[data-duty-close]',bg).onclick=async()=>{if(!busy&&(!dirty||await confirmBox('확정하지 않은 변경을 취소할까요?','닫기')))close();};
      void load();
    },'duty-modal');
  }
  function dutyLoginContent(data) {
    const today=S.today,tomorrow=C.addDays(today,1),r=data?.rows||{};
    const reminders=[today,tomorrow].filter(d=>r[d]?.mine).flatMap(d=>{
      const key=`manager-duty:${S.me.id}:${today}:${d}`;
      try {if(localStorage.getItem(key))return [];}catch(e){}
      return [{key,text:d===today?'오늘 당직입니다':'내일 당직입니다',date:d}];
    });
    const badge=`<button type="button" data-duty-login class="duty-login-button">당직근무 : ${r[today]?esc(r[today].name)+' 매니저':'미배정'} (스케줄)</button>`;
    const notice=reminders.map(x=>`<div class="duty-login-reminder">${x.text} · ${esc(dLabel(x.date))}</div>`).join('');
    return {badge,notice,ack:()=>reminders.forEach(x=>{try{localStorage.setItem(x.key,'1');}catch(e){}})};
  }

  async function loginSchedulePopup(token){
    if(!loginPopupAllowed(token)||S._schedulePopupToken===token)return;
    S._schedulePopupToken=token;
    if(!canMgr())return loginAttendancePopup(token);
    let D, duty;
    try{
      const access=await api('mgCan');
      if(!loginPopupAllowed(token))return;
      if(access.can===false)return loginAttendancePopup(token);
      [D,duty]=await Promise.all([api('calList',{from:S.today,to:S.today}),dutyApi('today').catch(()=>null)]);
    }catch(e){
      if(!loginPopupAllowed(token))return;
      toast('오늘 일정 알림을 불러오지 못했습니다. 일정관리에서 확인하세요.',true);
      return loginAttendancePopup(token);
    }
    if(!loginPopupAllowed(token))return;
    const rows=loginScheduleRows(D,S.today,S.me);
    if(!rows.length&&!duty?.rows?.[S.today]&&!duty?.rows?.[C.addDays(S.today,1)]?.mine)return loginAttendancePopup(token);
    const dutyLogin=dutyLoginContent(duty);
    if(!await waitForLoginDialogs(token))return;
    const cat=e=>(D.cats||[]).find(c=>String(c.id)===String(e.cat))||{};
    modal(`<div class="schedule-login" role="dialog" aria-modal="true" aria-label="오늘 업무 일정"><style>${dutyDutyStyle}</style><div class="schedule-login-head">${dutyLogin.badge}<small>TODAY SCHEDULE</small><h2>${esc(dLabel(S.today))} · 오늘 일정 <em>${rows.length}건</em></h2><p>전체 일정 · 담당 그룹 일정 · 내가 등록한 일정</p></div>${dutyLogin.notice}<div class="schedule-login-list">${rows.map(e=>`<article><div class="schedule-login-time">${esc(e.tm||'종일')}</div><div><div class="schedule-login-tags"><b>${esc(cat(e).name||'일정')}</b><span>${esc(e.grp||'전체')}</span>${e.d!==e.e?`<span>${esc(e.d)} ~ ${esc(e.e)}</span>`:''}</div><h3>${esc(e.title)}</h3>${e.memo?`<div class="schedule-login-memo">${esc(e.memo)}</div>`:''}<small>작성 ${esc(e.by||'—')}</small></div></article>`).join('')}</div><div class="acts"><button data-schedule-close>확인</button><button class="primary" data-schedule-open>일정관리 열기</button></div></div>`,(bg,close)=>{
      const prev=document.activeElement;const end=()=>{dutyLogin.ack();close();if(prev?.isConnected)prev.focus();};
      $('[data-duty-login]',bg).onclick=()=>{end();void openDutySchedule();};
      $('[data-schedule-close]',bg).onclick=()=>{end();void loginAttendancePopup(token);};
      $('[data-schedule-open]',bg).onclick=()=>{end();S.mgv=S.mgv||{};S.mgv.tab='cal';S.mgv.c={...(S.mgv.c||{}),cur:S.today,sel:S.today,list:true,view:'m',off:[],grp:'',mine:false};go('mgr',{tab:'cal'});};
      bg.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();end();}if(e.key==='Tab'){const ns=[...bg.querySelectorAll('button')];if(e.shiftKey&&document.activeElement===ns[0]){e.preventDefault();ns.at(-1).focus();}else if(!e.shiftKey&&document.activeElement===ns.at(-1)){e.preventDefault();ns[0].focus();}}};
      $('[data-schedule-close]',bg).focus();
    },'schedule-login-modal');
  }
  function monthlyActivityRows(roster,D,range,groups){
    const allowed=new Set(groups),inside=d=>!!d&&d>=range.from&&d<=range.to;
    const fb=(D.fb||[]).filter(f=>inside(f.date)&&allowed.has(f.group));
    const map=new Map(),nameKey=(g,n)=>JSON.stringify([g,n]),key=f=>f.userId?'uid:'+f.userId+'|'+f.group:'name:'+nameKey(f.group,f.name);
    const ensure=(k,name,group)=>{if(!map.has(k))map.set(k,{key:k,name,group,records:[],ids:new Set()});return map.get(k);};
    // Use saved user IDs for feedback. Do not merge different IDs by matching names.
    for(const f of fb){const r=ensure(key(f),f.name,f.group);if(f.userId)r.ids.add(f.userId);const tk=String(f.talk||'').replace(/\s/g,'').length>=10;r.records.push({id:'fb:'+f.id,date:f.date,rc:f.rc||'',type:tk?'면담':'업무',note:f.na?'해당 없음':f.note||'',meeting:tk?f.talk:'',feedback:f.fb||'',by:f.by||'',status:f.status||''});}   // v30.80 : 기록 창 '면담 내용'도 면담으로
    for(const raw of roster){const p={name:String(raw.name??raw['이름']??'').trim(),part:String(raw.part??raw['파트']??'').trim()};if(!p.name||!allowed.has(p.part))continue;const matched=[...map.values()].filter(r=>r.name===p.name&&r.group===p.part);if(!matched.length)ensure('name:'+nameKey(p.part,p.name),p.name,p.part);}
    const unresolved=[];
    const events=(D.events||[]).filter(e=>e.kind==='m'&&e.result!=='취소'&&inside(e.date));
    for(const e of events){const names=[...new Set(e.people||[])];if(!names.length){unresolved.push(e);continue;}for(const name of names){let candidates=[...map.values()].filter(r=>r.name===name);if(candidates.length>1){const owner=(D.managers||[]).find(m=>m.id===e.owner);const scoped=candidates.filter(r=>(owner?.mg||[]).includes(r.group));if(scoped.length===1)candidates=scoped;}
      if(candidates.length!==1){unresolved.push({...e,unresolvedName:name});continue;}
      candidates[0].records.push({id:'meet:'+e.id,date:e.date,type:'면담',note:'',meeting:[e.title,e.detail].filter(Boolean).join('\n'),feedback:e.followup||'',by:e.by||'',status:e.result||''});
    }}
    return {rows:[...map.values()].map(r=>({...r,ids:[...r.ids],records:r.records.sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id))})).sort((a,b)=>a.group.localeCompare(b.group,'ko')||a.name.localeCompare(b.name,'ko')),unresolved};
  }
  function monthlyPagedRecords(host,input){
    const records=input.slice().sort((a,b)=>b.date.localeCompare(a.date)||String(b.id).localeCompare(String(a.id),'ko',{numeric:true}));
    let page=1;const size=10,pages=Math.max(1,Math.ceil(records.length/size));
    const cell=value=>{const text=String(value||'').trim();if(!text)return '—';if(text.length<=60&&!text.includes('\n'))return esc(text);return `<details class="monthly-text-fold"><summary><span>${esc(text)}</span><small><i>펼쳐보기 ▾</i><b>접기 ▴</b></small></summary><div>${esc(text)}</div></details>`;};
    const draw=()=>{const subset=records.slice((page-1)*size,page*size),visible=[...new Set([1,...Array.from({length:5},(_,i)=>page-2+i).filter(n=>n>1&&n<pages),pages])].sort((a,b)=>a-b);
      host.innerHTML=`<div class="monthly-page-order">최근 날짜순 ↓ <span>10건씩 보기</span></div><div class="monthly-record-wrap"><table class="list monthly-record-table monthly-paged-table"><thead><tr><th>날짜</th><th>특이사항</th><th>피드백 · 후속조치</th><th>면담 내용</th><th>작성자</th></tr></thead><tbody>${subset.map(x=>`<tr><td><b class="monthly-record-date">${esc(x.date)}</b>${x.rc?`<br><small class="muted">재확인 ${esc(x.rc)}</small>`:''}</td><td>${cell(x.note)}</td><td>${cell(x.feedback)}</td><td>${cell(x.meeting)}</td><td>${esc(x.by)||'—'}</td></tr>`).join('')||'<tr><td colspan="5" class="muted">선택한 귀속월에 작성된 업무·면담 기록이 없습니다.</td></tr>'}</tbody></table></div><div class="monthly-record-pages"><span>전체 ${records.length}건 중 <b>${records.length?(page-1)*size+1:0}–${Math.min(page*size,records.length)}건</b> 표시</span><nav aria-label="업무·면담 기록 페이지"><button type="button" data-monthly-prev ${page===1?'disabled':''}>‹ 이전</button>${visible.map((n,i)=>(i&&n-visible[i-1]>1?'<span>…</span>':'')+`<button type="button" data-monthly-page="${n}" class="${n===page?'on':''}" ${n===page?'aria-current="page"':''}>${n}</button>`).join('')}<button type="button" data-monthly-next ${page===pages?'disabled':''}>다음 ›</button></nav><small>긴 내용은 펼쳐보기로 확인합니다.</small></div>`;
      $$('[data-monthly-page]',host).forEach(b=>b.onclick=()=>{page=Number(b.dataset.monthlyPage);draw();});$('[data-monthly-prev]',host).onclick=()=>{if(page>1){page--;draw();}};$('[data-monthly-next]',host).onclick=()=>{if(page<pages){page++;draw();}};
    };draw();
  }
  async function monthlyPersonReport(box,month,person,groups,force){
    const token=S.token,alive=()=>token===S.token&&S.view==='hr'&&box.isConnected&&!!document.querySelector('#hrTabs [data-hrt="eval"].on');
    const period=(S.periods||[]).find(p=>p.ym===month);
    if(!canMgr()){box.innerHTML='<div class="muted">업무·면담 기록은 매니저·관리자만 조회할 수 있습니다.</div>';return;}
    if(!period?.start){box.innerHTML='<div class="warn">귀속월 기간 설정을 확인하세요. 기간이 없는 기록은 임의로 달력월에 합치지 않습니다.</div>';return;}
    const range={from:period.start,to:period.end||S.today};
    box.innerHTML='<div class="muted" style="padding:16px">선택한 직원의 업무·면담 기록을 불러오는 중…</div>';
    const key=JSON.stringify([token,month,range.from,range.to]);
    let cache=S._monthlyPersonRead;
    if(force||!cache||cache.key!==key||Date.now()-cache.at>60000){
      cache={key,at:Date.now()};cache.promise=Promise.all([api('mgList',range),api('hrMonth',{month,part:''})]);S._monthlyPersonRead=cache;
    }
    let D,R;try{[D,R]=await cache.promise;}catch(e){if(S._monthlyPersonRead===cache)S._monthlyPersonRead=null;if(alive())box.innerHTML=`<div class="warn">업무·면담 조회 실패: ${esc(e.message)}</div>`;return;}
    if(!alive())return;
    if(!D.feedbackRange&&range.from<C.addDays(S.today,-400)){box.innerHTML='<div class="warn">이 귀속월은 기존 조회 범위 밖입니다. v29.92 피드백 조회 보완 SQL을 먼저 적용하세요.</div>';return;}
    const report=monthlyActivityRows((R.list||[]).map(x=>x.person),D,range,groups);
    const matches=report.rows.filter(r=>r.name===person.name&&r.group===person.part);
    const candidateId=person.userId||person.uid;
    const selected=candidateId?matches.filter(r=>r.ids.includes(candidateId)):matches;
    const ambiguous=selected.length>1,records=ambiguous?[]:(selected[0]?.records||[]);
    const unresolved=report.unresolved.filter(e=>e.unresolvedName===person.name||(e.people||[]).includes(person.name));
    box.innerHTML=`<div class="person-activity-head"><div><h3>업무·면담 종합 <small>${esc(person.name)} · ${esc(person.part)}</small></h3><p>${esc(ymLabel(month))} 귀속월 · ${esc(range.from)} ~ ${esc(range.to)} · 읽기 전용</p></div><button class="sm" data-person-activity-refresh>새로고침</button></div>${ambiguous?'<div class="warn">같은 이름의 계정이 여러 개여서 기록을 합치지 않았습니다. 계정 연결을 확인해 주세요.</div>':`<div class="person-activity-counts"><span>특이사항 <b>${records.filter(x=>x.note&&x.note!=='해당 없음').length}건</b></span><span>면담 <b>${records.filter(x=>x.type==='면담').length}건</b></span><span>피드백·후속조치 <b>${records.filter(x=>x.feedback).length}건</b></span></div><div data-person-records></div>`}${unresolved.length?`<details class="monthly-unresolved"><summary>대상 연결 확인 필요 · ${unresolved.length}건</summary><p>이름만으로 직원을 확정할 수 없어 위 기록에 합치지 않았습니다.</p>${unresolved.map(e=>`<article><b>${esc(e.date)} · ${esc(e.title)}</b><div>${esc(e.detail||'')}</div><div>후속조치: ${esc(e.followup||'—')}</div></article>`).join('')}</details>`:''}`;
    if(!ambiguous)monthlyPagedRecords($('[data-person-records]',box),records);
    $('[data-person-activity-refresh]',box).onclick=()=>monthlyPersonReport(box,month,person,groups,true);
  }
  async function monthlyActivityReport(box,month,groups){
    const token=S.token,seq=S._monthlyActivitySeq=(S._monthlyActivitySeq||0)+1;
    const alive=()=>token===S.token&&seq===S._monthlyActivitySeq&&S.view==='hr'&&box.isConnected&&!!document.querySelector('#hrTabs [data-hrt="activity"].on');
    const period=(S.periods||[]).find(p=>p.ym===month);
    if(!canMgr()){box.innerHTML='<div class="warn">매니저·관리자만 종합 기록을 조회할 수 있습니다.</div>';return;}
    if(!period?.start){box.innerHTML='<div class="warn">이 귀속월의 기간이 설정되지 않아 종합 기록을 조회할 수 없습니다. 월 기간 설정을 확인하세요.</div>';return;}
    const range={from:period.start,to:period.end||S.today};
    if(range.to<range.from){box.innerHTML='<div class="note">아직 시작되지 않은 귀속월입니다.</div>';return;}
    box.innerHTML='<div class="muted" style="padding:24px">귀속월 업무·면담 기록을 모으는 중…</div>';
    let D,R;try{[D,R]=await Promise.all([api('mgList',range),api('hrMonth',{month,part:''})]);}catch(e){if(alive())box.innerHTML=`<div class="warn">종합 기록 조회 실패: ${esc(e.message)}</div>`;return;}
    if(!alive())return;
    if(!D.feedbackRange&&range.from<C.addDays(S.today,-400)){box.innerHTML='<div class="warn">이 귀속월은 기존 피드백 조회 범위(최근 400일) 밖입니다. 누락 없는 조회를 위해 v29.92 조회 보완 SQL을 먼저 적용하세요.</div>';return;}
    const report=monthlyActivityRows((R.list||[]).map(x=>x.person),D,range,groups);
    let group='',name='';
    const contents=r=>`<div class="monthly-record-wrap"><table class="list monthly-record-table"><thead><tr><th>날짜</th><th>특이사항</th><th>피드백 · 후속조치</th><th>면담 내용</th><th>작성자</th></tr></thead><tbody>${r.records.map(x=>`<tr><td><b>${esc(x.date)}</b>${x.rc?`<br><small class="muted">재확인 ${esc(x.rc)}</small>`:''}</td><td>${esc(x.note)||'—'}</td><td>${esc(x.feedback)||'—'}</td><td>${esc(x.meeting)||'—'}</td><td>${esc(x.by)||'—'}</td></tr>`).join('')||'<tr><td colspan="5" class="muted">선택한 귀속월에 작성된 기록이 없습니다.</td></tr>'}</tbody></table></div>`;
    const per=(typeof MT_CFG==='function'?MT_CFG():{per:2,gap:15,soon:12}),curM=!period.end||period.end>=S.today;
    const talkOf=r=>{const L=[...new Set(r.records.filter(x=>x.type==='면담').map(x=>x.date))].sort(),last=L[L.length-1]||'',gap=last?dGap(last,range.to<S.today?range.to:S.today):null,cnt=L.length;
      const k=cnt>=per.per?'done':!curM?'need':gap==null||gap>=per.gap?'need':gap>=per.soon?'soon':'ok';return {cnt,last,k,txt:`${cnt}/${per.per}${last?' · '+dLabel(last):cnt?'':' · 없음'}`};};
    const lastOf=r=>r.records.map(x=>x.date).sort().pop()||'';
    const draw=()=>{if(!alive())return;const rows=report.rows.filter(r=>(!group||r.group===group)&&(!name||r.name.includes(name)));
      const G=[...new Set(rows.map(r=>r.group))].sort((a,b)=>(groups.indexOf(a)+1||99)-(groups.indexOf(b)+1||99));
      const cnt=(r,f)=>r.records.filter(f).length,nN=x=>x.note&&x.note!=='해당 없음',nF=x=>!!x.feedback,nT=x=>x.type==='면담';
      box.innerHTML=`<section class="card monthly-activity mact"><div class="monthly-activity-head"><div><h3>인원별 업무·면담 종합</h3><p>${esc(ymLabel(month))} 귀속월 · ${esc(range.from)} ~ ${esc(range.to)} · 읽기 전용 · 면담 = 기록 창 '면담 내용' + 예전 면담 기록 · 귀속월 ${per.per}회 기준</p></div><div><input id="activity-name" type="search" placeholder="이름 검색" value="${esc(name)}"><button id="activity-search">검색</button><button id="activity-refresh">새로고침</button></div></div>
      <div class="mactg">${['',...groups].map(g=>{const rs=report.rows.filter(r=>!g||r.group===g),need=rs.filter(r=>talkOf(r).k==='need').length;return `<button data-activity-group="${esc(g)}" class="${g===group?'on':''}" aria-pressed="${g===group}">${g?gdot(g):'전체 그룹'}<small>${rs.length}명${need?` · <em>면담 필요 ${need}</em>`:''}</small></button>`;}).join('')}</div>
      <div class="mactw"><table class="list mactt"><thead><tr><th class="l">이름</th><th>특이사항</th><th>피드백</th><th>면담 (귀속월)</th><th>마지막 기록</th><th></th></tr></thead><tbody>${G.map(g=>{const rs=rows.filter(r=>r.group===g),T=rs.map(talkOf);return `<tr class="mact-gh"><td colspan="6">${gdot(g)} <b>${rs.length}명</b><span>면담 완료 <b>${T.filter(t=>t.k==='done').length}</b> · 필요 <b class="${T.some(t=>t.k==='need')?'t-lo':''}">${T.filter(t=>t.k==='need').length}</b> · 특이사항 ${rs.reduce((a,r)=>a+cnt(r,nN),0)}건 · 피드백 ${rs.reduce((a,r)=>a+cnt(r,nF),0)}건</span></td></tr>`+rs.map(r=>{const t=talkOf(r),ix=report.rows.indexOf(r),ls=lastOf(r);return `<tr class="mact-p" data-mact="${ix}"><td class="l"><b>${esc(r.name)}</b>${report.rows.filter(x=>x.name===r.name&&x.group===r.group).length>1?` <small class="muted">계정 ${esc(r.ids.join(', '))}</small>`:''}</td><td>${cnt(r,nN)||'<span class="muted">0</span>'}</td><td>${cnt(r,nF)||'<span class="muted">0</span>'}</td><td><span class="mtp ${t.k}">${esc(t.txt)}</span></td><td>${ls?dLabel(ls):'<span class="muted">없음</span>'}</td><td><span class="mact-arrow">펼치기 ▾</span></td></tr><tr class="mact-d hide" data-mactd="${ix}"><td colspan="6">${contents(r)}</td></tr>`;}).join('');}).join('')||'<tr><td colspan="6" class="muted" style="padding:24px">조건에 맞는 인원이 없습니다</td></tr>'}</tbody></table></div>
      ${report.unresolved.length?`<details class="monthly-unresolved"><summary>대상 연결 확인 필요 ${report.unresolved.length}건 (이름이 모호한 예전 면담 기록)</summary>${report.unresolved.map(e=>`<div>${esc(e.date)} · ${esc(e.title||'')} · ${esc((e.people||[]).join(', ')||'대상 없음')}</div>`).join('')}</details>`:''}</section>`;
      $$('[data-mact]',box).forEach(tr=>tr.onclick=()=>{const d=$(`[data-mactd="${tr.dataset.mact}"]`,box);if(!d)return;const open=d.classList.toggle('hide')===false;tr.classList.toggle('open',open);const a=$('.mact-arrow',tr);if(a)a.textContent=open?'접기 ▴':'펼치기 ▾';});
      $$('[data-activity-group]',box).forEach(b=>b.onclick=()=>{group=b.dataset.activityGroup;draw();});
      $('#activity-search',box).onclick=()=>{name=$('#activity-name',box).value.trim();draw();};$('#activity-name',box).onkeydown=e=>{if(e.key==='Enter')$('#activity-search',box).click();};
      $('#activity-refresh',box).onclick=()=>monthlyActivityReport(box,month,groups);
    };draw();
  }


