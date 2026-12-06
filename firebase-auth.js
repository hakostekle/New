(function(){
'use strict';
const IMAGEKIT_PUBLIC_KEY='public_5k2K8ieX/QpQE53A8meRJ3+1btc=';
const FIREBASE_CONFIG={
 apiKey:"AIzaSyBFbhJ4znvAv-Lg0VL5l_JrVmVNQZJbgik",
 authDomain:"stef-ai.firebaseapp.com",
 projectId:"stef-ai",
 storageBucket:"stef-ai.firebasestorage.app",
 messagingSenderId:"309425570809",
 appId:"1:309425570809:web:d2da2ec3fa81de50a5b328",
 measurementId:"G-N8SV85HNKN"
};
let auth,db,authMode='signup',pickedMedia=null,feedUnsub=null,firebaseStarted=false;
window.stefCurrentUser=null;
const $=id=>document.getElementById(id);
const safe=s=>String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const toastMsg=t=>{if(typeof toast==='function')toast(t);else alert(t)};
function modal(open){$('stefAuthModal').style.display=open?'flex':'none';if(open)$('stefAuthEmail').focus()}
function setAuthMode(mode){
 authMode=mode;
 $('stefAuthTitle').textContent=mode==='signup'?'Create your account':'Sign in to STEF AI';
 $('stefNameWrap').style.display=mode==='signup'?'block':'none';
 $('stefAuthSubmit').textContent=mode==='signup'?'Create account':'Sign in';
 $('stefForgotPassword').style.display=mode==='signup'?'none':'block';
 $('stefAuthSwitch').textContent=mode==='signup'?'Already have an account? Sign in':'New to STEF AI? Create account';
 $('stefAuthError').textContent='';
}
function avatarHtml(url,name){
 if(url)return '<img class="social-avatar" src="'+safe(url)+'" alt="">';
 return '<div class="social-avatar">'+safe((name||'S').trim().charAt(0).toUpperCase())+'</div>';
}
function fmtDate(ts){
 try{return ts&&ts.toDate?ts.toDate().toLocaleString(): 'Just now'}catch(e){return 'Just now'}
}
function updateIdentity(){
 const u=window.stefCurrentUser;
 const name=u?(u.displayName||u.email.split('@')[0]):'Browsing as guest';
 if($('stefSocialIdentity'))$('stefSocialIdentity').textContent=name;
 if($('stefSocialSub'))$('stefSocialSub').textContent=u?u.email:'Sign in to publish posts and follow people';
 if($('stefMiniAvatar'))$('stefMiniAvatar').innerHTML=u&&u.photoURL?'<img class="social-avatar" src="'+safe(u.photoURL)+'" alt="">':safe(name.charAt(0).toUpperCase());
 const composer=$('stefSocialComposer');
 if(composer)composer.style.opacity=u?'1':'.72';
}
function renderFeed(snapshot){
 const box=$('stefFeed');if(!box)return;
 if(!snapshot||snapshot.empty){box.innerHTML='<div class="social-empty">No posts yet. Be the first to share something!</div>';return}
 const posts=[];
 snapshot.forEach(doc=>posts.push({id:doc.id,...doc.data()}));
 box.innerHTML=posts.map(p=>{
  const u=window.stefCurrentUser,liked=!!(u&&Array.isArray(p.likedBy)&&p.likedBy.includes(u.uid));
  let media='';
  if(p.mediaUrl){
   media=p.mediaType==='video'?'<video class="social-media" controls preload="metadata" src="'+safe(p.mediaUrl)+'"></video>':'<img class="social-media" loading="lazy" src="'+safe(p.mediaUrl)+'" alt="Post image">';
  }
  return '<article class="social-post" data-post="'+safe(p.id)+'"><div class="social-post-top">'+avatarHtml(p.authorPhoto,p.authorName)+'<div style="min-width:0"><div class="social-post-name">'+safe(p.authorName||'STEF user')+'</div><div class="social-muted">'+safe(fmtDate(p.createdAt))+'</div></div>'+
   (u&&u.uid!==p.authorId?'<button class="social-btn" data-social="follow" data-uid="'+safe(p.authorId)+'">'+((Array.isArray(u.following)&&u.following.includes(p.authorId))?'Following · Unfollow':'Follow')+'</button>':'')+
   '</div><div class="social-post-text">'+safe(p.text||'')+'</div>'+media+
   '<div class="social-actions"><button class="social-btn" data-social="like" data-id="'+safe(p.id)+'">'+(liked?'♥ Liked':'♡ Like')+' · '+(p.likeCount||0)+'</button><button class="social-btn" data-social="share" data-id="'+safe(p.id)+'">Share</button></div></article>';
 }).join('');
}
function loadFeed(){
 if(!db)return;
 if(feedUnsub)feedUnsub();
 feedUnsub=db.collection('posts').orderBy('createdAt','desc').limit(50).onSnapshot(renderFeed,err=>{
  const box=$('stefFeed');if(box)box.innerHTML='<div class="social-empty">Could not load posts. Check that Firestore is enabled and its rules are published.<br><small>'+safe(err.message)+'</small></div>';
 });
}
window.stefLoadFeed=loadFeed;
async function requireUser(){
 if(window.stefCurrentUser)return window.stefCurrentUser;
 setAuthMode('signup');modal(true);throw new Error('Please create an account or sign in first.');
}
async function uploadFile(file,path){
 if(!file) return null;
 if(!window.stefCurrentUser) throw new Error('Please sign in before uploading.');
 const isVideo=file.type.startsWith('video/');
 const maxBytes=isVideo?100*1024*1024:10*1024*1024;
 if(!isVideo && !file.type.startsWith('image/')) throw new Error('Please choose an image or video file.');
 if(file.size>maxBytes) throw new Error(isVideo?'Video must be 100 MB or smaller.':'Image must be 10 MB or smaller.');
 const token=await window.stefCurrentUser.getIdToken();
 const authRes=await fetch('/api/imagekit-auth',{method:'GET',headers:{Authorization:'Bearer '+token}});
 const authData=await authRes.json().catch(()=>({}));
 if(!authRes.ok) throw new Error(authData.error||'Could not prepare secure media upload.');
 const form=new FormData();
 form.append('file',file);
 form.append('fileName',(path.split('/').pop()||file.name).slice(0,180));
 form.append('publicKey',IMAGEKIT_PUBLIC_KEY);
 form.append('token',authData.token);
 form.append('expire',String(authData.expire));
 form.append('signature',authData.signature);
 form.append('useUniqueFileName','true');
 form.append('folder','/stef-ai-social');
 const uploadRes=await fetch('https://upload.imagekit.io/api/v1/files/upload',{method:'POST',body:form});
 const uploaded=await uploadRes.json().catch(()=>({}));
 if(!uploadRes.ok) throw new Error(uploaded.message||'ImageKit upload failed.');
 if(!uploaded.url) throw new Error('ImageKit did not return a media URL.');
 return uploaded.url;
}
async function publish(){
 try{
  const user=await requireUser(),text=$('stefPostText').value.trim();
  if(!text&&!pickedMedia)throw new Error('Write something or attach an image/video.');
  let mediaUrl='',mediaType='';
  if(pickedMedia){
   mediaType=pickedMedia.type.startsWith('video/')?'video':'image';
   mediaUrl=await uploadFile(pickedMedia,'posts/'+user.uid+'/'+Date.now()+'_'+pickedMedia.name.replace(/[^a-zA-Z0-9._-]/g,'_'));
  }
  await db.collection('posts').add({authorId:user.uid,authorName:user.displayName||user.email.split('@')[0],authorPhoto:user.photoURL||'',text,mediaUrl,mediaType,likeCount:0,likedBy:[],createdAt:firebase.firestore.FieldValue.serverTimestamp()});
  $('stefPostText').value='';pickedMedia=null;$('stefPickedFile').textContent='No media selected';$('stefPostFile').value='';
  toastMsg('Post published');loadFeed();
 }catch(e){toastMsg(e.message||'Could not publish post')}
}
async function likePost(id){
 const u=await requireUser(),ref=db.collection('posts').doc(id);
 await db.runTransaction(async tx=>{
  const s=await tx.get(ref);if(!s.exists)throw new Error('Post no longer exists.');
  const d=s.data(),arr=Array.isArray(d.likedBy)?d.likedBy:[];
  const liked=arr.includes(u.uid);
  tx.update(ref,{likedBy:liked?firebase.firestore.FieldValue.arrayRemove(u.uid):firebase.firestore.FieldValue.arrayUnion(u.uid),likeCount:Math.max(0,(d.likeCount||0)+(liked?-1:1))});
 });
}
async function followUser(uid){
 const u=await requireUser();if(uid===u.uid)return;
 const meRef=db.collection('users').doc(u.uid),themRef=db.collection('users').doc(uid);
 const alreadyFollowing=await db.runTransaction(async tx=>{
  const meSnap=await tx.get(meRef),themSnap=await tx.get(themRef);
  if(!themSnap.exists) throw new Error('This user profile could not be found.');
  const mine=meSnap.exists&&Array.isArray(meSnap.data().following)?meSnap.data().following:[];
  const already=mine.includes(uid);
  tx.set(meRef,{following:already?firebase.firestore.FieldValue.arrayRemove(uid):firebase.firestore.FieldValue.arrayUnion(uid),email:u.email,displayName:u.displayName||''},{merge:true});
  tx.set(themRef,{followers:already?firebase.firestore.FieldValue.arrayRemove(u.uid):firebase.firestore.FieldValue.arrayUnion(u.uid)},{merge:true});
  return already;
 });
 u.following=Array.isArray(u.following)?u.following.slice():[];
 if(alreadyFollowing)u.following=u.following.filter(x=>x!==uid);else if(!u.following.includes(uid))u.following.push(uid);
 toastMsg(alreadyFollowing?'Unfollowed user':'Following user');
 loadFeed();
}
function profilePanel(){
 const u=window.stefCurrentUser;if(!u){setAuthMode('signup');modal(true);return}
 $('stefMyProfile').style.display=$('stefMyProfile').style.display==='block'?'none':'block';
 $('stefProfileName').textContent=u.displayName||u.email.split('@')[0];
 $('stefProfileEmail').textContent=u.email;
 $('stefProfilePhoto').src=u.photoURL||'';
}
async function changeAvatar(file){
 const u=await requireUser();if(!file)return;
 try{
  const url=await uploadFile(file,'avatars/'+u.uid+'/profile_'+Date.now());
  await u.updateProfile({photoURL:url});
  await db.collection('users').doc(u.uid).set({displayName:u.displayName||u.email.split('@')[0],photoURL:url,email:u.email},{merge:true});
  updateIdentity();profilePanel();toastMsg('Profile picture updated');
 }catch(e){toastMsg(e.message||'Could not update profile picture')}
}
async function copyProfile(){
 const u=await requireUser();
 const link=location.origin+location.pathname+'#social?profile='+encodeURIComponent(u.uid);
 try{await navigator.clipboard.writeText(link);toastMsg('Profile link copied')}catch(e){prompt('Copy your profile link',link)}
}
async function signOut(){
 try{await auth.signOut();$('stefMyProfile').style.display='none';toastMsg('Signed out')}catch(e){toastMsg(e.message)}
}
document.addEventListener('submit',async e=>{
 if(e.target.id!=='stefAuthForm')return;e.preventDefault();
 const email=$('stefAuthEmail').value.trim(),password=$('stefAuthPassword').value,name=$('stefAuthName').value.trim();
 $('stefAuthError').textContent='Working…';
 try{
  let cred;
  if(authMode==='signup'){
   if(name.length<2)throw new Error('Username must contain at least 2 characters.');
   cred=await auth.createUserWithEmailAndPassword(email,password);
   await cred.user.updateProfile({displayName:name});
   await db.collection('users').doc(cred.user.uid).set({displayName:name,email,photoURL:'',following:[],createdAt:firebase.firestore.FieldValue.serverTimestamp()},{merge:true});
  }else cred=await auth.signInWithEmailAndPassword(email,password);
  modal(false);$('stefAuthForm').reset();toastMsg('Welcome to STEF AI');
 }catch(err){$('stefAuthError').textContent=err.message||'Could not authenticate'}
});
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-social]');if(!b)return;
 const a=b.dataset.social;
 try{
  if(a==='auth'){setAuthMode('signup');modal(true)}
  if(a==='close-auth')modal(false);
  if(a==='pick-media')$('stefPostFile').click();
  if(a==='publish')await publish();
  if(a==='refresh')loadFeed();
  if(a==='profile')profilePanel();
  if(a==='change-avatar')$('stefAvatarFile').click();
  if(a==='copy-profile')await copyProfile();
  if(a==='signout')await signOut();
  if(a==='like')await likePost(b.dataset.id);
  if(a==='follow')await followUser(b.dataset.uid);
  if(a==='share'){
   const link=location.origin+location.pathname+'#social';
   try{await navigator.clipboard.writeText(link);toastMsg('Community link copied')}catch(_){prompt('Copy link',link)}
  }
 }catch(err){toastMsg(err.message||'Action failed')}
});
$('stefAuthSwitch').addEventListener('click',()=>setAuthMode(authMode==='signup'?'signin':'signup'));
$('stefForgotPassword').addEventListener('click',async()=>{
 const email=$('stefAuthEmail').value.trim();
 if(!email){$('stefAuthError').textContent='Enter your email address first.';$('stefAuthEmail').focus();return;}
 $('stefAuthError').textContent='Sending password reset email…';
 try{
  await auth.sendPasswordResetEmail(email);
  $('stefAuthError').textContent='Password reset email sent. Check your inbox and spam folder.';
 }catch(err){
  $('stefAuthError').textContent=err.message||'Could not send password reset email.';
 }
});
$('stefPostFile').addEventListener('change',e=>{
 pickedMedia=e.target.files&&e.target.files[0]||null;
 $('stefPickedFile').textContent=pickedMedia?pickedMedia.name+' · '+Math.round(pickedMedia.size/1024)+' KB':'No media selected';
});
$('stefAvatarFile').addEventListener('change',e=>changeAvatar(e.target.files&&e.target.files[0]));
function initFirebase(){
 if(firebaseStarted)return;
 firebaseStarted=true;
 try{
  if(!window.firebase)throw new Error('Firebase SDK did not load. Check your internet connection and reload the page.');
  if(!firebase.apps.length)firebase.initializeApp(FIREBASE_CONFIG);
  auth=firebase.auth();db=firebase.firestore();
  auth.onAuthStateChanged(async user=>{
   window.stefCurrentUser=user||null;
   if(user){
    try{const profileSnap=await db.collection('users').doc(user.uid).get();user.following=profileSnap.exists&&Array.isArray(profileSnap.data().following)?profileSnap.data().following:[];}catch(_){}
    try{
     await db.collection('users').doc(user.uid).set({email:user.email,displayName:user.displayName||'',photoURL:user.photoURL||''},{merge:true});
    }catch(_){}
   }
   updateIdentity();renderProfile();
   if(typeof state!=='undefined'&&state.view==='social')loadFeed();
  });
  loadFeed();
 }catch(e){
  const box=$('stefFeed');if(box)box.innerHTML='<div class="social-empty">Firebase setup error: '+safe(e.message)+'</div>';
 }
}
document.addEventListener('DOMContentLoaded',initFirebase);
if(document.readyState!=='loading')initFirebase();
})();
