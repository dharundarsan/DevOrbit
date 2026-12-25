export const aiNote=(article,selection,question,answer,id)=>({type:'note',...(id?{id}:{}),item:{
 title:((answer?'AI explanation · ':'Highlight · ')+article.title).slice(0,120),
 body:('Selected passage\n'+selection+(answer?'\n\nQuestion\n'+question+'\n\nAI-generated explanation (Cloudflare)\n'+answer:'')).slice(0,10000),
 tag:answer?'Article AI':'Article highlight',url:article.url,example:'',why:'',
}});
export const aiCard=(article,selection,question,answer)=>({type:'card',item:{
 front:question.slice(0,300),back:(answer+'\n\nSelected passage:\n'+selection).slice(0,6000),topic:article.title.slice(0,80),
}});
