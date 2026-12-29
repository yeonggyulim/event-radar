import {statuses,safeUrl,daysLeft,deadlineLabel,identity,validEvent,mergeEvents,filterEvents,conditionLabel,snsRequired,calendarEntries,buildCalendar,localDate,campaignKinds,eventKind,visitStatuses,reviewStatuses,parseBackup,makeBackup,parseFeed} from './core.mjs';
import {normalizePublicFeed,fetchPublicFeed} from './feed.mjs';
const $=id=>document.getElementById(id),KEY='haruhankan-event-radar-web-v1';
let loadWarning='';
function load(){try{const raw=localStorage.getItem(KEY);if(raw===null)return null;const x=JSON.parse(raw);const parsed=parseBackup(x);return Array.isArray(x)?mergeEvents(parsed,[],{fillOnly:true}):parsed}catch{loadWarning='이전 저장 기록을 읽을 수 없습니다. 원래 데이터는 보존합니다. 백업을 복원해 주세요.';return null}}
const saved=load();let rows=saved===null?mergeEvents([],[]):saved;
let writable=!loadWarning;
function save(){if(!writable){$('notice').textContent=loadWarning;return false}
 try{localStorage.setItem(KEY,JSON.stringify(makeBackup(rows)));$('notice').textContent='';return true}catch{$('notice').textContent='저장 공간에 접근할 수 없습니다. 백업을 내려받아 주세요.';return false}}

function el(tag,text,cls){const x=document.createElement(tag);if(text!==undefined)x.textContent=text;if(cls)x.className=cls;return x}
function filtered(){return filterEvents(rows,Object.fromEntries(['query','status','sort','kind','review','login','sns','marketing','active'].map(id=>[id,$(id).value])))}
function updateCalendar(){const n=calendarEntries(filtered(),{kind:$('calendar-kind').value}).length;$('calendar-count').textContent=n+'개 일정';$('calendar-export').disabled=!n}
function download(data,name,type){const u=URL.createObjectURL(new Blob([data],{type}));const a=el('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
function render(){const stats=[['전체',rows.length],['응모 완료',rows.filter(e=>e.status==='submitted').length],['미응모',rows.filter(e=>e.status==='candidate').length],['확인 필요',rows.filter(e=>e.status==='uncertain').length]];$('stats').replaceChildren(...stats.map(([label,n])=>{const x=el('div',undefined,'stat');x.append(el('strong',n),el('span',label));return x}));const visible=filtered();updateCalendar();$('count').textContent=visible.length+'건 표시';$('cards').replaceChildren(...visible.map(e=>{const c=el('article',undefined,'card'),d=daysLeft(e.deadline);c.append(el('span',campaignKinds[eventKind(e)],'kind-label'),el('span',deadlineLabel(e),'badge'+(d!==null&&d>=0&&d<=2?' urgent':'')),el('h2',e.title),el('div',e.organizer||'주최사 확인 필요','muted'),el('p',e.prize||'경품 확인 필요','prize'));const detail=el('div',undefined,'details');detail.append(el('span','마감 '+(e.deadline||'미정')),el('span','발표 '+(e.result||'미정')));c.append(detail,el('p','로그인 '+conditionLabel(e.requiresLogin)+' · SNS '+conditionLabel(snsRequired(e))+' · 마케팅 '+conditionLabel(e.requiresMarketing),'condition-info'));if(eventKind(e)==='campaign'){const box=el('div',undefined,'campaign-detail');
box.append(el('b','체험단 일정'),el('span','방문 '+(e.visitDate||'미정')+' · '+visitStatuses[e.visitStatus||'unknown']),el('span','방문 기한 '+(e.visitUntil||'미정')),el('span','후기 마감 '+(e.reviewDeadline||'미정')+' · '+reviewStatuses[e.reviewStatus||'unknown']));c.append(box)}if(e.source){const meta=el('p',e.source+' 피드 · '+(e.sourceCheckedAt?'출처 확인 '+e.sourceCheckedAt.slice(0,10):'출처 확인일 미정')+' · 직접 확인 필요','muted');c.append(meta)}if(e.deadlineAt)c.append(el('p','마감 시각 '+e.deadlineAt.slice(11,16)+' (한국시간)','muted'));if(e.note)c.append(el('p',e.note,'muted'));const a=el('a',e.source?'원문 확인':'공식 페이지');a.href=safeUrl(e.sourceUrl)||safeUrl(e.url);a.target='_blank';a.rel='noopener noreferrer';const s=el('select');s.setAttribute('aria-label',e.title+' 응모 상태');for(const [k,v] of Object.entries(statuses)){const o=el('option',v);o.value=k;s.append(o)}s.value=e.status||'candidate';s.onchange=()=>{e.status=s.value;save();render()};const acts=el('div',undefined,'actions');const edit=el('button','수정');edit.type='button';edit.setAttribute('aria-label',e.title+' 수정');edit.onclick=()=>editEvent(e);acts.append(a,s,edit);c.append(acts);return c}));if(!visible.length)$('cards').append(el('p','조건에 맞는 이벤트가 없어요.','empty'))}
for(const id of ['query','status','sort','kind','review','login','sns','marketing','active'])$(id).addEventListener(id==='query'?'input':'change',render);
$('calendar-kind').onchange=updateCalendar;$('calendar-export').onclick=()=>{const e=calendarEntries(filtered(),{kind:$('calendar-kind').value});if(e.length)download(buildCalendar(e),'event-radar-'+localDate()+'.ics','text/calendar;charset=utf-8')};
let editingId=null;
function toggleCampaign(){const ctr=$('campaign-fields');ctr.hidden=$('editor-kind').value!=='campaign';ctr.disabled=ctr.hidden}
function editEvent(row=null){editingId=row?.id||null;$('edit').reset();$('editor-title').textContent=row?'이벤트 수정':'이벤트 추가';$('edit-error').textContent='';
 if(row){for(const field of $('edit').elements){if(!field.name)continue;
  if(field.name==='kind')field.value=eventKind(row);
  else if(['requiresLogin','requiresSNS','requiresMarketing'].includes(field.name))field.value=typeof row[field.name]==='boolean'?String(row[field.name]):'';
  else if(['visitStatus','reviewStatus'].includes(field.name))field.value=row[field.name]||'unknown';
  else field.value=row[field.name]||'';
 }}
 toggleCampaign();$('editor').showModal();
}
$('editor-kind').onchange=toggleCampaign;$('add').onclick=()=>editEvent();$('cancel').onclick=()=>$('editor').close();
$('edit').onsubmit=e=>{e.preventDefault();const old=rows.find(r=>r.id===editingId);let x=Object.fromEntries(new FormData(e.target));
 for(const k of ['requiresLogin','requiresSNS','requiresMarketing'])x[k]=x[k]==='true'?true:x[k]==='false'?false:null;
 if(x.kind!=='campaign')for(const k of ['visitDate','visitUntil','reviewDeadline','visitStatus','reviewStatus'])x[k]='';
 x={...old,...x,url:safeUrl(x.url),id:old?.id||crypto.randomUUID(),status:old?.status||'candidate',manualEdited:true};
 if(old&&old.deadline!==x.deadline)x.deadlineAt='';
 if(!validEvent(x)){$('edit-error').textContent='제목, 날짜와 정상적인 https/http 링크를 확인해 주세요.';return}
 if(rows.some(r=>r.id!==x.id&&identity(r)===identity(x))){$('edit-error').textContent='이미 등록된 이벤트입니다.';return}
 if(old)rows=rows.map(r=>r.id===x.id?x:r);else rows.push(x);
 save();$('editor').close();render();
};
function exportBackup(){download(JSON.stringify(makeBackup(rows),null,2),'event-radar-backup-'+localDate()+'.json','application/json')}
$('export').onclick=exportBackup;
let pendingRestore=null;
$('import').onchange=async e=>{try{const f=e.target.files[0];if(!f)return;if(f.size>2e6)throw Error('2MB 이하 백업만 가져올 수 있습니다.');pendingRestore=parseBackup(JSON.parse(await f.text()));$('restore-summary').textContent='현재 '+rows.length+'건 → 백업 '+pendingRestore.length+'건';$('restore-dialog').showModal()}catch(err){$('notice').textContent=err.message}finally{e.target.value=''}};
$('restore-cancel').onclick=()=>{pendingRestore=null;$('restore-dialog').close()};
$('restore-save-current').onclick=exportBackup;
$('restore-confirm').onclick=()=>{if(pendingRestore===null)return;
 const previous=rows,wasWritable=writable;rows=pendingRestore;writable=true;
 if(!save()){rows=previous;writable=wasWritable;return}
 pendingRestore=null;$('restore-dialog').close();render();$('notice').textContent='백업 복원 완료. 기존 데이터가 선택한 백업으로 대체되었습니다.';
};
save();render();

async function refreshFeed(collect=false){
 const label=$('feed-status'),button=$('refresh-feed');button.disabled=true;label.textContent='공개 피드 수집 중…';
 let x, fallback=false;
 try{
  try{x=normalizePublicFeed(await fetchPublicFeed())}
  catch{fallback=true;const res=await fetch('./collected.json',{cache:'no-store'});if(!res.ok)throw Error('수집 파일 없음');x=parseFeed(await res.json())}
  rows=mergeEvents(rows,x.events,{fillOnly:fallback});save();render();
  label.textContent=(fallback?'최신 피드 연결 실패 · 배포 시점 캐시 · ':'')+'피드 '+x.events.length+'건 · 원본 갱신 '+new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',dateStyle:'short',timeStyle:'short'}).format(new Date(x.feedUpdatedAt))+' KST · 원문 확인 필요'+(x.rejected?' · 오류 '+x.rejected+'건 제외':'');
 }catch{label.textContent='수집 실패 · 기존 저장 기록 유지'}
 finally{button.disabled=false}
}
$('refresh-feed').onclick=()=>refreshFeed(true);refreshFeed();
