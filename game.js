$(function () {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const W = canvas.width, H = canvas.height;
  const keys = {};
  let state = "home", animationId = null, lastTime = 0;
  let speed = 0, score = 0, distance = 0, lap = 1, level = 1;
  let roadOffset = 0, spawnTimer = 0, coinTimer = 0, soundOn = true;
  let opponents = [], coins = [], particles = [];
  const player = { x: W/2, y: H-115, w: 48, h: 78, color: "#ef4b4b" };
  const road = { left: 205, right: 695, width: 490 };

  const bestSaved = Number(localStorage.getItem("turboBest") || 0);
  $("#bestScore").text(bestSaved);

  function roundedRect(x,y,w,h,r,color){
    ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();
  }
  function drawKart(x,y,w,h,color,isPlayer=false){
    // Kart body
    roundedRect(x-w*.43,y-h*.40,w*.86,h*.80,10,"#111827");
    roundedRect(x-w*.34,y-h*.43,w*.68,h*.78,9,color);
    roundedRect(x-w*.25,y-h*.30,w*.5,h*.22,5,"#aee8ff");
    roundedRect(x-w*.26,y+h*.12,w*.52,h*.19,5,"#26364b");
    // Wheels
    roundedRect(x-w*.49,y-h*.24,w*.16,h*.30,4,"#10131b");
    roundedRect(x+w*.33,y-h*.24,w*.16,h*.30,4,"#10131b");
    roundedRect(x-w*.49,y+h*.13,w*.16,h*.30,4,"#10131b");
    roundedRect(x+w*.33,y+h*.13,w*.16,h*.30,4,"#10131b");
    // Driver helmet
    ctx.fillStyle=isPlayer?"#ffd65a":"#f2c6a0";
    ctx.beginPath();ctx.arc(x,y-h*.13,13,0,Math.PI*2);ctx.fill();
    ctx.fillStyle=isPlayer?"#e53d42":"#344b79";
    ctx.beginPath();ctx.arc(x,y-h*.17,14,Math.PI,Math.PI*2);ctx.fill();
    ctx.fillRect(x-13,y-h*.17,26,5);
    if(isPlayer){ctx.fillStyle="#fff";ctx.fillRect(x-8,y-h*.14,4,3);ctx.fillRect(x+4,y-h*.14,4,3);}
  }
  function drawCoin(c){
    ctx.save();ctx.translate(c.x,c.y);
    ctx.fillStyle="#ffd84a";ctx.beginPath();ctx.ellipse(0,0,9,13,0,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle="#fff1a6";ctx.lineWidth=2;ctx.stroke();
    ctx.fillStyle="#a76a12";ctx.font="bold 13px Arial";ctx.textAlign="center";ctx.fillText("$",0,5);
    ctx.restore();
  }
  function drawWorld(dt){
    // Grass
    ctx.fillStyle="#4caa59";ctx.fillRect(0,0,W,H);
    for(let i=0;i<22;i++){
      let y=((i*83+roadOffset*.55)% (H+90))-40;
      ctx.fillStyle=i%2?"#41994e":"#58b563";
      ctx.fillRect(0,y,road.left-10,25);ctx.fillRect(road.right+10,y,W-road.right,25);
    }
    // Decorative trees and clouds
    for(let i=0;i<8;i++){
      let y=((i*100+roadOffset*.35)%(H+100))-50;
      drawTree(75+(i%2)*35,y);drawTree(790-(i%2)*35,y+30);
    }
    // Road and shoulders
    ctx.fillStyle="#e7e3d5";ctx.fillRect(road.left-14,0,road.width+28,H);
    ctx.fillStyle="#454b57";ctx.fillRect(road.left,0,road.width,H);
    // Road edge dashes
    ctx.strokeStyle="#f8f2d7";ctx.lineWidth=5;ctx.setLineDash([24,22]);
    ctx.lineDashOffset=-roadOffset;ctx.beginPath();ctx.moveTo(road.left+8,0);ctx.lineTo(road.left+8,H);ctx.moveTo(road.right-8,0);ctx.lineTo(road.right-8,H);ctx.stroke();ctx.setLineDash([]);
    // Center lane markers
    ctx.strokeStyle="#ffffffaa";ctx.lineWidth=6;ctx.setLineDash([48,38]);ctx.lineDashOffset=-roadOffset;
    ctx.beginPath();ctx.moveTo(W/2,0);ctx.lineTo(W/2,H);ctx.stroke();ctx.setLineDash([]);
    // Track-side blocks
    for(let i=0;i<16;i++){
      let y=((i*52+roadOffset)%(H+55))-30;
      ctx.fillStyle=i%2?"#f7f4e9":"#e74c4c";
      ctx.fillRect(road.left-15,y,12,27);ctx.fillRect(road.right+3,y,12,27);
    }
  }
  function drawTree(x,y){
    ctx.fillStyle="#70472c";ctx.fillRect(x-5,y+8,10,24);
    ctx.fillStyle="#1e713d";ctx.beginPath();ctx.arc(x,y,20,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#329b50";ctx.beginPath();ctx.arc(x-8,y-7,12,0,Math.PI*2);ctx.fill();
  }
  function resetGame(){
    speed=0;score=0;distance=0;lap=1;level=1;roadOffset=0;spawnTimer=0;coinTimer=0;
    opponents=[];coins=[];particles=[];player.x=W/2;player.y=H-115;
    updateHud();
  }
  function updateHud(){
    $("#speed").text(Math.round(speed*0.55));
    $("#score").text(score);
    $("#lap").html(lap+' <em>/ 3</em>');
    $("#level").text(level);
  }
  function spawnOpponent(){
    const lanes=[road.left+95,road.left+220,road.left+350,road.left+395];
    const colors=["#49a8ef","#a76ae8","#f4a33a","#54c58b"];
    opponents.push({x:lanes[Math.floor(Math.random()*lanes.length)],y:-100,w:46,h:76,color:colors[Math.floor(Math.random()*colors.length)],passed:false});
  }
  function spawnCoin(){
    coins.push({x:road.left+55+Math.random()*(road.width-110),y:-30});
  }
  function hit(a,b){
    return Math.abs(a.x-b.x)<(a.w+b.w)*.39 && Math.abs(a.y-b.y)<(a.h+b.h)*.39;
  }
  function burst(x,y){
    for(let i=0;i<15;i++)particles.push({x,y,vx:(Math.random()-.5)*5,vy:(Math.random()-.5)*5,life:35});
  }
  function update(dt){
    if(state!=="playing")return;
    const frame=dt/16.67;
    if(keys.ArrowUp||keys.w)speed=Math.min(12,speed+.13*frame);else speed=Math.max(3.2,speed-.025*frame);
    if(keys.ArrowDown||keys.s)speed=Math.max(1.5,speed-.20*frame);
    const steer=5.2*frame*(speed/8);
    if(keys.ArrowLeft||keys.a)player.x-=steer;
    if(keys.ArrowRight||keys.d)player.x+=steer;
    player.x=Math.max(road.left+38,Math.min(road.right-38,player.x));
    roadOffset=(roadOffset+speed*frame*1.7)%1000;
    distance+=speed*frame;
    if(distance>1800*lap){lap++;if(lap>3){finish(true);return;}}
    level=Math.min(5,1+Math.floor(score/500));
    spawnTimer+=dt;coinTimer+=dt;
    if(spawnTimer>Math.max(420,1150-level*130)){spawnOpponent();spawnTimer=0;}
    if(coinTimer>850){spawnCoin();coinTimer=0;}
    opponents.forEach(o=>{o.y+=(speed+2+level*.45)*frame;if(!o.passed&&o.y>player.y){o.passed=true;score+=50;}});
    coins.forEach(c=>c.y+=(speed+1)*frame);
    opponents=opponents.filter(o=>o.y<H+100);
    coins=coins.filter(c=>c.y<H+40);
    for(let i=opponents.length-1;i>=0;i--){
      if(hit(player,opponents[i])){burst(player.x,player.y);finish(false);return;}
    }
    for(let i=coins.length-1;i>=0;i--){
      if(hit(player,{...coins[i],w:22,h:28})){score+=100;burst(coins[i].x,coins[i].y);coins.splice(i,1);}
    }
    particles.forEach(p=>{p.x+=p.vx;p.y+=p.vy;p.life--;});
    particles=particles.filter(p=>p.life>0);
    score+=Math.floor(speed*frame*.15);
    updateHud();
  }
  function render(){
    drawWorld();
    coins.forEach(drawCoin);
    opponents.forEach(o=>drawKart(o.x,o.y,o.w,o.h,o.color));
    drawKart(player.x,player.y,player.w,player.h,player.color,true);
    particles.forEach(p=>{ctx.globalAlpha=p.life/35;ctx.fillStyle="#ffe16a";ctx.fillRect(p.x,p.y,5,5);ctx.globalAlpha=1;});
    // Subtle vignette
    const grad=ctx.createRadialGradient(W/2,H/2,120,W/2,H/2,560);
    grad.addColorStop(0,"#00000000");grad.addColorStop(1,"#07132635");ctx.fillStyle=grad;ctx.fillRect(0,0,W,H);
  }
  function loop(t){
    const dt=Math.min(40,t-(lastTime||t));lastTime=t;
    update(dt);render();
    if(state==="playing")animationId=requestAnimationFrame(loop);
  }
  function startCountdown(){
    resetGame();state="countdown";$("#homeScreen,#endScreen").addClass("hidden");$("#countdownScreen").removeClass("hidden");$("#pauseBtn").prop("disabled",true);
    let n=3;$("#countNumber").text(n);
    const timer=setInterval(()=>{
      n--;
      if(n>0)$("#countNumber").text(n);
      else{clearInterval(timer);$("#countdownScreen").addClass("hidden");state="playing";$("#pauseBtn").prop("disabled",false);lastTime=0;cancelAnimationFrame(animationId);animationId=requestAnimationFrame(loop);}
    },750);
  }
  function finish(won){
    state="ended";$("#pauseBtn").prop("disabled",true);
    const best=Number(localStorage.getItem("turboBest")||0);
    if(score>best){localStorage.setItem("turboBest",score);$("#bestScore").text(score);}
    $("#endEyebrow").text(won?"🏆 CHAMPION":"RACE OVER");
    $("#endTitle").text(won?"KINGDOM CUP WINNER!":"CRASH LANDING!");
    $("#endMessage").text((won?"You conquered all 3 laps! ":"Your score: ")+score+" points");
    $("#endScreen").removeClass("hidden");
  }
  function togglePause(){
    if(state==="playing"){state="paused";$("#pauseBtn").text("▶ RESUME");}
    else if(state==="paused"){state="playing";$("#pauseBtn").text("Ⅱ PAUSE");lastTime=0;animationId=requestAnimationFrame(loop);}
  }

  $(document).on("keydown",e=>{
    if(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight"," "].includes(e.key))e.preventDefault();
    keys[e.key]=true;
    if(e.key==="Escape")togglePause();
  }).on("keyup",e=>keys[e.key]=false);
  $("#startBtn,#restartBtn").on("click",startCountdown);
  $("#pauseBtn").on("click",togglePause);
  $("#soundBtn").on("click",function(){soundOn=!soundOn;$(this).text(soundOn?"🔊 SOUND ON":"🔇 SOUND OFF");});
  // Touch buttons / mobile swipe steering
  let touchX=null;
  $("#gameCanvas").on("touchstart",e=>{touchX=e.originalEvent.touches[0].clientX;});
  $("#gameCanvas").on("touchmove",e=>{
    if(touchX===null)return;
    const x=e.originalEvent.touches[0].clientX;
    const rect=canvas.getBoundingClientRect();
    player.x+=(x-touchX)*(W/rect.width);
    player.x=Math.max(road.left+38,Math.min(road.right-38,player.x));
    touchX=x;
  });
  $("#gameCanvas").on("touchend",()=>touchX=null);
  render();
});