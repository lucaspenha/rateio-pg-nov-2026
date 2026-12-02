# Rateio Praia Grande

Site estático responsivo para consultar as despesas, cotas e parcelas da viagem. A [memória do rateio](./RateioViagemPraiaGrandeNov_26.md) registra os lançamentos e as regras; o fechamento é calculado em centavos por despesa, conforme o critério de arredondamento descrito nela. O total previsto da viagem soma as despesas do mês 1 às parcelas 2/3 e 3/3 dos itens 01 e 22; os valores futuros são estimativas.

## Desenvolvimento

Requer Node.js 20 ou superior e npm.

```sh
npm ci
npm test
npm run build
python3 -m http.server 8000 --directory dist
```

Abra `http://localhost:8000`. O build gera os arquivos estáticos em `dist/`; não é necessário servidor de aplicação. Ícones e fontes usam serviços externos e podem não aparecer sem conexão.

## Deploy na Vercel

Importe o repositório na Vercel. O arquivo `vercel.json` configura o build e o diretório de saída. O site não possui autenticação: as fotos, nomes e valores publicados ficarão visíveis a qualquer pessoa com acesso à URL. Revise as permissões e o consentimento antes de publicar.

A página solicita que mecanismos de busca não a indexem; na Vercel, o cabeçalho `X-Robots-Tag` estende essa orientação a todos os arquivos, inclusive imagens. Essa instrução não impede o acesso direto e depende de cada mecanismo respeitá-la.

A imagem de compartilhamento está em `assets/og-preview.png`. O metadado `og:image` usa o endereço público estável `https://rateio-pg2026.vercel.app/assets/og-preview.png`, sem depender do domínio personalizado selecionado pela Vercel. Se mudar o endereço do projeto, atualize esse metadado e o teste correspondente. Para a prévia aparecer no WhatsApp, a página e a imagem precisam estar acessíveis publicamente, sem proteção de deploy. O WhatsApp pode manter uma versão anterior em cache.

## Alterações no rateio

Mantenha os lançamentos e cotas do `index.html` consistentes com a memória. Os testes verificam os dados, exceções, totais e fechamentos; atualize também os valores documentados sempre que houver mudança. Parcelas futuras pressupõem os mesmos valores, cotas e pagadora dos itens 01 e 22.
