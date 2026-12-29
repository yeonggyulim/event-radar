import {validEvent,validDate,validTimestamp} from './core.mjs';
export const FEED='https://event.nalmada.net/events.json';
const txt=(x,n)=>typeof x==='string'?x.trim().slice(0,n):'';
const url=x=>{try{const u=new URL(x);return u.protocol==='https:'&&!u.username&&!u.password&&u.href.length<=2048?u.href:''}catch{return ''}};
const day=x=>validDate(x)?x:validTimestamp(x)?new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(x)):'';
export function normalizePublicFeed(raw){
 if(!raw||!Array.isArray(raw.events)||raw.events.length>10000)throw Error('피드 형식 오류');
 const stamp=validTimestamp(raw.updatedAt)?raw.updatedAt:raw.generatedAt;
 if(!validTimestamp(stamp))throw Error('갱신 시각 없음');
 const seen=new Set(),events=[];let rejected=0;
 for(const e of raw.events){
  if(!e||typeof e!=='object'){rejected++;continue}
  const sourceId='nalmada:'+txt(e.id,100),link=url(e.sourceUrl);
  const item={id:sourceId,sourceId,title:txt(e.title,200),organizer:txt(e.organizer,150),url:link,sourceUrl:link,source:'날마다.이벤트',sourceFeed:FEED,
   sourceCheckedAt:validTimestamp(e.checkedAt)?e.checkedAt:'',verification:'feed_only',status:'candidate',
   prize:txt(e.reward,300),deadline:day(e.deadline),deadlineAt:validTimestamp(e.deadline)&&['minute','exact'].includes(e.deadlinePrecision)?e.deadline:'',
   result:day(e.announcementDate),resultInfo:txt(e.announcementText,200),type:txt(e.type,40),
   tags:Array.isArray(e.tags)?e.tags.filter(t=>typeof t==='string').slice(0,20).map(t=>txt(t,40)):[],
   requiresLogin:typeof e.requiresLogin==='boolean'?e.requiresLogin:null};
  if(sourceId==='nalmada:'||seen.has(sourceId)||!validEvent(item)){rejected++;continue}
  seen.add(sourceId);events.push(item)
 }
 if(!events.length)throw Error('유효한 수집 기록이 없음');
 return {events,feedUpdatedAt:stamp,rejected}
}
export async function fetchPublicFeed(){
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),15000);
 try{
  const r=await fetch(FEED,{credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:ctrl.signal});
  if(!r.ok)throw Error('피드 요청 실패');
  const reader=r.body.getReader();let size=0,parts=[];
  for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>2_000_000){await reader.cancel();throw Error('피드 용량 제한')};parts.push(value)}
  return JSON.parse(await new Blob(parts).text())
 }finally{clearTimeout(timer)}
}
