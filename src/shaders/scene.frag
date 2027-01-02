#version 300 es
precision highp float;
uniform sampler2D T,Prev,BG; uniform vec2 R; uniform vec3 C,X,Y,F; uniform float tanV,asp,focus,ap,range,spot,boost,frame; uniform int N;
uniform vec2 foc,light,rim; uniform vec3 tint,rimc; uniform float lsize,lpow,amb,sheen,rimpow;
uniform vec2 bgScale,bgOff,shOff; uniform float bgBlur,bgBright,bgLod,radius,shadow;
uniform sampler2D O0,O1,O2,O3,O4,O5,O6,O7; uniform vec4 oXf[8],oM[8]; uniform float oB[8],oL[8];
uniform float gloss,glossPos,ana,blades;
uniform vec2 tsz; uniform float pix;
out vec4 o;
vec3 ray(vec2 p){return F+X*p.x*tanV*R.x/R.y+Y*p.y*tanV;}
vec2 hit(vec2 p){vec3 d=ray(p);float t=d.z<-1e-4?-C.z/d.z:1e4;return C.xy+d.xy*t;}
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
// signed distance to the picture, a rounded rectangle on the plane
float box(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
// how far along the reveal direction a point of the layer lies: 0 left, 1 right, 2 top, 3 bottom is where it starts
float along(vec2 l,float d){return d<.5?l.x:d<1.5?1.-l.x:d<2.5?1.-l.y:l.y;}
float revealed(vec2 l,vec4 m){float e=m.z*1.04;return clamp((e-along(l,m.w))/.04,0.,1.);}
// how a layer mixes with what is under it: normal, screen, add, multiply, overlay
vec3 blendc(vec3 b,vec3 s,float m){vec3 c=min(b,vec3(1.));
 return m<.5?s:m<1.5?1.-(1.-c)*(1.-s):m<2.5?b+s:m<3.5?b*s:mix(2.*c*s,1.-2.*(1.-c)*(1.-s),step(.5,c));}
// a layer on the picture: centre and size in picture coordinates (size is a share of the picture width), turned around its centre
vec3 over(sampler2D S,vec4 xf,vec4 m,float b,float bl,vec2 t,vec2 gx,vec2 gy,vec3 col){
 if(m.y<=0.)return col;
 float c=cos(xf.w),s=sin(xf.w);mat2 M=mat2(c,-s,s,c);
 vec2 size=vec2(xf.z*asp,xf.z*asp/m.x);
 vec2 l=M*((t-vec2(xf.x,1.-xf.y))*vec2(asp,1.))/size+.5;
 if(l.x<0.||l.x>1.||l.y<0.||l.y>1.)return col;
 // blur reads a smaller mip level, the lens jitter between passes smooths its steps
 float k=1.+b*b*120.;
 vec4 o=textureGrad(S,l,M*(gx*vec2(asp,1.))/size*k,M*(gy*vec2(asp,1.))/size*k);
 return mix(col,blendc(col,o.rgb,bl),o.a*m.y*revealed(l,m));
}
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
  // the shape of the aperture: round, or a polygon with as many sides as blades; anamorphic squeezes it tall
  float rr=r;if(blades>=3.){float sec=6.2831853/blades;rr*=cos(sec*.5)/cos(mod(q+.3,sec)-sec*.5);}
  vec2 disk=vec2(cos(q)*R.y/R.x/ana,sin(q))*rr;
  vec2 pp=p+j*one+disk*c;
  bool onPlane=ray(pp).z<-1e-4;
  vec2 m=hit(pp);
  if(onPlane&&box(m,hb,radius)<=0.){
   // the picture is in front, its own lens blur decides how far it spreads
   vec2 t=m/vec2(asp,1.)+.5;
   vec3 col=textureGrad(T,clamp(t,.0005,.9995),dx,dy).rgb;
   col=over(O0,oXf[0],oM[0],oB[0],oL[0],t,dx,dy,col);col=over(O1,oXf[1],oM[1],oB[1],oL[1],t,dx,dy,col);col=over(O2,oXf[2],oM[2],oB[2],oL[2],t,dx,dy,col);
   col=over(O3,oXf[3],oM[3],oB[3],oL[3],t,dx,dy,col);col=over(O4,oXf[4],oM[4],oB[4],oL[4],t,dx,dy,col);
   col=over(O5,oXf[5],oM[5],oB[5],oL[5],t,dx,dy,col);col=over(O6,oXf[6],oM[6],oB[6],oL[6],t,dx,dy,col);col=over(O7,oXf[7],oM[7],oB[7],oL[7],t,dx,dy,col);
   if(pix>0.){
    // the RGB stripes and gaps of a real screen. Each picture pixel holds three stripes, so they only show while a stripe
    // covers about two screen pixels; smaller, they would alias into moire, so they fade out to an even light first.
    // The pattern is scaled to an average of one, so fading it out never changes the brightness
    vec2 q=t*tsz; float dens=max(length(dx*tsz),length(dy*tsz))/k;
    float seen=1.-smoothstep(.09,.2,dens);
    vec3 stripe=clamp(1.-abs(fract(q.x)*3.-vec3(.5,1.5,2.5))*1.25,0.,1.)*3.75;
    float gap=smoothstep(0.,.12,fract(q.y))*smoothstep(1.,.88,fract(q.y))/.88;
    col*=mix(vec3(1.),stripe*gap,clamp(pix,0.,1.)*seen);
   }
   float l=max(col.r,max(col.g,col.b)); col*=1.+boost*l*l*smoothstep(0.,12.,cpx);
   vec2 dl=m-light; float pool=exp(-dot(dl,dl)/(lsize*lsize));
   // a second, narrower light from the side: an edge glow in its own colour
   vec2 dr=m-rim; float rp=rimpow>0.?exp(-dot(dr,dr)/(lsize*lsize*.45)):0.;
   s+=col*(amb+lpow*pool*mix(vec3(1.),tint,.6)+rimpow*rp*rimc)+tint*sheen*pool*.12+rimc*sheen*rp*.1;
   // a glossy highlight across the glass: an angled band with a soft halo, Gloss position slides it over
   if(gloss>0.){float gd=dot((t-.5)*vec2(asp,1.),vec2(.8,.6))-(glossPos*2.-1.)*(asp*.5+.5);
    s+=gloss*(exp(-gd*gd/.0006)*.5+exp(-gd*gd/.012)*.1)*mix(vec3(1.),tint,.3);}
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
