const ORIGIN = "https://guilhermehrcst.github.io";
const API = "https://youtube.googleapis.com/youtube/v3/";
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
const OTHER_ID = /^[A-Za-z0-9_-]{2,100}$/;
const CHANNEL_ID = /^UC[A-Za-z0-9_-]{22}$/;
const PAGE = /^[A-Za-z0-9_=-]{1,512}$/;
const text = (v, n = 500) => typeof v === "string" ? v.slice(0, n) : "";
function thumbnails(v) {
  const out = {};
  for (const size of ["default","medium","high"]) {
    const raw = v?.[size]?.url;
    try {
      const u = new URL(raw);
      if (u.protocol === "https:" && ["i.ytimg.com","img.youtube.com","yt3.ggpht.com","yt3.googleusercontent.com"].includes(u.hostname)) out[size] = u.href;
    } catch {}
  }
  return out;
}
function snippet(s) {
  return { title: text(s?.title, 250), description: text(s?.description, 2000), channelId: text(s?.channelId, 100), channelTitle: text(s?.channelTitle, 250), publishedAt: text(s?.publishedAt, 40), thumbnails: thumbnails(s?.thumbnails) };
}
function parse(url) {
  const q = url.searchParams, mode = q.get("mode") || "health";
  const allowed = {
    health: ["mode"], search: ["mode","q","type","pageToken","language"],
    video: ["mode","id"], playlist: ["mode","id","pageToken"], channel:["mode","id"]
  }[mode];
  if (!allowed || [...q.keys()].some(k => !allowed.includes(k) || q.getAll(k).length !== 1)) throw Error("invalid_parameters");
  const page = q.get("pageToken");
  if (page !== null && !PAGE.test(page)) throw Error("invalid_page_token");
  const extra = page ? {pageToken:page} : {};
  if (mode === "health") return {mode};
  if (mode === "search") {
    const term = (q.get("q") || "").trim(), type = q.get("type") || "video", lang = q.get("language");
    if (term.length < 2 || term.length > 120 || /[\u0000-\u001f\u007f]/.test(term) || !["video","playlist","channel"].includes(type) || (lang !== null && !/^[a-z]{2,3}(?:-[A-Za-z]{2,8}){0,2}$/.test(lang))) throw Error("invalid_search");
    return { mode, type, endpoint:"search", params:{part:"snippet",q:term,type,maxResults:"10",safeSearch:"strict",...(type==="video"?{videoEmbeddable:"true"}:{}),...(lang?{relevanceLanguage:lang}:{}),...extra} };
  }
  const id = q.get("id") || "";
  if (mode === "video" && VIDEO_ID.test(id)) return {mode,endpoint:"videos",params:{part:"snippet,contentDetails,status",id}};
  if (mode === "playlist" && OTHER_ID.test(id)) return {mode,endpoint:"playlistItems",params:{part:"snippet,contentDetails,status",playlistId:id,maxResults:"25",...extra}};
  if (mode === "channel" && CHANNEL_ID.test(id)) return {mode,endpoint:"channels",params:{part:"snippet,contentDetails",id}};
  throw Error("invalid_id");
}
function normalize(spec, data) {
  const items = Array.isArray(data?.items) ? data.items : [];
  const result = [];
  for (const item of items) {
    const meta = snippet(item.snippet);
    if (spec.mode === "search") {
      const id = item.id?.[spec.type+"Id"];
      if (typeof id === "string" && (spec.type === "video" ? VIDEO_ID : OTHER_ID).test(id)) result.push({id,type:spec.type,...meta});
    } else if(spec.mode === "video" && VIDEO_ID.test(item.id || "")) {
      if (item.status?.privacyStatus !== "public") continue;
      result.push({id:item.id,type:"video",...meta,duration:text(item.contentDetails?.duration,60),embeddable:item.status?.embeddable===true});
    } else if(spec.mode === "playlist") {
      const id = item.contentDetails?.videoId;
      if (typeof id === "string" && VIDEO_ID.test(id) && item.status?.privacyStatus === "public") result.push({id,type:"video",...meta,position:Number.isSafeInteger(item.snippet?.position)?item.snippet.position:null});
    } else if(spec.mode === "channel" && CHANNEL_ID.test(item.id || "")) {
      const uploads = item.contentDetails?.relatedPlaylists?.uploads;
      result.push({id:item.id,type:"channel",...meta,uploadsPlaylistId:OTHER_ID.test(uploads || "")?uploads:null});
    }
  }
  return {items:result,nextPageToken:typeof data?.nextPageToken==="string"&&PAGE.test(data.nextPageToken)?data.nextPageToken:null};
}
export function makeHandler({env=process.env,fetcher=globalThis.fetch,now=Date.now}={}) {
  const cache=new Map(), pending=new Map();
  let minute=-1, minuteCalls=0, day="", daySearch=0, dayCalls=0;
  function take(mode) {
    const t=now(); const m=Math.floor(t/60000);
    const d=new Date(t).toISOString().slice(0,10);
    if(m!==minute){minute=m;minuteCalls=0;}
    if(d!==day){day=d;daySearch=0;dayCalls=0;}
    if(minuteCalls>=10 || dayCalls>=100 || (mode==="search"&&daySearch>=30)) return false;
    minuteCalls++;dayCalls++;if(mode==="search")daySearch++;
    return true;
  }
  return async function handler(request) {
    const origin=request.headers.get("origin");
    const headers={"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Vary":"Origin"};
    if(origin===ORIGIN) headers["Access-Control-Allow-Origin"]=ORIGIN;
    const respond=(status,body,more={})=>new Response(JSON.stringify(body),{status,headers:{...headers,...more}});
    // Fail closed outside approved staging environments.
    if(env.VERCEL_ENV==="production") return respond(503,{error:"production_disabled"});
    if(origin && origin!==ORIGIN) return respond(403,{error:"origin_denied"});
    if(request.method==="OPTIONS") {
      if(origin!==ORIGIN) return respond(403,{error:"origin_denied"});
      return new Response(null,{status:204,headers:{...headers,"Access-Control-Allow-Methods":"GET, OPTIONS","Access-Control-Allow-Headers":"Content-Type","Access-Control-Max-Age":"600"}});
    }
    if(request.method!=="GET") return respond(405,{error:"method_not_allowed"},{Allow:"GET, OPTIONS"});
    let spec; try{spec=parse(new URL(request.url));}catch{return respond(400,{error:"invalid_parameters"});}
    if(spec.mode==="health") return respond(200,{service:"paulex-edu-api",environment:"test",configured:Boolean(env.YOUTUBE_API_KEY),providerVerified:false});
    if(!env.YOUTUBE_API_KEY) return respond(503,{error:"service_not_configured"});
    const cacheKey=JSON.stringify(spec), saved=cache.get(cacheKey);
    if(saved && now()-saved.time < 300000) return respond(200,saved.data);
    cache.delete(cacheKey);
    async function load(){
      if(!take(spec.mode)) return {status:429,body:{error:"local_rate_limit"}};
      try {
        const url=new URL(spec.endpoint,API);
        for(const [k,v] of Object.entries(spec.params))url.searchParams.set(k,v);
        const r=await fetcher(url,{headers:{"x-goog-api-key":env.YOUTUBE_API_KEY,Accept:"application/json"},signal:AbortSignal.timeout(5000),redirect:"error",cache:"no-store"});
        if(!r.ok){
          const raw=await r.json().catch(()=>({}));
          const reason=raw?.error?.errors?.[0]?.reason;
          const quota=["quotaExceeded","dailyLimitExceeded","rateLimitExceeded","userRateLimitExceeded"].includes(reason);
          return {status:quota||r.status===429?429:r.status===404?404:502,body:{error:quota||r.status===429?"youtube_quota_limit":r.status===404?"not_found":"youtube_unavailable"}};
        }
        const data=normalize(spec,await r.json());
        if(cache.size>=100)cache.delete(cache.keys().next().value);
        cache.set(cacheKey,{time:now(),data});
        return {status:200,body:data};
      } catch {return {status:502,body:{error:"youtube_unavailable"}};}
    }
    let promise=pending.get(cacheKey);
    if(!promise){promise=load().finally(()=>pending.delete(cacheKey));pending.set(cacheKey,promise);}
    const result=await promise;
    return respond(result.status,result.body,result.status===429?{"Retry-After":"60"}:{});
  };
}
