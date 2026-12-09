# Bruno API collection

Collection versionada para testar a API localmente com o Bruno.

## Usando no Bruno

1. Instale o [Bruno](https://github.com/usebruno/bruno).
2. Abra a pasta `bruno/boilerplate-api` como uma collection.
3. Selecione o ambiente `Local`.
4. Inicie a API em `http://localhost:3001`.
5. Execute `Health — API` primeiro.

O login usa os cookies HTTP da própria API. Execute `Auth / Login` e depois `Auth / Me`; o Bruno manterá os cookies da sessão para os próximos requests.

Para testar o CRUD do exemplo, execute `Example / Create`, depois `Example / Get`, `Example / Update` e `Example / Delete`. O request de criação salva o ID em `exampleId` para os requests seguintes.

## Usando o CLI

Instale o CLI:

```bash
npm install -g @usebruno/cli
```

Execute somente os requests marcados como smoke:

```bash
bru run --env Local --tags smoke
```

Execute toda a collection:

```bash
bru run --env Local
```

O arquivo `environments/Local.bru` contém apenas valores locais de exemplo. Não coloque senhas reais na collection; use um `.env` local ou sobrescreva variáveis com `--env-var`.
