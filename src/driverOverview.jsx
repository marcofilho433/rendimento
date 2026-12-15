import React, { useMemo, useState } from 'react';
import { Card, ColumnSortDirection, IconChart, Table, getSortableValue } from '@geotab/zenith';
const fmt=(n,d=0)=>Number.isFinite(n)?new Intl.NumberFormat('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d}).format(n):'Sem dados';
const amount=(n,d,u)=>Number.isFinite(n)&&n>0?fmt(n,d)+' '+u:'Sem dados';
export function DriverOverview({rows,driverName}) {
  const [sort,setSort]=useState(()=>getSortableValue('rendimento-principal-motoristas',{sortColumn:'driver',sortDirection:ColumnSortDirection.Ascending}));
  const named=useMemo(()=>rows.map(r=>({...r,driver:driverName(r.driverId)})),[rows,driverName]);
  const columns=[
    {id:'driver',title:'Motorista',alwaysVisible:true,columnComponent:{render:r=>r.driver}},
    {id:'trips',title:'Viagens',columnComponent:{render:r=>fmt(r.trips)}},
    {id:'distance',title:'Distância total',columnComponent:{render:r=>amount(r.distance,1,'km')}},
    {id:'fuelKm',title:'Km combustão',columnComponent:{render:r=>amount(r.fuelKm,1,'km')}},
    {id:'liters',title:'Combustível',columnComponent:{render:r=>amount(r.liters,1,'L')}},
    {id:'kmPerLiter',title:'km/L',columnComponent:{render:r=>fmt(r.kmPerLiter,2)}},
    {id:'electricKm',title:'Km elétricos',columnComponent:{render:r=>amount(r.electricKm,1,'km')}},
    {id:'kwh',title:'Energia',columnComponent:{render:r=>amount(r.kwh,2,'kWh')}},
    {id:'kwhPerKm',title:'kWh/km',columnComponent:{render:r=>fmt(r.kwhPerKm,3)}},
    {id:'kmPerKwh',title:'km/kWh',columnComponent:{render:r=>fmt(r.kmPerKwh,2)}},
    {id:'estimated',title:'Estimativas de litros',columnComponent:{render:r=>fmt(r.estimated)}}
  ];
  const ordered=useMemo(()=>{
    const key=sort?.sortColumn||'driver';
    return [...named].sort((a,b)=>{
      const val=r=>key==='fuelKm'&&!r.fuelTrips||key==='liters'&&!r.fuelTrips||key==='electricKm'&&!r.electricTrips||key==='kwh'&&!r.electricTrips?null:r[key];
      const x=val(a),y=val(b);
      if(x==null)return y==null?0:1;if(y==null)return -1;
      const cmp=typeof x==='number'&&typeof y==='number'?x-y:String(x).localeCompare(String(y),'pt-BR',{numeric:true});
      return sort?.sortDirection===ColumnSortDirection.Descending?-cmp:cmp;
    });
  },[named,sort]);
  return <Card title="Rendimento por motorista" icon={IconChart} fullWidth autoHeight scrollableContent={false}><Card.Content>
    <p className="fuel-muted">Combustível e energia são calculados separadamente. Uma viagem híbrida conta uma vez no total.</p>
    <Table columns={columns} entities={ordered} sortable={{pageName:'rendimento-principal-motoristas',value:sort,onChange:setSort}} flexible={{pageName:'rendimento-principal-motoristas',columnsPopup:true}}>
      {!ordered.length&&<Table.Empty description="Nenhuma viagem com consumo associado nos filtros selecionados."/>}
    </Table>
  </Card.Content></Card>;
}
