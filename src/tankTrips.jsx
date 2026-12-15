import React, { useMemo, useState } from 'react';
import { Card, ColumnSortDirection, IconFuelGas, Pill, Table, getSortableValue } from '@geotab/zenith';
import { TIME_ZONE } from './analytics.js';
const fmt=(n,d=1)=>Number.isFinite(n)?new Intl.NumberFormat('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d}).format(n):'Sem dados';
const date=v=>v?new Date(v).toLocaleString('pt-BR',{timeZone:TIME_ZONE}):'Sem dados';
export function TankTrips({rows}) {
  const [sort,setSort]=useState(()=>getSortableValue('rendimento-tank-trips',{sortColumn:'date',sortDirection:ColumnSortDirection.Descending}));
  const recent=useMemo(()=>[...rows].sort((a,b)=>Date.parse(b.stop)-Date.parse(a.stop)).slice(0,250),[rows]);
  const columns=[
    {id:'date',title:'Término',columnComponent:{render:r=>date(r.stop)}},
    {id:'asset',title:'Ativo',columnComponent:{render:r=>r.deviceName}},
    {id:'driver',title:'Motorista',columnComponent:{render:r=>r.driverName}},
    {id:'start',title:'Nível inicial',columnComponent:{render:r=>Number.isFinite(r.startPercent)?fmt(r.startPercent)+'%':'Sem dados'}},
    {id:'end',title:'Nível final',columnComponent:{render:r=>Number.isFinite(r.endPercent)?fmt(r.endPercent)+'%':'Sem dados'}},
    {id:'liters',title:'Consumo',columnComponent:{render:r=>fmt(r.liters,2)+' L'}},
    {id:'source',title:'Origem',columnComponent:{render:r=><Pill type={r.source==='estimated'?'warning':'success'}>{r.source==='estimated'?'Estimado':'Medido'}</Pill>}}
  ];
  const ordered=useMemo(()=>{
    const value=r=>({date:Date.parse(r.stop)||0,asset:r.deviceName,driver:r.driverName,start:r.startPercent??-1,end:r.endPercent??-1,liters:r.liters,source:r.source})[sort?.sortColumn||'date'];
    return [...recent].sort((a,b)=>{const x=value(a),y=value(b);const cmp=typeof x==='number'&&typeof y==='number'?x-y:String(x??'').localeCompare(String(y??''),'pt-BR');return sort?.sortDirection===ColumnSortDirection.Descending?-cmp:cmp;});
  },[recent,sort]);
  return <Card title="Consumo por viagem e nível do tanque" icon={IconFuelGas} fullWidth autoHeight scrollableContent={false}><Card.Content>
    <p className="fuel-muted">{fmt(rows.length,0)} viagens com consumo associado em ativos com capacidade cadastrada{rows.length>250?' · exibindo as 250 mais recentes':''}. Os níveis aparecem quando há leituras suficientes.</p>
    <Table columns={columns} entities={ordered} sortable={{pageName:'rendimento-tank-trips',value:sort,onChange:setSort}} flexible={{pageName:'rendimento-tank-trips',columnsPopup:true}}>
      {!ordered.length&&<Table.Empty description="Sem viagens com consumo associado e capacidade cadastrada."/>}
    </Table>
  </Card.Content></Card>;
}
