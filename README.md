<p align="center"><img src="img/logo.png" alt="Logo do tentativa&amp;erro: um cérebro vermelho com o símbolo de código &lt;/&gt;" width="120"></p>

# tentativa&erro

Plataforma web que gamifica o aprendizado de lógica de programação e sintaxe com desafios curtos resolvidos por tentativa e erro. Quando o código falha, o aluno vê o que entrou, o que era esperado, o que saiu e uma explicação em português, e tenta de novo.

**Acesse:** https://tentativa-erro.vercel.app

[![Testes](https://github.com/romulomatheusilva/Tentativa-Erro/actions/workflows/testes.yml/badge.svg)](https://github.com/romulomatheusilva/Tentativa-Erro/actions/workflows/testes.yml)

![Resolvendo um desafio: o código falha, a dica aparece na linha do erro, o aluno corrige e ganha XP](docs/img/desafio.gif)

| Página inicial | Trilhas com progresso |
|---|---|
| ![Página inicial](docs/img/inicio.png) | ![Módulos do Comece do zero: um concluído, um em andamento e um trancado](docs/img/trilhas.png) |

| Erro explicado em português | Dica com código fantasma, no celular |
|---|---|
| ![Resultado dos testes com esperado, obtido e explicação](docs/img/erro-explicado.png) | <img src="docs/img/celular-dica.png" alt="Terceira dica mostrando o código certo em cinza, sem poder copiar" width="300"> |

> **Fase 1:** o jogo inteiro roda no navegador, sem cadastro e sem servidor.

## Tecnologias desta fase

| Parte | Tecnologia |
|---|---|
| Estrutura e estilo | HTML5 e CSS3 puros (Grid, Flexbox, variáveis CSS, `clamp()`, media queries) |
| Lógica | JavaScript puro em ES Modules, sem framework e sem etapa de build |
| Editor de código | [CodeMirror 5](https://codemirror.net/5/) (incluído em `vendor/`) |
| Execução do JavaScript do aluno | **Web Worker** com tempo limite de 2 s |
| Execução do Python do aluno | **[Pyodide](https://pyodide.org)** (CPython compilado para WebAssembly) num Web Worker com tempo limite de 3 s, incluído em `vendor/pyodide/` |
| Execução do Java do aluno | **[teavm-javac](https://github.com/konsoletyper/teavm-javac)** (o `javac` do OpenJDK e o [TeaVM](https://teavm.org) em WebAssembly) num Web Worker com tempo limite de 3 s, incluído em `vendor/teavm-javac/` |
| Execução de HTML/CSS do aluno | **iframe com `sandbox`**, conferido com `querySelector` e `getComputedStyle` |
| Progresso | `localStorage` (XP, nível, sequência de dias e desafios concluídos) |
| Hospedagem | Vercel (site estático) |

## Como funciona

1. Na primeira visita, um teste de nível rápido (que dá pra pular) pergunta o nível do aluno e faz 12 perguntas, 2 por trilha (os três níveis de Python contam como trilhas). Cada acerto libera desafios daquela trilha, sem dar XP, para quem já sabe não começar do zero. Quem acerta tudo de um nível de Python já tem os níveis de baixo liberados, e o resultado diz por qual nível começar.
2. O aluno escolhe uma área e uma trilha: **Comece do zero** (módulos com aula curta antes dos desafios, em JavaScript, Python ou Java), **Web** (HTML, CSS e JavaScript), **Python** ou **Java** (os dois em iniciante, intermediário e avançado; cada nível abre quando o anterior termina). Trilha concluída fica verde, com o selo "Concluída".
3. Escreve, completa ou conserta o código no editor e clica em **Executar** (ou `Ctrl + Enter`).
4. Se travar, a **lâmpada** abre até 3 dicas dentro do próprio editor. As duas primeiras aparecem num balão colado na linha do problema. A última mostra o código certo em cinza (código fantasma), para o aluno digitar ele mesmo. As dicas são de graça; o progresso só registra que o aluno usou dica (o custo fica em `CUSTO_DICA`, em `js/progresso.js`). Depois de 3 falhas, a lâmpada pisca.
5. Cada caso de teste mostra ✓ ou ✗. Nos que falham aparecem o esperado, o obtido e a `explicacao_erro` daquele teste.
6. Passou em todos: ganha XP, a sequência de dias sobe e o próximo desafio é liberado.

### Execução segura no navegador

- **JavaScript:** o código vai para um Web Worker. Cada teste roda num escopo novo. Se o código não terminar em 2 s, o worker é encerrado e o aluno vê *"Seu código demorou demais. Tem um loop que nunca termina?"*. A aba nunca trava.
- **Python:** roda no navegador com o Pyodide, sem servidor. Na primeira vez o navegador baixa uns 10 MB (o Python inteiro) e depois guarda em cache; a tela de desafio já começa a carregar assim que abre. Cada teste roda num espaço novo, e erros como `IndentationError` e `NameError` são explicados em português. Se o código passar de 3 s, o worker é encerrado.
- **Java:** também roda no navegador, sem servidor. O `javac` do OpenJDK compila o código para bytecode e o TeaVM transforma o bytecode num módulo WebAssembly, que roda na hora, tudo dentro de um Web Worker. Na primeira vez o navegador baixa uns 7,5 MB e depois guarda em cache. Cada execução leva cerca de meio segundo. Os testes chamam os métodos do aluno (`Main.somar(2, 3)`), criam objetos e chamam métodos, ou conferem o que o `main` mostra na tela. Erros do `javac` (falta de `;`, tipos que não combinam, `return` faltando) e exceções (`ArithmeticException`, `NullPointerException`...) são explicados em português. O tempo limite de 3 s começa a contar depois que o código compila. Precisa de um navegador com WebAssembly GC (Chrome e Edge 119+, Firefox 120+, Safari 18.2+).
- **HTML/CSS:** o código é renderizado num iframe com `sandbox="allow-same-origin"` (sem scripts). O documento do iframe também leva uma Content-Security-Policy `default-src 'none'`, então o HTML e o CSS do aluno não conseguem buscar nada na internet (imagens, fontes ou folhas de estilo externas). Os testes conferem se o elemento existe, o texto, atributos, quantidade e estilos computados.
- Os erros mais comuns do JavaScript (sintaxe, variável inexistente, falta de `return`) são traduzidos para português.

#### Segurança

O código do aluno roda só no navegador dele, nunca num servidor, e não há login nem dados de outras pessoas no site. Por isso o risco principal é o código do aluno travar a página ou fazer requisições para fora. O que protege contra isso:

| Risco | Proteção |
|---|---|
| Loop infinito travando a aba | Web Workers com tempo limite (2 s no JavaScript, 3 s no Python e no Java); o worker é encerrado |
| HTML do aluno rodando scripts | iframe com `sandbox` sem `allow-scripts` |
| HTML/CSS do aluno chamando outros sites | CSP `default-src 'none'` dentro do iframe |
| Texto dos desafios ou saída do aluno virando HTML | tudo passa por `escaparHtml` antes de entrar na página |
| Site embutido em outro, scripts de terceiros, conexões para fora | cabeçalhos em `vercel.json`: Content-Security-Policy (só scripts do próprio site, `connect-src 'self'`, `frame-ancestors 'none'`), `X-Content-Type-Options`, `Referrer-Policy` e `Permissions-Policy` |

Limites conhecidos: a CSP precisa de `'unsafe-eval'` (o corretor de JavaScript usa `new Function`) e de `'wasm-unsafe-eval'` (o Python e o Java rodam em WebAssembly). E como a correção acontece no navegador, um aluno que queira burlar consegue marcar um desafio como feito; o progresso é só dele, então isso não afeta ninguém. A validação no servidor entra na Fase 2.

### Nível

Para passar do nível N para o N+1 são necessários **100 × N XP**. O XP de um desafio só conta na primeira vez que ele é concluído. A sequência conta dias seguidos com pelo menos um desafio concluído.

## Estrutura

```
index.html            página inicial (hero e trilhas)
nivelamento.html      teste de nível antes de começar
desafio.html          tela de desafio (?id=js-1)
css/estilo.css        identidade visual
js/progresso.js       XP, nível e sequência no localStorage
js/desafios.js        carrega desafios.json, ordem e desbloqueio
js/executores.js      executor de JS (Web Worker) e de HTML/CSS (iframe)
js/worker-js.js       código que roda dentro do Web Worker de JavaScript
js/worker-py.js       Web Worker que carrega o Pyodide e roda o Python
js/worker-java.js     Web Worker que compila e roda o Java (teavm-javac)
js/desafio.js         tela de desafio: editor, execução e resultado
js/inicio.js          página inicial
js/nivelamento.js     perguntas do teste de nível e o que cada acerto libera
tests/                testes automatizados (node --test)
docs/img/             prints e GIF deste README
img/                  logo, ícones e imagem de compartilhamento
site.webmanifest      nome e ícones para instalar no celular
vercel.json           cabeçalhos de cache e de segurança
data/desafios.json    áreas, trilhas (com aula, nos módulos do zero) → desafios → casos de teste
aula.html, js/aula.js aula curta de cada módulo do zero
vendor/codemirror/    editor de código
vendor/pyodide/       Python para o navegador (licença MPL-2.0)
vendor/teavm-javac/   compilador de Java para o navegador (licença Apache 2.0)
```

`desafios.json` segue a mesma forma das tabelas planejadas para a Fase 2 (`trilhas`, `desafios`, `casos_teste`), para migrar para o banco sem reescrever o front.

## Rodar localmente

Precisa do [Node.js](https://nodejs.org) 20 ou mais novo (ou só do Python 3, se não for rodar os testes). Não há dependências para instalar nem etapa de build.

```bash
git clone https://github.com/romulomatheusilva/Tentativa-Erro.git
cd Tentativa-Erro
npm start          # abre em http://localhost:8080
```

O site usa ES Modules, `fetch` e Web Workers, então precisa ser servido por HTTP: abrir o `index.html` direto pelo arquivo não funciona. Sem Node, `python3 -m http.server 8080` serve do mesmo jeito.

O progresso fica no `localStorage` do navegador. Para começar do zero, limpe os dados do site em `localhost` nas ferramentas do navegador.

## Testes

```bash
npm test
```

Usa o executor de testes do próprio Node (`node --test`), sem bibliotecas, e roda no GitHub Actions a cada push. São mais de 130 testes, em cerca de um minuto (a maior parte é compilar e rodar cada desafio de Java):

- **Progresso** (`tests/progresso.test.js`): XP só na primeira conclusão, fórmula de nível, sequência de dias (incluindo pular um dia), progresso salvo e recarregado, `localStorage` corrompido ou bloqueado.
- **Desbloqueio** (`tests/desafios.test.js`): só o primeiro desafio da trilha começa aberto, trilhas que requerem outra, teste de nível liberando desafios, próximo desafio sugerido e escolha de linguagem no Comece do zero.
- **Corretor de JavaScript** (`tests/worker-js.test.js`): comparação de texto sem ligar para acento e pontuação, mensagens de erro em português, escopo novo a cada teste e tempo limite contra loop infinito.
- **Todos os desafios** (`tests/dados.test.js`): para cada desafio de JavaScript, Python e Java, o código inicial precisa falhar e o código da 3ª dica precisa passar. O Python e o Java rodam no mesmo Pyodide e no mesmo teavm-javac do site, dentro de uma `worker_thread` do Node. Também confere ids únicos e as 3 dicas de cada desafio.
- **Isolamento do HTML** (`tests/executores.test.js`): o iframe do aluno sai com a política que bloqueia a internet.

## Próximas fases

- **Fase 2:** API em Laravel (PHP 8) com MySQL, login por e-mail e senha, e sincronização do progresso local com a conta. A API vai rodar no Render, Railway ou Fly.io, porque a Vercel não roda Laravel. No plano grátis do Render o servidor "dorme" depois de 15 minutos parado e o primeiro acesso demora alguns segundos.
- **Fase 3:** conquistas, painel admin para cadastrar desafios e a tela "onde os alunos mais erram".
- **Fase 4:** PHP, com execução no servidor. (O Python e o Java já rodam no navegador.)

## Licença

O código deste projeto é de Romulo Matheus. O CodeMirror é distribuído sob a licença MIT (`vendor/codemirror/LICENSE`), o Pyodide sob a licença MPL-2.0 ([código-fonte](https://github.com/pyodide/pyodide)) e o teavm-javac sob a licença Apache 2.0 (`vendor/teavm-javac/`; ele inclui o `javac` do OpenJDK, GPLv2 com Classpath Exception).

### Créditos do conteúdo de Java

Os desafios de Java foram escritos com texto próprio, a partir dos temas e exercícios destes repositórios:

- [GuillaumeFalourd/java-exercices](https://github.com/GuillaumeFalourd/java-exercices) (licença Apache 2.0): listas de estrutura sequencial, decisão e repetição, e os exercícios de orientação a objetos (conta bancária, pessoa, elevador, herança).
- [paulorievrs/java4noobs](https://github.com/paulorievrs/java4noobs): a ordem dos assuntos, do primeiro programa a coleções, herança, interfaces e polimorfismo.
