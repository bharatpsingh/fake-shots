#version 300 es
precision highp float; uniform sampler2D A,B; uniform vec2 R; uniform float bloom,expo,vig,ca,grain,seed; out vec4 o;
uniform float con,sat,vib,hue,temp,tint,shd,hil,fade,hal,dist,shp,flash,dip;
uniform sampler2D O0,O1,O2,O3,O4; uniform vec4 oXf[5],oM[5]; uniform float oB[5],oL[5];
uniform float lbox,streak,glitch,time; uniform vec3 streakc;
// how far along the reveal direction a point of the layer lies: 0 left, 1 right, 2 top, 3 bottom is where it starts
float along(vec2 l,float d){return d<.5?l.x:d<1.5?1.-l.x:d<2.5?1.-l.y:l.y;}
float revealed(vec2 l,vec4 m){float e=m.z*1.04;return clamp((e-along(l,m.w))/.04,0.,1.);}
vec3 blendc(vec3 b,vec3 s,float m){return m<.5?s:m<1.5?1.-(1.-b)*(1.-s):m<2.5?b+s:m<3.5?b*s:mix(2.*b*s,1.-2.*(1.-b)*(1.-s),step(.5,b));}
// a flat layer: centre in screen coordinates (top left origin), size as a share of the frame width, after tone mapping
vec3 over(sampler2D S,vec4 xf,vec4 m,float b,float bl,vec2 u,vec3 col){
 if(m.y<=0.)return col;
 float c=cos(xf.w),s=sin(xf.w);mat2 M=mat2(c,-s,s,c);
 float a=R.x/R.y;vec2 size=vec2(xf.z*a,xf.z*a/m.x);
 vec2 l=M*((u-vec2(xf.x,1.-xf.y))*vec2(a,1.))/size+.5;
 if(l.x<0.||l.x>1.||l.y<0.||l.y>1.)return col;
 vec4 o=texture(S,l,b*7.);
 vec3 srgb=mix(12.92*o.rgb,1.055*pow(max(o.rgb,1e-5),vec3(1./2.4))-.055,step(.0031308,o.rgb));
 return mix(col,clamp(blendc(col,srgb,bl),0.,1.),o.a*m.y*revealed(l,m));
}
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 bl(vec2 u,float l){vec2 s=exp2(l)*2./R;vec3 c=textureLod(B,u,l).rgb*4.;
 for(int i=0;i<4;i++){float a=float(i)*1.5708;c+=textureLod(B,u+s*vec2(cos(a),sin(a)),l).rgb*2.+textureLod(B,u+s*1.414*vec2(cos(a+.7854),sin(a+.7854)),l).rgb;}return c/16.;}
void main(){vec2 u=gl_FragCoord.xy/R;float gs=0.;
 // glitch: bands of rows jump sideways and the colour channels split, a new pattern 14 times a second
 if(glitch>0.){float tq=floor(time*14.)+seed;float band=floor(u.y*18.+h(vec2(tq,3.))*5.);
  if(h(vec2(band,tq))<glitch*.55){u.x+=(h(vec2(band,tq+7.))-.5)*glitch*.16;}
  gs=glitch*.01*(1.+step(.65,h(vec2(tq,9.)))*2.5);}
 vec2 d=u-.5;
 // barrel or pincushion, scaled so the edges stay inside the picture
 if(dist!=0.){vec2 e=d*vec2(R.x/R.y,1.);float q=dot(e,e);d=d*(1.+dist*q)/(1.+max(dist,0.)*.6);u=d+.5;}
 float r2=dot(d,d);vec2 k=d*r2*ca*.03;
 vec3 c=vec3(texture(A,u-k-vec2(gs,0.)).r,texture(A,u).g,texture(A,u+k+vec2(gs,0.)).b);
 if(shp>0.){vec2 px=1./R;vec3 n=(texture(A,u+vec2(px.x,0.)).rgb+texture(A,u-vec2(px.x,0.)).rgb+texture(A,u+vec2(0.,px.y)).rgb+texture(A,u-vec2(0.,px.y)).rgb)*.25;c=max(c+(c-n)*shp*2.,0.);}
 float s=log2(R.y/900.);c+=bloom*(bl(u,2.+s)*.5+bl(u,3.5+s)*.35+bl(u,5.+s)*.3);
 // streak flare: the bright parts smeared sideways in one colour, like an anamorphic lens
 if(streak>0.){vec3 st=vec3(0.);for(int i=-40;i<=40;i++){float f=float(i)/40.;st+=textureLod(B,u+vec2(f*.5*R.y/R.x,0.),3.+s).rgb*exp(-abs(f)*5.);}
  c+=streak*st*.12*streakc;}
 // halation: the warm glow film gets around bright light
 c+=hal*(bl(u,3.+s)*.6+bl(u,4.5+s)*.4)*vec3(1.,.32,.12)*1.4;
 // white balance before the tone curve
 c*=vec3(1.+temp*.18-tint*.04,1.+tint*.12,1.-temp*.22-tint*.04);
 c*=expo*mix(1.,exp(-r2*4.5),vig);
 if(expo>1.||bloom>0.||hal>0.){c=mix(c,1.-exp(-(c-.7)/.3)*.3,step(.7,c));}
 // grading on the tone mapped picture: shadows, highlights, contrast around mid grey, hue, saturation, vibrance
 float l=dot(c,vec3(.2126,.7152,.0722));
 c+=shd*.25*(1.-smoothstep(0.,.45,l))*max(c,vec3(.02));
 c*=1.+hil*.35*smoothstep(.35,1.,l);
 c=.18*pow(max(c,1e-5)/.18,vec3(con));
 if(hue!=0.){float a=radians(hue),cs=cos(a),sn=sin(a);
  mat3 toY=mat3(.299,.596,.211,.587,-.274,-.523,.114,-.322,.312);mat3 fromY=mat3(1.,1.,1.,.956,-.272,-1.106,.621,-.647,1.703);
  vec3 y=toY*c;y.yz=mat2(cs,sn,-sn,cs)*y.yz;c=max(fromY*y,0.);}
 l=dot(c,vec3(.2126,.7152,.0722));
 float chroma=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b));
 c=max(mix(vec3(l),c,sat*(1.+vib*(1.-clamp(chroma*2.,0.,1.)))),0.);
 c=mix(12.92*c,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));
 c=c*(1.-fade*.18)+fade*.07;
 c=over(O0,oXf[0],oM[0],oB[0],oL[0],u,c);c=over(O1,oXf[1],oM[1],oB[1],oL[1],u,c);c=over(O2,oXf[2],oM[2],oB[2],oL[2],u,c);c=over(O3,oXf[3],oM[3],oB[3],oL[3],u,c);c=over(O4,oXf[4],oM[4],oB[4],oL[4],u,c);
 c+=(h(floor(gl_FragCoord.xy*900./R.y*1.4)+.5+seed*vec2(37.,17.))-.5)*grain*.09; c=mix(c,vec3(1.),clamp(flash,0.,1.))*(1.-clamp(dip,0.,1.));
 // letterbox bars, on top of everything
 if(lbox>0.){float e=(abs(gl_FragCoord.y/R.y-.5)-(.5-lbox))*R.y;c*=1.-clamp(e+.5,0.,1.);}
 o=vec4(c,1.);}
