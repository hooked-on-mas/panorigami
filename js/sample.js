export function makeSample(){
  const sheet=document.createElement("canvas"), W=sheet.width=3072,H=sheet.height=1536;
  const g=sheet.getContext("2d"), pi=Math.PI, tau=2*pi, sea=762;
  let seed=287581;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const mix=(a,b,t)=>a+(b-a)*t, sn=(x,k)=>Math.sin(tau*x*k/W);
  function ramp(y,h,colors) {
    const grad=g.createLinearGradient(0,y,0,h);
    colors.forEach(([p,c])=>grad.addColorStop(p,c));
    return grad;
  }
  function poly(a,c) {
    g.fillStyle=c;g.beginPath();g.moveTo(...a[0]);
    for(let i=1;i<a.length;i++)g.lineTo(...a[i]);
    g.closePath();g.fill();
  }
  function oval(x,y,w,h,c) {
    g.fillStyle=c;g.beginPath();g.ellipse(x,y,w,h,0,0,tau);g.fill();
  }
  function line(x,y,w,h,c) {
    g.fillStyle=c;g.fillRect(x,y,w,h);
  }
  function waterline(x,y,w,h,c) {
    poly([[x-w,y],[x-w*.47,y-h*.5],[x+w*.2,y-h*.42],[x+w,y],[x+w*.38,y+h*.5],[x-w*.67,y+h*.31]],c);
  }
  function periodic(x,r,fun){
    fun(x);
    if(x-r<0)fun(x+W);
    if(x+r>W)fun(x-W);
  }
  // Continuous atmospheric bands, with flat ink at the two poles.
  line(0,0,W,sea,ramp(0,sea,[[0,"#124063"],[.14,"#124063"],[.43,"#397ca6"],[.65,"#8cbec8"],[.845,"#ffebbc"],[1,"#f4ac68"]]));
  const sunx=1642,suny=490;
  oval(sunx,suny,85,72,ramp(suny-72,suny+72,[[0,"#e64d2b"],[1,"#f38042"]]));
  function cloud(x,y,w,h,col) {
    const p=[[x-w,y],[x-w*.83,y-h*.05]];
    for(let i=0;i<=30;i++) {
      const t=i/30;
      p.push([x+w*(t*1.58-.82),y-h*Math.sin(t*pi)*(.66+.25*Math.sin(t*15)+rand()*.095)]);
    }
    p.push([x+w,y],[x+w*.46,y+h*.09],[x+w*.28,y+h*.17],[x-w*.73,y+h*.08]);
    poly(p,col);
    waterline(x+w*.56,y+h*.34,w*.5,2,col);
    waterline(x-w*.46,y+h*.6,w*.36,2,col);
  }
  for(const [x,y,w,h] of [[142,410,118,23],[494,516,207,33],[876,335,171,15],[1140,465,180,19],[1272,550,171,26],[1780,507,112,12],[1940,396,210,32],[2150,475,169,20],[2474,323,124,13],[2722,421,186,30],[2960,582,94,11]])
    cloud(x,y,w,h,"rgba(255,245,210,.82)");
  for(let j=0;j<93;j++){
    let x=rand()*W, y=520+rand()*155,w=20+rand()*102,h=.8+rand()*2;
    periodic(x,w,a=>waterline(a,y,w,h,"#fff5d29e"));
  }
  function birds(x,y,z,count){
    for(let i=0;i<count;i++){
      let a=x+z*(i*31+rand()*7),b=y+z*(rand()*36-i*9),k=(.56+rand()*.65)*z;
      g.save();g.translate(a,b);g.rotate((rand()-.5)*.6);g.scale(k,k);
      g.beginPath();g.moveTo(-14,-6);g.quadraticCurveTo(-4,-6,0,-1);g.quadraticCurveTo(4,-7,12,-8);
      g.quadraticCurveTo(4,-4,0,3);g.quadraticCurveTo(-5,-4,-14,-6);g.fillStyle="#224257";g.fill();g.restore();
    }
  }
  birds(1321,459,.86,3);birds(2575,525,1.23,4);birds(444,391,.86,3);
  function hills(y,amp,phi,ink) {
    const path=[[0,sea]];
    for(let x=0;x<=W;x+=3) {
      const f=sn(x+phi,7)*.45+sn(x+phi*2,13)*.2+sn(x,23)*.14+sn(x-phi,57)*.043+sn(x+phi,117)*.03+sn(x,317)*.016;
      path.push([x,y+amp*f]);
    }
    path.push([W,sea]);poly(path,ink);
  }
  hills(626,112,61,"#adaba2");
  hills(654,119,102,"#829aa0");
  function peak(x,y,half,n) {
    const path=[[x-half,sea]], ht=sea-y;
    const height=t=>y+ht*(1-Math.pow(1-Math.abs(t),1.88));
    for(let i=-130;i<=130;i++){
      const t=i/130,v=Math.max(0,(Math.abs(t)-.064)/.936);
      path.push([x+half*t,height(v)+(rand()-.5)*4+sn(i,140)*1.3]);
    }
    path.push([x+half,sea]);
    poly(path,ramp(y,sea,[[0,"#345476"],[.6,"#426a87"],[1,"#799ba3"]]));
    g.save();g.clip();
    poly([[x+half*.008,y],[x+half*.11,y+ht*.4],[x+half*.076,y+ht*.36],[x+half*.28,sea],[x+half,sea],[x+half,y]],"#83a5ae");
    for(let i=0;i<75;i++){
      const a=rand()*2-1,b=Math.sign(a)*Math.pow(Math.abs(a),1.55), end=.44+rand()*.61;
      poly([[x+half*a*.06,y],[x+half*b*.34,y+ht*.56],[x+half*b*.77,y+ht*end],[x+half*(b*.26+.01),y+ht*.55]],a>0?"#dae3d24d":"#1a446840");
    }
    const snow=[[x-half,y-12],[x+half,y-12]];
    for(let i=n;i>=-n;i--){
      const t=i/n;let f=.195+Math.abs(t)*.21+rand()*.086+(i%2===0?rand()*.12:0);
      snow.push([x+half*t*.335,y+ht*f]);
    }
    poly(snow,"#fff6df");g.clip();
    poly([[x-half,y],[x-half,y+ht],[x+half*.04,y+ht],[x-half*.024,y+ht*.32],[x,y]],"#c5dae0");
    for(let i=0;i<28;i++){
      const a=rand()*2-1;
      poly([[x+half*a*.068,y+rand()*21],[x+half*a*.37,y+ht*.53],[x+half*(a*.34-.05),y+ht*.52]],i%3?"#6d93b28f":"#fff7e6");
    }
    g.restore();
  }
  peak(1454,511,457,19);
  function alpine(x,y,w) {
    const l=x-w,r=x+w*1.26;
    poly([[l,sea],[x-w*.32,y+71],[x-w*.21,y+59],[x,y],[x+w*.17,y+37],[r,sea]],"#416383");
    poly([[x,y],[x+w*.17,y+37],[r,sea],[x+w*.28,sea],[x+w*.18,y+117]],"#85a2aa");
    poly([[x-w*.32,y+71],[x-w*.21,y+59],[x,y],[x+w*.17,y+37],[x+w*.49,y+101],[x+w*.24,y+66],[x+w*.32,y+116],[x+w*.09,y+64],[x+w*.14,y+100],[x,y+38],[x-w*.33,y+110],[x-w*.17,y+60]],"#fbefd1");
  }
  alpine(557,467,303);alpine(727,527,211);
  // Five eaves on a distant wooded ridge.
  cape(2441,738,329,162,"#536e75");
  for(let i=0;i<5;i++){
    const y=597-37*i,w=82-7*i;
    line(2439-w*.55,y-17,w*1.1,34,"#a44530");
    for(let j=-1;j<=1;j++)line(2439+j*w*.34-4,y-14,8,24,"#552e32");
    poly([[2439-w,y-24],[2439-w*.58,y-27],[2439,y-55],[2439+w*.58,y-27],[2439+w,y-24],[2439+w*.7,y-12],[2439-w*.7,y-12]],"#243f50");
    line(2439-w*.68,y-12,w*1.36,4,"#f58a4d");
  }
  line(2437,352,4,47,"#243f50");
  for(let j=0;j<5;j++)oval(2439,387-6*j,7-j*.75,2,"#243f50");
  for(const [x,y,w,h] of [[254,645,208,8],[781,625,201,19],[1265,655,218,10],[1666,635,132,14],[1843,646,96,6],[2560,681,218,13]])
    cloud(x,y,w,h,"#f9edcdba");
  hills(704,90,290,"#496e7b");hills(740,63,199,"#2e5867");
  // Mirrored landscape and warm path of the sunlight.
  line(0,sea,W,H-sea,ramp(sea,H,[[0,"#f8ca8a"],[.07,"#79b1ad"],[.28,"#328994"],[.65,"#14556c"],[.87,"#103a51"],[1,"#103a51"]]));
  g.save();g.globalAlpha=.32;g.translate(0,sea);g.scale(1,-.74);g.drawImage(sheet,0,0,W,sea,0,-sea,W,sea);g.restore();
  line(0,sea,W,2,"#ffe3a7");
  for(let j=0;j<2050;j++){
    let x=rand()*W,y=sea+rand()**1.54*594,w=rand()*51+3,h=.5+rand()*2.3;
    const ink=rand()<.64?"#ffe5a740":"#07334b31";
    periodic(x,w,a=>waterline(a,y,w,h,ink));
  }
  for(let j=0;j<155;j++){
    const t=rand()**1.82,k=(rand()+rand()-1)*(97-t*46);
    waterline(sunx+k,sea+t*277,rand()*32+4,1+rand()*2.8,t>.49?"#fbdf9f96":j%2?"#ffe8b1":"#f5b467");
  }
  function cape(x,y,w,h,c){
    const p=[];
    for(let i=0;i<=140;i++){
      const t=i/140;
      p.push([x+w*(2*t-1),y-Math.sin(pi*t)*h*(.8+Math.sin(11*t)*.18+Math.sin(17*t)*.04+rand()*.11)]);
    }
    poly(p,c);waterline(x,y,w*1.02,5,c);
    for(let i=0;i<17;i++)waterline(x+(rand()-.5)*w*1.76,y+rand()*22,w*.25*rand(),2,c+"98");
  }
  cape(2010,806,321,114,"#1b5160");cape(1009,816,383,103,"#295a62");cape(2916,815,128,48,"#285560");
  cape(901,854,352,123,"#164151");cape(2207,874,459,109,"#1e4850");cape(213,826,192,79,"#1d4856");
  function boat(x,y,k) {
    g.save();g.translate(x,y);g.scale(k,k);
    poly([[-36,-12],[-16,-7],[32,-8],[42,-14],[25,-1],[-21,0]],"#142f40");
    line(-4,-76,2.6,71,"#1d3642");poly([[-7,-71],[-9,-15],[-28,-16],[-26,-39]],"#f9e7bd");
    poly([[0,-70],[24,-26],[25,-15],[0,-11]],"#fff3d3");
    for(let i=0;i<7;i++)waterline(0,i*4+1,rand()*32+10,2,"#f9ebcb80");
    g.restore();
  }
  boat(1511,878,.78);boat(1590,845,.42);boat(520,840,.71);boat(582,860,.52);boat(2962,901,.76);
  function gate(x,y,k) {
    g.save();g.translate(x,y);g.scale(k,k);
    for(let i=-1;i<=1;i+=2) {
      poly([[47*i,0],[37*i,-122],[48*i,-122],[60*i,0]],"#cb3d26");
      line(i*53-7,-12,14,12,"#142e3c");line(i*53-10,-5,20,5,"#142e3c");
    }
    line(-72,-94,144,8,"#db4826");line(-6,-118,12,26,"#be4024");
    poly([[-88,-136],[-50,-130],[50,-130],[88,-136],[77,-118],[-77,-118]],"#ea5529");
    poly([[-95,-145],[-60,-139],[60,-139],[95,-145],[87,-132],[65,-129],[-65,-129],[-87,-132]],"#0d3041");
    for(let i=0;i<28;i++)waterline((i%2?1:-1)*(48+rand()*9),rand()*63,5+rand()*10,2,"#bf4d2b9c");
    g.restore();
  }
  gate(154,885,1.35);
  // Ink pines on the headlands.
  function pine(x,y,h,sgn,c) {
    g.save();g.translate(x,y);g.scale(sgn*h/100,h/100);
    poly([[-3.6,0],[1,-32],[-2,-51],[5,-80],[15,-96],[8,-79],[2,-54],[6,-31],[3.8,0]],c);
    for(let i=0;i<8;i++){
      const t=i/8, e=i%2?1:-1, yy=-36-i*7.5,a=t<.5?2:6;
      const xx=a+e*(27-t*16)*(.67+rand()*.51);
      poly([[a,yy+3],[xx,yy-6],[xx+e*4,yy-11],[xx,yy-8],[a,yy-1]],c);
      for(let j=0;j<14;j++){
        const u=rand()*2-1;
        oval(xx+u*(17-t*9),yy-7-(1-u*u)*rand()*7,rand()*6+2,rand()*3.5+1.8,c);
      }
    }
    for(let j=0;j<20;j++)oval(15+rand()*18-9,-98+rand()*4,rand()*5+2,rand()*4+2,c);
    g.restore();
  }
  for(const [x,y,w,h,c] of [[989,934,345,118,"#102f40"],[2120,991,406,145,"#0d3441"],[318,1082,219,94,"#0e3342"],[2650,956,226,86,"#0f3743"]]){
    for(let j=0;j<29;j++){
      const offset=(rand()-.5)*1.58;
      pine(x+w*offset,y-26,(.57+rand()*.73)*h*(1.84-Math.abs(offset)),j%2?-1:1,j%3?"#235057":"#34625c");
    }
    cape(x,y,w,h,c);
    for(let j=0;j<19;j++){
      const offset=(rand()-.5)*1.69;
      pine(x+w*offset,y-12,(.42+rand()*.74)*h*(1.48-Math.abs(offset)),j%2?-1:1,c);
    }
    waterline(x-13,y+2,w*1.02,2.5,"#f8d694");
    waterline(x+24,y+8,w*.85,2,"#f8d6949c");
  }
  pine(1209,923,211,1,"#102f40");pine(1817,986,229,-1,"#0d3441");
  return sheet;
}
