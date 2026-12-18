# teavm-javac

Compilador de Java que roda no navegador, em WebAssembly, sem servidor.
É o `javac` do OpenJDK e o compilador [TeaVM](https://teavm.org) num módulo só:
o código Java vira bytecode e o bytecode vira um módulo WebAssembly, que roda na hora.

- Projeto: https://github.com/konsoletyper/teavm-javac (Alexey Andreev)
- Arquivos copiados de https://teavm.org/playground/4/ em 18/12/2026
- Licença: Apache 2.0 (`LICENSE-APACHE-2.0`)

Aviso do projeto original: ele usa componentes do OpenJDK, licenciado sob a
GNU General Public License v2 com a Classpath Exception
(https://openjdk.org/legal/gplv2+ce.html). Nenhum código do OpenJDK foi modificado;
ele foi compilado para bytecode e incluído no WebAssembly, como a Classpath Exception permite.

| Arquivo | Para que serve |
|---|---|
| `compiler.wasm` | javac + TeaVM |
| `compiler.wasm-runtime.js` | carregador dos módulos WebAssembly do TeaVM |
| `compile-classlib-teavm.bin` | definições da biblioteca padrão do Java, para o javac |
| `runtime-classlib-teavm.bin` | implementação da biblioteca padrão, para o TeaVM |
