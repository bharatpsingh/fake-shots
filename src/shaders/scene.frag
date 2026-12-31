#version 300 es
precision highp float;
uniform sampler2D T,Prev,BG; uniform vec2 R; uniform vec3 C,X,Y,F; uniform float tanV,asp,focus,ap,range,spot,boost,frame; uniform int N;
uniform vec2 foc,light; uniform vec3 tint; uniform float lsize,lpow,amb,sheen;
uniform vec2 bgScale,bgOff,shOff; uniform float bgBlur,bgBright,bgLod,radius,shadow;
out vec4 o;
vec3 ray(vec2 p){return F+X*p.x*tanV*R.x/R.y+Y*p.y*tanV;}
vec2 hit(vec2 p){vec3 d=ray(p);float t=d.z<-1e-4?-C.z/d.z:1e4;return C.xy+d.xy*t;}
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
// signed distance to the picture, a rounded rectangle on the plane
float box(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
void main(){
 vec2 px=gl_FragCoord.xy, p=(px/R)*2.-1.;
 vec2 g=hit(p); float z=dot(vec3(g,0.)-C,F);
 float e=mix(abs(z-focus),distance(g,foc)*.7,spot);
 float c=ap*max(0.,e-range)/max(z,.01);              // blur radius, in half frame heights
 float cpx=c*R.y*.5, bpx=bgBlur*R.y*.5;
 vec2 one=2./R, dx=(hit(p+vec2(one.x,0.))-g)/vec2(asp,1.), dy=(hit(p+vec2(0.,one.y))-g)/vec2(asp,1.);
 float k=max(1.,cpx*(frame<1.?.35:.1)); dx*=k;dy*=k;
 vec2 hb=vec2(asp,1.)*.5;
 float a=h(px),b=h(px+71.7); vec3 s=vec3(0.);
 for(int i=0;i<N;i++){
  float n=frame*float(N)+float(i);
  float u=fract(a+n*.7548776662),v=fract(b+n*.5698402910),r=sqrt(u),q=6.2831853*v;
  vec2 j=vec2(fract(b+n*.8191725134),fract(a+n*.6710436067))-.5;
  vec2 disk=vec2(cos(q)*R.y/R.x,sin(q))*r;
  vec2 pp=p+j*one+disk*c;
  bool onPlane=ray(pp).z<-1e-4;
  vec2 m=hit(pp);
  if(onPlane&&box(m,hb,radius)<=0.){
   // the picture is in front, its own lens blur decides how far it spreads
   vec2 t=m/vec2(asp,1.)+.5;
   vec3 col=textureGrad(T,clamp(t,.0005,.9995),dx,dy).rgb;
   float l=max(col.r,max(col.g,col.b)); col*=1.+boost*l*l*smoothstep(0.,12.,cpx);
   vec2 dl=m-light; float pool=exp(-dot(dl,dl)/(lsize*lsize));
   s+=col*(amb+lpow*pool*mix(vec3(1.),tint,.6))+tint*sheen*pool*.12;
  }else{
   // the background lies far behind, with a blur of its own and the shadow of the picture
   vec2 bp=p+j*one+disk*bgBlur;
   vec3 col=textureLod(BG,bp*.5*bgScale+.5+bgOff,bgLod).rgb*bgBright;
   float l=max(col.r,max(col.g,col.b)); col*=1.+boost*l*l*smoothstep(0.,12.,bpx);
   if(onPlane){col*=1.-shadow*.85*(1.-smoothstep(-.02,.16,box(m-shOff,hb,radius)));}
   s+=col;
  }
 }
 s/=float(N);
 o=vec4(mix(texelFetch(Prev,ivec2(px),0).rgb,s,1./(frame+1.)),1.);
}
