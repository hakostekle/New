/* 3D background: lit shapes drawn with WebGL, no library. If WebGL is missing the gradient stays. */
(function(){
'use strict';
var cv=document.getElementById('bg3d');if(!cv)return;
var gl=cv.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:true});if(!gl)return;
var VS='attribute vec3 p,n;uniform vec3 pos,rot;uniform float s,asp;varying vec3 N,P;'+
'mat3 R(vec3 a){vec3 c=cos(a),d=sin(a);return mat3(1,0,0,0,c.x,d.x,0,-d.x,c.x)*mat3(c.y,0,-d.y,0,1,0,d.y,0,c.y)*mat3(c.z,d.z,0,-d.z,c.z,0,0,0,1);}'+
'void main(){mat3 m=R(rot);P=m*p*s+pos;N=m*n;float f=2.4,z=P.z;gl_Position=vec4(P.x*f/asp,P.y*f,(-z*1.002-0.2),-z);}';
var FS='precision mediump float;uniform vec3 a,b;uniform float al;varying vec3 N,P;'+
'void main(){vec3 n=normalize(N),v=normalize(-P),l=normalize(vec3(-0.5,0.8,0.6));float d=max(dot(n,l),0.0),sp=pow(max(dot(reflect(-l,n),v),0.0),36.0),fr=pow(1.0-abs(dot(n,v)),2.5);'+
'vec3 c=mix(b,a,n.y*0.5+0.5)*(0.22+0.8*d)+sp*0.85+fr*vec3(0.3,0.75,1.0)*0.9;gl_FragColor=vec4(c*al,al);}';
function sh(t,src){var o=gl.createShader(t);gl.shaderSource(o,src);gl.compileShader(o);return o}
var pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,VS));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(pr);
if(!gl.getProgramParameter(pr,gl.LINK_STATUS))return;
gl.useProgram(pr);
var U={};['pos','rot','s','asp','a','b','al'].forEach(function(k){U[k]=gl.getUniformLocation(pr,k)});
var Ap=gl.getAttribLocation(pr,'p'),An=gl.getAttribLocation(pr,'n');
function norm(v){var l=Math.hypot(v[0],v[1],v[2])||1;return[v[0]/l,v[1]/l,v[2]/l]}
function cross(a,b){return[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]}
function sub(a,b){return[a[0]-b[0],a[1]-b[1],a[2]-b[2]]}
function mesh(data){var b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);return{b:b,n:data.length/6}}
function surface(nu,nv,f){
  var d=[];
  for(var i=0;i<nu;i++)for(var j=0;j<nv;j++){
    [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]].forEach(function(o){var q=f((i+o[0])/nu,(j+o[1])/nv);d.push.apply(d,q[0].concat(q[1]))});
  }
  return mesh(d);
}
var TAU=Math.PI*2;
function sgn(x,e){return Math.sign(x)*Math.pow(Math.abs(x),e)}
function superShape(e){return surface(48,32,function(u,v){
  var t=u*TAU,f=(v-.5)*Math.PI,cf=Math.cos(f),sf=Math.sin(f),ct=Math.cos(t),st=Math.sin(t);
  return[[sgn(cf,e)*sgn(ct,e),sgn(sf,e),sgn(cf,e)*sgn(st,e)],norm([sgn(cf,2-e)*sgn(ct,2-e),sgn(sf,2-e),sgn(cf,2-e)*sgn(st,2-e)])];
})}
function tube(path,r,nu){return surface(nu,20,function(u,v){
  var c=path(u),T=norm(sub(path(u+.001),path(u-.001))),B=norm(cross(T,[0,.3,1])),N=cross(B,T),a=v*TAU;
  var n=[0,1,2].map(function(k){return N[k]*Math.cos(a)+B[k]*Math.sin(a)});
  return[[c[0]+n[0]*r,c[1]+n[1]*r,c[2]+n[2]*r],n];
})}
function gem(){
  var t=(1+Math.sqrt(5))/2,V=[[-1,t,0],[1,t,0],[-1,-t,0],[1,-t,0],[0,-1,t],[0,1,t],[0,-1,-t],[0,1,-t],[t,0,-1],[t,0,1],[-t,0,-1],[-t,0,1]].map(norm);
  var F=[0,11,5,0,5,1,0,1,7,0,7,10,0,10,11,1,5,9,5,11,4,11,10,2,10,7,6,7,1,8,3,9,4,3,4,2,3,2,6,3,6,8,3,8,9,4,9,5,2,4,11,6,2,10,8,6,7,9,8,1],d=[];
  for(var i=0;i<F.length;i+=3){var a=V[F[i]],b=V[F[i+1]],c=V[F[i+2]],n=norm(cross(sub(b,a),sub(c,a)));[a,b,c].forEach(function(p){d.push.apply(d,p.concat(n))})}
  return mesh(d);
}
var sphere=superShape(1),cube=superShape(.3),ico=gem();
var ring=tube(function(u){return[Math.cos(u*TAU),Math.sin(u*TAU),0]},.32,64);
var knot=tube(function(u){var t=u*TAU,r=.62+.28*Math.cos(3*t);return[r*Math.cos(2*t),r*Math.sin(2*t),.35*Math.sin(3*t)]},.17,160);
var V=[.55,.36,.96],B=[.31,.55,1],C=[.2,.85,.95],M=[.85,.27,.94],D=[.1,.08,.35];
/* mesh, screen x and y (-1..1), depth, size, colours, opacity */
var items=[
  [knot,-.82,.5,8,.9,V,B,.95],[sphere,.86,.66,9,.62,M,D,.92],[ring,.8,-.42,8,.8,C,V,.95],
  [cube,-.84,-.55,9,.58,B,D,.9],[ico,.42,.86,12,.55,C,B,.8],[sphere,-.4,-.9,11,.4,C,D,.8],
  [ico,-.55,.05,17,.5,M,V,.45],[ring,.5,.12,19,.7,V,D,.4],[sphere,.1,-.62,20,.45,B,D,.4]
];
var mx=0,my=0,tx=0,ty=0,raf=0,last=0;
function still(){return document.documentElement.classList.contains('calm')||matchMedia('(prefers-reduced-motion: reduce)').matches}
function draw(ms){
  var dpr=Math.min(window.devicePixelRatio||1,1.5),w=Math.round(cv.clientWidth*dpr),h=Math.round(cv.clientHeight*dpr);
  if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
  var asp=w/(h||1),t=still()?4:ms/1000,small=Math.min(1,.45+asp*.45);
  tx+=(mx-tx)*.04;ty+=(my-ty)*.04;
  gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  gl.uniform1f(U.asp,asp);
  items.slice().sort(function(a,b){return b[3]-a[3]}).forEach(function(o,i){
    var z=o[3],hh=z/2.4,hw=hh*asp;
    gl.uniform3f(U.pos,o[1]*hw+tx*(14/z)*.35,o[2]*hh+Math.sin(t*.45+i*1.7)*.22-ty*(14/z)*.25,-z);
    gl.uniform3f(U.rot,t*.17+i,t*.23+i*2.1,t*.09+i*.6);
    gl.uniform1f(U.s,o[4]*small);gl.uniform3fv(U.a,o[5]);gl.uniform3fv(U.b,o[6]);gl.uniform1f(U.al,o[7]);
    gl.bindBuffer(gl.ARRAY_BUFFER,o[0].b);
    gl.enableVertexAttribArray(Ap);gl.enableVertexAttribArray(An);
    gl.vertexAttribPointer(Ap,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(An,3,gl.FLOAT,false,24,12);
    gl.drawArrays(gl.TRIANGLES,0,o[0].n);
  });
}
function loop(ms){
  raf=requestAnimationFrame(loop);
  if(ms-last<32||(still()&&ms-last<500))return;
  last=ms;draw(ms);
}
addEventListener('pointermove',function(e){mx=e.clientX/innerWidth*2-1;my=e.clientY/innerHeight*2-1},{passive:true});
document.addEventListener('visibilitychange',function(){cancelAnimationFrame(raf);if(!document.hidden)raf=requestAnimationFrame(loop)});
draw(0);raf=requestAnimationFrame(loop);
})();
