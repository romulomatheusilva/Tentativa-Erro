# tentativa&erro

Plataforma web que gamifica o aprendizado de lógica de programação e sintaxe com desafios curtos resolvidos por tentativa e erro. Quando o código falha, o aluno vê o que entrou, o que era esperado, o que saiu e uma explicação em português, e tenta de novo.

**Acesse:** https://tentativa-erro.vercel.app

> **Fase 1:** o jogo inteiro roda no navegador, sem cadastro e sem servidor.

## Tecnologias desta fase

| Parte | Tecnologia |
|---|---|
| Estrutura e estilo | HTML5 e CSS3 puros (Grid, Flexbox, variáveis CSS, `clamp()`, media queries) |
| Lógica | JavaScript puro em ES Modules, sem framework e sem etapa de build |
| Editor de código | [CodeMirror 5](https://codemirror.net/5/) (incluído em `vendor/`) |
| Execução do JavaScript do aluno | **Web Worker** com tempo limite de 2 s |
| Execução do Python do aluno | **[Pyodide](https://pyodide.org)** (CPython compilado para WebAssembly) num Web Worker com tempo limite de 3 s, incluído em `vendor/pyodide/` |
| Execução de HTML/CSS do aluno | **iframe com `sandbox`**, conferido com `querySelector` e `getComputedStyle` |
| Progresso | `localStorage` (XP, nível, sequência de dias e desafios concluídos) |
| Hospedagem | Vercel (site estático) |

## Como funciona

1. Na primeira visita, um teste de nível rápido (que dá pra pular) pergunta o nível do aluno e faz 12 perguntas, 2 por trilha (os três níveis de Python contam como trilhas). Cada acerto libera desafios daquela trilha, sem dar XP, para quem já sabe não começar do zero. Quem acerta tudo de um nível de Python já tem os níveis de baixo liberados, e o resultado diz por qual nível começar.
2. O aluno escolhe uma área e uma trilha: **Comece do zero** (módulos com aula curta antes dos desafios, em JavaScript ou Python; Java com cadeado, em breve), **Web** (HTML, CSS e JavaScript) ou **Python** (iniciante, intermediário e avançado; cada nível abre quando o anterior termina). Java aparece como "em breve". Trilha concluída fica verde, com o selo "Concluída".
3. Escreve, completa ou conserta o código no editor e clica em **Executar** (ou `Ctrl + Enter`).
4. Se travar, a **lâmpada** abre até 3 dicas dentro do próprio editor. As duas primeiras aparecem num balão colado na linha do problema. A última mostra o código certo em cinza (código fantasma), para o aluno digitar ele mesmo. As dicas são de graça; o progresso só registra que o aluno usou dica (o custo fica em `CUSTO_DICA`, em `js/progresso.js`). Depois de 3 falhas, a lâmpada pisca.
5. Cada caso de teste mostra ✓ ou ✗. Nos que falham aparecem o esperado, o obtido e a `explicacao_erro` daquele teste.
6. Passou em todos: ganha XP, a sequência de dias sobe e o próximo desafio é liberado.

### Execução segura no navegador

- **JavaScript:** o código vai para um Web Worker. Cada teste roda num escopo novo. Se o código não terminar em 2 s, o worker é encerrado e o aluno vê *"Seu código demorou demais. Tem um loop que nunca termina?"*. A aba nunca trava.
- **Python:** roda no navegador com o Pyodide, sem servidor. Na primeira vez o navegador baixa uns 10 MB (o Python inteiro) e depois guarda em cache; a tela de desafio já começa a carregar assim que abre. Cada teste roda num espaço novo, e erros como `IndentationError` e `NameError` são explicados em português. Se o código passar de 3 s, o worker é encerrado.
- **HTML/CSS:** o código é renderizado num iframe com `sandbox="allow-same-origin"` (sem scripts). Os testes conferem se o elemento existe, o texto, atributos, quantidade e estilos computados.
- Os erros mais comuns do JavaScript (sintaxe, variável inexistente, falta de `return`) são traduzidos para português.

Os testes rodam no navegador, então dá para burlar. Para um projeto de estudo isso é aceitável, e a validação no servidor fica para depois.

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
js/desafio.js         tela de desafio: editor, execução e resultado
js/inicio.js          página inicial
js/nivelamento.js     perguntas do teste de nível e o que cada acerto libera
data/desafios.json    áreas, trilhas (com aula, nos módulos do zero) → desafios → casos de teste
aula.html, js/aula.js aula curta de cada módulo do zero
vendor/codemirror/    editor de código
vendor/pyodide/       Python para o navegador (licença MPL-2.0)
```

`desafios.json` segue a mesma forma das tabelas planejadas para a Fase 2 (`trilhas`, `desafios`, `casos_teste`), para migrar para o banco sem reescrever o front.

## Rodar localmente

O site usa ES Modules e `fetch`, então precisa de um servidor local (abrir o arquivo direto não funciona):

```bash
npx serve .
# ou
python3 -m http.server 8000
```

## Próximas fases

- **Fase 2:** API em Laravel (PHP 8) com MySQL, login por e-mail e senha, e sincronização do progresso local com a conta. A API vai rodar no Render, Railway ou Fly.io, porque a Vercel não roda Laravel. No plano grátis do Render o servidor "dorme" depois de 15 minutos parado e o primeiro acesso demora alguns segundos.
- **Fase 3:** conquistas, painel admin para cadastrar desafios e a tela "onde os alunos mais erram".
- **Fase 4:** PHP e Java, com execução no servidor. (O Python já roda no navegador.)

## Licença

O código deste projeto é de Romulo Matheus. O CodeMirror é distribuído sob a licença MIT (`vendor/codemirror/LICENSE`) e o Pyodide sob a licença MPL-2.0 ([código-fonte](https://github.com/pyodide/pyodide)).

Os módulos de prática em Python do "Comece do zero" (de Contas do dia a dia até Funções na prática) foram inspirados nos exercícios do curso de Python do [Curso em Vídeo](https://www.cursoemvideo.com/), do professor Gustavo Guanabara. Os enunciados foram reescritos e adaptados para rodar no navegador.
