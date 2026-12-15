import { DriverOverview } from './driverOverview.jsx';
import { driverOverview } from './driverOverview.js';
import { ElectricPanel } from './electricPanel.jsx';
import { loadElectricExtras, batteryRows } from './electric.js';
import { TankTrips } from './tankTrips.jsx';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Alert, Button, Card, Checkbox, ColumnSortDirection, DateRange, Dropdown, GET_LAST_THIRTY_DAYS_OPTION,
  IconBatteryMedium, IconChart, IconClock, IconFuelGas, IconRoute, IconTruck, IconWarning, LanguageProvider, Pill, Table, Tabs, UserFormatProvider, getSortableValue } from '@geotab/zenith';
import './app.css';
import { dateInput, dateWindow, localDay, matchRecords, totals, groupRows, getRisk, TIME_ZONE } from './analytics.js';
import { dimensions, groupDevices, loadRecords } from './api.js';
import { prepareLevels, tankCapacity } from './tank.js';

const fmt=(n,d=0)=>Number.isFinite(n)?new Intl.NumberFormat('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d}).format(n):'Sem dados';
const unit=(n,d,u)=>Number.isFinite(n)?fmt(n,d)+' '+u:'Sem dados';
const nameOf=(u)=>((u?.firstName||'')+' '+(u?.lastName||'')).trim()||u?.name||u?.id||'Não identificado';
const risks={high:['Perigo alto','error',3],medium:['Perigo médio','warning',2],low:['Perigo baixo','success',1],unknown:['Sem dados','default',0]};
const options=['Today','Yesterday','ThisWeek','LastWeek','ThisMonth','LastMonth','LastThreeMonths','Custom'];
const dropdown={hasApplyButton:true,searchField:true,selectAllButton:true,showCounterPill:true,showSelection:false,errorHandler:()=>{}};
function Risk({level}) { const [label,type]=risks[level]||risks.unknown;return <Pill type={type} tooltip="Comparação de rendimento com a média ponderada. Exige três viagens.">{label}</Pill>; }
function Metric({title,icon:Icon,value,description}) {
  return <Card title={title} icon={Icon} className="fuel-metric-card" fullWidth fullHeight scrollableContent={false}><Card.Content>
    <strong className="fuel-metric-value">{value}</strong><p className="fuel-muted">{description}</p>
  </Card.Content></Card>;
}
function Trend({days}) {
  const valid=days.filter(d=>Number.isFinite(d.efficiency));
  if (!valid.length) return <p className="fuel-muted">Sem rendimento disponível no período.</p>;
  const max=Math.max(...valid.map(d=>d.efficiency),1), W=720,H=215,left=48,right=14,top=14,bottom=35;
  const x=i=>left+i*(W-left-right)/Math.max(1,days.length-1);
  const y=v=>top+(max-v)/max*(H-top-bottom);
  const segments=[];let current=[];
  days.forEach((d,i)=>{if(Number.isFinite(d.efficiency))current.push([x(i),y(d.efficiency),d]);else if(current.length){segments.push(current);current=[];}});
  if(current.length)segments.push(current);
  const label=d=>d.day.slice(8,10)+'/'+d.day.slice(5,7);
  return <figure className="fuel-chart"><svg viewBox={'0 0 '+W+' '+H} role="img" aria-label="Rendimento diário em quilômetros por litro">
    {[0,.25,.5,.75,1].map(f=><g key={f}><line x1={left} x2={W-right} y1={y(max*f)} y2={y(max*f)} className="fuel-gridline"/><text x={left-7} y={y(max*f)+4} textAnchor="end">{fmt(max*f,1)}</text></g>)}
    {segments.map((seg,i)=><polyline key={i} points={seg.map(p=>p[0]+','+p[1]).join(' ')} className="fuel-line"/>)}
    {segments.flat().map(([cx,cy,d])=><circle key={d.day} cx={cx} cy={cy} r="3.5" className={d.estimated?'fuel-point-est':'fuel-point'}><title>{label(d)+' · '+unit(d.efficiency,2,'km/L')+(d.estimated?' · inclui estimativas':'')}</title></circle>)}
    {days.map((d,i)=>i===0||i===days.length-1||i%Math.max(1,Math.ceil(days.length/6))===0?<text key={d.day} x={x(i)} y={H-10} textAnchor={i===0?'start':i===days.length-1?'end':'middle'}>{label(d)}</text>:null)}
  </svg><figcaption>km/L por dia · dias sem consumo associado ficam em branco. Pontos laranja incluem estimativas.</figcaption></figure>;
}
function VehicleBars({rows}) {
  const max=Math.max(1,...rows.map(r=>r.km));
  if(!rows.length)return <p className="fuel-muted">Sem ativos com consumo associado.</p>;
  return <div className="fuel-bars">{rows.slice(0,8).map(r=><div className="fuel-bar-row" key={r.deviceId}>
    <span title={r.name}>{r.name}</span><div className="fuel-track"><i style={{width:Math.max(1,r.km/max*100)+'%'}}/></div><strong>{unit(r.km,0,'km')}</strong>
  </div>)}</div>;
}
function Results({name,rows,asset}) {
  const [sort,setSort]=useState(()=>getSortableValue(name,{sortColumn:'efficiency',sortDirection:ColumnSortDirection.Descending}));
  const columns=[
    {id:'driver',title:'Motorista',alwaysVisible:true,columnComponent:{render:r=>r.driverName}},
    ...(asset?[{id:'asset',title:'Ativo',columnComponent:{render:r=>r.deviceName}}]:[]),
    {id:'distance',title:'Distância',columnComponent:{render:r=>unit(r.km,1,'km')}},
    {id:'fuel',title:'Combustível',columnComponent:{render:r=>unit(r.liters,1,'L')}},
    {id:'efficiency',title:'Rendimento',columnComponent:{render:r=>unit(r.efficiency,2,'km/L')}},
    {id:'trips',title:'Viagens',columnComponent:{render:r=>fmt(r.trips)}},
    {id:'source',title:'Estimadas',columnComponent:{render:r=>fmt(r.estimated)}},
    {id:'risk',title:'Perigo',columnComponent:{render:r=><Risk level={r.risk}/>}}
  ];
  const ordered=useMemo(()=>{
    const key=sort?.sortColumn||'efficiency';
    const val=r=>({driver:r.driverName,asset:r.deviceName,distance:r.km,fuel:r.liters,efficiency:r.efficiency,trips:r.trips,source:r.estimated,risk:risks[r.risk][2]})[key];
    return [...rows].sort((a,b)=>{const x=val(a),y=val(b);const c=typeof x==='number'&&typeof y==='number'?x-y:String(x??'').localeCompare(String(y??''),'pt-BR',{numeric:true});return sort?.sortDirection===ColumnSortDirection.Descending?-c:c;});
  },[rows,sort]);
  return <Table columns={columns} entities={ordered} sortable={{pageName:name,value:sort,onChange:setSort}} flexible={{pageName:name,columnsPopup:true}}>
    {!ordered.length&&<Table.Empty description="Nenhuma viagem com consumo disponível nos filtros selecionados."/>}
  </Table>;
}
function App({api,pageState,register}) {
  const preset=GET_LAST_THIRTY_DAYS_OPTION();
  const initial={label:preset.label,...preset.getRange()};
  const [activeTab,setActiveTab]=useState('fuel-tab-main');
  const [range,setRange]=useState(initial),[dims,setDims]=useState({groups:[],devices:[],users:[]});
  const [groupIds,setGroupIds]=useState([]),[deviceIds,setDeviceIds]=useState([]),[driverIds,setDriverIds]=useState([]);
  const [groupScope,setGroupScope]=useState(null),[includeEstimates,setIncludeEstimates]=useState(true);
  const [raw,setRaw]=useState(null),[dimsReady,setDimsReady]=useState(false),[loading,setLoading]=useState(true),[progress,setProgress]=useState(0),[error,setError]=useState(''),[revision,setRevision]=useState(0);
  const request=useRef(0),active=useRef(true);
  useEffect(()=>{register((nextApi,nextState,blurred)=>{active.current=!blurred;if(blurred){request.current++;return;}setRevision(v=>v+1);});return()=>{active.current=false;request.current++;};},[]);
  useEffect(()=>{let live=true;dimensions(api,pageState).then(d=>{if(live){setDims(d);setDimsReady(true);}}).catch(e=>{if(live){setError('Falha ao carregar filtros: '+(e?.message||e));setLoading(false);}});return()=>{live=false;};},[api,pageState]);
  useEffect(()=>{let live=true;if(!groupIds.length){setGroupScope(null);return;}setGroupScope([]);groupDevices(api,groupIds).then(d=>{if(live)setGroupScope(d.map(x=>x.id));}).catch(e=>{if(live)setError('Falha ao consultar o grupo: '+(e?.message||e));});return()=>{live=false;};},[api,groupIds]);
  useEffect(()=>{
    if(!dimsReady)return; if(!dims.devices.length){setLoading(false);return;}
    const id=++request.current;setLoading(true);setProgress(0);setError('');setRaw(null);
    let window;
    try{window=dateWindow(dateInput(range.from),dateInput(range.to));}catch(e){setError(e.message);setLoading(false);return;}
    loadRecords(api,window,dims.devices,p=>{if(id===request.current)setProgress(p);},()=>id!==request.current||!active.current)
      .then(async data=>{const electric=await loadElectricExtras(api,window,()=>id!==request.current||!active.current);if(id===request.current)setRaw({...data,electric,window});})
      .catch(e=>{if(id===request.current)setError('Falha na consulta: '+(e?.message||e));})
      .finally(()=>{if(id===request.current)setLoading(false);});
    return()=>{request.current++;};
  },[api,range,dims.devices,dimsReady,revision]);
  const devices=useMemo(()=>new Map(dims.devices.map(d=>[d.id,d])),[dims.devices]);
  const users=useMemo(()=>new Map(dims.users.map(u=>[u.id,u])),[dims.users]);
  const scoped=useMemo(()=>{
    if(!raw)return null;
    const scope=groupIds.length?new Set(groupScope||[]):null;
    const allowed=new Set(dims.devices.map(d=>d.id));
    const trips=raw.trips.filter(t=>allowed.has(t.device?.id)&&(!scope||scope.has(t.device?.id))&&(!deviceIds.length||deviceIds.includes(t.device?.id))&&(!driverIds.length||driverIds.includes(t.driver?.id||'unknown')));
    return matchRecords(trips,raw.fuel,raw.window,dims.devices,raw.levels,includeEstimates);
  },[raw,groupIds,groupScope,deviceIds,driverIds,dims.devices,includeEstimates]);
  const rows=scoped?.rows||[];
  const summary=useMemo(()=>totals(rows),[rows]);
  const allRows=useMemo(()=>{if(!raw)return [];const allowed=new Set(dims.devices.map(d=>d.id));const scope=groupIds.length?new Set(groupScope||[]):null;const trips=raw.trips.filter(t=>allowed.has(t.device?.id)&&(!scope||scope.has(t.device?.id))&&(!deviceIds.length||deviceIds.includes(t.device?.id)));return matchRecords(trips,raw.fuel,raw.window,dims.devices,raw.levels,includeEstimates).rows;},[raw,dims.devices,includeEstimates,groupIds,groupScope,deviceIds]);
  const baseline=useMemo(()=>totals(allRows).efficiency,[allRows]);
  const deviceBaselines=useMemo(()=>new Map(groupRows(allRows,['deviceId']).map(r=>[r.deviceId,r.efficiency])),[allRows]);
  const driverRows=useMemo(()=>groupRows(rows,['driverId']).map(r=>({...r,id:r.driverId,driverName:r.driverId==='unknown'?'Não identificado':nameOf(users.get(r.driverId))||r.driverId,risk:getRisk(r.km,r.liters,r.trips,baseline)})),[rows,users,baseline]);
  const assetRows=useMemo(()=>groupRows(rows,['driverId','deviceId']).map(r=>({...r,id:JSON.stringify([r.driverId,r.deviceId]),driverName:r.driverId==='unknown'?'Não identificado':nameOf(users.get(r.driverId))||r.driverId,deviceName:devices.get(r.deviceId)?.name||r.deviceId,risk:getRisk(r.km,r.liters,r.trips,deviceBaselines.get(r.deviceId))})),[rows,users,devices,deviceBaselines]);
  const vehicles=useMemo(()=>groupRows(rows,['deviceId']).map(r=>({...r,name:devices.get(r.deviceId)?.name||r.deviceId})).sort((a,b)=>b.km-a.km),[rows,devices]);
  const days=useMemo(()=>{
    if(!raw)return [];
    const m=new Map(groupRows(rows,['day']).map(r=>[r.day,r]));
    const a=[];for(let t=raw.window.start;t<raw.window.end;t+=86400000){const day=localDay(t);a.push(m.get(day)||{day,efficiency:null,estimated:0});}return a;
  },[rows,raw]);
  const tanks=useMemo(()=>raw?dims.devices.filter(d=>tankCapacity(d)&&(!deviceIds.length||deviceIds.includes(d.id))&&(!groupIds.length||(groupScope||[]).includes(d.id))).map(d=>{
    const pts=prepareLevels(raw.levels[d.id]||[]).filter(p=>p.time>=raw.window.start&&p.time<raw.window.end);
    const last=pts.at(-1);const estimated=rows.filter(r=>r.deviceId===d.id&&r.source==='estimated').reduce((s,r)=>s+r.liters,0);
    return {id:d.id,name:d.name,capacity:tankCapacity(d),last,estimated,error:raw.levelErrors.includes(d.id)};
  }):[],[raw,dims.devices,deviceIds,groupIds,groupScope,rows]);
  const electricScope=useMemo(()=>{if(!raw)return {charges:[],batteries:[],errors:[]};const allowed=new Set(dims.devices.map(d=>d.id).filter(id=>(!deviceIds.length||deviceIds.includes(id))&&(!groupIds.length||(groupScope||[]).includes(id))));
    const charges=raw.electric.charges.filter(c=>allowed.has(c.device?.id)&&Date.parse(c.startTime)>=raw.window.start&&Date.parse(c.startTime)<raw.window.end);
    return {charges,batteries:batteryRows(raw.electric.statuses).filter(b=>allowed.has(b.deviceId)),errors:raw.electric.errors};},[raw,dims.devices,deviceIds,groupIds,groupScope]);
  const overview=useMemo(()=>driverOverview(scoped?.rows||[],scoped?.energyRows||[]),[scoped]);
  const coverage=scoped?.quality.trips?summary.trips/scoped.quality.trips*100:null;
  const items=(arr)=>arr.map(x=>({id:x.id,name:x.name||nameOf(x)}));
  const update=(setter)=>values=>setter(values.map(v=>v.id));
  const changeRange=r=>{if(r?.from&&r?.to)setRange(r);};
  return <main className="fuel-dashboard">
    <header className="fuel-header"><div><h1>Rendimento de combustível</h1><p className="fuel-muted">Rendimento por motorista, combustão e energia elétrica</p></div><Button onClick={()=>setRevision(v=>v+1)} disabled={loading}>Atualizar</Button></header>
    <Tabs tabs={[{id:'fuel-tab-main',name:'Principal',icon:IconChart},{id:'fuel-tab-combustion',name:'Combustão',icon:IconFuelGas},{id:'fuel-tab-electric',name:'Elétricos',icon:IconBatteryMedium}]} activeTabId={activeTab} onTabChange={setActiveTab}/>
    <section className="fuel-filters" aria-label="Filtros">
      <DateRange id="fuel-period" name="periodo" value={range} defaultValue={initial} options={options} hasApplyButton onChange={changeRange}/>
      <Dropdown {...dropdown} id="fuel-groups" name="grupos" filterName="Grupos" placeholder="Todos os grupos" dataItems={items(dims.groups)} value={groupIds} onChange={update(setGroupIds)}/>
      <Dropdown {...dropdown} id="fuel-devices" name="ativos" filterName="Ativos" placeholder="Todos os ativos" dataItems={items(dims.devices.filter(d=>!groupIds.length||(groupScope||[]).includes(d.id)))} value={deviceIds} onChange={update(setDeviceIds)}/>
      <Dropdown {...dropdown} id="fuel-drivers" name="motoristas" filterName="Motoristas" placeholder="Todos os motoristas" dataItems={items(dims.users).map(x=>({...x,name:nameOf(users.get(x.id))}))} value={driverIds} onChange={update(setDriverIds)}/>
    </section>
    {activeTab!=='fuel-tab-electric'&&<div className="fuel-options"><Checkbox checked={includeEstimates} onChange={e=>setIncludeEstimates(e.target.checked)} title="Incluir estimativas pelo nível do tanque"/><span>Estimativas usam a queda do nível e a capacidade cadastrada.</span></div>}
    {loading&&<p role="status" className="fuel-muted">Consultando dados do MyGeotab… {progress}%</p>}
    {error&&<Alert id="fuel-error" type="error" header="Consulta indisponível" text={error} isOpen/>}
    {dims.limited&&<Alert id="fuel-limit" type="warning" header="Filtros limitados" text="A lista de grupos, ativos ou usuários atingiu o limite de 5.000 registros." isOpen/>}
    {raw?.levelErrors.length>0&&<Alert id="fuel-level-error" type="warning" header="Leituras de tanque indisponíveis" text="Alguns ativos não retornaram leituras completas. A estimativa foi omitida para esses ativos." isOpen/>}
    <div id="panel-fuel-tab-main" role="tabpanel" aria-labelledby="fuel-tab-main" hidden={activeTab!=='fuel-tab-main'}>
      {activeTab==='fuel-tab-main'&&<DriverOverview rows={overview} driverName={id=>id==='unknown'?'Não identificado':nameOf(users.get(id))}/>}
    </div>
    <div id="panel-fuel-tab-combustion" role="tabpanel" aria-labelledby="fuel-tab-combustion" hidden={activeTab!=='fuel-tab-combustion'}>
      {activeTab==='fuel-tab-combustion'&&<>
    <section className="fuel-metrics" aria-label="Indicadores do período">
      <Metric title="Rendimento ponderado" icon={IconChart} value={unit(summary.efficiency,2,'km/L')} description="Distância associada ÷ litros considerados."/>
      <Metric title="Distância considerada" icon={IconRoute} value={unit(summary.trips?summary.km:null,1,'km')} description="Somente viagens com consumo associado."/>
      <Metric title="Combustível considerado" icon={IconFuelGas} value={unit(summary.trips?summary.liters:null,1,'L')} description={fmt(summary.estimated)+' com consumo estimado.'}/>
      <Metric title="Cobertura de combustível" icon={IconWarning} value={unit(coverage,1,'%')} description={scoped?fmt(summary.trips)+' de '+fmt(scoped.quality.trips)+' viagens com litros.':'Aguardando dados.'}/>
    </section>
    <section className="fuel-charts">
      <Card title="Evolução diária do rendimento" icon={IconChart} fullWidth autoHeight scrollableContent={false}><Card.Content><Trend days={days}/></Card.Content></Card>
      <Card title="Distância por ativo" icon={IconTruck} fullWidth autoHeight scrollableContent={false}><Card.Content><VehicleBars rows={vehicles}/><p className="fuel-muted">Até 8 ativos com maior distância considerada.</p></Card.Content></Card>
    </section>
    <section className="fuel-charts">
      <Card title="Combustível em marcha lenta" icon={IconClock} fullWidth autoHeight scrollableContent={false}><Card.Content>
        <strong className="fuel-metric-value">{summary.idleCount?unit(summary.idle,1,'L'):'Sem dados'}</strong>
        <p className="fuel-muted">{summary.idleCount&&summary.idleFuel>0?fmt(summary.idle/summary.idleFuel*100,1)+'% do combustível nas '+fmt(summary.idleCount)+' viagens com leitura de marcha lenta.':'Sem leitura de marcha lenta associada.'}</p>
      </Card.Content></Card>
      <Card title="Cobertura e qualidade" icon={IconWarning} fullWidth autoHeight scrollableContent={false}><Card.Content>
        <div className="fuel-quality"><span>Medidas <strong>{fmt(scoped?.quality.measured)}</strong></span><span>Estimadas <strong>{fmt(scoped?.quality.estimated)}</strong></span><span>Sem consumo <strong>{fmt(scoped?.quality.noFuel)}</strong></span><span>Sem correspondência <strong>{fmt(scoped?.quality.unmatched)}</strong></span><span>Sem distância <strong>{fmt(scoped?.quality.noDistance)}</strong></span><span>Somente elétricas <strong>{fmt(scoped?.quality.electricOnly)}</strong></span></div>
      </Card.Content></Card>
    </section>
    <section><h2>Nível dos tanques</h2><p className="fuel-muted">Última leitura no período. Litros estimados pela porcentagem e capacidade cadastrada.</p>
      {raw&&!tanks.length&&<p className="fuel-muted">Nenhum ativo com capacidade de tanque cadastrada nos filtros selecionados.</p>}<div className="fuel-tanks">{tanks.map(t=><Card key={t.id} title={t.name} icon={IconFuelGas} fullWidth autoHeight scrollableContent={false}><Card.Content>
        <strong className="fuel-metric-value">{t.last?unit(t.capacity*t.last.percent/100,1,'L'):'Sem dados'}</strong>
        {t.last&&<div className="fuel-tank-track"><i style={{width:t.last.percent+'%'}}/></div>}
        <p className="fuel-muted">{t.last?fmt(t.last.percent,1)+'% de '+unit(t.capacity,0,'L')+' · '+new Date(t.last.time).toLocaleString('pt-BR',{timeZone:TIME_ZONE}):t.error?'Leituras indisponíveis.':'Sem leitura no período.'}</p>
        <p className="fuel-muted">Consumo estimado nas viagens: {unit(t.estimated,1,'L')}</p>
      </Card.Content></Card>)}</div>
    </section>
    <section><TankTrips rows={rows.filter(r=>tankCapacity(devices.get(r.deviceId))).map(r=>({...r,id:r.tripId,deviceName:devices.get(r.deviceId)?.name||r.deviceId,driverName:r.driverId==='unknown'?'Não identificado':nameOf(users.get(r.driverId))}))}/></section>
    <section><h2>Rendimento por motorista</h2><Results name="rendimento-drivers" rows={driverRows} asset={false}/></section>
    <section><h2>Rendimento por motorista e ativo</h2><Results name="rendimento-assets" rows={assetRows} asset/></section>
    <footer className="fuel-muted">Perigo de baixo rendimento exige 3 viagens. Alto abaixo de 80% da média, médio de 80% a menos de 100%, baixo a partir da média. A comparação por ativo usa a média do próprio ativo. Estimativas de tanque usam interpolação com leituras até 10 minutos dos limites, descartando aumentos superiores a 5 pontos percentuais e lacunas acima de 20 minutos. Variações do sensor podem afetar o cálculo.</footer>

      </>}
    </div>
    <div id="panel-fuel-tab-electric" role="tabpanel" aria-labelledby="fuel-tab-electric" hidden={activeTab!=='fuel-tab-electric'}>
      {activeTab==='fuel-tab-electric'&&(raw?<ElectricPanel rows={scoped?.energyRows||[]} charges={electricScope.charges} batteries={electricScope.batteries} errors={electricScope.errors} window={raw.window} deviceName={id=>devices.get(id)?.name||id} driverName={id=>id==='unknown'?'Não identificado':nameOf(users.get(id))}/>:<p className="fuel-muted">Aguardando dados elétricos.</p>)}
    </div>
  </main>;
}

window.geotab=window.geotab||{};window.geotab.addin=window.geotab.addin||{};
window.geotab.addin.fuelmanager=function(){
  let root,api,state,update;
  return {
    initialize(a,s,callback){api=a;state=s;root=createRoot(document.getElementById('fuel-root'));root.render(<LanguageProvider language="pt-BR"><UserFormatProvider dateFormat="dd/MM/yyyy" timeFormat="HH:mm"><App api={api} pageState={state} register={fn=>{update=fn;}}/></UserFormatProvider></LanguageProvider>);callback();},
    focus(a,s){api=a;state=s;update?.(a,s,false);},
    blur(){update?.(api,state,true);}
  };
};
