#version 300 es
precision highp float; uniform sampler2D A,B; uniform vec2 R; uniform float bloom,expo,vig,ca,grain,seed; out vec4 o;
uniform float con,sat,vib,hue,temp,tint,shd,hil,fade,hal,dist,shp,flash,dip;
uniform sampler2D O0,O1,O2,O3,O4,O5,O6,O7; uniform vec4 oXf[8],oM[8]; uniform float oB[8],oL[8];
uniform float lbox,streak,glitch,time; uniform vec3 streakc;
uniform float scan,scanSize,vhs,leak,zblur,mblur,pxl,htone,htSize,dith,post,duo,split,splitBal,edge,heat,prism,rays;
uniform vec3 leakc,duoc,edgec; uniform vec2 mdir,zc,lp;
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
float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
// interleaved gradient noise: a fixed per pixel offset that hides the steps between blur samples
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
// a smooth rainbow for 0 to 1, each channel summing to about the same over the range
vec3 spectrum(float t){return clamp(vec3(1.5-abs(4.*t-1.),1.5-abs(4.*t-2.),1.5-abs(4.*t-3.)),0.,1.);}
vec3 bl(vec2 u,float l){vec2 s=exp2(l)*2./R;vec3 c=textureLod(B,u,l).rgb*4.;
 for(int i=0;i<4;i++){float a=float(i)*1.5708;c+=textureLod(B,u+s*vec2(cos(a),sin(a)),l).rgb*2.+textureLod(B,u+s*1.414*vec2(cos(a+.7854),sin(a+.7854)),l).rgb;}return c/16.;}
void main(){vec2 u=gl_FragCoord.xy/R;float gs=0.;float S=R.y/900.;
 // pixelate: the frame snaps to square blocks first, so every later effect keeps their clean edges
 if(pxl>0.){float bs=max(1.,(2.+pxl*pxl*46.)*S);u=(floor(gl_FragCoord.xy/bs)+.5)*bs/R;}
 // heat wave: a slow, gentle shimmer of the picture, as if seen through hot air
 if(heat>0.){float t=time;vec2 q=u*vec2(R.x/R.y,1.);
  u+=heat*.0025*vec2(sin(q.y*38.+t*2.7)+.6*sin(q.y*71.-q.x*13.+t*4.1),.7*sin(q.x*33.+t*2.2)+.4*sin(q.x*64.+q.y*21.-t*3.3));}
 // VHS tracking: the rows wobble a little and a band of picture slips sideways as it rolls down the frame
 if(vhs>0.){float band=fract(time*.045),dy=fract(u.y-band+.5)-.5;float inb=exp(-dy*dy*1400.);
  u.x+=vhs*(.0012*sin(u.y*9.+time*1.3)+.0006*sin(u.y*140.+time*7.)+inb*.006*(h(vec2(floor(u.y*R.y*.5),floor(time*24.)))-.2));}
 // glitch: bands of rows jump sideways and the colour channels split, a new pattern 14 times a second
 if(glitch>0.){float tq=floor(time*14.);float band=floor(u.y*18.+h(vec2(tq,3.))*5.);
  if(h(vec2(band,tq))<glitch*.55){u.x+=(h(vec2(band,tq+7.))-.5)*glitch*.16;}
  gs=glitch*.01*(1.+step(.65,h(vec2(tq,9.)))*2.5);}
 vec2 d=u-.5;
 // barrel or pincushion, scaled so the edges stay inside the picture
 if(dist!=0.){vec2 e=d*vec2(R.x/R.y,1.);float q=dot(e,e);d=d*(1.+dist*q)/(1.+max(dist,0.)*.6);u=d+.5;}
 float r2=dot(d,d);vec2 k=d*r2*ca*.03;
 vec3 c=vec3(texture(A,u-k-vec2(gs,0.)).r,texture(A,u).g,texture(A,u+k+vec2(gs,0.)).b);
 // zoom blur and motion blur: the picture averaged along a line, out from the focus point or in one direction
 if(zblur>0.||mblur>0.){vec3 acc=vec3(0.);float j=ign(gl_FragCoord.xy);vec2 zd=(u-zc)*zblur*.16;vec2 md=mdir*vec2(R.y/R.x,1.)*mblur*.06;
  for(int i=0;i<32;i++){float t=(float(i)+j)/32.;acc+=texture(A,u-zd*t+md*(t-.5)).rgb;}c=acc/32.;}
 // prism: the colours fan out into a rainbow, more toward the edges of the frame
 if(prism>0.){vec3 acc=vec3(0.),w=vec3(0.);vec2 pd=d*(.15+r2*2.)*prism*.045;float j=ign(gl_FragCoord.xy)/9.;
  for(int i=0;i<9;i++){float t=float(i)/8.+j-.5/9.;vec3 sp=spectrum(t);acc+=texture(A,u+pd*(t-.5)).rgb*sp;w+=sp;}c=acc/w;}
 // VHS colour: the colour smears sideways behind the brightness, softer than the picture itself
 if(vhs>0.){vec3 acc=vec3(0.);float sx=vhs*7./R.x*S;for(int i=0;i<8;i++){acc+=texture(A,u-vec2(float(i)*sx,0.)).rgb;}acc/=8.;
  vec3 soft=(texture(A,u+vec2(sx*.5,0.)).rgb+texture(A,u-vec2(sx*.5,0.)).rgb)*.5;
  vec3 v=soft+(acc-vec3(lum(acc)))-(soft-vec3(lum(soft)));c=mix(c,max(v,0.),vhs);}
 // edge glow: outlines found on the brightness, a thin bright line plus a wider soft glow in one colour
 if(edge>0.){float g=0.;for(int k2=0;k2<2;k2++){vec2 e=vec2(k2==0?1.2:3.5)*S/R;
   float tl=lum(texture(A,u+e*vec2(-1,1)).rgb),tc=lum(texture(A,u+e*vec2(0,1)).rgb),tr=lum(texture(A,u+e*vec2(1,1)).rgb);
   float ml=lum(texture(A,u+e*vec2(-1,0)).rgb),mr=lum(texture(A,u+e*vec2(1,0)).rgb);
   float bl2=lum(texture(A,u+e*vec2(-1,-1)).rgb),bc=lum(texture(A,u+e*vec2(0,-1)).rgb),br=lum(texture(A,u+e*vec2(1,-1)).rgb);
   float gx=tr+2.*mr+br-tl-2.*ml-bl2,gy=tl+2.*tc+tr-bl2-2.*bc-br;g+=sqrt(gx*gx+gy*gy)/sqrt(.05+tl+tc+tr+ml+mr+bl2+bc+br)*(k2==0?.55:.35);}
  g=smoothstep(.04,.9,g);c=c*(1.-edge*.55)+edgec*g*edge*1.35;}
 if(shp>0.){vec2 px=1./R;vec3 n=(texture(A,u+vec2(px.x,0.)).rgb+texture(A,u-vec2(px.x,0.)).rgb+texture(A,u+vec2(0.,px.y)).rgb+texture(A,u-vec2(0.,px.y)).rgb)*.25;c=max(c+(c-n)*shp*2.,0.);}
 float s=log2(R.y/900.);c+=bloom*(bl(u,2.+s)*.5+bl(u,3.5+s)*.35+bl(u,5.+s)*.3);
 // streak flare: the bright parts smeared sideways in one colour, like an anamorphic lens
 if(streak>0.){vec3 st=vec3(0.);for(int i=-40;i<=40;i++){float f=float(i)/40.;st+=textureLod(B,u+vec2(f*.5*R.y/R.x,0.),3.+s).rgb*exp(-abs(f)*5.);}
  c+=streak*st*.12*streakc;}
 // light rays: the bright parts streamed outward from the light, like light through haze
 if(rays>0.){vec3 acc=vec3(0.);float j=ign(gl_FragCoord.xy),wt=1.,ws=0.;vec2 rd=(u-lp)*.85;
  for(int i=0;i<40;i++){float t=(float(i)+j)/40.;vec3 b=textureLod(B,u-rd*t,2.5+s).rgb;acc+=b*wt;ws+=wt;wt*=.955;}
  c+=rays*acc/ws*1.1;}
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
 // split tone: teal shadows and warm highlights, the balance moves where one turns into the other
 if(split>0.){float y=lum(c),p=.45+splitBal*.3;float w=smoothstep(p-.35,p+.35,y);
  vec3 tn=mix(vec3(-.55,.12,.32),vec3(.5,.08,-.42),w)*mix(.5,1.,abs(w-.5)*2.);c=max(c+split*.38*tn*(.3+y*.7),0.);}
 // duotone: brightness mapped from a deep shade to a pale tint of one colour
 if(duo>0.){float y=clamp(lum(c),0.,1.);vec3 dk=duoc*.16+.015,lt=mix(duoc,vec3(1.),.62);vec3 dt=mix(dk,lt,smoothstep(0.,1.,y));c=mix(c,dt,duo);}
 // posterize: fewer levels of colour, soft steps at first that sharpen as the amount grows
 if(post>0.){float L=mix(12.,3.,post);vec3 f=fract(c*L),w=vec3(.5*(1.-post)*(1.-post)+.02);c=mix(c,(floor(c*L)+smoothstep(.5-w,.5+w,f))/L,smoothstep(0.,.15,post));}
 // halftone: the picture as a screen of round dots on a 45 degree grid, antialiased at the rim
 if(htone>0.){float cs=(4.+htSize*22.)*S;vec2 q=mat2(.7071,.7071,-.7071,.7071)*gl_FragCoord.xy/cs;vec2 f=fract(q)-.5;
  float y=clamp(lum(c),0.,1.),rad=sqrt(y)*.72,dd=length(f);float aa=.75/cs;float dot_=1.-smoothstep(rad-aa,rad+aa,dd);
  c=mix(c,c/max(sqrt(y),.35)*dot_*.9,htone);}
 // dither: an ordered 8 by 8 pattern down to a few levels, like early computer graphics
 if(dith>0.){vec2 p=floor(gl_FragCoord.xy/max(1.,floor(S*1.5+.5)));float b=0.;
  for(int i=0;i<3;i++){vec2 q=mod(floor(p/exp2(float(i))),2.);b+=(abs(q.x-q.y)*2.+q.y)*exp2(float(2*(2-i)));}
  b=(b+.5)/64.-.5;float L=mix(10.,2.,dith);c=mix(c,floor(c*L+b+.5)/L,smoothstep(0.,.2,dith));c=max(c,0.);}
 // light leak: a warm glow that creeps in from the left edge and drifts slowly
 if(leak>0.){vec2 q=(u-vec2(-.08+.06*sin(time*.21),.62+.22*sin(time*.13+1.)))*vec2(R.x/R.y*.55,1.);
  vec2 q2=(u-vec2(.1+.05*sin(time*.17+2.),.25+.18*sin(time*.11)))*vec2(R.x/R.y*.8,1.);
  float g=exp(-dot(q,q)*5.5)*(.85+.15*sin(time*.5)),g2=exp(-dot(q2,q2)*9.)*.5;
  vec3 lc=mix(leakc,vec3(1.,.93,.8),.35);vec3 lg=leak*(lc*g*1.1+mix(leakc,vec3(1.,.5,.2),.5)*g2+vec3(1.,.95,.85)*g*g*.5);c=1.-(1.-clamp(c,0.,1.))*(1.-clamp(lg,0.,1.));}
 // VHS noise: fine lines of snow and a soft brighter band rolling slowly down
 if(vhs>0.){float row=floor(gl_FragCoord.y/max(1.,S*2.));float n=h(vec2(row,floor(time*24.)));float ln=step(.985,n)*h(vec2(floor(gl_FragCoord.x/(8.*S)),row+floor(time*24.)));
  float band=fract(time*.045),dy=fract(u.y-band+.5)-.5;c+=vhs*(ln*.18+(n-.5)*.025+exp(-dy*dy*300.)*.035);
  c=mix(c,vec3(lum(c)),vhs*.15);}
 // scanlines: dark gaps between rows like a CRT, faded out where the rows would be too fine to show cleanly
 if(scan>0.){float per=R.y/mix(300.,60.,scanSize);float ph=gl_FragCoord.y/per;float ln=.5+.5*cos(6.2832*ph);
  float k=smoothstep(1.5,2.8,per);c*=(1.-scan*k*.55*(1.-ln)*(1.-ln))*(1.+scan*k*.12);}
 c=over(O0,oXf[0],oM[0],oB[0],oL[0],u,c);c=over(O1,oXf[1],oM[1],oB[1],oL[1],u,c);c=over(O2,oXf[2],oM[2],oB[2],oL[2],u,c);c=over(O3,oXf[3],oM[3],oB[3],oL[3],u,c);c=over(O4,oXf[4],oM[4],oB[4],oL[4],u,c);c=over(O5,oXf[5],oM[5],oB[5],oL[5],u,c);c=over(O6,oXf[6],oM[6],oB[6],oL[6],u,c);c=over(O7,oXf[7],oM[7],oB[7],oL[7],u,c);
 c+=(h(floor(gl_FragCoord.xy*900./R.y*1.4)+.5+seed*vec2(37.,17.))-.5)*grain*.09; c=mix(c,vec3(1.),clamp(flash,0.,1.))*(1.-clamp(dip,0.,1.));
 // letterbox bars, on top of everything
 if(lbox>0.){float e=(abs(gl_FragCoord.y/R.y-.5)-(.5-lbox))*R.y;c*=1.-clamp(e+.5,0.,1.);}
 o=vec4(c,1.);}
