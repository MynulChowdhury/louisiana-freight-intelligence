'use strict';
const $=id=>document.getElementById(id),D={},names={},zones={};
const pages=['Statewide overview','Parish & MPO explorer','Multimodal network','Corridor analysis','Forecasting','Methods & validation','Data center'];
const keys=['overview','explorer','network','corridors','forecast','methods','data'];
const modes={'11':'Truck + air','2':'Rail','3':'Water','5':'Multiple modes / mail','6':'Pipeline'};
const goods={sctg0109:'01–09 Agriculture',sctg1014:'10–14 Mining',sctg1519:'15–19 Energy',sctg2033:'20–33 Chemicals, wood, metals',sctg3499:'34–99 Manufacturing & other'};
const dirs=['Inbound','Outbound','Internal','Through'],routes=['I-10','I-20','I-49','I-55','I-59','US-90','US-90B'];
const colors=['#c7e8eb','#80d0c9','#32ada4','#097b83','#104565'],net={roads:'#cc6d14',rail:'#7647a1',water:'#107bcc',port:'#00846c'};
const initial=()=>({mode:'',commodity:'',place:'',area:'Parish',dir:'',route:'I-10',year:'2022',zone:'',roads:true,rail:true,water:true,port:true});
let s=initial(),page,map,records=[],rows=[],fields=[],sortKey,asc,start,geo;
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const fmt=(v,d=2)=>v.toLocaleString('en-US',{maximumFractionDigits:d}),mt=v=>v>0&&v<10?'<0.01':fmt(v/1000);
const sum=a=>a.reduce((n,r)=>n+r[4],0);
const label=id=>names[id]||D.states[id.slice(0,2)]+' / FAF '+id;
const note=t=>'<div class="note">'+t+'</div>';
const card=(a,b,c)=>'<section><small>'+a+'</small><b>'+b+'</b><small>'+c+'</small></section>';
const panel=(a,b)=>'<section class="block"><h2>'+a+'</h2>'+b+'</section>';
const obj=a=>Object.fromEntries(a.map(x=>[x,x]));
function select(k,title,opts,all){
 return '<label>'+title+'<select id="'+k+'">'+Object.entries(all?{'':all,...opts}:opts).sort(([a],[b])=>k==='place'?String(opts[a]||'').localeCompare(opts[b]||''):0).map(([v,t])=>'<option value="'+esc(v)+'" '+(s[k]===v?'selected':'')+'>'+esc(t)+'</option>').join('')+'</select></label>';
}
function save(file,value){
 const url=URL.createObjectURL(new Blob([value],{type:file.endsWith('csv')?'text/csv':'application/geo+json'}));
 const a=document.createElement('a');a.href=url;a.download=file;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
function table(data,cols,title){
 rows=data;fields=cols;sortKey=cols.at(-1);asc=false;start=0;
 $('grid').innerHTML='<div class="row"><h2>'+title+'</h2><div class="actions"><input id="search" type="search" placeholder="Search records" aria-label="Search records"><button class="primary" id="csv">Filtered CSV ↓</button></div></div><div class="scroll"><table><thead></thead><tbody></tbody></table></div><div class="row"><small id="count"></small><div class="actions"><button id="prev">Previous</button><button id="next">Next</button></div></div>';
 $('search').oninput=()=>{start=0;draw()};$('prev').onclick=()=>{start-=25;draw()};$('next').onclick=()=>{start+=25;draw()};
 $('csv').onclick=()=>save(keys[page]+'-filtered.csv',[fields,...records.map(r=>fields.map(k=>r[k]))].map(r=>r.map(x=>'"'+String(x??'').replaceAll('"','""')+'"').join(',')).join('\r\n'));
 draw();
}
function draw(){
 const q=$('search').value.trim().toLowerCase();
 records=q?rows.filter(r=>Object.values(r).join(' ').toLowerCase().includes(q)):rows.slice();
 records.sort((a,b)=>(asc?1:-1)*(a[sortKey]<b[sortKey]?-1:a[sortKey]>b[sortKey]?1:0));
 document.querySelector('thead').innerHTML='<tr>'+fields.map(k=>'<th><button>'+esc(k.replaceAll('_',' '))+(k===sortKey?(asc?' ↑':' ↓'):' ↕')+'</button></th>').join('')+'</tr>';
 document.querySelectorAll('th button').forEach((b,i)=>b.onclick=()=>{asc=sortKey===fields[i]?!asc:true;sortKey=fields[i];start=0;draw()});
 document.querySelector('tbody').innerHTML=records.slice(start,start+25).map(r=>'<tr>'+fields.map(k=>'<td>'+esc(typeof r[k]==='number'?fmt(r[k],7):r[k])+'</td>').join('')+'</tr>').join('')||'<tr><td colspan="12">N/A · No matching records</td></tr>';
 $('count').textContent=(records.length?start+1:0)+'–'+Math.min(start+25,records.length)+' of '+fmt(records.length);
 $('prev').disabled=!start;$('next').disabled=start+25>=records.length;$('csv').disabled=!records.length;
}
function ranking(id,a,index,categories){
 const partner=index===-1, share=index===2, totals=new Map();
 for(const r of a){
   if(partner&&r[5]==='Internal')continue;
   const k=partner?(r[5]==='Inbound'?r[0]:r[1]).slice(0,2):r[index];
   totals.set(k,(totals.get(k)||0)+r[4]);
 }
 const all=sum(a);
 const pairs=[...totals].sort((a,b)=>b[1]-a[1]).slice(0,5).reverse();
 if(!pairs.length||!all){
   $(id).innerHTML='<p class="empty">'+(partner&&a.length?'No interstate movements in this selection.':'No matching tonnage.')+'</p>';return;
 }
 const short={sctg0109:'Agriculture',sctg1014:'Mining',sctg1519:'Energy',sctg2033:'Chemicals, wood, metals',sctg3499:'Manufacturing & other'};
 const data=pairs.map(([k,v])=>share?100*v/all:v/1000);
 const captions=pairs.map(([k])=>short[k]||categories[k]);
 const trace={type:'bar',orientation:'h',x:data,y:captions,customdata:pairs.map(([k,v])=>[categories[k],v,100*v/all]),
 text:data.map(v=>(v>0&&v<.01?'<0.01':fmt(v,2))+(share?'%':'')),textposition:'outside',cliponaxis:false,
 textfont:{size:12,color:'#163753'},marker:{color:share?'#167774':partner?'#427785':'#244a6a'},
 hovertemplate:'%{customdata[0]}<br>%{customdata[1]:,.5g} thousand tons<br>%{customdata[2]:.2f}% of selection<extra></extra>'};
 Plotly.newPlot(id,[trace],{margin:{l:5,r:59,t:3,b:3},bargap:.44,showlegend:false,
 font:{family:'Segoe UI, Arial',size:12,color:'#233f54'},
 xaxis:{visible:false,range:[0,Math.max(...data)||1],fixedrange:true},
 yaxis:{automargin:true,fixedrange:true,ticksuffix:'  '}},{responsive:true,displayModeBar:false});
}

const mapBox=title=>'<section><div class="row"><h2>'+title+'</h2><button id="geo">GeoJSON ↓</button></div><div id="map" class="map"></div><div class="legend" id="legend"></div></section>';
const key=(c,t)=>'<span><i style="background:'+c+'"></i>'+t+'</span>';
function base(){
 map=L.map('map',{zoomAnimation:false,fadeAnimation:false,markerZoomAnimation:false,preferCanvas:true,scrollWheelZoom:false,zoomSnap:.1,minZoom:5,maxZoom:14});
 const layer=L.geoJSON(D.parishes,{interactive:false,style:{color:'#a1b8c8',weight:.8,fillColor:'#fafcfe',fillOpacity:1}}).addTo(map);
 fit(layer);geo=[];
 $('geo').onclick=()=>save(keys[page]+'.geojson',JSON.stringify({type:'FeatureCollection',features:geo}));
}
function fit(l){if(l.getBounds().isValid())map.fitBounds(l.getBounds(),{animate:false,padding:[12,12],maxZoom:11})}
function filtered(){
 if(s.area==='MPA'||s.dir==='Through')return [];
 return D.flows.filter(r=>(!s.mode||r[2]===s.mode)&&(!s.commodity||r[3]===s.commodity)&&(!s.dir||r[5]===s.dir)&&(!s.place||r[0]===s.place||r[1]===s.place)&&(!s.zone||zones[r[0]]===s.zone||zones[r[1]]===s.zone));
}
function flowMap(a){
 base();const m=s.area==='MPA',totals={};
 for(const r of a)for(const id of new Set([r[0],r[1]]))if(names[id])totals[id]=(totals[id]||0)+r[4];
 const vals=Object.entries(totals).filter(([id])=>!s.zone||zones[id]===s.zone).map(e=>e[1]).sort((a,b)=>a-b),cuts=[1,2,3,4].map(i=>vals[Math.floor(vals.length*i/5)]);
 const fill=v=>v==null?'#f4f7fa':colors[cuts.filter(t=>v>t).length];
 const data=m?D.mpa:D.parishes;
 const layer=L.geoJSON(data,{style:f=>({fillColor:m?'#139589':s.zone&&s.zone!==f.properties.zone?'#f4f7fa':fill(totals[f.properties.GEOID]),color:'#fff',weight:1.3,fillOpacity:.92}),onEachFeature:(f,l)=>{
 const p=f.properties,id=m?p.name:p.GEOID,v=s.zone&&s.zone!==p.zone?undefined:totals[id];
 l.bindTooltip('<b>'+esc(p.name)+'</b><br>'+(m?fmt(p.AreaSquareMiles)+' mi² · '+p.DateAdopted:id+' · FAF '+p.zone+'<br>'+(v==null?'N/A':fmt(v,6)+' thousand tons')));
 l.on('click',()=>{s.place=s.place===id?'':id;if(!m&&s.zone&&s.zone!==p.zone)s.zone='';setTimeout(render,0)});
 if(s.place===id)l.setStyle({color:'#f49b35',weight:3});
 if((!s.place||s.place===id)&&(!s.zone||s.zone===p.zone))geo.push({...f,properties:{...p,...(!m?{year:2022,endpoint_thousand_tons:v??null,direction:s.dir||'All',mode:s.mode||'All',commodity:s.commodity||'All'}:{})}});
 }}).addTo(map);
 if(s.place||s.zone)fit(L.geoJSON(geo));
 const breaks=[...new Set(cuts)].filter(v=>v!==undefined);
 const scale=breaks.map((v,i)=>key(fill(v),'≤ '+fmt(v,3))).join('')+(vals.at(-1)>breaks.at(-1)?key(fill(vals.at(-1)),'> '+fmt(breaks.at(-1),3)):'');
 $('legend').innerHTML=m?key('#139589','DOTD · 2024 · Census parish backdrop'):vals.length?'<strong>Thousand tons</strong>'+scale+key('#f4f7fa','N/A')+'<small>Census 2022 · distribution by quintile</small>':'Census 2022 · No estimates';
}
function flowsView(){
 const m=s.area==='MPA',through=s.dir==='Through',a=filtered();
 const tabs='<div class="actions tabs">'+['',...dirs].map(d=>'<button data-dir="'+d+'" aria-pressed="'+(s.dir===d)+'" class="'+(s.dir===d?'on':'')+'">'+(d||'All movements')+'</button>').join('')+'</div>';
 const status=m?'DOTD metropolitan planning areas · Adopted December 2024': 'BTS experimental estimates · FAF5.6.1 · 2022';
 const stats=[['Selected tonnage',a],...dirs.slice(0,3).map(d=>[d,a.filter(r=>r[5]===d)])];
 const cards='<div class="cards">'+stats.map(([k,b])=>card(k,b.length?mt(sum(b)):'N/A',!b.length&&s.dir&&k!==s.dir&&k!=='Selected tonnage'?'Outside filter':'million tons')).join('')+'</div>';
 const plots=[['modechart','Modal share','% of selection'],['goods','Leading commodity groups','Million tons'],['partners','Top trading states','Million tons · interstate only']];
 const charts='<section class="rankings">'+plots.map(([id,title,units])=>'<div><div class="row"><h2>'+title+'</h2><small>'+units+'</small></div><div class="chart" id="'+id+'"></div></div>').join('')+'</section>';
 const parishDetail=page===1&&!m&&!through;
 const sub=m?'<section><h2>'+(esc(s.place)||'Eight planning areas')+'</h2><p>Freight allocation is under development. Parish totals cannot be assigned to an MPO without subparish weights.</p><div id="areas"></div></section>':
 through?panel('Through traffic · Under development','Verified paths crossing Louisiana are required for shipments with both endpoints outside the state.'):charts;
 $('content').innerHTML='<div class="row source">'+(m?'':tabs)+'<small>'+status+'</small></div>'+
 (m||through?'':cards)+'<div class="split">'+mapBox(m?'MPO planning boundaries':through?'Parish boundaries':'Parish endpoint tonnage')+sub+'</div>'+
 (m?'':'<p class="caption">Directions use the Louisiana state line. Each flow counts once in the total and once per distinct parish endpoint. Truck and air are combined. Through traffic: Under development.</p>')+
 '<section id="grid"></section>';
 document.querySelectorAll('[data-dir]').forEach(b=>b.onclick=()=>{s.dir=b.dataset.dir;render()});
 flowMap(a);
 if(m){
  const data=D.mpa.features.map(f=>f.properties).filter(p=>!s.place||p.name===s.place);
  $('areas').innerHTML=data.map(p=>'<div class="row area"><button>'+esc(p.name)+'</button><span>'+fmt(p.AreaSquareMiles)+' mi²</span></div>').join('');
  $('areas').querySelectorAll('button').forEach(b=>b.onclick=()=>{s.place=s.place?'':b.textContent;render()});
  table(data,['name','PlanningAreaFIPS','DateAdopted','AreaSquareMiles'],'DOTD boundary attributes · square miles');
 }else{
  if(parishDetail){
   const summary=new Map();
   for(const [o,d,,,v] of a){
    for(const id of new Set([o,d])){
     if(!names[id]||(s.zone&&zones[id]!==s.zone)||(s.place&&id!==s.place))continue;
     if(!summary.has(id))summary.set(id,{id,tons:0});
     summary.get(id).tons+=v;
    }
   }
   const list=[...summary.values()].sort((a,b)=>b.tons-a.tons).slice(0,10);
   if(list.length){
    $('grid').insertAdjacentHTML('beforebegin','<section class="parish-list"><h2>'+(s.place?'Selected parish':'Leading parish endpoints')+' &middot; thousand tons</h2><div class="actions">'+list.map(x=>'<button data-parish="'+x.id+'">'+esc(names[x.id])+' &nbsp; <strong>'+fmt(x.tons)+'</strong></button>').join('')+'</div></section>');
    document.querySelectorAll('[data-parish]').forEach(b=>b.onclick=()=>{s.place=s.place?'':b.dataset.parish;render()});
   }
  }
  if(!through){ranking('modechart',a,2,modes);ranking('goods',a,3,goods);ranking('partners',a,-1,D.states)}
  table(a.map(([o,d,k,c,v,t])=>({Origin:o,From:label(o),Destination:d,To:label(d),Direction:t,Mode:modes[k],Commodity:goods[c],Thousand_tons_2022:v})),['Origin','From','Destination','To','Direction','Mode','Commodity','Thousand_tons_2022'],'2022 domestic legs · thousand tons');
 }
}
function network(){
 const corridor=page===3;
 $('content').innerHTML=note(corridor?'2022 Census route-name matches only · no verified link tonnage. US-90B uses “US Hwy 90 Bus” in the New Orleans area as a proxy.':'2022 Census highways and rail · USACE waterways and CY 2023 principal port districts. Port totals are separate from FAF flows.')+
 '<div class="split">'+mapBox(corridor?s.route+' reference segments':'Transportation infrastructure')+'<section><h2>Layer summary</h2><div id="summary"></div><h2>Selected feature</h2><p id="detail">Click a line or port district for details.</p><p>Link tonnage · N/A</p><p>Through traffic · Under development</p></section></div><section id="grid"></section>';
 base();const list=[];
 for(const k of ['port','water','rail','roads']){
 if(corridor?k!=='roads':!s[k])continue;
 const features=D[k].features.filter(f=>!corridor||f.properties.route===s.route);
 const title={port:'Principal ports',roads:'Highway features',rail:'Rail features',water:'Waterway features'}[k];
 $('summary').innerHTML+='<p>'+key(net[k],title)+' <b>'+fmt(features.length)+'</b></p>';
 $('legend').innerHTML+=key(net[k],title);
 const layer=L.geoJSON(features,{style:{color:net[k],weight:corridor?4:2,fillOpacity:.38},onEachFeature:(f,l)=>{
 const p=f.properties,name=p.PORTNAME||p.FULLNAME||p.LINKNAME||title,id=p.PORT||p.LINEARID||p.LINKNUM;
 const info=esc(name)+' · '+esc(id)+(p.TOTAL!=null?'<br>'+fmt(p.TOTAL)+' tons · CY 2023<br>Domestic '+fmt(p.DOMESTIC)+' · Foreign '+fmt(p.FOREIGN_):'');
 l.bindTooltip(info);l.on('click',()=>{$('detail').innerHTML=info});
 geo.push({...f,properties:{...p,layer:k,...(k==='port'?{year:2023,unit:'tons'}:{})}});
 list.push({Layer:title,Name:name,ID:id,Port_tons_2023:p.TOTAL??null});
 }}).addTo(map);
 if(corridor)fit(layer);
 }
 $('geo').disabled=!geo.length;
 table(list,['Layer','Name','ID','Port_tons_2023'],'Visible layers · feature inventory');
}
function forecast(){
 if(s.year==='2022'&&s.dir==='Through'){$('content').innerHTML=panel('Through traffic','Under development');return}
 if(s.area==='MPA'&&s.year==='2022'){flowsView();return}
 const a=filtered(),baseYear=s.year==='2022';
 $('content').innerHTML=note(baseYear?'BTS experimental baseline · Louisiana endpoints with active filters.':'Under development · no verified '+s.year+' projection loaded.')+
 '<div class="cards">'+card(s.year,baseYear&&a.length?mt(sum(a)):'N/A','million tons')+card('Geography',baseYear?esc(names[s.place]||(s.zone?'FAF '+s.zone:'Louisiana')):'Pending','No MPO estimates')+'</div>'+
 (baseYear?'<div class="pair"><section><h2>Modal share (%)</h2><div class="chart" id="modechart"></div></section><section><h2>Commodity groups (million tons)</h2><div class="chart" id="goods"></div></section></div>':panel('Forecast status','Scenario inputs and geographic resolution require verification. No extrapolation applied.'));
 if(baseYear){ranking('modechart',a,2,modes);ranking('goods',a,3,goods)}
}
function methods(){
 $('content').innerHTML=note('Implemented · BTS experimental benchmark and geographic checks. Independent validation is pending.')+
 panel('2022 benchmark','<p>Three BTS tables supply Louisiana endpoints. County pairs remain at parish resolution within Louisiana. External counties roll up to domestic FAF zones. Flows sum across trade types by domestic mode and five SCTG groups.</p><p>Inbound ends in Louisiana and starts outside it. Outbound starts here and ends outside. Internal includes same-parish shipments. Outside pairs are excluded.</p><a href="https://www.bts.gov/faf/county/documentation">BTS user guide ↗</a>')+
 '<div class="pair">'+[
 ['M1 · Employment allocation','Normalize sector employment within each FAF zone by commodity and endpoint. Multiply zone OD tons by origin and destination shares. Flag suppressed and zero denominators.'],
 ['M2 · Gravity model','Estimate production and attraction from independent activity data. Calibrate impedance and balance parish pairs to zone controls.'],
 ['M3 · Network allocation','Connect shipment endpoints to mode-specific networks. Assign feasible paths and compare link volumes separately from shipment totals.'],
 ['Composite estimate','Select nonnegative method weights summing to one on training data. Reconcile the combined matrix to FAF constraints.'],
 ['Through traffic','Require both endpoints outside Louisiana and a verified route entering the state. Count each shipment once, even with repeated crossings.'],
 ['MPO allocation','Reconcile DOTD areas with the proposal. Partition small-area employment or facilities between non-overlapping MPA pieces and the remainder before allocating either endpoint.']
 ].map(([k,t])=>panel(k,'<small>PLANNED</small><p>'+t+'</p>')).join('')+'</div>'+
 panel('Validation · incomplete','64 parish keys matched across Census, BTS and the local lookup. These are consistency checks. Future tests include zone mass balance, held-out truck counts after payload conversion, and independent port or rail comparisons with aligned years, definitions and units. Report signed bias and absolute error.');
}
function dataCenter(){
 if(s.area==='MPA'){flowsView();return}
 if(s.dir==='Through'){$('content').innerHTML=panel('Through traffic','Under development');return}
 $('content').innerHTML=note('Public sources only · local research files excluded. Downloads reflect the current data center filters.')+
 '<section><div class="row"><h2>Export geography</h2><button id="geo">GeoJSON ↓</button></div><p id="scope"></p></section><br><section id="grid"></section><br>'+
 panel('Source catalogue','<p>Accessed '+D.sources['la.zip'].accessed+' · <a href="data/sources.json" download>Source manifest and SHA-256 checksums ↓</a></p>'+
 [['la.zip','BTS experimental FAF5.6.1 · 2022 domestic legs, thousand tons'],['county.zip','Census 2022 · 1:500,000 counties'],['mpa.geojson','Louisiana DOTD · 2020 Census planning areas adopted 2024'],['roads.zip','TIGER/Line 2022 · primary and secondary roads'],['rail.zip','TIGER/Line 2022 · rails'],['port.json','USACE · CY 2023 principal ports, tons'],['water.json','USACE · national waterway network, snapshot']].map(([k,t])=>'<p><a href="'+esc(D.sources[k].url.split('/query?')[0])+'">'+t+' ↗</a></p>').join('')+'<p>Display geometry simplified in EPSG:4326. Five-digit parish GEOID and three-digit external FAF codes are text. Import CSV identifiers as text to retain leading zeros.</p>')+
 panel('Future API · planned','<code>GET /v1/flows?year=2022&amp;parish=22001&amp;direction=Inbound</code><p>Proposed response includes paginated domestic OD records, units, vintage and source. This static preview has no API service.</p>');
 const a=filtered();
 geo=D.parishes.features.filter(f=>(!s.place||s.place===f.properties.GEOID)&&(!s.zone||s.zone===f.properties.zone));
 const totals={};for(const r of a)for(const id of new Set(r.slice(0,2)))totals[id]=(totals[id]||0)+r[4];
 geo=geo.map(f=>({...f,properties:{...f.properties,endpoint_thousand_tons_2022:totals[f.properties.GEOID]??null,mode:s.mode||'All',commodity:s.commodity||'All',direction:s.dir||'All'}}));
 $('scope').textContent=geo.length+' parish boundaries with endpoint totals. Search narrows the CSV only.';
 $('geo').onclick=()=>save('parishes.geojson',JSON.stringify({type:'FeatureCollection',features:geo}));
 table(a.map(([o,d,k,c,v,t])=>({Origin:o,Destination:d,Direction:t,Mode:modes[k],Commodity:goods[c],Thousand_tons_2022:v})),['Origin','Destination','Direction','Mode','Commodity','Thousand_tons_2022'],'Experimental OD · 2022');
}
function render(){
 if(map){map.stop();map.remove();map=null}
 document.querySelectorAll('.chart').forEach(el=>{if(el.data)Plotly.purge(el)});
 document.querySelector('h1').textContent=pages[page];
 document.querySelectorAll('nav a').forEach((a,i)=>a.classList.toggle('on',page===i));
 const common=select('mode','Mode',modes,'All modes')+select('commodity','SCTG group',goods,'All commodities');
 const place=select('place',s.area==='MPA'?'Planning area':'Parish',s.area==='MPA'?obj(D.mpa.features.map(f=>f.properties.name)):Object.fromEntries(Object.entries(names).filter(([id])=>!s.zone||zones[id]===s.zone)),'All areas');
 const zone=select('zone','FAF zone',{'221':'221 Baton Rouge','222':'222 Lake Charles','223':'223 New Orleans','229':'229 Remainder'},'All zones');
 const area=select('area','Geography',{Parish:'Parish',MPA:'MPO boundary'});
 const direction=select('dir','Movement',obj(dirs),'All movements');
 const geography=area+(s.area==='MPA'?place:zone+place);
 const filters=geography+(s.area==='Parish'?common:'');
 const layers=Object.keys(net).map(k=>'<label><input type="checkbox" id="'+k+'" '+(s[k]?'checked':'')+'>'+({roads:'Highways',water:'Waterways',port:'Ports',rail:'Rail'})[k]+'</label>').join('');
 $('controls').innerHTML=[filters,filters,layers,select('route','Corridor',obj(routes)),
 select('year','Year',obj(['2022','2030','2040','2050','2055']))+(s.year==='2022'?filters+(s.area==='Parish'?direction:''):''),
 '',filters+(s.area==='Parish'?direction:'')][page];
 $('controls').onchange=e=>{
  const t=e.target;s[t.id]=t.type==='checkbox'?t.checked:t.value;
  if(t.id==='area'||t.id==='zone')s.place='';
  if(t.id==='area'){s.zone='';s.dir=''}
  render();
 };
 [flowsView,flowsView,network,network,forecast,methods,dataCenter][page]();
}
function go(){
 page=Math.max(0,keys.indexOf(location.hash.slice(1)));
 render();window.scrollTo(0,0);
}
async function init(){
 await Promise.all(['flows','sources','states','parishes','mpa','roads','port','rail','water'].map(async k=>{
 const res=await fetch('data/'+k+(['flows','sources','states'].includes(k)?'.json':'.geojson'));
 if(!res.ok)throw Error(k);D[k]=await res.json()}));
 for(const {properties:p} of D.parishes.features){names[p.GEOID]=p.name;zones[p.GEOID]=p.zone}
 for(const r of D.flows)r.push(names[r[0]]?(names[r[1]]?'Internal':'Outbound'):'Inbound');
 document.querySelector('nav').innerHTML=pages.map((p,i)=>'<a href="#'+keys[i]+'"><span>0'+(i+1)+'</span>'+p+'</a>').join('');
 $('reset').onclick=()=>{s=initial();render()};window.onhashchange=go;go();
}
init().catch(e=>{$('content').textContent='Unable to load dashboard. Use the local HTTP server. '+e.message;console.error(e)});



