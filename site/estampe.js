// Rendu de la carte : relief, eaux, forêts, villes, route et moto dessinés en aplats, puis ciel, brume et contours légers.
// Ne connaît ni la souris ni le programme : map.js lui donne une caméra et des tracés. Expose window.makeEstampe().
window.makeEstampe = (() => {
  const T = window.TERRAIN, O = window.OBJETS, W = 100, D = W * (T.y1 - T.y0) / (T.x1 - T.x0), LARG = 541, KM = W / LARG;   // unités par km
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k, sst = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
  const GX = 2 * 4333 / 504, GY = 2 * 3299 / 504, MW = 2048, MH = 1559;   // tuiles fines : 504 px utiles, voir tools/planches.py
  const hash = (a, b, c = 0) => { let t = Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(c, 2147483647) | 0; t = Math.imul(t ^ t >>> 13, 1274126177); t ^= t >>> 16; return (t >>> 0) / 4294967296; };

  // ---------- Couleurs ----------
  // jour, fin de journée, vue d'ensemble (le pays sur fond clair), puis les mêmes de nuit pour le thème sombre
  const PAL = {
    jour: { iInk: "#3f4d46", iGrass: "#bccb95", iWood: "#7a9f73", iTown: "#dfdacf", iMid: "#a89f89", iTop: "#968d81", iShade: "#9aabb8", iSnow: "#fbfbfa", iShore: "#a6d2d8", iDeep: "#5a99b2", iTreeA: "#527d59", iTreeB: "#739c69", iSkyTop: "#86b8d8", iSkyMid: "#bcd9e6", iSkyLow: "#ebf2f3", iBand: "#74abcf", iFar: "#a8c5d3", iMist: "#f2f6f6", iSun: "#f6d98a", iRoad: "#e0dcd3", iRoute: "#e8622a", iRoof: "#8f8b85" },
    soir: { iInk: "#48504c", iGrass: "#cbc488", iWood: "#869766", iTown: "#e6d9c5", iMid: "#b09a80", iTop: "#a08a7d", iShade: "#b4b2c4", iSnow: "#fdf3e4", iShore: "#d3d6c6", iDeep: "#648fa6", iTreeA: "#5b7657", iTreeB: "#84955c", iSkyTop: "#9ab7cb", iSkyMid: "#ecdec6", iSkyLow: "#f9d9a0", iBand: "#86a6c0", iFar: "#bfc4c4", iMist: "#f8ead2", iSun: "#f7c96b", iRoad: "#e7dac6", iRoute: "#e8622a", iRoof: "#928a84" },
    pays: { iGrass: "#c8d3a4", iWood: "#8aab80", iTown: "#e4dfd4", iMid: "#aca58e", iTop: "#9d9487", iDeep: "#68a3ba", iShore: "#b1d8dd", iSkyTop: "#eef2f0", iSkyMid: "#f0f4f2", iSkyLow: "#f3f6f5", iBand: "#e8eeeb", iMist: "#f3f6f5" },
    nuit: { iInk: "#101815", iGrass: "#637762", iWood: "#3d5c4c", iTown: "#7b7e79", iMid: "#5f605a", iTop: "#6d6c67", iShade: "#7285a0", iSnow: "#d5dddf", iShore: "#5b8c99", iDeep: "#234c5f", iTreeA: "#29493c", iTreeB: "#40634e", iSkyTop: "#1a2d3a", iSkyMid: "#33505f", iSkyLow: "#64797f", iBand: "#14232c", iFar: "#486471", iMist: "#8c9c9e", iSun: "#f1ecd6", iRoad: "#93948f", iRoute: "#f0763f", iRoof: "#454d50" },
    paysnuit: { iSkyTop: "#161c1a", iSkyMid: "#181e1c", iSkyLow: "#1b2220", iBand: "#141a18", iMist: "#1b2220" }
  };
  PAL.pays = { ...PAL.jour, ...PAL.pays }; PAL.paysnuit = { ...PAL.nuit, ...PAL.paysnuit }; const rgb = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }; for (const p in PAL) for (const k in PAL[p]) PAL[p][k] = rgb(PAL[p][k]);
  const TEINTES = Object.keys(PAL.jour), DECL = TEINTES.map(k => `uniform vec3 ${k};`).join("");

  // ---------- Nuanceurs ----------
  const BRUIT = `uniform sampler2D tR; float h1(vec2 p){return fract(sin(dot(mod(p,1024.),vec2(12.9898,78.233)))*43758.5453);}
    float n2(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return texture2D(tR,(i+f+.5)/256.,-20.).x;}
    float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);vec2 q=i.xy+vec2(37.,17.)*i.z+f.xy;vec2 r=texture2D(tR,(q+.5)/256.,-20.).yx;return mix(r.x,r.y,f.z);}
    float nl(vec2 p,float px){float l=log2(px*14.),i=floor(l);return mix(n2(p*exp2(-i)),n2(p*exp2(-i-1.)+17.),l-i);}`;   // grain de taille constante à l'écran
  // Altitude en km : base, détail de la tuile, puis plateforme de la route
  const ALT = `uniform sampler2D tM,tC; uniform vec4 cv; uniform float ex,cvk,uKM;
    float route(vec2 p,float h){ if(cvk<=0.)return h; vec2 q=(p-cv.xy)/cv.z+.5; if(q.x<0.||q.y<0.||q.x>1.||q.y>1.)return h; vec4 c=texture2D(tC,vec2(q.x,1.-q.y)); return mix(h,c.r,clamp(c.g,0.,1.)*cvk); }`;
  const SOL_V = `${ALT} uniform vec4 bloc,fr; uniform sampler2D tF; uniform float fk,jupe; varying vec2 vU; varying vec3 vP; varying float vH;
    void main(){ vec2 u=bloc.xy+position.xz*bloc.zw; vU=u; vec2 c=clamp(u,0.,1.); float h=texture2D(tM,c).r; if(fk>0.)h+=(texture2D(tF,(c-fr.xy)*fr.zw).a*255.-128.)*.002*fk; vec2 p=(u-.5)*vec2(${W}.,${D.toFixed(5)}); h=route(p,max(h,0.)); vH=h; vP=vec3(p.x,h*uKM*ex-position.y*jupe,p.y); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
  const SOL_F = `uniform sampler2D tP,tF,tM; uniform vec4 fr; uniform float fk,uKM,pays,arbres,ex; varying vec2 vU; varying vec3 vP; varying float vH; ${BRUIT}${DECL}
    void main(){ if(vU.x<0.||vU.y<0.||vU.x>1.||vU.y>1.)discard; vec2 P=vP.xz/uKM; vec2 dx=dFdx(P),dy=dFdy(P); float px=max(length(dx),length(dy)),pm=min(length(dx),length(dy)); px=mix(px,pm,.35);
     vec4 b=texture2D(tP,vU); vec3 q=vec3(b.r,b.g,(b.b*255.-128.)/6.*.1761); if(fk>0.){ vec4 f=texture2D(tF,(vU-fr.xy)*fr.zw); q=mix(q,vec3(f.r,f.g,(f.b*255.-128.)/6.*.0624),fk); }
     float h=vH,l=q.x,ty=q.y,sd=q.z; float g=(nl(P,px*2.4)-.5)*.17+(nl(P+31.,px*.7)-.5)*.10; l+=g*.55; float t1=smoothstep(.30,.36,l),t2=smoothstep(.62,.68,l);
     float fo=smoothstep(.60,.70,ty+g*.7),vi=smoothstep(.40,.30,ty+g*.5); vec3 hi=mix(iGrass,iWood,fo); hi=mix(hi,iTown,vi);
     float plat=(1.-fo)*(1.-vi);
     // Rizières : parcelles de 220 m, visibles de près
     if(plat>.02&&px<.05){ vec2 i0=floor(P/2.6); float a=h1(i0)*1.2; mat2 m=mat2(cos(a),-sin(a),sin(a),cos(a)); vec2 r=m*P/vec2(.30,.19); vec2 i=floor(r),f=fract(r); float k=h1(i+i0*7.),fd=smoothstep(.05,.012,px)*plat; vec3 pc=k<.34?mix(iGrass,iShore,.55):k<.6?mix(iGrass,iWood,.35):k<.8?iGrass:mix(iGrass,iTown,.6); hi=mix(hi,pc,fd*.85); vec2 e=min(f,1.-f)*vec2(.30,.19); float li=smoothstep(px*1.3,px*.3,min(e.x,e.y)); hi=mix(hi,iInk,li*fd*.32); }
     // Rues
     if(vi>.02&&px<.04){ float a=h1(floor(P/3.7)+5.)*.9; mat2 m=mat2(cos(a),-sin(a),sin(a),cos(a)); vec2 r=m*P/vec2(.21,.16); vec2 f=fract(r),e=min(f,1.-f)*vec2(.21,.16); hi=mix(hi,iShade*iTown,smoothstep(px*1.6,px*.4,min(e.x,e.y))*vi*smoothstep(.04,.012,px)*.55); hi=mix(hi,hi*.93,step(.6,h1(floor(r)))*vi*smoothstep(.04,.012,px)); }
     float up=smoothstep(1.5,2.45,h+g*1.3); vec3 mt=mix(iMid,iTop,smoothstep(1.9,3.5,h+g)); hi=mix(hi,mt,up);
     vec3 om=mix(hi*iShade,hi,(1.-fo)*mix(.55,.86,vi)*(1.-up)*smoothstep(.05,.2,px)); vec3 c=mix(om,hi,t1); c=mix(c,mix(c,iSnow,.17),t2*(1.-up*.5));
     // Couverts : petits coups de gouge là où les arbres ne sont pas plantés
     if(fo>.3&&h<2.4){ float lv=floor(log2(px*11.)); for(int k=0;k<2;k++){ float s=exp2(lv+float(k)),wv=k==0?1.-fract(log2(px*11.)):fract(log2(px*11.)); vec2 r=P/s*vec2(1.,1.25),i=floor(r),f=fract(r)-.5-(vec2(h1(i),h1(i+9.))-.5)*.5; float dd=length(f*vec2(1.25,1.)-vec2(0.,abs(f.x)*.7)); c=mix(c,om*.84,(1.-smoothstep(.17,.25,dd))*step(.32,h1(i+3.))*.62*wv*fo*(1.-up)*(1.-arbres*.55)); } }
     // Pente : traits de burin et neige, dans le sens de l'eau
     if(h>.9){ vec2 e=vec2(1./2048.,1./1559.); float hx=texture2D(tM,vU+vec2(e.x,0.)).r-texture2D(tM,vU-vec2(e.x,0.)).r,hy=texture2D(tM,vU+vec2(0.,e.y)).r-texture2D(tM,vU-vec2(0.,e.y)).r; float sl=length(vec2(hx,hy))/.528; vec2 dr=normalize(vec2(hx,hy)+1e-5);
      float st=n3(vec3(dr*9.,h*1.3))*.62+n3(vec3(dr*23.,h*3.1+4.))*.38; float bu=smoothstep(.60,.70,n3(vec3(dr*17.+3.,h*2.2)))*smoothstep(.25,.5,sl)*smoothstep(1.2,2.1,h); c=mix(c,om*.86,bu*.55);
      float sn=smoothstep(0.,.045,h-3.42+st*1.65*smoothstep(1.8,3.3,h)-(1.-sl)*.12+g*.5); c=mix(c,mix(iSnow*vec3(.78,.84,.93),iSnow,smoothstep(.18,.28,l)),sn*step(2.,h)); }
     // Courbes de niveau, très légères : vues d'en haut seulement, de profil elles rayeraient les versants
     { float pas=px>.12?.5:px>.03?.2:.1,e=h/pas,w=fwidth(e),li=abs(fract(e-.5)-.5)/max(w,1e-5); c=mix(c,om*.8,smoothstep(.30,.62,normalize(cameraPosition-vP).y)*(1.-smoothstep(.25,1.1,li))*(1.-smoothstep(.10,.30,w))*smoothstep(.02,.06,h)*mix(.36,.2,pays)); }
     // Eau : dégradé au rivage, vagues gravées
     float aa=max(px*.75,.018),w=smoothstep(-aa,aa,sd); if(px<.08){ vec3 N=normalize(cross(dFdx(vP),dFdy(vP))); w*=mix(smoothstep(.93,.975,abs(N.y)),1.,smoothstep(.04,.08,px)); } if(w>0.){ float lg=clamp(px*46.,.12,2.6),wd=clamp(sd/lg,0.,1.); vec3 wt=mix(iShore,iDeep,smoothstep(0.,1.,wd+(nl(P*vec2(.35,1.6),px*3.)-.5)*.42)); wt=mix(wt,iBand,smoothstep(.62,.72,nl(P*vec2(.12,1.),px*9.))*.16*wd);
      float l2=log2(px*30.),i0=floor(l2); for(int k=0;k<2;k++){ float s=exp2(i0+float(k)),wv=k==0?1.-(l2-i0):l2-i0; vec2 r=P/s*vec2(1.,1.9); r.x+=.5*mod(floor(r.y),2.); vec2 i=floor(r),f=fract(r)-.5; float on=step(.80,h1(i+2.))*smoothstep(.45,.62,n2(i*.16+9.)); float ar=abs(length(vec2(f.x,f.y+.30))-.42); float tr=smoothstep(.055,.03,ar)*step(-.05,f.y)*smoothstep(.40,.30,abs(f.x)); wt=mix(wt,iSnow,on*tr*wv*.62*smoothstep(.55,1.,wd)); }
      c=mix(c,wt,w); } c=mix(c,iInk,smoothstep(px*1.5+.012,px*.4,abs(sd))*mix(.62,.5,pays)*(px<.08?step(.02,w):1.));
     gl_FragColor=vec4(c,1.); }`;
  // Objets : couleur par sommet, deux tons. e = (x, altitude, z, taille), v = (angle, ton, teinte)
  const OBJ_V = `attribute vec4 tint; attribute vec4 e; attribute vec3 v; ${ALT} uniform vec4 foyer; uniform vec3 biais; uniform vec2 pousse; varying vec3 vN; varying vec4 vT; varying vec3 vI; varying vec2 vS;
    void main(){ float d=distance(e.xz,foyer.xy),k=pousse.x*smoothstep(foyer.w*.75,foyer.w+.0001,d)*(1.-smoothstep(foyer.z*.82,foyer.z,d+v.y*foyer.z*.08))*step(1.-pousse.y,v.z*.98+.01);
      if(foyer.w>0.){ vec2 o=e.xz-foyer.xy,av=normalize(-vec2(viewMatrix[0][2],viewMatrix[2][2])); float z=dot(o,av),l=abs(o.x*av.y-o.y*av.x)/max(.0001,z); float pr=1.-smoothstep(.9,1.5,z/foyer.w); k*=1.-step(0.,z)*(1.-smoothstep(mix(.1,.24,pr),mix(.18,.34,pr),l))*(1.-smoothstep(1.7,2.4,z/foyer.w)); }   // l'axe de la route reste dégagé
      vec3 p=position*e.w*k; float c=cos(v.x),s=sin(v.x); p.xz=mat2(c,-s,s,c)*p.xz; vN=normal; vN.xz=mat2(c,-s,s,c)*vN.xz; vT=tint; vI=v; vS=vec2(position.y,0.); vec3 q=vec3(e.x,route(e.xz,e.y)*uKM*ex,e.z)+p; q+=(cameraPosition-q)*biais.x; gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); if(k<=.02)gl_Position=vec4(2.,2.,2.,1.); }`;
  const OBJ_F = arbre => `varying vec3 vN; varying vec4 vT; varying vec3 vI; varying vec2 vS; uniform vec3 sol; ${DECL} void main(){ vec3 N=normalize(vN); if(!gl_FrontFacing)N=-N; float l=dot(N,sol); vec3 a=vT.rgb; ${arbre} vec3 c=mix(a*iShade,a,smoothstep(.16,.24,l)); c=mix(c,mix(c,iSnow,.22),smoothstep(.80,.86,l)); if(vT.a>1.2)c=mix(a,iSnow,.4); gl_FragColor=vec4(c,1.); }`;
  // Ruban de route : largeur en km, au moins quelques pixels
  const RUB_V = `attribute vec4 dir; ${ALT} uniform vec3 larg; uniform float biais,haut,cote; varying float vS,vD,vL; void main(){ vec2 P=position.xz; float m=position.y; vec3 q=vec3(P.x,m*uKM*ex+haut,P.y); float d=distance(q,cameraPosition); float w=max(larg.x,larg.y*d)+larg.z*d; q.xz+=dir.xy*dir.z*w; q+=(cameraPosition-q)*biais; vS=dir.z; vD=dir.w; vL=w/(d*larg.y); gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); }`;
  const RUB_F = `uniform vec3 teinte; uniform vec4 mode; uniform float lim,pres; varying float vS,vD,vL; ${DECL}
    void main(){ if(vD>lim)discard; if(mode.x>0.&&fract(vD*mode.x)>mode.y)discard; vec3 c=teinte; float a=abs(vS)*2.; if(pres>0.){ float w=fwidth(a)+.004; vec3 r=mix(iRoad,iSnow,smoothstep(.80-w,.80+w,a)*smoothstep(.93+w,.93-w,a)); r=mix(r,iRoute,smoothstep(.055+w,.055-w,a)); c=mix(c,r,pres*mode.w); } gl_FragColor=vec4(c,mode.z); }`;
  const PLEIN = "varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}";
  const TIRAGE = `varying vec2 vUv; uniform sampler2D tCol,tDep,tPrev; uniform mat4 iVP; uniform float k,uKM,ex,L,LOIN,NET,pays,trait,flou,suie; uniform vec3 fog,oeil,vis,vCol; uniform vec2 reso; uniform float dpr; ${BRUIT}${DECL}
    vec3 wp(vec2 u,float d){vec4 p=iVP*vec4(u*2.-1.,d*2.-1.,1.);return p.xyz/p.w;}
    void main(){ float d=texture2D(tDep,vUv).x; vec4 t0=texture2D(tCol,vUv); vec3 c=t0.rgb,P=wp(vUv,d),rd=normalize(wp(vUv,.9)-oeil); bool ciel=d>=1.; float dist=ciel?1e5:distance(P,oeil)/uKM; float up=rd.y; vec2 px=dpr/reso;
     vec3 sk=mix(iSkyLow,iSkyMid,smoothstep(0.,.05,up)); sk=mix(sk,iSkyTop,smoothstep(.04,.20,up+(n2(vec2(rd.x*2.,up*40.))-.5)*.012)); sk=mix(sk,iBand,smoothstep(.70,1.,vUv.y+(n2(vUv*vec2(6.,90.))-.5)*.05)*.75);
     { float az=atan(rd.x,-rd.z); vec2 q=rd.xz/max(up+.13,.05); float s=n2(q*vec2(1.1,3.4)+30.)*.55+n2(q*vec2(3.2,9.)+110.)*.35+n2(q*vec2(8.,20.)+60.)*.14,cu=smoothstep(.572,.582,s+smoothstep(.02,.22,up)*.05-smoothstep(.25,.6,up)*.2)*(1.-pays)*(1.-suie*.75); sk=mix(sk,iSnow,cu*.75*step(0.,up)); float sd=acos(clamp(dot(rd,vis),-1.,1.)); sk=mix(sk,iSun,smoothstep(.0305,.0295,sd)*(1.-pays)*(1.-cu)); }
     float ro=1.-step(.1,abs(t0.a-.5)); if(ciel)c=sk; else { float h=P.y/uKM/ex; float t=(1.-exp(-max(0.,dist-NET)/L))*(1.-.7*ro),q=(floor(t*6.)+smoothstep(.35,.65,fract(t*6.)))/6.; float m=exp(-max(h-fog.y,0.)/fog.z)*smoothstep(fog.x,fog.x*3.2,dist)*(1.-.8*ro); m=clamp(m+(n2(P.xz/uKM*.35)-.5)*.35*m,0.,1.); c=mix(c,mix(iFar,iSkyMid,.35),q*.82); c=mix(c,iMist,smoothstep(.1,.95,m)*.9); c=mix(c,iSkyLow,smoothstep(LOIN,LOIN*2.4,dist)*(1.-ro)); }
     // Contours légers : saut de profondeur entre voisins opposés, nul sur un plan
     if(!ciel){ float e=0.,z=1.-d,rn=trait; for(int i=0;i<4;i++){ float a=float(i)*.7854; vec2 o=vec2(cos(a),sin(a))*px*rn; float s=(1.-texture2D(tDep,vUv+o).x+1.-texture2D(tDep,vUv-o).x)*.5; e=max(e,smoothstep(.022,.06,(z-s)/z)); } float fd=exp(-dist/(L*1.9)); c=mix(c,mix(iFar*.75,iInk,fd),e*mix(.07,.18,fd)); }
     // Bandes de brume : le pays sort du papier par ses bords, comme sur les cartes peintes
     if(pays>0.&&!ciel){ vec2 b=vec2(${(W / 2).toFixed(1)},${(D / 2).toFixed(3)})-abs(P.xz); float m=1e3; const float H=2.6;
      for(int i=-1;i<2;i++){ float v=floor(P.z/H)+float(i),r=h1(vec2(v,sign(P.x)*3.+7.)),lg=2.2+r*r*8.5+1.4*n2(vec2(v*.7,4.)),y=P.z-(v+.5)*H; m=min(m,length(vec2(max(b.x-lg+H*.5,0.),y*1.02))-H*.56); }
      m=min(m,b.y-1.1-2.6*n2(vec2(P.x*.10,sign(P.z)*5.+9.))-.7*n2(vec2(P.x*.33,2.))); float w=min(fwidth(m),.25)*.8+.02; c=mix(c,iShade*iSkyLow,smoothstep(.20+w,.12,abs(m))*pays*.55); c=mix(c,iSkyLow,smoothstep(w,-w,m)*pays); }
     c=mix(c,vCol,flou);
     c+=(h1(gl_FragCoord.xy)-.5)/255.; gl_FragColor=vec4(mix(texture2D(tPrev,vUv).rgb,clamp(c,0.,1.),k),1.); }`;

  // Instances : une géométrie, des milliers de places
  function semis(geo, mat, cap) {
    const g = new THREE.InstancedBufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); const e = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4), v = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); e.setUsage(THREE.DynamicDrawUsage); v.setUsage(THREE.DynamicDrawUsage); g.setAttribute("e", e); g.setAttribute("v", v); g.instanceCount = 0;
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.visible = false; m.cap = cap; m.e = e; m.v = v; return m;
  }
  const pose = (m, a) => { const n = Math.min(m.cap, a.length); for (let i = 0; i < n; i++) { m.e.array.set(a[i].slice(0, 4), i * 4); m.v.array.set(a[i].slice(4, 7), i * 3); } m.e.needsUpdate = m.v.needsUpdate = true; m.geometry.instanceCount = n; m.visible = n > 0; };

  return function makeEstampe(canvas, { salir }) {
    const ren = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" }), gl = ren.getContext(); if (!ren.capabilities.isWebGL2) throw Error("WebGL 2 absent"); ren.autoClear = false; ren.setPixelRatio(1);
    const inf = gl.getExtension("WEBGL_debug_renderer_info"), logiciel = /swiftshader|llvmpipe|software/i.test(inf ? gl.getParameter(inf.UNMASKED_RENDERER_WEBGL) : "");
    // Qualité : baisse d'elle-même si les images arrivent trop lentement pendant un mouvement
    const NIV = [{ dpr: .5, repos: 1, poses: 2, n: 24, arbres: 3500, tuiles: 6 }, { dpr: .75, repos: 1, poses: 6, n: 32, arbres: 7000, tuiles: 12 }, { dpr: 1, repos: 1.5, poses: 10, n: 48, arbres: 12000, tuiles: 18 }, { dpr: 1.5, repos: 2, poses: 14, n: 64, arbres: 16000, tuiles: 24 }]; let niv = logiciel ? 0 : matchMedia("(pointer:coarse)").matches ? 2 : 3, Q = NIV[niv];

    const bruit = new Uint8Array(65536 * 4); { let s = 9; const r = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, v = Array.from({ length: 65536 }, () => r() * 255 | 0); for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const k = y * 256 + x; bruit[k * 4] = v[k]; bruit[k * 4 + 1] = v[((y - 17 + 256) % 256) * 256 + (x - 37 + 256) % 256]; bruit[k * 4 + 3] = 255; } }
    const donnee = (a, w, h, f, t, mip) => { const x = new THREE.DataTexture(a, w, h, f, t); x.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; x.magFilter = THREE.LinearFilter; x.generateMipmaps = !!mip; x.needsUpdate = true; return x; };
    const tR = donnee(bruit, 256, 256, THREE.RGBAFormat, THREE.UnsignedByteType); tR.wrapS = tR.wrapT = THREE.RepeatWrapping; const vide = donnee(new Uint8Array([128, 128, 0, 128]), 1, 1, THREE.RGBAFormat, THREE.UnsignedByteType);
    const U = { tR: { value: tR }, tP: { value: vide }, tM: { value: vide }, tC: { value: null }, cv: { value: new THREE.Vector4(0, 0, 1, 0) }, cvk: { value: 0 }, ex: { value: 3 }, uKM: { value: KM }, pays: { value: 1 }, arbres: { value: 1 }, sol: { value: new THREE.Vector3(.70, .588, .40).normalize() } }; for (const k of TEINTES) U[k] = { value: new THREE.Vector3(...PAL.jour[k]) };
    const sc = new THREE.Scene(), cache = new THREE.Scene(), qs = new THREE.Scene(), qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; qs.add(quad); sc.autoUpdate = true;
    const passe = (m, rt) => { quad.material = m; ren.setRenderTarget(rt); ren.render(qs, qc); };

    // ---------- Altitudes ----------
    let mid = null, gen = 0; const tuiles = new Map(), dispo = new Set(window.TUILES || []);
    const bil = (A, w, h, gx, gy) => { gx = clamp(gx, 0, w - 1.001); gy = clamp(gy, 0, h - 1.001); const i = gx | 0, j = gy | 0, a = gx - i, b = gy - j, o = j * w + i; return (A[o] * (1 - a) + A[o + 1] * a) * (1 - b) + (A[o + w] * (1 - a) + A[o + w + 1] * a) * b; };
    const fine = (u, v) => { const i = Math.floor(u * GX), j = Math.floor(v * GY), t = tuiles.get(i + "_" + j); return t?.d ? [t.d, (u * GX - i) * 504 + 3.5, (v * GY - j) * 504 + 3.5] : null; };
    function alt(x, z) { if (!mid) return 0; const u = x / W + .5, v = z / D + .5; let h = bil(mid, MW, MH, u * MW - .5, v * MH - .5); if (u > 0 && v > 0 && u < 1 && v < 1) { const f = fine(u, v); if (f) h += (bil(f[0].r, 512, 512, f[1], f[2]) - 128) * 2; } return Math.max(0, h); }
    let bas = null; // copie réduite des sols, pour planter les arbres
    function couvert(x, z) { const u = x / W + .5, v = z / D + .5; if (!bas || u <= 0 || v <= 0 || u >= 1 || v >= 1) return null; const f = fine(u, v); if (f) { const k = (Math.round(f[2]) * 512 + Math.round(f[1])) * 4; return [f[0].px[k + 1] / 255, (f[0].px[k + 2] - 128) / 6 * .0624]; } const k = ((v * bas.h | 0) * bas.w + (u * bas.w | 0)) * 4; return [bas.d[k + 1] / 255, (bas.d[k + 2] - 128) / 6 * .1761]; }

    const image = src => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ko(Error(src)); i.src = src; });
    const lire = (im, w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(im, 0, 0, w, h); return g.getImageData(0, 0, w, h).data; };
    async function suivi(src, poids, avance) { try { const r = await fetch(src), tot = +r.headers.get("content-length") || poids, p = [], rd = r.body.getReader(); let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; p.push(value); n += value.length; avance(Math.min(1, n / tot)); } if (r.ok) return URL.createObjectURL(new Blob(p)); } catch (e) { /* l'image se charge directement */ } return src; }
    async function charger(avance) {
      const [g, m, p] = await Promise.all([image(T.png), image("mi.webp"), suivi("pays.jpg", 1937475, avance).then(image)]);
      const gp = lire(g, T.w, T.h), H = new Float32Array(T.w * T.h); for (let i = 0; i < H.length; i++) H[i] = (gp[i * 4] * 256 + gp[i * 4 + 1]) / 10; const mp = lire(m, MW, MH), half = new Uint16Array(MW * MH), M = new Float32Array(MW * MH), th = THREE.DataUtils.toHalfFloat;
      for (let j = 0, o = 0; j < MH; j++) { const y = (j + .5) / MH * T.h - .5; for (let i = 0; i < MW; i++, o++) { M[o] = bil(H, T.w, T.h, (i + .5) / MW * T.w - .5, y) + (mp[o * 4] - 128) * 5; if (M[o] < 1) M[o] = 0; half[o] = th(M[o] / 1000); } } mid = M;
      U.tM.value = donnee(half, MW, MH, THREE.RedFormat, THREE.HalfFloatType); const t = new THREE.Texture(p); t.flipY = false; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = Math.min(8, ren.capabilities.getMaxAnisotropy()); t.format = THREE.RGBFormat; t.needsUpdate = true; U.tP.value = t; ren.initTexture(t); bas = { w: 1536, h: 1169, d: lire(p, 1536, 1169) }; gen++; salir();
    }
    let vols = 0, passage = 0; const attente = new Map();
    async function tuile(cle) {
      const t = { cle, t0: 0, vu: performance.now() }; tuiles.set(cle, t); vols++;
      try { const im = await image(`tuiles/${cle}.webp`); await new Promise(r => requestAnimationFrame(r)); const s = lire(im, 1024, 1024), px = new Uint8Array(512 * 512 * 4), r = new Uint8Array(512 * 512); for (let j = 0, o = 0; j < 512; j++) for (let i = 0; i < 512; i++, o++) { const a = (j * 1024 + i) * 4, b = a + 2048, c = a + 512 * 4096; px[o * 4] = s[a]; px[o * 4 + 1] = s[b]; px[o * 4 + 2] = s[c]; r[o] = px[o * 4 + 3] = s[c + 2048]; }
        t.d = { px, r }; t.tex = donnee(px, 512, 512, THREE.RGBAFormat, THREE.UnsignedByteType, true); t.tex.anisotropy = 4; t.t0 = performance.now(); const [i, j] = cle.split("_").map(Number); t.fr = new THREE.Vector4((i - 4 / 504) / GX, (j - 4 / 504) / GY, GX * 504 / 512, GY * 504 / 512); t.bord = [(i / GX - .5) * W, (j / GY - .5) * D, ((i + 1) / GX - .5) * W, ((j + 1) / GY - .5) * D]; gen++; poserTrace(t.bord); salir("relief");
      } catch (e) { t.rate = true; salir(); } vols--;
    }

    // ---------- Sol : blocs de plus en plus fins vers la caméra ----------
    function carre(n) { const p = [], ix = [], N = n + 2; for (let j = -1; j <= n + 1; j++) for (let i = -1; i <= n + 1; i++) p.push(clamp(i, 0, n) / n, i < 0 || j < 0 || i > n || j > n ? 1 : 0, clamp(j, 0, n) / n); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i; ix.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2); } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g; }
    let maille = carre(Q.n); const blocs = [], frustum = new THREE.Frustum(), M4 = new THREE.Matrix4(), boite = new THREE.Box3();
    const matSol = () => new THREE.ShaderMaterial({ vertexShader: SOL_V, fragmentShader: SOL_F, side: THREE.DoubleSide, uniforms: { ...U, bloc: { value: new THREE.Vector4() }, fr: { value: new THREE.Vector4(0, 0, 1, 1) }, tF: { value: vide }, fk: { value: 0 }, jupe: { value: .1 } } });
    function decouper(cam, ex, r) {
      const cx = cam.position.x, cy = cam.position.y, cz = cam.position.z, now = passage = performance.now(); let n = 0, fond = 0; attente.clear();
      const visite = (i, j, s) => {   // coin et côté en tuiles
        if (i >= GX || j >= GY) return; const x0 = (i / GX - .5) * W, z0 = (j / GY - .5) * D, x1 = Math.min(W / 2, ((i + s) / GX - .5) * W), z1 = Math.min(D / 2, ((j + s) / GY - .5) * D); boite.min.set(x0, -.1, z0); boite.max.set(x1, 3.8 * KM * ex, z1); if (!frustum.intersectsBox(boite)) return;
        const dx = Math.max(x0 - cx, 0, cx - x1), dz = Math.max(z0 - cz, 0, cz - z1), d = Math.hypot(dx, dz, Math.max(0, cy - .4 * ex * KM)), cote = s / GX * W; if (s > 1 / 16 && d < cote * 1.55) { const m = s / 2; for (const [a, b] of [[0, 0], [m, 0], [0, m], [m, m]]) visite(i + a, j + b, m); return; }
        const b = blocs[n] || (blocs[n] = new THREE.Mesh(maille, matSol())); if (!b.parent) { b.frustumCulled = false; sc.add(b); } b.visible = true; b.geometry = maille; const u = b.material.uniforms; u.bloc.value.set(i / GX, j / GY, s / GX, s / GY); u.jupe.value = cote * .05; n++;
        const cle = Math.floor(i) + "_" + Math.floor(j), t = s <= 1 && dispo.has(cle) ? tuiles.get(cle) : null; if (s <= 1 && dispo.has(cle)) { if (t) t.vu = now; else attente.set(cle, Math.min(attente.get(cle) ?? 1e9, d)); }
        if (t?.d) { const k = logiciel ? 1 : clamp((now - t.t0) / 450); if (k < 1) fond = 1; u.tF.value = t.tex; u.fr.value.copy(t.fr); u.fk.value = k; } else { u.fk.value = 0; u.tF.value = vide; }
      };
      for (let j = 0; j < GY; j += 8) for (let i = 0; i < GX; i += 8) visite(i, j, 8); for (let i = n; i < blocs.length; i++) blocs[i].visible = false; return fond;
    }
    function demander() {   // quelques tuiles à la fois, les plus proches d'abord ; celles qu'on ne voit plus laissent la place
      if (vols >= 3 || !attente.size) return; const l = [...attente].sort((a, b) => a[1] - b[1]).slice(0, 3 - vols), pleines = [...tuiles.values()].filter(t => t.d).sort((a, b) => a.vu - b.vu); let libre = Q.tuiles - pleines.length - vols;
      while (libre < l.length && pleines.length && pleines[0].vu < passage) { const t = pleines.shift(); t.tex.dispose(); tuiles.delete(t.cle); gen++; libre++; }
      for (const [c] of l.slice(0, Math.max(0, libre))) tuile(c);
    }

    // ---------- Forêts et villes ----------
    const objMat = (f, o = {}) => new THREE.ShaderMaterial({ vertexShader: OBJ_V, fragmentShader: OBJ_F(f), side: THREE.DoubleSide, uniforms: { ...U, foyer: { value: new THREE.Vector4(0, 0, 1e6, 0) }, biais: { value: new THREE.Vector3() }, pousse: { value: new THREE.Vector2(1, 1) } }, ...o });
    const ARBRE = "if(vT.r>.98)a=mix(iTreeA,iTreeB,clamp(vI.y*.75+vS.x*.35,0.,1.));", MAIS = "if(vT.r>.98)a=mix(iRoof,mix(iRoof,iMid,.55),step(.72,vI.y)); else a=mix(a,iTown,.35);";
    const TIERS = Array.from({ length: 8 }, (_, k) => .05 * 2.3 ** k); let plants = null;   // tailles d'arbre en km
    function fairePlants() { plants?.forEach(p => p.m.forEach(x => { sc.remove(x); x.geometry.dispose(); })); const c = Q.arbres, lg = niv === 0; plants = [0, 1].map(() => { const mats = [objMat(ARBRE), objMat(ARBRE), objMat(MAIS)], m = [semis(O.sapin(lg ? 2 : 3, lg ? 5 : 7), mats[0], c), semis(O.rond(lg ? 0 : 1), mats[1], Math.round(c * .7)), semis(O.maison(), mats[2], c)]; m.forEach(x => sc.add(x)); return { m, mats, tier: -1, cle: "", cells: new Map() }; }); }
    let routeProche = () => false;
    function semer(s, k, i, j) {   // une case de 10 × 10 pieds, toujours la même pour un même endroit
      const c = 10, pas = s * 1.18 * KM, o = [[], [], []]; for (let b = 0; b < c; b++) for (let a = 0; a < c; a++) {
        const X = i * c + a, Z = j * c + b, h0 = hash(X, Z, k), x = (X + .1 + .8 * h0) * pas, z = (Z + .1 + .8 * hash(X, Z, k + 11)) * pas, cv = couvert(x, z); if (!cv || cv[1] > -s * .28 - .02) continue; const t = cv[0], q = hash(X, Z, k + 23), m = alt(x, z) / 1000; if (m > 2.45 || routeProche(x, z, s) || reperes.some(q => Math.abs(q.x - x) < 1.3 * s * KM * loupe && Math.hypot(q.x - x, q.z - z) < 1.3 * s * KM * loupe)) continue; const r = hash(X, Z, k + 37), v = hash(X, Z, k + 41);
        if (t < .34 && q > t * 1.4) o[2].push([x, m, z, s * KM * (.42 + .3 * r), Math.round(r * 5) * .52 + .3, r, v]); else if (t > .60 && q < (t - .5) * 2.4) { const con = m > .95 + r * .7 || r < .46, g = s * KM * (.72 + .55 * v); o[con ? 0 : 1].push([x, m - .02 * s, z, con ? g * 1.25 : g * .95, r * 6.28, hash(X, Z, k + 53), v]); } else if (t > .4 && t <= .6 && q < .07) o[1].push([x, m, z, s * KM * .7, r * 6.28, r, v]);
      } return o;
    }
    function planter(cam, cible, r, s, plat) {   // deux tailles se relaient pendant un zoom
      if (!plants) fairePlants(); const e = clamp(Math.log(s / TIERS[0]) / Math.log(2.3), 0, TIERS.length - 1), k0 = Math.min(TIERS.length - 2, Math.floor(e)), f = e - k0; let encore = false;
      [k0, k0 + 1].forEach((k, n) => {
        const P = plants[k % 2], part = n ? sst(.35, .65, f) : 1 - sst(.35, .65, f), on = part > 0 && !plat; P.m.forEach(m => m.visible = on && m.geometry.instanceCount > 0); if (!on) return;
        const S = TIERS[k], cote = S * 1.18 * 10 * KM, R = Math.min(S * 150 * KM, r * 9 + 20), cx = cam.position.x, cz = cam.position.z; for (const m of P.mats) { m.uniforms.foyer.value.set(cx, cz, R, r < 3 * KM ? .42 * KM : 0); m.uniforms.pousse.value.set(.35 + .65 * part, part); }
        const L = [], i0 = Math.floor(Math.max(-W / 2, cx - R) / cote), i1 = Math.floor(Math.min(W / 2, cx + R) / cote), j0 = Math.floor(Math.max(-D / 2, cz - R) / cote), j1 = Math.floor(Math.min(D / 2, cz + R) / cote); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = (i + .5) * cote, z = (j + .5) * cote, d = Math.hypot(x - cx, z - cz); if (d > R + cote) continue; boite.min.set(x - cote * .6, -.1, z - cote * .6); boite.max.set(x + cote * .6, 3 * KM * U.ex.value + S * KM * 2, z + cote * .6); if (frustum.intersectsBox(boite)) L.push([d, i, j]); }
        const cle = k + ":" + gen + ":" + L.length + ":" + L.reduce((t, q) => t + q[1] * 31 + q[2] * 17, 0) + ":" + Math.round(cx / cote * 2) + "," + Math.round(cz / cote * 2); if (P.cle === cle) return; if (P.tier !== k || P.gen !== gen) { if (P.tier !== k) P.cells.clear(); else for (const [c, v] of P.cells) if (v.g !== gen) v.vieux = true; P.tier = k; P.gen = gen; }
        L.sort((a, b) => a[0] - b[0]); let budget = niv ? 14 : 24; const A = [[], [], []]; let total = 0, rate = false; const cap = Q.arbres * 1.6;
        for (const [, i, j] of L) { const c = i + "," + j; let v = P.cells.get(c); if (!v || v.vieux) { if (budget-- > 0) { v = { g: gen, o: semer(S, k, i, j) }; P.cells.set(c, v); } else rate = true; } if (!v) continue; for (let q = 0; q < 3; q++) { A[q].push(v.o[q]); total += v.o[q].length; } if (total > cap) break; }
        for (let q = 0; q < 3; q++) pose(P.m[q], A[q].flat()); if (P.cells.size > 900) { let q = 300; for (const c of P.cells.keys()) { if (!q--) break; P.cells.delete(c); } } if (rate) { encore = true; P.cle = ""; } else P.cle = cle;
      }); return encore;
    }

    // ---------- Repères, bateaux, bord de route ----------
    const divers = { m: new Map() }; let reperes = [], bateaux = null, bord = null;
    function setReperes(a) {   // [{type, x, z, ry}]
      for (const m of divers.m.values()) { sc.remove(m); m.geometry.dispose(); } divers.m.clear(); reperes = a; const T2 = new Map(); for (const q of a) (T2.get(q.type) || T2.set(q.type, []).get(q.type)).push(q);
      for (const [t, l] of T2) { if (!O[t]) continue; const m = semis(O[t](), objMat(""), l.length); m.l = l; divers.m.set(t, m); sc.add(m); } gen++; salir();
    }
    const HAUT = { chateau: 27, pagode: 21, torii: 9.6, gassho: 16, temple: 18, tour: 62, phare: 17, bain: 9, tente: 3.4 }, VISE = { torii: .72, tente: .5, bain: .55, gassho: .8, tour: 1.35 };
    let loupe = 1; const hautRepere = (t, s) => loupe * mix(3.1, 2.3, sst(1.2, 4, s)) * s * (VISE[t] || 1);   // hauteur voulue en km, proportionnée aux arbres
    const MER = [[35.16, 139.42], [35.02, 139.62], [34.78, 138.55], [34.98, 138.62], [34.62, 138.35], [34.52, 137.75], [34.38, 138.9], [34.72, 136.82], [34.60, 136.75], [34.55, 135.22], [34.42, 135.05], [34.60, 134.95], [35.30, 136.12], [35.18, 136.0], [35.68, 135.35], [35.85, 135.7], [36.35, 136.3], [36.95, 137.2], [33.9, 136.5], [33.5, 135.6], [35.45, 139.85], [34.3, 137.4], [35.95, 135.5], [33.75, 137.2]];
    function majObjets(s, r) {
      s = Math.min(s, taille(900, 0));
      const garde = []; for (const q of reperes) { const h = hautRepere(q.type, s) * KM; if (!garde.some(g => Math.hypot(g.x - q.x, g.z - q.z) < .75 * h)) garde.push(q); }   // de loin, un seul par ville
      for (const [t, m] of divers.m) pose(m, m.l.filter(q => garde.includes(q)).map(q => { const h = hautRepere(t, s); return [q.x, alt(q.x, q.z) / 1000, q.z, h * KM / HAUT[t], q.ry ?? .5, .5, .5]; }));
      if (!bateaux) { bateaux = semis(O.voilier(), objMat(""), MER.length); sc.add(bateaux); } pose(bateaux, MER.map(([la, lo], i) => { const [x, z] = monde(la, lo); return [x, 0, z, s * 2.1 * KM / 11, i * 1.7, .5, .5]; }));
    }

    // ---------- Routes ----------
    const monde = (la, lo) => [(((lo + 180) / 360 - T.x0) / (T.x1 - T.x0) - .5) * W, (((1 - Math.asinh(Math.tan(la * Math.PI / 180)) / Math.PI) / 2 - T.y0) / (T.y1 - T.y0) - .5) * D];
    const lisse = (a, n, f) => { for (let k = 0; k < n; k++) for (const q of f) { let p = a[0][q]; for (let i = 1; i < a.length - 1; i++) { const v = a[i][q]; a[i][q] = (p + 2 * v + a[i + 1][q]) / 4; p = v; } } return a; };
    function reglet(p, pas) { const o = [[p[0][0], 0, p[0][2]]]; let r = pas, d = 0; for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], L = Math.hypot(b[0] - a[0], b[2] - a[2]); let t = r; while (t <= L) { o.push([mix(a[0], b[0], t / L), 0, mix(a[2], b[2], t / L)]); t += pas; } r = t - L; d += L; } const f = p[p.length - 1], e = o[o.length - 1]; if (Math.hypot(f[0] - e[0], f[2] - e[2]) > pas * .3 || o.length < 2) o.push([f[0], 0, f[2]]); return o; }
    const PAS = [.09, .45, 2.2];   // un point tous les … km, de près à loin
    const memo = new Map(); function tracer(pts) { let t = memo.get(pts); if (!t) { t = { brut: pts.map(q => { const [x, z] = monde(q[0], q[1]); return [x, 0, z]; }), niv: [] }; memo.set(pts, t); if (memo.size > 400) memo.delete(memo.keys().next().value); } return t; }
    // Le tracé est lissé, surtout de près : la route y est dessinée très large, ses virages doivent l'être aussi
    function axe(t, n) { if (t.niv[n]) return t.niv[n]; const p = lisse(reglet(t.brut, PAS[n] * KM), [18, 4, 3][n], [0, 2]); let d = 0; const len = p.map((q, i) => i ? d += Math.hypot(q[0] - p[i - 1][0], q[2] - p[i - 1][2]) : 0); const o = { p, len, tot: d }; hauteurs(o, n); return t.niv[n] = o; }
    function hauteurs(o, n) { for (const q of o.p) q[1] = alt(q[0], q[2]) / 1000; lisse(o.p, [7, 2, 0][n], [1]); }
    function ruban(o) { const n = o.p.length, P = new Float32Array(n * 6), A = new Float32Array(n * 8), ix = []; for (let i = 0; i < n; i++) { const a = o.p[Math.max(0, i - 1)], b = o.p[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz) || 1, q = o.p[i]; for (const k of [0, 1]) { P.set(q, i * 6 + k * 3); A.set([-dz / L, dx / L, k - .5, o.len[i]], i * 8 + k * 4); } if (i) ix.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1); } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("dir", new THREE.BufferAttribute(A, 4)); g.setIndex(ix); return g; }
    const MELANGE = { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, depthWrite: false };
    const rubMat = (o = {}) => new THREE.ShaderMaterial({ vertexShader: RUB_V, fragmentShader: RUB_F, side: THREE.DoubleSide, uniforms: { ...U, teinte: U.iRoute, mode: { value: new THREE.Vector4(0, 1, .5, 1) }, larg: { value: new THREE.Vector3(.2, .003, 0) }, biais: { value: .01 }, haut: { value: 0 }, cote: { value: 0 }, lim: { value: 1e9 }, pres: { value: 0 } }, ...o });
    let lignes = [], nl = -1;
    function setLignes(a) {   // [{pts, on, any, ferry, crow, hot, o (distance de départ)}]
      for (const l of lignes) l.m.forEach(m => sc.remove(m)); lignes = a.map(l => ({ ...l, t: tracer(l.pts), m: null, geo: [] })).filter(l => l.t.brut.length > 1);
      for (const l of lignes) { const eau = l.ferry ? U.iBand : U.iRoute, dash = l.ferry || l.crow; l.m = [rubMat(), rubMat({ polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), rubMat({ ...MELANGE, depthFunc: THREE.GreaterDepth })].map((mt, i) => { const m = new THREE.Mesh(undefined, mt); m.frustumCulled = false; m.renderOrder = (l.on ? 6 : 3) + i; sc.add(m); mt.uniforms.teinte = i ? eau : U.iSnow; if (dash) l.dash = true; return m; }); } nl = -1; trousse = ""; semisRoute(); gen++; salir();
    }
    function majLignes(r, lim, hover, plat) {
      const n = r < 14 ? 0 : r < 110 ? 1 : 2, any = lignes.some(l => l.on), pres = 1 - sst(3.2, 7, r), wk = pres * .30 * KM; if (n !== nl) { nl = n; for (const l of lignes) { const g = l.geo[n] || (l.geo[n] = ruban(axe(l.t, n))); l.m.forEach(m => m.geometry = g); } }
      for (const l of lignes) { const hot = l.on || (hover && l.day === hover), loin = hot || !any ? 1 : sst(6, 14, r), gros = (l.on || hot ? 6 : any ? 3 : 4.6) * loin, tot = axe(l.t, n).tot, f = l.on ? clamp((lim - l.o) / (l.lon || 1)) : 1, cap = f >= 1 ? 1e9 : f * tot; l.m.forEach((m, i) => { const u = m.material.uniforms; u.lim.value = cap; u.larg.value.set(l.on || !any ? wk * (i ? 1 : 1.02) : 0, gros * pxu, i ? 0 : 1.6 * loin * pxu); u.pres.value = l.on || !any ? pres : 0; u.haut.value = .004 * KM; const per = 1 / Math.max(.4 * KM, 13 * pxu * r * KM);
          if (i === 2) { u.larg.value.set(0, gros * .55 * pxu, 0); u.biais.value = .012; u.mode.value.set(per * 1.6, .45, .42, 0); m.visible = !plat && (l.on || !any) && r > 3; } else { u.biais.value = plat ? .02 : (pres > .5 ? .0012 : .010) + i * .0008; u.mode.value.set(l.dash ? per : 0, .55, .5, i ? 1 : 0); m.visible = cap > 0 && loin > .05; } }); }
    }
    let pxu = .001;   // un pixel, en unités par unité de distance
    function poserTrace(b) { for (const [, t] of memo) t.niv.forEach((o, n) => { if (o && o.p.some(q => q[0] > b[0] - .1 && q[0] < b[2] + .1 && q[2] > b[1] - .1 && q[2] < b[3] + .1)) { hauteurs(o, n); for (const l of lignes) if (l.t === t && l.geo[n]) { const P = l.geo[n].attributes.position; o.p.forEach((q, i) => { P.array[i * 6 + 1] = P.array[i * 6 + 4] = q[1]; }); P.needsUpdate = true; } } }); trousse = ""; }
    // Cases traversées par une route, pour ne pas y planter d'arbre
    function semisRoute() { const C = .5 * KM, G = new Map(); for (const l of lignes) if (!l.dash) for (const q of axe(l.t, 1).p) { const k = Math.floor(q[0] / C) + "," + Math.floor(q[2] / C); (G.get(k) || G.set(k, []).get(k)).push(q); } routeProche = (x, z, s) => { const w = Math.min(.5, .20 + s * .3) * KM, i = Math.floor(x / C), j = Math.floor(z / C); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const q of G.get((i + a) + "," + (j + b)) || []) if (Math.hypot(q[0] - x, q[2] - z) < w) return true; return false; }; }
    // Plateforme : la route de près aplanit le terrain sous elle
    let rtC = null, trousse = ""; const camC = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 4), geoC = new THREE.InstancedBufferGeometry(), matC = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { demi: { value: .8 * KM } }, vertexShader: "attribute vec3 a,b; uniform float demi; varying vec2 vP; varying vec3 vA,vB; void main(){ vA=a; vB=b; vec2 u=normalize(b.xy-a.xy+1e-7),n=vec2(-u.y,u.x); vP=mix(a.xy,b.xy,step(0.,position.x))+(u*position.x+n*position.y)*demi; gl_Position=projectionMatrix*viewMatrix*vec4(vP.x,0.,vP.y,1.); }", fragmentShader: "uniform float demi; varying vec2 vP; varying vec3 vA,vB; void main(){ vec2 e=vB.xy-vA.xy; float t=clamp(dot(vP-vA.xy,e)/max(dot(e,e),1e-10),0.,1.),d=distance(vP,vA.xy+e*t)/demi; if(d>1.)discard; gl_FragDepth=d*.98; gl_FragColor=vec4(mix(vA.z,vB.z,t),1.-smoothstep(.30,.95,d),0.,1.); }" }); geoC.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); geoC.setIndex([0, 1, 2, 0, 2, 3]);
    function creuser(cx, cz, r) { const k = 1 - sst(5, 9, r); U.cvk.value = k; if (k <= 0) return; const C = 16 * KM, gx = Math.round(cx / (2 * KM)) * 2 * KM, gz = Math.round(cz / (2 * KM)) * 2 * KM, cle = gx + "," + gz; if (trousse === cle) return; trousse = cle; if (!rtC) { rtC = new THREE.WebGLRenderTarget(512, 512, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); U.tC.value = rtC.texture; }
      U.cv.value.set(gx, gz, C, 0); Object.assign(camC, { left: -C / 2, right: C / 2, top: C / 2, bottom: -C / 2 }); camC.position.set(gx, 2, gz); camC.up.set(0, 0, -1); camC.lookAt(gx, 0, gz); camC.updateProjectionMatrix(); camC.updateMatrixWorld(); const s = new THREE.Scene(), A = [], B = [], pr = q => Math.abs(q[0] - gx) < C / 2 + .2 && Math.abs(q[2] - gz) < C / 2 + .2; for (const l of lignes) if (!l.dash) { const p = axe(l.t, 0).p; for (let i = 1; i < p.length; i++) if (pr(p[i])) { A.push(p[i - 1][0], p[i - 1][2], p[i - 1][1]); B.push(p[i][0], p[i][2], p[i][1]); } } geoC.dispose(); geoC.setAttribute("a", new THREE.InstancedBufferAttribute(new Float32Array(A), 3)); geoC.setAttribute("b", new THREE.InstancedBufferAttribute(new Float32Array(B), 3)); geoC.instanceCount = A.length / 3; const mc = new THREE.Mesh(geoC, matC); mc.frustumCulled = false; if (A.length) s.add(mc); ren.setRenderTarget(rtC); ren.setClearColor(0, 0); ren.clear(); ren.render(s, camC); }

    // ---------- Moto ----------
    let moto = null, piste = null; const ombre = new THREE.Mesh(new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ ...MELANGE, uniforms: U, vertexShader: "varying vec2 vQ; void main(){ vQ=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }", fragmentShader: `varying vec2 vQ; ${DECL} void main(){ gl_FragColor=vec4(iInk,smoothstep(1.,.86,length(vQ))*.42); }` })); ombre.visible = false; ombre.renderOrder = 12; ombre.frustumCulled = false; sc.add(ombre);
    function setPiste(t) {   // tracé du jour, lissé comme le ruban ; la moto le suit
      piste = null; if (bord) { bord.forEach(m => { sc.remove(m); m.geometry.dispose(); }); bord = null; } if (!t) { if (moto) moto.visible = ombre.visible = false; salir(); return; }
      piste = { t, a: null, gen: -1 }; salir();
    }
    function axePiste() { if (piste.gen === gen && piste.a) return piste.a; piste.gen = gen; const s = lignes.filter(l => l.on), src = (s.length ? s : lignes).map(l => axe(l.t, 0)); const p = [], len = []; let d = 0, prev = null; for (const o of src) for (const q of o.p) { if (prev) d += Math.hypot(q[0] - prev[0], q[2] - prev[2]); p.push(q); len.push(d); prev = q; } return piste.a = { p, len, tot: d || 1 }; }
    function surPiste(f) { const a = axePiste(), d = clamp(f) * a.tot; let i = 1, j = a.len.length - 1; while (i < j) { const m = i + j >> 1; a.len[m] < d ? i = m + 1 : j = m; } const p = a.p[i - 1], q = a.p[i], k = clamp((d - a.len[i - 1]) / ((a.len[i] - a.len[i - 1]) || 1)); return [mix(p[0], q[0], k), mix(p[1], q[1], k), mix(p[2], q[2], k)]; }
    function placerMoto(f, r, ex) {   // la moto garde une taille lisible à toutes les distances
      if (!moto) { moto = semis(O.moto(), objMat(""), 1); moto.renderOrder = 13; sc.add(moto); }
      const q = surPiste(f), dl = .22 * KM / axePiste().tot, a = surPiste(f - dl), b = surPiste(f + dl), cam = vue.cam, d = Math.hypot(q[0] - cam.position.x, q[1] * KM * ex - cam.position.y, q[2] - cam.position.z), px = mix(150, 34, sst(.9, 14, r)), h = px * pxu * d / 1.95, cap = Math.atan2(-(b[2] - a[2]), b[0] - a[0]), n = [-Math.sin(cap), -Math.cos(cap)], off = pres(r) * .055 * KM; vue.pas = h;
      const x = q[0] + n[0] * off, z = q[2] + n[1] * off; pose(moto, [[x, q[1] + .004, z, h, cap, .5, .5]]); moto.material.uniforms.biais.value.x = .02; ombre.visible = true; ombre.position.set(x - h * .3, q[1] * KM * ex + .0052 * KM, z - h * .2); ombre.rotation.y = cap; ombre.scale.set(h * 1.35, 1, h * .5); ombre.visible = r < 4; return q;
    }
    const pres = r => 1 - sst(3.2, 7, r);
    function bordure() {   // poteaux et fils, glissière côté vide
      if (!piste || bord) return; const a = axePiste(), P = [], F = [], e = 1 / a.tot;
      const degage = (x, z, m) => a.p.every(q => Math.hypot(q[0] - x, q[2] - z) >= m * KM);   // rien ne se pose sur la chaussée, même dans une épingle
      for (let d = .3 * KM; d < a.tot; d += .62 * KM) for (const k of [0, .12, -.12, .24, -.24]) { const f = d + k * KM, q = surPiste(f * e), b = surPiste((f + .1 * KM) * e), t = Math.atan2(-(b[2] - q[2]), b[0] - q[0]), nx = Math.sin(t), nz = Math.cos(t), x = q[0] + nx * .29 * KM, z = q[2] + nz * .29 * KM; if (!degage(x, z, .25)) continue; P.push([x, q[1], z, .042 * KM, t, .5, .5, nx, nz]); break; }
      const pt = semis(O.poteau(), objMat(""), P.length); pose(pt, P); const pos = []; for (let i = 1; i < P.length; i++) { const A = P[i - 1], B = P[i]; if (Math.hypot(A[0] - B[0], A[2] - B[2]) > 1.1 * KM) continue; for (const o of [-.85, .85]) for (let k = 0; k < 6; k++) for (const u of [k / 6, (k + 1) / 6]) { const w = o * .042 * KM; pos.push(mix(A[0] + A[7] * w, B[0] + B[7] * w, u), mix(A[1], B[1], u), mix(A[2] + A[8] * w, B[2] + B[8] * w, u)); F.push((9.1 - 1.5 * 4 * u * (1 - u)) * .042 * KM); } }
      const fg = new THREE.BufferGeometry(); fg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); fg.setAttribute("dy", new THREE.Float32BufferAttribute(F, 1)); const fils = new THREE.LineSegments(fg, new THREE.ShaderMaterial({ uniforms: U, vertexShader: "attribute float dy; uniform float ex,uKM; void main(){ gl_Position=projectionMatrix*viewMatrix*vec4(position.x,position.y*uKM*ex+dy,position.z,1.); }", fragmentShader: `${DECL} void main(){ gl_FragColor=vec4(iInk,.5); }` })); fils.frustumCulled = false; sc.add(pt); sc.add(fils);
      // Glissière : une lisse claire portée par des poteaux, à hauteur de roue
      const rp = [], ri = [], rd = []; let suite = false; const pose4 = (q, x, z, y0, y1, u) => { rp.push(x, q[1], z, x, q[1], z); rd.push(y0 * KM, u, y1 * KM, u + 1); };
      a.p.forEach((q, i) => {
        const b = a.p[Math.min(a.p.length - 1, i + 1)], c = a.p[Math.max(0, i - 1)], dx = b[0] - c[0], dz = b[2] - c[2], L = Math.hypot(dx, dz) || 1, nx = dz / L, nz = -dx / L, x = q[0] + nx * .185 * KM, z = q[2] + nz * .185 * KM;
        if (alt(q[0] + nx * .7 * KM, q[2] + nz * .7 * KM) / 1000 - q[1] >= -.018 || !degage(x, z, .172)) { suite = false; return; }
        const k = rp.length / 3; pose4(q, x, z, .040, .066, 0); if (suite) ri.push(suite - 1, suite, k, k, suite, k + 1); suite = k + 1;
        if (i % 2) return; const w = .006 * KM / L, m = rp.length / 3; pose4(q, x + nx * .004 * KM - dx * w, z + nz * .004 * KM - dz * w, 0, .058, 2); pose4(q, x + nx * .004 * KM + dx * w, z + nz * .004 * KM + dz * w, 0, .058, 2); ri.push(m, m + 1, m + 2, m + 2, m + 1, m + 3);
      });
      const rg = new THREE.BufferGeometry(); rg.setAttribute("position", new THREE.Float32BufferAttribute(rp, 3)); rg.setAttribute("q", new THREE.Float32BufferAttribute(rd, 2)); rg.setIndex(ri); const rail = new THREE.Mesh(rg, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: U, vertexShader: "attribute vec2 q; uniform float ex,uKM; varying float v; void main(){ v=q.y; gl_Position=projectionMatrix*viewMatrix*vec4(position.x,position.y*uKM*ex+q.x,position.z,1.); }", fragmentShader: `varying float v; ${DECL} void main(){ vec3 c=mix(iSnow*iShade,iSnow,smoothstep(.40,.48,v)); c=mix(c,iSnow*iShade,smoothstep(.86,.92,v)); if(v>1.5)c=iSnow*iShade*.86; gl_FragColor=vec4(c,1.); }` })); rail.frustumCulled = false; sc.add(rail); bord = [pt, fils, rail];
    }

    // ---------- Tirage ----------
    let vw = 1, vh = 1, rts = {}, n = 0, mainRT = null; const cible = d => { const w = Math.max(8, Math.round(vw * d)), h = Math.max(8, Math.round(vh * d)), k = w + "x" + h; if (rts[k]) return rts[k]; const s = new THREE.WebGLRenderTarget(w, h, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, stencilBuffer: false }); s.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); const acc = [0, 1].map(() => new THREE.WebGLRenderTarget(w, h, { type: gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float") ? THREE.HalfFloatType : THREE.UnsignedByteType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter })); return rts[k] = { w, h, d, s, acc }; };
    const PU = { ...U, tCol: { value: null }, tDep: { value: null }, tPrev: { value: null }, iVP: { value: new THREE.Matrix4() }, k: { value: 1 }, L: { value: 30 }, LOIN: { value: 60 }, NET: { value: 0 }, trait: { value: 1.2 }, flou: { value: 0 }, suie: { value: 0 }, fog: { value: new THREE.Vector3(8, .9, .32) }, oeil: { value: new THREE.Vector3() }, vis: { value: new THREE.Vector3(.35, .2, .92).normalize() }, vCol: { value: new THREE.Vector3(1, 1, 1) }, reso: { value: new THREE.Vector2() }, dpr: { value: 1 } };
    const post = new THREE.ShaderMaterial({ vertexShader: PLEIN, fragmentShader: TIRAGE, uniforms: PU, depthTest: false, depthWrite: false }), sortie = new THREE.ShaderMaterial({ vertexShader: PLEIN, uniforms: { t: { value: null } }, fragmentShader: "varying vec2 vUv; uniform sampler2D t; void main(){ gl_FragColor=vec4(texture2D(t,vUv).rgb,1.); }", depthTest: false, depthWrite: false });
    const hal = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
    const vue = { cam: null, pas: 0 }; let sombre = false, tons = "", lent = 0, vite = 0;
    function teindre(r, soir) { const p = sst(150, 330, r) * (1 - soir), cle = p.toFixed(2) + soir.toFixed(2) + sombre; U.pays.value = p; PU.suie.value = sombre ? 1 : 0; if (cle === tons) return; tons = cle; for (const k of TEINTES) { const a = PAL.jour[k], b = PAL.soir[k], c = PAL.pays[k], z = PAL.nuit[k], y = PAL.paysnuit[k], v = U[k].value, m = i => sombre ? mix(z[i], y[i], p) : mix(mix(a[i], b[i], soir), c[i], p); v.set(m(0), m(1), m(2)); } }
    const taille = (r, roule) => Math.max(r < 80 ? .0145 * r ** .87 : .652 * (r / 80) ** .84, roule * .26);   // arbres, en km, selon le recul
    // v : {cam, cible, r (unités), ex, flat, f (position moto ou null), roule 0..1, soir 0..1, lim, hover, bouge, cx, cy}
    function image2(v) {
      vue.cam = v.cam; const cam = v.cam, r = v.r / KM, ex = v.ex, now = performance.now(), plat = v.flat; U.ex.value = ex; if (v.neuf) n = 0;
      pxu = 2 * Math.tan(cam.fov * Math.PI / 360) / vh; teindre(r, v.soir); cam.updateMatrixWorld(); frustum.setFromProjectionMatrix(M4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); let fond = 0; const s = taille(r, v.roule);
      if (n === 0 || v.neuf) {
        fond = decouper(cam, ex, r); demander(); creuser(v.f != null && v.roule > .5 ? surPiste(v.f)[0] : v.cible.x, v.f != null && v.roule > .5 ? surPiste(v.f)[2] : v.cible.z, r); majLignes(r, v.lim, v.hover, plat); U.arbres.value = plat ? 0 : 1; if (planter(cam, v.cible, r * KM, s, plat)) fond = 1; majObjets(s, r);
        if (piste && v.f != null && lignes.length) { placerMoto(v.f, r, ex); if (r < 9) bordure(); if (bord) { bord.forEach(m => m.visible = r < 9); bord[0].material.uniforms.foyer.value.set(cam.position.x, cam.position.z, 1e6, .62 * KM); } } else if (moto) { moto.visible = ombre.visible = false; }
        PU.L.value = 26 + .9 * r + .0052 * r * r; PU.LOIN.value = 62 + 1.7 * r; PU.NET.value = r < 4 ? 0 : r * .85; PU.fog.value.set(6 + r * 1.05, .75, .34); if (plat) PU.fog.value.x = 1e6;
      }
      const brouillon = v.bouge || fond && logiciel;   // sans carte graphique, l'image fine attend que tout soit en place
      const T1 = cible(brouillon ? Q.dpr : Math.min(Q.repos, Math.max(1, devicePixelRatio || 1) * (logiciel && !niv ? .75 : 1))); if (mainRT !== T1) { n = 0; mainRT = T1; } if (canvas.width !== T1.w || canvas.height !== T1.h) ren.setSize(T1.w, T1.h, false);
      const o = cam.view && { ...cam.view }, jx = n ? hal(n, 2) - .5 : 0, jy = n ? hal(n, 3) - .5 : 0; cam.setViewOffset(vw, vh, (o?.offsetX || 0) + jx / T1.d, (o?.offsetY || 0) + jy / T1.d, vw, vh); cam.updateMatrixWorld();
      ren.setRenderTarget(T1.s); ren.setClearColor(0, 0); ren.clear(); ren.render(sc, cam);
      PU.tCol.value = T1.s.texture; PU.tDep.value = T1.s.depthTexture; PU.tPrev.value = T1.acc[n % 2].texture; PU.k.value = 1 / (n + 1); PU.iVP.value.copy(cam.projectionMatrix).multiply(cam.matrixWorldInverse).invert(); PU.oeil.value.copy(cam.position); PU.reso.value.set(T1.w, T1.h); PU.dpr.value = T1.d; PU.trait.value = r < 200 ? 1.35 : 1.1; passe(post, T1.acc[(n + 1) % 2]);
      sortie.uniforms.t.value = T1.acc[(n + 1) % 2].texture; passe(sortie, null); ren.setRenderTarget(null); n++; if (o) cam.setViewOffset(vw, vh, o.offsetX, o.offsetY, vw, vh);
      if (v.bouge && v.dt) { if (v.dt > 42) lent++; else lent = Math.max(0, lent - 1); if (lent > 14 && niv > 0 && !v.fixe) { qualite(niv - 1); } } return { encore: fond, attend: vols > 0, fini: n >= (brouillon ? 1 : Q.poses), s };   // une tuile qui arrive redemande une image
    }
    function qualite(q) { niv = clamp(q, 0, 3); Q = NIV[niv]; lent = 0; vider(); maille = carre(Q.n); fairePlants(); gen++; salir(); }
    const vider = () => { for (const k in rts) { const t = rts[k]; t.s.depthTexture.dispose(); t.s.dispose(); t.acc.forEach(a => a.dispose()); } rts = {}; mainRT = null; n = 0; };
    function dim(w, h) { if (w === vw && h === vh) return; vw = w; vh = h; vider(); salir(); }
    // Vignette du pays entier, peinte une fois pour la mini-carte
    function vignette(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; if (!bas) return c; const g = c.getContext("2d"), I = g.createImageData(w, h), P = sombre ? PAL.nuit : PAL.pays, m3 = (a, b, k) => a.map((v, i) => mix(v, b[i], k)); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = ((((j + .5) / h * bas.h) | 0) * bas.w + (((i + .5) / w * bas.w) | 0)) * 4, l = bas.d[k] / 255, t = bas.d[k + 1] / 255, sd = (bas.d[k + 2] - 128) / 6; const m = mid[(((j + .5) / h * MH) | 0) * MW + (((i + .5) / w * MW) | 0)]; let q = t > .64 ? P.iWood : t < .36 ? P.iTown : P.iGrass; if (m > 1900) q = P.iTop; if (m > 2850) q = P.iSnow; if (l < .32) q = q.map((v, z) => v * mix(1, P.iShade[z], .7)); if (sd > 0) q = m3(P.iShore, P.iDeep, clamp(sd / 5)); const o = (j * w + i) * 4; I.data.set([q[0] * 255, q[1] * 255, q[2] * 255, 255], o); } g.putImageData(I, 0, 0); return c; }
    canvas.addEventListener("webglcontextlost", e => e.preventDefault()); canvas.addEventListener("webglcontextrestored", () => { vider(); salir(); });
    return { W, D, KM, monde, alt, charger, image: image2, dim, setLignes, setReperes, setPiste, surPiste, qualite, vignette, hautRepere, taille, loupe: f => { if (loupe !== f) { loupe = f; gen++; salir(); } }, sombre: s => { sombre = s; tons = ""; salir(); }, get niveau() { return niv; }, get pret() { return !!mid; }, get bord() { return bord; }, get tuiles() { return [...tuiles.values()].filter(t => t.d).map(t => t.cle); }, teinte: k => "#" + U[k].value.toArray().map(x => Math.round(x * 255).toString(16).padStart(2, "0")).join("") };
  };
})();
