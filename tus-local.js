(function(){
'use strict';
if(window.tus&&typeof window.tus.Upload==='function')return;
function encode(value){var bytes=new TextEncoder().encode(String(value));var binary='';for(var i=0;i<bytes.length;i++)binary+=String.fromCharCode(bytes[i]);return btoa(binary)}
function request(method,url,headers,body,onProgress){
 return new Promise(function(resolve,reject){
  var xhr=new XMLHttpRequest();xhr.open(method,url,true);xhr.timeout=120000;
  Object.keys(headers||{}).forEach(function(k){xhr.setRequestHeader(k,headers[k])});
  xhr.onload=function(){if(xhr.status>=200&&xhr.status<300)resolve(xhr);else{var e=new Error('TUS HTTP '+xhr.status+(xhr.responseText?' · '+xhr.responseText.slice(0,250):''));e.status=xhr.status;e.originalResponse={getStatus:function(){return xhr.status}};reject(e)}};
  xhr.onerror=function(){reject(new Error('Network error during TUS '+method))};
  xhr.ontimeout=function(){reject(new Error('TUS request timeout'))};
  if(onProgress)xhr.upload.onprogress=function(e){if(e.lengthComputable)onProgress(e.loaded,e.total)};
  xhr.send(body===undefined?null:body);
 });
}
function Upload(file,options){this.file=file;this.options=options||{};this.url=null;this.offset=0;this.storageKey='ak-tus:'+this.options.endpoint+':'+file.name+':'+file.size+':'+(file.lastModified||0)}
Upload.prototype.findPreviousUploads=function(){var url='';try{url=localStorage.getItem(this.storageKey)||''}catch(e){}return Promise.resolve(url?[{uploadUrl:url}]:[])};
Upload.prototype.resumeFromPreviousUpload=function(previous){if(previous&&previous.uploadUrl)this.url=previous.uploadUrl};
Upload.prototype.start=function(){var self=this;self.run().catch(function(e){if(self.options.onError)self.options.onError(e)})};
Upload.prototype.run=async function(){
 var self=this,o=self.options,base=o.endpoint,headers=Object.assign({},o.headers||{}),meta=o.metadata||{},metadata=Object.keys(meta).map(function(k){return k+' '+encode(meta[k])}).join(',');
 if(!self.url){
  var createHeaders=Object.assign({},headers,{'Tus-Resumable':'1.0.0','Upload-Length':String(self.file.size),'Upload-Metadata':metadata,'x-upsert':'true'});
  var created=await request('POST',base,createHeaders);
  self.url=created.getResponseHeader('Location');
  if(!self.url)throw new Error('TUS server did not return an upload Location');
  self.url=new URL(self.url,base).href;
  try{localStorage.setItem(self.storageKey,self.url)}catch(e){}
  self.offset=Number(created.getResponseHeader('Upload-Offset')||0);
 }else{
  var head=await request('HEAD',self.url,Object.assign({},headers,{'Tus-Resumable':'1.0.0','Cache-Control':'no-store'}));
  self.offset=Number(head.getResponseHeader('Upload-Offset')||0);
 }
 var chunk=Math.max(256*1024,Number(o.chunkSize)||6*1024*1024);
 while(self.offset<self.file.size){
  var start=self.offset,end=Math.min(start+chunk,self.file.size),blob=self.file.slice(start,end);
  var patchHeaders=Object.assign({},headers,{'Tus-Resumable':'1.0.0','Upload-Offset':String(start),'Content-Type':'application/offset+octet-stream'});
  var response=await request('PATCH',self.url,patchHeaders,blob,function(loaded,total){if(o.onProgress)o.onProgress(start+loaded,self.file.size)});
  self.offset=Number(response.getResponseHeader('Upload-Offset')||end);
  if(o.onProgress)o.onProgress(self.offset,self.file.size);
 }
 try{localStorage.removeItem(self.storageKey)}catch(e){}
 if(o.onSuccess)o.onSuccess();
};
window.tus={Upload:Upload,isSupported:typeof Blob!=='undefined'&&typeof XMLHttpRequest!=='undefined'};
})();