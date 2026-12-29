
(function(root){
  'use strict';
  const key=s=>String(s||'').replace(/\s+/g,'');
  const retired=r=>String(r['블록']||'').trim()==='퇴사인원';
  function retire(row,rows){
    const existing=(rows||[]).find(r=>retired(r));
    return {...row,'블록':'퇴사인원','위치':existing?.['위치']||'오른쪽','블록순서':existing?.['블록순서']||99};
  }
  function layout(order){
    const sides={'왼쪽':[],'오른쪽':[]};
    for(const r of order||[]){const side=sides[r['위치']]||sides['왼쪽'];let b=side.find(b=>b.name===r['블록']);if(!b){b={name:r['블록'],rows:[]};side.push(b);}if(key(r['이름']))b.rows.push(r);}
    return sides;
  }
  function summary(order,roster){
    const source=new Map((roster||[]).filter(r=>key(r['이름'])).map(r=>[key(r['이름']),r]));
    const groups=Object.fromEntries((roster||[]).filter(r=>r['파트']).map(r=>[r['파트'],0])),counts=new Map(),active=new Set(),left=new Set(),unknown=[],inactive=[];
    for(const r of order||[]){const n=key(r['이름']);if(!n)continue;counts.set(n,(counts.get(n)||0)+1);if(retired(r)){left.add(n);continue;}if(active.has(n))continue;active.add(n);const p=source.get(n);const g=p?.['파트']||'미분류';groups[g]=(groups[g]||0)+1;if(!p)unknown.push(r['이름']);else if(p['사용']==='N')inactive.push(r['이름']);}
    const all=new Set([...active,...left]);
    const missing=[...source].filter(([n,p])=>p['사용']!=='N'&&!all.has(n)).map(([,p])=>p['이름']);
    return {groups,active:active.size,retired:left.size,total:all.size,rowCount:[...counts.values()].reduce((a,b)=>a+b,0),duplicates:[...counts].filter(([,v])=>v>1).map(([n])=>n),missing,unknown,inactive};
  }
  root.ReportCore={key,retired,retire,layout,summary};
})(typeof window!=='undefined'?window:globalThis);

