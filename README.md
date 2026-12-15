# Add-in de rendimento de combustível

Painel externo do MyGeotab com filtros de período, grupo, ativo e motorista. Apresenta rendimento por motorista e por motorista e ativo.

## Dados e cálculo

- Usa a API autenticada do MyGeotab, sem armazenar credenciais.
- Consulta Trip e FuelAndEnergyUsed e associa os registros do mesmo ativo por horário de término, com tolerância de um segundo.
- Rendimento é a soma da distância em km dividida pela soma dos litros. Registros sem correspondência são excluídos e a cobertura é exibida.
- A consulta limita o período a 93 dias e solicita até 25.000 registros por entidade. O painel avisa quando esse limite é atingido.

## Tabelas

Os cabeçalhos permitem ordenar em ambas as direções. A engrenagem permite exibir ou ocultar colunas. As tabelas usam Table e Pill do Zenith 3.19.2.

O perigo indica atenção ao baixo rendimento em relação à média ponderada da consulta. A média considera os filtros de período, grupo e ativo antes do filtro de motorista.

- Alto abaixo de 80% da média.
- Médio de 80% até menos de 100%.
- Baixo a partir de 100%.
- Sem dados quando há menos de três viagens associadas ou falta uma média válida.

A classificação é uma referência operacional relativa. Diferenças de veículo, rota e carga podem afetar a comparação.

## Desenvolvimento

Execute `npm ci`, `npm test` e `npm run build`. O build gera tables.js e tables.css, publicados junto aos demais arquivos.

## Instalação

O banco é definido pela instalação no MyGeotab. O manifesto em manifest.json aponta para a página pública do GitHub Pages. Em Configurações do sistema, na aba Add-Ins, atualize a configuração e salve.
