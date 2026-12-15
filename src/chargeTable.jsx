import React, { useMemo, useState } from 'react';
import { Card, ColumnSortDirection, IconLightning, Pill, Table, getSortableValue } from '@geotab/zenith';
import { groupCharges } from './chargeGroups.js';
import { TIME_ZONE } from './analytics.js';

const fmt = (n, digits = 2) => Number.isFinite(n) ? new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: digits, maximumFractionDigits: digits
}).format(n) : 'Sem dados';
const unit = (n, digits, suffix) => Number.isFinite(n) ? fmt(n, digits) + ' ' + suffix : 'Sem dados';
const date = value => Number.isFinite(Date.parse(value)) ?
  new Date(value).toLocaleString('pt-BR', { timeZone: TIME_ZONE }) : 'Sem dados';

const columns = [
  { id: 'asset', title: 'Ativo / sessão', alwaysVisible: true, columnComponent: { render: r => r.session ? date(r.startTime) : r.asset } },
  { id: 'count', title: 'Sessões', columnComponent: { render: r => r.session ? '—' : fmt(r.count, 0) } },
  { id: 'chargeType', title: 'Tipo', columnComponent: { render: r => r.session ? r.chargeType || 'Sem dados' : '—' } },
  { id: 'energy', title: 'Energia na recarga', columnComponent: { render: r => unit(r.session ? r.energyConsumedKwh : r.energy, 2, 'kWh') } },
  { id: 'startStateOfCharge', title: 'Carga inicial', columnComponent: { render: r => r.session ? unit(r.startStateOfCharge, 1, '%') : '—' } },
  { id: 'endStateOfCharge', title: 'Carga final', columnComponent: { render: r => r.session ? unit(r.endStateOfCharge, 1, '%') : '—' } },
  { id: 'startTime', title: 'Início / último registro', columnComponent: { render: r => r.session ? date(r.startTime) : r.latest === null ? 'Sem dados' : new Date(r.latest).toLocaleString('pt-BR', { timeZone: TIME_ZONE }) } },
  { id: 'chargeIsEstimated', title: 'Origem', columnComponent: { render: r => r.session ?
    <Pill type={r.chargeIsEstimated ? 'warning' : 'default'}>{r.chargeIsEstimated ? 'Estimada' : r.chargeIsEstimated === false ? 'Medida' : 'Sem dados'}</Pill> : '—' } }
];
function sortValue(row, key) {
  if (key === 'asset') return row.session ? Date.parse(row.startTime) || 0 : row.asset;
  if (key === 'startTime') return row.session ? Date.parse(row.startTime) || 0 : row.latest ?? 0;
  if (key === 'energy') return row.session ? row.energyConsumedKwh : row.energy;
  return row[key];
}
export function ChargeTable({ charges, deviceName }) {
  const [expanded, setExpanded] = useState([]);
  const [sort, setSort] = useState(() => getSortableValue('rendimento-recargas', {
    sortColumn: 'startTime', sortDirection: ColumnSortDirection.Descending
  }));
  const groups = useMemo(() => {
    const key = sort?.sortColumn || 'startTime';
    const compare = (a, b) => {
      const x = sortValue(a, key), y = sortValue(b, key);
      const result = typeof x === 'number' && typeof y === 'number' ? x - y :
        String(x ?? '').localeCompare(String(y ?? ''), 'pt-BR', { numeric: true });
      return sort?.sortDirection === ColumnSortDirection.Descending ? -result : result;
    };
    return groupCharges(charges, deviceName).sort(compare).map(group => ({
      ...group, children: [...group.children].sort(compare)
    }));
  }, [charges, deviceName, sort]);
  const onExpand = (id, open) => setExpanded(previous =>
    open ? [...new Set([...previous, id])] : previous.filter(item => item !== id));
  if (!charges.length) return null;
  return <Card title="Sessões de recarga" icon={IconLightning} fullWidth autoHeight scrollableContent={false}><Card.Content>
    <p className="fuel-muted">{fmt(charges.length, 0)} sessões · agrupadas por ativo. Expanda uma linha para consultar as sessões.</p>
    <Table columns={columns} entities={groups} expandedRows={expanded} onExpand={onExpand}
      sortable={{ pageName: 'rendimento-recargas', value: sort, onChange: setSort }}
      flexible={{ pageName: 'rendimento-recargas', columnsPopup: true }}/>
  </Card.Content></Card>;
}