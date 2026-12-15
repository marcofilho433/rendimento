# Painel de rendimento de combustível

Add-In do MyGeotab com filtros de período, grupo, ativo e motorista. A interface utiliza componentes Zenith 3.19.2 para cartões, filtros, alertas, tabelas e indicadores de perigo.

## Navegação

A aba Principal abre com a tabela por motorista. Combustão reúne indicadores em litros e dados do tanque. Elétricos reúne consumo em kWh, recargas e bateria. Os filtros de período, grupo, ativo e motorista são compartilhados. Recargas e bateria não são atribuídas ao motorista.

## Indicadores

- Rendimento ponderado em km/L, distância e litros associados às viagens.
- Cobertura das viagens, contagem de medições, estimativas e registros excluídos.
- Evolução diária, distância por ativo e combustível em marcha lenta quando disponível.
- Nível do tanque por ativo, com a última leitura do período e o volume estimado.
- Tabelas por motorista e por motorista/ativo com ordenação e seleção de colunas.

## Consumo e nível do tanque

A medição de FuelAndEnergyUsed tem prioridade. A associação usa o ativo e o horário de término da viagem, com tolerância de um segundo. O período considera o término das viagens no fuso de São Paulo.

Quando não há consumo positivo e a opção de estimativas está habilitada, o painel consulta DiagnosticFuelLevelId e a capacidade cadastrada no ativo. A queda percentual é convertida em litros pela fórmula capacidade × queda percentual ÷ 100.

Os níveis nos limites da viagem são interpolados entre leituras a até 10 minutos de cada limite. A estimativa é descartada quando há aumento superior a 5 pontos percentuais, lacunas acima de 20 minutos ou queda inexistente. A precisão depende do sensor. Abastecimentos menores e oscilações podem afetar a estimativa.

A média usa a soma da distância dividida pela soma dos litros considerados. As estimativas entram na média quando habilitadas e são identificadas na cobertura e nas tabelas. O usuário pode desabilitá-las para consultar apenas medições diretas. O combustível em marcha lenta utiliza apenas registros com esse dado.

## Classificação

O perigo representa atenção ao baixo rendimento. A classificação exige três viagens e compara com a média ponderada no escopo de período, grupo e ativo. Nas linhas por ativo, a referência é a média do próprio ativo. Alto abaixo de 80% da média, médio de 80% a menos de 100%, baixo a partir da média.

## Desenvolvimento

Execute `npm ci`, `npm test` e `npm run build`. O build gera app.js e app.css. A aplicação consulta a API autenticada do MyGeotab, sem guardar credenciais.

## Publicação

O GitHub Pages publica a raiz da branch main. O arquivo manifest.json contém a configuração do Add-In. Atualize a configuração existente na base desejada para a URL versionada após a publicação.

## Veículos elétricos

Quando houver telemetria, o painel apresenta energia usada nas viagens, kWh/km, km/kWh, energia em marcha lenta e evolução diária. Os indicadores usam apenas viagens com distância e energia positiva associadas. Veículos híbridos podem aparecer nas análises de litros e de energia.

As recargas usam ChargeEvent e mostram energia na interface do carregador, tipo, carga inicial e final e indicação de estimativa. Essa energia pode diferir da energia usada nas viagens por perdas e períodos diferentes. Filtros de motorista não se aplicam a recargas ou estado da bateria.

A seção de bateria usa a última leitura disponível de EVStatusInfo, com horários e autonomia estimada. A leitura é atual e pode estar desatualizada em relação ao período escolhido.