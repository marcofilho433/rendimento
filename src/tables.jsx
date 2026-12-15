import { getRisk } from './risk.js';
import './tables.css';
import React, { useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ColumnSortDirection, LanguageProvider, UserFormatProvider, Table, Pill, getSortableValue } from '@geotab/zenith';

const roots = new Map();
const risks = {
  high: ['Perigo alto', 'error', 3],
  medium: ['Perigo médio', 'warning', 2],
  low: ['Perigo baixo', 'success', 1],
  unknown: ['Sem dados', 'default', 0]
};
const format = (n, digits) => new Intl.NumberFormat('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n);
function RiskPill({ level }) {
  const [label, type] = risks[level] || risks.unknown;
  return <Pill type={type} tooltip="Triagem de rendimento frente à média da consulta. Exige pelo menos três viagens.">{label}</Pill>;
}
function ResultsTable({ name, rows, withAsset }) {
  const [sort, setSort] = useState(() => getSortableValue(name, { sortColumn: 'efficiency', sortDirection: ColumnSortDirection.Descending }));
  const columns = [
    { id: 'driver', title: 'Motorista', columnComponent: { render: row => row.driver } },
    ...(withAsset ? [{ id: 'asset', title: 'Ativo', columnComponent: { render: row => row.asset } }] : []),
    { id: 'distance', title: 'Distância', columnComponent: { render: row => format(row.km, 1) + ' km' } },
    { id: 'fuel', title: 'Combustível', columnComponent: { render: row => format(row.liters, 1) + ' L' } },
    { id: 'efficiency', title: 'Rendimento', columnComponent: { render: row => format(row.km / row.liters, 2) + ' km/L' } },
    { id: 'trips', title: 'Viagens', columnComponent: { render: row => format(row.trips, 0) } },
    { id: 'risk', title: 'Perigo', columnComponent: { render: row => <RiskPill level={row.risk} /> } }
  ];
  const ordered = useMemo(() => {
    const key = sort?.sortColumn || 'efficiency';
    const value = row => key === 'efficiency' ? row.km / row.liters : key === 'distance' ? row.km : key === 'fuel' ? row.liters : key === 'risk' ? risks[row.risk]?.[2] || 0 : row[key];
    return [...rows].sort((a, b) => {
      const x = value(a), y = value(b);
      const result = typeof x === 'number' && typeof y === 'number' ? x - y : String(x ?? '').localeCompare(String(y ?? ''), 'pt-BR', { numeric: true, sensitivity: 'base' });
      return sort?.sortDirection === ColumnSortDirection.Descending ? -result : result;
    });
  }, [rows, sort]);
  return <Table columns={columns} entities={ordered} sortable={{ pageName: name, value: sort, onChange: setSort }} flexible={{ pageName: name, columnsPopup: true }}>
    {!ordered.length && <Table.Empty description="Sem viagens com dados de combustível no período." />}
  </Table>;
}
window.FuelTables = {
  getRisk,
  render(id, rows, withAsset) {
    const element = document.getElementById(id);
    if (!roots.has(id)) roots.set(id, createRoot(element));
    roots.get(id).render(<LanguageProvider language="pt-BR"><UserFormatProvider dateFormat="dd/MM/yyyy" timeFormat="HH:mm"><ResultsTable name={'rendimento-' + id} rows={rows} withAsset={withAsset} /></UserFormatProvider></LanguageProvider>);
  }
};
