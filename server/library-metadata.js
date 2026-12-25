import https from 'node:https';
import {lookup} from 'node:dns/promises';
import ipaddr from 'ipaddr.js';
import {AppError} from '../shared/model.js';

// Resolve and pin a public address on each redirect, so metadata fetching cannot
// reach private services or change destination through DNS rebinding.
export async function publicResourceURL(value,resolve=lookup){
 let url;try{url=new URL(value);}catch{throw new AppError(400,'Enter a valid HTTPS URL.');}
 if(url.protocol!=='https:'||url.username||url.password||(url.port&&url.port!=='443'))throw new AppError(400,'Autofill supports public HTTPS links only. You can also enter the details yourself.');
 const host=url.hostname.replace(/^\[|\]$/g,'');
 const addresses=ipaddr.isValid(host)?[{address:host,family:ipaddr.parse(host).kind()==='ipv4'?4:6}]:await resolve(host,{all:true,verbatim:true});
 if(!addresses.length||addresses.some(({address})=>!ipaddr.isValid(address)||ipaddr.process(address).range()!=='unicast'))throw new AppError(400,'Use a public website URL.');
 return {url,address:addresses[0]};
}
async function loadHTML(value,redirects=0){
 const {url,address}=await publicResourceURL(value);
 return new Promise((resolve,reject)=>{
  const req=https.get(url,{signal:AbortSignal.timeout(8000),headers:{'User-Agent':'DevOrbit/1.0 ResourceMetadata',Accept:'text/html,application/xhtml+xml'},lookup:(_host,options,done)=>options.all?done(null,[address]):done(null,address.address,address.family)},res=>{
   if([301,302,303,307,308].includes(res.statusCode)){
    res.resume();if(redirects>=3||!res.headers.location)return reject(new Error('Too many redirects.'));
    return resolve(loadHTML(new URL(res.headers.location,url).href,redirects+1));
   }
   if(res.statusCode!==200||!/text\/html|application\/xhtml\+xml/i.test(res.headers['content-type']??'')){res.resume();return reject(new Error('Page metadata is unavailable.'));}
   const chunks=[];let size=0;
   res.on('data',chunk=>{size+=chunk.length;if(size>512*1024){req.destroy(new Error('Page is too large to autofill.'));return;}chunks.push(chunk);});
   res.on('end',()=>resolve(Buffer.concat(chunks).toString('utf8')));res.on('error',reject);
  });req.on('error',reject);
 });
}
const clean=value=>value.replace(/<[^>]*>/g,'').replace(/&#(x[0-9a-f]+|\d+);/gi,(_,n)=>{const c=n[0].toLowerCase()==='x'?parseInt(n.slice(1),16):Number(n);return c>0&&c<=0x10ffff?String.fromCodePoint(c):'';}).replace(/&(amp|quot|apos|lt|gt|nbsp);/g,(_,n)=>({amp:'&',quot:'"',apos:"'",lt:'<',gt:'>',nbsp:' '})[n]).replace(/\s+/g,' ').trim();
export function parseResourceMetadata(html){
 const meta={};for(const tag of html.match(/<meta\b[^>]*>/gi)??[]){
  const attrs={};for(const [,key,,,value1,value2,value3] of tag.matchAll(/([\w:-]+)\s*=\s*(("([^"]*)")|'([^']*)'|([^\s>]+))/g))attrs[key.toLowerCase()]=value1??value2??value3;
  const name=(attrs.name??attrs.property??'').toLowerCase();if(name&&!meta[name])meta[name]=clean(attrs.content??'');
 }
 const title=(meta.citation_title||meta['og:title']||clean(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]??'')).slice(0,150);
 if(!title)throw new AppError(422,'No title was found. Please enter the details yourself.');
 return {title,author:(meta.citation_author||meta.author||meta['og:site_name']||'').slice(0,150),...(meta.citation_title?{type:'Engineering Paper'}:{})};
}
export async function resourceMetadata(url,load=loadHTML){
 try{return parseResourceMetadata(await load(url));}catch(error){if(error instanceof AppError)throw error;throw new AppError(422,'Could not fetch details from this website. Please enter them yourself.');}
}
