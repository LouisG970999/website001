// Lichtlinien (WebGL) hinter den dunklen Abschnitten. Eine Leinwand, pausiert außerhalb dunkler Abschnitte.
(function(){
 var reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
 var small=innerWidth<860;
 var cv=document.createElement('canvas');cv.className='fx-light';cv.setAttribute('aria-hidden','true');document.body.prepend(cv);
 var gl=cv.getContext('webgl',{antialias:false,premultipliedAlpha:false,powerPreference:'low-power'});
 if(!gl){cv.remove();return;}
 document.documentElement.classList.add('has-fx');
 // Szenen: Brennpunkt x,y, Winkel, Fächer, Krümmung, Wirbel, Kegel, Boden, Helligkeit, Limettenanteil
 var SC={hero:[-.62,-.38,.42,1.5,.36,.9,0,0,1.05,.16],how:[.95,.35,3.0,.9,.22,0,0,0,.7,.06],join:[.05,-.42,.25,1.0,.40,.7,0,0,.9,.3],funk:[.75,-.38,2.55,.8,.35,.5,0,0,.95,.12],steps:[-.8,.55,-.45,1.1,.22,0,0,0,.85,.2]};
 if(small){SC.hero=[-.25,-.5,.9,1.0,.3,.6,0,0,.7,.14];}
 var secs=[].map.call(document.querySelectorAll('main [data-fx]'),function(el){return [el.getAttribute('data-fx'),el];});
 var vs='attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
 var fs='#define N '+(small?32:56)+'\n'+`precision highp float;
  uniform vec2 R;uniform float T;uniform vec4 A;uniform vec4 B;uniform float I;uniform float F;uniform float G;
  float h1(float n){return fract(sin(n*127.1)*43758.5453);}
  float h2(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453);}
  vec3 blue=vec3(.09,.36,1.),ice=vec3(.55,.83,1.),wht=vec3(.92,.96,1.),vio=vec3(.42,.38,1.),lime=vec3(1.,.77,.19);
  vec3 fib(vec2 uv){
    vec2 f=A.xy; vec2 p=uv-f; float c=cos(A.z),s=sin(A.z); p=mat2(c,-s,s,c)*p;
    float x=p.x; vec3 col=vec3(0.);
    float fade=smoothstep(-.03,.14,x)*exp(-max(x,0.)*.22);
    if(fade<.001) return col;
    for(int i=0;i<N;i++){
      float k=float(i)/float(N-1); float r=h1(k*91.7);
      float ang=(k*2.-1.)*A.w;
      float bend=B.x*x*x*(.35+1.1*r);
      float wav=sin(x*(1.3+r*1.8)+k*6.283+T*.55)*.085*(x+.08)*(.4+r)+sin(x*3.9-T*.37+k*37.)*.022*x;
      float y=ang*x*.5+bend+wav;
      float d=abs(p.y-y);
      float w=.0014+.007*smoothstep(0.,1.6,x)*(.4+r);
      float g=w/(d+w*.5)*fade*(.45+.55*sin(T*.9+k*23.));
      vec3 cc=mix(blue,ice,r); cc=mix(cc,vio,step(.86,r)*.6); cc=mix(cc,wht,smoothstep(.9,1.,r)); cc=mix(cc,lime,step(1.-G,h1(k*13.3+.7)));
      col+=cc*g*.2;
    }
    float mid=.42*B.x*x*x;
    float vol=exp(-pow((p.y-mid)/(.07+.3*max(x,0.)),2.))*fade;
    col+=mix(blue,ice,.25)*vol*.45;
    return col;
  }
  void main(){
    vec2 uv=(gl_FragCoord.xy-.5*R)/R.y;
    vec3 col=vec3(0.);
    col+=fib(uv)*I;
    // floor reflection
    float fy=-.36;
    if(B.w>.01 && uv.y<fy){ vec2 m=vec2(uv.x+sin(uv.y*90.+T)*.003,2.*fy-uv.y); col+=fib(m)*I*B.w*.45*smoothstep(-.6,fy,uv.y); }
    // swirl arcs around focal
    if(B.y>.01){
      vec2 q=uv-A.xy; q.y*=1.15; float rr=length(q); float a=atan(q.y,q.x);
      for(int j=0;j<9;j++){ float fj=float(j); float rad=.05+fj*.018+h1(fj)*.02;
        float win=smoothstep(.55,1.,cos(a-(T*(.18+h1(fj+3.)*.25)*(mod(fj,2.)*2.-1.)+fj*1.7)));
        float w=.0012+.0015*h1(fj+9.);
        col+=mix(ice,wht,h1(fj+1.))*w/(abs(rr-rad)+w*.6)*win*.11*B.y*I; }
      col+=wht*exp(-rr*24.)*.95*B.y*I;
      col+=blue*exp(-rr*5.)*.25*B.y*I;
    }
    // spotlight cone from above
    if(B.z>.01){
      vec2 o=vec2(A.x*.6,.62); vec2 d=uv-o; float an=atan(d.x,-d.y);
      float cone=smoothstep(.42,.0,abs(an+.18))*smoothstep(1.6,.0,length(d));
      float streak=.55+.45*sin(an*60.+T*.6)*sin(an*23.-T*.4);
      col+=mix(blue,ice,.4)*cone*streak*.55*B.z;
      col+=ice*smoothstep(.06,.0,abs(an+.18))*smoothstep(1.4,.0,length(d))*.25*B.z;
    }
    // dust particles riding the light
    vec2 g=gl_FragCoord.xy/6.; vec2 id=floor(g); float hs=h2(id);
    float lum=dot(col,vec3(.3,.5,.2));
    if(hs>.985){ vec2 cpos=fract(g)-.5; float tw=.5+.5*sin(T*2.+hs*90.); col+=ice*smoothstep(.22,.0,length(cpos))*tw*min(lum*4.,1.)*.8; }
    col*=smoothstep(1.45,.2,length(uv*vec2(.7,1.)));
    col+=vec3(.01,.025,.06)*(1.-length(uv)*.6);
    col+=(h2(gl_FragCoord.xy+T)-.5)*.02;
    col=1.-exp(-col*1.2);
    gl_FragColor=vec4(col,1.);
  }`;
 function sh(t,s){var o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))console.warn(gl.getShaderInfoLog(o));return o;}
 var pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,vs));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,fs));gl.linkProgram(pr);gl.useProgram(pr);
 var b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
 var loc=gl.getAttribLocation(pr,'p');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
 var U=function(n){return gl.getUniformLocation(pr,n);};var uR=U('R'),uT=U('T'),uA=U('A'),uB=U('B'),uI=U('I'),uG=U('G');
 function fit(){var d=Math.min(devicePixelRatio||1,1.5)*(small?.5:.6);cv.width=Math.round(innerWidth*d);cv.height=Math.round(innerHeight*d);gl.viewport(0,0,cv.width,cv.height);}
 fit();addEventListener('resize',function(){small=innerWidth<860;fit();});
 var cur=SC.hero.slice(),tgt=SC.hero,vis=1,vcur=1,mx=0,my=0,smx=0,smy=0;
 addEventListener('pointermove',function(e){mx=e.clientX/innerWidth-.5;my=e.clientY/innerHeight-.5;},{passive:true});
 function pick(){var mid=innerHeight*.5,best=null,any=false;secs.forEach(function(s){var r=s[1].getBoundingClientRect();if(r.bottom>0&&r.top<innerHeight)any=true;if(r.top<=mid&&r.bottom>=mid)best=s[0];});
  vis=best?1:0;if(best)tgt=SC[best];return any;}
 var t0=performance.now(),last=0,running=false;
 function draw(now){var k=reduce?1:.05;for(var i=0;i<10;i++)cur[i]+=(tgt[i]-cur[i])*k;vcur+=(vis-vcur)*(reduce?1:.06);smx+=(mx-smx)*.05;smy+=(my-smy)*.05;
  gl.uniform2f(uR,cv.width,cv.height);gl.uniform1f(uT,reduce?6:(now-t0)/1000);
  gl.uniform4f(uA,cur[0]+smx*.06,cur[1]-smy*.05,cur[2],cur[3]);gl.uniform4f(uB,cur[4],cur[5],0,0);gl.uniform1f(uI,cur[8]*vcur);gl.uniform1f(uG,cur[9]);
  gl.drawArrays(gl.TRIANGLES,0,3);}
 function loop(now){if(!running)return;if(now-last>=33){last=now;draw(now);}requestAnimationFrame(loop);}
 function check(){var any=pick();if(reduce){draw(performance.now());return;}
  var want=any&&!document.hidden;if(want&&!running){running=true;requestAnimationFrame(loop);}else if(!want){running=false;}}
 addEventListener('scroll',check,{passive:true});document.addEventListener('visibilitychange',check);check();draw(performance.now());
})();
