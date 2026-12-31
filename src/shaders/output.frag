#version 300 es
precision highp float; uniform sampler2D A,B; uniform vec2 R; uniform float bloom,expo,vig,ca,grain,seed; out vec4 o;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 bl(vec2 u,float l){vec2 s=exp2(l)*2./R;vec3 c=textureLod(B,u,l).rgb*4.;
 for(int i=0;i<4;i++){float a=float(i)*1.5708;c+=textureLod(B,u+s*vec2(cos(a),sin(a)),l).rgb*2.+textureLod(B,u+s*1.414*vec2(cos(a+.7854),sin(a+.7854)),l).rgb;}return c/16.;}
void main(){vec2 u=gl_FragCoord.xy/R,d=u-.5;float r2=dot(d,d);vec2 k=d*r2*ca*.03;
 vec3 c=vec3(texture(A,u-k).r,texture(A,u).g,texture(A,u+k).b);
 float s=log2(R.y/900.);c+=bloom*(bl(u,2.+s)*.5+bl(u,3.5+s)*.35+bl(u,5.+s)*.3);
 c*=expo*mix(1.,exp(-r2*4.5),vig);
 c=mix(c,1.-exp(-(c-.7)/.3)*.3,step(.7,c));
 c=mix(12.92*c,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));
 c+=(h(floor(gl_FragCoord.xy*900./R.y*1.4)+.5+seed*vec2(37.,17.))-.5)*grain*.09; o=vec4(c,1.);}
