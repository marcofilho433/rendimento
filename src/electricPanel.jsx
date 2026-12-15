import React, { useMemo, useState } from 'react';
import { Alert, Card, ColumnSortDirection, IconBatteryMedium, IconChart, IconClock, IconLightning, Pill, Table, getSortableValue } from '@geotab/zenith';
import { groupEnergy, energyTotals, chargeSummary } from './electric.js';
import { localDay, TIME_ZONE } from './analytics.js';
const fmt=(n,d=2)=>Number.isFinite(n)?new Intl.NumberFormat('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d}).format(n):'Sem dados';
const unit=(n,d,u)=>Number.isFinite(n)?fmt(n,d)+' '+u:'Sem dados';
const date=v=>Number.isFinite(Date.parse(v))?new Date(v).toLocaleString('pt-BR',{timeZone:TIME_ZONE}):'Sem dados';
function Metric({title,icon:Icon,value,detail}) {
  return <Card title={title} icon={Icon} fullWidth autoHeight scrollableContent={false}><Card.Content>
    <strong className="fuel-metric-value">{value}</strong><p className="fuel-muted">{detail}</p>
  </Card.Content></Card>;
}
function EnergyTrend({rows,window}) {
  const daily=new Map(groupEnergy(rows,['day']).map(r=>[r.day,r.kwhPerKm]));
  const days=[];for(let t=window.start;t<window.end;t+=86400000){const day=localDay(t);days.push({day,value:daily.get(day)});}
  const max=Math.max(0.01,...days.map(d=>d.value||0)), width=650, height=180, left=48, bottom=28, top=12;
  const step=(width-left-8)/Math.max(1,days.length);
  return <figure className="fuel-chart"><svg viewBox={'0 0 '+width+' '+height} role="img" aria-label="Consumo elétrico diário em kWh por quilômetro">
    {[0,.5,1].map(f=>{const y=top+(1-f)*(height-top-bottom);return <g key={f}><line className="fuel-gridline" x1={left} x2={width-8} y1={y} y2={y}/><text x={left-5} y={y+4} textAnchor="end">{fmt(max*f,2)}</text></g>;})}
    {days.map((d,i)=>Number.isFinite(d.value)?<rect key={d.day} x={left+i*step+1} y={top+(1-d.value/max)*(height-top-bottom)} width={Math.max(1,step-2)} height={d.value/max*(height-top-bottom)} rx="2" fill="#2878b3"><title>{d.day+' · '+unit(d.value,3,'kWh/km')}</title></rect>:null)}
    {days.map((d,i)=>i%Math.max(1,Math.ceil(days.length/6))===0?<text key={d.day} x={left+i*step} y={height-7}>{d.day.slice(8)}/{d.day.slice(5,7)}</text>:null)}
  </svg><figcaption>kWh/km por dia. Dias sem consumo associado ficam em branco.</figcaption></figure>;
}
function DataTable({name,columns,rows,sortValue}) {
  const [sort,setSort]=useState(()=>getSortableValue(name,{sortColumn:columns[0].id,sortDirection:ColumnSortDirection.Descending}));
  const ordered=useMemo(()=>[...rows].sort((a,b)=>{
    const key=sort?.sortColumn||columns[0].id,x=sortValue(a,key),y=sortValue(b,key);
    const c=typeof x==='number'&&typeof y==='number'?x-y:String(x??'').localeCompare(String(y??''),'pt-BR',{numeric:true});
    return sort?.sortDirection===ColumnSortDirection.Descending?-c:c;
  }),[rows,sort,columns,sortValue]);
  return <Table columns={columns} entities={ordered} sortable={{pageName:name,value:sort,onChange:setSort}} flexible={{pageName:name,columnsPopup:true}}>
    {!ordered.length&&<Table.Empty description="Sem dados disponíveis para os filtros."/>}
  </Table>;
}
export function ElectricPanel({rows,charges,batteries,window,errors,deviceName,driverName}) {
  const total=energyTotals(rows), charge=chargeSummary(charges);
  const grouped=groupEnergy(rows,['deviceId','driverId']).map(r=>({...r,id:JSON.stringify([r.deviceId,r.driverId]),asset:deviceName(r.deviceId),driver:driverName(r.driverId)}));
  const battery=batteries.map(r=>({...r,id:r.deviceId,asset:deviceName(r.deviceId)}));
  const chargeRows=charges.map(r=>({...r,asset:deviceName(r.device?.id)})).sort((a,b)=>Date.parse(b.startTime)-Date.parse(a.startTime)).slice(0,250);
  const energyColumns=[
    {id:'asset',title:'Ativo',alwaysVisible:true,columnComponent:{render:r=>r.asset}},
    {id:'driver',title:'Motorista',columnComponent:{render:r=>r.driver}},
    {id:'km',title:'Distância',columnComponent:{render:r=>unit(r.km,1,'km')}},
    {id:'kwh',title:'Energia usada',columnComponent:{render:r=>unit(r.kwh,2,'kWh')}},
    {id:'kwhPerKm',title:'kWh/km',columnComponent:{render:r=>fmt(r.kwhPerKm,3)}},
    {id:'kmPerKwh',title:'km/kWh',columnComponent:{render:r=>fmt(r.kmPerKwh,2)}},
    {id:'idleKwh',title:'Marcha lenta',columnComponent:{render:r=>r.idleCount?unit(r.idleKwh,2,'kWh'):'Sem dados'}},
    {id:'trips',title:'Viagens',columnComponent:{render:r=>fmt(r.trips,0)}}
  ];
  const batteryColumns=[
    {id:'asset',title:'Ativo',alwaysVisible:true,columnComponent:{render:r=>r.asset}},
    {id:'soc',title:'Carga da bateria',columnComponent:{render:r=>unit(r.soc,1,'%')}},
    {id:'socTime',title:'Leitura da carga',columnComponent:{render:r=>date(r.socTime)}},
    {id:'range',title:'Autonomia estimada',columnComponent:{render:r=>unit(r.range,1,'km')}},
    {id:'rangeTime',title:'Atualização da autonomia',columnComponent:{render:r=>date(r.rangeTime)}}
  ];
  const chargeColumns=[
    {id:'startTime',title:'Início',columnComponent:{render:r=>date(r.startTime)}},
    {id:'asset',title:'Ativo',columnComponent:{render:r=>r.asset}},
    {id:'chargeType',title:'Tipo',columnComponent:{render:r=>r.chargeType||'Sem dados'}},
    {id:'energyConsumedKwh',title:'Energia na recarga',columnComponent:{render:r=>unit(r.energyConsumedKwh,2,'kWh')}},
    {id:'startStateOfCharge',title:'Carga inicial',columnComponent:{render:r=>unit(r.startStateOfCharge,1,'%')}},
    {id:'endStateOfCharge',title:'Carga final',columnComponent:{render:r=>unit(r.endStateOfCharge,1,'%')}},
    {id:'chargeIsEstimated',title:'Origem',columnComponent:{render:r=><Pill type={r.chargeIsEstimated?'warning':'default'}>{r.chargeIsEstimated?'Estimada':r.chargeIsEstimated===false?'Medida':'Sem dados'}</Pill>}}
  ];
  if(!rows.length&&!charges.length&&!battery.length&&!errors.length)return <section><h2>Veículos elétricos</h2><p className="fuel-muted">Sem telemetria elétrica disponível nos filtros selecionados.</p></section>;
  return <section className="fuel-electric" aria-label="Veículos elétricos">
    <h2>Veículos elétricos</h2>
    <p className="fuel-muted">Energia usada nas viagens e energia entregue nas recargas são medidas separadas.</p>
    {errors.length>0&&<Alert id="fuel-electric-errors" type="warning" header="Dados elétricos incompletos" text={errors.join(', ')+' indisponível ou limitado.'} isOpen/>}
    <div className="fuel-metrics">
      <Metric title="Energia usada" icon={IconLightning} value={unit(rows.length?total.kwh:null,2,'kWh')} detail={fmt(total.trips,0)+' viagens com energia e distância associadas.'}/>
      <Metric title="Consumo elétrico" icon={IconChart} value={unit(total.kwhPerKm,3,'kWh/km')} detail="Energia usada ÷ distância associada."/>
      <Metric title="Rendimento elétrico" icon={IconChart} value={unit(total.kmPerKwh,2,'km/kWh')} detail="Distância associada ÷ energia usada."/>
      <Metric title="Energia em marcha lenta" icon={IconClock} value={unit(total.idleCount?total.idleKwh:null,2,'kWh')} detail={total.idleCount&&total.idleTotal>0?fmt(total.idleKwh/total.idleTotal*100,1)+'% da energia nas viagens com essa leitura.':'Sem leitura associada.'}/>
    </div>
    <div className="fuel-charts">
      <Card title="Consumo elétrico diário" icon={IconChart} fullWidth autoHeight scrollableContent={false}><Card.Content>
        {rows.length?<EnergyTrend rows={rows} window={window}/>:<p className="fuel-muted">Sem viagens com energia associada.</p>}
      </Card.Content></Card>
      <Card title="Recargas no período" icon={IconBatteryMedium} fullWidth autoHeight scrollableContent={false}><Card.Content>
        <strong className="fuel-metric-value">{unit(charge.kwh,2,'kWh')}</strong>
        <p className="fuel-muted">{fmt(charge.count,0)} sessões · {fmt(charge.known,0)} com energia · {fmt(charge.estimated,0)} estimadas.</p>
        <p className="fuel-muted">Energia na interface do carregador. Filtros de motorista não se aplicam às recargas.</p>
      </Card.Content></Card>
    </div>
    <Card title="Rendimento por ativo e motorista" icon={IconChart} fullWidth autoHeight scrollableContent={false}><Card.Content>
      <DataTable name="rendimento-eletrico" columns={energyColumns} rows={grouped} sortValue={(r,k)=>r[k]}/>
    </Card.Content></Card>
    {battery.length>0&&<Card title="Bateria e autonomia" icon={IconBatteryMedium} fullWidth autoHeight scrollableContent={false}><Card.Content>
      <p className="fuel-muted">Últimas informações disponíveis, com horário da leitura. Independem do período e do motorista.</p>
      <DataTable name="rendimento-baterias" columns={batteryColumns} rows={battery} sortValue={(r,k)=>k.endsWith('Time')?Date.parse(r[k])||0:r[k]}/>
    </Card.Content></Card>}
    {chargeRows.length>0&&<Card title="Sessões de recarga" icon={IconLightning} fullWidth autoHeight scrollableContent={false}><Card.Content>
      <p className="fuel-muted">{fmt(charges.length,0)} sessões{charges.length>250?' · exibindo as 250 mais recentes':''}.</p>
      <DataTable name="rendimento-recargas" columns={chargeColumns} rows={chargeRows} sortValue={(r,k)=>k==='startTime'?Date.parse(r[k])||0:r[k]}/>
    </Card.Content></Card>}
  </section>;
}
