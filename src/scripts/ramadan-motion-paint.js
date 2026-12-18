// Canvas artwork from the approved Richmedia mobile V3 mockup. Pure drawing functions.
export function richMotion(){
 const pi=Math.PI,tau=pi*2,cos=Math.cos,sin=Math.sin,abs=Math.abs,pow=Math.pow;
 const sat=t=>Math.max(0,Math.min(1,t)), smooth=(a,b,x)=>{let p=sat((x-a)/(b-a));return p*p*(3-2*p)}, lerp=(a,b,t)=>a+(b-a)*t;
 const frac=x=>x-Math.floor(x),rnd=x=>frac(Math.sin(127.1*x+149.86)*4287.97);
 function line(c,p,color,w=1,fill=false){
   c.beginPath();c.moveTo(p[0][0],p[0][1]);for(let i=1;i<p.length;i++)c.lineTo(p[i][0],p[i][1]);
   if(fill){c.closePath();c.fillStyle=color;c.fill()}else{c.strokeStyle=color;c.lineWidth=w;c.stroke()}
 }
 function grad(c,x1,y1,x2,y2,cols){
   const g=c.createLinearGradient(x1,y1,x2,y2);for(let i=0;i<cols.length;i++){const n=cols[i];Array.isArray(n)?g.addColorStop(n[0],n[1]):g.addColorStop(i/(cols.length-1),n)}return g
 }
 function aura(c,x,y,r,col,k=1){
   c.save();c.translate(x,y);c.scale(1,k);const g=c.createRadialGradient(0,0,0,0,0,r);g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');c.fillStyle=g;c.fillRect(-r,-r,r*2,r*2);c.restore()
 }
 function flare(c,x,y,r,base='#ad65ff',spin=.08){
   if(r<.13)return;c.save();c.translate(x,y);c.rotate(spin);
   aura(c,0,0,r*1.8,base+'87');aura(c,0,0,r*1.3,'#ffffffe6',.065);
   c.beginPath();c.moveTo(0,-r);c.quadraticCurveTo(r*.035,-r*.04,r*.68,0);c.quadraticCurveTo(r*.025,r*.02,0,r);c.quadraticCurveTo(-r*.035,r*.04,-r*.68,0);c.quadraticCurveTo(-r*.025,-r*.02,0,-r);c.fillStyle='#fff';c.fill();c.restore()
 }
 function cubic(a,b,c,d,s){let p=1-s;return p*p*p*a+3*p*p*s*b+3*p*s*s*c+s*s*s*d}
 function cz(s,inside){
   let a=inside?[589,34,449,170,594,321,744,178]:[594,34,370,34,322,400,664,323];
   return [cubic(a[0],a[2],a[4],a[6],s),cubic(a[1],a[3],a[5],a[7],s)]
 }
 function sky(c,w,h,time,position,pt){
   c.save();c.scale(w/768,h/512);c.globalCompositeOperation='lighter';
   const t=time+position*1.4;
   const light=0.78+sin(t*1.94)*.16;
   c.globalAlpha=light*.8;aura(c,544,211,125,'#7c13f842');
   for(let n=0;n<57;n++){
     const x=377+rnd(n+325)*382,y=17+((rnd(321+n)*317-t*(.65+3*rnd(n+88)))%315+315)%315;
     let r=rnd(n+145)*1.38+.48;
     const tw=.5+.5*cos(n*2.104+t*1.8);
     c.globalAlpha=tw*.75*(1-smooth(289,337,y));c.fillStyle=n%4?'#e6baff':'#fff8e4';
     c.beginPath();c.arc(x+.6*sin(n+t*.24),y,r,0,tau);c.fill();
     if(n%13==1)flare(c,x,y,(r+4.6)*tw);
   }
   const pts=[[584,35,15],[417,178,13],[460,284,12],[740,186,18],[621,144,8],[533, 77,12],[670,251,10],[620,331,11],[514,225,11]];
   for(let j=0;j<pts.length;j++){
     let [x,y,v]=pts[j],s=pow(sat(.5+.5*sin(1.6*t+j*3.8)),9);
     c.globalAlpha=.95;flare(c,x,y,v*(.13+1.23*s),'#b882ff',t*.24+j*.7);
   }
   const u=frac(.48+t*.185+position*.22);
   for(let m=0;m<2;m++){
     let k=frac(u+.45*m),p=cz(k,m===1),a=sat(14*k)*sat((1-k)*11);
     c.globalAlpha=a*.50; aura(c,p[0],p[1],29,'#ae5cffba');
     for(let n=0;n<10;n++){
       let f=k-n*.016;if(f<=0)break;c.globalAlpha=a*(1-n/10)**1.5;
       line(c,[cz(f,m===1),cz(Math.max(0,f-.016),m===1)],'#ffffff',2.3-.19*n);
     }
     c.globalAlpha=a;flare(c,p[0],p[1],14,'#d8c5ff',.35);
   }
   for(let n=0;n<56;n++){
     let x=324+rnd(n+420)*440, y=383+rnd(n+541)*43;
     c.globalAlpha=.45*(.5+.5*sin(n*5.32+t*2.6))*sat((429-y)/18);
     let len=4+rnd(n+310)*34;
     let top=y+sin(n+t*1.4)*1.6;c.fillStyle=(x>585&&x<671||n%6===0)?'#ffd58c':'#b688ff';
     c.fillRect(x-len/2+sin(n+t)*6,top,len,.75+rnd(n)*1.2)
   }
   if(pt&&pt.power>.015){
     c.globalAlpha=pt.power*.65;aura(c,pt.x*768,pt.y*512,103,'#b260ff83');
     flare(c,pt.x*768,pt.y*512,14*pt.power)
   }
   c.restore();
 }
 function ornament(c,w,h,t,p){
   c.save();c.clearRect(0,0,w,h);
   const cy=h*.50,cx=w/2,P=smooth(0,1,p),ma=Math.min(w/390,1.35,h/138);
   const tilt=sin((P-.37)*3.5)*.53+sin(t*.59)*.065;
   const radius=ma*lerp(18,48,smooth(.01,.44,p))*(1-.32*smooth(.52,.96,p));
   const angle=-.84+1.78*P+t*.052;
   const originY=cy+Math.cos(t*1.13)*2;
   let bg=grad(c,0,0,0,h,w>610?['#000000','#6326ad','#e1cafc','#f6f4fa']:['#ffffff','#f8f4ff','#f6f4fa']);
   c.fillStyle=bg;c.fillRect(0,0,w,h);
   aura(c,cx,originY,w*.51,'#b88bff5a',h/w*.94);
   c.lineCap='round';c.lineJoin='round';
   // A travelling surface made of contour lines, computed at the actual viewport width.
   const nBands=w>650?25:20,trace=w>650?114:78;
   let bands=[];
   for(let j=0;j<nBands;j++){
     const v=j/(nBands-1);let coords=[];
     for(let i=0;i<=trace;i++){
       const q=(i/trace-.5)*2,mix=abs(q),T=v*tau*.30;
       const z1=sin((q*4.6-2.5+P*5+t*.32)+T*1.21),z2=cos(q*4.45+3.9*P-.24*t-T*.59);
       const f=sin(q*2.7+5*P+t*.32+.75),vcut=1-smooth(.05,.48,mix);
       const y=originY+h*((z1*.145+z2*.095+.062*f)*(1-.77*vcut)+(.33*(v-.5))*cos(q*3.3+t*.36+P*3.2))*(1-.45*vcut);
       coords.push([i*w/trace,y]);
     }
     bands.push(coords);
     const intensity=.22+.76*Math.pow(.5+.5*cos(v*tau+1.2),2);
     c.globalAlpha=intensity;
     line(c,coords,grad(c,0,0,w,0,['#d7b9fc','#a380f6','#845adb','#a879ea','#e2caff']),.62+.42*cos(v*3));
   }
   c.globalAlpha=1;
   for(let j=0;j<6;j++){
     let path=bands[j%2?4:Math.floor(nBands*.76)],q=frac(j*.181+t*.061+.66*p);const n=Math.floor(trace*q);
     const a=path[n],b=path[n+1];
     let x=lerp(a[0],b[0],q*trace-n),y=lerp(a[1],b[1],q*trace-n);c.fillStyle='#9954ff';c.beginPath();c.arc(x,y,1.9,0,tau);c.fill();flare(c,x,y,4.2,'#9430ff')
   }
   if(w>630){
     for(let side of [-1,1])for(let j=1;j<=3;j++){
       const sc=1-.22*j,mid=cx+side*w*(.108+.064*j);
       let pts=[];
       for(let n=0;n<=16;n++){let a=n*pi/8+angle*side,sz=(n%2?.7:1)*ma*(6+7*sc);pts.push([mid+sz*cos(a),cy+sz*sin(a)])}
       line(c,pts,'#8751c1',.8)
     }
   }
   c.globalAlpha=1;
   // Eight folded kite-shaped cut-glass lobes with a separate inner octagonal aperture.
   const opening=smooth(.52,.96,p),depth=radius*.26;
   const xyz=(x,y,z)=>{
     const rx=x*cos(angle)-y*sin(angle),ry=y*cos(angle)+x*sin(angle);
     const m=rx*cos(tilt)+z*sin(tilt),n=ry*cos(.33*sin(2*tilt))+(z*cos(tilt)-rx*sin(tilt))*sin(.33*sin(2*tilt));
     let d=z*cos(tilt)-rx*sin(tilt),fo=1/(1-d/(368*ma));
     return [cx+m*fo,originY+n*fo*(1-.48*smooth(.52,.96,p)),d]
   };
   const radial=(a,r,z,base=0)=>{let ro=opening*radius;return xyz(radius*r*cos(a)+ro*2.64*cos(base),radius*r*sin(a)+ro*.61*sin(base),z*depth)};
   let polys=[],peaks=[];
   c.save();
   const fade=.99-.99*smooth(.72,.97,p);c.globalAlpha=fade;
   aura(c,cx,originY+h*.332,ma*75,'#5c17c447',.125);
   aura(c,cx,originY,ma*84,'#9c56fb5f');
   for(let j=0;j<8;j++){
     const a=tau*j/8,span=pi/8,D=(a2,r,z)=>radial(a+a2,r,z,a);
     const A=D(0,1,0),B=D(span,.68,0),C=D(span,.46,.15),D0=D(0,.23,.5),E=D(-span,.46,.15),F=D(-span,.68,0),H=D(0,.635,1),K=D(0,.99,-.56);
     const a1=D(span,.68,-.58),a2=D(-span,.68,-.58),L=D(0,.23,-.48),in1=D(span,.46,-.48),in2=D(-span,.46,-.48);
     const faces=[[A,K,a1,B],[F,a2,K,A],[C,D0,L,in1],[D0,E,in2,L],[B,C,in1,a1],[E,F,a2,in2],[A,B,H],[B,C,H],[C,D0,H],[D0,E,H],[E,F,H],[F,A,H]];
     faces.forEach((v,n)=>{let z=v.reduce((s,p)=>s+p[2],0)/v.length;polys.push({v,n,z,j})});peaks.push(H)
   }
   polys.sort((a,b)=>a.z-b.z);
   polys.forEach(({v,n,j})=>{
     let a=angle+j*pi*.25+(n%6-2.5)*.51,tone=sin(a*2.3+t*.39+opening),bright=pow(.5+.5*cos(a*3.1-t*.52),4);
     const side=n<6,hue=262+13*tone;
     const lum=side?29+7*tone:51+tone*16+bright*19;
     let col=l=>'hsl('+hue+',92%,'+Math.max(12,Math.min(99,l))+'%)';
     const color=grad(c,v[0][0],v[0][1],v[2][0],v[2][1],[col(lum-14),col(lum+18),col(lum+4),col(lum+bright*20+13)]);
     line(c,v,color,1,true);line(c,v.concat([v[0]]),side?'#2c056a72':'#fff9ffb2',.54);
   });
   for(let j=0;j<8;j++){
     const k=peaks[j],a=pow(sat(.5+.5*cos(j*3.3+t*2.1+p*5)),4);
     flare(c,k[0],k[1],(2+8*a)*ma,'#cfb9ff',.4+j)
   }
   c.restore();c.restore()
 }
 function reel(c,w,h,t,p,film){
   const s=w<640?w/390:Math.min(1.54,w/700),unit=Math.min(1.42,s);
   c.save();c.clearRect(0,0,w,h);
   const g=grad(c,0,0,0,h,[[0,'#f6f4fa'],[.15,'#eae4f5'],[.38,'#b790ff'],[.52,'#7529b5'],[.69,'#260648'],[.88,'#070111'],[1,'#000000']]);
   c.fillStyle=g;c.fillRect(0,0,w,h);
   const fh=Math.min(h*.587,97*unit), fwidth=fh*1.415;
   const shift=(p*3.64+.012*sin(.39*t)+.08)*fwidth;
   const yAt=x=>{
     let d=(x/w-.5),y1=sin((d*1.23+p*.70)*pi+.42+t*.048),y2=sin(d*4.6+1.15+2*p);
     return h*(.5+.086*y1+.041*y2+(.43-p)*d*.128)
   };
   const depthAt=x=>.90+.105*cos((x/w-.46)*4.12+p*3.22+.8);
   const up=x=>yAt(x)-fh*depthAt(x)*.5;
   const down=x=>yAt(x)+fh*depthAt(x)*.5;
   const outline=(fn,offset=0,cnt=70)=>Array.from({length:cnt+1},(_,j)=>[j*w/cnt,fn(j*w/cnt)+offset]);
   const band=outline(up).concat(outline(down).reverse());
   for(let i=0;i<4;i++){
     line(c,outline(up,-3-i*4),['#d496ff','#822aee80','#9d55ff45','#af7bff2d'][i],1.2);
     line(c,outline(down,4+i*3),['#e0a3fe','#a837f8a0','#6d1fd082','#de7cfa3b'][i],.8)
   }
   line(c,band,'#0e0816',1,true);
   if(film&&film.width){
     let sw=film.width*.5,sh=film.height*.5;
     const count=Math.ceil(w/fwidth)+1, density=c.getTransform().a;
     for(let j=0;j<=count;j++){
       let i=Math.floor(shift/fwidth)+j,ox=i*fwidth-shift,idx=(i+1)%4;
       const sx=(idx%2)*sw,sy=Math.floor(idx/2)*sh;
       const fw=fwidth-4*unit,step=Math.min(2.4,Math.max(1,Math.round(1.5*unit*density))/density);
       for(let dx=0;dx<fw;dx+=step){
         let x=Math.round((ox+dx)*density)/density;if(x<-step||x>w+2)continue;
         let ww=Math.min(fw-dx,step),mid=x+ww/2,m=fh*depthAt(mid);
         const dstW=ww,edge=m*.116,srcW=sw*ww/fw;
         c.drawImage(film,sx+dx*sw/fw,sy,srcW,sh,x,yAt(mid)-m*.5+edge,dstW,m-2*edge);
       }
       c.fillStyle='#f5ce9e';
       for(let n=0;n<13;n++){
         const px=ox+fwidth*(n+.1)/13,hw=fwidth*.039,hh=fh*.052;
         let yy=fh*depthAt(px)*.438;
         if(px>=-hw&&px<w){c.fillRect(px,yAt(px)-yy-hh/2,hw,hh);c.fillRect(px,yAt(px)+yy-hh/2,hw,hh)}
       }
     }
   }
   c.save();c.beginPath();band.forEach(([x,y],n)=>n?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.clip();
   const start=frac(p+.73+t*.03)*w*1.7-w*.3;
   const shine=grad(c,start-.28*w,0,start+.25*w,h*.25,['#ffffff00','#eadbff00','#f5e5ff5a','#f5ebff00','#ffffff00']);
   c.fillStyle=shine;c.fillRect(0,0,w,h);
   c.fillStyle=grad(c,0,0,w,0,['#32032b50','#00000000','#00000000','#1a063c35']);c.fillRect(0,0,w,h);c.restore();
   line(c,outline(up),'#e6b4ff',1.45);line(c,outline(down),'#d991ff',1.1);
   for(let n=0;n<2;n++){
     const x=w*frac(.9+(.4*n)-p*.85+t*.022);
     flare(c,x,n?up(x):down(x),n?10:7,'#fde4ac',.05)
   }
   c.restore()
 }
 return {sky,ornament,reel,grad,sat,smooth,lerp}
}

