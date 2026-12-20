# YGO Deck Lab

App pessoal de Yu-Gi-Oh!: banco de cartas offline, decks, mão inicial com probabilidades, combos e análise com o Claude (copiando e colando no claude.ai, sem custo de API).

Um único código (`src/`) gera três versões:

| Versão | Pasta | Comando | Saída |
|---|---|---|---|
| **Computador (Windows)** | `electron/` | `npm run dist:win` | `release/` (instalador e portátil) |
| Web / PWA | — | `npm run build` | `dist/` (GitHub Pages) |
| Celular (futuro) | `android/` | ver seção "Celular" | APK |

## Programa para Windows

### Atualização automática
O código fica no GitHub em **Darlon10/ygo-lab**. Cada push na branch `main` faz o GitHub Actions:

1. gerar a versão nova (`1.0.1`, `1.0.2`…);
2. publicar o instalador `YGO-Deck-Lab-Instalador.exe` na página **Releases**.

Toda vez que o programa abre, ele pergunta ao GitHub qual é a versão mais nova. Se houver, baixa em segundo plano e pergunta se você quer reiniciar para atualizar (ou instala quando você fechar). Sem internet, abre a versão que já tem. Decks, combos e imagens não são apagados.

Também dá para procurar na hora em **Configurações → Atualizações → Procurar atualização agora**. O registro fica em `%APPDATA%\ygoapp\atualizacao.log`.

Para instalar do zero: abra **Releases** no GitHub, baixe `YGO-Deck-Lab-Instalador.exe` e execute.

### Gerar o executável no próprio PC (sem publicar)
Abra o **cmd** em `C:\YgoApp` e rode:

```
npm run dist:win
```

Em `C:\YgoApp\release` aparece o **YGO-Deck-Lab-Instalador.exe**, que instala no PC e cria atalho na área de trabalho e no Menu Iniciar.

O Windows pode mostrar "O Windows protegeu o computador" porque o programa não tem assinatura digital. Clique em **Mais informações → Executar assim mesmo**.

### Testar sem gerar o instalador
```
npm run desktop
```

### Onde ficam os dados
- Decks, combos, histórico e banco de cartas: `%APPDATA%\ygoapp`
- Imagens das cartas: `%APPDATA%\ygoapp\imagens-cartas` (cada imagem é baixada uma vez)

O backup (Configurações → Fazer backup) funciona igual em todas as versões, e serve para passar os decks do PC para o celular.

### Se o `npm install` não baixar o Electron
O npm novo não roda scripts de instalação sozinho. Se aparecer erro dizendo que falta o `electron.exe`, rode:
```
node node_modules\electron\install.js
```

## Celular (futuro APK)

O código já detecta a plataforma (`src/platform.ts`). Para gerar o APK com Capacitor, usando o Android Studio:
```
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap init "YGO Deck Lab" com.darlon.ygodecklab --web-dir dist
npm run build
npx cap add android
npx cap sync android
npx cap open android
```
No Android Studio: **Build → Build APK(s)**.

## Versão web (PWA)

## Rodar a versão web no computador

Abra o **Prompt de Comando (cmd)** na pasta do projeto:

```
cd C:\YgoApp
npm install
npm run dev
```

Abra o endereço que aparecer (ex.: `http://localhost:5173`).

> No PowerShell, se aparecer erro de "execução de scripts desabilitada", use `npm.cmd install` e `npm.cmd run dev`, ou rode no cmd.

Na primeira abertura o app baixa todas as cartas (cerca de 15–30 MB). Depois disso funciona offline.

### Testar no celular na mesma rede Wi-Fi

O `npm run dev` já mostra um endereço "Network" (ex.: `http://192.168.0.10:5173`). Abra no navegador do celular para testar.
Para **instalar** como app, o navegador exige HTTPS, então use a hospedagem gratuita abaixo.

## Gerar a versão final

```
npm run build
npm run preview
```

Os arquivos prontos ficam na pasta `dist`.

## Hospedar de graça

### Opção 1 — Netlify (mais simples, sem Git)
1. Rode `npm run build`.
2. Entre em https://app.netlify.com/drop
3. Arraste a pasta `C:\YgoApp\dist` para a página.
4. Pronto: você recebe um endereço `https://….netlify.app`. Para atualizar, gere o build de novo e arraste de novo (no mesmo site, em "Deploys").

### Opção 2 — GitHub Pages (já configurado)
O workflow `.github/workflows/deploy.yml` publica a versão web a cada push na `main` em https://darlon10.github.io/ygo-lab/ (Settings → Pages → Source: **GitHub Actions**).

### Opção 3 — Vercel
Importe o repositório em https://vercel.com/new (framework: Vite). Ele detecta tudo sozinho.

## Instalar no celular

**Android (Chrome):** abra o endereço HTTPS → menu ⋮ → **Instalar app** (ou "Adicionar à tela inicial").
**iPhone (Safari):** abra o endereço → botão Compartilhar → **Adicionar à Tela de Início**.

Cada aparelho tem seus próprios dados. Para levar seus decks do PC para o celular, use **Configurações → Fazer backup** e depois **Restaurar backup** no outro aparelho.

## Como usar

- **Cartas:** busca por nome com filtros (categoria, tipo, atributo, raça, nível, arquétipo). Toque numa carta para ver o texto completo e a banlist TCG.
- **Decks:** crie, renomeie, duplique, exclua, importe/exporte `.ydk`. Toque numa carta do deck para mudar quantidade e marcar como *starter*, *extender*, *hand trap* ou *brick*.
- **Mão:** sorteie 5 (indo primeiro) ou 6 (indo segundo), ou monte manualmente vendo todas as cartas do deck. Mostra:
  - combos cadastrados que a mão consegue fazer;
  - possibilidades sugeridas pelo app (até 1, 2 ou 3 cartas-chave juntas — ajuste em Configurações);
  - probabilidades hipergeométricas de abrir starter, hand trap, sem brick etc.
- **Combos:** biblioteca de combos por deck (cartas-chave, passos, campo final), cartas-chave e pares/trios sugeridos, e a chance de abrir cada combo.
- **Análise com o Claude:** "Copiar para o Claude" monta o pedido com a mão, o deck e o texto completo de cada carta. Cole numa conversa em claude.ai (usa sua assinatura, sem custo extra) e cole a resposta de volta para salvar no histórico ou transformar em combo.
- **Histórico:** todos os combos e análises salvos, com busca por carta ou texto.
- **Configurações:** tema escuro/claro, atualizar banco (só baixa se houver versão nova), limpar imagens, backup/restauração em JSON.

## Regras da API do YGOPRODeck

- O banco é baixado numa única requisição e só é baixado de novo quando `checkDBVer.php` indica versão nova.
- As buscas são feitas no banco local, nunca na API.
- Cada imagem é baixada uma vez, só quando aparece na tela, e fica salva no aparelho. As requisições ficam abaixo de 20 por segundo.

## Estrutura

```
src/
  api.ts            chamadas ao YGOPRODeck + limite de requisições
  db.ts             IndexedDB (Dexie): cartas, decks, combos, histórico, imagens
  cardStore.ts      cartas em memória, download/atualização do banco
  images.ts         cache de imagens
  settings.ts       configurações
  components/       busca, imagem de carta, modal, markdown, marcações
  pages/            Decks, Cartas, Carta, Deck, Histórico, Configurações
  deck/             abas do deck: Cartas, Mão, Combos, Análise
  util/             hipergeométrica, .ydk, regras do deck, combos, prompts, backup
```
