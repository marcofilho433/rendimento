(function () {
  "use strict";
  const byId = (id) => document.getElementById(id);
  const state = { api: null, pageState: null, groups: [], devices: [], groupDevices: null, groupDeviceGroupId: null, users: [], trips: [], fuel: [], focused: false, request: 0 };
  const esc = (value) => String(value == null ? "" : value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
  const refId = (ref) => ref && typeof ref === "object" ? ref.id : ref || "";
  const fmt = (value, digits) => new Intl.NumberFormat("pt-BR", { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value);
  const setStatus = (message, kind) => { byId("status").textContent = message; byId("status").dataset.kind = kind || ""; };

  function localDateText(date) {
    const pad = (value) => String(value).padStart(2, "0");
    return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate());
  }
  function setDefaultDates() {
    const end = new Date();
    const start = new Date(end.getTime() - 29 * 86400000);
    byId("date-from").value = localDateText(start);
    byId("date-to").value = localDateText(end);
  }
  function setOptions(select, items, label, keep) {
    const previous = keep === undefined ? select.value : keep;
    select.innerHTML = '<option value="">' + esc(label) + "</option>" + items.map((item) => '<option value="' + esc(item.id) + '">' + esc(item.name) + "</option>").join("");
    if (items.some((item) => item.id === previous)) select.value = previous;
  }
  function selectedOrgGroups() {
    const groupFilter = state.pageState && typeof state.pageState.getGroupFilter === "function" ? state.pageState.getGroupFilter() : [];
    return Array.isArray(groupFilter) ? groupFilter.map(refId).filter(Boolean) : [];
  }
  function loadDimensions() {
    const orgGroups = selectedOrgGroups();
    const deviceSearch = orgGroups.length ? { groups: orgGroups.map((id) => ({ id: id })) } : {};
    return new Promise((resolve, reject) => state.api.multiCall([
      ["Get", { typeName: "Group", search: {}, resultsLimit: 10000 }],
      ["Get", { typeName: "Device", search: deviceSearch, resultsLimit: 10000 }],
      ["Get", { typeName: "User", search: {}, resultsLimit: 10000 }]
    ], resolve, reject));
  }
  function updateDimensions(result) {
    state.groups = (result[0] || []).map((group) => ({ id: group.id, name: group.name || "Grupo sem nome" })).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
    state.devices = result[1] || [];
    state.users = result[2] || [];
    const priorGroup = byId("group-filter").value;
    setOptions(byId("group-filter"), state.groups, "Todos os grupos", priorGroup);
    updateAssetOptions();
    updateDriverOptions();
  }
  function loadGroupDevices(groupId) {
    return new Promise((resolve, reject) => state.api.call("Get", {
      typeName: "Device",
      search: { groups: [{ id: groupId }] },
      resultsLimit: 10000
    }, resolve, reject)).then((devices) => {
      state.groupDevices = devices || [];
      state.groupDeviceGroupId = groupId;
      if (byId("group-filter").value === groupId) updateAssetOptions();
    });
  }
  function updateAssetOptions() {
    const groupId = byId("group-filter").value;
    const devices = groupId
      ? (state.groupDeviceGroupId === groupId ? state.groupDevices || [] : [])
      : state.devices;
    const assets = devices
      .map((device) => ({ id: device.id, name: device.name || device.id }))
      .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
    setOptions(byId("asset-filter"), assets, "Todos os ativos");
  }
  function userName(id) {
    const user = state.users.find((item) => item.id === id);
    return user ? ((user.firstName || "") + " " + (user.lastName || "")).trim() || user.name || id : id;
  }
  function updateDriverOptions() {
    const ids = Array.from(new Set(state.trips.map((trip) => refId(trip.driver)).filter(Boolean)));
    const drivers = ids.map((id) => ({ id: id, name: userName(id) })).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
    setOptions(byId("driver-filter"), drivers, "Todos os motoristas");
  }
  function getRange() {
    const from = byId("date-from").value;
    const to = byId("date-to").value;
    if (!from || !to || from > to) throw new Error("Informe um período válido.");
    const start = new Date(from + "T00:00:00");
    const end = new Date(to + "T23:59:59.999");
    if ((end - start) / 86400000 > 92) throw new Error("Selecione um período de até 93 dias por consulta.");
    return { fromDate: start.toISOString(), toDate: end.toISOString() };
  }
  function refreshData() {
    if (!state.api || !state.focused) return;
    let range;
    try { range = getRange(); } catch (error) { setStatus(error.message, "error"); return; }
    const requestId = ++state.request;
    const orgGroups = selectedOrgGroups();
    const selectedGroup = byId("group-filter").value;
    const selectedAsset = byId("asset-filter").value;
    const selectedDriver = byId("driver-filter").value;
    const groupIds = selectedGroup ? [selectedGroup] : orgGroups;
    if (selectedGroup && state.groupDeviceGroupId !== selectedGroup) {
      setStatus("Carregando ativos do grupo selecionado…", "");
      byId("refresh-button").disabled = true;
      loadGroupDevices(selectedGroup).then(() => {
        if (!state.focused || byId("group-filter").value !== selectedGroup) return;
        byId("refresh-button").disabled = false;
        refreshData();
      }).catch((error) => {
        if (!state.focused) return;
        byId("refresh-button").disabled = false;
        setStatus("Falha ao carregar ativos do grupo: " + (error && error.message ? error.message : String(error)), "error");
      });
      return;
    }
    let deviceSearch;
    if (selectedAsset) deviceSearch = { id: selectedAsset };
    else if (groupIds.length) deviceSearch = { groups: groupIds.map((id) => ({ id: id })) };
    const fuelSearch = Object.assign({}, range);
    if (deviceSearch) fuelSearch.deviceSearch = deviceSearch;
    const tripSearch = Object.assign({}, range, { includeOverlappedTrips: true });
    if (selectedAsset) tripSearch.deviceSearch = { id: selectedAsset };
    setStatus("Buscando viagens e consumo no MyGeotab…", "");
    byId("refresh-button").disabled = true;
    state.api.multiCall([
      ["Get", { typeName: "Trip", search: tripSearch, resultsLimit: 25000 }],
      ["Get", { typeName: "FuelAndEnergyUsed", search: fuelSearch, resultsLimit: 25000 }]
    ], (result) => {
      if (requestId !== state.request || !state.focused) return;
      state.trips = result[0] || [];
      state.fuel = result[1] || [];
      updateDriverOptions();
      byId("period-label").textContent = "· " + byId("date-from").value.split("-").reverse().join("/") + " a " + byId("date-to").value.split("-").reverse().join("/");
      renderReport();
      const capped = state.trips.length >= 25000 || state.fuel.length >= 25000;
      setStatus(capped ? "A consulta atingiu o limite de 25.000 registros; reduza o período para completar a análise." : state.trips.length.toLocaleString("pt-BR") + " viagens e " + state.fuel.length.toLocaleString("pt-BR") + " registros de combustível consultados.", capped ? "error" : "success");
      byId("refresh-button").disabled = false;
    }, (error) => {
      if (requestId !== state.request || !state.focused) return;
      byId("refresh-button").disabled = false;
      setStatus("Falha ao consultar dados: " + (error && error.message ? error.message : String(error)), "error");
      clearReport();
    });
  }
  function filteredTrips() {
    const groupId = byId("group-filter").value;
    const assetId = byId("asset-filter").value;
    const driverId = byId("driver-filter").value;
    const orgGroups = selectedOrgGroups();
    return state.trips.filter((trip) => {
      const deviceId = refId(trip.device);
      if (assetId && deviceId !== assetId) return false;
      if (groupId && !(state.groupDeviceGroupId === groupId && (state.groupDevices || []).some((item) => item.id === deviceId))) return false;
      if (!groupId && orgGroups.length && !state.devices.some((item) => item.id === deviceId)) return false;
      return true;
    });
  }
  function matchFuel(trips) {
    const tripsByDevice = new Map();
    const fuelByDevice = new Map();
    trips.forEach((trip) => { const id = refId(trip.device); if (!tripsByDevice.has(id)) tripsByDevice.set(id, []); tripsByDevice.get(id).push(trip); });
    state.fuel.forEach((record) => { const id = refId(record.device); if (!fuelByDevice.has(id)) fuelByDevice.set(id, []); fuelByDevice.get(id).push(record); });
    const matches = [];
    const used = new Set();
    tripsByDevice.forEach((vehicleTrips, deviceId) => {
      const records = (fuelByDevice.get(deviceId) || []).slice().sort((a, b) => Date.parse(a.dateTime) - Date.parse(b.dateTime));
      vehicleTrips.forEach((trip) => {
        const start = Date.parse(trip.start);
        const stop = Date.parse(trip.stop || trip.nextTripStart);
        let bestIndex = -1;
        let bestDelta = Infinity;
        records.forEach((record, index) => {
          if (used.has(deviceId + ":" + index)) return;
          const time = Date.parse(record.dateTime);
          if (!Number.isFinite(time) || !Number.isFinite(start) || !Number.isFinite(stop) || time < start - 60000 || time > stop + 6 * 3600000) return;
          const delta = Math.abs(time - stop);
          if (delta < bestDelta) { bestDelta = delta; bestIndex = index; }
        });
        if (bestIndex < 0) return;
        const record = records[bestIndex];
        used.add(deviceId + ":" + bestIndex);
        const km = Number(trip.distance);
        const liters = Number(record.totalFuelUsed);
        if (Number.isFinite(km) && km > 0 && Number.isFinite(liters) && liters > 0) {
          matches.push({ driverId: refId(trip.driver) || "unknown", deviceId: deviceId, km: km, liters: liters });
        }
      });
    });
    return { rows: matches, unmatched: Math.max(0, state.fuel.length - used.size), trips: trips.length };
  }
  function aggregate(rows, keyNames) {
    const result = new Map();
    rows.forEach((row) => {
      const key = keyNames.map((name) => row[name]).join("\u0000");
      if (!result.has(key)) { const item = { km: 0, liters: 0, trips: 0 }; keyNames.forEach((name) => { item[name] = row[name]; }); result.set(key, item); }
      const item = result.get(key); item.km += row.km; item.liters += row.liters; item.trips += 1;
    });
    return Array.from(result.values()).sort((a, b) => (b.km / b.liters) - (a.km / a.liters));
  }
  function renderRows(target, rows, columns, emptyLabel) {
    if (!rows.length) { target.innerHTML = '<tr><td colspan="' + columns.length + '" class="fuel-empty">' + esc(emptyLabel) + "</td></tr>"; return; }
    target.innerHTML = rows.map((row) => "<tr>" + columns.map((column) => '<td class="' + (column.className || "") + '">' + column.render(row) + "</td>").join("") + "</tr>").join("");
  }
  function clearReport() {
    ["kpi-efficiency", "kpi-distance", "kpi-fuel", "kpi-coverage", "driver-count", "asset-count"].forEach((id) => { byId(id).textContent = "—"; });
    renderRows(byId("driver-rows"), [], [1, 2, 3, 4, 5], "Nenhum dado disponível.");
    renderRows(byId("asset-rows"), [], [1, 2, 3, 4, 5], "Nenhum dado disponível.");
  }
  function renderReport() {
    const availableTrips = filteredTrips();
    const allMatches = matchFuel(availableTrips);
    const selectedDriver = byId("driver-filter").value;
    const result = selectedDriver ? {
      rows: allMatches.rows.filter((row) => row.driverId === selectedDriver),
      unmatched: null,
      trips: availableTrips.filter((trip) => refId(trip.driver) === selectedDriver).length
    } : allMatches;
    const drivers = aggregate(result.rows, ["driverId"]);
    const assets = aggregate(result.rows, ["driverId", "deviceId"]);
    const total = result.rows.reduce((sum, row) => ({ km: sum.km + row.km, liters: sum.liters + row.liters }), { km: 0, liters: 0 });
    byId("kpi-efficiency").textContent = total.liters ? fmt(total.km / total.liters, 2) + " km/L" : "—";
    byId("kpi-distance").textContent = fmt(total.km, 0) + " km";
    byId("kpi-fuel").textContent = fmt(total.liters, 1) + " L";
    byId("kpi-coverage").textContent = result.rows.length.toLocaleString("pt-BR") + " / " + result.trips.toLocaleString("pt-BR");
    byId("driver-count").textContent = drivers.length + " motoristas";
    byId("asset-count").textContent = assets.length + " combinações";
    renderRows(byId("driver-rows"), drivers, [
      { render: (row) => esc(userName(row.driverId)) },
      { className: "numeric", render: (row) => fmt(row.km, 1) + " km" },
      { className: "numeric", render: (row) => fmt(row.liters, 1) + " L" },
      { className: "numeric fuel-efficiency", render: (row) => fmt(row.km / row.liters, 2) + " km/L" },
      { className: "numeric", render: (row) => row.trips.toLocaleString("pt-BR") }
    ], "Sem viagens com dados de combustível no período.");
    const deviceNames = new Map(state.devices.map((device) => [device.id, device.name || device.id]));
    renderRows(byId("asset-rows"), assets, [
      { render: (row) => esc(userName(row.driverId)) },
      { render: (row) => esc(deviceNames.get(row.deviceId) || row.deviceId) },
      { className: "numeric", render: (row) => fmt(row.km, 1) + " km" },
      { className: "numeric", render: (row) => fmt(row.liters, 1) + " L" },
      { className: "numeric fuel-efficiency", render: (row) => fmt(row.km / row.liters, 2) + " km/L" }
    ], "Sem combinações com dados de combustível no período.");
    const coverage = result.trips ? Math.round(result.rows.length / result.trips * 100) : 0;
    const unmatchedText = result.unmatched === null ? "" : "; " + result.unmatched.toLocaleString("pt-BR") + " registro(s) sem correspondência foram excluídos";
    byId("coverage-note").innerHTML = "Fonte: viagens e eventos FuelAndEnergyUsed do MyGeotab. Rendimento = distância percorrida ÷ litros consumidos. <span class=\"" + (coverage < 95 ? "fuel-warning" : "") + "\">Cobertura: " + coverage + "% das viagens têm consumo associado" + unmatchedText + ".</span>";
  }
  function focus(api, pageState) {
    if (api) state.api = api;
    if (pageState) state.pageState = pageState;
    state.focused = true;
    byId("refresh-button").disabled = true;
    setStatus("Carregando grupos, ativos e motoristas…", "");
    loadDimensions().then((result) => {
      if (!state.focused) return;
      updateDimensions(result);
      byId("refresh-button").disabled = false;
      refreshData();
    }).catch((error) => {
      if (!state.focused) return;
      byId("refresh-button").disabled = false;
      setStatus("Falha ao carregar filtros do MyGeotab: " + (error && error.message ? error.message : String(error)), "error");
    });
  }
  ["date-from", "date-to", "group-filter", "asset-filter", "driver-filter"].forEach((id) => byId(id).addEventListener("change", () => {
    if (id === "group-filter") updateAssetOptions();
    refreshData();
  }));
  byId("refresh-button").addEventListener("click", refreshData);
  setDefaultDates();
  if (window.geotab && window.geotab.addin) {
    window.geotab.addin.fuelmanager = function () {
      return {
        initialize(api, pageState, callback) { state.api = api; state.pageState = pageState; callback(); },
        focus: focus,
        blur() { state.focused = false; state.request += 1; }
      };
    };
  } else {
    setStatus("Abra este painel pelo MyGeotab para carregar dados da base ativa.", "");
  }
})();
