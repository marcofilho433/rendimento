# Add-in de rendimento de combustível

Página externa para MyGeotab, com filtros de período, grupo, ativo e motorista e duas tabelas:

1. rendimento agregado por motorista;
2. rendimento por motorista e ativo.

## Dados e cálculo

- Usa o objeto API autenticado que o MyGeotab entrega ao Add-in; não guarda credenciais.
- Consulta Trip para distância em km e motorista, e FuelAndEnergyUsed para consumo em litros.
- Relaciona registros do mesmo ativo pela data/hora da viagem. Registros sem correspondência não entram no rendimento; a cobertura é mostrada no rodapé.
- Rendimento = soma da distância ÷ soma dos litros. O limite da consulta é 25.000 registros por entidade e 93 dias por vez.
- O banco é definido no MyGeotab em que o Add-in for instalado; a configuração não troca de banco nem autentica por fora.

## Instalação

1. Hospede os arquivos desta pasta em HTTPS público, sem hífen no caminho absoluto, conforme os requisitos de Add-ins externos do MyGeotab.
2. Atualize items[0].url em manifest.json para a URL pública de index.html.
3. No banco de destino, abra **Administração → Sistema → Configurações do sistema → Add-Ins → Novo Add-In**.
4. Cole o conteúdo de manifest.json, salve e atualize o MyGeotab.

O Add-in usa HTML, CSS e JavaScript puros. Não depende de CDN, biblioteca externa ou segredo de configuração.
