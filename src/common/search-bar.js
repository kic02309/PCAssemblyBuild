
/* Compact shared query bar. Does not read/write application data by itself. */
(function () {
  'use strict';
  const $ = (s,el) => (el||document).querySelector(s);
  const groupColors={'1그룹':'#547ed7','2그룹':'#e2701e','3그룹':'#8655d9','4그룹':'#ce4189','라인':'#0792ae','제조':'#a57520','안정화':'#3a549c','지원':'#66778f','출력':'#d76022','출력·지원':'#d76022'};
  const clean=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
  const lab=s=>/^\d{4}-\d\d$/.test(s)?s.slice(0,4)+'년 '+(+s.slice(5))+'월':/^\d{4}-\d\d-\d\d$/.test(s)?s.slice(0,4)+'년 '+(+s.slice(5,7))+'월 '+(+s.slice(8))+'일':String(s||'—');
  const wrapButton=(txt,cl,attrs)=>`<button type="button" class="${cl}" ${attrs||''}>${txt}</button>`;
  function mount(target,opts){
    if(!target||!opts)return null;
    const old=target.querySelector(':scope > .czf-v4'); if(old)old.remove();
    const bar=document.createElement('section');bar.className='czf-v4'+(opts.one?' czf-one':'');bar.dataset.view=opts.id||'';
    const mode=opts.mode||'',ms=opts.modes||[];
    const allGroups=opts.groups||[];const sel=Array.isArray(opts.selected)?opts.selected:(opts.selected?String(opts.selected).split(','):[]);const isOn=v=>v?String(v).split(',').every(x=>sel.includes(x)):!sel.length;   // v28.47 : 여러 그룹
    const ghtml=allGroups.length? allGroups.map(g=>{const val=typeof g==='string'?g:g.value,text=typeof g==='string'?g:g.label;const color=groupColors[val]||groupColors[text]||'#67768d';return wrapButton(`${val?'<span class="czf-dot" style="background:'+color+'"></span>':''}${clean(text)}`,'czf-grp'+(isOn(val)?' on':''),`data-czf-group="${clean(val)}" aria-pressed="${isOn(val)}"`);}).join(''):'<span class="czf-no-groups">현재 계정의 조회 범위</span>';
    const isAll=opts.mode==='전체';const stepMode=opts.canStep!==false&&!isAll;
    bar.innerHTML=`<div class="czf-line"><span class="czf-caption">조회</span><div class="czf-modes">${ms.map(m=>wrapButton(clean(m),'czf-mode'+(m===mode?' on':''),`data-czf-mode="${clean(m)}" aria-pressed="${m===mode}"`)).join('')}</div>
    ${stepMode?`<div class="czf-step">${wrapButton('‹','czf-arrow','data-czf-step="-1" aria-label="이전 기간"')}<span class="czf-date">${clean(lab(opts.label))}</span>${wrapButton('›','czf-arrow','data-czf-step="1" aria-label="다음 기간"')}</div>`:''}
    ${opts.onToday?wrapButton(clean(opts.todayLabel||'오늘'),'czf-btn outline','data-czf-today'):''}
    ${opts.range?wrapButton('▣ 기간 지정','czf-btn outline'+(mode==='기간 지정'?' on':''),'data-czf-range'):''}
    <span class="czf-spacer"></span><div class="czf-actions">
    ${opts.actions?opts.actions.map((a,i)=>wrapButton(clean(a.label),'czf-btn outline',`data-czf-action="${i}"`)).join(''):''}
    ${opts.noSearch?'':wrapButton('검색','czf-btn blue','data-czf-search')}${wrapButton('↻ 초기화','czf-btn outline','data-czf-reset')}
    </div>${opts.extra?'<div class="czf-extra">'+opts.extra+'</div>':''}</div><div class="czf-line"><span class="czf-caption">그룹</span><div class="czf-groups">${ghtml}</div>${opts.onDetail?wrapButton('상세보기 ▾','czf-btn outline','data-czf-detail'):''}</div>
    ${opts.range?`<div class="czf-pop" hidden><div class="czf-pophead">조회 기간 지정</div><div class="czf-popdates"><label>시작${opts.range.type==='month'?'월':'일'}<input data-czf-from type="${opts.range.type||'date'}" value="${clean(opts.range.from)}"></label><span style="padding-bottom:7px;color:var(--sub)">~</span><label>종료${opts.range.type==='month'?'월':'일'}<input data-czf-to type="${opts.range.type||'date'}" value="${clean(opts.range.to)}"></label></div><div class="czf-note">${clean(opts.range.note||'선택한 기간의 자료를 조회합니다.')}</div><div class="czf-popacts">${wrapButton('취소','czf-btn outline','data-czf-close')}${wrapButton('기간 적용','czf-btn blue','data-czf-apply')}</div></div>`:''}
    <div class="czf-detail" data-czf-detail-box></div>`;
    target.prepend(bar);
    let open=false;
    const pop=$('.czf-pop',bar);
    const close=()=>{if(pop)pop.hidden=true;open=false;};
    const run=fn=>{try{const r=fn&&fn();if(r&&typeof r.catch==='function')r.catch(e=>{console.error('조회 조건 처리:',e);if(opts.onError)opts.onError(e);});}catch(e){console.error('조회 조건 처리:',e);if(opts.onError)opts.onError(e);}};
    bar.addEventListener('click',e=>{
      const b=e.target.closest('button');if(!b)return;
      if(b.hasAttribute('data-czf-mode'))run(()=>opts.onMode?.(b.dataset.czfMode));
      else if(b.hasAttribute('data-czf-group'))run(()=>opts.onGroup?.(b.dataset.czfGroup));
      else if(b.hasAttribute('data-czf-step'))run(()=>opts.onStep?.(+b.dataset.czfStep));
      else if(b.hasAttribute('data-czf-today'))run(()=>opts.onToday?.());
      else if(b.hasAttribute('data-czf-range')){if(pop){pop.hidden=!pop.hidden;open=!pop.hidden;}}
      else if(b.hasAttribute('data-czf-close'))close();
      else if(b.hasAttribute('data-czf-apply')){const from=$('[data-czf-from]',bar).value,to=$('[data-czf-to]',bar).value;if(!from||!to||from>to){if(opts.onError)opts.onError(new Error('조회 시작일과 종료일을 확인하세요'));else alert('조회 시작일과 종료일을 확인하세요');return;}close();run(()=>opts.onRange?.(from,to));}
      else if(b.hasAttribute('data-czf-search'))run(()=>opts.onSearch?.());
      else if(b.hasAttribute('data-czf-reset')){close();run(()=>opts.onReset?.());}
      else if(b.hasAttribute('data-czf-action'))run(()=>opts.actions?.[+b.dataset.czfAction]?.click?.());
      else if(b.hasAttribute('data-czf-detail')){const detail=$('[data-czf-detail-box]',bar);const isOpen=detail.classList.toggle('open');b.textContent=isOpen?'상세보기 ▴':'상세보기 ▾';run(()=>opts.onDetail?.(isOpen,detail));}
    });
    return bar;
  }
  // v28.47 : 그룹 누르기 = 추가 · 다시 누르면 빼기 · [전체] = 모두 풀기
  const toggle=(cur,g)=>{let a=Array.isArray(cur)?cur.slice():(cur?String(cur).split(','):[]);if(!g)return [];const gs=String(g).split(',');if(gs.every(x=>a.includes(x)))a=a.filter(x=>!gs.includes(x));else gs.forEach(x=>{if(!a.includes(x))a.push(x);});return a;};   // v28.51 : 묶음 칩 (제조=제조,영상)
  window.CZFilterV4={mount,lab,toggle};
})();

