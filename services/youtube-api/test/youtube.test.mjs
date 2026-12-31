import test from "node:test";
import assert from "node:assert/strict";
import {makeHandler} from "../lib/youtube.mjs";
const base="https://test.example/api/youtube";
const origin="https://guilhermehrcst.github.io";
const fake="mock-key-not-real";
const req=(q="",options={})=>new Request(base+q,options);
const mocked=(body,status=200)=>new Response(JSON.stringify(body),{status});
const validVideo="abcdefghijk";
test("health no network and missing key",async()=>{
  const h=makeHandler({env:{},fetcher:()=>assert.fail()});
  assert.equal((await (await h(req())).json()).configured,false);
  assert.equal((await h(req("?mode=video&id="+validVideo))).status,503);
});
test("production blocked",async()=>assert.equal((await makeHandler({env:{VERCEL_ENV:"production",YOUTUBE_API_KEY:fake}})(req())).status,503));
test("origin rejected",async()=>assert.equal((await makeHandler({env:{}})(req("",{headers:{origin:"https://other.example"}}))).status,403));
test("preflight exact origin",async()=>{
  const r=await makeHandler({env:{}})(req("",{method:"OPTIONS",headers:{origin}}));
  assert.equal(r.status,204);assert.equal(r.headers.get("access-control-allow-origin"),origin);
});
test("method block",async()=>assert.equal((await makeHandler({env:{}})(req("",{method:"POST"}))).status,405));
test("invalid queries fail without requests",async()=>{
  const h=makeHandler({env:{YOUTUBE_API_KEY:fake},fetcher:()=>assert.fail()});
  for(const q of ["?mode=evil","?mode=search&q=x","?mode=video&id=wrong","?mode=search&q=matematica&url=https://bad.example","?mode=search&q=foo&q=bar","?mode=playlist&id=PLabc&pageToken=%20","?mode=search&q=foo&type=evil","?mode=channel&id=wrong"]){
    assert.equal((await h(req(q))).status,400,q);
  }
});
test("search request limits, safeSearch, embedding and key in header only",async()=>{
  const h=makeHandler({env:{YOUTUBE_API_KEY:fake},fetcher:async(url,o)=>{
    assert.equal(url.origin,"https://youtube.googleapis.com");
    assert.equal(url.pathname,"/youtube/v3/search");
    assert.equal(url.searchParams.get("videoEmbeddable"),"true");
    assert.equal(url.searchParams.get("safeSearch"),"strict");
    assert.equal(url.searchParams.get("maxResults"),"10");
    assert.equal(url.searchParams.has("key"),false);
    assert.equal(o.headers["x-goog-api-key"],fake);
    return mocked({items:[{id:{videoId:validVideo},snippet:{title:"Aula",thumbnails:{high:{url:"https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg"},default:{url:"https://evil.example/x"}}}}]});
  }});
  const r=await h(req("?mode=search&q=funcoes",{headers:{origin}})), data=await r.json();
  assert.equal(r.status,200);assert.equal(data.items[0].id,validVideo);
  assert.equal(data.items[0].thumbnails.default,undefined);
  assert.equal(JSON.stringify(data).includes(fake),false);
});
test("search playlists does not set video-specific flag",async()=>{
  const h=makeHandler({env:{YOUTUBE_API_KEY:fake},fetcher:async(url)=>{
    assert.equal(url.searchParams.get("type"),"playlist");assert.equal(url.searchParams.has("videoEmbeddable"),false);
    return mocked({items:[{id:{playlistId:"PLexample"},snippet:{title:"Curso"}}]});
  }});
  assert.equal((await (await h(req("?mode=search&type=playlist&q=calculo"))).json()).items[0].type,"playlist");
});
test("video status and private filtering",async()=>{
  const h=makeHandler({env:{YOUTUBE_API_KEY:fake},fetcher:async()=>mocked({items:[
    {id:validVideo,contentDetails:{duration:"PT10M"},status:{privacyStatus:"public",embeddable:true}},
    {id:"abcdefghiJK",status:{privacyStatus:"private"}}
  ]})});
  const data=await (await h(req("?mode=video&id="+validVideo))).json();
  assert.equal(data.items.length,1);assert.equal(data.items[0].embeddable,true);assert.equal(data.items[0].duration,"PT10M");
});
test("playlist public items only",async()=>{
  const h=makeHandler({env:{YOUTUBE_API_KEY:fake},fetcher:async(url)=>{
    assert.equal(url.pathname,"/youtube/v3/playlistItems");
    return mocked({items:[{contentDetails:{videoId:validVideo},status:{privacyStatus:"public"},snippet:{position:3}},{contentDetails:{videoId:"abcdefghiJK"},status:{privacyStatus:"private"}}]});
  }});
  const data=await (await h(req("?mode=playlist&id=PLexample"))).json();
  assert.equal(data.items.length,1);assert.equal(data.items[0].position,3);
});
test("channel public metadata",async()=>{
  const id="UC"+"a".repeat(22);
  const h=makeHandler({env:{YOUTUBE_API_KEY:fake},fetcher:async()=>mocked({items:[{id,contentDetails:{relatedPlaylists:{uploads:"UUexample"}}}]})});
  assert.equal((await (await h(req("?mode=channel&id="+id))).json()).items[0].uploadsPlaylistId,"UUexample");
});
test("quota sanitization",async()=>{
  const h=makeHandler({env:{YOUTUBE_API_KEY:fake},fetcher:async()=>mocked({error:{message:fake,errors:[{reason:"quotaExceeded"}]}},403)});
  const r=await h(req("?mode=search&q=matematica"));assert.equal(r.status,429);assert.equal((await r.json()).error,"youtube_quota_limit");
});
test("network error sanitized",async()=>{
  const h=makeHandler({env:{YOUTUBE_API_KEY:fake},fetcher:async()=>{throw Error(fake)}});
  const r=await h(req("?mode=search&q=matematica"));assert.equal(r.status,502);assert.equal((await r.json()).error,"youtube_unavailable");
});
test("cache, concurrent dedup and expiry",async()=>{
  let calls=0,t=0;
  const h=makeHandler({env:{YOUTUBE_API_KEY:fake},now:()=>t,fetcher:async()=>{calls++;return mocked({items:[]});}});
  const q="?mode=search&q=algebra";
  await Promise.all([h(req(q)),h(req(q))]);await h(req(q));assert.equal(calls,1);
  t=300001;await h(req(q));assert.equal(calls,2);
});
test("instance rate limit",async()=>{
  let calls=0;
  const h=makeHandler({env:{YOUTUBE_API_KEY:fake},now:()=>0,fetcher:async()=>{calls++;return mocked({items:[]});}});
  for(let i=0;i<10;i++)assert.equal((await h(req("?mode=search&q=algebra"+i))).status,200);
  assert.equal((await h(req("?mode=search&q=algebra11"))).status,429);assert.equal(calls,10);
});
