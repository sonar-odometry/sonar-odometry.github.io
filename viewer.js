"use strict";
const $=id=>document.getElementById(id);
const film=$("film"),start=$("startFilm"),chapters=[...document.querySelectorAll("[data-time]")];
film.controls=false;start.hidden=false;
let movieBlob, ranges, seekId=0;
async function watch(at){
  const id=++seekId;
  start.hidden=true;film.controls=true;
  if(at>0 && /^https?:$/.test(location.protocol) && !film.src.startsWith("blob:")){
    try {
      if(!ranges) ranges=fetch(film.src,{method:"HEAD"}).then(r=>r.headers.get("accept-ranges")==="bytes");
      if(!await ranges){
        if(!movieBlob) movieBlob=fetch(film.src).then(r=>{if(!r.ok)throw new Error(r.status);return r.blob()}).then(b=>URL.createObjectURL(b));
        const url=await movieBlob;
        if(id!==seekId)return;
        if(film.src!==url)film.src=url;
      }
    }catch{movieBlob=null;}
  }
  if(id!==seekId)return;
  const jump=()=>{ if(id===seekId && at!=null)film.currentTime=at; };
  if(film.readyState>=1)jump();
  else film.addEventListener("loadedmetadata",jump,{once:true});
  try{await film.play()}catch{film.controls=true}
}
start.onclick=()=>watch(0);
chapters.forEach(b=>b.onclick=()=>watch(Number(b.dataset.time)));
film.ontimeupdate=()=>{let now=chapters.filter(b=>+b.dataset.time<=film.currentTime).pop();chapters.forEach(b=>b.classList.toggle('active',now===b))};
film.onended=()=>{film.controls=false;start.hidden=false};
film.onplay=()=>{start.hidden=true;film.controls=true;stop()};
const figures=[
 ["framework","System overview","Overview of AcousticRayOdom. The illustrated robot represents the inference configuration. Four time-stamped sonar views provide local motion evidence on a 16 × 12 range–bearing grid with 192 voting cells. An offline pose graph integrates bidirectional motion estimates and optional gyroscope measurements. Dashed arrows denote training-only signals. Above-water LiDAR and inertial measurements provide offline reference poses for supervision and evaluation. Neither inference mode requires LiDAR. The experimental platform is shown in Fig. 3."],
 ["rays","Ray consensus","Controlled Dynamic model on held-out Seq. 202305. (a) Log-scaled echo. (b) Weights on the 192-cell grid. (c) Origin votes from the 136 valid cells, their weighted mean, and the refined translation. (d) Predicted acoustic endpoints accumulated using reference poses for visualization, colored by log echo intensity."],
 ["platform","Robot and field sites","(a) Platform with a submerged forward-looking sonar and a mast-mounted above-water LiDAR. (b)–(c) Daytime views and nighttime trials in Pool 1 (top) and Pool 2 (bottom). (d) LiDAR returns and example reference trajectories at the same scale."],
 ["reference","Temporal calibration","Temporal calibration and reference trajectory reconstruction in Pool 1. (a) The yaw increments align at a +210 ms offset. (b) Pool-wall registration error by recording. (c) Online and offline trajectories at a turn in Seq. 204703."],
 ["tracks","Position and heading","Raw trajectories on held-out segments of the full-model benchmark. (a)–(h) Planar paths in metres with equal axis scaling within each panel. Each trajectory is expressed relative to its first pose, and circles mark the common initial pose. Panel (f) uses the first segment of Seq. 202659. (i),(j) Absolute position and wrapped heading errors versus cumulative reference distance on the two Fold 0 test recordings, sharing a distance axis within each recording (vertical scales differ)."],
 ["robustness","Sonar robustness","Mean ATE of the controlled models. (a) Clean data and five noise and ping-loss conditions. (b) Reduced acoustic range. The dashed line gives the ATE of online above-water LiDAR odometry on the original recordings."],
 ["transfer","Zero-shot transfer","Zero-shot odometry in Pool 2. (a)–(c) For visualization, independently estimated trajectories are placed at the reference start pose, and the gray LiDAR contours provide spatial context only. Learned methods use frozen Fold 0 checkpoints. (d) Raw ATE on all five recordings, averaged over the five frozen checkpoints for each learned method."]
];
const choices=figures.map(([file,title,caption],i)=>{
 let b=document.createElement('button');b.innerHTML='<span>0'+(i+1)+'</span>'+title;b.type='button';$('gallery').append(b);
 b.onclick=()=>{
  choices.forEach(k=>k.setAttribute('aria-pressed',String(k===b)));
  $('figure').src='assets/'+file+'.webp?v=5e1c6334d6';$('figure').alt=title;
  $('figtitle').textContent='Fig. '+(i+1)+' · '+title;$('figtext').textContent=caption;
  $('caption').textContent=caption;$('zoomTitle').textContent=$('figtitle').textContent
 };
 return b;
});
choices[0].click();
$('enlarge').onclick=()=>{$('zoom').src=$('figure').src;$('zoom').alt=$('figure').alt;$('lightbox').showModal();$('zoom').classList.remove('actual');$('actual').textContent='Zoom in'};
$('actual').onclick=()=>{$('actual').textContent=$('zoom').classList.toggle('actual')?'Fit image':'Zoom in'};
$('close').onclick=()=>$('lightbox').close();
$('lightbox').onclick=e=>{if(e.target===$('lightbox'))$('lightbox').close()};
const methods=[
 ["Ref","Ground truth","#1a3043",""],
 ["Four","Sonar (Ours)","#008273",""],
 ["Gyro","Sonar + gyro (Ours)","#4f5ddb","9 3"],
 ["Odom","Online LiDAR","#c45322","6 4"],
 ["M2","Siamese CorrPyramid","#a14196","3 3"],
 ["Direct","DISO-adapted","#147eb1","9 5 2 5"],
 ["Chain","Stride-1 chain","#7b7256","2 4"]
];
const element=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text});


const visible=new Set(["Ref","Gyro","Odom","M2","Direct"]);
const cells={};
for(const [id,title,color,dash] of methods){
  const tr=element("tr",""), first=element("td",""), label=element("label","");
  const box=document.createElement("input"); box.type="checkbox"; box.checked=visible.has(id);
  const sw=element("span","");sw.className="legendLine";sw.style.borderColor=color;if(dash)sw.style.borderTopStyle="dashed";
  label.append(box,sw,document.createTextNode(title)); first.append(label);
  const p=element("td",""), h=element("td","");tr.append(first,p,h);$("errors").append(tr);cells[id]=[p,h];
  box.onchange=()=>{if(box.checked) visible.add(id);else visible.delete(id);fitPlot();draw();};
}
let run,frame=0,animation=0,scale,x0,y0;
const sx=x=>52+(x-x0)*scale, sy=y=>343-(y-y0)*scale;
function svgNode(tag,attrs,value){
  const el=document.createElementNS("http://www.w3.org/2000/svg",tag);
  for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);
  if(value!==undefined)el.textContent=value;
  $("plot").append(el);
}
function draw(){
  const plot=$("plot");plot.replaceChildren(); const ref=run.tracks.Ref[frame];
  const right=619,bottom=343,top=24,left=52;
  svgNode("rect",{x:left,y:top,width:right-left,height:bottom-top,fill:"#f5f9f8"});
  const gridText={"font-size":15,fill:"#536a70","text-anchor":"middle"};
  const step=scale>74?0.5:scale>35?1:2;
  for(let x=Math.ceil(x0/step)*step;sx(x)<=right;x+=step){
    svgNode("line",{x1:sx(x),y1:top,x2:sx(x),y2:bottom,stroke:"#d6e3e1"});
    svgNode("text",{...gridText,x:sx(x),y:361},String(x));
  }
  for(let y=Math.ceil(y0/step)*step;sy(y)>=top;y+=step){
    svgNode("line",{x1:left,y1:sy(y),x2:right,y2:sy(y),stroke:"#d6e3e1"});
    svgNode("text",{...gridText,x:35,y:sy(y)+4},String(y));
  }
  svgNode("text",{...gridText,x:335,y:383},"x (m)");
  svgNode("text",{...gridText,transform:"translate(13,184) rotate(-90)"},"y (m)");
  for(const [id,,color,dash] of methods){
    const a=run.tracks[id],p=a[frame],err=Math.hypot(p[0]-ref[0],p[1]-ref[1]),yaw=p[2]-ref[2];
    cells[id][0].textContent=id==="Ref"?"GT":err.toFixed(3)+" m";
    cells[id][1].textContent=id==="Ref"?"GT":Math.abs(Math.atan2(Math.sin(yaw),Math.cos(yaw))*180/Math.PI).toFixed(1)+"°";
    if(!visible.has(id))continue;
    const points=a.slice(0,frame+1).map(v=>sx(v[0]).toFixed(2)+","+sy(v[1]).toFixed(2)).join(" ");
    svgNode("polyline",{points,fill:"none",stroke:color,"stroke-width":id==="Ref"?3.4:2.25,"stroke-dasharray":dash,"stroke-linejoin":"round"});
    svgNode("circle",{cx:sx(p[0]),cy:sy(p[1]),r:3.6,fill:color,stroke:"white","stroke-width":1});
  }
  $("stamp").textContent=run.t[frame].toFixed(1)+" s elapsed · "+run.d[frame].toFixed(2)+" m travelled";
  $("counter").textContent=(frame+1)+" / "+run.t.length;
  $("frame").value=frame;$("frame").setAttribute("aria-valuetext","Frame "+(frame+1)+" of "+run.t.length);
}
function stop(){cancelAnimationFrame(animation);animation=0;$("play").textContent="Play";}
function loadRun(i){
  stop();run=recordings[i];frame=run.t.length-1;
  $("frame").max=frame;$("fold").textContent="Fold "+run.fold+" · Raw estimates";fitPlot();draw();
}
function fitPlot(){
  const pts=Object.entries(run.tracks).filter(([k])=>visible.has(k)||k==="Ref").flatMap(([k,v])=>v),xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);
  const l=Math.min(...xs),r=Math.max(...xs),b=Math.min(...ys),t=Math.max(...ys);
  scale=Math.min(567/(r-l+.5),319/(t-b+.5)); x0=(r+l)/2-567/(2*scale); y0=(b+t)/2-319/(2*scale);

}
recordings.forEach((s,i)=>$("recording").add(new Option(s.id,i)));
$("recording").onchange=e=>loadRun(Number(e.target.value));
$("frame").oninput=e=>{stop();frame=Number(e.target.value);draw();};
$("play").onclick=()=>{
  if(animation){stop();return;} if(frame===run.t.length-1)frame=0;draw();
  film.pause();const start=performance.now(),offset=run.t[frame],rate=Number($("speed").value);$("play").textContent="Pause";
  const tick=now=>{const target=offset+(now-start)*rate/1000;let next=frame;
    while(next+1<run.t.length && run.t[next+1]<=target)next++;
    if(next!==frame){frame=next;draw();}
    if(frame===run.t.length-1){stop();return;}animation=requestAnimationFrame(tick);
  };animation=requestAnimationFrame(tick);
};
loadRun(0);


$("speed").onchange=()=>{if(animation){stop();$("play").click()}};
const zhCues=[[0.31, 4.51, "水体浑浊时，机器人如何追踪自身运动？"], [4.89, 9.68, "当相机已经看不清池壁时，声呐仍能探测到它。"], [10, 17.42, "AcousticRayOdom 根据回波的变化，估计机器人移过的距离和转过的角度。"], [18.17, 22.78, "这是第一个实验水池，池中有三座喷泉和一根斜柱。"], [22.94, 27.65, "点云展示了机器人行驶区域周围的弧形池壁。"], [28.2, 32.54, "接下来以三倍速回放一段测试记录。"], [32.72, 36.49, "金色曲线是陀螺仪辅助的估计轨迹。"], [36.73, 38.9, "白色曲线是真值。"], [39.28, 43.89, "橙色曲线是采集期间激光雷达系统在线估计的轨迹。"], [44.14, 48.86, "在这段记录中，金色轨迹的整体误差最小。"], [49.53, 53.95, "网络每次比较四帧声呐图像。"], [54.23, 58.52, "训练时，帧与帧之间的时间间隔随机变化。"], [58.79, 63.36, "模型沿方位角方向比较回波，从而识别转动。"], [63.56, 68.02, "模型还在俯视图中匹配回波，估计平移。"], [68.56, 73.84, "在每一帧中，192 条射线参与运动估计。"], [74.23, 79.06, "每条射线分别预测新的原点、方向和置信度。"], [79.21, 82.93, "置信度越高，该条射线在投票中的权重就越大。"], [83.16, 86.98, "综合所有投票，得到一组平移和旋转估计。"], [87.55, 92.03, "重叠的时间窗口把间隔不同的声呐帧连接起来。"], [92.9, 96.3, "网络沿正序和逆序分别估计这些帧间关系。"], [97.26, 100.68, "离线位姿图对整条轨迹进行联合优化。"], [100.9, 103.98, "还可以加入陀螺仪观测来约束航向。"], [104.5, 108.78, "射线投票机制带来了多大提升？"], [109.13, 114.2, "实验在相同条件下训练了 60 个模型，单独比较投票机制的作用。"], [114.47, 119.6, "相较于均匀加权，学习射线权重使平均误差从 35 厘米降至 32 厘米。"], [119.85, 123.03, "声呐丢帧时，这一优势依然存在。"], [123.56, 127.82, "最后一组测试在第二个水池中完成。"], [127.97, 132.57, "同一批模型直接用于五段新记录，未重新训练。"], [132.77, 137.38, "右侧每帧声呐图像都与左侧相同时刻的机器人位姿对应。"], [137.58, 142.94, "白色真值轨迹由激光扫描和惯性测量数据离线处理得到。"], [143.12, 149.45, "在新水池中，仅使用声呐时的平均轨迹误差略低于 24 厘米。"], [149.72, 154.72, "四个画面展示同一时刻、同一视角下的轨迹。"], [154.93, 159.39, "加入陀螺仪后，平均误差降至约 23 厘米。"]];
function showTranslation(){
 const output=$('translation');
 if(output.hidden)return;
 const position=film.currentTime;
 const row=zhCues.find(([a,b])=>position>=a&&position<b);
 output.textContent=row ? row[2] : position<.31?'水下声呐里程计 · AcousticRayOdom':'';
}
$('zh').onclick=()=>{
 const output=$('translation');
 output.hidden=!output.hidden;
 $('zh').setAttribute('aria-pressed',String(!output.hidden));
 $('zh').textContent=output.hidden?'中文字幕':'关闭中文字幕';
 showTranslation();
};
for(const type of ['timeupdate','seeking','seeked','loadedmetadata'])film.addEventListener(type,showTranslation);
