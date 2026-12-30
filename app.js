(function(){
const createClient=window.supabase&&window.supabase.createClient;
if(typeof createClient!=='function'){
 const feed=document.getElementById('feed');
 if(feed)feed.innerHTML='<div class="feed-status feed-error">Connexion technique indisponible. Vérifiez Internet puis rechargez ALBERT-KA.<button type="button" onclick="location.reload()">Recharger</button></div>';
 throw new Error('SDK Supabase classique indisponible');
}
const SUPABASE_URL='https://gvuvtsbnxoqmbvjpfrjo.supabase.co';
const SUPABASE_KEY='sb_publishable_D7LXRc7ILYmo3U1bxn74cg_51L0qcG8';
const ADMIN_EMAIL='adralbakatetekabango@gmail.com';
const db=createClient(SUPABASE_URL,SUPABASE_KEY);
let adminUser=null,isAdmin=false,activeTab='videos',videoDuration=0,videoPrice=0,paymentSettings={orange:'0895356974',airtel:'',nom:'Albert Katete kabango',tarif_minute_fc:100};
const $=id=>document.getElementById(id);
const birthdayAudio=window.birthdayAudio; // Lecteur audio créé dans le script d'initialisation.
let submitPausedReel=null;
let submitPausedReelWasPlaying=false;
function pauseFeedForSubmit(){
 const feed=document.getElementById('feed');
 if(!feed)return;
 const reels=[...feed.querySelectorAll('video')];
 if(!submitPausedReel){submitPausedReel=reels.find(v=>!v.paused&&!v.ended)||null;submitPausedReelWasPlaying=!!submitPausedReel}
 reels.forEach(v=>v.pause());
}
function resumeFeedAfterSubmit(){
 const video=submitPausedReel;
 const shouldResume=submitPausedReelWasPlaying;
 submitPausedReel=null;
 submitPausedReelWasPlaying=false;
 if(!shouldResume||!video||!video.isConnected)return;
 const feed=document.getElementById('feed');
 if(!feed||!feed.contains(video))return;
 const attempt=video.play();
 if(attempt&&typeof attempt.catch==='function'){
  attempt.catch(()=>{
   video.muted=true;
   video.play().catch(()=>{});
  });
 }
}
window.closeSubmitForm=function(){
 const form=document.getElementById('submitCard');
 if(form)form.classList.add('hidden');
 if(form?.querySelector('.submit-heading h2'))form.querySelector('.submit-heading h2').textContent='Soumettre une vidéo';
 document.body.classList.remove('ak-submit-open');
 document.getElementById('videoSourceChooser')?.classList.add('hidden');
 window.stopBirthdayMusic?.();
 resumeFeedAfterSubmit();
};

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const showMsg=(id,msg,bad=false)=>{const e=$(id);e.textContent=msg;e.classList.remove('hidden');e.classList.toggle('error',bad)};
const money=n=>Number(n||0).toLocaleString('fr-FR')+' FC';
const durationLabel=s=>{s=Math.max(0,Math.ceil(s));return Math.floor(s/60)+' min '+(s%60)+' s'};
async function loadSettings(){const {data}=await db.from('parametres_plateforme').select('valeur').eq('cle','paiement').maybeSingle();if(data?.valeur)paymentSettings={...paymentSettings,...data.valeur};renderPaymentInstructions()}
function renderPaymentInstructions(){const op=$('operator')?.value||'Orange Money';const number=op==='Orange Money'?paymentSettings.orange:paymentSettings.airtel;const box=$('paymentInstructions');if(!box)return;box.classList.remove('hidden');box.innerHTML='Envoyez <b>'+money(videoPrice)+'</b> par <b>'+esc(op)+'</b> au numéro : <b>'+esc(number||'Numéro non encore configuré')+'</b><br>Bénéficiaire : <b>'+esc(paymentSettings.nom||'')+'</b><br><span class="small">Tarif : '+esc(paymentSettings.tarif_minute_fc||100)+' FC par minute commencée.</span>'}


// Recommandation ALBERT-KA : apprentissage léger et local, sans profilage externe.
const AK_RECO_KEY='albertka-reco-v1';
function akRecoLoad(){try{return JSON.parse(localStorage.getItem(AK_RECO_KEY)||'{}')}catch(_){return {}}}
function akRecoSave(state){try{localStorage.setItem(AK_RECO_KEY,JSON.stringify(state))}catch(_){}}
let akRecoFlushTimer=null,akRecoFlushRunning=false;
function akRecoQueueEvent(video,kind,amount=1){
 try{
  const key='albertka-reco-pending-v1',queue=JSON.parse(localStorage.getItem(key)||'[]');
  const id=String(video?.id||'');if(!id)return;
  const found=queue.find(x=>x.video_id===id&&x.event_type===kind);
  if(found){if(kind==='watch')found.watch_seconds=Math.min(300,(Number(found.watch_seconds)||0)+Math.max(0,Math.floor(amount)));}
  else queue.push({video_id:id,event_type:kind,watch_seconds:kind==='watch'?Math.max(0,Math.floor(amount)):0});
  localStorage.setItem(key,JSON.stringify(queue.slice(-120)));
  if(!akRecoFlushTimer)akRecoFlushTimer=setTimeout(()=>{akRecoFlushTimer=null;akRecoFlushEvents()},18000);
 }catch(_){}
}
async function akRecoFlushEvents(){
 if(akRecoFlushRunning)return;akRecoFlushRunning=true;
 try{
  const key='albertka-reco-pending-v1',queue=JSON.parse(localStorage.getItem(key)||'[]');
  if(!queue.length)return;
  await ensureVisitorSession();
  const batch=queue.slice(0,30),result=await db.functions.invoke('albertka-feed',{body:{action:'reco_events',events:batch}});
  if(result.error||result.data?.error)throw result.error||new Error(result.data.error);
  localStorage.setItem(key,JSON.stringify(queue.slice(batch.length)));
 }catch(error){console.warn('Synchronisation des préférences vidéo différée:',error?.message||error)}
 finally{akRecoFlushRunning=false;try{if(JSON.parse(localStorage.getItem('albertka-reco-pending-v1')||'[]').length&&!akRecoFlushTimer)akRecoFlushTimer=setTimeout(()=>{akRecoFlushTimer=null;akRecoFlushEvents()},30000)}catch(_){}}
}
window.addEventListener('online',()=>akRecoFlushEvents());
setTimeout(()=>akRecoFlushEvents(),9000);
function akRecoSignal(video,kind,amount=1){
 if(!video?.id)return;
 const state=akRecoLoad();state.categories=state.categories||{};state.creators=state.creators||{};state.items=state.items||{};
 const item=state.items[video.id]||{watch:0,complete:0,skip:0,like:0};
 if(kind==='watch')item.watch=Math.min(3600,(item.watch||0)+amount);
 if(kind==='complete')item.complete=(item.complete||0)+1;
 if(kind==='skip')item.skip=(item.skip||0)+1;
 if(kind==='like')item.like=1;
 state.items[video.id]=item;
 const category=String(video.categorie||'').trim(),creator=String(video.createur_id||'').trim();
 const weight=kind==='skip'?-1.4:kind==='complete'?2.2:kind==='like'?3:kind==='watch'?Math.min(1.5,amount/12):0;
 if(category)state.categories[category]=(state.categories[category]||0)+weight;
 if(creator)state.creators[creator]=(state.creators[creator]||0)+weight*(kind==='skip'?0.45:0.25);
 state.updated=Date.now();akRecoSave(state);akRecoQueueEvent(video,kind,amount);
}
function akRecoRank(items){
 const state=akRecoLoad(),cats=state.categories||{},creators=state.creators||{},seen=state.items||{};
 const recentCreators=[];document.querySelectorAll('#feed .video[data-creator-id]').forEach(c=>recentCreators.push(c.dataset.creatorId));
 return items.map((v,i)=>({v,i,score:(cats[v.categorie]||0)*1.4+(creators[v.createur_id]||0)+
   (v.duree_secondes?Math.min(0.5,Number(v.duree_secondes)/1800):0)-
   ((seen[v.id]?.skip||0)*1.8)-((seen[v.id]?.complete||0)*0.45)-
   (recentCreators.slice(-3).includes(String(v.createur_id))?1.1:0)+Math.random()*1.1
 })).sort((a,b)=>b.score-a.score).map(x=>x.v);
}

let selectedVideoFile=null;
let celebrationPhotoReady=false;
window.chooseCelebrationPhoto=function(){const input=$('celebrationPhotoFile');if(input){input.value='';input.click()}};
window.submitCelebrationPhoto=function(){
 if(!celebrationPhotoReady||!selectedVideoFile)return showMsg('submitMsg','Choisissez une photo et attendez la préparation de la musique.',true);
 if(!$('videoCategory').value)return showMsg('submitMsg','Choisissez d’abord le type de célébration.',true);
 if(!$('videoCaption').value.trim())$('videoCaption').value='Photo de célébration';
 submitVideo();
};
async function makeCelebrationPhotoVideo(photo){
 const status=$('photoReadyMsg'),action=$('submitPhotoBtn'),choose=$('choosePhotoBtn');
 const say=m=>{status.textContent=m;status.classList.remove('hidden','error')};
 if(!photo||!['image/jpeg','image/png','image/webp'].includes(photo.type))throw new Error('Choisissez une photo JPG, PNG ou WebP.');
 if(photo.size>12*1024*1024)throw new Error('La photo doit faire 12 Mo maximum.');
 if(!window.MediaRecorder||!HTMLCanvasElement.prototype.captureStream)throw new Error('Votre navigateur ne prend pas en charge la création vidéo.');
 const music=window.birthdayAudio,imageUrl=URL.createObjectURL(photo);
 let canvasStream=null,stream=null,audioContext=null,audioDestination=null,recordTimer=null,audioSource=null,paintTimer=null;
 try{
  if(!music)throw new Error('La mélodie est indisponible. Rechargez l’application.');
  say('Préparation de la photo et de la mélodie…');
  const img=new Image();
  await new Promise((ok,no)=>{img.onload=ok;img.onerror=()=>no(new Error('Photo illisible.'));img.src=imageUrl});
  const canvas=document.createElement('canvas');canvas.width=360;canvas.height=640;
  const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Photo illisible.');
  const scale=Math.max(360/img.width,640/img.height),w=img.width*scale,h=img.height*scale;
  const paint=()=>{ctx.fillStyle='#000';ctx.fillRect(0,0,360,640);ctx.drawImage(img,(360-w)/2,(640-h)/2,w,h)};
  paint();
  music.pause();music.loop=true;music.muted=false;music.volume=1;music.preload='auto';
  try{music.currentTime=0}catch(_){}
  if(music.readyState<2)await new Promise((ok,no)=>{
   const timer=setTimeout(()=>{clean();no(new Error('La mélodie ne se charge pas. Vérifiez la connexion puis réessayez.'))},20000);
   const ready=()=>{clean();ok()},fail=()=>{clean();no(new Error('Impossible de charger la mélodie.'))};
   function clean(){clearTimeout(timer);music.removeEventListener('canplay',ready);music.removeEventListener('error',fail)}
   music.addEventListener('canplay',ready,{once:true});music.addEventListener('error',fail,{once:true});music.load();
  });
  const AudioCtx=window.AudioContext||window.webkitAudioContext;
  if(!AudioCtx)throw new Error('Le navigateur ne prend pas en charge la piste musicale.');
  audioContext=window.__akPhotoAudioContext||(window.__akPhotoAudioContext=new AudioCtx());
  if(audioContext.state==='suspended')await audioContext.resume();
  audioDestination=audioContext.createMediaStreamDestination();
  audioSource=music.__akPhotoAudioSource;
  if(!audioSource){audioSource=audioContext.createMediaElementSource(music);music.__akPhotoAudioSource=audioSource}
  audioSource.connect(audioDestination);
  audioSource.connect(audioContext.destination);
  canvasStream=canvas.captureStream(2);
  const videoTracks=canvasStream.getVideoTracks().filter(t=>t.readyState==='live'&&t.enabled);
  const audioTracks=audioDestination.stream.getAudioTracks().filter(t=>t.readyState==='live'&&t.enabled);
  if(!videoTracks.length)throw new Error('Le téléphone ne fournit pas de piste vidéo. Rechargez l’application.');
  if(!audioTracks.length)throw new Error('La piste musicale ne démarre pas. Rechargez l’application.');
  stream=new MediaStream([...videoTracks,...audioTracks]);
  const mime=['video/mp4;codecs=avc1.42E01E,mp4a.40.2','video/mp4;codecs=avc1.4D401F,mp4a.40.2','video/mp4;codecs=avc1.64001F,mp4a.40.2','video/webm;codecs=vp8,opus','video/webm'].find(t=>MediaRecorder.isTypeSupported(t));
  if(!mime)throw new Error('Format vidéo non pris en charge sur ce téléphone.');
  const recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:180000,audioBitsPerSecond:64000});
  const chunks=[];
  say('Création de votre vidéo avec musique (40 secondes)…');
  const blob=await new Promise((resolve,reject)=>{
   let done=false;
   const finish=err=>{if(done)return;done=true;clearTimeout(recordTimer);err?reject(err):resolve(new Blob(chunks,{type:mime}))};
   recorder.ondataavailable=e=>{if(e.data&&e.data.size)chunks.push(e.data)};
   recorder.onerror=()=>finish(new Error('Le téléphone a interrompu la création. Fermez les autres applications puis réessayez.'));
   recorder.onstop=()=>finish();
   try{
    recorder.start(1000);
    paintTimer=setInterval(paint,500);
    music.currentTime=0;
    music.play().then(()=>{
     recordTimer=setTimeout(()=>{
      try{
       paint();
       if(recorder.state!=='inactive'){try{recorder.requestData()}catch(_){}recorder.stop()}
      }catch(_){finish(new Error('Impossible de finaliser la vidéo.'))}
     },40000);
    }).catch(()=>{try{if(recorder.state!=='inactive')recorder.stop()}catch(_){}finish(new Error('La mélodie ne démarre pas. Touchez à nouveau pour réessayer.'))});
   }catch(e){finish(new Error('Impossible de démarrer la création vidéo.'))}
  });
  if(!blob||blob.size<3000)throw new Error('Le téléphone n’a produit aucun fichier vidéo exploitable. Essayez encore une fois après avoir fermé les autres applications.');
  if(!blob.type.includes('webm')&&!blob.type.includes('mp4'))throw new Error('Le format vidéo généré n’est pas reconnu. Réessayez.');
  const photoOutputMime=mime.split(';')[0],photoOutputExt=photoOutputMime==='video/mp4'?'mp4':'webm';
  selectedVideoFile=new File([blob],'albertka-photo-'+Date.now()+'.'+photoOutputExt,{type:photoOutputMime,lastModified:Date.now()});
  selectedVideoFile.__akH264Mp4=mime.includes('avc1')&&mime.includes('mp4a');
  videoDuration=40;celebrationPhotoReady=true;
  $('durationText').textContent='00:40';$('durationBox').classList.remove('hidden');
  say('Votre vidéo photo-musique de 40 secondes est prête.');
  action.classList.remove('hidden');action.disabled=false;choose.textContent='Changer la photo';
 }finally{
  if(recordTimer)clearTimeout(recordTimer);
  if(paintTimer)clearInterval(paintTimer);
  if(stream)stream.getTracks().forEach(t=>t.stop());
  if(canvasStream)canvasStream.getTracks().forEach(t=>t.stop());
  if(audioDestination&&audioSource){try{audioSource.disconnect(audioDestination)}catch(_){}}
  music.pause();try{music.currentTime=0}catch(_){}music.loop=true;
  URL.revokeObjectURL(imageUrl);
 }
}
window.submitPhotoWithMusic=window.submitCelebrationPhoto;
async function handleCelebrationPhotoFile(photo){
 if(!photo)return;
 celebrationPhotoReady=false;selectedVideoFile=null;$('submitPhotoBtn').classList.add('hidden');
 $('choosePhotoBtn').disabled=true;$('choosePhotoBtn').textContent='Préparation…';
 try{
  if(photo.size>12*1024*1024)throw new Error('La photo doit faire 12 Mo maximum.');
  if($('photoAudioMode')?.value==='simple'){
   if(!['image/jpeg','image/png','image/webp'].includes(photo.type))throw new Error('Format photo non accepté. Utilisez JPG, PNG ou WebP.');
   selectedVideoFile=photo;videoDuration=0;celebrationPhotoReady=true;
   $('photoReadyMsg').textContent='Photo simple prête. Elle sera publiée sans musique.';$('photoReadyMsg').classList.remove('hidden','error');
   $('submitPhotoBtn').textContent='📷 Publier ma photo simple';$('submitPhotoBtn').classList.remove('hidden');
  }else{
   await makeCelebrationPhotoVideo(photo);
   $('submitPhotoBtn').textContent='♫ Soumettre ma photo avec la musique';
  }
 }catch(error){showMsg('submitMsg',error.message||'Impossible de préparer la photo.',true);$('photoReadyMsg').textContent=error.message||'Erreur de préparation.';$('photoReadyMsg').classList.remove('hidden');$('photoReadyMsg').classList.add('error')}
 finally{$('choosePhotoBtn').disabled=false;if(!celebrationPhotoReady)$('choosePhotoBtn').textContent='🖼️ Réessayer avec une photo'}
}
$("photoMusicTrack")?.addEventListener("change",e=>{if($("photoAudioMode")?.value==="music")window.setBirthdayTrack?.(Number(e.target.value))});
['celebrationPhotoFile','photoCameraRearFile','photoCameraFrontFile'].forEach(id=>$(id)?.addEventListener('change',e=>handleCelebrationPhotoFile(e.target.files?.[0])));
window.choosePhotoCamera=function(mode){const input=$(mode==='user'?'photoCameraFrontFile':'photoCameraRearFile');if(input){input.value='';input.click()}};
let phoneCameraStream=null,phoneMediaRecorder=null,phoneCameraChunks=[],phoneCameraStartedAt=0,phoneCameraClock=null,phoneCameraLimit=null;
let phoneCameraAudioContext=null,phoneCameraAudioDestination=null,phoneCameraMusicSource=null;
async function openPhoneCamera(mode){
 const panel=$('phoneCameraPanel'),preview=$('phoneCameraPreview'),status=$('phoneCameraStatus');
 if(!panel||!preview)return;
 if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){
  const fallback=$(mode==='user'?'cameraSelfieFile':'cameraRearFile');
  if(fallback){fallback.value='';fallback.click()}else showMsg('submitMsg','La caméra de ce navigateur n’est pas disponible.',true);
  return;
 }
 closePhoneCamera(false);
 try{
  if(!window.isSecureContext)throw new Error('La caméra nécessite HTTPS. Ouvrez l’application avec son lien GitHub Pages.');
  status.textContent='Demande d’autorisation de la caméra et du microphone…';panel.classList.remove('hidden');
  phoneCameraStream=await navigator.mediaDevices.getUserMedia({audio:true,video:{facingMode:{ideal:mode},width:{ideal:1280},height:{ideal:720}}});
  preview.srcObject=phoneCameraStream;await preview.play();
  const actual=phoneCameraStream.getVideoTracks()[0]?.getSettings?.().facingMode;
  status.textContent=(actual==='user'?'Caméra avant activée':actual==='environment'?'Caméra arrière activée':'Caméra activée')+' · Prêt à filmer';
  $('startCameraRecord').classList.remove('hidden');$('stopCameraRecord').classList.add('hidden');
 }catch(e){
  closePhoneCamera(true);
  const message=e.name==='NotAllowedError'?'Autorisez Chrome à utiliser la caméra et le microphone dans les paramètres du téléphone.':e.name==='NotFoundError'?'Aucune caméra compatible n’a été détectée.':e.name==='NotReadableError'?'La caméra est déjà utilisée par une autre application. Fermez-la puis réessayez.':e.message||'Impossible d’ouvrir la caméra.';
  showMsg('submitMsg',message,true);
 }
}
async function startCameraRecording(){
 if(!phoneCameraStream)return showMsg('submitMsg','Ouvrez d’abord la caméra.',true);
 try{
  let recordStream=phoneCameraStream;
  if($('cameraAudioMode')?.value==='music'){
   const music=window.birthdayAudio;
   const AudioCtx=window.AudioContext||window.webkitAudioContext;
   if(!music||!AudioCtx)throw new Error('La mélodie ALBERT-KA est indisponible sur ce téléphone.');
   // Réutiliser le MediaElementSource déjà créé pour cette piste audio.
   // Un élément HTMLMediaElement ne peut être attaché qu'une seule fois.
   phoneCameraAudioContext=music.__akPhotoAudioContext||window.__akPhotoAudioContext||window.__akCameraAudioContext;
   if(!phoneCameraAudioContext){
    phoneCameraAudioContext=new AudioCtx();
    window.__akPhotoAudioContext=phoneCameraAudioContext;
   }
   window.__akPhotoAudioContext=phoneCameraAudioContext;
   music.__akPhotoAudioContext=phoneCameraAudioContext;
   if(phoneCameraAudioContext.state==='suspended')await phoneCameraAudioContext.resume();
   phoneCameraAudioDestination=phoneCameraAudioContext.createMediaStreamDestination();
   phoneCameraMusicSource=music.__akPhotoAudioSource||music.__akCameraAudioSource;
   if(!phoneCameraMusicSource){
    phoneCameraMusicSource=phoneCameraAudioContext.createMediaElementSource(music);
    music.__akPhotoAudioSource=phoneCameraMusicSource;
   }
   music.__akCameraAudioSource=phoneCameraMusicSource;
   phoneCameraMusicSource.connect(phoneCameraAudioDestination);
   phoneCameraMusicSource.connect(phoneCameraAudioContext.destination);
   music.pause();music.currentTime=0;music.loop=true;music.volume=1;
   await music.play();
   recordStream=new MediaStream([...phoneCameraStream.getVideoTracks(),...phoneCameraAudioDestination.stream.getAudioTracks()]);
  }
  const types=['video/mp4;codecs=avc1.42E01E,mp4a.40.2','video/mp4;codecs=avc1.4D401F,mp4a.40.2','video/mp4;codecs=avc1.64001F,mp4a.40.2','video/webm;codecs=vp8,opus','video/webm;codecs=vp9,opus','video/webm'];
  const mime=types.find(t=>MediaRecorder.isTypeSupported?.(t));
  phoneMediaRecorder=mime?new MediaRecorder(recordStream,{mimeType:mime}):new MediaRecorder(recordStream);
  phoneCameraChunks=[];phoneCameraStartedAt=Date.now();
  phoneMediaRecorder.ondataavailable=e=>{if(e.data&&e.data.size)phoneCameraChunks.push(e.data)};
  phoneMediaRecorder.onerror=()=>{showMsg('submitMsg','Erreur pendant l’enregistrement de la caméra.',true);closePhoneCamera(true)};
  phoneMediaRecorder.onstop=()=>{
   const type=phoneMediaRecorder?.mimeType||phoneCameraChunks[0]?.type||'video/webm';
   const blob=new Blob(phoneCameraChunks,{type}),ext=type.includes('mp4')?'mp4':'webm';
   if(!blob.size){showMsg('submitMsg','La vidéo enregistrée est vide. Réessayez.',true);closePhoneCamera(true);return}
   selectedVideoFile=new File([blob],'albert-ka-camera-'+Date.now()+'.'+ext,{type,lastModified:Date.now()});
   selectedVideoFile.__akH264Mp4=type.includes('avc1')&&type.includes('mp4a');
   selectedVideoFile.__akDurationSeconds=Math.max(1,Math.min(180,(Date.now()-phoneCameraStartedAt)/1000));
   if(phoneCameraAudioDestination){if(phoneCameraMusicSource){try{phoneCameraMusicSource.disconnect(phoneCameraAudioDestination)}catch(_){}}phoneCameraAudioDestination.stream.getTracks().forEach(t=>t.stop());phoneCameraAudioDestination=null}
   if(window.birthdayAudio){window.birthdayAudio.pause();try{window.birthdayAudio.currentTime=0}catch(_){}}
   closePhoneCamera(true);validateSelectedVideo();
  };
  phoneMediaRecorder.start(300);
  $('startCameraRecord').classList.add('hidden');$('stopCameraRecord').classList.remove('hidden');
  $('phoneCameraStatus').textContent='🔴 Enregistrement en cours · 00:00';
  if(phoneCameraClock)clearInterval(phoneCameraClock);
  phoneCameraClock=setInterval(()=>{
   const elapsed=Math.floor((Date.now()-phoneCameraStartedAt)/1000),m=String(Math.floor(elapsed/60)).padStart(2,'0'),sec=String(elapsed%60).padStart(2,'0');
   $('phoneCameraStatus').textContent='🔴 Enregistrement en cours · '+m+':'+sec;
   if(elapsed>=180)stopCameraRecording();
  },500);
  phoneCameraLimit=setTimeout(()=>stopCameraRecording(),180000);
 }catch(e){console.warn('Démarrage caméra ALBERT-KA impossible',e);closePhoneCamera(true);showMsg('submitMsg','Impossible de démarrer l’enregistrement : '+(e.message||'erreur caméra')+'. Vérifiez les autorisations et réessayez.',true)}
}
function stopCameraRecording(){
 if(phoneCameraClock){clearInterval(phoneCameraClock);phoneCameraClock=null}
 if(phoneCameraLimit){clearTimeout(phoneCameraLimit);phoneCameraLimit=null}
 if(phoneMediaRecorder&&phoneMediaRecorder.state!=='inactive')phoneMediaRecorder.stop();
}
function closePhoneCamera(hide=true){
 if(phoneCameraClock){clearInterval(phoneCameraClock);phoneCameraClock=null}
 if(phoneCameraLimit){clearTimeout(phoneCameraLimit);phoneCameraLimit=null}
 if(phoneCameraStream){phoneCameraStream.getTracks().forEach(track=>track.stop());phoneCameraStream=null}
 if(phoneCameraAudioDestination){phoneCameraAudioDestination.stream.getTracks().forEach(track=>track.stop());phoneCameraAudioDestination=null}
 if(window.birthdayAudio&&$('cameraAudioMode')?.value==='music'){window.birthdayAudio.pause();try{window.birthdayAudio.currentTime=0}catch(_){}}
 const preview=$('phoneCameraPreview');if(preview)preview.srcObject=null;
 const panel=$('phoneCameraPanel');if(panel&&hide)panel.classList.add('hidden');
 if($('startCameraRecord'))$('startCameraRecord').classList.remove('hidden');
 if($('stopCameraRecord'))$('stopCameraRecord').classList.add('hidden');
}
window.openPhoneCamera=openPhoneCamera;window.startCameraRecording=startCameraRecording;window.stopCameraRecording=stopCameraRecording;window.closePhoneCamera=closePhoneCamera;
let videoPreparationBusy=false;
async function transcodeVideoForLimits(file,duration,onProgress){
 const MAX_BYTES=30*1024*1024,MAX_SECONDS=180;
 const targetSeconds=Math.min(MAX_SECONDS,duration);
 if(!window.MediaRecorder||!HTMLCanvasElement.prototype.captureStream)throw new Error('Ce navigateur ne peut pas adapter automatiquement cette vidéo. Essayez une vidéo de 3 minutes maximum et 30 Mo maximum.');
 const url=URL.createObjectURL(file),video=document.createElement('video');
 video.preload='auto';video.playsInline=true;video.setAttribute('playsinline','');video.muted=false;video.volume=1;
 let canvasStream=null,sourceStream=null,combined=null,drawTimer=null,stopTimer=null;
 try{
  await new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>reject(new Error('La vidéo met trop de temps à se préparer. Réessayez avec une vidéo plus légère.')),30000);
   video.onloadedmetadata=()=>{clearTimeout(timer);resolve()};
   video.onerror=()=>{clearTimeout(timer);reject(new Error('Le format de cette vidéo ne peut pas être lu pour sa préparation automatique.'))};
   video.src=url;video.load();
  });
  if(!Number.isFinite(video.duration)||video.duration<=0)throw new Error('La durée de cette vidéo ne peut pas être déterminée.');
  const ratio=Math.min(1,854/Math.max(video.videoWidth||640,video.videoHeight||360));
  const width=Math.max(2,Math.floor((video.videoWidth||640)*ratio/2)*2),height=Math.max(2,Math.floor((video.videoHeight||360)*ratio/2)*2);
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d',{alpha:false});if(!ctx)throw new Error('Préparation vidéo indisponible sur ce téléphone.');
  const paint=()=>{ctx.fillStyle='#000';ctx.fillRect(0,0,width,height);const scale=Math.min(width/(video.videoWidth||width),height/(video.videoHeight||height)),w=(video.videoWidth||width)*scale,h=(video.videoHeight||height)*scale;ctx.drawImage(video,(width-w)/2,(height-h)/2,w,h)};
  canvasStream=canvas.captureStream(15);
  sourceStream=video.captureStream?video.captureStream():(video.mozCaptureStream?video.mozCaptureStream():null);
  if(!sourceStream)throw new Error('Le navigateur ne permet pas de conserver le son de cette vidéo pendant son adaptation.');
  const tracks=[...canvasStream.getVideoTracks(),...sourceStream.getAudioTracks()];
  if(!tracks.some(t=>t.kind==='video'))throw new Error('Piste vidéo indisponible.');
  combined=new MediaStream(tracks);
  const mime=['video/mp4;codecs=avc1.42E01E,mp4a.40.2','video/mp4;codecs=avc1.4D401F,mp4a.40.2','video/mp4;codecs=avc1.64001F,mp4a.40.2','video/webm;codecs=vp8,opus','video/webm'].find(t=>MediaRecorder.isTypeSupported(t));
  if(!mime)throw new Error('Format de compression non pris en charge par ce téléphone.');
  const recorder=new MediaRecorder(combined,{mimeType:mime,videoBitsPerSecond:1100000,audioBitsPerSecond:160000});
  const chunks=[];let actualDuration=0;
  const blob=await new Promise((resolve,reject)=>{
   let finished=false;
   const finish=error=>{if(finished)return;finished=true;if(drawTimer)clearInterval(drawTimer);if(stopTimer)clearTimeout(stopTimer);try{if(recorder.state!=='inactive')recorder.stop()}catch(_){}if(error)reject(error)};
   recorder.ondataavailable=e=>{if(e.data?.size)chunks.push(e.data)};
   recorder.onerror=()=>finish(new Error('Erreur pendant la préparation automatique de la vidéo.'));
   recorder.onstop=()=>{if(finished&&chunks.length===0)return;actualDuration=Math.min(targetSeconds,Math.max(1,video.currentTime||targetSeconds));resolve(new Blob(chunks,{type:mime}))};
   try{
    paint();recorder.start(1000);drawTimer=setInterval(()=>{if(video.readyState>=2)paint();onProgress?.(Math.min(targetSeconds,video.currentTime||0),targetSeconds)},66);
    stopTimer=setTimeout(()=>{try{video.pause();if(recorder.state!=='inactive')recorder.stop()}catch(_){}},targetSeconds*1000+2500);
    video.currentTime=0;video.play().catch(()=>finish(new Error('Lecture automatique impossible pendant la préparation. Réessayez en choisissant la vidéo à nouveau.')));
    video.ontimeupdate=()=>{if(video.currentTime>=targetSeconds){video.pause();if(recorder.state!=='inactive')recorder.stop()}};
    video.onended=()=>{if(recorder.state!=='inactive')recorder.stop()};
   }catch(error){finish(error)}
  });
  if(!blob||blob.size<3000)throw new Error('La vidéo adaptée est vide. Réessayez avec un autre fichier.');
  if(blob.size>MAX_BYTES)throw new Error('La vidéo reste trop volumineuse après adaptation automatique. Essayez un fichier source moins lourd.');
  const outputMime=mime.split(';')[0],outputExt=outputMime==='video/mp4'?'mp4':'webm';
  const output=new File([blob],(file.name||'albertka-video').replace(/\.[^.]+$/,'')+'-albertka.'+outputExt,{type:outputMime,lastModified:Date.now()});
  output.__akH264Mp4=mime.includes('avc1')&&mime.includes('mp4a');
  output.__akDurationSeconds=Math.min(MAX_SECONDS,actualDuration);
  return output;
 }finally{
  if(drawTimer)clearInterval(drawTimer);if(stopTimer)clearTimeout(stopTimer);
  if(combined)combined.getTracks().forEach(t=>t.stop());
  if(canvasStream)canvasStream.getTracks().forEach(t=>t.stop());
  if(sourceStream)sourceStream.getTracks().forEach(t=>t.stop());
  video.pause();video.removeAttribute('src');video.load();URL.revokeObjectURL(url);
 }
}
async function validateSelectedVideo(){
 const f=selectedVideoFile;videoDuration=0;$('durationBox').classList.add('hidden');if(!f||videoPreparationBusy)return;
 const mimeType=(f.type||'').toLowerCase().split(';')[0].trim();
 if(mimeType&&!['video/mp4','video/webm','video/quicktime','video/x-m4v','video/3gpp'].includes(mimeType)){showMsg('submitMsg','Format non accepté. Utilisez MP4, WebM ou MOV.',true);selectedVideoFile=null;return}
 const url=URL.createObjectURL(f),v=document.createElement('video');v.preload='metadata';
 v.onloadedmetadata=async()=>{
  URL.revokeObjectURL(url);let duration=v.duration;
  if((!Number.isFinite(duration)||duration<=0)&&Number.isFinite(f.__akDurationSeconds)&&f.__akDurationSeconds>0)duration=f.__akDurationSeconds;
  if(!Number.isFinite(duration)||duration<=0){showMsg('submitMsg','Impossible de lire la durée de cette vidéo. Choisissez un autre fichier.',true);selectedVideoFile=null;return}
  // Garder le fichier original et sa piste audio intacte lorsqu'il respecte déjà les limites.
  // Le réencodage est réservé aux vidéos trop longues ou trop volumineuses.
  const needsAdaptation=duration>180||f.size>30*1024*1024;
  if(!needsAdaptation){videoDuration=duration;$('durationText').textContent=durationLabel(videoDuration);$('durationBox').classList.remove('hidden');showMsg('submitMsg','Vidéo originale conservée : '+durationLabel(videoDuration)+' · '+(f.size/1024/1024).toFixed(1)+' Mo. Son original préservé.');return}
  videoPreparationBusy=true;
  const originalName=f.name;
  showMsg('submitMsg','Adaptation automatique en cours : limite de 3 minutes et 30 Mo. Ne fermez pas cette page.');
  try{
   const adapted=await transcodeVideoForLimits(f,duration,(current,total)=>{const percent=Math.min(99,Math.floor(current/Math.max(1,total)*100));$('submitMsg').textContent='Adaptation automatique de la vidéo… '+durationLabel(current)+' / '+durationLabel(total)});
   if(selectedVideoFile!==f)return;
   selectedVideoFile=adapted;videoDuration=adapted.__akDurationSeconds||Math.min(180,duration);
   $('durationText').textContent=durationLabel(videoDuration);$('durationBox').classList.remove('hidden');
   showMsg('submitMsg','Vidéo coupée depuis le début et optimisée : '+durationLabel(videoDuration)+' · '+(adapted.size/1024/1024).toFixed(1)+' Mo. Son original conservé sans ajout de musique ALBERT-KA.');
  }catch(error){if(selectedVideoFile===f){selectedVideoFile=null;videoDuration=0;showMsg('submitMsg','Préparation automatique impossible : '+(error.message||'erreur vidéo')+' Choisissez un autre fichier.',true)}}
  finally{videoPreparationBusy=false}
 };
 v.onerror=()=>{URL.revokeObjectURL(url);showMsg('submitMsg','Impossible de lire cette vidéo. Essayez un fichier MP4.',true);selectedVideoFile=null};
 v.src=url;
}
['videoFile','cameraCaptureFile','cameraRearFile','cameraSelfieFile'].forEach(id=>$(id).addEventListener('change',()=>{const f=$(id).files?.[0];if(!f)return;selectedVideoFile=f;openVideoSubmitForm();validateSelectedVideo()}));
function showSubmitToast(message,isError=false){
 let toast=$('submitToast');
 if(!toast){toast=document.createElement('div');toast.id='submitToast';toast.setAttribute('role','status');toast.setAttribute('aria-live','polite');toast.style.cssText='position:fixed;left:16px;right:16px;bottom:88px;z-index:2000;max-width:520px;margin:auto;padding:14px 18px;border-radius:14px;text-align:center;font-weight:800;box-shadow:0 8px 30px #000b;transition:opacity .2s;background:#153d31;color:#d7ffeb;border:1px solid #58c99b';document.body.appendChild(toast)}
 toast.textContent=message;toast.style.background=isError?'#57232c':'#153d31';toast.style.color=isError?'#ffe1e5':'#d7ffeb';toast.style.borderColor=isError?'#ff8794':'#58c99b';toast.style.opacity='1';
 if(window.submitToastTimer)clearTimeout(window.submitToastTimer);
 window.submitToastTimer=setTimeout(()=>{toast.style.opacity='0';setTimeout(()=>toast.remove(),250)},isError?4500:2000);
}

async function loadTusClient(){
 if(window.tus&&typeof window.tus.Upload==='function')return window.tus;
 if(window.__akTusReady){
  try{await Promise.race([window.__akTusReady,new Promise(resolve=>setTimeout(()=>resolve(null),12000))])}catch(_){}
 }
 if(window.tus&&typeof window.tus.Upload==='function')return window.tus;
 throw new Error('Module de transfert local indisponible. Vérifiez la connexion puis réessayez.');
}
let akUploadTargetPercent=0,akUploadDisplayedPercent=0,akUploadProgressTimer=null;
function setAkUploadProgress(percent,state='uploading',message='Téléversement en cours'){
 const box=$('akUploadStatus');if(!box)return;
 const value=$('akUploadPercent');
 const pct=Math.max(0,Math.min(100,Math.round(Number(percent)||0)));
 if(state==='uploading'){
  akUploadTargetPercent=Math.max(akUploadTargetPercent,pct);
  if(!akUploadProgressTimer){
   akUploadProgressTimer=setInterval(()=>{
    if(akUploadDisplayedPercent<akUploadTargetPercent)akUploadDisplayedPercent++;
    const shown=Math.min(99,akUploadDisplayedPercent);
    box.style.setProperty('--ak-upload-angle',(shown*3.6)+'deg');
    if(value)value.textContent=shown+'%';
    if(akUploadDisplayedPercent>=akUploadTargetPercent){clearInterval(akUploadProgressTimer);akUploadProgressTimer=null}
   },65);
  }
 }else{
  if(akUploadProgressTimer){clearInterval(akUploadProgressTimer);akUploadProgressTimer=null}
  akUploadTargetPercent=pct;akUploadDisplayedPercent=pct;
 }
 box.classList.remove('hidden','is-error','is-done');
 box.classList.toggle('is-error',state==='error');box.classList.toggle('is-done',state==='done');
 const shownPercent=state==='uploading'?Math.min(99,akUploadDisplayedPercent):pct;
 box.style.setProperty('--ak-upload-angle',(shownPercent*3.6)+'deg');
 if(value)value.textContent=state==='done'?'✓':(state==='error'?'!':shownPercent+'%');
 box.title=message;
 box.setAttribute('aria-label',message+' · '+pct+' pour cent');
 box.onclick=()=>showSubmitToast(box.title||message,box.classList.contains('is-error'));
}
function hideAkUploadProgress(delay=2200){
 const box=$('akUploadStatus');if(!box)return;
 if(window.akUploadHideTimer)clearTimeout(window.akUploadHideTimer);
 window.akUploadHideTimer=setTimeout(()=>box.classList.add('hidden'),delay);
}
function akTusHttpStatus(error){
 try{return Number(error?.originalResponse?.getStatus?.()||error?.originalResponse?.status||error?.status||error?.context?.status||0)}catch(_){return 0}
}
function akTusPermanentError(error){
 const status=akTusHttpStatus(error);
 return [400,401,403,404,409,413,415,422].includes(status);
}
function akReadableUploadError(error){
 const status=akTusHttpStatus(error);
 if(status===401||status===403)return 'Accès refusé par le serveur. La session a peut-être expiré : rechargez ALBERT-KA et reconnectez votre profil.';
 if(status===413)return 'Le fichier dépasse la taille autorisée par le serveur. Choisissez une vidéo plus légère.';
 if(status===404)return 'Le service de téléversement est introuvable. Réessayez plus tard ou contactez le service client.';
 if(status===409)return 'Le serveur a détecté un conflit avec ce fichier. Relancez la publication depuis le formulaire.';
 if(status>=500)return 'Le serveur de stockage rencontre une panne temporaire. La reprise automatique va continuer.';
 const message=String(error?.message||error||'Erreur inconnue');
 if(/network|offline|failed to fetch|connection|timeout|xhr/i.test(message))return 'Connexion Internet interrompue. ALBERT-KA va reprendre le transfert au dernier octet envoyé.';
 return message;
}
function akNormalizeMediaMime(file){
 const supplied=String(file?.type||'').split(';')[0].trim().toLowerCase();
 if(supplied&&supplied!=='application/octet-stream')return supplied;
 const ext=String(file?.name||'').toLowerCase().split('.').pop();
 const map={mp4:'video/mp4',webm:'video/webm',mov:'video/quicktime',m4v:'video/x-m4v','3gp':'video/3gpp',jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp'};
 return map[ext]||supplied;
}
function akRecordPublicationEvent(payload){
 try{
  if(!payload?.submission_id)return;
  db.functions.invoke('albertka-creator-space',{body:{action:'record_publication_event',...payload}}).then(({error,data})=>{
   if(error||data?.error)console.warn('Suivi technique publication indisponible:',data?.error||error?.message||'');
  }).catch(error=>console.warn('Suivi technique publication indisponible:',error?.message||error));
 }catch(error){console.warn('Suivi technique publication indisponible:',error?.message||error)}
}
async function uploadVideoReliably(file,filePath){
 if(!(file instanceof Blob))throw new Error('Le fichier sélectionné n’est pas reconnu. Choisissez à nouveau la vidéo ou la photo.');
 const {data:{session},error:sessionError}=await db.auth.getSession();
 if(sessionError||!session?.access_token)throw new Error('Session visiteur expirée. Rechargez l’application puis réessayez.');
 const normalizedMime=akNormalizeMediaMime(file)||'application/octet-stream';
 const uploadFile=new File([file],file.name||('albertka-'+Date.now()),{type:normalizedMime,lastModified:file.lastModified||Date.now()});
 const kind=normalizedMime.startsWith('image/')?'photo':'vidéo';
 const totalMb=(file.size/1024/1024).toFixed(1);
 const endpoint='https://gvuvtsbnxoqmbvjpfrjo.storage.supabase.co/storage/v1/upload/resumable';
 const headers={Authorization:'Bearer '+session.access_token,apikey:SUPABASE_KEY};
 let attempt=0,lastPercent=0;
 akUploadTargetPercent=0;akUploadDisplayedPercent=0;
 setAkUploadProgress(0,'uploading','Préparation du transfert sécurisé de la '+kind);
 while(true){
  try{
   const tus=await loadTusClient();
   await new Promise(async(resolve,reject)=>{
    try{
     const upload=new tus.Upload(uploadFile,{
      endpoint,
      headers,
      metadata:{
       bucketName:'albertka-videos',
       objectName:filePath,
       contentType:normalizedMime,
       cacheControl:'3600'
      },
      chunkSize:6*1024*1024,
      retryDelays:[0,3000,5000,10000,20000],
      uploadDataDuringCreation:true,
      storeFingerprintForResuming:true,
      removeFingerprintOnSuccess:true,
      onProgress:(bytesUploaded,bytesTotal)=>{
       lastPercent=Math.min(99,Math.floor(bytesUploaded/Math.max(1,bytesTotal)*100));
       const sentMb=(bytesUploaded/1024/1024).toFixed(1);
       setAkUploadProgress(lastPercent,'uploading','Téléversement de la '+kind+' · '+sentMb+'/'+totalMb+' Mo');
       const btn=$('submitBtn');if(btn)btn.textContent='Envoi '+lastPercent+' %';
      },
      onError:reject,
      onSuccess:resolve
     });
     const previous=await upload.findPreviousUploads();
     if(previous&&previous.length)upload.resumeFromPreviousUpload(previous[0]);
     upload.start();
    }catch(error){reject(error)}
   });
   setAkUploadProgress(100,'done','Transfert du fichier terminé avec succès · enregistrement de la publication en cours');
   return {path:filePath};
  }catch(error){
   const status=akTusHttpStatus(error);
   if([400,401,403,404,409,413,415,422].includes(status)){
    const detail=akReadableUploadError(error);
    setAkUploadProgress(lastPercent,'error',detail);
    throw new Error(detail);
   }
   attempt++;
   if(attempt>=8){
    const detail=akReadableUploadError(error);
    setAkUploadProgress(lastPercent,'error','Connexion instable : transfert interrompu après plusieurs tentatives. Votre fichier local n’a pas été supprimé.');
    throw new Error('La connexion reste instable après 8 tentatives. Gardez votre fichier et réessayez lorsque le réseau sera meilleur. Détail technique : '+detail);
   }
   const delay=Math.min(30000,Math.max(3000,attempt*3000));
   const detail=akReadableUploadError(error);
   setAkUploadProgress(lastPercent,'uploading',detail+' · reprise '+attempt+'/7 dans '+Math.ceil(delay/1000)+' s');
   showSubmitToast('Connexion interrompue. ALBERT-KA reprend automatiquement le transfert ('+attempt+'/7).',true);
   await new Promise(resolve=>setTimeout(resolve,delay));
  }
 }
}

async function createAndUploadVideoThumbnail(file,videoId){
 if(!file||!String(file.type||'').toLowerCase().startsWith('video/'))return null;
 let objectUrl=null,video=null;
 try{
  objectUrl=URL.createObjectURL(file);
  video=document.createElement('video');
  video.muted=true;video.playsInline=true;video.preload='metadata';video.src=objectUrl;
  await new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>reject(new Error('thumbnail metadata timeout')),9000);
   const done=fn=>{clearTimeout(timer);video.removeEventListener('loadedmetadata',ready);video.removeEventListener('error',fail);fn()};
   const ready=()=>done(resolve),fail=()=>done(()=>reject(new Error('thumbnail video unreadable')));
   video.addEventListener('loadedmetadata',ready,{once:true});video.addEventListener('error',fail,{once:true});
   try{video.load()}catch(e){done(()=>reject(e))}
  });
  if(!Number.isFinite(video.videoWidth)||!video.videoWidth||!Number.isFinite(video.videoHeight)||!video.videoHeight)return null;
  const targetTime=Math.min(1.2,Math.max(0,Number(video.duration||0)*0.12));
  if(targetTime>0.05){
   await new Promise((resolve,reject)=>{
    const timer=setTimeout(resolve,4500);
    const done=()=>{clearTimeout(timer);video.removeEventListener('seeked',done);resolve()};
    video.addEventListener('seeked',done,{once:true});
    try{video.currentTime=targetTime}catch(_){done()}
   });
  }
  const canvas=document.createElement('canvas');canvas.width=360;canvas.height=640;
  const ctx=canvas.getContext('2d');if(!ctx)return null;
  const scale=Math.max(canvas.width/video.videoWidth,canvas.height/video.videoHeight);
  const w=video.videoWidth*scale,h=video.videoHeight*scale;
  ctx.fillStyle='#000';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(video,(canvas.width-w)/2,(canvas.height-h)/2,w,h);
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',0.70));
  if(!blob||blob.size<1200||blob.size>350000)return null;
  const path='visiteurs/'+videoId+'/miniature.jpg';
  const {error}=await db.storage.from('albertka-videos').upload(path,blob,{upsert:false,contentType:'image/jpeg',cacheControl:'3600'});
  if(error){console.warn('Miniature ALBERT-KA non enregistrée :',error.message);return null}
  return path;
 }catch(error){console.warn('Création de miniature différée :',error?.message||error);return null}
 finally{
  try{if(video){video.pause();video.removeAttribute('src');video.load()}}catch(_){}
  if(objectUrl)URL.revokeObjectURL(objectUrl);
 }
}

async function invokePublicationReliably(payload){
 // Les appels répétés réutilisent le même video_id : le serveur vérifie d'abord
 // si cette publication existe déjà, ce qui évite les doublons après une réponse perdue.
 let attempt=0;
 while(true){
  let result;
  try{
   let timeoutId;
   result=await Promise.race([
    db.functions.invoke('albertka-creator-space',{body:payload}),
    new Promise((_,reject)=>{timeoutId=setTimeout(()=>{const timeoutError=new Error('Le serveur met trop de temps à confirmer la publication. Nouvelle vérification automatique.');timeoutError.status=0;reject(timeoutError)},25000)})
   ]).finally(()=>clearTimeout(timeoutId));
  }catch(timeoutOrNetworkError){
   result={error:timeoutOrNetworkError,data:{error:timeoutOrNetworkError?.message||'Délai de confirmation dépassé.'}};
  }
  if(!result.error&&!result.data?.error)return result;
  const err=result.error||new Error(result.data?.error||'Erreur de publication');
  const status=Number(err?.context?.status||err?.status||0);
  let serverMessage=result.data?.error||'';
  if(!serverMessage&&err?.context&&typeof err.context.clone==='function'){
   try{const responseBody=await err.context.clone().json();serverMessage=responseBody?.error||responseBody?.message||''}catch(_){}
  }
  const permanent=[400,401,403,404,409,413,415,422];
  if(permanent.includes(status)||(serverMessage&&status>0&&status<400)){
   const fallback=status===403?'Ce profil est bloqué ou la publication n’est pas autorisée.':(err.message||'Le serveur a refusé la publication.');
   throw new Error(serverMessage||fallback);
  }
  // Une erreur 500 peut être transitoire. On la retente seulement deux fois
  // (trois appels au total); 502/503/504, 408 et 429 ont une fenêtre plus large.
  const retryable=[0,408,425,429,500,502,503,504].includes(status);
  const maxRetries=status===500?2:7;
  if(!retryable||attempt>=maxRetries){
   const fallback=status===500
    ?'Le serveur ALBERT-KA rencontre encore une erreur technique (HTTP 500). Votre fichier a été transféré, mais la publication n’est pas confirmée. Gardez le fichier et réessayez plus tard avec le même envoi.'
    :'Le serveur ne confirme pas encore la publication (HTTP '+(status||'réseau')+'). Votre fichier local est conservé.';
   throw new Error(serverMessage||(status===500?fallback:(err.message||fallback)));
  }
  attempt++;
  let retryAfter=0;
  try{retryAfter=Number(err?.context?.headers?.get?.('Retry-After')||0)*1000}catch(_){}
  const wait=Math.min(30000,Math.max(retryAfter,Math.min(30000,Math.max(2500,attempt*3000))));
  const detail=status>=500?'Le serveur ALBERT-KA est momentanément indisponible (HTTP '+status+').':(err.message||'Connexion au serveur interrompue.');
  setAkUploadProgress(100,'done','Fichier transféré à 100 % · confirmation de publication : '+detail+' Nouvelle tentative '+attempt+'/'+maxRetries+' dans '+Math.ceil(wait/1000)+' s.');
  showSubmitToast('Votre fichier est transféré. ALBERT-KA vérifie la publication automatiquement ('+attempt+'/'+maxRetries+').',true);
  await new Promise(resolve=>setTimeout(resolve,wait));
 }
}
function submitVideo(){
 // L’autorisation de diffusion automatique sur Facebook, Instagram et TikTok est obligatoire.
 if(!$('facebookShareConsent')?.checked)return showMsg('submitMsg','Cochez obligatoirement l’autorisation de partage automatique sur Facebook, Instagram et TikTok avant de soumettre.',true);
 const category=$('videoCategory').value;
 if(!['anniversaire','mariage','fete_familiale','fete_scolaire','fete_culturelle','autre_festivite'].includes(category))return showMsg('submitMsg','Cette plateforme accepte uniquement les vidéos de festivités : anniversaires, mariages, fêtes familiales, scolaires, culturelles et autres célébrations.',true);
 const mode=$('submitCard').dataset.creatorMode||'',name=$('payerName').value.trim(),caption=$('videoCaption').value.trim(),file=selectedVideoFile,duration=videoDuration,chosenProfile=window.selectedExistingCreatorProfile||null,newAvatarFile=$('newCreatorAvatarFile')?.files?.[0],isPhotoPublication=$('submitCard').dataset.submissionType==='photo',isSimplePhoto=!!file&&akNormalizeMediaMime(file).startsWith('image/');
 if(!['existing','new'].includes(mode))return showMsg('submitMsg','Choisissez d’abord si vous avez déjà un profil ou si vous voulez en créer un.',true);
 if(mode==='new'&&name.length<2)return showMsg('submitMsg','Pour créer votre profil, indiquez votre nom complet.',true);
 if(mode==='new'&&!newAvatarFile)return showMsg('submitMsg','Ajoutez obligatoirement une photo de profil pour créer votre profil.',true);
 if(mode==='new'&&newAvatarFile&&!['image/jpeg','image/png','image/webp'].includes(newAvatarFile.type))return showMsg('submitMsg','La photo doit être au format JPG, PNG ou WebP.',true);
 if(mode==='existing'&&!chosenProfile)return showMsg('submitMsg','Recherchez puis sélectionnez votre profil par nom.',true);
 if(!caption)return showMsg('submitMsg','Le titre ou la description de la vidéo est obligatoire.',true);
 if(!file||(!duration&&!isSimplePhoto))return showMsg('submitMsg','Choisissez une vidéo ou une photo et attendez sa préparation.',true);
 const selectedMime=akNormalizeMediaMime(file),allowedPhotoMimes=['image/jpeg','image/png','image/webp'],allowedVideoMimes=['video/mp4','video/webm','video/quicktime','video/x-m4v','video/3gpp'];
 if(isSimplePhoto&&!allowedPhotoMimes.includes(selectedMime))return showMsg('submitMsg','Format de photo non accepté. Utilisez JPG, PNG ou WebP.',true);
 if(!isSimplePhoto&&!allowedVideoMimes.includes(selectedMime))return showMsg('submitMsg','Format vidéo non accepté. Utilisez MP4, WebM, MOV, M4V ou 3GP.',true);
 if(file.size>(isSimplePhoto?12:30)*1024*1024)return showMsg('submitMsg',isSimplePhoto?'La photo dépasse 12 Mo.':'La vidéo préparée dépasse encore 30 Mo. Choisissez un autre fichier.',true);
 if(!isSimplePhoto&&duration>180)return showMsg('submitMsg','La vidéo doit être préparée automatiquement avant la publication. Attendez la fin de la préparation.',true);
 const btn=$(isPhotoPublication?'submitPhotoBtn':'submitBtn');
 // Une seule publication active par onglet : son état de progression reste isolé.
 // Les autres visiteurs et les autres navigateurs gardent leurs propres sessions.
 if(window.__akSubmissionInProgress){showSubmitToast('Une publication est déjà en cours dans cet onglet. Elle continue en arrière-plan.',true);return;}
 if(btn.disabled)return;
 window.__akSubmissionInProgress=true;
 btn.disabled=true;btn.textContent='Soumission en cours…';
 // On ferme immédiatement le formulaire : le transfert continue pendant que l’utilisateur retrouve le fil vidéo.
 $('submitCard').classList.add('hidden');document.body.classList.remove('ak-submit-open');$('videoSourceChooser')?.classList.add('hidden');window.stopBirthdayMusic?.();resumeFeedAfterSubmit();
 $('myVideosCard')?.classList.add('hidden');
 showSubmitToast(file.size>6*1024*1024?'Préparation du transfert reprenable…':(isPhotoPublication?'Envoi de votre photo musicale en cours…':'Envoi de votre vidéo en cours…'));
 let transferCompleted=false,activeSubmissionId=null;
 (async()=>{
  try{
   await ensureVisitorSession();
   const {data:{user:creatorUser},error:creatorAuthError}=await db.auth.getUser();
   if(creatorAuthError||!creatorUser)throw creatorAuthError||new Error('Session visiteur introuvable.');
   const videoId=crypto.randomUUID();activeSubmissionId=videoId;
   akRecordPublicationEvent({submission_id:videoId,event_type:'started',media_type:isSimplePhoto?'photo':'video',mime_type:akNormalizeMediaMime(file)||null,file_size_bytes:file.size,duration_seconds:duration||null});
   // Le profil est enregistré avant la publication : la vidéo reçoit directement le bon identifiant créateur.
   let creatorProfile, targetCreatorId;
   if(mode==='new'){
    const avatarPayload=await compressCreatorAvatar(newAvatarFile);
    const registration=await db.functions.invoke('albertka-creator-space',{body:{action:'register_profile',mode,nom_affiche:name,...avatarPayload}});
    if(registration.error)throw new Error(registration.data?.error||registration.error.message||'Impossible d’enregistrer votre profil créateur.');
    if(!registration.data?.owner_id||!registration.data?.profile)throw new Error('Le profil créateur n’a pas pu être confirmé.');
    creatorProfile=registration.data.profile;targetCreatorId=registration.data.owner_id;
    setActiveCreatorProfile({...creatorProfile,id:targetCreatorId},'','name');
   }else{
    if(!chosenProfile?.id)throw new Error('Sélectionnez votre profil avant de publier.');
    creatorProfile=chosenProfile;targetCreatorId=chosenProfile.id;
   }
   const clean=file.name.replace(/[^a-zA-Z0-9._-]/g,'_'),filePath='visiteurs/'+videoId+'/'+Date.now()+'-'+clean;
   const up=await uploadVideoReliably(file,filePath);transferCompleted=true;
   // La miniature est facultative : elle ne doit jamais retarder la confirmation de la publication.
   const miniaturePath=null;
   akRecordPublicationEvent({submission_id:videoId,event_type:'upload_succeeded',media_type:isSimplePhoto?'photo':'video',mime_type:akNormalizeMediaMime(file)||null,file_size_bytes:file.size,duration_seconds:duration||null});
   if(up.error)throw new Error('Échec du transfert vidéo : '+up.error.message);
   const publication=await invokePublicationReliably({action:isSimplePhoto?'publish_photo':'publish_video',mode,video_id:videoId,target_creator_id:targetCreatorId,lookup_method:'name',titre:caption.slice(0,140)||(isSimplePhoto?'Photo de célébration':'Vidéo de festivité'),description:caption||null,fichier_path:filePath,miniature_path:miniaturePath,categorie:category,duree_secondes:duration,facebook_consent:$('facebookShareConsent').checked,social_consent:$('facebookShareConsent').checked});
   if(publication.error)throw new Error(publication.data?.error||publication.error.message||'Publication de la vidéo impossible.');
   if(publication.data?.error||!publication.data?.video?.id||publication.data.video.statut!=='publiee')throw new Error(publication.data?.error||'La vidéo n’a pas été confirmée comme publiée.');
   akRecordPublicationEvent({submission_id:videoId,event_type:'published',media_type:isSimplePhoto?'photo':'video',mime_type:akNormalizeMediaMime(file)||null,file_size_bytes:file.size,duration_seconds:duration||null});
   setAkUploadProgress(100,'done','Publication confirmée · les partages Facebook, Instagram et TikTok continuent en arrière-plan');hideAkUploadProgress(3500);
   $('videoCaption').value='';$('facebookShareConsent').checked=false;$('videoFile').value='';$('cameraCaptureFile').value='';if($('newCreatorAvatarFile'))$('newCreatorAvatarFile').value='';if($('celebrationPhotoFile'))$('celebrationPhotoFile').value='';if($('submitPhotoBtn'))$('submitPhotoBtn').classList.add('hidden');if($('photoReadyMsg'))$('photoReadyMsg').classList.add('hidden');if($('choosePhotoBtn'))$('choosePhotoBtn').textContent='🖼️ Ajouter une photo';celebrationPhotoReady=false;resetCreatorSubmitMode();
   selectedVideoFile=null;videoDuration=0;$('durationBox').classList.add('hidden');
   $('submitMsg').classList.add('hidden');
   if(!isSimplePhoto&&!akLowMemoryDevice()){createAndUploadVideoThumbnail(file,videoId).then(path=>{if(path)return db.functions.invoke('albertka-creator-space',{body:{action:'attach_thumbnail',video_id:videoId,miniature_path:path}})}).then(result=>{if(result?.error||result?.data?.error)console.warn('Miniature différée non associée :',result?.data?.error||result?.error?.message||'')}).catch(error=>console.warn('Miniature différée indisponible :',error?.message||error));}
   // Synchronisation silencieuse : ne jamais vider/recharger le fil ni interrompre le lecteur actif.
   // La nouvelle publication sera ajoutée discrètement par le mécanisme feed_since.
   syncNewPublishedVideosSilently().catch(error=>console.warn('Synchronisation silencieuse après publication :',error));
   showSubmitToast(isSimplePhoto?'Votre photo simple a été publiée avec succès !':isPhotoPublication?'Votre photo avec la musique ALBERT-KA a été publiée avec succès !':'Votre vidéo a été envoyée avec succès !');
   // Garder une action immédiate pour retirer sa publication si l'auteur constate une erreur.
   const publishedToast=$('submitToast'),publishedId=String(publication.data.video.id);
   if(publishedToast){
    if(window.submitToastTimer)clearTimeout(window.submitToastTimer);
    window.submitToastTimer=setTimeout(()=>{publishedToast.style.opacity='0';setTimeout(()=>publishedToast.remove(),250)},12000);
    const removeButton=document.createElement('button');removeButton.type='button';removeButton.textContent='Supprimer cette publication';
    removeButton.style.cssText='display:block;margin:10px auto 0;padding:9px 14px;border-radius:10px;border:1px solid #ffd2d2;background:#7d2430;color:#fff;font-weight:800';
    removeButton.addEventListener('click',()=>window.deleteMyPublication(publishedId));
    publishedToast.appendChild(removeButton);
   }
  }catch(error){
   if(activeSubmissionId)akRecordPublicationEvent({submission_id:activeSubmissionId,event_type:'failed',media_type:isSimplePhoto?'photo':'video',mime_type:akNormalizeMediaMime(file)||null,file_size_bytes:file.size,duration_seconds:duration||null,error_code:error?.status||error?.name||'submission_error',error_message:error?.message||'publication impossible'});
   setAkUploadProgress(transferCompleted?100:akUploadDisplayedPercent,'error',transferCompleted?'Fichier transféré avec succès, mais enregistrement de la publication non confirmé : '+(error.message||'erreur inconnue'):'Échec du transfert : '+(error.message||'publication impossible'));
   console.error('Soumission vidéo échouée :',error);
   document.body.classList.add('ak-submit-open');pauseFeedForSubmit();$('submitCard').classList.remove('hidden');window.startBirthdayMusic?.();
   showSubmitToast('Échec de l’envoi : '+(error.message||'Veuillez réessayer.'),true);
   showMsg('submitMsg','Votre vidéo n’a pas été envoyée. Vérifiez votre connexion puis réessayez. Détail : '+(error.message||'erreur inconnue'),true);
  }finally{window.__akSubmissionInProgress=false;btn.disabled=false;btn.textContent=isPhotoPublication?'♫ Soumettre ma photo avec la musique':'Envoyer gratuitement ma vidéo'}
 })();
}
window.submitVideo=submitVideo;
const sharedVideoId=new URLSearchParams(location.search).get('video')||'';
function akLowMemoryDevice(){return Number(navigator.deviceMemory||4)<=2||Number(navigator.hardwareConcurrency||4)<=2;}
function akNetworkProfile(){const c=navigator.connection||navigator.mozConnection||navigator.webkitConnection||{};const type=String(c.effectiveType||'').toLowerCase();const lowMemory=akLowMemoryDevice();const saveData=!!c.saveData||lowMemory;const weak=saveData||/^(slow-2g|2g|3g)$/.test(type);const medium=/^3g$/.test(type);return{weak,medium,type,saveData,lowMemory};}
let feedOffset=0,feedLoading=false,feedFinished=false,feedMoreObserver=null,feedRetryTimer=null,feedRetryDelay=2500;
let nextFeedVideoPromise=null,feedRandomSourceFinished=false,feedBlockedCreatorIds=null;
// Chaque session démarre à un point aléatoire du videoItems, sans priorité aux dates.
let feedRandomPivot=Math.random(),feedRandomCursor=null,feedRandomWrapped=false;
// Chargement progressif : petits lots, sans boucle automatique en fin de fil.
let feedScrollLoadQueued=false;

// Historique local des vidéos récemment proposées : évite de revoir le même début
// à chaque réouverture, même lorsque le visiteur n'a pas encore de profil.
const AK_FEED_HISTORY_KEY='albertka-feed-recent-v2';
function akFeedHistoryLoad(){
 try{
  const value=JSON.parse(localStorage.getItem(AK_FEED_HISTORY_KEY)||'[]');
  return Array.isArray(value)?value.map(String).filter(Boolean).slice(-40):[];
 }catch(_){return []}
}
function akFeedHistoryRemember(items){
 try{
  const history=akFeedHistoryLoad();
  for(const item of items||[]){
   const id=String(item?.id||'');if(!id)continue;
   const index=history.indexOf(id);if(index>=0)history.splice(index,1);
   history.push(id);
  }
  localStorage.setItem(AK_FEED_HISTORY_KEY,JSON.stringify(history.slice(-40)));
 }catch(_){}
}
function checkFeedScrollForMore(){
 const feed=$('feed');if(!feed)return;
 const remaining=feed.scrollHeight-(feed.scrollTop+feed.clientHeight);
 // La prochaine petite page n'est demandée que lorsque l'utilisateur approche du bas.
 if(feedLoading||feedFinished||feedScrollLoadQueued)return;
 if(remaining<=feed.clientHeight*1.15){
  feedScrollLoadQueued=true;
  Promise.resolve(loadMoreFeed(false)).finally(()=>{feedScrollLoadQueued=false});
 }
}
function showFeedStatus(message,isError=false,withRetry=false){
 const feed=$('feed');if(!feed)return;
 // Ne jamais poser l'écran de chargement par-dessus une vidéo déjà affichée.
 const hasVideo=!!feed.querySelector('.video[data-video-id]');
 if(hasVideo&&!isError&&!withRetry){clearFeedStatus();return}
 let box=$('feedStatus');
 if(!box){box=document.createElement('div');box.id='feedStatus';box.className='feed-status';feed.prepend(box)}
 box.classList.toggle('feed-error',!!isError);
 const loading=!isError&&!withRetry&&!hasVideo;
 box.classList.toggle('feed-loading',loading);
 box.innerHTML=loading
  ? '<div class="feed-loading-title">Ajoutez votre vidéo</div><div class="feed-loading-spinner" role="status" aria-label="Chargement"></div><div class="feed-loading-subtitle">Connexion au serveur ALBERT-KA et chargement des vidéos…</div>'
  : '<div>'+esc(message)+'</div>'+(withRetry?'<button type="button" id="retryFeedButton">Réessayer</button>':'');
 const retry=$('retryFeedButton');if(retry)retry.addEventListener('click',()=>loadFeed());
}
function clearFeedStatus(){const box=$('feedStatus');if(box)box.remove()}
$('feed')?.addEventListener('playing',event=>{
 if(event.target instanceof HTMLVideoElement)clearFeedStatus();
},true);
$('feed')?.addEventListener('canplay',event=>{
 if(event.target instanceof HTMLVideoElement)clearFeedStatus();
},true);
$('feed')?.addEventListener('loadeddata',event=>{
 if(event.target instanceof HTMLVideoElement)clearFeedStatus();
},true);
function scheduleFeedRetry(){
 if(feedRetryTimer)clearTimeout(feedRetryTimer);
 feedRetryTimer=setTimeout(()=>{feedRetryTimer=null;if(!feedLoading&&!feedFinished&&feedOffset===0)loadMoreFeed(true)},feedRetryDelay);
 feedRetryDelay=Math.min(feedRetryDelay*1.7,15000);
}
$('feed')?.addEventListener('scroll',checkFeedScrollForMore,{passive:true});

let feedCreatorSearchActive=false,feedCreatorSearchRequest=0;
async function searchFeedCreatorProfiles(){
 const input=$('feedCreatorSearchInput'),box=$('feedCreatorSearchResults'),queryText=(input?.value||'').trim();
 if(!input||!box||queryText.length<2)return;
 const requestId=++feedCreatorSearchRequest,query=normalizeCreatorSearch(queryText);
 const button=$('feedCreatorSearchButton');if(button)button.disabled=true;
 box.innerHTML='<div class="creator-search-loading" role="status"><span class="creator-search-spinner"></span><span>Recherche des profils correspondants…</span></div>';
 try{
  await ensureVisitorSession();
  const {data,error}=await db.functions.invoke('albertka-creator-space',{body:{action:'lookup_profiles',method:'name',name:queryText}});
  if(requestId!==feedCreatorSearchRequest)return;
  if(error||data?.error)throw new Error(data?.error||error.message);
  let profiles=Array.isArray(data?.profiles)?data.profiles:[];
  profiles=profiles.filter(p=>p?.id&&p?.nom_affiche)
   .map(p=>({...p,_score:creatorSearchScore(query,normalizeCreatorSearch(p.nom_affiche))}))
   .filter(p=>p._score>=55).sort((a,b)=>b._score-a._score).slice(0,30);
  creatorProfileSearchResults=profiles;
  if(!profiles.length){box.innerHTML='<p class="small muted">Aucun profil correspondant. Essayez d’autres lettres du nom.</p>';return}
  box.innerHTML=profiles.map(p=>'<button type="button" class="item creator-search-result feed-profile-suggestion" data-feed-profile-id="'+esc(p.id)+'">'+(p.avatar_url?'<img src="'+esc(p.avatar_url)+'" alt="" loading="lazy">':'<span class="feed-profile-avatar">👤</span>')+'<span class="feed-profile-info"><b>'+esc(p.nom_affiche)+'</b><small>Voir les vidéos de ce profil</small></span><span class="feed-profile-arrow">›</span></button>').join('');
  box.querySelectorAll('[data-feed-profile-id]').forEach(el=>el.addEventListener('click',()=>openFeedForCreator(el.dataset.feedProfileId)));
 }catch(error){
  if(requestId===feedCreatorSearchRequest)box.innerHTML='<p class="small muted">Recherche impossible : '+esc(error.message||'connexion indisponible')+'</p>';
 }finally{if(requestId===feedCreatorSearchRequest&&button)button.disabled=false}
}
async function openFeedForCreator(creatorId){
 const profile=creatorProfileSearchResults.find(p=>String(p.id)===String(creatorId));if(!profile)return;
 const requestId=++feedCreatorSearchRequest,box=$('feed'),panel=$('feedCreatorSearchPanel');
 if(!box)return;
 feedCreatorSearchActive=true;feedLoading=true;feedFinished=true;feedOffset=0;
 if(feedMoreObserver)feedMoreObserver.disconnect();
 box.innerHTML='';showFeedStatus('Chargement des vidéos de '+profile.nom_affiche+'…');
 try{
  await ensureVisitorSession();
  const columns='id,titre,description,fichier_path,vues,nom_createur,createur_id,created_at';
  const {data,error}=await db.from('videos').select(columns).eq('statut','publiee')
   .eq('createur_id',creatorId).not('fichier_path','is',null).neq('fichier_path','')
   .order('created_at',{ascending:false}).limit(100);
  if(error)throw error;if(requestId!==feedCreatorSearchRequest)return;
  const videos=data||[];
  if(!videos.length){showFeedStatus('Ce profil ne possède pas encore de vidéo publiée.');feedLoading=false;feedFinished=true;return}
  clearFeedStatus();videos.forEach((v,i)=>box.appendChild(createVideoCard({...v,nom_createur:profile.nom_affiche,createurs:profile},i===0?'auto':'metadata')));
  feedOffset=videos.length;feedLoading=false;feedFinished=true;box.scrollTop=0;
  const count=$('feedCount');if(count)count.textContent=videos.length+' vidéo(s) de '+profile.nom_affiche;
  observeReelsVideos();
  const first=box.querySelector('.video[data-video-id] video:not([data-ak-photo="1"])');
  if(first){first.muted=false;first.autoplay=true;first.preload='auto';first.setAttribute('fetchpriority','high');const p=first.play();if(p?.catch)p.catch(()=>{})}
  panel?.classList.add('hidden');leaveAkExclusivePanel('feedCreatorSearchPanel');
 }catch(error){if(requestId===feedCreatorSearchRequest){feedLoading=false;showFeedStatus('Impossible de charger les vidéos de ce profil. Réessayez.',true,true);console.warn('Ouverture profil depuis recherche',error)}}
}
window.openFeedCreatorSearchPanel=()=>{
 const panel=$('feedCreatorSearchPanel');
 enterAkExclusivePanel('feedCreatorSearchPanel');
 if(panel){
  panel.style.setProperty('display','flex','important');
  panel.style.setProperty('flex-direction','column','important');
  panel.style.setProperty('align-items','stretch','important');
  panel.style.setProperty('gap','12px','important');
 }
 const input=$('feedCreatorSearchInput'),results=$('feedCreatorSearchResults');
 if(input)input.value='';
 if(results)results.innerHTML='<p class="small muted">Saisissez au moins 2 lettres pour afficher les profils. Les résultats apparaîtront sous la recherche.</p>';
 $('feedSearchNotice')?.classList.add('hidden');
 setTimeout(()=>input?.focus(),80);
};
window.closeFeedCreatorSearchPanel=()=>leaveAkExclusivePanel('feedCreatorSearchPanel');
$('feedCreatorSearchButton')?.addEventListener('click',searchFeedCreatorProfiles);
let feedCreatorTypeaheadTimer=null;
$('feedCreatorSearchInput')?.addEventListener('input',()=>{
 clearTimeout(feedCreatorTypeaheadTimer);const q=$('feedCreatorSearchInput').value.trim();
 const box=$('feedCreatorSearchResults');if(q.length<2){feedCreatorSearchRequest++;if(box)box.innerHTML='<p class="small muted">Saisissez au moins 2 lettres. Les profils apparaîtront ici, sans cacher le champ de recherche.</p>';return}
 if(box)box.innerHTML='<div class="creator-search-loading" role="status"><span class="creator-search-spinner"></span><span>Recherche des profils…</span></div>';
 feedCreatorTypeaheadTimer=setTimeout(searchFeedCreatorProfiles,300);
});
$('feedCreatorSearchInput')?.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();clearTimeout(feedCreatorTypeaheadTimer);searchFeedCreatorProfiles()}});
$('feedCreatorSearchBack')?.addEventListener('click',async()=>{
 feedCreatorSearchRequest++;feedCreatorSearchActive=false;$('feedCreatorSearchInput').value='';$('feedCreatorSearchResults').innerHTML='';$('feedCreatorSearchBack').hidden=true;
 try{await loadFeed();leaveAkExclusivePanel('feedCreatorSearchPanel')}catch(error){console.warn('Retour au fil normal impossible',error)}
});

async function loadFeed(){
 feedSyncStartedAt=new Date().toISOString();
 feedCreatorSearchActive=false;const back=$('feedCreatorSearchBack');if(back)back.hidden=true;
 const feed=$('feed');if(!feed)return;
 if(feedRetryTimer){clearTimeout(feedRetryTimer);feedRetryTimer=null}
 feedRetryDelay=2500;feedOffset=0;feedLoading=false;feedFinished=false;nextFeedVideoPromise=null;feedRandomSourceFinished=false;feedBlockedCreatorIds=null;lastFeedBatchTriggerId='';pendingFeedBatchTriggerId='';feedRandomPivot=Math.random();feedRandomCursor=null;feedRandomWrapped=false;activeReelElement=null;
 if(feedMoreObserver)feedMoreObserver.disconnect();
 feed.innerHTML='';
 showFeedStatus('Chargement des vidéos publiées…');
 await loadMoreFeed(true);
 seedVideoSyncCursor();
 scheduleSilentVideoSync();
}
function createVideoCard(v,preload){
   if(!preload)preload=akNetworkProfile().weak?'none':'metadata';
  const url=db.storage.from('albertka-videos').getPublicUrl(v.fichier_path).data.publicUrl,card=document.createElement('article');
  const showFirstGestureHint=!window.__akFeedGestureHintShown&&!document.querySelector('#feed .video');
  // Aucun téléchargement anticipé massif : seul le lecteur actif et ses deux voisins sont préparés.
  card.className='video';card.dataset.videoId=v.id;card.dataset.createdAt=v.created_at||'';card.dataset.creatorId=v.createur_id||'';card.dataset.creatorName=v.createurs?.nom_affiche||v.nom_createur||'ALBERT-KA';card.dataset.creatorAvatar=v.createurs?.avatar_url||v.avatar_url||'';card.dataset.category=v.categorie||'';
  card.innerHTML='<video playsinline webkit-playsinline preload="'+preload+'" src="'+esc(url)+'"></video><input class="video-progress" type="range" min="0" max="1000" value="0" step="1" aria-label="Avancer ou reculer dans cette vidéo" title="Avancer ou reculer dans cette vidéo"><div class="sound-hint" aria-live="polite">▶ Touchez la vidéo pour lancer le son</div><div class="video-body"><div class="creator"><div class="avatar" data-avatar-for="'+esc(v.createur_id||'')+'" data-avatar-fallback="'+esc((v.nom_createur||'ALBERT-KA').trim().split(/\s+/).slice(0,2).map(x=>x[0]||'').join('').toUpperCase()||'AK')+'">'+esc((v.nom_createur||'ALBERT-KA').trim().split(/\s+/).slice(0,2).map(x=>x[0]||'').join('').toUpperCase()||'AK')+'</div><span class="creator-name-orbit"><button type="button" class="creator-name-link" data-creator-id="'+esc(v.createur_id||'')+'">'+esc(v.nom_createur||'ALBERT-KA')+'</button></span><small class="creator-meta">'+new Date(v.created_at).toLocaleDateString('fr-FR')+' · <span id="views-'+v.id+'">'+Number(v.vues||0)+'</span> vues</small></div><div class="caption">'+esc(v.description||v.titre||'')+'</div><div class="actions"><button class="like-button" data-action="like" aria-pressed="false">♡ <span id="likes-'+v.id+'">…</span> J’aime</button><button data-action="comments">💬 <span id="comment-count-'+v.id+'">…</span> Commentaires</button><button class="download-video" data-video-url="'+esc(url)+'" data-video-name="'+esc((v.titre||'video-albert-ka')+'.mp4')+'" onclick="downloadVideo(this)">⬇ Enregistrer</button></div><div class="comments hidden" id="comments-'+v.id+'"><div id="comments-list-'+v.id+'"></div><div class="comment-form"><textarea class="field" id="comment-'+v.id+'" placeholder="Écrivez votre commentaire…" maxlength="1000"></textarea><button type="button" class="secondary comment-music-toggle" onclick="toggleBirthdayMusic()">♫ Écouter la musique</button><div class="form-action-row"><button type="button" data-action="send-comment">Envoyer</button><button type="button" class="secondary comment-panel-close" aria-label="Retour aux vidéos">← Retour aux vidéos</button></div></div></div></div>';
  if(showFirstGestureHint){
   window.__akFeedGestureHintShown=true;
   const gesture=document.createElement('div');gesture.className='ak-first-swipe-hint';gesture.setAttribute('aria-hidden','true');gesture.innerHTML='<span class="ak-swipe-finger">☝️</span><span class="ak-swipe-label">Glissez vers le haut pour voir les autres vidéos</span>';
   card.appendChild(gesture);
   const dismiss=()=>{gesture.classList.add('ak-hint-dismissed');document.removeEventListener('pointerdown',dismiss,true);document.removeEventListener('touchstart',dismiss,true);};
   document.addEventListener('pointerdown',dismiss,true);document.addEventListener('touchstart',dismiss,{capture:true,passive:true});
  }
  const isImagePublication=/\.(jpe?g|png|webp|gif|avif)(?:$|\?)/i.test(v.fichier_path||'');
  if(isImagePublication){card.dataset.mediaType='photo';const player=card.querySelector('video');player.removeAttribute('src');player.dataset.akPhoto='1';player.style.display='none';const image=document.createElement('img');image.src=url;image.alt=v.titre||'Photo de célébration';image.loading=preload==='auto'?'eager':'lazy';image.style.cssText='position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#000';card.insertBefore(image,player);const bar=card.querySelector('.video-progress'),hint=card.querySelector('.sound-hint');if(bar)bar.style.display='none';if(hint)hint.style.display='none';const download=card.querySelector('.download-video');if(download){const ext=(String(v.fichier_path||'').split('.').pop()||'jpg').split('?')[0].toLowerCase();download.dataset.videoName=(v.titre||'photo-albert-ka')+'.'+(ext==='jpeg'?'jpg':ext)}}
  const reelVideo=card.querySelector('video'),progress=card.querySelector('.video-progress');
  let progressHideTimer=null;
  const revealProgress=()=>{
   if(!progress)return;
   progress.classList.remove('ak-progress-hidden');
   clearTimeout(progressHideTimer);
   progressHideTimer=setTimeout(()=>progress.classList.add('ak-progress-hidden'),2000);
  };
  ['pointerdown','touchstart','pointermove'].forEach(type=>card.addEventListener(type,revealProgress,{passive:true}));
  card.addEventListener('keydown',revealProgress);
  revealProgress();
  const updateProgress=()=>{
   if(!reelVideo||!progress)return;
   const duration=Number.isFinite(reelVideo.duration)&&reelVideo.duration>0?reelVideo.duration:0;
   const value=duration?Math.round((reelVideo.currentTime/duration)*1000):0;
   progress.value=String(value);
   progress.style.setProperty('--played',value/10+'%');
   progress.disabled=!duration;
  };
  reelVideo.addEventListener('loadedmetadata',updateProgress);
  // Sur réseau mobile lent, les métadonnées peuvent arriver bien avant la première image.
  // Ne jamais déclarer une vidéo illisible après seulement 650 ms : attendre, retenter sans cache,
  // puis passer à la suivante uniquement si aucune image n'arrive après deux délais complets.
  reelVideo.__akArmMediaWatchdog=()=>{
   clearTimeout(reelVideo.__akMediaWatchdog);
   if(reelVideo.dataset.akMediaReady==='1'||reelVideo.dataset.akMediaFailed==='1')return;
   const network=akNetworkProfile(),waitMs=network.weak?45000:(network.medium?30000:18000);
   reelVideo.__akMediaWatchdog=setTimeout(()=>{
    if(!reelVideo.isConnected||reelVideo.videoWidth>0&&reelVideo.videoHeight>0&&reelVideo.readyState>=2)return;
    const hint=card.querySelector('.sound-hint');
    if(reelVideo.dataset.akMediaRetry!=='1'){
     reelVideo.dataset.akMediaRetry='1';
     if(hint){hint.textContent='Connexion lente · nouvelle tentative…';hint.classList.remove('sound-ready')}
     try{
      const retryUrl=new URL(url);retryUrl.searchParams.set('ak_retry',String(Date.now()));
      reelVideo.src=retryUrl.toString();reelVideo.load();
      if(card===getVisibleReelCard()){reelVideo.muted=false;const p=reelVideo.play();if(p?.catch)p.catch(()=>{})}
      reelVideo.__akArmMediaWatchdog();
     }catch(e){console.warn('Nouvelle tentative vidéo impossible',e)}
    }else{
     reelVideo.dataset.akMediaNeedsRetry='1';
     if(hint){hint.textContent='La vidéo met du temps à charger. Touchez pour réessayer.';hint.classList.remove('sound-ready')}
    }
   },waitMs);
  };
  reelVideo.addEventListener('play',()=>reelVideo.__akArmMediaWatchdog());
  reelVideo.addEventListener('loadeddata',()=>{
   reelVideo.dataset.akMediaReady='1';clearTimeout(reelVideo.__akMediaWatchdog);
  });
  reelVideo.addEventListener('durationchange',updateProgress);
  reelVideo.addEventListener('timeupdate',updateProgress);
  // Récupération d'une vidéo qui échoue à démarrer : une nouvelle tentative sans cache,
  // puis passage automatique à la suivante si le fichier reste illisible.
  reelVideo.dataset.akMediaRetry='0';
  reelVideo.addEventListener('loadeddata',()=>{
   const hint=card.querySelector('.sound-hint');
   if(hint){hint.textContent='▶ Touchez la vidéo pour lancer le son';hint.classList.add('sound-ready')}
  });
  let waitingNoticeTimer=null;
  const showWaitingNotice=()=>{
   const hint=card.querySelector('.sound-hint');
   if(hint){hint.textContent='Connexion vidéo en cours… la lecture reprendra automatiquement.';hint.classList.remove('sound-ready')}
   clearTimeout(waitingNoticeTimer);
   waitingNoticeTimer=setTimeout(()=>{
    if(!reelVideo.isConnected||reelVideo.paused||card!==getVisibleReelCard())return;
    if(reelVideo.readyState<HTMLMediaElement.HAVE_FUTURE_DATA&&navigator.onLine){
     const status=card.querySelector('.sound-hint');
     if(status)status.textContent='Réseau lent · conservation de votre position, reprise dès que le chargement avance.';
    }
   },5000);
  };
  reelVideo.addEventListener('waiting',showWaitingNotice);
  reelVideo.addEventListener('stalled',showWaitingNotice);
  reelVideo.addEventListener('playing',()=>clearTimeout(waitingNoticeTimer));

  reelVideo.addEventListener('playing',()=>{
   reelVideo.dataset.akMediaReady='1';clearTimeout(reelVideo.__akMediaWatchdog);
   const hint=card.querySelector('.sound-hint');
   if(hint)hint.classList.add('sound-ready');
  });
  reelVideo.addEventListener('error',()=>{
   const hint=card.querySelector('.sound-hint'),mediaCode=reelVideo.error?.code;
   const retryCount=Number(reelVideo.dataset.akMediaRetryCount||0);
   // Une erreur de lecture ne doit jamais faire défiler silencieusement une carte vide.
   // On retente trois fois avec un délai progressif, puis on garde la carte à l'écran.
   if((mediaCode===2||!navigator.onLine)){
    reelVideo.dataset.akMediaNeedsRetry='1';
    if(hint){hint.textContent='Connexion interrompue · touchez la vidéo pour reprendre le chargement.';hint.classList.remove('sound-ready')}
    return;
   }
   if(retryCount<3){
    reelVideo.dataset.akMediaRetryCount=String(retryCount+1);
    reelVideo.dataset.akMediaRetry='1';
    if(hint){hint.textContent='Chargement vidéo · nouvelle tentative '+(retryCount+1)+'/3…';hint.classList.remove('sound-ready')}
    const delay=[1500,3500,7000][retryCount];
    setTimeout(()=>{
     if(!reelVideo.isConnected||reelVideo.dataset.akMediaReady==='1')return;
     try{
      const retryUrl=new URL(url);retryUrl.searchParams.set('ak_retry',String(Date.now()));
      reelVideo.src=retryUrl.toString();reelVideo.load();
      if(card===getVisibleReelCard()){reelVideo.muted=false;const retryPlay=reelVideo.play();if(retryPlay?.catch)retryPlay.catch(()=>{})}
     }catch(retryError){console.warn('Nouvelle tentative vidéo impossible',retryError)}
    },delay);
    return;
   }
   reelVideo.dataset.akMediaFailed='1';
   reelVideo.dataset.akMediaNeedsRetry='1';
   if(hint){hint.textContent='Cette vidéo ne répond pas. Touchez la vidéo pour réessayer ; elle ne sera pas passée automatiquement.';hint.classList.remove('sound-ready')}
  });
  reelVideo.addEventListener('seeking',updateProgress);
  reelVideo.addEventListener('seeked',updateProgress);
  progress.addEventListener('input',()=>{
   const duration=reelVideo.duration;
   if(Number.isFinite(duration)&&duration>0)reelVideo.currentTime=(Number(progress.value)/1000)*duration;
   updateProgress();
  });
  ['pointerdown','touchstart','click'].forEach(type=>progress.addEventListener(type,event=>event.stopPropagation(),{passive:type!=='click'}));
  progress.addEventListener('keydown',event=>event.stopPropagation());
  const likeButton=card.querySelector('[data-action="like"]'),commentsButton=card.querySelector('[data-action="comments"]'),sendButton=card.querySelector('[data-action="send-comment"]');
  likeButton.addEventListener('click',()=>reactVideo(v.id,likeButton));
  commentsButton.addEventListener('click',()=>toggleComments(v.id));
  sendButton.addEventListener('click',()=>sendComment(v.id));
  const actionsBar=card.querySelector('.actions');
  const creatorNameButton=card.querySelector('.creator-name-link');if(creatorNameButton&&v.createur_id)creatorNameButton.addEventListener('click',()=>openCreatorProfile(v.createur_id));
  reelVideo.dataset.akRecoLastTime='0';reelVideo.dataset.akRecoAccumulated='0';
  reelVideo.addEventListener('timeupdate',()=>{
   const now=Number(reelVideo.currentTime)||0,last=Number(reelVideo.dataset.akRecoLastTime)||0;
   const delta=Math.max(0,Math.min(3,now-last));reelVideo.dataset.akRecoLastTime=String(now);
   if(delta>0.15){reelVideo.dataset.akRecoAccumulated=String((Number(reelVideo.dataset.akRecoAccumulated)||0)+delta);if(Math.floor(Number(reelVideo.dataset.akRecoAccumulated))>=(Number(reelVideo.dataset.akRecoSaved)||0)+5){reelVideo.dataset.akRecoSaved=String(Math.floor(Number(reelVideo.dataset.akRecoAccumulated)/5)*5);akRecoSignal(v,'watch',5)}}
  });
  reelVideo.addEventListener('seeking',()=>{reelVideo.dataset.akRecoLastTime=String(Number(reelVideo.currentTime)||0)});
  reelVideo.dataset.akCompletedPlays='0';
  reelVideo.addEventListener('ended',()=>{
   card.classList.remove('is-playing');reelVideo.pause();
   akRecoSignal(v,'complete');
   if(!document.body.classList.contains('ak-interaction-open')){if((Number(reelVideo.dataset.akRecoAccumulated)||0)<Math.max(3,(Number(reelVideo.duration)||30)*0.2))akRecoSignal(v,'skip');advanceAkAutoReel(reelVideo).catch(error=>console.warn('Passage automatique impossible',error));}
  });
  return card;
 }

async function fetchRandomFeedBatch(batchSize=20){
 // Chaque demande du fil récupère 20 publications distinctes, autour d'un pivot aléatoire.
 if(nextFeedVideoPromise)return nextFeedVideoPromise;
 nextFeedVideoPromise=(async()=>{
  if(!Array.isArray(feedBlockedCreatorIds)){
   try{
    const blocked=await Promise.race([
     db.from('createurs_bloques_public').select('createur_id'),
     new Promise((_,reject)=>setTimeout(()=>reject(new Error('Délai de lecture des profils bloqués dépassé.')),3500))
    ]);
    if(blocked.error)throw blocked.error;
    feedBlockedCreatorIds=(blocked.data||[]).map(x=>String(x.createur_id)).filter(Boolean);
   }catch(blockError){console.warn('Filtre des profils bloqués indisponible temporairement :',blockError);feedBlockedCreatorIds=[]}
  }
  const feed=$('feed');
  const excludeFromFeed=()=>[...new Set([...((feed&&feed.querySelectorAll('.video[data-video-id]'))||[])].map(card=>String(card.dataset.videoId)).filter(Boolean))];
  const blockedIds=feedBlockedCreatorIds;
  const fetchSegment=async(pivot,ascending,limit,excludeIds)=>{
   if(limit<=0)return [];
   let query=db.from('videos')
    .select('id,titre,description,fichier_path,vues,nom_createur,createur_id,created_at,ordre_aleatoire,categorie,duree_secondes')
    .eq('statut','publiee').not('fichier_path','is',null).neq('fichier_path','')
    [ascending?'gte':'lt']('ordre_aleatoire',pivot)
    .order('ordre_aleatoire',{ascending}).limit(limit);
   if(blockedIds.length)query=query.not('createur_id','in','('+blockedIds.join(',')+')');
   if(excludeIds.length)query=query.not('id','in','('+excludeIds.join(',')+')');
   const result=await Promise.race([query,new Promise((_,reject)=>setTimeout(()=>reject(new Error('Délai de chargement des vidéos dépassé.')),10000))]);
   if(result.error)throw result.error;
   return result.data||[];
  };
  const shuffle=items=>{for(let i=items.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[items[i],items[j]]=[items[j],items[i]]}return items};
  const getBatch=async(excludeIds,includeRecentHistory=true,desiredCount=batchSize)=>{
   // Ne jamais exclure une vidéo parce qu'elle a déjà été regardée sur ce téléphone.
   // Seules les cartes déjà présentes dans ce fil sont évitées pendant le même cycle.
   const effectiveExclude=[...new Set(excludeIds||[])];
   const pivot=Math.random();
   const first=await fetchSegment(pivot,true,desiredCount,effectiveExclude);
   const selected=[...first];
   const selectedIds=new Set(selected.map(v=>String(v.id)));
   if(selected.length<desiredCount){
    const second=await fetchSegment(pivot,false,desiredCount-selected.length,[...effectiveExclude,...selectedIds]);
    for(const item of second){if(!selectedIds.has(String(item.id))){selected.push(item);selectedIds.add(String(item.id))}}
   }
   // Si l'historique local couvre toutes les publications disponibles, recommencer
   // un nouveau cycle aléatoire plutôt que de laisser le fil vide.
   if(selected.length===0&&effectiveExclude.length)return await getBatch([],false,desiredCount);
   // Compléter uniquement avec des vidéos qui ne sont ni dans l'historique ni dans ce lot.
   if(selected.length>0&&selected.length<desiredCount){
    const fillerExclude=[...effectiveExclude,...selectedIds];
    const filler=await fetchSegment(Math.random(),true,desiredCount-selected.length,fillerExclude);
    for(const item of filler){if(!selectedIds.has(String(item.id))){selected.push(item);selectedIds.add(String(item.id))}}
    if(selected.length<desiredCount){
     const fillerWrap=await fetchSegment(Math.random(),false,desiredCount-selected.length,[...effectiveExclude,...selectedIds]);
     for(const item of fillerWrap){if(!selectedIds.has(String(item.id))){selected.push(item);selectedIds.add(String(item.id))}}
    }
   }
   return selected;
  };
  // Découverte : réserver jusqu'à 3 places par lot aux vidéos approuvées depuis moins de 24 h.
  // Le choix est aléatoire parmi les publications récentes, puis le lot complet est mélangé.
  const recentCutoff=new Date(Date.now()-24*60*60*1000).toISOString();
  let recentQuery=db.from('videos')
   .select('id,titre,description,fichier_path,vues,nom_createur,createur_id,created_at,updated_at,ordre_aleatoire,categorie,duree_secondes')
   .eq('statut','publiee').not('fichier_path','is',null).neq('fichier_path','')
   .gte('created_at',recentCutoff).order('created_at',{ascending:false}).limit(100);
  if(blockedIds.length)recentQuery=recentQuery.not('createur_id','in','('+blockedIds.join(',')+')');
  const recentResult=await Promise.race([recentQuery,new Promise((_,reject)=>setTimeout(()=>reject(new Error('Délai de découverte des nouvelles vidéos dépassé.')),6000))]);
  if(recentResult.error)throw recentResult.error;
  const recentExclude=excludeFromFeed();
  const recentPool=shuffle((recentResult.data||[]).filter(v=>!recentExclude.includes(String(v.id))));
  const discoveryBatch=recentPool.slice(0,Math.min(3,batchSize));
  const discoveryIds=discoveryBatch.map(v=>String(v.id));
  const regularBatch=await getBatch([...excludeFromFeed(),...discoveryIds],true,batchSize-discoveryBatch.length);
  return shuffle([...discoveryBatch,...regularBatch]);
 })().finally(()=>{nextFeedVideoPromise=null});
 return nextFeedVideoPromise;
}

async function loadMoreFeed(first=false){
 if(feedCreatorSearchActive||feedLoading||feedFinished)return;
 feedLoading=true;
 const feed=$('feed');if(!feed){feedLoading=false;return}
 let sentinel=$('feedMore');if(sentinel)sentinel.remove();
 if(first){feed.querySelectorAll('.video').forEach(card=>card.remove());showFeedStatus('Connexion au serveur vidéo…')}
 let data=[];
 try{
  let videoItems=null;
  // Un lien partagé ouvre uniquement sa vidéo; le fil aléatoire commence ensuite.
  if(first&&sharedVideoId){
   const sharedResult=await db.functions.invoke('albertka-feed',{body:{action:'video',video_id:sharedVideoId}});
   const sharedVideo=sharedResult.data?.video;
   if(!sharedResult.error&&sharedVideo)videoItems=[sharedVideo];
  }
  if(!videoItems)videoItems=await fetchRandomFeedBatch(20);
  data=akRecoRank(videoItems);
  // Classement serveur partagé entre les appareils, avec repli local en cas de réseau lent.
  try{
   const candidateIds=data.map(v=>String(v.id)).filter(Boolean);
   if(candidateIds.length>1){
    const ranked=await Promise.race([
     (async()=>{await ensureVisitorSession();return db.functions.invoke('albertka-feed',{body:{action:'recommend',candidate_ids:candidateIds}})})(),
     new Promise((_,reject)=>setTimeout(()=>reject(new Error('recommendation timeout')),1800))
    ]);
    if(!ranked.error&&!ranked.data?.error&&Array.isArray(ranked.data?.video_ids)){
     const order=new Map(ranked.data.video_ids.map((id,i)=>[String(id),i]));
     data.sort((a,b)=>(order.get(String(a.id))??999)-(order.get(String(b.id))??999));
    }
   }
  }catch(recoError){console.warn('Classement serveur indisponible, classement local conservé.',recoError?.message||recoError)}
 }catch(error){
  feedLoading=false;
  console.warn('Chargement du lot aléatoire de 20 vidéos impossible',error);
  if(feedOffset===0){showFeedStatus('Connexion vidéo en cours… nouvelle tentative automatique.',true,true);scheduleFeedRetry()}
  else showFeedStatus('Le videoItems vidéo est momentanément indisponible.',true,true);
  return;
 }
 const fetchedCount=data.length;
 const error=null;
 if(!data.length){
  
  feedLoading=false;feedFinished=true;
  if(feedOffset===0)showFeedStatus('Aucune vidéo publiée ne peut être affichée pour le moment. Revenez dans quelques instants.',false,true);
  else clearFeedStatus();
  // Pas de message de fin : le fil redémarre sur un nouveau mélange à la dernière carte.
  feed.querySelectorAll('.notice:not(#feedMore)').forEach(el=>el.remove());
  return;
 }
 // Pas d'historique d'exclusion : les vidéos restent éligibles aux prochains mélanges.
 clearFeedStatus();
 // Les 20 vidéos du lot sont mélangées avant affichage, sans déplacer la vidéo en cours.
 // Afficher et démarrer la première vidéo immédiatement, sans attendre les autres cartes.
 const firstCard=createVideoCard(data[0],'auto');
 const firstPlayer=firstCard.dataset.mediaType==='photo'?null:firstCard.querySelector('video');
 if(firstPlayer){
  const networkProfile=akNetworkProfile(),weakNetwork=networkProfile.weak||networkProfile.medium;const splashGate=!!window.__akSplashActive;firstPlayer.muted=splashGate;firstPlayer.defaultMuted=splashGate;firstPlayer.autoplay=!splashGate;firstPlayer.playsInline=true;if(splashGate)firstPlayer.removeAttribute('autoplay');else firstPlayer.setAttribute('autoplay','');firstPlayer.setAttribute('playsinline','');firstPlayer.preload=weakNetwork?'metadata':'auto';firstPlayer.setAttribute('preload',weakNetwork?'metadata':'auto');firstPlayer.setAttribute('fetchpriority',weakNetwork?'low':'high');if(splashGate)firstPlayer.pause();

  firstPlayer.addEventListener('error',()=>{firstPlayer.controls=true;const hint=firstCard.querySelector('.sound-hint');if(hint){hint.textContent='Lecture automatique indisponible · utilisez ▶ pour réessayer';hint.classList.add('sound-ready')}console.warn('La première vidéo rencontre une erreur média :',firstPlayer.error?.code,firstPlayer.currentSrc)},{once:true});
 }
 feed.appendChild(firstCard);
 if(firstPlayer)firstPlayer.load();
 (()=>{
  observeReelsVideos();
  if(firstPlayer&&!window.__akSplashActive){
   // Chrome, Firefox, Safari, Edge et navigateurs intégrés Facebook/Messenger.
   // Si l'autoplay sonore est interdit, démarrer en muet et demander un toucher pour le son.
   firstPlayer.setAttribute('playsinline','');firstPlayer.setAttribute('webkit-playsinline','');
   const start=firstPlayer.play();
   if(start&&typeof start.catch==='function')start.catch(async()=>{
    try{
     firstPlayer.muted=true;firstPlayer.defaultMuted=true;firstPlayer.setAttribute('muted','');
     const mutedStart=firstPlayer.play();if(mutedStart&&typeof mutedStart.then==='function')await mutedStart;
     const hint=firstCard.querySelector('.sound-hint');
     if(hint){hint.textContent='Lecture démarrée · touchez la vidéo pour activer le son.';hint.classList.add('sound-ready')}
    }catch(mutedError){
     firstPlayer.controls=true;
     const hint=firstCard.querySelector('.sound-hint');
     if(hint){hint.textContent='Touchez ▶ pour démarrer la vidéo et activer le son.';hint.classList.add('sound-ready')}
     console.info('Démarrage au toucher requis par ce navigateur.',mutedError);
    }
   });
  }
 })();
 // Ajouter les 20 cartes du lot avant de charger les profils.
 if(data.length>1){
  const backgroundPreload=(akNetworkProfile().weak||akNetworkProfile().medium)?'none':'metadata';
   for(let i=1;i<data.length;i++)feed.appendChild(createVideoCard(data[i],backgroundPreload));
  observeReelsVideos();
 }
 // Charger les vraies photos de profil des auteurs sans retarder l’affichage des vidéos.
 const creatorIds=[...new Set(data.map(x=>x.createur_id).filter(Boolean))];
 Promise.all(creatorIds.map(async id=>{
  try{
   const profile=await creatorSpaceApi("public_profile",{creator_id:id});
   const p=profile?.profile;
   if(!p)return;
   document.querySelectorAll('.video .avatar[data-avatar-for="'+CSS.escape(id)+'"]').forEach(el=>{
    if(p.avatar_url){
     const img=document.createElement('img');img.src=p.avatar_url;img.alt="Photo de profil";
     img.loading="lazy";img.onerror=()=>{img.remove();el.textContent=el.dataset.avatarFallback||"AK"};el.textContent="";el.appendChild(img);
    }
   });
   document.querySelectorAll('.video .creator-name-link[data-creator-id="'+CSS.escape(id)+'"]').forEach(el=>{
    if(p.nom_affiche){el.textContent=p.nom_affiche;const initials=p.nom_affiche.trim().split(/\s+/).slice(0,2).map(x=>x[0]||"").join("").toUpperCase()||"AK";document.querySelectorAll('.video .avatar[data-avatar-for="'+CSS.escape(id)+'"]').forEach(avatar=>avatar.dataset.avatarFallback=initials)}
   });
  }catch(error){console.info("Photo de profil temporairement indisponible",error)}
 }));
 feedOffset+=fetchedCount;
 if(first&&sharedVideoId){const sharedCard=feed.querySelector('.video[data-video-id="'+CSS.escape(String(sharedVideoId))+'"]');if(sharedCard){feed.scrollTop=0;const sharedPlayer=sharedCard.querySelector('video');if(sharedPlayer){sharedPlayer.muted=true;sharedPlayer.pause()}setTimeout(()=>showInstallNotice(),1800)}}
 const count=$('feedCount');if(count)count.textContent=feed.querySelectorAll('.video[data-video-id]').length+' vidéo(s) affichée(s)';
 feedLoading=false;feedRetryDelay=5000;
 if(feedRandomSourceFinished){feedFinished=false}
 else{
  const more=document.createElement('div');more.id='feedMore';more.className='notice';more.textContent='Faites défiler pour découvrir les autres vidéos…';feed.appendChild(more);
  if('IntersectionObserver' in window){
   if(feedMoreObserver)feedMoreObserver.disconnect();
   feedMoreObserver=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting))loadMoreFeed(false)},{root:feed,rootMargin:'420px 0px',threshold:0});
   feedMoreObserver.observe(more);
  }
 }
 observeReelsVideos();
 // Le lot de 20 cartes est déjà ajouté; seules les vidéos proches de l'écran sont préparées.
 if(feed.querySelectorAll('.video[data-video-id]').length===1&&!feedFinished){
  setTimeout(()=>{if(!feedLoading&&!feedFinished&&feed.querySelectorAll('.video[data-video-id]').length===1)loadMoreFeed(false)},650);
 }
 // Les compteurs sont chargés après l'affichage des cartes.
 const ids=data.map(x=>x.id);
 (async()=>{try{
  const counterResult=await db.functions.invoke('albertka-feed',{body:{action:'counters',video_ids:ids}});
  if(counterResult.error||counterResult.data?.error)throw counterResult.error||new Error(counterResult.data.error);
  const counterMap=new Map((counterResult.data?.counters||[]).map(x=>[String(x.video_id),x]));
  for(const id of ids){const value=counterMap.get(String(id))||{likes:0,comments:0,liked:false},like=$('likes-'+id),comment=$('comment-count-'+id),btn=like?.closest('button'),state=pendingLikeSync.get(id);let total=Number(value.likes)||0;if(state&&state.liked!==state.serverLiked)total=Math.max(0,total+(state.liked?1:-1));if(like)like.textContent=total;if(comment)comment.textContent=Number(value.comments)||0;if(btn){const liked=state?state.liked:!!value.liked;btn.classList.toggle('liked',liked);btn.setAttribute('aria-pressed',String(liked));btn.firstChild.textContent=liked?'♥ ':'♡ '}}syncReelActionDock(getVisibleReelCard());
 }catch(e){console.warn('Compteurs différés',e)}})();
}

let lastFeedBatchTriggerId='',pendingFeedBatchTriggerId='';
function requestFeedBatchForCard(card){
 const id=String(card?.dataset?.videoId||'');
 if(!id||id===lastFeedBatchTriggerId||feedFinished||feedCreatorSearchActive)return;
 if(feedLoading){pendingFeedBatchTriggerId=id;return}
 lastFeedBatchTriggerId=id;
 loadMoreFeed(false).finally(()=>{
  const pending=pendingFeedBatchTriggerId;pendingFeedBatchTriggerId='';
  const activeId=String(getVisibleReelCard()?.dataset?.videoId||'');
  if(pending&&pending===activeId&&pending!==lastFeedBatchTriggerId){
   const pendingCard=$('feed')?.querySelector('.video[data-video-id="'+CSS.escape(pending)+'"]');
   if(pendingCard)requestFeedBatchForCard(pendingCard);
  }
 });
}
function getVisibleReelCard(){
 const feed=$('feed');if(!feed)return null;const cards=[...feed.querySelectorAll('.video[data-video-id]')];if(!cards.length)return null;
 const mid=feed.getBoundingClientRect().top+feed.clientHeight/2;
 return cards.reduce((best,card)=>{const r=card.getBoundingClientRect(),d=Math.abs((r.top+r.bottom)/2-mid);return !best||d<best.d?{card,d}:best},null)?.card||null;
}
function syncReelActionDock(card){
 const dock=$('reelActionDock');if(!dock)return;if(!card){dock.style.display='none';return}dock.style.display='flex';
 const like=card.querySelector('[data-action="like"]'),lc=card.querySelector('[id^="likes-"]'),cc=card.querySelector('[id^="comment-count-"]');
 const b=$('reelLike'),c=$('reelComments');if(b){b.classList.toggle('liked',!!like?.classList.contains('liked'));b.setAttribute('aria-pressed',like?.getAttribute('aria-pressed')||'false');b.innerHTML=(like?.classList.contains('liked')?'♥ ':'♡ ')+'<span>'+(lc?.textContent||'0')+'</span>'}
 if(c)c.innerHTML='💬 <span>'+(cc?.textContent||'0')+'</span>';
 const download=$('reelDownload');if(download)download.disabled=!card.querySelector('.download-video');
}
$('reelPrev')?.addEventListener('click',()=>{const c=getVisibleReelCard();if(c)navigateReel(-1,c)});
$('reelNext')?.addEventListener('click',()=>{const c=getVisibleReelCard();if(c)navigateReel(1,c)});
$('reelLike')?.addEventListener('click',()=>{const c=getVisibleReelCard(),b=c?.querySelector('[data-action="like"]');if(c&&b)reactVideo(c.dataset.videoId,b)});
$('reelComments')?.addEventListener('click',()=>{const c=getVisibleReelCard(),b=c?.querySelector('[data-action="comments"]');if(c&&b)toggleComments(c.dataset.videoId)});
$('reelPrivate')?.addEventListener('click',()=>{const c=getVisibleReelCard();if(c)openPrivateMessage(c.dataset.videoId)});
$('reelShare')?.addEventListener('click',()=>{const c=getVisibleReelCard();if(c)openAkSharePanel(c.dataset.videoId)});
$('reelDownload')?.addEventListener('click',()=>{const c=getVisibleReelCard(),b=c?.querySelector('.download-video');if(b)downloadVideo(b)});
let reelNavigationLock=false;
function resetFeedForNextCycle(){
 const feed=$('feed');if(!feed)return;
 feedRandomSourceFinished=false;nextFeedVideoPromise=null;feedBlockedCreatorIds=null;
 feedOffset=0;feedFinished=false;feedRandomPivot=Math.random();feedRandomCursor=null;feedRandomWrapped=false;
 if(feedMoreObserver)feedMoreObserver.disconnect();
 feed.querySelectorAll('.video[data-video-id],#feedMore,.notice').forEach(el=>el.remove());
}
async function navigateReel(direction,currentCard){
 if(reelNavigationLock)return;
 const feed=$('feed');if(!feed||!currentCard)return;
 reelNavigationLock=true;
 try{
  const findCard=()=>{let node=direction>0?currentCard.nextElementSibling:currentCard.previousElementSibling;while(node&&!node.matches('.video[data-video-id]'))node=direction>0?node.nextElementSibling:node.previousElementSibling;return node};
  let target=findCard();
  if(direction>0&&!target&&!feedFinished){
   if(feedLoading)await new Promise(resolve=>{const wait=()=>{if(!feedLoading)resolve();else setTimeout(wait,180)};wait()});
   if(!feedFinished&&!feedLoading)await loadMoreFeed(false);
   target=findCard();
  }
  if(direction>0&&!target&&feedFinished){
   resetFeedForNextCycle();
   await loadMoreFeed(false);
   target=feed.querySelector('.video[data-video-id]');
  }
  if(direction<0&&!target){
   const cards=feed.querySelectorAll('.video[data-video-id]');
   target=cards.length>1?cards[cards.length-1]:null;
  }
  if(target){target.scrollIntoView({behavior:'smooth',block:'start'});const nextVideo=target.querySelector('video');if(nextVideo){nextVideo.preload='auto';}}
 }catch(error){console.warn('Navigation manuelle du fil impossible',error)}
 finally{setTimeout(()=>{reelNavigationLock=false},500)}
}
let reelsObserver=null,viewObserver=null,prefetchObserver=null,countedViews=new Set(),activeReelElement=null;
let photoAdvanceObserver=null,photoAdvanceTimer=null,activePhotoAdvanceCard=null;
/* Synchronisation silencieuse des nouvelles publications : ajout en bas du fil,
   sans déplacer la vidéo actuellement regardée ni réinitialiser sa lecture. */
let silentVideoSyncBusy=false;
let storedVideoReactivationBusy=false;
let silentVideoSyncTimer=null;
let lastVideoSyncAt='';
let lastVideoSyncOffset=0;
let lastVideoSyncNewest='';
let feedSyncStartedAt='';
function seedVideoSyncCursor(){
 lastVideoSyncAt=feedSyncStartedAt||new Date().toISOString();
 lastVideoSyncOffset=0;
 lastVideoSyncNewest='';
 feedSyncStartedAt='';
}
async function syncNewPublishedVideosSilently(){
 if(silentVideoSyncBusy||document.visibilityState!=='visible'||!navigator.onLine)return;
 const feed=$('feed');if(!feed)return;
 silentVideoSyncBusy=true;
 try{
  const known=new Set([...feed.querySelectorAll('.video[data-video-id]')].map(card=>String(card.dataset.videoId)));
  const profile=akNetworkProfile(),limit=profile.weak?8:24;
  let pages=0,added=0,allNew=[];
  let finished=false;
  while(pages<4&&!finished){
   const syncResult=await db.functions.invoke('albertka-feed',{body:{
    action:'feed_since',since:lastVideoSyncAt||new Date(Date.now()-24*60*60*1000).toISOString(),
    offset:lastVideoSyncOffset,limit
   }});
   if(syncResult.error||syncResult.data?.error)throw syncResult.error||new Error(syncResult.data.error);
   const result=syncResult.data||{},videoItems=Array.isArray(result.videos)?result.videos:[];
   for(const item of videoItems){
    const syncStamp=item?.updated_at||item?.created_at;if(syncStamp&&(!lastVideoSyncNewest||syncStamp>lastVideoSyncNewest))lastVideoSyncNewest=syncStamp;
    if(item?.id&&item.fichier_path&&!known.has(String(item.id))){known.add(String(item.id));allNew.push(item)}
   }
   pages++;
   if(result.has_more){
    lastVideoSyncOffset+=limit;
   }else{
    finished=true;
    if(lastVideoSyncNewest)lastVideoSyncAt=lastVideoSyncNewest;
    lastVideoSyncOffset=0;lastVideoSyncNewest='';
   }
   if(!videoItems.length&&!result.has_more){finished=true;lastVideoSyncOffset=0;lastVideoSyncNewest=''}
  }
  for(let i=allNew.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[allNew[i],allNew[j]]=[allNew[j],allNew[i]]}
  const sentinel=$('feedMore');
  const endNotice=[...feed.children].find(el=>el.classList.contains('notice')&&!el.id);
  for(const item of allNew){
   if(feed.querySelector('.video[data-video-id="'+CSS.escape(String(item.id))+'"]'))continue;
   const card=createVideoCard(item,'none');
   if(sentinel)feed.insertBefore(card,sentinel);
   else if(endNotice)feed.insertBefore(card,endNotice);
   else feed.appendChild(card);
   added++;
  }
  if(added){
   feedFinished=false;
   const oldEnd=[...feed.children].find(el=>el.classList.contains('notice')&&!el.id);
   if(oldEnd)oldEnd.remove();
   const count=$('feedCount');if(count)count.textContent=feed.querySelectorAll('.video[data-video-id]').length+' publication(s) chargée(s)';
   const activeCard=getVisibleReelCard(),activePlayer=activeCard?.querySelector('video');
   const snapshot=activePlayer?{
    src:activePlayer.currentSrc||activePlayer.src||'',time:activePlayer.currentTime||0,
    paused:activePlayer.paused,muted:activePlayer.muted,volume:activePlayer.volume,
    rate:activePlayer.playbackRate,controls:activePlayer.controls
   }:null;
   observeReelsVideos();
   if(activePlayer&&activePlayer.isConnected&&snapshot){
    const restore=()=>{
     try{
      if(snapshot.src&&(activePlayer.currentSrc||activePlayer.src)!==snapshot.src)activePlayer.src=snapshot.src;
      if(Math.abs((activePlayer.currentTime||0)-snapshot.time)>0.35)activePlayer.currentTime=snapshot.time;
      activePlayer.muted=snapshot.muted;activePlayer.volume=snapshot.volume;
      activePlayer.playbackRate=snapshot.rate;activePlayer.controls=snapshot.controls;
      if(snapshot.paused){if(!activePlayer.paused)activePlayer.pause()}
      else if(activePlayer.paused)activePlayer.play().catch(()=>{});
     }catch(_){}
    };
    restore();requestAnimationFrame(restore);
   }
  }
  if(!finished)console.info('Synchronisation ALBERT-KA paginée : d’autres publications seront récupérées au prochain cycle.',{offset:lastVideoSyncOffset});
 }catch(error){console.info('Actualisation des publications différée',error)}
 finally{silentVideoSyncBusy=false}
}
async function reactivateStoredVideos(){
 if(storedVideoReactivationBusy||document.visibilityState!=='visible'||!navigator.onLine||feedCreatorSearchActive)return;
 const feed=$('feed');if(!feed||document.body.classList.contains('ak-interaction-open'))return;
 storedVideoReactivationBusy=true;
 try{
  // Réessayer uniquement les vidéos déjà chargées dans les petites pages du fil.
  // Ne jamais rapatrier ni ajouter tout le videoItems en une seule fois.
  const cards=[...feed.querySelectorAll('.video[data-video-id]')];
  let retried=0;
  for(const card of cards){
   const player=card.querySelector('video');
   if(!player||card.dataset.mediaType==='photo')continue;
   if(player.dataset.akMediaNeedsRetry!=='1'&&player.dataset.akMediaFailed!=='1')continue;
   player.dataset.akMediaNeedsRetry='0';player.dataset.akMediaFailed='0';
   player.dataset.akMediaRetry='0';player.dataset.akMediaRetryCount='0';
   try{
    const base=player.currentSrc||player.src;
    if(!base)continue;
    const retryUrl=new URL(base,location.href);
    retryUrl.searchParams.set('ak_reactivate',String(Date.now()));
    player.src=retryUrl.toString();player.load();retried++;
    if(card===getVisibleReelCard()){
     player.muted=true;const play=player.play();if(play?.catch)play.catch(()=>{});
    }
   }catch(retryError){console.warn('Réactivation du média impossible',card.dataset.videoId,retryError)}
  }
  if(retried)console.info('Réactivation des vidéos affichées terminée',{retried,loadedCards:cards.length});
 }catch(error){console.info('Réactivation périodique des vidéos différée',error)}
 finally{storedVideoReactivationBusy=false}
}
function scheduleSilentVideoSync(){
  if(silentVideoSyncTimer)clearInterval(silentVideoSyncTimer);
  silentVideoSyncTimer=setInterval(()=>{syncNewPublishedVideosSilently();reactivateStoredVideos()},60000);
  setTimeout(reactivateStoredVideos,12000);
 }
document.addEventListener('visibilitychange',()=>{
 if(document.visibilityState==='visible'){
  syncNewPublishedVideosSilently();
  reactivateStoredVideos();
  if('serviceWorker' in navigator)navigator.serviceWorker.getRegistration().then(reg=>reg?.update()).catch(()=>{});
 }
});
window.addEventListener('online',()=>{
  const current=getVisibleReelCard()?.querySelector('video');
  if(current?.dataset.akMediaNeedsRetry==='1'){
   current.dataset.akMediaNeedsRetry='0';current.dataset.akMediaRetry='0';
   try{const retryUrl=new URL(current.currentSrc||current.src,location.href);retryUrl.searchParams.set('ak_retry',String(Date.now()));current.src=retryUrl.toString();current.load();const play=current.play();if(play?.catch)play.catch(()=>{})}catch(e){console.warn('Reprise vidéo après reconnexion impossible',e)}
  }
  syncNewPublishedVideosSilently();
  reactivateStoredVideos();
 });

async function advanceAkAutoReel(currentVideo){
 const feed=$('feed');if(!feed||feedCreatorSearchActive)return;
 const findNext=()=>{let card=currentVideo?.closest('.video[data-video-id]')?.nextElementSibling||null;while(card&&!card.matches('.video[data-video-id]'))card=card.nextElementSibling;return card};
 let nextCard=findNext();
 // Si le chargement de la prochaine vidéo est déjà en cours, attendre son résultat au lieu de bloquer le fil.
 if(!nextCard&&feedLoading)await new Promise(resolve=>{const wait=()=>{if(!feedLoading)resolve();else setTimeout(wait,120)};wait()});
 nextCard=findNext();
 if(!nextCard&&!feedFinished&&!feedLoading){await loadMoreFeed(false);nextCard=findNext()}
 if(!nextCard&&feedFinished&&!feedLoading){
  resetFeedForNextCycle();
  await loadMoreFeed(false);nextCard=feed.querySelector('.video[data-video-id]');
 }
 if(nextCard){nextCard.scrollIntoView({behavior:'smooth',block:'start'});const player=nextCard.querySelector('video');if(player){player.preload='auto';try{await player.play()}catch(error){console.info('Lecture suivante en attente du navigateur',error)}}}
}
function observeReelsVideos(){
 if(reelsObserver)reelsObserver.disconnect();if(viewObserver)viewObserver.disconnect();if(prefetchObserver)prefetchObserver.disconnect();
 if(photoAdvanceObserver)photoAdvanceObserver.disconnect();
 const feed=$('feed'),videos=[...feed.querySelectorAll('video')].filter(v=>v.dataset.akPhoto!=='1');
 const activateSound=v=>{
  if(!v)return;
  v.preload='auto';const hint=v.parentElement.querySelector('.sound-hint');
  if(v.dataset.akMediaNeedsRetry==='1'){
   v.dataset.akMediaNeedsRetry='0';v.dataset.akMediaRetry='0';v.dataset.akMediaRetryCount='0';v.dataset.akMediaFailed='0';
   try{const retryUrl=new URL(v.currentSrc||v.src,location.href);retryUrl.searchParams.set('ak_retry',String(Date.now()));v.src=retryUrl.toString();v.load()}catch(e){console.warn('Relance manuelle de la vidéo impossible',e)}
  }
  v.muted=false;const attempt=v.play();
  if(attempt&&attempt.then)attempt.then(()=>{if(hint)hint.classList.add('sound-ready')}).catch(()=>{
   v.muted=false;const mutedAttempt=v.play();
   if(mutedAttempt&&mutedAttempt.then)mutedAttempt.then(()=>{if(hint)hint.classList.add('sound-ready')}).catch(()=>{if(hint)hint.classList.remove('sound-ready')});
   else if(hint)hint.classList.remove('sound-ready')
  });
 };;
 videos.forEach(v=>{if(window.__akSplashActive){v.muted=true;v.defaultMuted=true;v.autoplay=false;v.removeAttribute('autoplay');try{v.pause()}catch(_){}}else v.muted=false;if(v.dataset.reelEventsBound!=='1'){v.dataset.reelEventsBound='1';v.addEventListener('click',()=>{if(document.body.classList.contains('ak-interaction-open')){v.pause();return}activateSound(v);v.controls=true},{passive:true});v.addEventListener('playing',()=>{if(document.body.classList.contains('ak-interaction-open')){v.pause();return}v.closest('.video')?.classList.add('is-playing');const h=v.parentElement.querySelector('.sound-hint');if(h)h.classList.add('sound-ready')});v.addEventListener('pause',()=>v.closest('.video')?.classList.remove('is-playing'));v.addEventListener('ended',()=>v.closest('.video')?.classList.remove('is-playing'))}});
 // Le fil n'est jamais bloqué par un écran de présentation superposé.
 if(!('IntersectionObserver' in window)){if(videos[0]&&!window.__akSplashActive)activateSound(videos[0]);videos.forEach((v,i)=>{if(i>0)v.preload='metadata'});return}
 // Précharge uniquement les vidéos proches de l'écran, jamais tout le videoItems à la fois.
 const connection=navigator.connection||{};
 const profile=akNetworkProfile(),saveData=profile.saveData;
 // Sur les téléphones modestes et en économie de données, ne jamais précharger les vidéos voisines.
 if(!saveData){prefetchObserver=new IntersectionObserver(entries=>{entries.forEach(entry=>{if(entry.isIntersecting){entry.target.preload='metadata';prefetchObserver.unobserve(entry.target)}})},{root:feed,rootMargin:'120px 0px',threshold:0});videos.forEach(v=>prefetchObserver.observe(v));}
 const resetReelToStart=v=>{
  if(!v||v.dataset.akPhoto==='1')return;
  try{v.pause()}catch(_){}
  try{if(v.readyState>0||Number.isFinite(v.duration))v.currentTime=0;else v.dataset.akResetOnMetadata='1'}catch(_){v.dataset.akResetOnMetadata='1'}
  const bar=v.closest('.video')?.querySelector('.video-progress');
  if(bar){bar.value='0';bar.style.setProperty('--played','0%')}
  v.closest('.video')?.classList.remove('is-playing');
 };
 videos.forEach(v=>{
  if(v.dataset.akResetBound==='1')return;
  v.dataset.akResetBound='1';
  v.addEventListener('loadedmetadata',()=>{
   if(v.dataset.akResetOnMetadata==='1'){try{v.currentTime=0;delete v.dataset.akResetOnMetadata}catch(_){}}
  });
 });
 reelsObserver=new IntersectionObserver(entries=>{
  if(window.__akSplashActive)return;
  if(document.body.classList.contains('ak-interaction-open')){videos.forEach(other=>other.pause());activeReelElement=null;return}
  let active=null,activeRatio=0;
  const feedRect=feed.getBoundingClientRect();
  videos.forEach(v=>{
   const rect=v.getBoundingClientRect();
   const visibleHeight=Math.max(0,Math.min(rect.bottom,feedRect.bottom)-Math.max(rect.top,feedRect.top));
   const ratio=visibleHeight/Math.max(1,rect.height);
   if(ratio>activeRatio){active=v;activeRatio=ratio}
  });
  if(activeRatio<0.55)active=null;
  if(!active)return;
  // Mettre en pause les autres lecteurs sans remettre leur temps à zéro :
  // revenir à une vidéo déjà vue reprend là où l'utilisateur l'avait laissée.
  videos.forEach(v=>{
   if(v!==active){
    if(!v.paused){try{v.pause()}catch(_){}}
    // Une nouvelle visite après défilement constitue une nouvelle session de lecture.
    v.dataset.akCompletedPlays='0';
    if(v.ended){try{v.currentTime=0}catch(_){}}
   }
  });
  if(active.dataset.akMediaFailed==='1'){activeReelElement=active;const hint=active.parentElement.querySelector('.sound-hint');if(hint)hint.textContent='Cette vidéo ne se charge pas encore · touchez pour réessayer ou passez manuellement.';return}
  syncReelActionDock(active.closest('.video[data-video-id]'));
  active.playbackRate=1;
  if(activeReelElement!==active){activeReelElement=active;activateSound(active)}
  else if(active.paused)activateSound(active);
  const index=Array.prototype.indexOf.call(videos,active);
  // Préparation adaptative : aucun téléchargement anticipé sur réseau très faible,
  // une seule vidéo en métadonnées sur 3G, deux vidéos sur réseau rapide.
  const prefetchCount=2;
  active.preload='auto';active.setAttribute('preload','auto');active.setAttribute('fetchpriority','high');
  for(let offset=1;offset<=prefetchCount;offset++){
   const upcoming=videos[index+offset];if(!upcoming)continue;
   upcoming.preload='auto';upcoming.setAttribute('preload','auto');upcoming.setAttribute('fetchpriority','low');
   if(upcoming.readyState===0&&upcoming.networkState===HTMLMediaElement.NETWORK_EMPTY){try{upcoming.load()}catch(preloadError){console.info('Préchargement différé',preloadError)}}
  }
  requestFeedBatchForCard(active.closest('.video[data-video-id]'));
 },{root:feed,threshold:[0,0.65,1]});
 videos.forEach(v=>reelsObserver.observe(v));
 // Les photos restent visibles 7 secondes, puis le fil passe automatiquement à la publication suivante.
 // Le minuteur est annulé dès que la photo quitte l’écran ou qu'un panneau interactif s'ouvre.
 const photoCards=[...feed.querySelectorAll('.video[data-media-type="photo"]')];
 if(photoCards.length&&'IntersectionObserver' in window){
  photoAdvanceObserver=new IntersectionObserver(()=>{
   const visibleCard=getVisibleReelCard();
   if(visibleCard?.dataset.mediaType==='photo'&&!document.body.classList.contains('ak-interaction-open')){
    if(activePhotoAdvanceCard!==visibleCard){
     if(photoAdvanceTimer)clearTimeout(photoAdvanceTimer);
     activePhotoAdvanceCard=visibleCard;
     photoAdvanceTimer=setTimeout(()=>{
      photoAdvanceTimer=null;
      if(activePhotoAdvanceCard===visibleCard&&visibleCard.isConnected&&getVisibleReelCard()===visibleCard&&!document.body.classList.contains('ak-interaction-open')){
       activePhotoAdvanceCard=null;
       advanceAkAutoReel(visibleCard.querySelector('video')).catch(error=>console.warn('Passage automatique après photo impossible',error));
      }
     },7000);
    }
   }else{
    if(photoAdvanceTimer)clearTimeout(photoAdvanceTimer);
    photoAdvanceTimer=null;activePhotoAdvanceCard=null;
   }
  },{root:feed,threshold:[0,0.65,1]});
  photoCards.forEach(card=>photoAdvanceObserver.observe(card));
 }
 viewObserver=new IntersectionObserver(async entries=>{for(const entry of entries){if(!entry.isIntersecting||entry.intersectionRatio<0.65){const leaving=entry.target,player=leaving.querySelector('video');if(player&&countedViews.has(leaving.dataset.videoId)&&Number(player.currentTime)>0&&(Number(player.dataset.akRecoAccumulated)||0)<Math.max(3,(Number(player.duration)||30)*0.2))akRecoSignal({id:leaving.dataset.videoId,categorie:leaving.dataset.category,createur_id:leaving.dataset.creatorId},'skip');continue;}if(entry.isIntersecting&&entry.intersectionRatio>=0.65){const card=entry.target,id=card.dataset.videoId;if(!id||countedViews.has(id))continue;countedViews.add(id);try{const seenKey='albertka-videos-deja-vues-v1';let seen=[];try{seen=JSON.parse(localStorage.getItem(seenKey)||'[]')}catch(e){seen=[]}if(!seen.includes(id)){seen.unshift(id);localStorage.setItem(seenKey,JSON.stringify(seen.slice(0,500)))}}catch(e){}try{await ensureVisitorSession();const result=await db.functions.invoke('albertka-feed',{body:{action:'view',video_id:id}});if(result.error||result.data?.error)throw result.error||new Error(result.data.error);const n=$('views-'+id);if(n)n.textContent=Number(result.data?.views)||Number(n?.textContent||0)}catch(e){console.warn('Vue non enregistrée',e)}}}},{root:feed,threshold:[0.65]});feed.querySelectorAll('.video[data-video-id]').forEach(card=>viewObserver.observe(card));
}


window.__akStartFeedAfterSplash=()=>{
 const feed=$('feed');if(!feed)return;
 feed.style.visibility='visible';
 try{observeReelsVideos()}catch(error){console.warn('Réactivation du fil après présentation',error)}
 const card=getVisibleReelCard(),player=card?.querySelector('video:not([data-ak-photo="1"])');
 if(player){player.muted=false;const attempt=player.play();if(attempt?.catch)attempt.catch(()=>{player.muted=true;player.play().catch(()=>{})})}
};
async function refreshVideoCounters(id){const r=await db.functions.invoke('albertka-feed',{body:{action:'counters',video_ids:[id]}});if(r.error||r.data?.error)throw r.error||new Error(r.data.error);const v=r.data?.counters?.[0]||{};if($('likes-'+id))$('likes-'+id).textContent=Number(v.likes)||0;if($('comment-count-'+id))$('comment-count-'+id).textContent=Number(v.comments)||0;const card=document.querySelector('.video[data-video-id="'+CSS.escape(String(id))+'"]');if(card){const b=card.querySelector('[data-action="like"]');if(b){b.classList.toggle('liked',!!v.liked);b.setAttribute('aria-pressed',String(!!v.liked));b.firstChild.textContent=v.liked?'♥ ':'♡ '}syncReelActionDock(card)}}
// Ouverture externe : sur Android, proposer puis tenter Chrome depuis le navigateur intégré de Facebook.
// Le lien HTTPS et son paramètre ?video=... restent inchangés pour le partage et les aperçus.
const AK_CHROME_APP_BASE='https://katete474.github.io/gagne-avec-ton-intelligence/';
function akIsFacebookAndroidBrowser(){
 const ua=String(navigator.userAgent||'');
 return /Android/i.test(ua)&&/FBAN|FBAV|FB_IAB|FB4A|FB_IOS/i.test(ua);
}
function akChromeIntentFor(targetUrl){
 const target=new URL(targetUrl,AK_CHROME_APP_BASE);
 target.searchParams.set('ak_chrome_attempt','1');
 const fallback=encodeURIComponent(target.toString());
 return 'intent://'+target.host+target.pathname+target.search+target.hash+
  '#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url='+fallback+';end';
}
window.akOpenInChrome=function(){
 try{
  const target=new URL(location.href);
  target.searchParams.set('ak_chrome_attempt','1');
  location.href=akChromeIntentFor(target.toString());
 }catch(error){console.warn('Ouverture Chrome ALBERT-KA indisponible',error)}
};
function akTryOpenChromeFromFacebook(){
 if(!akIsFacebookAndroidBrowser())return;
 const notice=document.getElementById('akOpenChromeNotice');
 if(notice)notice.style.display='flex';
 const current=new URL(location.href);
 // Un marqueur évite toute boucle si Android ouvre la page de secours dans le même navigateur.
 if(current.searchParams.get('ak_chrome_attempt')==='1')return;
 current.searchParams.set('ak_chrome_attempt','1');
 try{history.replaceState(history.state,'',current.toString())}catch(_){}
 // Tentative unique : si Facebook bloque l'ouverture automatique, le bouton reste disponible.
 setTimeout(()=>{try{location.href=akChromeIntentFor(current.toString())}catch(error){console.info('Facebook a bloqué la redirection automatique vers Chrome',error)}},900);
}
if(document.readyState==='complete')setTimeout(akTryOpenChromeFromFacebook,350);else window.addEventListener('load',()=>setTimeout(akTryOpenChromeFromFacebook,350),{once:true});

let akShareTargetUrl='https://katete474.github.io/gagne-avec-ton-intelligence/',akShareTargetTitle='ALBERT-KA';
window.openAkSharePanel=(videoId=null)=>{
 enterAkExclusivePanel('akSharePanel');$('akMusicPanel')?.classList.add('hidden');
 akShareTargetUrl='https://katete474.github.io/gagne-avec-ton-intelligence/';akShareTargetTitle='ALBERT-KA';
 if(videoId){const card=document.querySelector('.video[data-video-id="'+CSS.escape(String(videoId))+'"]');const url=new URL(akShareTargetUrl);url.searchParams.set('video',String(videoId));akShareTargetUrl=url.toString();akShareTargetTitle='ALBERT-KA — '+(card?.querySelector('.caption')?.textContent?.trim().slice(0,90)||'Vidéo de célébration')}
 const heading=$('akSharePanel')?.querySelector('h2');if(heading)heading.textContent=videoId?'Partager cette vidéo':'Partager l’application';
 const wa=$('akShareWhatsapp');if(wa)wa.href='https://wa.me/?text='+encodeURIComponent('Découvrez '+akShareTargetTitle+' dans ALBERT-KA : '+akShareTargetUrl);
 $('akSharePanel')?.classList.remove('hidden');$('akShareNotice')?.classList.add('hidden')
};
window.closeAkSharePanel=()=>{leaveAkExclusivePanel('akSharePanel');akShareTargetUrl='https://katete474.github.io/gagne-avec-ton-intelligence/';akShareTargetTitle='ALBERT-KA'};
window.openAkSupportPanel=()=>{
 enterAkExclusivePanel('akSupportPanel');
 $('akSharePanel')?.classList.add('hidden');$('akMusicPanel')?.classList.add('hidden');
 const field=$('akSupportMessage');if(field)field.value='';
 $('akSupportNotice')?.classList.add('hidden');
 try{window.startBirthdayMusic?.()}catch(error){console.info('Musique d’assistance indisponible',error)}
 setTimeout(()=> $('akSupportMessage')?.focus(),180);
};
window.closeAkSupportPanel=()=>leaveAkExclusivePanel('akSupportPanel');
window.sendAkSupportMessage=()=>{
 const field=$('akSupportMessage'),notice=$('akSupportNotice'),message=String(field?.value||'').trim();
 if(!message){if(notice){notice.textContent='Veuillez décrire votre problème avant l’envoi.';notice.classList.remove('hidden');notice.classList.add('feed-error')}field?.focus();return}
 const supportNumber='243816419442';
 const body='Bonjour ALBERT-KA, je vous contacte depuis l’application pour signaler un problème.\n\n'+message+'\n\nApplication : https://katete474.github.io/gagne-avec-ton-intelligence/';
 const url='https://wa.me/'+supportNumber+'?text='+encodeURIComponent(body);
 // Le visiteur confirme lui-même l'envoi dans WhatsApp.
 window.open(url,'_blank','noopener,noreferrer');
 if(notice){notice.textContent='WhatsApp est en cours d’ouverture. Vérifiez votre message puis appuyez sur Envoyer.';notice.classList.remove('hidden');notice.classList.remove('feed-error')}
};
window.openAkMusicPanel=()=>{enterAkExclusivePanel('akMusicPanel');$('akSharePanel')?.classList.add('hidden')};
window.closeAkMusicPanel=()=>{leaveAkExclusivePanel('akMusicPanel')};
window.copyAkAppLink=async()=>{const url=akShareTargetUrl;try{if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(url);else{const field=document.createElement('textarea');field.value=url;field.style.position='fixed';field.style.opacity='0';document.body.appendChild(field);field.select();const ok=document.execCommand('copy');field.remove();if(!ok)throw new Error('Copie non autorisée par le navigateur.')}showMsg('akShareNotice','Lien copié. Vous pouvez le coller dans WhatsApp ou ailleurs.')}catch(e){showMsg('akShareNotice','Copie impossible : '+e.message,true)}};
window.shareApp=async function(){
 const shareData={title:akShareTargetTitle||'ALBERT-KA',text:'Découvrez '+(akShareTargetTitle||'ALBERT-KA')+' : regardez et partagez les plus beaux moments de célébration !',url:akShareTargetUrl||'https://katete474.github.io/gagne-avec-ton-intelligence/'};
 const submitForm=document.getElementById('submitCard'),fromSubmit=!!submitForm&&!submitForm.classList.contains('hidden'),fromSharePanel=!!$('akSharePanel')&&!$('akSharePanel').classList.contains('hidden');
 const ownsPause=!fromSubmit&&!fromSharePanel&&!creatorProfileReturnState;if(ownsPause)pauseFeedForCreatorProfile();
 window.startBirthdayMusic?.();
 try{
  if(navigator.share&&(!navigator.canShare||navigator.canShare(shareData))){await navigator.share(shareData)}
  else if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(shareData.url);if(fromSharePanel)showMsg('akShareNotice','Lien ALBERT-KA copié. Vous pouvez le partager.');else alert('Lien ALBERT-KA copié. Vous pouvez le partager sur WhatsApp, Facebook ou ailleurs.')}
  else{const field=document.createElement('textarea');field.value=shareData.url;field.style.position='fixed';field.style.opacity='0';document.body.appendChild(field);field.select();let copied=false;try{copied=document.execCommand('copy')}catch(e){}field.remove();if(fromSharePanel)showMsg('akShareNotice',copied?'Lien ALBERT-KA copié.':'Copie impossible dans ce navigateur.',!copied);else alert(copied?'Lien ALBERT-KA copié.':'Copiez ce lien : '+shareData.url)}
 }catch(e){if(e?.name!=='AbortError')console.warn('Partage de l’application impossible',e)}
 finally{window.stopBirthdayMusic?.();if(fromSubmit)window.closeSubmitForm?.();else if(fromSharePanel)window.closeAkSharePanel();else if(ownsPause)resumeFeedAfterCreatorProfile()}
};
window.downloadVideo=(btn)=>{try{const raw=btn.dataset.videoUrl;if(!raw)throw new Error('Adresse de la vidéo introuvable.');const u=new URL(raw);let name=(btn.dataset.videoName||'video.mp4').replace(/[^a-zA-Z0-9._-]/g,'_');const dot=name.lastIndexOf('.');const base=dot>0?name.slice(0,dot):name;const ext=dot>0?name.slice(dot):'.mp4';name=(base.replace(/_ALBERT-KA$/i,'')+'_ALBERT-KA'+ext);u.searchParams.set('download',name);const a=document.createElement('a');a.href=u.toString();a.download=name;a.rel='noopener';document.body.appendChild(a);a.click();a.remove();}catch(e){alert('Téléchargement impossible : '+e.message)}};
window.loadFeed=loadFeed;
const pendingLikeSync=new Map();
async function syncPendingLike(id,btn,state){
 if(state.running)return;
 state.running=true;
 try{
  await ensureVisitorSession();
  const result=await db.functions.invoke('albertka-feed',{body:{action:'like',video_id:id,liked:state.liked}});
  if(result.error||result.data?.error)throw result.error||new Error(result.data.error);
  state.liked=!!result.data.liked;state.serverLiked=state.liked;
  const count=$('likes-'+id);if(count)count.textContent=Number(result.data.likes)||0;
 }catch(e){
  const count=$('likes-'+id),displayed=Math.max(0,Number(count?.textContent)||0);
  if(state.liked!==state.serverLiked&&count)count.textContent=Math.max(0,displayed+(state.serverLiked?1:-1));
  state.liked=state.serverLiked;
  console.warn('Synchronisation du J’aime impossible :',e.message||e);
 }finally{
  state.running=false;
  const card=document.querySelector('.video[data-video-id="'+CSS.escape(String(id))+'"]');
  const like=card?.querySelector('[data-action="like"]');
  if(like){like.classList.toggle('liked',state.liked);like.setAttribute('aria-pressed',String(state.liked));like.firstChild.textContent=state.liked?'♥ ':'♡ '}
  syncReelActionDock(getVisibleReelCard());
  if(state.liked!==state.serverLiked)syncPendingLike(id,btn,state);
  else pendingLikeSync.delete(id);
 }
}
window.reactVideo=(id,btn)=>{
 const count=$('likes-'+id),card=btn.closest('.video[data-video-id]');
 let state=pendingLikeSync.get(id);
 if(!state){state={liked:btn.classList.contains('liked'),serverLiked:btn.classList.contains('liked'),running:false};pendingLikeSync.set(id,state)}
 const next=!state.liked,shown=Math.max(0,Number(count?.textContent)||0);
 if(next&&card){akRecoSignal({id,categorie:card.dataset.category,createur_id:card.dataset.creatorId},'like')}
 state.liked=next;
 btn.classList.toggle('liked',next);btn.setAttribute('aria-pressed',String(next));btn.firstChild.textContent=next?'♥ ':'♡ ';
 if(count)count.textContent=Math.max(0,shown+(next?1:-1));
 syncReelActionDock(card);
 if(!state.running)syncPendingLike(id,btn,state);
};
let reelInteractionVideo=null,reelInteractionWasPlaying=false,reelInteractionMode='';
function beginReelInteraction(mode,id){
 const card=document.querySelector('.video[data-video-id="'+CSS.escape(String(id))+'"]');
 if(!card)return null;
 const video=card.querySelector('video');
 if(!document.body.classList.contains('ak-interaction-open')){
  reelInteractionVideo=video||null;reelInteractionWasPlaying=!!video&&!video.paused&&!video.ended;
 }
 reelInteractionMode=mode;document.body.classList.add('ak-interaction-open');
 document.querySelectorAll('#feed video').forEach(v=>{v.pause();});
 return card;
}
function endReelInteraction(){
 document.body.classList.remove('ak-interaction-open');reelInteractionMode='';
 const video=reelInteractionVideo,shouldPlay=reelInteractionWasPlaying;
 reelInteractionVideo=null;reelInteractionWasPlaying=false;
 if(shouldPlay&&video?.isConnected){const p=video.play();if(p?.catch)p.catch(()=>{})}
 const card=getVisibleReelCard();if(card)syncReelActionDock(card);
}
let akCommentPanelState=null;
window.closeCommentsPanel=()=>{
 const state=akCommentPanelState;if(!state)return;
 akCommentPanelState=null;
 const box=state.box;
 box.classList.add('hidden');
 if(state.parent&&box.parentElement!==state.parent)state.parent.insertBefore(box,state.nextSibling&&state.nextSibling.parentElement===state.parent?state.nextSibling:null);
 window.stopBirthdayMusic?.();
 leaveAkExclusivePanel(box.id);
};
window.toggleComments=async id=>{
 const box=$('comments-'+id);if(!box)return;
 if(akCommentPanelState?.box===box){window.closeCommentsPanel();return}
 if(akCommentPanelState)window.closeCommentsPanel();
 $('privateMessageCard')?.classList.add('hidden');if($('privateMessageCard'))$('privateMessageCard').dataset.videoId='';activePrivateVideoId=null;
 document.querySelectorAll('.reels-section .video .comments').forEach(other=>other.classList.add('hidden'));
 const card=document.querySelector('.video[data-video-id="'+CSS.escape(String(id))+'"]');if(!card)return;
 const app=document.querySelector('.reels-app');if(!app)return;
 akCommentPanelState={box,parent:box.parentElement,nextSibling:box.nextSibling};
 app.appendChild(box);
 box.classList.remove('hidden');
 enterAkExclusivePanel(box.id);
 let identity=box.querySelector('.comment-identity');
 if(!identity){identity=document.createElement('div');identity.className='comment-identity small muted';identity.style.cssText='margin:4px 0 10px;color:#ffd166;font-weight:800';box.insertBefore(identity,box.firstChild)}
 identity.textContent='Commentaire envoyé en tant que : '+(getActiveCreatorProfile()?.nom_affiche||'Visiteur ALBERT-KA');
 const close=box.querySelector('.comment-panel-close');
 if(close){close.classList.remove('hidden');close.onclick=window.closeCommentsPanel;const actions=box.querySelector('.comment-form .form-action-row');if(actions&&close.parentElement!==actions)actions.appendChild(close)}
 await refreshComments(id);
};
async function refreshComments(id){const result=await db.functions.invoke('albertka-feed',{body:{action:'comments',video_id:id}});const list=$('comments-list-'+id);if(result.error||result.data?.error){list.textContent='Commentaires momentanément indisponibles.';return}const data=result.data?.comments||[];list.innerHTML=data.length?data.map(c=>'<div class="comment"><b>'+esc(c.nom_auteur)+'</b><div>'+esc(c.contenu)+'</div></div>').join(''):'<p class="muted small">Soyez le premier à commenter.</p>';const n=$('comment-count-'+id);if(n)n.textContent=data.length;const card=document.querySelector('.video[data-video-id="'+CSS.escape(String(id))+'"]');if(card)syncReelActionDock(card)}
window.sendComment=async id=>{
 const profile=getActiveCreatorProfile(),name=profile?.nom_affiche||'Visiteur ALBERT-KA',field=$('comment-'+id),body=field?.value.trim()||'',panel=$('comments-'+id);
 if(!body){field?.focus();let n=panel?.querySelector('.comment-send-status');if(n){n.textContent='Écrivez votre commentaire avant de l’envoyer.';n.classList.remove('hidden')}return}
 const send=panel?.querySelector('[data-action="send-comment"]');if(send){if(send.dataset.busy==='1')return;send.dataset.busy='1';send.disabled=true}
 let notice=panel?.querySelector('.comment-send-status');if(!notice&&panel){notice=document.createElement('div');notice.className='comment-send-status hidden';notice.setAttribute('role','status');panel.appendChild(notice)}
 try{await ensureVisitorSession();const result=await db.functions.invoke('albertka-feed',{body:{action:'comment',video_id:id,name,content:body}});if(result.error||result.data?.error)throw result.error||new Error(result.data.error);field.value='';await refreshComments(id);if(notice){notice.textContent='Commentaire envoyé et publié.';notice.classList.remove('hidden')}}catch(error){if(notice){notice.textContent='Envoi impossible : '+(error.message||'Vérifiez votre connexion.');notice.classList.remove('hidden')}}finally{if(send){send.dataset.busy='0';send.disabled=false}}
};

let activePrivateVideoId=null,activeInboxCode='';
function makeCreatorCode(){const chars='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';const bytes=new Uint8Array(4);crypto.getRandomValues(bytes);return Array.from(bytes,b=>chars[b%chars.length]).join('')}

window.openPrivateMessage=id=>{const videoId=String(id||'').trim();if(!videoId)return;const panel=$('privateMessageCard'),card=document.querySelector('.video[data-video-id="'+CSS.escape(videoId)+'"]');document.querySelectorAll('.reels-section .video .comments').forEach(box=>box.classList.add('hidden'));activePrivateVideoId=videoId;panel.dataset.videoId=videoId;enterAkExclusivePanel('privateMessageCard');window.startBirthdayMusic?.();const activeProfile=getActiveCreatorProfile();const senderName=activeProfile?.nom_affiche||'Visiteur ALBERT-KA';$('privateSenderName').value=senderName;$('privateSenderIdentity').textContent='Message envoyé en tant que : '+senderName;const title=$('privateVideoTitle');if(title)title.textContent='À propos de : '+(card?.querySelector('.caption')?.textContent?.trim().slice(0,70)||'cette vidéo');$('privateMessageText').value='';$('privateMessageNotice').classList.add('hidden');$('privateVisitorThread').textContent='Chargement de votre conversation privée…';panel.classList.remove('hidden');loadVisitorPrivateThread();setTimeout(()=>$('privateMessageText')?.focus(),180)};
window.closePrivateMessage=()=>{$('privateMessageCard').dataset.videoId='';activePrivateVideoId=null;window.stopBirthdayMusic?.();leaveAkExclusivePanel('privateMessageCard')};
window.sendPrivateMessage=async()=>{
 const panel=$('privateMessageCard'),name=$('privateSenderName').value.trim()||getActiveCreatorProfile()?.nom_affiche||'Visiteur ALBERT-KA',field=$('privateMessageText'),content=field.value.trim(),videoId=String(activePrivateVideoId||panel.dataset.videoId||reelInteractionVideo?.closest('.video[data-video-id]')?.dataset.videoId||'').trim();
 if(!videoId)return showMsg('privateMessageNotice','Vidéo introuvable. Fermez ce panneau et réessayez depuis une vidéo publiée.',true);
 activePrivateVideoId=videoId;panel.dataset.videoId=videoId;
 if(!content){field.focus();return showMsg('privateMessageNotice','Écrivez votre message avant de l’envoyer.',true)}
 const button=panel.querySelector('.chat-send');if(button?.disabled)return;if(button)button.disabled=true;
 try{await ensureVisitorSession();const {data,error}=await db.functions.invoke('albertka-private-messages',{body:{action:'send',video_id:videoId,name,content}});if(error){let detail=data?.error||error.message;try{const response=error.context;if(response&&typeof response.json==='function'){const payload=await response.json();if(payload?.error)detail=payload.error}}catch(_){}throw new Error(detail)}if(data?.error)throw new Error(data.error);field.value='';await loadVisitorPrivateThread();showMsg('privateMessageNotice','Message envoyé à l’auteur.');$('privateMessageNotice').classList.remove('hidden')}catch(e){showMsg('privateMessageNotice','Envoi impossible : '+(e.message||'Vérifiez votre connexion.'),true)}finally{if(button)button.disabled=false}
};
window.openPrivateInbox=()=>{enterAkExclusivePanel('privateInboxCard');$('privateInboxCard').classList.remove('hidden');$('privateInboxContent').textContent=getActiveCreatorProfile()?.id?'Ouvrez la boîte de réception du profil sélectionné.':'Ouvrez Mon espace et sélectionnez votre profil par nom et photo.'};
window.closePrivateInbox=()=>{leaveAkExclusivePanel('privateInboxCard')};
window.loadPrivateInbox=async()=>{const profile=getActiveCreatorProfile();if(!profile?.id)return $('privateInboxContent').textContent='Sélectionnez d’abord votre profil avec votre nom et votre photo dans Mon espace.';const box=$('privateInboxContent');box.textContent='Chargement de vos conversations…';try{await ensureVisitorSession();const {data,error}=await db.functions.invoke('albertka-private-messages',{body:{action:'inbox',creator_id:profile.id}});if(error)throw new Error(data?.error||error.message);activeInboxCode=profile.id;if(!data.messages?.length){box.textContent='Aucun message privé pour le moment.';return}const groups=new Map();for(const m of data.messages){const key=m.video_id+'_'+(m.visiteur_id||'inconnu');if(!groups.has(key))groups.set(key,[]);groups.get(key).push(m)}box.innerHTML=Array.from(groups.entries()).map(([key,items])=>{const id=items[0].video_id,visitorId=items[0].visiteur_id;return '<div class="item"><h3>'+esc(items[0].videos?.titre||'Votre vidéo')+'</h3>'+items.slice().reverse().map(m=>'<div class="comment"><b>'+esc(m.nom_expediteur)+' · '+(m.role_expediteur==='auteur'?'Vous':'Visiteur')+'</b><div>'+esc(m.contenu)+'</div><small class="muted">'+new Date(m.created_at).toLocaleString('fr-FR')+'</small></div>').join('')+'<label>Répondre à ce visiteur en privé</label><textarea class="field" id="private-reply-'+key+'" maxlength="2000" placeholder="Votre réponse…"></textarea><button type="button" data-private-reply="1" data-video="'+id+'" data-visitor="'+visitorId+'">Envoyer la réponse</button></div>'}).join('');box.querySelectorAll('[data-private-reply]').forEach(button=>button.addEventListener('click',()=>replyPrivateMessage(button.dataset.video,button.dataset.visitor)))}catch(e){box.textContent='Impossible d’ouvrir la boîte : '+e.message}};
window.replyPrivateMessage=async(videoId,visitorId)=>{const key=videoId+'_'+visitorId,input=$('private-reply-'+key),content=input?.value.trim();if(!content)return;try{const {data,error}=await db.functions.invoke('albertka-private-messages',{body:{action:'reply',creator_id:activeInboxCode,video_id:videoId,visitor_id:visitorId,content}});if(error)throw new Error(data?.error||error.message);await loadPrivateInbox()}catch(e){alert('Réponse non envoyée : '+e.message)}};
window.loadVisitorPrivateThread=async()=>{const box=$('privateVisitorThread');try{await ensureVisitorSession();const {data,error}=await db.functions.invoke('albertka-private-messages',{body:{action:'thread',video_id:activePrivateVideoId}});if(error)throw new Error(data?.error||error.message);if(!data.messages?.length){box.textContent='Vous n’avez pas encore de message dans cette conversation.';return}box.innerHTML=data.messages.map(m=>'<div class="comment"><b>'+esc(m.role_expediteur==='auteur'?'Auteur':m.nom_expediteur)+'</b><div>'+esc(m.contenu)+'</div><small class="muted">'+new Date(m.created_at).toLocaleString('fr-FR')+'</small></div>').join('');box.scrollTop=box.scrollHeight}catch(e){box.textContent='Conversation indisponible : '+e.message}};

let visitorSessionPromise=null;
async function ensureVisitorSession(){if(visitorSessionPromise)return visitorSessionPromise;const task=(async()=>{let {data:{session},error:sessionError}=await db.auth.getSession();if(sessionError)throw sessionError;if(session?.user?.is_anonymous===true)return session;if(session){const {error:outError}=await db.auth.signOut();if(outError)throw outError}const {data,error}=await db.auth.signInAnonymously();if(error)throw error;if(!data?.session?.user?.is_anonymous)throw new Error('Impossible de créer une session visiteur anonyme. Vérifiez le fournisseur Anonyme dans Supabase.');return data.session})();visitorSessionPromise=task;try{return await task}finally{if(visitorSessionPromise===task)visitorSessionPromise=null}}
async function checkAdmin(){const {data:{session},error:sessionError}=await db.auth.getSession();if(sessionError)throw sessionError;const u=session?.user;if(!u)return false;const {data,error}=await db.from('admins').select('user_id').eq('user_id',u.id).maybeSingle();if(error)throw error;if(!data)return false;adminUser=u;return true}
const ACTIVE_CREATOR_PROFILE_KEY='albertka_active_creator_profile_v1';
function getActiveCreatorProfile(){try{return JSON.parse(localStorage.getItem(ACTIVE_CREATOR_PROFILE_KEY)||'null')}catch(_){return null}}
const akHeaderCreatorCache=new Map();
function paintHeaderCreator(profile){
 const button=$('headerActiveProfileButton'),image=$('headerActiveProfileImage'),fallback=$('headerActiveProfileFallback');
 if(!button||!image||!fallback)return;
 button.classList.remove('hidden');
 const name=String(profile?.nom_affiche||profile?.nom_createur||'ALBERT-KA');
 fallback.textContent=name.trim().split(/\\s+/).slice(0,2).map(x=>x[0]||'').join('').toUpperCase()||'AK';
 const avatar=profile?.avatar_url||'';
 if(avatar){if(image.src!==avatar)image.src=avatar;image.hidden=false;fallback.hidden=true;image.onerror=()=>{image.hidden=true;fallback.hidden=false}}
 else{image.hidden=true;image.removeAttribute('src');fallback.hidden=false}
}
function syncHeaderAvatarWithVisibleVideo(){
 const card=getVisibleReelCard();
 if(!card){const active=getActiveCreatorProfile();if(active?.id)paintHeaderCreator(active);return}
 const creatorId=card.dataset.creatorId||'',name=card.dataset.creatorName||'ALBERT-KA';
 const cached=akHeaderCreatorCache.get(creatorId);
 if(cached){paintHeaderCreator(cached);return}
 paintHeaderCreator({nom_affiche:name,avatar_url:card.dataset.creatorAvatar||''});
 if(!creatorId||akHeaderCreatorCache.has(creatorId)||card.dataset.creatorAvatar)return;
 akHeaderCreatorCache.set(creatorId,{nom_affiche:name,avatar_url:''});
 db.from('createurs').select('id,nom_affiche,avatar_url').eq('id',creatorId).maybeSingle().then(({data,error})=>{
  if(error||!data)return;
  const profile={nom_affiche:data.nom_affiche||name,avatar_url:data.avatar_url||''};
  akHeaderCreatorCache.set(creatorId,profile);
  if(getVisibleReelCard()?.dataset.creatorId===creatorId)paintHeaderCreator(profile);
 }).catch(()=>{});
}
function updateHeaderActiveProfile(){syncHeaderAvatarWithVisibleVideo()}
 window.openVisibleCreatorProfile=()=>{const card=getVisibleReelCard(),creatorId=card?.dataset.creatorId||getActiveCreatorProfile()?.id;if(creatorId)window.openCreatorProfile(creatorId);else window.openCreatorSpace?.()};
function setActiveCreatorProfile(profile,code='',method='name'){try{if(profile?.id&&profile?.nom_affiche){localStorage.setItem(ACTIVE_CREATOR_PROFILE_KEY,JSON.stringify({id:profile.id,nom_affiche:profile.nom_affiche,avatar_url:profile.avatar_url||'',method:method||'name'}));}else localStorage.removeItem(ACTIVE_CREATOR_PROFILE_KEY)}catch(_){}updateHeaderActiveProfile()}
function restoreActiveProfileForSubmit(){updateHeaderActiveProfile();const p=getActiveCreatorProfile();if(!p?.id||!p?.nom_affiche)return;window.selectedExistingCreatorProfile=p;window.selectedExistingCreatorMethod=p.method||'name';window.selectedExistingCreatorCode=p.code||''; $('submitCard').dataset.creatorMode='existing';$('existingProfileSearchBox').classList.remove('hidden');$('newProfileNameBox').classList.add('hidden');$('submitExistingProfileBtn').classList.add('active');$('submitNewProfileBtn').classList.remove('active');$('existingProfileSelected').textContent='Profil actif sur ce téléphone : '+p.nom_affiche;$('submitProfileModeHint').textContent='Ce profil est déjà actif sur ce téléphone. Pour en changer, recherchez et sélectionnez un autre profil.';}
window.selectedExistingCreatorProfile=null;window.selectedExistingCreatorMethod='';window.selectedExistingCreatorCode='';
let creatorProfileSearchTimer=null, creatorProfileSearchResults=[], creatorProfileSearchRequestId=0;
const creatorProfileSearchCache=new Map();
function renderCreatorProfileResults(target){
 const box=$(target);if(!box)return;
 box.classList.add('ak-profile-results-list');
 if(!creatorProfileSearchResults.length){box.innerHTML='<p class="small muted">Aucun profil à afficher.</p>';return}
 box.innerHTML=creatorProfileSearchResults.map((p,index)=>{
  const selected=window.selectedExistingCreatorProfile?.id===p.id;
  const details=[p.ville||p.localisation||'',p.created_at?'Créé le '+new Date(p.created_at).toLocaleDateString('fr-FR'):'',p.bloque?'Profil temporairement bloqué':''].filter(Boolean);
  return '<button type="button" class="item creator-search-result ak-profile-result" data-creator-id="'+esc(p.id)+'" aria-pressed="'+selected+'"><span class="ak-profile-rank">'+(index+1)+'</span>'+(p.avatar_url?'<img src="'+esc(p.avatar_url)+'" alt="" loading="lazy">':'<span class="ak-profile-placeholder">👤</span>')+'<span class="ak-profile-result-info"><b>'+esc(p.nom_affiche||'Profil sans nom')+'</b>'+details.map(d=>'<small>'+esc(d)+'</small>').join('')+'<small class="ak-profile-select-hint">'+(selected?'✓ Profil sélectionné':'Toucher pour sélectionner ce profil')+'</small></span></button>';
 }).join('');
 box.querySelectorAll('[data-creator-id]').forEach(button=>button.addEventListener('click',()=>selectCreatorProfile(button.dataset.creatorId)));
}
function selectCreatorProfile(id){const profile=creatorProfileSearchResults.find(p=>p.id===id);if(!profile)return;if(window.selectedExistingCreatorProfile?.id===id){window.selectedExistingCreatorProfile=null;window.selectedExistingCreatorMethod='';window.selectedExistingCreatorCode='';setActiveCreatorProfile(null);$('payerName').value='';$('existingProfileSelected').textContent='Aucun profil sélectionné.';}else{window.selectedExistingCreatorProfile=profile;window.selectedExistingCreatorMethod='name';window.selectedExistingCreatorCode='';setActiveCreatorProfile(profile,window.selectedExistingCreatorCode,window.selectedExistingCreatorMethod);$('payerName').value=profile.nom_affiche||'';$('existingProfileSelected').textContent='Profil sélectionné : '+(profile.nom_affiche||'Profil sans nom');}renderCreatorProfileResults('existingProfileResults');renderCreatorProfileResults('creatorResultsList');if(window.selectedExistingCreatorProfile?.id===id)closeCreatorResults();}
function openCreatorResults(){if(!creatorProfileSearchResults.length)return;$('creatorResultsCount').textContent=creatorProfileSearchResults.length+' profil(s) trouvé(s). Touchez directement votre photo et votre nom pour sélectionner votre profil.';$('creatorResultsModal').style.display='flex';$('creatorResultsModal').classList.remove('hidden');renderCreatorProfileResults('creatorResultsList');}
function closeCreatorResults(){$('creatorResultsModal').style.display='none';$('creatorResultsModal').classList.add('hidden');}
$('openCreatorResults')?.addEventListener('click',openCreatorResults);$('closeCreatorResults')?.addEventListener('click',closeCreatorResults);$('creatorResultsModal')?.addEventListener('click',e=>{if(e.target===$('creatorResultsModal'))closeCreatorResults();});
function setCreatorSearchStatus(message,loading=false){const box=$('existingProfileResults');if(!box)return;if(loading){box.innerHTML='<div class="creator-search-loading" role="status" aria-live="polite"><span class="creator-search-spinner" aria-hidden="true"></span><span>'+esc(message)+'</span></div>';}else{box.textContent=message;}}
window.searchExistingCreatorProfiles=async()=>{
 const requestId=++creatorProfileSearchRequestId,name=$('existingProfileName')?.value.trim()||'',query=normalizeCreatorSearch(name);
 window.selectedExistingCreatorProfile=null;window.selectedExistingCreatorMethod='name';window.selectedExistingCreatorCode='';$('payerName').value='';$('existingProfileSelected').textContent='';window.lastCreatorSearchMethod='name';
 if(query.length<2){setCreatorSearchStatus('Saisissez au moins 2 lettres du nom.');return}
 const cached=creatorProfileSearchCache.get(query);
 if(cached){
  creatorProfileSearchResults=cached.slice();
  setCreatorSearchStatus(cached.length+' profil(s) trouvé(s). Touchez votre profil.');
  renderCreatorProfileResults('existingProfileResults');
  $('openCreatorResults')?.classList.add('hidden');closeCreatorResults();return;
 }
 // Affiche immédiatement les correspondances déjà reçues pour le début du nom,
 // puis actualise avec le résultat serveur sans bloquer la saisie.
 const parentKey=[...creatorProfileSearchCache.keys()].filter(k=>query.startsWith(k)&&k.length>=2).sort((a,b)=>b.length-a.length)[0];
 if(parentKey){
  const local=creatorProfileSearchCache.get(parentKey).filter(p=>creatorSearchScore(query,normalizeCreatorSearch(p.nom_affiche||''))>=55).slice(0,40);
  if(local.length){creatorProfileSearchResults=local;setCreatorSearchStatus(local.length+' résultat(s) rapide(s), vérification en cours…');renderCreatorProfileResults('existingProfileResults');}
  else setCreatorSearchStatus('Recherche des profils correspondants…',true);
 }else setCreatorSearchStatus('Recherche des profils correspondants…',true);
 try{
  await ensureVisitorSession();
  const {data,error}=await db.functions.invoke('albertka-creator-space',{body:{action:'lookup_profiles',method:'name',name}});
  if(requestId!==creatorProfileSearchRequestId)return;
  if(error)throw new Error(data?.error||error.message);
  if(data?.error)throw new Error(data.error);
  creatorProfileSearchResults=Array.isArray(data?.profiles)?data.profiles:[];
  creatorProfileSearchResults=creatorProfileSearchResults.filter(p=>p?.id&&p?.nom_affiche)
   .map(p=>({...p,_score:creatorSearchScore(query,normalizeCreatorSearch(p.nom_affiche))}))
   .filter(p=>p._score>=55).sort((a,b)=>b._score-a._score).slice(0,40);
  creatorProfileSearchCache.set(query,creatorProfileSearchResults);
  while(creatorProfileSearchCache.size>60)creatorProfileSearchCache.delete(creatorProfileSearchCache.keys().next().value);
  if(!creatorProfileSearchResults.length){setCreatorSearchStatus('Aucun profil trouvé. Essayez d’autres lettres du nom.');$('openCreatorResults')?.classList.add('hidden');closeCreatorResults();return}
  setCreatorSearchStatus(creatorProfileSearchResults.length+' profil(s) trouvé(s). Touchez votre photo et votre nom pour sélectionner votre profil.');
  renderCreatorProfileResults('existingProfileResults');$('openCreatorResults')?.classList.add('hidden');closeCreatorResults();
 }catch(e){if(requestId!==creatorProfileSearchRequestId)return;setCreatorSearchStatus('Recherche impossible : '+(e.message||'connexion indisponible'))}
};
function scheduleCreatorProfileSearch(method){clearTimeout(creatorProfileSearchTimer);creatorProfileSearchRequestId++;setCreatorSearchStatus('Recherche rapide des profils…',true);creatorProfileSearchTimer=setTimeout(()=>window.searchExistingCreatorProfiles(method),450)}

$('existingProfileName')?.addEventListener('input',()=>{const v=$('existingProfileName').value.trim();window.selectedExistingCreatorProfile=null;window.selectedExistingCreatorCode='';$('payerName').value='';$('existingProfileSelected').textContent='';if(v.length>=2){scheduleCreatorProfileSearch('name')}else{clearTimeout(creatorProfileSearchTimer);creatorProfileSearchRequestId++;setCreatorSearchStatus('Saisissez au moins 2 lettres de votre nom.');}});
$('searchCreatorByCode')?.addEventListener('click',()=>window.searchExistingCreatorProfiles('code'));
$('searchCreatorByName')?.addEventListener('click',()=>window.searchExistingCreatorProfiles('name'));
window.setCreatorSubmitMode=(mode)=>{if(!['existing','new'].includes(mode))return;const form=$('submitCard');form.dataset.creatorMode=mode;$('newProfileNameBox').classList.toggle('hidden',mode!=='new');$('existingProfileSearchBox').classList.toggle('hidden',mode!=='existing');closeCreatorResults();creatorProfileSearchResults=[];$('openCreatorResults')?.classList.add('hidden');$('payerName').required=mode==='new';$('newCreatorAvatarFile').required=mode==='new';$('payerName').value='';$('existingProfileName').value='';$('existingProfileResults').textContent='Saisissez les premières lettres de votre nom.';$('existingProfileSelected').textContent='';window.selectedExistingCreatorProfile=null;window.selectedExistingCreatorMethod='';window.selectedExistingCreatorCode='';creatorProfileSearchResults=[];closeCreatorResults();$('openCreatorResults')?.classList.add('hidden');$('submitExistingProfileBtn').classList.toggle('active',mode==='existing');$('submitNewProfileBtn').classList.toggle('active',mode==='new');$('submitProfileModeHint').textContent=mode==='existing'?'Retrouvez votre profil en saisissant votre nom.':'Indiquez votre nom et ajoutez votre photo de profil. Aucun code secret ne sera demandé.';$('submitMsg').classList.add('hidden');};
$('submitExistingProfileBtn')?.addEventListener('click',()=>window.setCreatorSubmitMode('existing'));
$('submitNewProfileBtn')?.addEventListener('click',()=>window.setCreatorSubmitMode('new'));
$('searchCreatorByCode')?.addEventListener('click',()=>window.searchExistingCreatorProfiles('code'));
$('searchCreatorByName')?.addEventListener('click',()=>window.searchExistingCreatorProfiles('name'));

function resetCreatorSubmitMode(){const form=$('submitCard');delete form.dataset.creatorMode;$('newProfileNameBox').classList.add('hidden');$('existingProfileSearchBox').classList.add('hidden');$('payerName').required=false;$('newCreatorAvatarFile').required=false;$('newCreatorAvatarFile').value='';$('payerName').value='';$('existingProfileName').value='';$('existingProfileResults').textContent='Saisissez les premières lettres de votre nom.';$('existingProfileSelected').textContent='';window.selectedExistingCreatorProfile=null;window.selectedExistingCreatorMethod='';window.selectedExistingCreatorCode='';$('submitExistingProfileBtn').classList.remove('active');$('submitNewProfileBtn').classList.remove('active');$('submitProfileModeHint').textContent='Choisissez une option pour continuer.';}
window.openSubmit=()=>{const form=$('submitCard');if(form){document.body.classList.add('ak-submit-open');resetCreatorSubmitMode();resetSubmissionType();pauseFeedForSubmit();form.classList.remove('hidden');form.scrollIntoView({behavior:'smooth',block:'start'});window.startBirthdayMusic?.();}};
function resetSubmissionType(){$('submitCard').dataset.submitStage='choice';$('submitTypeChooser')?.classList.remove('hidden');$('submissionFormContent')?.classList.add('hidden');$('videoOnlyFields')?.classList.remove('hidden');$('photoOnlyFields')?.classList.add('hidden');$('submissionTypeLabel').textContent='Publication d’une vidéo';$('submitCard').dataset.submissionType='';$('submitBtn').classList.remove('hidden');$('submitBtn').textContent='Soumettre la vidéo';$('submitPhotoBtn')?.classList.add('hidden');$('photoReadyMsg')?.classList.add('hidden');}
window.selectSubmissionType=(type)=>{if(!['video','photo'].includes(type))return;const photo=type==='photo';$('submitCard').dataset.submitStage='form';$('submitCard').dataset.submissionType=type;$('submitTypeChooser').classList.add('hidden');$('submissionFormContent').classList.remove('hidden');$('videoOnlyFields').classList.toggle('hidden',photo);$('photoOnlyFields').classList.toggle('hidden',!photo);$('submissionTypeLabel').textContent=photo?'Publication d’une photo avec musique':'Publication d’une vidéo';$('submitCard').querySelector('.submit-heading h2').textContent=photo?'Publier une photo avec musique':'Soumettre une vidéo';$('submitBtn').classList.toggle('hidden',photo);$('submitPhotoBtn')?.classList.add('hidden');resetCreatorSubmitMode();$('submitCard').scrollTop=0;};
window.backToSubmissionType=()=>{$('submitCard').dataset.submitStage='choice';resetCreatorSubmitMode();selectedVideoFile=null;videoDuration=0;celebrationPhotoReady=false;$('videoFile').value='';$('cameraCaptureFile').value='';$('celebrationPhotoFile').value='';$('submitPhotoBtn')?.classList.add('hidden');$('photoReadyMsg')?.classList.add('hidden');$('submitTypeChooser').classList.remove('hidden');$('submissionFormContent').classList.add('hidden');$('submitCard').dataset.submissionType='';$('submitCard').querySelector('.submit-heading h2').textContent='Soumettre une publication';};
window.closeVideoSourceChooser=()=>{};
function openVideoSubmitForm(){/* Le retour de la galerie ou de la caméra ne doit jamais réinitialiser le formulaire : le mode choisi, le profil sélectionné et les champs saisis restent intacts. */document.body.classList.add('ak-submit-open');pauseFeedForSubmit();$('submitCard').classList.remove('hidden');$('submitCard').scrollIntoView({behavior:'smooth',block:'start'});window.startBirthdayMusic?.();}
window.chooseVideoSource=(mode)=>{const input=$(mode==='camera'?'cameraCaptureFile':'videoFile');if(!input){showMsg('submitMsg','Impossible d’ouvrir la caméra ou la galerie. Rechargez l’application.',true);return;}input.value='';try{input.click()}catch(e){showMsg('submitMsg','Impossible d’ouvrir le sélecteur vidéo : '+e.message,true)}};
// Les boutons du sélecteur utilisent leurs gestionnaires HTML uniques (pas de double ouverture).
let myVideosSearchTimer=null;window.openMyVideos=()=>{enterAkExclusivePanel('myVideosCard');$('myVideosCard').classList.remove('hidden');$('myVideosName').value='';$('myVideosResults').innerHTML='Tapez au moins 2 lettres : la recherche démarrera automatiquement.';window.startBirthdayMusic?.()};$('myVideosName').addEventListener('input',()=>{clearTimeout(myVideosSearchTimer);const q=$('myVideosName').value.trim();if(q.length<2){$('myVideosResults').textContent='Tapez au moins 2 lettres de votre nom.';return}myVideosSearchTimer=setTimeout(()=>window.findMyVideos(),250)});window.closeMyVideos=()=>{window.closeMyVideoClip?.();document.querySelectorAll("#myVideosResults video").forEach(v=>v.pause());leaveAkExclusivePanel('myVideosCard')};// Normalisation des noms : accents, ponctuation et petites fautes de frappe.
function normalizeCreatorSearch(value){
 return String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('fr').replace(/[^a-z0-9]+/g,' ').trim().replace(/\s+/g,' ');
}
function creatorSearchDistance(a,b){
 if(Math.abs(a.length-b.length)>3)return 99;
 let prev=Array.from({length:b.length+1},(_,i)=>i);
 for(let i=1;i<=a.length;i++){const cur=[i];for(let j=1;j<=b.length;j++)cur[j]=Math.min(cur[j-1]+1,prev[j]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));prev=cur}
 return prev[b.length];
}
function creatorSearchScore(query,candidate){
 if(!query||!candidate)return 0;
 if(candidate===query)return 100;
 if(candidate.includes(query))return 94;
 if(query.includes(candidate)&&candidate.length>=3)return 82;
 let best=0;
 for(const q of query.split(' ')){if(q.length<2)continue;for(const c of candidate.split(' ')){if(c.length<2)continue;const d=creatorSearchDistance(q,c);const score=d<=1&&q.length>=4?88:d<=2&&q.length>=7?76:0;if(score>best)best=score}}
 return best;
}
let myVideosFound=[];
window.findMyVideos=async()=>{
 const name=$('myVideosName').value.trim();
 if(name.length<2)return $('myVideosResults').textContent='Tapez au moins 2 lettres de votre nom.';
 const box=$('myVideosResults');box.textContent='Recherche des vidéos…';
 const query=normalizeCreatorSearch(name);
 let data=[],from=0,pageSize=500;
 try{
  while(true){
   const {data:page,error}=await db.from('videos').select('id,titre,description,fichier_path,statut,created_at,nom_createur,createur_id').eq('statut','publiee').order('created_at',{ascending:false}).range(from,from+pageSize-1);
   if(error)throw error;data=data.concat(page||[]);if(!page||page.length<pageSize)break;from+=pageSize;
  }
 }catch(error){box.textContent='Recherche impossible : '+error.message;return}
 myVideosFound=data.map(v=>({...v,_score:creatorSearchScore(query,normalizeCreatorSearch(v.nom_createur))})).filter(v=>v._score>=70).sort((a,b)=>b._score-a._score||new Date(b.created_at)-new Date(a.created_at)).slice(0,100).map(v=>({...v,is_photo:/\\.(jpe?g|png|webp|gif|avif)$/i.test(v.fichier_path||''),url:db.storage.from('albertka-videos').getPublicUrl(v.fichier_path).data.publicUrl}));
 if(!myVideosFound.length){box.innerHTML='Aucune vidéo publiée trouvée pour ce nom.';return}
 box.innerHTML='<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-top:12px">'+myVideosFound.map((v,i)=>'<button type="button" data-my-video-index="'+i+'" style="min-width:0;padding:7px;border:1px solid #34415a;border-radius:12px;background:#111a2b;color:#fff;text-align:left;overflow:hidden">'+(v.is_photo?'<img loading="lazy" src="'+esc(v.url)+'" alt="Photo" style="display:block;width:100%;aspect-ratio:9/13;object-fit:cover;border-radius:8px;background:#000">':'<video muted playsinline preload="metadata" src="'+esc(v.url)+'#t=0.1" style="display:block;width:100%;aspect-ratio:9/13;object-fit:cover;border-radius:8px;background:#000;pointer-events:none"></video>')+'<b style="display:block;margin-top:6px;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+esc(v.titre||(v.is_photo?'Photo':'Vidéo'))+'</b><span style="font-size:11px;color:#b8c3d8">'+new Date(v.created_at).toLocaleDateString('fr-FR')+' · Ouvrir</span></button>').join('')+'</div>';
};
$('myVideosResults').addEventListener('click',event=>{
 const button=event.target.closest('[data-my-video-index]');if(!button)return;
 openMyVideoClip(Number(button.dataset.myVideoIndex));
});
window.openMyVideoClip=index=>{
 const v=myVideosFound[index];if(!v)return;
 const viewer=$('myVideoViewer'),player=$('myVideoViewerPlayer'),image=$('myVideoViewerImage');
 $('myVideoViewerTitle').textContent=v.titre||(v.is_photo?'Photo':'Vidéo');
 viewer.classList.remove('hidden');viewer.style.display='flex';
 if(v.is_photo){player.pause();player.removeAttribute('src');player.load();player.style.display='none';image.src=v.url;image.style.display='block';return}
 image.removeAttribute('src');image.style.display='none';player.style.display='block';player.pause();player.src=v.url;player.load();
 const p=player.play();if(p?.catch)p.catch(()=>{});
};
window.closeMyVideoClip=()=>{
 const viewer=$('myVideoViewer'),player=$('myVideoViewerPlayer'),image=$('myVideoViewerImage');
 player.pause();player.removeAttribute('src');player.load();image.removeAttribute('src');image.style.display='none';player.style.display='block';
 viewer.style.display='none';viewer.classList.add('hidden');
 window.startBirthdayMusic?.();
};

let activePublicCreatorId=null,creatorVideoOffset=0,activeCreatorCode="";
async function creatorSpaceApi(action,body={}){
 const {data:{session:currentSession},error:sessionError}=await db.auth.getSession();if(sessionError)throw sessionError;
 if(currentSession&&currentSession.user?.is_anonymous!==true)throw new Error("Pour protéger votre session administrateur, ouvrez ALBERT-KA dans un autre onglet ou utilisez une session visiteur pour accéder à Mon espace.");
 const activeProfile=getActiveCreatorProfile();if(["creator_dashboard","creator_update","creator_followers"].includes(action)&&!body.creator_id&&activeProfile?.id)body={...body,creator_id:activeProfile.id};
 await ensureVisitorSession();const {data,error}=await db.functions.invoke("albertka-creator-space",{body:{action,...body}});
 if(error)throw new Error(data?.error||error.message||"Service temporairement indisponible.");if(data?.error)throw new Error(data.error);return data||{};
}
// Dans les espaces créateur, une vidéo prend la priorité sur la mélodie de fond.
document.addEventListener("playing",event=>{
 const v=event.target;if(!(v instanceof HTMLVideoElement))return;
 if(v.closest("#creatorSpaceCard,#myVideosCard,#creatorProfileCard")){
  document.querySelectorAll("#creatorSpaceCard video,#myVideosCard video,#creatorProfileCard video").forEach(other=>{if(other!==v&&!other.paused)other.pause()});
  window.pauseBirthdayMusic?.();
 }
},true);
document.addEventListener("pause",event=>{
 const v=event.target;if(!(v instanceof HTMLVideoElement))return;
 if(v.closest("#creatorSpaceCard,#myVideosCard,#creatorProfileCard")){
  setTimeout(()=>{
   const overlay=document.querySelector("#creatorSpaceCard:not(.hidden),#myVideosCard:not(.hidden),#creatorProfileCard:not(.hidden)");
   const playing=[...document.querySelectorAll("video")].some(x=>!x.paused&&!x.ended);
   if(overlay&&!playing)window.startBirthdayMusic?.();
  },80);
 }
},true);
document.addEventListener("ended",event=>{
 const v=event.target;if(!(v instanceof HTMLVideoElement))return;
 if(v.closest("#creatorSpaceCard,#myVideosCard,#creatorProfileCard")){
  const overlay=document.querySelector("#creatorSpaceCard:not(.hidden),#myVideosCard:not(.hidden),#creatorProfileCard:not(.hidden)");
  if(overlay)window.startBirthdayMusic?.();
 }
},true);
function creatorNotice(id,message,bad=false){const e=$(id);if(!e)return;e.textContent=message;e.classList.remove("hidden");e.classList.toggle("error",!!bad)}
window.openCreatorSpace=()=>{enterAkExclusivePanel("creatorSpaceCard");$("creatorSpaceCard").classList.remove("hidden");$("creatorSpaceLogin").classList.remove("hidden");$("creatorSpaceDashboard").classList.add("hidden");$("creatorSpaceLoginMsg").classList.add("hidden");$("creatorSpaceResults").innerHTML="";const active=getActiveCreatorProfile();$("creatorSpaceName").value=active?.nom_affiche||"";window.startBirthdayMusic?.();if(active?.id)window.loadCreatorDashboard().catch(e=>creatorNotice("creatorSpaceLoginMsg",e.message,true))};
window.closeCreatorSpace=()=>{leaveAkExclusivePanel("creatorSpaceCard")};
window.searchCreatorSpaceProfiles=async()=>{
 const name=$("creatorSpaceName").value.trim(),box=$("creatorSpaceResults");box.textContent="Recherche des profils…";
 if(name.length<2){box.textContent="Saisissez au moins 2 lettres.";return}
 try{await ensureVisitorSession();const {data,error}=await db.functions.invoke("albertka-creator-space",{body:{action:"lookup_profiles",method:"name",name}});
 if(error)throw new Error(data?.error||error.message);const profiles=Array.isArray(data?.profiles)?data.profiles:[];
 if(!profiles.length){box.textContent="Aucun profil trouvé.";return}
 box.innerHTML=profiles.map(p=>'<button type="button" class="item creator-search-result ak-profile-result" data-profile-id="'+esc(p.id)+'">'+(p.avatar_url?'<img src="'+esc(p.avatar_url)+'" alt="" loading="lazy">':'<span class="ak-profile-placeholder">👤</span>')+'<span class="creator-profile-result-name">'+esc(p.nom_affiche||"Profil")+'</span></button>').join("");
 box.querySelectorAll("[data-profile-id]").forEach(b=>b.addEventListener("click",()=>{const p=profiles.find(x=>x.id===b.dataset.profileId);if(!p)return;setActiveCreatorProfile(p,"","name");window.loadCreatorDashboard()}));
 }catch(e){box.textContent="Recherche impossible : "+e.message}
};
window.loadCreatorDashboard=async()=>{
 const profile=getActiveCreatorProfile();if(!profile?.id)return creatorNotice("creatorSpaceLoginMsg","Recherchez votre nom et sélectionnez votre photo.");
 creatorNotice("creatorSpaceLoginMsg","Ouverture de votre espace…");
 try{const data=await creatorSpaceApi("creator_dashboard",{creator_id:profile.id});
  $("creatorSpaceLogin").classList.add("hidden");$("creatorSpaceDashboard").classList.remove("hidden");$("creatorDashboardName").textContent=data.profile.nom_affiche||"Mon profil";$("creatorEditName").value=data.profile.nom_affiche||"";$("creatorEditBio").value=data.profile.bio||"";
  const avatar=$("creatorAvatarPreview"),fallback=$("creatorAvatarFallback");if(data.profile.avatar_url){avatar.src=data.profile.avatar_url;avatar.classList.remove("hidden");fallback.classList.add("hidden")}else{avatar.removeAttribute("src");avatar.classList.add("hidden");fallback.classList.remove("hidden")}
  const s=data.stats||{};$("creatorStats").innerHTML=[["Vidéos",s.videos_count],["Abonnés",s.followers_count],["Vues",s.views_count],["J’aime",s.likes_count]].map(([label,value])=>'<div class="creator-stat"><b>'+Number(value||0).toLocaleString("fr-FR")+'</b><span>'+label+'</span></div>').join("");
  $("creatorFollowers").innerHTML="";$("creatorMyFollowsDashboard").innerHTML="";await loadMyFollows();
 }catch(e){creatorNotice("creatorSpaceLoginMsg",e.message,true)}
};
window.loadMyPublications=async()=>{
 const box=$("creatorMyPublications");if(!box)return;
 box.textContent="Chargement de vos publications…";
 try{
  const data=await creatorSpaceApi("my_publications",{offset:0,limit:50});
  const videos=data.videos||[];
  if(!videos.length){box.textContent="Vous n’avez pas encore de publication enregistrée depuis ce téléphone.";return}
  box.innerHTML=videos.map(v=>'<article class="creator-list-item" data-my-publication="'+esc(v.id)+'"><b>'+esc(v.titre||(v.is_photo?"Photo de célébration":"Vidéo de célébration"))+'</b><div class="small muted">'+new Date(v.created_at).toLocaleDateString("fr-FR")+' · '+esc(v.statut||"")+'</div><button type="button" class="danger" onclick="deleteMyPublication(\''+esc(v.id)+'\')">Supprimer ma publication</button></article>').join("");
 }catch(e){box.textContent="Impossible de charger vos publications : "+(e.message||e)}
};
window.deleteMyPublication=async(id)=>{
 if(!id||!confirm("Supprimer définitivement votre publication ? Le fichier et ses interactions seront également supprimés. Cette action est irréversible."))return;
 try{
  const {data,error}=await db.functions.invoke("albertka-admin-delete-video",{body:{video_id:id}});
  if(error){let detail=error.message;try{const j=await error.context?.json();if(j?.error)detail=j.error}catch(_){}throw new Error(detail)}
  if(data?.error)throw new Error(data.error);
  document.querySelector('[data-my-publication="'+CSS.escape(id)+'"]')?.remove();
  document.querySelector('#feed .video[data-video-id="'+CSS.escape(id)+'"]')?.remove();
  const box=$("creatorMyPublications");
  if(box&&!box.querySelector("[data-my-publication]"))box.textContent="Aucune publication restante.";
  alert("Votre publication a été supprimée définitivement.");
  creatorSpaceApi("creator_dashboard",{creator_id:getActiveCreatorProfile()?.id}).then(data=>{
   const stats=data.stats||{};
   $("creatorStats").innerHTML=[["Vidéos",stats.videos_count],["Abonnés",stats.followers_count],["Vues",stats.views_count],["J’aime",stats.likes_count]].map(([label,value])=>'<div class="creator-stat"><b>'+Number(value||0).toLocaleString("fr-FR")+'</b><span>'+label+'</span></div>').join("");
  }).catch(()=>{});
 }catch(e){alert("Suppression impossible : "+(e.message||e))}
};
window.loadCreatorFollowers=async()=>{const box=$("creatorFollowers");box.textContent="Chargement des abonnés…";try{const data=await creatorSpaceApi("creator_followers",{creator_id:getActiveCreatorProfile()?.id});box.innerHTML=data.followers?.length?data.followers.map(f=>'<div class="creator-list-item"><b>'+esc(f.nom_abonne||"Visiteur")+'</b><div class="small muted">Abonné depuis le '+new Date(f.created_at).toLocaleDateString("fr-FR")+'</div></div>').join(""):'Aucun abonné pour le moment.'}catch(e){box.textContent=e.message}};
window.loadMyFollows=async()=>{const boxes=[$("creatorMyFollows"),$("creatorMyFollowsDashboard")].filter(Boolean);boxes.forEach(b=>b.textContent="Chargement de vos abonnements…");try{const data=await creatorSpaceApi("my_follows");const markup=data.follows?.length?data.follows.map(f=>'<div class="creator-list-item"><b>'+esc(f.profile.nom_affiche||"Créateur")+'</b><p class="small muted">'+esc(f.profile.bio||"")+'</p><button type="button" class="secondary" onclick="openCreatorProfile(\''+f.createur_id+'\')">Voir son profil</button></div>').join(""):'Vous ne suivez encore aucun créateur.';boxes.forEach(b=>b.innerHTML=markup)}catch(e){boxes.forEach(b=>b.textContent=e.message)}};
async function compressCreatorAvatar(file){if(!file||!file.type.startsWith("image/"))throw new Error("Choisissez une photo JPG, PNG ou WebP.");if(!["image/jpeg","image/png","image/webp"].includes(file.type))throw new Error("Format accepté : JPG, PNG ou WebP.");const image=await createImageBitmap(file);const scale=Math.min(1,512/Math.max(image.width,image.height));const canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));const ctx=canvas.getContext("2d");ctx.drawImage(image,0,0,canvas.width,canvas.height);const dataUrl=canvas.toDataURL("image/jpeg",0.78);image.close?.();return {avatar_base64:dataUrl.split(",")[1],avatar_mime:"image/jpeg"}}
window.saveCreatorProfile=async()=>{const name=$("creatorEditName").value.trim(),bio=$("creatorEditBio").value.trim(),file=$("creatorAvatarFile").files?.[0];if(name.length<2)return creatorNotice("creatorSaveMsg","Le nom public doit contenir au moins 2 caractères.",true);const button=$("creatorSpaceDashboard").querySelector('button[onclick="saveCreatorProfile()"]');button.disabled=true;try{const payload={creator_id:getActiveCreatorProfile()?.id,nom_affiche:name,bio};if(file)Object.assign(payload,await compressCreatorAvatar(file));const data=await creatorSpaceApi("creator_update",payload);$("creatorDashboardName").textContent=data.profile.nom_affiche;$("creatorAvatarFile").value="";const avatar=$("creatorAvatarPreview"),fallback=$("creatorAvatarFallback");if(data.profile.avatar_url){avatar.src=data.profile.avatar_url;avatar.classList.remove("hidden");fallback.classList.add("hidden")}creatorNotice("creatorSaveMsg","Votre profil a été mis à jour.")}catch(e){creatorNotice("creatorSaveMsg",e.message,true)}finally{button.disabled=false}};
let creatorProfileReturnState=null;
let akPanelReturnState=null;
function pauseFeedForCreatorProfile(){
 const feed=$("feed");if(!feed)return;
 if(!akPanelReturnState){
  const videos=[...document.querySelectorAll(".reels-app video")];
  const playing=videos.find(v=>!v.paused&&!v.ended);
  akPanelReturnState={video:playing||null,time:playing?playing.currentTime:0,wasPlaying:!!playing,scrollTop:feed.scrollTop};
 }
 document.querySelectorAll(".reels-app video").forEach(v=>{try{v.pause()}catch(_){}});
}
function resumeFeedAfterCreatorProfile(){
 const saved=akPanelReturnState;akPanelReturnState=null;
 if(!saved)return;
 const feed=$("feed");if(feed&&Number.isFinite(saved.scrollTop))feed.scrollTop=saved.scrollTop;
 if(!saved.wasPlaying||!saved.video?.isConnected)return;
 try{saved.video.currentTime=saved.time||0}catch(_){}
 const p=saved.video.play();if(p?.catch)p.catch(()=>{});
}
/* Mode exclusif strict : les autres écrans sont retirés du rendu et des interactions. */
let akPanelHiddenSiblings=[];
function enterAkExclusivePanel(panelId){
 const panel=$(panelId);if(!panel)return false;
 if(document.body.classList.contains("ak-exclusive-panel-mode"))leaveAkExclusivePanel(document.querySelector('.reels-app > [data-ak-exclusive-visible="true"]')?.id||"");
 pauseFeedForCreatorProfile();
 const app=document.querySelector(".reels-app");
 if(!app)return false;
 akPanelHiddenSiblings=[];
 [...app.children].forEach(node=>{
  if(node===panel)return;
  akPanelHiddenSiblings.push({node,hidden:node.hidden,inert:node.inert,aria:node.getAttribute("aria-hidden")});
  node.hidden=true;node.inert=true;node.setAttribute("aria-hidden","true");
 });
 panel.hidden=false;panel.inert=false;panel.removeAttribute("aria-hidden");
 panel.classList.remove("hidden");
 panel.setAttribute("data-ak-exclusive-visible","true");
 panel.style.setProperty("display","block","important");
 panel.style.setProperty("position","fixed","important");
 panel.style.setProperty("inset","0","important");
 panel.style.setProperty("width","100vw","important");
 panel.style.setProperty("height","100dvh","important");
 panel.style.setProperty("max-height","100dvh","important");
 panel.style.setProperty("z-index","50000","important");
 panel.style.setProperty("overflow-y","auto","important");
 panel.style.setProperty("background","#080f1e","important");
 panel.style.setProperty("opacity","1","important");
 panel.style.setProperty("visibility","visible","important");
 panel.style.setProperty("pointer-events","auto","important");
 panel.style.setProperty("box-sizing","border-box","important");
 panel.style.setProperty("border-radius","0","important");
 panel.style.setProperty("margin","0","important");
 panel.style.setProperty("padding","calc(14px + env(safe-area-inset-top)) 12px calc(14px + env(safe-area-inset-bottom))","important");
 document.body.classList.add("ak-exclusive-panel-mode");
 document.body.style.setProperty("overflow","hidden","important");
 app.setAttribute("data-ak-active-panel",panelId);
 try{panel.scrollTop=0}catch(_){}
 return true;
}
function leaveAkExclusivePanel(panelId){
 const panel=$(panelId);
 if(panel){
  panel.classList.add("hidden");panel.removeAttribute("data-ak-exclusive-visible");
  panel.style.removeProperty("display");panel.style.removeProperty("position");panel.style.removeProperty("inset");
  panel.style.removeProperty("width");panel.style.removeProperty("height");panel.style.removeProperty("max-height");
  panel.style.removeProperty("z-index");panel.style.removeProperty("overflow-y");panel.style.removeProperty("background");
  panel.style.removeProperty("opacity");panel.style.removeProperty("visibility");panel.style.removeProperty("pointer-events");
  panel.style.removeProperty("box-sizing");panel.style.removeProperty("border-radius");panel.style.removeProperty("margin");panel.style.removeProperty("padding");
 }
 akPanelHiddenSiblings.forEach(({node,hidden,inert,aria})=>{
  node.hidden=hidden;node.inert=inert;
  if(aria===null)node.removeAttribute("aria-hidden");else node.setAttribute("aria-hidden",aria);
 });
 akPanelHiddenSiblings=[];
 document.body.classList.remove("ak-exclusive-panel-mode");
 document.body.style.removeProperty("overflow");
 document.querySelector(".reels-app")?.removeAttribute("data-ak-active-panel");
 window.stopBirthdayMusic?.();
 resumeFeedAfterCreatorProfile();
}
window.openCreatorProfile=async creatorId=>{if(!creatorId)return;pauseFeedForCreatorProfile();window.startBirthdayMusic?.();activePublicCreatorId=creatorId;creatorVideoOffset=0;$("creatorProfileCard").classList.remove("hidden");$("publicCreatorProfile").textContent="Chargement du profil…";$("publicCreatorStats").innerHTML="";$("publicCreatorVideos").innerHTML="";$("creatorVideosMore").classList.add("hidden");$("creatorFollowButton").disabled=true;$("creatorFollowButton").textContent="Chargement…";try{const [profileData,follows]=await Promise.all([creatorSpaceApi("public_profile",{creator_id:creatorId}),creatorSpaceApi("my_follows")]);const p=profileData.profile,s=profileData.stats||{};$("publicCreatorProfile").innerHTML=(p.avatar_url?'<img class="creator-avatar-large" src="'+esc(p.avatar_url)+'" alt="Photo du créateur">':'<div class="creator-avatar-large creator-avatar-fallback">AK</div>')+'<div class="grow"><b>'+esc(p.nom_affiche||"Créateur")+'</b><p class="small muted">'+esc(p.bio||"")+'</p></div>';$("publicCreatorStats").innerHTML=[["Abonnés",s.followers_count],["Vidéos",s.videos_count],["Vues",s.views_count],["J’aime",s.likes_count]].map(([label,value])=>'<div class="creator-stat"><b>'+Number(value||0).toLocaleString("fr-FR")+'</b><span>'+label+'</span></div>').join("");const following=(follows.follows||[]).some(f=>f.createur_id===creatorId);$("creatorFollowButton").textContent=following?"Abonné · Ne plus suivre":"Suivre";$("creatorFollowButton").dataset.following=following?"1":"0";$("creatorFollowButton").disabled=false;await loadMoreCreatorVideos()}catch(e){$("publicCreatorProfile").textContent=e.message}};
window.closeCreatorProfile=()=>{
 $("publicCreatorVideos")?.querySelectorAll("video").forEach(v=>v.pause());
 window.stopBirthdayMusic?.();
 $("creatorProfileCard").classList.add("hidden");
 resumeFeedAfterCreatorProfile();
};
window.toggleCreatorFollow=async()=>{const button=$("creatorFollowButton");if(!activePublicCreatorId||button.disabled)return;button.disabled=true;const follow=button.dataset.following!=="1";try{const data=await creatorSpaceApi("follow",{creator_id:activePublicCreatorId,follow,name:localStorage.getItem("albertka_private_sender_name")||"Visiteur"});button.dataset.following=follow?"1":"0";button.textContent=follow?"Abonné · Ne plus suivre":"Suivre";const first=$("publicCreatorStats").querySelector(".creator-stat");if(first)first.querySelector("b").textContent=Number(data.followers_count||0).toLocaleString("fr-FR")}catch(e){alert(e.message)}finally{button.disabled=false}};
window.retryCreatorProfileVideo=button=>{
 const card=button?.closest(".creator-video-item"),player=card?.querySelector("video"),status=card?.querySelector(".creator-video-status");
 if(!player)return;
 if(status)status.textContent="Nouvelle tentative de lecture…";
 player.dataset.profileRetryCount="0";
 const original=player.dataset.profileOriginalUrl||player.getAttribute("src")||"";
 if(!original)return;
 player.src=original+(original.includes("?")?"&":"?")+"ak_profile_retry="+Date.now();
 player.load();
};
async function loadMoreCreatorVideos(){const box=$("publicCreatorVideos");box.classList.add("creator-video-grid");$("creatorVideosMore").disabled=true;try{const data=await creatorSpaceApi("creator_videos",{creator_id:activePublicCreatorId,offset:creatorVideoOffset,limit:12});const videos=data.videos||[];box.insertAdjacentHTML("beforeend",videos.map(v=>'<article class="creator-list-item creator-video-item creator-video-tile"><b>'+esc(v.titre||(v.is_photo?"Photo de célébration":"Vidéo de célébration"))+'</b><div class="small muted">'+new Date(v.created_at).toLocaleDateString("fr-FR")+'</div>'+(v.is_photo?'<img loading="lazy" alt="Photo de célébration" src="'+esc(v.video_url)+'">' : '<video controls playsinline webkit-playsinline preload="metadata" src="'+esc(v.video_url)+'"></video><div class="creator-video-status small muted" role="status" aria-live="polite">Touchez lecture pour regarder ici.</div>')+'</article>').join(""));
 box.querySelectorAll("video:not([data-profile-audio-bound])").forEach(player=>{
  player.dataset.profileAudioBound="1";
  player.dataset.profileOriginalUrl=player.getAttribute("src")||"";
  const status=player.closest(".creator-video-item")?.querySelector(".creator-video-status");
  player.addEventListener("play",()=>{
   window.pauseBirthdayMusic?.();
   box.querySelectorAll("video").forEach(other=>{if(other!==player)other.pause()});
   if(status)status.textContent="Lecture en cours…";
  });
  player.addEventListener("loadeddata",()=>{if(status)status.textContent="Vidéo prête."});
  player.addEventListener("playing",()=>{if(status)status.textContent=""});
  player.addEventListener("waiting",()=>{if(status)status.textContent="Chargement de la vidéo… patientez."});
  player.addEventListener("stalled",()=>{if(status)status.textContent="Connexion lente : chargement en cours…"});
  player.addEventListener("error",()=>{
   const count=Number(player.dataset.profileRetryCount||"0");
   if(count<1&&navigator.onLine){
    player.dataset.profileRetryCount=String(count+1);
    const original=player.dataset.profileOriginalUrl||"";
    if(original){
     if(status)status.textContent="Reconnexion à la vidéo…";
     player.src=original+(original.includes("?")?"&":"?")+"ak_profile_retry="+Date.now();
     player.load();
     return;
    }
   }
   if(status)status.innerHTML='Lecture impossible sur cette connexion. <button type="button" class="secondary" onclick="retryCreatorProfileVideo(this)">Réessayer</button>';
  });
 });
 creatorVideoOffset=data.next_offset||creatorVideoOffset;$("creatorVideosMore").classList.toggle("hidden",!data.has_more);if(!videos.length&&creatorVideoOffset===0)box.textContent="Aucune vidéo publiée pour le moment."}catch(e){box.insertAdjacentHTML("beforeend",'<p class="error">'+esc(e.message)+'</p>')}finally{$("creatorVideosMore").disabled=false}}
window.loadMoreCreatorVideos=loadMoreCreatorVideos;

let installPrompt=null;
const installNoticeDismissKey='albertka-install-notice-dismissed';
function hideInstallNotice(){ $('installNotice')?.classList.add('hidden'); document.body.classList.remove('install-notice-visible'); }
window.dismissInstallNotice=()=>{try{sessionStorage.setItem(installNoticeDismissKey,'1')}catch(_){}hideInstallNotice()};
let installNoticeTimer=null;
function showInstallNotice(){
 if(window.matchMedia('(display-mode: standalone)').matches || navigator.standalone)return;
 try{if(sessionStorage.getItem(installNoticeDismissKey)==='1')return}catch(_){}
 const message=$('installNotice')?.querySelector('.install-notice-text'),action=$('installNotice')?.querySelector('.install-notice-action');
 if(message)message.textContent=installPrompt?'Installer ALBERT-KA sur ce téléphone':'Ajoutez ALBERT-KA à l’écran d’accueil depuis le menu du navigateur';
 if(action)action.textContent=installPrompt?'Installer':'Comment faire';
 $('installNotice')?.classList.remove('hidden');document.body.classList.add('install-notice-visible');
 clearTimeout(installNoticeTimer);
 installNoticeTimer=window.setTimeout(hideInstallNotice,16000);
}
window.addEventListener('beforeinstallprompt',e=>{
 e.preventDefault();installPrompt=e;showInstallNotice();
});
window.installApp=async()=>{
 if(!installPrompt){
  const ios=/iphone|ipad|ipod/i.test(navigator.userAgent);
  alert(ios?'Pour installer ALBERT-KA : touchez le bouton Partager de Safari, puis « Sur l’écran d’accueil ».':'Pour installer ALBERT-KA : ouvrez le menu ⋮ de votre navigateur, puis choisissez « Installer l’application » ou « Ajouter à l’écran d’accueil ».');
  return;
 }
 const promptEvent=installPrompt;installPrompt=null;hideInstallNotice();
 try{promptEvent.prompt();await promptEvent.userChoice;}catch(error){console.info('Proposition d’installation indisponible',error);}
};
window.addEventListener('appinstalled',()=>{installPrompt=null;hideInstallNotice();try{sessionStorage.setItem(installNoticeDismissKey,'1')}catch(_){}});

// Le service worker est enregistré une seule fois par le chargeur principal (index.html).
// Accès discret : dix pressions rapides sur le logo jaune AK en haut ouvrent l’administration (toujours protégée par le PIN).
let adminLogoTapCount=0,adminLogoTapTimer=null;
document.addEventListener('click',event=>{
 if(!$('adminCard')?.classList.contains('hidden'))return;
 const logo=event.target instanceof Element?event.target.closest('.app-header .brand .logo'):null;
 if(!logo){adminLogoTapCount=0;clearTimeout(adminLogoTapTimer);return;}
 adminLogoTapCount++;
 clearTimeout(adminLogoTapTimer);
 if(adminLogoTapCount>=10){adminLogoTapCount=0;event.preventDefault();event.stopImmediatePropagation();openAdmin();return;}
 adminLogoTapTimer=setTimeout(()=>{adminLogoTapCount=0},8000);
},true);
let adminFeedReturnState=null;
function pauseAllVideosForAdmin(){
 const feed=$('feed');
 const playing=feed?[...feed.querySelectorAll('video')].find(v=>!v.paused&&!v.ended):null;
 adminFeedReturnState=playing?{video:playing,time:playing.currentTime}:null;
 document.querySelectorAll('video').forEach(v=>{if(v!==window.birthdayAudio){try{v.pause()}catch(_){}}});
 document.querySelectorAll('audio').forEach(a=>{try{a.pause()}catch(_){}});
}
document.addEventListener('play',event=>{
 const v=event.target;
 if(v instanceof HTMLVideoElement&&v!==window.birthdayAudio&&!$('adminCard')?.classList.contains('hidden'))v.pause();
},true);
window.openAdmin=async()=>{pauseAllVideosForAdmin();document.body.classList.add('admin-open');$('adminCard').classList.remove('hidden');$('adminCard').scrollTop=0;window.startBirthdayMusic?.();try{await restoreAdmin()}catch(error){console.warn('Vérification administrateur différée :',error?.message||error);if(!isAdmin){$('adminLogin').classList.remove('hidden');$('adminPanel').classList.add('hidden')}}};
window.closeAdmin=()=>{
 document.querySelectorAll('#adminContent video').forEach(v=>{try{v.pause();v.removeAttribute('src');v.load()}catch(_){}});
 $('adminCard').classList.add('hidden');
 document.body.classList.remove('admin-open');
 window.stopBirthdayMusic?.();
 const saved=adminFeedReturnState;adminFeedReturnState=null;
 if(saved?.video?.isConnected){
  try{saved.video.currentTime=saved.time||0}catch(_){}
  const p=saved.video.play();if(p?.catch)p.catch(()=>{saved.video.muted=true;saved.video.play().catch(()=>{})});
 }
};
async function callAdminPin(action,pin,activation_code){await ensureVisitorSession();const {data,error}=await db.functions.invoke('albertka-admin-pin',{body:{action,pin,activation_code}});if(error)throw error;if(data?.error)throw new Error(data.error);if(!data?.ok)throw new Error('Réponse serveur invalide.')}
let adminPinLoginBusy=false;window.adminPinLogin=async()=>{if(adminPinLoginBusy)return;const pin=$('adminPin').value.trim();if(!/^\d{4}$/.test(pin))return showMsg('adminMsg','Entrez votre PIN à 4 chiffres.',true);adminPinLoginBusy=true;const button=document.querySelector('#adminLogin button[onclick="adminPinLogin()"]');if(button)button.disabled=true;try{await callAdminPin('login',pin);$('adminPin').value='';const ok=await restoreAdmin();if(!ok||!isAdmin)throw new Error('Droits administrateur non confirmés.');$('adminLogin').classList.add('hidden');$('adminPanel').classList.remove('hidden');$('adminCard').classList.remove('hidden');document.body.classList.add('admin-open')}catch(e){showMsg('adminMsg',e.message||'Connexion impossible.',true)}finally{adminPinLoginBusy=false;if(button)button.disabled=false}};
window.adminPinSetup=async()=>{const token=$('adminActivation').value.trim(),pin=$('adminPinNew').value.trim(),confirm=$('adminPinConfirm').value.trim();if(!token)return showMsg('adminMsg','Saisissez le code d’activation.',true);if(!/^\d{4}$/.test(pin))return showMsg('adminMsg','Le PIN doit contenir exactement 4 chiffres.',true);if(pin!==confirm)return showMsg('adminMsg','Les deux PIN ne correspondent pas.',true);try{await callAdminPin('setup',pin,token);$('adminActivation').value='';$('adminPinNew').value='';$('adminPinConfirm').value='';showMsg('adminMsg','Administration activée. Votre PIN est enregistré de manière sécurisée.');await restoreAdmin()}catch(e){showMsg('adminMsg',e.message||'Activation impossible.',true)}};
window.adminLogout=async()=>{adminRequestId++;await db.auth.signOut();adminUser=null;isAdmin=false;$('adminPanel').classList.add('hidden');$('adminLogin').classList.remove('hidden');$('adminPin').value='';closeAdmin()};
let adminRestorePromise=null;async function restoreAdmin(){if(adminRestorePromise)return adminRestorePromise;const task=(async()=>{const panelWasHidden=$('adminPanel').classList.contains('hidden');const {data:{session},error:sessionError}=await db.auth.getSession();if(sessionError)throw sessionError;if(!session){isAdmin=false;$('adminPanel').classList.add('hidden');$('adminLogin').classList.remove('hidden');return false}let ok=false;try{ok=await checkAdmin()}catch(error){console.warn('Contrôle administrateur momentanément indisponible :',error?.message||error);if(isAdmin){$('adminLogin').classList.add('hidden');$('adminPanel').classList.remove('hidden');return true}throw error}if(ok){isAdmin=true;$('adminLogin').classList.add('hidden');$('adminPanel').classList.remove('hidden');try{await loadStats()}catch(error){console.warn('Actualisation des statistiques différée :',error?.message||error)}if(panelWasHidden){activeTab='videos';await adminTab('videos',document.querySelector('#adminPanel .tabs button'))}return true}isAdmin=false;$('adminPanel').classList.add('hidden');$('adminLogin').classList.remove('hidden');return false})();adminRestorePromise=task;try{return await task}finally{if(adminRestorePromise===task)adminRestorePromise=null}}
function localDayKey(date=new Date()){const bucket=new Date(date);if(bucket.getHours()>=23)bucket.setDate(bucket.getDate()+1);const y=bucket.getFullYear(),m=String(bucket.getMonth()+1).padStart(2,'0'),d=String(bucket.getDate()).padStart(2,'0');return y+'-'+m+'-'+d}
async function adminUsersRequest(action,payload={}){const {data,error}=await db.functions.invoke('albertka-admin-users',{body:{action,...payload}});if(error){let message=error.message;try{const j=await error.context?.json();if(j?.error)message=j.error}catch(_){}throw new Error(data?.error||message)}if(data?.error)throw new Error(data.error);return data||{}}
async function loadStats(){
 const [v,p,c,daily,l,uResult]=await Promise.all([
  db.from('videos').select('id',{count:'exact',head:true}),
  db.from('demandes_paiement').select('id',{count:'exact',head:true}).eq('statut','en_attente'),
  db.from('commentaires').select('id',{count:'exact',head:true}).eq('statut','publie'),
  db.rpc('admin_daily_open_stats'),
  db.from('reactions').select('id',{count:'exact',head:true}).eq('type','jaime'),
  adminUsersRequest('count')
 ]);
 const u={count:uResult.count||0};
 const today=(daily.data||[]).find(x=>x.jour===localDayKey());
 $('stats').innerHTML=
  '<div class="stat"><b>'+(v.count||0)+'</b><span class="small muted">Publications</span></div>'+
  '<div class="stat"><b>'+(u.count||0)+'</b><span class="small muted">Profils créateurs</span></div>'+
  '<div class="stat"><b>'+(l.count||0)+'</b><span class="small muted">J’aime enregistrés</span></div>'+
  '<div class="stat"><b>'+(c.count||0)+'</b><span class="small muted">Commentaires publiés</span></div>'+
  '<div class="stat"><b>'+(p.count||0)+'</b><span class="small muted">Paiements en attente</span></div>'+
  '<div class="stat"><b>'+Number(today?.nombre_appareils||0)+'</b><span class="small muted">Téléphones aujourd’hui</span></div>';
}
let adminRequestId=0;
window.adminTab=async(tab,btn)=>{const requestId=++adminRequestId;activeTab=tab;document.querySelectorAll('#adminPanel .tabs button').forEach(b=>b.classList.toggle('active',b.getAttribute('onclick')?.includes("'"+tab+"'")));if(btn)btn.classList.add('active');const z=$('adminContent');z.textContent='Chargement…';if(!isAdmin)return z.textContent='Accès refusé.';
if(tab==='opens'){const {data,error}=await db.rpc('admin_daily_open_stats');if(error)return z.textContent='Statistiques indisponibles : '+error.message;const counts=new Map((data||[]).map(x=>[String(x.jour).slice(0,10),Number(x.nombre_appareils)]));const today=localDayKey();const totalToday=counts.get(today)||0;const options=(data||[]).map(x=>{const k=String(x.jour).slice(0,10);return '<option value="'+k+'" '+(k===today?'selected':'')+'>'+new Date(k+'T12:00:00').toLocaleDateString('fr-FR',{weekday:'long',day:'2-digit',month:'long',year:'numeric'})+'</option>'}).join('');const rows=(data||[]).map(x=>{const k=String(x.jour).slice(0,10);return '<div class="item"><b>'+new Date(k+'T12:00:00').toLocaleDateString('fr-FR',{weekday:'long',day:'2-digit',month:'long',year:'numeric'})+'</b><p class="small muted">Téléphones distincts : <strong style="color:var(--gold)">'+Number(x.nombre_appareils)+'</strong></p></div>'}).join('');z.innerHTML='<h3>Fréquentation quotidienne</h3><p class="small muted">Un téléphone est compté une seule fois par journée. La journée est clôturée à 23 h (heure locale) ; les statistiques précédentes restent conservées.</p><div class="stat" style="margin:10px 0"><b>'+totalToday+'</b><span class="small muted">Téléphones pour la journée en cours</span></div><label for="adminOpenDate">Consulter une journée précise</label><select id="adminOpenDate" class="field" onchange="adminShowOpenDate(this.value)"><option value="'+today+'">Journée en cours · '+today+'</option>'+options+'</select><div id="adminOpenDateResult" class="notice">Chargement…</div><h3 style="margin-top:18px">Historique complet</h3><div>'+ (rows||'<p>Aucune journée enregistrée.</p>') +'</div><button class="secondary" onclick="adminTab(\'opens\',this)">Actualiser</button>';window.adminOpenCounts=Object.fromEntries(counts);window.adminShowOpenDate(today);
 if(requestId!==adminRequestId)return;
 const {data:recentVisits, error:recentVisitsError}=await db.rpc('admin_recent_app_visits',{p_limit:40});
 if(!recentVisitsError){
  const visitRows=(recentVisits||[]).map(v=>'<div class="item"><b>'+esc(v.browser_name||'Navigateur inconnu')+(v.in_app_browser?' · navigateur intégré':'')+'</b><p class="small muted">'+new Date(v.visited_at).toLocaleString('fr-FR')+' · '+(v.entry_type==='video_link'?'Lien vidéo':'Page d’accueil')+(v.referrer_host?' · provenance : '+esc(v.referrer_host):' · accès direct')+'</p></div>').join('');
  $('adminContent').insertAdjacentHTML('beforeend','<h3 style="margin-top:18px">Dernières ouvertures · navigateur détecté</h3><p class="small muted">Les 40 visites les plus récentes enregistrées sur ALBERT-KA.</p>'+(visitRows||'<p>Aucune visite détaillée enregistrée pour le moment.</p>'));
 }else console.warn('Détails des visites indisponibles',recentVisitsError.message);
}
else if(tab==='payments'){const {data,error}=await db.from('demandes_paiement').select('*').order('created_at',{ascending:false}).limit(100);if(error)return z.textContent=error.message;z.innerHTML='<h3>Demandes de paiement</h3>'+(data.length?data.map(p=>'<div class="item"><b>'+money(p.montant_fc)+'</b> · '+esc(p.operateur)+'<p class="small">Nom : '+esc(p.nom_payeur||'—')+'<br>Téléphone : '+esc(p.telephone_payeur||'—')+'<br>Durée : '+esc(p.duree_secondes||'—')+' secondes<br>Référence : '+esc(p.reference_transaction||'—')+'<br>Capture : '+(p.preuve_path?'<button class="secondary" onclick="openPaymentProof(\''+p.preuve_path+'\')">Voir la capture</button>':'<span class="error">Absente</span>')+'<br>État : <b>'+esc(p.statut)+'</b><br>Reçu le : '+new Date(p.created_at).toLocaleString('fr-FR')+'</p><div class="row">'+(p.statut==='en_attente'?'<button onclick="paymentStatus(\''+p.id+'\',\'valide\')">Valider et publier</button><button class="danger" onclick="paymentStatus(\''+p.id+'\',\'refuse\')">Refuser</button>':'<span class="muted small">Demande traitée</span>')+'</div></div>').join(''):'<p>Aucune demande.</p>')}
else if(tab==='videos'){
 const {data,error}=await db.from('videos').select('id,titre,description,fichier_path,miniature_path,categorie,statut,duree_secondes,created_at,nom_createur,createur_id,createurs!videos_createur_id_fkey(id,nom_affiche,avatar_url)').order('created_at',{ascending:false}).limit(100);
 if(error)return z.textContent='Impossible de charger les publications : '+error.message;
 window.adminVideoRecords=Object.fromEntries((data||[]).map(v=>[v.id,v]));
 const cards=(data||[]).map(v=>{
  const url=db.storage.from('albertka-videos').getPublicUrl(v.miniature_path||v.fichier_path).data.publicUrl;
  const image=/\.(png|jpe?g|webp|gif|avif)(\?|$)/i.test(v.fichier_path||'');
  const thumb=image?'<img loading="lazy" src="'+esc(url)+'" alt="">':'<video muted playsinline preload="none" src="'+esc(url)+'#t=0.5"></video>';
  const author=v.createurs?.nom_affiche||v.nom_createur||'Auteur inconnu';
  return '<button type="button" class="ak-admin-tile" onclick="adminChooseVideo(\''+esc(v.id)+'\')" aria-label="Ouvrir '+esc(v.titre||'publication')+'"><span class="ak-admin-tile-media">'+thumb+'<i>'+(image?'PHOTO':'VIDÉO')+'</i></span><b>'+esc(v.titre||'Sans titre')+'</b><small>'+esc(author)+'</small><em>'+esc(v.statut||'À vérifier')+'</em></button>';
 }).join('');
 z.innerHTML='<div class="ak-admin-heading"><div><h3>Publications</h3><p class="small muted">'+(data||[]).length+' éléments récents · Sélectionnez une miniature pour gérer la publication.</p></div><button type="button" class="secondary" onclick="adminTab(\'videos\')">Actualiser</button></div><div class="tools"><button type="button" onclick="adminReactivateAllVideos()">↻ Réactiver les vidéos masquées</button></div><div class="ak-admin-media-grid">'+(cards||'<p>Aucune publication.</p>')+'</div><section id="adminVideoSelection" class="ak-admin-selection hidden" aria-live="polite"></section>';
}
else if(tab==='creators'){z.innerHTML='<h3>Gestion des utilisateurs</h3><button type="button" onclick="adminLoadAllUsers()">☷ LISTE DES UTILISATEURS</button><p class="small muted">Tous les profils apparaissent sur une ligne horizontale. Touchez un nom pour ouvrir son dossier et gérer son profil et ses publications.</p><div id="adminAllUsers" class="admin-users-horizontal"><span class="small muted">Appuyez sur « Liste des utilisateurs » pour charger les profils.</span></div><p class="small muted" style="margin-top:16px">Ou recherchez directement un nom :</p><input class="field" id="adminCreatorSearch" type="search" placeholder="Rechercher le nom de l’utilisateur…" autocomplete="off"><div id="adminCreatorResults" class="creator-list">Tapez au moins 2 lettres pour rechercher.</div><div id="adminCreatorDetail"></div>';const input=$('adminCreatorSearch');let timer=null;input.addEventListener('input',()=>{clearTimeout(timer);timer=setTimeout(()=>window.searchAdminCreators(),250)});}else if(tab==='comments'){const {data,error}=await db.from('commentaires').select('*').order('created_at',{ascending:false}).limit(150);if(error)return z.textContent=error.message;z.innerHTML='<h3>Commentaires</h3>'+(data.length?data.map(c=>'<div class="item"><b>'+esc(c.nom_auteur)+'</b><p>'+esc(c.contenu)+'</p><span class="small muted">'+esc(c.statut)+'</span><div class="row"><button class="danger" onclick="moderateComment(\''+c.id+'\',\'masque\')">Masquer</button><button class="secondary" onclick="moderateComment(\''+c.id+'\',\'publie\')">Afficher</button></div></div>').join(''):'<p>Aucun commentaire.</p>')}
else{const {data,error}=await db.from('parametres_plateforme').select('valeur').eq('cle','paiement').maybeSingle();if(error)return z.textContent=error.message;const v=data?.valeur||paymentSettings;z.innerHTML='<h3>Paramètres de paiement</h3><label>Numéro Orange Money</label><input class="field" id="orangeNo" value="'+esc(v.orange||'')+'"><label>Numéro Airtel Money</label><input class="field" id="airtelNo" value="'+esc(v.airtel||'')+'"><label>Nom du bénéficiaire</label><input class="field" id="payee" value="'+esc(v.nom||'')+'"><label>Tarif par minute commencée (FC)</label><input class="field" id="rate" type="number" min="1" value="'+esc(v.tarif_minute_fc||100)+'"><button onclick="saveSettings()">Enregistrer les paramètres</button>'}if(requestId!==adminRequestId)return;}


window.adminChooseVideo=(id)=>{
 if(!isAdmin)return alert('Accès administrateur refusé.');
 const v=window.adminVideoRecords?.[id];if(!v)return;window.adminSelectedVideoId=id;
 document.querySelectorAll('.ak-admin-tile').forEach(x=>x.classList.remove('selected'));
 const tile=[...document.querySelectorAll('.ak-admin-tile')].find(x=>x.getAttribute('aria-label')?.includes(v.titre||'Sans titre'));
 tile?.classList.add('selected');
 const box=$('adminVideoSelection');if(!box)return;
 const url=db.storage.from('albertka-videos').getPublicUrl(v.fichier_path).data.publicUrl;
 const image=/\.(png|jpe?g|webp|gif|avif)(\?|$)/i.test(v.fichier_path||'');
 box.classList.remove('hidden');
 box.innerHTML='<div class="ak-admin-selection-head"><h3>'+esc(v.titre||'Publication sans titre')+'</h3><button type="button" class="secondary" onclick="document.getElementById(\'adminVideoSelection\').classList.add(\'hidden\')">Fermer</button></div>'+(image?'<img class="ak-admin-selected-media" src="'+esc(url)+'" alt="Photo sélectionnée">':'<video class="ak-admin-selected-media" controls playsinline preload="metadata" src="'+esc(url)+'"></video>')+'<p class="small muted">Auteur : '+esc(v.createurs?.nom_affiche||v.nom_createur||'Inconnu')+' · '+esc(v.statut)+' · '+(v.duree_secondes!=null?durationLabel(v.duree_secondes):'Durée inconnue')+'</p><p>'+esc(v.description||'')+'</p><div class="ak-admin-selection-actions">'+(v.statut==='masquee'?'<button type="button" onclick="adminChangeSelectedVideo(\'publiee\')">Réafficher</button>':'<button type="button" class="secondary" onclick="adminChangeSelectedVideo(\'masquee\')">Masquer</button>')+'<button type="button" class="danger" onclick="adminChangeSelectedVideo(\'refusee\')">Retirer / refuser</button><button type="button" class="danger" onclick="deleteVideoPermanently(\''+esc(v.id)+'\')">Supprimer définitivement</button></div>';
 box.scrollIntoView({behavior:'smooth',block:'nearest'});
};
window.adminChangeSelectedVideo=async(status)=>{
 const box=$('adminVideoSelection');
 const id=window.adminSelectedVideoId;
 if(!id||!window.adminVideoRecords?.[id])return;
 await window.moderateVideo(id,status);
};

window.adminReactivateAllVideos=async()=>{
 if(!isAdmin)return alert('Accès administrateur refusé.');
 if(!confirm('Réactiver toutes les vidéos actuellement publiées ou masquées ? Les vidéos masquées redeviendront publiques. Les vidéos refusées et supprimées resteront inchangées.'))return;
 const z=$('adminContent');if(z)z.insertAdjacentHTML('afterbegin','<p id="admin-reactivation-status" class="notice">Réactivation en cours…</p>');
 try{
  let from=0,total=0,changed=0;const pageSize=500;
  while(true){
   const {data,error}=await db.from('videos').select('id,statut').in('statut',['publiee','masquee']).order('created_at',{ascending:true}).range(from,from+pageSize-1);
   if(error)throw error;
   const rows=data||[];total+=rows.length;
   const ids=rows.filter(v=>v.statut==='masquee').map(v=>v.id);
   for(let i=0;i<ids.length;i+=100){
    const batch=ids.slice(i,i+100);
    const {error:updateError}=await db.from('videos').update({statut:'publiee',updated_at:new Date().toISOString()}).in('id',batch);
    if(updateError)throw updateError;
    changed+=batch.length;
   }
   if(rows.length<pageSize)break;
   from+=pageSize;
  }
  await loadStats();await adminTab('videos');loadFeed().catch(()=>{});
  alert('Actualisation terminée : '+total+' vidéo(s) déjà publiées ou masquées examinées ; '+changed+' vidéo(s) masquée(s) réactivée(s). Les fichiers supprimés ou absents ne peuvent pas être restaurés par ce bouton.');
 }catch(e){
  const status=document.getElementById('admin-reactivation-status');
  if(status)status.textContent='Échec de la réactivation : '+(e.message||e);
  else alert('Échec de la réactivation : '+(e.message||e));
 }
};
window.adminReloadAllVideos=()=>{
 const videos=[...document.querySelectorAll('#adminContent video[id^="admin-video-"]')];
 if(!videos.length){alert('Aucune vidéo à recharger.');return}
 videos.forEach(video=>{try{video.pause();video.preload='auto';video.load()}catch(_){}});
 const note=document.querySelector('#adminContent .admin-video-diagnostic');
 if(note)note.textContent=videos.length+' lecteur(s) rechargé(s). Ouvrez une vidéo avec « Lire cette vidéo ».';
};
window.adminPlayListedVideo=async(id,button)=>{
 if(!isAdmin)return alert('Accès administrateur refusé.');
 const video=document.getElementById('admin-video-'+id);
 const item=button?.closest('[data-admin-video-item]');
 const note=item?.querySelector('.admin-video-diagnostic');
 if(!video)return;
 document.querySelectorAll('#adminContent video').forEach(other=>{if(other!==video)other.pause()});
 document.querySelectorAll('#adminContent audio').forEach(other=>other.pause());
 if(note)note.textContent='Vérification du fichier et chargement de la première image…';
 try{
  video.preload='auto';
  if(video.error||video.networkState===HTMLMediaElement.NETWORK_EMPTY)video.load();
  const imageReady=new Promise((resolve,reject)=>{
   let settled=false;
   const finish=(ok,value)=>{if(settled)return;settled=true;clearTimeout(timer);video.removeEventListener('loadeddata',check);video.removeEventListener('canplay',check);video.removeEventListener('playing',check);video.removeEventListener('error',fail);ok?resolve(value):reject(value)};
   const check=()=>{if(video.readyState>=HTMLMediaElement.HAVE_CURRENT_DATA&&video.videoWidth>0&&video.videoHeight>0)finish(true,true)};
   const fail=()=>finish(false,new Error('Le fichier est inaccessible ou le navigateur ne peut pas décoder la vidéo.'));
   const timer=setTimeout(()=>finish(false,new Error('La lecture a démarré, mais aucune image vidéo décodée n’est arrivée après 15 secondes. Vérifiez le fichier stocké et sa compatibilité.')),15000);
   video.addEventListener('loadeddata',check);video.addEventListener('canplay',check);video.addEventListener('playing',check);video.addEventListener('error',fail);
   check();
  });
  const playPromise=video.play();
  if(playPromise)await playPromise;
  await imageReady;
  if(note)note.textContent='Vidéo chargée : première image décodée ('+video.videoWidth+' × '+video.videoHeight+').';
  window.pauseBirthdayMusic?.();
 }catch(error){
  const code=video.error?.code;
  const details=code===2?'Erreur réseau pendant le téléchargement.':code===3?'Fichier reçu mais décodage impossible (format/encodage).':code===4?'Fichier ou format non pris en charge, ou URL inaccessible.':'Image non confirmée : ';
  if(note)note.textContent=details+(error?.message||'Vérifiez le fichier stocké.');
 }
};
window.openPaymentProof=async(path)=>{const {data,error}=await db.storage.from('albertka-payment-proofs').createSignedUrl(path,300);if(error){alert('Impossible d’ouvrir la preuve : '+error.message);return}window.open(data.signedUrl,'_blank','noopener')};window.paymentStatus=async(id,statut)=>{const {error}=await db.from('demandes_paiement').update({statut}).eq('id',id);if(error){alert('Erreur : '+error.message);return}await loadStats();await adminTab('payments')};
window.moderateVideo=async(id,statut)=>{if(!isAdmin)return alert('Accès administrateur refusé.');const labels={publiee:'publier',refusee:'refuser',masquee:'masquer'};if(!confirm('Confirmer : '+(labels[statut]||'modifier')+' cette vidéo ?'))return;const {error}=await db.from('videos').update({statut,updated_at:new Date().toISOString()}).eq('id',id);if(error)alert('Action impossible : '+error.message);else{await loadStats();await adminTab('videos');if(statut==='publiee')loadFeed().catch(()=>{})}};
window.deleteVideoPermanently=async(id)=>{if(!isAdmin)return alert('Accès administrateur refusé.');if(!confirm('ATTENTION : cette action supprimera définitivement la vidéo, son fichier et ses commentaires, réactions, vues et messages privés associés. Continuer ?'))return;try{const {data,error}=await db.functions.invoke('albertka-admin-delete-video',{body:{video_id:id}});if(error){let detail=error.message;try{const j=await error.context?.json();if(j?.error)detail=j.error}catch{}throw new Error(detail)}if(data?.error)throw new Error(data.error);alert('Vidéo supprimée définitivement.');await loadStats();await adminTab('videos');loadFeed().catch(()=>{})}catch(e){alert('Suppression impossible : '+e.message)}};
window.adminShowOpenDate=(day)=>{const box=$('adminOpenDateResult');if(!box)return;const n=Number(window.adminOpenCounts?.[day]||0);box.innerHTML='<b>'+new Date(day+'T12:00:00').toLocaleDateString('fr-FR',{weekday:'long',day:'2-digit',month:'long',year:'numeric'})+'</b><p>Nombre de téléphones distincts : <strong style="color:var(--gold)">'+n+'</strong></p>'};
window.adminSelectedCreatorVideo=null;
window.adminOpenCreator=async(id)=>{
 if(!isAdmin)return;
 const box=$('adminCreatorDetail');if(!box)return;
 box.innerHTML='<div class="notice">Chargement du profil et de ses publications…</div>';
 let creator;try{const result=await adminUsersRequest('detail',{creator_id:id});creator=result.creator}catch(error){box.textContent='Utilisateur introuvable : '+error.message;return}
 if(!creator){box.textContent='Utilisateur introuvable.';return}
 let videos=[],videoFrom=0,videoPageSize=500;
 while(true){
  const {data:page,error}=await db.from('videos').select('id,titre,description,fichier_path,miniature_path,statut,created_at,categorie,duree_secondes').eq('createur_id',id).order('created_at',{ascending:false}).range(videoFrom,videoFrom+videoPageSize-1);
  if(error){box.textContent='Impossible de charger ses publications : '+error.message;return}
  videos=videos.concat(page||[]);
  if(!page||page.length<videoPageSize)break;
  videoFrom+=videoPageSize;
 }
 const ids=videos.map(v=>v.id);let likeRows=[];
 for(let i=0;i<ids.length;i+=500){
  const batch=ids.slice(i,i+500);
  const {data,error:le}=await db.from('reactions').select('video_id').eq('type','jaime').in('video_id',batch);
  if(le){box.textContent='Impossible de charger les J’aime : '+le.message;return}
  likeRows=likeRows.concat(data||[]);
 }
 const counts={};likeRows.forEach(r=>counts[r.video_id]=(counts[r.video_id]||0)+1);
 window.adminSelectedCreatorVideo=null;
 const authorName=creator.nom_affiche||'Utilisateur';
 const cards=(videos||[]).map(v=>{
  const url=db.storage.from('albertka-videos').getPublicUrl(v.fichier_path).data.publicUrl;
  const isImage=/\.(png|jpe?g|webp|gif|avif)(\?|$)/i.test(v.fichier_path||'');
  const thumb=isImage?'<img class="admin-media-thumb" src="'+esc(url)+'" alt="Publication">':'<video class="admin-media-thumb" muted playsinline preload="metadata" onloadedmetadata="try{this.currentTime=Math.min(0.2,Math.max(0,this.duration/2))}catch(e){}" src="'+esc(url)+'"></video>';
  const searchText=(String(v.titre||'')+' '+String(v.description||'')+' '+authorName+' '+String(v.statut||'')).toLocaleLowerCase();
  return '<div class="admin-media-card" data-admin-video="'+v.id+'" data-media-url="'+esc(url)+'" data-is-image="'+(isImage?'1':'0')+'" data-search="'+esc(searchText)+'"><button type="button" class="secondary" onclick="adminSelectCreatorVideo(\''+v.id+'\')"><span class="admin-media-preview">'+thumb+'<span class="admin-media-author">'+esc(authorName)+'</span></span><span class="small">'+esc(v.titre||'Sans titre')+'</span></button><p class="small muted">'+esc(v.statut)+' · '+Number(counts[v.id]||0)+' J’aime · '+new Date(v.created_at).toLocaleDateString('fr-FR')+'</p></div>'; }).join('');
 box.innerHTML='<div class="card"><div class="row">'+(creator.avatar_url?'<img src="'+esc(creator.avatar_url)+'" style="width:52px;height:52px;border-radius:50%;object-fit:cover">':'')+'<div class="grow"><h3>'+esc(creator.nom_affiche||'Utilisateur')+'</h3><p class="small muted">Profil créé le '+new Date(creator.created_at).toLocaleDateString('fr-FR')+' · '+videos.length+' publication(s) · '+likeRows.length+' J’aime reçus</p><p class="small">'+(creator.bloque?'<b style="color:#ff9b9b">PROFIL BLOQUÉ</b>':'<b style="color:#8de0a8">PROFIL ACTIF</b>')+'</p></div></div><div class="admin-media-actions"><button type="button" class="'+(creator.bloque?'secondary':'danger')+'" onclick="adminToggleCreatorBlock(\''+creator.id+'\','+(!creator.bloque)+')">'+(creator.bloque?'DÉBLOQUER LE PROFIL':'BLOQUER LE PROFIL')+'</button><button type="button" class="danger" onclick="deleteCreatorPermanently(\''+creator.id+'\')">SUPPRIMER DÉFINITIVEMENT LE PROFIL</button></div><h4>Publications de cet utilisateur</h4><input class="field admin-publication-search" id="adminPublicationSearch" type="search" placeholder="Rechercher dans ses publications (titre, description)…" oninput="adminFilterCreatorPublications(this.value)" autocomplete="off"><div class="small muted" id="adminPublicationSearchCount">'+videos.length+' publication(s)</div><div class="admin-media-grid">'+(cards||'<p>Aucune publication pour cet utilisateur.</p>')+'</div><div id="adminCreatorMediaPlayer" class="admin-creator-media-player" aria-live="polite"><p class="small muted">Sélectionnez une publication pour la lire ici.</p></div><div id="adminMediaActions" class="admin-media-actions hidden"></div></div>';
};
window.adminFilterCreatorPublications=(value)=>{
 const q=String(value||'').trim().toLocaleLowerCase();
 const cards=[...document.querySelectorAll('#adminCreatorDetail .admin-media-card')];
 let shown=0;
 cards.forEach(card=>{const match=!q||(card.dataset.search||'').includes(q);card.style.display=match?'':'none';if(match)shown++});
 const count=$('adminPublicationSearchCount');if(count)count.textContent=shown+' publication(s) correspondante(s) sur '+cards.length;
};
window.adminToggleCreatorBlock=async(id,blocked)=>{
 if(!isAdmin)return alert('Accès administrateur refusé.');
 if(!confirm('Confirmer : '+(blocked?'bloquer':'débloquer')+' ce profil ? '+(blocked?'Ses publications seront retirées du fil public.':'Ses publications publiées redeviendront visibles.')))return;
 try{
  const {data,error}=await db.functions.invoke('albertka-admin-creator-block',{body:{creator_id:id,blocked}});
  if(error)throw new Error(error.message);if(data?.error)throw new Error(data.error);
  await window.adminOpenCreator(id);await loadStats();await loadFeed();
  alert(blocked?'Profil bloqué.':'Profil débloqué.');
 }catch(e){alert('Action impossible : '+(e.message||e))}
};
window.adminSelectCreatorVideo=(id)=>{
 if(!isAdmin)return alert('Accès administrateur refusé.');
 const card=document.querySelector('#adminCreatorDetail [data-admin-video="'+CSS.escape(String(id))+'"]');
 if(!card)return;
 document.querySelectorAll('#adminCreatorDetail .admin-media-card').forEach(x=>x.classList.toggle('selected',x===card));
 window.adminSelectedCreatorVideo=String(id);
 const player=$('adminCreatorMediaPlayer');
 if(player){
  const url=card.dataset.mediaUrl||'',isImage=card.dataset.isImage==='1';
  player.innerHTML=isImage
   ?'<img class="admin-creator-media-full" src="'+esc(url)+'" alt="Photo de la publication">'
   :'<video class="admin-creator-media-full" controls autoplay playsinline webkit-playsinline preload="auto"></video><p class="small muted admin-video-play-status">Ouverture de la vidéo…</p>';
  const media=player.querySelector('video');
  if(media){
   media.volume=1;media.muted=false;media.src=url;
   media.addEventListener('playing',()=>{window.pauseBirthdayMusic?.();const note=player.querySelector('.admin-video-play-status');if(note)note.textContent='Lecture en cours · Utilisez les commandes du lecteur pour mettre en pause ou reprendre.'},{once:true});
   media.addEventListener('error',()=>{
    const note=player.querySelector('.admin-video-play-status');
    if(note)note.textContent='Lecture impossible : fichier inaccessible ou format non pris en charge.';
   });
   media.load();
   const playPromise=media.play();
   if(playPromise&&playPromise.catch)playPromise.catch(()=>{
    const note=player.querySelector('.admin-video-play-status');
    if(note)note.textContent='Touchez ▶ dans le lecteur pour démarrer la vidéo.';
   });
  }
 }
 const actions=$('adminMediaActions');if(!actions)return;
 actions.classList.remove('hidden');
 const status=card.querySelector('p')?.textContent?.trim().split(' · ')[0]||'';
 actions.innerHTML='<p class="small muted">État actuel : <b>'+esc(status)+'</b></p>'+
  '<div class="row" style="flex-wrap:wrap">'+
  (status==='masquee'?'<button type="button" onclick="adminCreatorVideoStatus(\'publiee\')">↻ Réactiver / réafficher</button>':'<button type="button" class="secondary" onclick="adminCreatorVideoStatus(\'masquee\')">Masquer</button>')+
  (status==='refusee'?'<button type="button" onclick="adminCreatorVideoStatus(\'publiee\')">Réexaminer et réactiver</button>':'<button type="button" class="danger" onclick="adminCreatorVideoStatus(\'refusee\')">Retirer / refuser</button>')+
  '<button type="button" class="danger" onclick="adminCreatorVideoDelete()">Supprimer définitivement</button></div>';
 player?.scrollIntoView({behavior:'smooth',block:'nearest'});
};
window.adminCreatorVideoStatus=async(status)=>{
 const id=window.adminSelectedCreatorVideo;
 if(!isAdmin||!id)return alert('Sélectionnez d’abord une publication.');
 const labels={publiee:'réactiver et réafficher',masquee:'masquer',refusee:'retirer / refuser'};
 if(!labels[status])return;
 if(!confirm('Confirmer : '+labels[status]+' cette publication ?'))return;
 const {error}=await db.from('videos').update({statut:status,updated_at:new Date().toISOString()}).eq('id',id);
 if(error){alert('Action impossible : '+error.message);return}
 const card=document.querySelector('#adminCreatorDetail [data-admin-video="'+CSS.escape(id)+'"]');
 if(card){
  const line=card.querySelector('p');if(line){const bits=line.textContent.split(' · ');bits[0]=status;line.textContent=bits.join(' · ')}
 }
 await loadStats();
 window.adminSelectCreatorVideo(id);
 loadFeed().catch(()=>{});
 alert(status==='masquee'?'Publication masquée.':status==='publiee'?'Publication réactivée et réaffichée.':'Publication retirée / refusée.');
};
window.adminCreatorVideoDelete=async()=>{
 const id=window.adminSelectedCreatorVideo;
 if(!isAdmin||!id)return;
 if(!confirm('Supprimer définitivement cette photo ou cette vidéo, son fichier et ses données associées ? Cette action est irréversible.'))return;
 try{
  const {data,error}=await db.functions.invoke('albertka-admin-delete-video',{body:{video_id:id}});
  if(error){let detail=error.message;try{const j=await error.context?.json();if(j?.error)detail=j.error}catch(_){}throw new Error(detail)}
  if(data?.error)throw new Error(data.error);
  document.querySelector('#adminCreatorDetail [data-admin-video="'+CSS.escape(id)+'"]')?.remove();
  window.adminSelectedCreatorVideo=null;
  $('adminCreatorMediaPlayer').innerHTML='<p class="small muted">Publication supprimée définitivement.</p>';
  $('adminMediaActions')?.classList.add('hidden');
  const count=$('adminPublicationSearchCount');
  if(count){const n=document.querySelectorAll('#adminCreatorDetail .admin-media-card').length;count.textContent=n+' publication(s)';}
  await loadStats();
  loadFeed().catch(()=>{});
  alert('Publication supprimée définitivement.');
 }catch(e){alert('Suppression impossible : '+(e.message||e))}
};
window.adminLoadAllUsers=async()=>{
 if(!isAdmin)return;
 const box=$('adminAllUsers');if(!box)return;
 box.innerHTML='<span class="small muted">Chargement de tous les utilisateurs…</span>';
 let users=[],offset=0;
 try{
  while(true){
   const result=await adminUsersRequest('list',{offset,limit:500});
   users=users.concat(result.users||[]);
   if(!result.has_more)break;
   offset=result.next_offset||users.length;
  }
  box.innerHTML=users.length?users.map(u=>'<button type="button" class="admin-user-chip '+(u.bloque?'blocked':'')+'" title="'+(u.bloque?'Profil bloqué':'Ouvrir le dossier')+'" onclick="adminOpenCreator(\''+u.id+'\')">'+esc(u.nom_affiche||'Utilisateur sans nom')+'</button>').join(''):'Aucun utilisateur enregistré.';
  const title=document.createElement('p');title.className='small muted';title.textContent=users.length+' utilisateur(s)';box.prepend(title);
 }catch(e){box.textContent='Impossible de charger les utilisateurs : '+(e.message||e)}
};
let adminCreatorSearchTimer=null;
$('adminCreatorSearch')?.addEventListener('input',()=>{clearTimeout(adminCreatorSearchTimer);const q=$('adminCreatorSearch').value.trim();if(q.length<2){$('adminCreatorResults').textContent='Tapez au moins 2 lettres du nom.';return}adminCreatorSearchTimer=setTimeout(()=>window.searchAdminCreators(),250)});
window.searchAdminCreators=async()=>{
 if(!isAdmin)return;
 const q=$('adminCreatorSearch')?.value.trim()||'',box=$('adminCreatorResults');if(!box)return;
 if(q.length<2){box.textContent='Tapez au moins 2 lettres du nom.';return}
 box.textContent='Recherche de tous les profils correspondants…';
 try{
  const result=await adminUsersRequest('search',{query:q});
  const data=result.users||[];
  box.innerHTML=data.length?'<p class="small muted">'+data.length+' profil(s) trouvé(s). Sélectionnez le bon utilisateur :</p>'+data.map(p=>'<div class="creator-list-item"><div class="row" style="align-items:center;gap:10px">'+(p.avatar_url?'<img src="'+esc(p.avatar_url)+'" alt="" style="width:46px;height:46px;border-radius:50%;object-fit:cover">':'<span style="width:46px;height:46px;border-radius:50%;display:grid;place-items:center;background:#263754">👤</span>')+'<div class="grow"><b>'+esc(p.nom_affiche||'Profil sans nom')+'</b><p class="small muted">Profil créé le '+new Date(p.created_at).toLocaleDateString('fr-FR')+' · '+(p.bloque?'<b style="color:#ff9b9b">BLOQUÉ</b>':'Profil actif')+'</p></div></div><div class="row" style="margin-top:8px;flex-wrap:wrap"><button type="button" onclick="adminOpenCreator(\''+p.id+'\')">VOIR PROFIL ET PUBLICATIONS</button><button type="button" class="secondary" onclick="adminToggleCreatorBlock(\''+p.id+'\','+(!p.bloque)+')">'+(p.bloque?'Débloquer':'Bloquer')+'</button><button type="button" class="danger" onclick="deleteCreatorPermanently(\''+p.id+'\')">Supprimer définitivement</button></div></div>').join(''):'Aucun profil trouvé pour ce nom.';
 }catch(error){box.textContent='Recherche impossible : '+error.message}
};
window.deleteCreatorPermanently=async(id)=>{if(!isAdmin)return alert('Accès administrateur refusé.');if(!confirm('SUPPRESSION DÉFINITIVE : ce profil, toutes ses vidéos, fichiers, commentaires, réactions, vues, messages privés, abonnements et preuves de paiement associés seront supprimés. Si ce profil est lié à un compte utilisateur dédié, ce compte sera également supprimé. Les statistiques quotidiennes historiques seront conservées. Cette action est irréversible. Continuer ?'))return;try{const {data,error}=await db.functions.invoke('albertka-admin-delete-creator',{body:{creator_id:id}});if(error){let detail=error.message;try{const j=await error.context?.json();if(j?.error)detail=j.error}catch{}throw new Error(detail)}if(data?.error)throw new Error(data.error);alert(data?.deleted_account?'Profil, publications et compte utilisateur supprimés définitivement.':'Profil et publications supprimés définitivement.');$('adminCreatorDetail').innerHTML='';await loadStats();await searchAdminCreators();loadFeed().catch(()=>{})}catch(e){alert('Suppression impossible : '+e.message)}};window.moderateComment=async(id,statut)=>{const {error}=await db.from('commentaires').update({statut}).eq('id',id);if(error)alert(error.message);else await adminTab('comments')};
window.saveSettings=async()=>{const valeur={orange:$('orangeNo').value.trim(),airtel:$('airtelNo').value.trim(),nom:$('payee').value.trim(),tarif_minute_fc:Math.max(1,Number($('rate').value)||100)};const {error}=await db.from('parametres_plateforme').upsert({cle:'paiement',valeur},{onConflict:'cle'});if(error)alert('Erreur : '+error.message);else{paymentSettings=valeur;alert('Paramètres enregistrés.');renderPaymentInstructions()}};

let publishedVideosChannel=null;
function startPublishedVideosSync(){
 if(publishedVideosChannel)db.removeChannel(publishedVideosChannel);
 publishedVideosChannel=db.channel('albertka-published-videos')
  .on('postgres_changes',{event:'INSERT',schema:'public',table:'videos'},payload=>{
   if(payload.new?.statut!=='publiee')return;
   const feed=$('feed');if(!feed)return;
   // Synchronisation silencieuse : ne jamais vider/recharger le fil pendant une lecture.
   syncNewPublishedVideosSilently().catch(e=>console.info('Publication reçue, synchronisation différée',e));
  })
  .on('postgres_changes',{event:'UPDATE',schema:'public',table:'videos',filter:'statut=eq.publiee'},payload=>{
   if(payload.new?.statut!=='publiee')return;
   const feed=$('feed');if(!feed)return;
   const alreadyVisible=feed.querySelector('[data-video-id="'+payload.new.id+'"]');
   if(alreadyVisible)return;
   // Le signal temps réel ne change jamais le contenu visible : il déclenche
   // uniquement une récupération silencieuse, avec insertion en fin de fil.
   syncNewPublishedVideosSilently().catch(e=>console.info('Synchronisation différée',e));
  })
  .subscribe(status=>console.info('Synchronisation des publications ALBERT-KA :',status));
}
function showNewPublishedNotice(){
 const feed=$('feed');if(!feed||$('newPublishedNotice'))return;
 const notice=document.createElement('div');notice.id='newPublishedNotice';notice.className='notice';
 notice.style.cssText='position:sticky;top:8px;z-index:8;text-align:center;margin:8px';
 notice.innerHTML='<button type="button" id="refreshPublishedFeed">Nouvelles vidéos publiées · Actualiser</button>';
 feed.prepend(notice);
 $('refreshPublishedFeed').addEventListener('click',()=>{notice.remove();loadFeed().catch(console.warn)});
}
// Filet de sécurité : récupère aussi les nouvelles publications si le temps réel est indisponible.
// Le polling de secours est centralisé dans scheduleSilentVideoSync (60 s).
// Il ajoute les publications en bas du fil et ne déclenche jamais loadFeed().
db.auth.onAuthStateChange((event)=>{if(event==='SIGNED_IN'||event==='SIGNED_OUT'){setTimeout(()=>{if($('adminCard').classList.contains('hidden')||adminPinLoginBusy)return;restoreAdmin().catch(error=>console.warn('Session administrateur conservée pendant une vérification réseau :',error?.message||error))},500)}});
// Le fil public ne dépend pas de la création de session visiteur ni des paramètres de paiement.
window.__akSplashActive=!!document.getElementById('akLaunchSplash');
const initialFeedElement=document.getElementById('feed');
if(window.__akSplashActive&&initialFeedElement)initialFeedElement.style.visibility='hidden';
loadFeed().catch(e=>{feedLoading=false;console.warn('Démarrage du fil ALBERT-KA',e);showFeedStatus('Le fil vidéo n’a pas pu démarrer. Touchez Réessayer.',true,true);scheduleFeedRetry()});
startPublishedVideosSync();

// La présentation reste visible au moins 15 secondes pendant le chargement silencieux du fil.
(function startAkLaunchSequence(){
 const splash=document.getElementById('akLaunchSplash');
 if(!splash)return;
 // La lecture audio est tentée immédiatement ; certains navigateurs mobiles exigent toutefois
 // une première interaction de l'utilisateur avant d'autoriser le son.
 try{window.startBirthdayMusic?.()}catch(error){console.info('Musique d’accueil en attente d’autorisation du navigateur',error)}
 window.akLaunchSplashTimer=setTimeout(()=>{
  splash.classList.add('ak-splash-hidden');
  setTimeout(()=>splash.remove(),550);
  const welcome=document.getElementById('akWelcomeScreen');
  if(welcome){welcome.classList.add('ak-welcome-visible');welcome.setAttribute('aria-hidden','false')}
  // Le deuxième accueil reste visible au moins 10 secondes complètes.
  window.akWelcomeScreenTimer=setTimeout(()=>{
   if(welcome){welcome.classList.add('ak-welcome-leaving');welcome.setAttribute('aria-hidden','true')}
   // Attendre la fin du fondu avant de révéler le fil et d'autoriser toute lecture.
   setTimeout(()=>{
    if(welcome)welcome.remove();
    window.__akSplashActive=false;
    const feed=document.getElementById('feed');if(feed)feed.style.visibility='visible';
    if(typeof window.__akStartFeedAfterSplash==='function')window.__akStartFeedAfterSplash();
    const intent=window.__akSplashIntent;window.__akSplashIntent=null;
    setTimeout(()=>{if(intent==='publish'&&typeof window.openSubmit==='function')window.openSubmit();if(intent==='share'&&typeof window.shareApp==='function')window.shareApp()},100);
   },550);
  },10000);
 },15000);
})();

// Les actions choisies sur la présentation sont exécutées après les 15 secondes minimales.
// Synchronisation légère : une vérification espacée remplace le flux temps réel permanent.
// Elle est suspendue lorsque l'application est masquée, hors ligne ou en mode économie de données.

async function recordDailyAppOpen(){try{const {data:{session}}=await db.auth.getSession();const user=session?.user;if(!user?.is_anonymous)return;const {error}=await db.from('ouvertures_quotidiennes').insert({visitor_id:user.id,jour:localDayKey()});if(error&&error.code!=='23505')console.warn('Ouverture quotidienne non enregistrée',error.message)}catch(e){console.warn('Comptage quotidien indisponible',e)}}
function akBrowserContext(){
 const ua=String(navigator.userAgent||'');
 const low=ua.toLowerCase();
 let browser='Navigateur inconnu',inside=false;
 if(/FBAN|FBAV|FB_IAB|FB4A|FB_IOS/i.test(ua)){browser='Facebook';inside=true}
 else if(/Instagram/i.test(ua)){browser='Instagram';inside=true}
 else if(/TikTok/i.test(ua)){browser='TikTok';inside=true}
 else if(/WhatsApp/i.test(ua)){browser='WhatsApp';inside=true}
 else if(/Line\//i.test(ua)){browser='LINE';inside=true}
 else if(/Edg\//i.test(ua))browser='Microsoft Edge';
 else if(/SamsungBrowser/i.test(ua))browser='Samsung Internet';
 else if(/OPR\//i.test(ua))browser='Opera';
 else if(/Firefox\//i.test(ua))browser='Firefox';
 else if(/CriOS\//i.test(ua))browser='Chrome (iOS)';
 else if(/Chrome\//i.test(ua))browser='Chrome';
 else if(/Safari\//i.test(ua))browser='Safari';
 const referrerHost=(()=>{try{return document.referrer?new URL(document.referrer).hostname.slice(0,120):''}catch(_){return ''}})();
 return {browser_name:browser,in_app_browser:inside,user_agent:ua.slice(0,350),referrer_host:referrerHost||null,entry_type:new URLSearchParams(location.search).has('video')?'video_link':'home'};
}
async function recordAppVisit(){
 try{
  const {data:{session}}=await db.auth.getSession();const user=session?.user;if(!user?.is_anonymous)return;
  const context=akBrowserContext();
  const {error}=await db.from('albertka_app_visits').insert({visitor_id:user.id,...context});
  if(error)console.warn('Visite ALBERT-KA non enregistrée',error.message);
 }catch(e){console.warn('Suivi de visite indisponible',e)}
}
function scheduleDailyOpenRollover(){const now=new Date(),next=new Date(now);next.setHours(23,0,0,0);if(next<=now)next.setDate(next.getDate()+1);setTimeout(async()=>{await recordDailyAppOpen();scheduleDailyOpenRollover()},Math.max(1000,next-now+1200))}
scheduleDailyOpenRollover();
document.addEventListener('visibilitychange',()=>{if(!document.hidden)recordDailyAppOpen()});
ensureVisitorSession().then(async()=>{await recordDailyAppOpen();await recordAppVisit()}).catch(e=>console.warn('Session visiteur indisponible',e));
loadSettings().catch(e=>console.warn('Paramètres indisponibles',e));
window.addEventListener('online',()=>{if(!feedLoading&&!feedFinished&&feedOffset===0)scheduleFeedRetry()});
const syncNetworkInfo=navigator.connection||navigator.mozConnection||navigator.webkitConnection;
syncNetworkInfo?.addEventListener?.('change',()=>scheduleSilentVideoSync());
restoreAdmin().catch(e=>console.warn('Administration indisponible',e));


// L'avatar de l'en-tête suit l'auteur de la vidéo actuellement affichée.
const headerFeed=$('feed');
if(headerFeed&&!headerFeed.dataset.akHeaderAvatarSync){
 headerFeed.dataset.akHeaderAvatarSync='1';
 headerFeed.addEventListener('scroll',()=>{if(!headerFeed.__akHeaderAvatarFrame){headerFeed.__akHeaderAvatarFrame=requestAnimationFrame(()=>{headerFeed.__akHeaderAvatarFrame=0;syncHeaderAvatarWithVisibleVideo()})}},{passive:true});
}
updateHeaderActiveProfile();


const ALBERTKA_VAPID_PUBLIC_KEY="BOd2RvltPkeX1uTgTNtTL7fUuWVxc5ZUBwq6Mv7_OS6i72SJbnZzW_OaR-yGGb-CjbyRg_NeNW1zVM-zmEFSaIo";
function akUrlBase64ToUint8Array(base64String){
 const padding="=".repeat((4-base64String.length%4)%4);
 const raw=atob((base64String+padding).replace(/-/g,"+").replace(/_/g,"/"));
 return Uint8Array.from([...raw].map(char=>char.charCodeAt(0)));
}
function akIsEmbeddedSocialBrowser(){
 const ua=navigator.userAgent||"";
 return /FBAN|FBAV|FB_IAB|Instagram/i.test(ua);
}
function akPushBrowserHelp(){
 if(akIsEmbeddedSocialBrowser())return "Ouvrez d’abord ALBERT-KA dans Google Chrome : dans Facebook, touchez ⋮ puis « Ouvrir dans un navigateur externe ».";
 if(!("serviceWorker" in navigator)||!("PushManager" in window)||!("Notification" in window))return "Ce navigateur ne prend pas en charge les notifications. Ouvrez le lien directement dans Google Chrome.";
 if(!window.isSecureContext)return "Les notifications nécessitent l’adresse HTTPS officielle d’ALBERT-KA.";
 return "";
}
window.enableAdminPushNotifications=async()=>{
 const status=$("adminPushStatus");
 const say=value=>{if(status)status.textContent=value};
 try{
  const help=akPushBrowserHelp();if(help){say(help);return;}
  if(!isAdmin){say("Reconnectez-vous à l’espace administrateur avec votre PIN, puis réessayez.");return;}
  if(Notification.permission==="denied"){
   say("Les notifications sont bloquées par Android/Chrome. Activez-les dans Chrome : ⋮ > Paramètres > Paramètres des sites > Notifications > ALBERT-KA > Autoriser. Puis revenez ici.");
   return;
  }
  // Demander l’autorisation immédiatement pendant le clic, avant toute attente réseau.
  let permission=Notification.permission;
  if(permission==="default")permission=await Notification.requestPermission();
  if(permission!=="granted"){say("Autorisation non accordée. Vérifiez les paramètres de notifications de Chrome sur le téléphone.");return;}
  await ensureVisitorSession();
  const registration=await navigator.serviceWorker.ready;
  if(!registration?.pushManager)throw new Error("Le service de notifications du navigateur n’est pas prêt. Rechargez ALBERT-KA dans Chrome.");
  let subscription=await registration.pushManager.getSubscription();
  if(!subscription)subscription=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:akUrlBase64ToUint8Array(ALBERTKA_VAPID_PUBLIC_KEY)});
  const {data,error}=await db.functions.invoke("albertka-push",{body:{action:"subscribe",subscription:subscription.toJSON()}});
  if(error)throw new Error(data?.error||error.message);
  say("Notifications enregistrées sur ce téléphone. Appuyez maintenant sur « Tester ».");
 }catch(error){console.error("ALBERT-KA push subscribe",error);say(error?.message||"Activation impossible. Vérifiez la connexion et réessayez.");}
};
window.testAdminPushNotification=async()=>{
 const status=$("adminPushStatus");
 const say=value=>{if(status)status.textContent=value};
 try{
  const help=akPushBrowserHelp();if(help){say(help);return;}
  if(!isAdmin){say("Reconnectez-vous à l’espace administrateur avec votre PIN.");return;}
  if(Notification.permission!=="granted"){say("Les notifications ne sont pas autorisées. Appuyez d’abord sur « Activer les notifications ».");return;}
  const registration=await navigator.serviceWorker.ready;
  const subscription=await registration.pushManager.getSubscription();
  if(!subscription){say("Ce téléphone n’est pas encore inscrit. Appuyez d’abord sur « Activer les notifications ».");return;}
  const {data,error}=await db.functions.invoke("albertka-push",{body:{action:"test"}});
  if(error)throw new Error(data?.error||error.message);
  say(data?.sent>0?"Test envoyé au téléphone. Regardez le volet des notifications Android.":"Aucun abonnement actif sur le compte administrateur. Réactivez les notifications.");
 }catch(error){console.error("ALBERT-KA push test",error);say(error?.message||"Test impossible. Vérifiez Internet puis réessayez.");}
};

})();
