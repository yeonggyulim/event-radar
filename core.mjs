export const campaignKinds={giveaway:'경품 이벤트',campaign:'체험단'};
export const visitStatuses={unknown:'미정',requested:'요청·예정',confirmed:'예약 확정',visited:'방문 완료'};
export const reviewStatuses={unknown:'미정',pending:'작성 전',draft:'작성 중',published:'블로그 발행',submitted:'플랫폼 등록',accepted:'검수 완료'};
export const eventKind=e=>e.kind||'giveaway';
export const statuses={candidate:'미응모',submitted:'응모 완료',uncertain:'확인 필요',won:'당첨',lost:'미당첨',skip:'제외'};
export function safeUrl(value){try{const u=new URL(value);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password?u.href:''}catch{return ''}}
export function localDate(now=new Date()){return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(now)}
export function daysLeft(date,today=localDate()){if(!validDate(date)||!validDate(today))return null;const days=(Date.parse(date)-Date.parse(today))/864e5;return Number.isFinite(days)?days:null}
export function validDate(value){if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;const d=new Date(value);return Number.isFinite(+d)&&d.toISOString().slice(0,10)===value}
export function canonicalUrl(value){const valid=safeUrl(value);if(!valid)return '';const u=new URL(valid);u.hash='';for(const k of [...u.searchParams.keys()])if(/^utm_|^(fbclid|gclid|ref)$/i.test(k))u.searchParams.delete(k);u.searchParams.sort();return u.href.replace(/\/$/,'')}
export function identity(e){return canonicalUrl(e.url)+'|'+e.title.normalize('NFKC').toLowerCase().replace(/\s+/g,'').trim()}
export function validTimestamp(value){return typeof value==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/.test(value)&&validDate(value.slice(0,10))&&Number.isFinite(Date.parse(value))}
const optionalStrings={organizer:300,prize:500,note:1000,source:150,sourceId:180,sourceFeed:2048,type:80,resultInfo:500,verification:80};
export function validEvent(e){return !!(e&&typeof e==='object'&&typeof e.title==='string'&&e.title.trim()&&e.title.length<=300&&typeof e.url==='string'&&e.url.length<=2048&&safeUrl(e.url)&&typeof e.id==='string'&&e.id.length>0&&e.id.length<=150&&(!e.status||Object.hasOwn(statuses,e.status))&&['deadline','result','visitDate','visitUntil','reviewDeadline'].every(k=>e[k]==null||e[k]===''||validDate(e[k]))&&(!e.kind||Object.hasOwn(campaignKinds,e.kind))&&(!e.visitStatus||Object.hasOwn(visitStatuses,e.visitStatus))&&(!e.reviewStatus||Object.hasOwn(reviewStatuses,e.reviewStatus))&&Object.entries(optionalStrings).every(([k,n])=>e[k]==null||typeof e[k]==='string'&&e[k].length<=n)&&['sourceUrl','sourceFeed'].every(k=>!e[k]||safeUrl(e[k]))&&['deadlineAt','resultAt','visitDateAt','visitUntilAt','reviewDeadlineAt','sourceCheckedAt'].every(k=>e[k]==null||e[k]===''||validTimestamp(e[k]))&&['requiresLogin','requiresSNS','requiresMarketing','manualEdited'].every(k=>e[k]==null||typeof e[k]==='boolean')&&(e.tags==null||Array.isArray(e.tags)&&e.tags.length<=30&&e.tags.every(t=>typeof t==='string'&&t.length<=80)))}
export function parseBackup(value){
 const rows=Array.isArray(value)?value:value?.version===1&&Array.isArray(value.events)?value.events:null;
 if(!rows||rows.length>10000||!rows.every(validEvent))throw Error('백업 형식이 올바르지 않습니다.');
 const ids=new Set(),identities=new Set();
 for(const row of rows){const key=identity(row);if(ids.has(row.id)||identities.has(key))throw Error('백업에 중복 기록이 있습니다.');ids.add(row.id);identities.add(key)}
 return rows.map(e=>({...e}));
}
export function makeBackup(rows,now=new Date()){return {version:1,exportedAt:now.toISOString(),events:rows}}
export function parseFeed(x){if(!x||!validTimestamp(x.feedUpdatedAt)||!Array.isArray(x.events)||x.events.length>10000)throw Error('수집 파일 형식 오류');
 const events=x.events.filter(validEvent);
 if(!events.length)throw Error('사용할 수 있는 수집 기록이 없습니다.');
 return {events,feedUpdatedAt:x.feedUpdatedAt,rejected:x.events.length-events.length};
}
export function mergeEvents(existing,incoming,{fillOnly=false}={}){
 const result=existing.filter(validEvent).map(x=>({...x}));
 for(const e of incoming.filter(validEvent)){
  let i=result.findIndex(x=>x.id===e.id||identity(x)===identity(e)||(e.sourceId&&x.sourceId===e.sourceId));
  if(i<0){result.push({...e});continue}
  if(fillOnly)continue;
  const old=result[i];
  // Unknown feed values never erase known dates, nor personal status or notes.
  const patch=Object.fromEntries(Object.entries(e).filter(([,v])=>v!==''&&v!==null&&v!==undefined));
  result[i]={...old,...patch,id:old.id,url:old.url,status:old.status||'candidate',note:old.note??e.note};
  if(e.sourceId){
   for(const key of ['deadlineAt','sourceCheckedAt','requiresLogin'])if(Object.hasOwn(e,key))result[i][key]=e[key];
   // A collection refresh must not overwrite locally edited campaign dates and status.
   for(const key of ['kind','visitDate','visitUntil','reviewDeadline','visitStatus','reviewStatus','note','manualEdited'])if(Object.hasOwn(old,key))result[i][key]=old[key];
   if(old.manualEdited)for(const key of ['title','organizer','prize','deadline','result','requiresLogin','requiresSNS','requiresMarketing'])if(Object.hasOwn(old,key))result[i][key]=old[key];
   if(old.manualEdited&&old.deadline!==e.deadline)result[i].deadlineAt=old.deadlineAt||'';
  }
 }
 return result;
}
export function deadlineLabel(e,now=new Date()){
 if(e.deadlineAt&&Number.isFinite(Date.parse(e.deadlineAt))&&Date.parse(e.deadlineAt)<+now)return '마감됨';
 const d=daysLeft(e.deadline,localDate(now));
 return d===null?'마감일 미정':d<0?'마감됨':d===0?'오늘 마감':'D-'+d;
}
export function filterEvents(events,{query='',status='all',sort='deadline',login='all',sns='all',marketing='all',active='all',kind='all',review='all',now=new Date()}={}){let q=query.trim().toLowerCase();return events.filter(e=>(kind==='all'||eventKind(e)===kind)&&(review==='all'||eventKind(e)==='campaign'&&(e.reviewStatus||'unknown')===review)&&matchesCondition(e.requiresLogin,login)&&matchesCondition(snsRequired(e),sns)&&matchesCondition(e.requiresMarketing,marketing)&&matchesCondition(isOpen(e,now),active)&&(status==='all'||(e.status||'candidate')===status)&&(!q||[e.title,e.organizer,e.prize].some(v=>String(v||'').toLowerCase().includes(q)))).sort((a,b)=>sort==='title'?a.title.localeCompare(b.title,'ko'):(a[sort]||'9999').localeCompare(b[sort]||'9999')||a.title.localeCompare(b.title,'ko'))}

// Explicitly unknown conditions are never treated as "not required".
export const conditionLabel=v=>v===true?'필수':v===false?'불필요':'미확인';
export function matchesCondition(value,filter='all'){return filter==='all'||(filter==='yes'?value===true:filter==='no'?value===false:filter==='unknown'?typeof value!=='boolean':false)}
export function snsRequired(e){
 if(typeof e.requiresSNS==='boolean')return e.requiresSNS;
 return Array.isArray(e.tags)&&e.tags.some(t=>['SNS팔로우','SNS댓글','SNS구독','SNS인증'].includes(t))?true:null;
}
export function isOpen(e,now=new Date()){
 if(e.deadlineAt&&Number.isFinite(Date.parse(e.deadlineAt)))return Date.parse(e.deadlineAt)>=+now;
 const d=daysLeft(e.deadline,localDate(now));return d===null?null:d>=0;
}
const escapeICS=v=>String(v).replace(/\\/g,'\\\\').replace(/\r\n|\r|\n/g,'\\n').replace(/;/g,'\\;').replace(/,/g,'\\,');
const compactDate=v=>v.replace(/-/g,'');
const utcStamp=v=>new Date(v).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');
function nextDay(s){const d=new Date(s+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+1);return d.toISOString().slice(0,10)}
// RFC 5545 folding: UTF-8 bytes, never split a Unicode code point.
export function foldICS(line){let out='',n=0;const enc=new TextEncoder();for(const ch of line){const bytes=enc.encode(ch).length;if(n+bytes>75){out+='\r\n ';n=1}out+=ch;n+=bytes}return out}
export function calendarEntries(rows,{kind='all'}={}){
 const entries=[];
 for(const e of rows.filter(validEvent)){
  for(const [key,label] of [['deadline','응모 마감'],['result','당첨 발표'],['visitDate',e.visitStatus==='confirmed'?'방문 예약 확정':e.visitStatus==='visited'?'방문 완료':'방문 예정·미확정'],['visitUntil','방문 기한'],['reviewDeadline','후기 등록 기한']]){
   const campaign=['visitDate','visitUntil','reviewDeadline'].includes(key);
   if(campaign&&eventKind(e)!=='campaign')continue;
   if(kind!=='all'&&!(kind==='both'&&!campaign)&&!(kind==='campaign'&&campaign)&&kind!==key)continue;
   const at=e[key+'At'];
   const precise=validTimestamp(at);
   if(!validDate(e[key])&&!precise)continue;
   entries.push({id:e.id+'-'+key,summary:label+' · '+e.title,date:validDate(e[key])?e[key]:null,at:precise?at:null,url:safeUrl(e.sourceUrl)||safeUrl(e.url),unverified:e.verification==='feed_only'});
  }
 }return entries;
}
export function buildCalendar(entries,now=new Date()){
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Haruhankan//Event Radar//KO','CALSCALE:GREGORIAN'];
 for(const e of entries){
  // Encode arbitrary id so line injection is impossible and UID stays consistent.
  lines.push('BEGIN:VEVENT','UID:'+encodeURIComponent(e.id)+'@event-radar.local','DTSTAMP:'+utcStamp(now),'SUMMARY:'+escapeICS(e.summary));
  if(e.at)lines.push('DTSTART:'+utcStamp(e.at),'DTEND:'+utcStamp(Date.parse(e.at)+60000));
  else lines.push('DTSTART;VALUE=DATE:'+compactDate(e.date),'DTEND;VALUE=DATE:'+compactDate(nextDay(e.date)));
  lines.push('DESCRIPTION:'+escapeICS((e.unverified?'원문 확인 필요. ':'')+e.url),'TRANSP:TRANSPARENT','END:VEVENT');
 }
 return [...lines,'END:VCALENDAR'].map(foldICS).join('\r\n')+'\r\n';
}
