# win-island 🏝️

[![CI](https://github.com/WelderFernandes/win-island/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/WelderFernandes/win-island/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/WelderFernandes/win-island?sort=semver)](https://github.com/WelderFernandes/win-island/releases/latest)
[![Licença](https://img.shields.io/github/license/WelderFernandes/win-island)](LICENSE)

Dynamic Island fluida, moderna e reativa no estilo macOS/iOS, construída nativamente para o Windows 11 utilizando **Tauri v2**, **Rust** e **React + TypeScript + Framer Motion**.

---

## 🚀 Arquitetura e Tecnologias

- **Frontend / Motion Engine:** React 19, TypeScript, Framer Motion (para dinâmicas de mola/spring physics ultra-fluidas).
- **Core / Backend:** Rust (Tauri v2) para controle de janelas sem borda (*borderless overlay*), transparência real e integração com APIs Win32/WinRT.
- **Integrações de Sistema:**
  - GSMTC (*Global System Media Transport Controls*) para Spotify, navegadores e players de mídia.
  - Controle de volume, bateria e status de rede.
  - Click-through inteligente fora da ilha para não bloquear cliques na tela.

---

## 📋 Pré-requisitos

1. **Node.js** (v18+) e **npm**
2. **Rust & Cargo** (`rustup default stable-x86_64-pc-windows-msvc`)
3. **Microsoft C++ Build Tools** (Visual Studio Installer com a carga de trabalho de desenvolvimento para Desktop com C++)

---

## 🛠️ Como Executar em Desenvolvimento

```powershell
# Instalar dependências
npm install

# Iniciar em modo de desenvolvimento com hot-reload
npm run tauri dev
```

---

## 📦 Padrão de Controle de Versão & Git

Este repositório adota o padrão **[Conventional Commits](https://www.conventionalcommits.org/)**:

- `feat:` Novas funcionalidades (ex.: `feat: adicionar suporte a player do Spotify`)
- `fix:` Correções de bugs (ex.: `fix: corrigir posicionamento em múltiplos monitores`)
- `docs:` Alterações em documentações
- `style:` Formatação e estilo visual sem alteração de lógica
- `refactor:` Refatoração de código
- `chore:` Tarefas de build, dependências ou automações CI/CD

---

## 🏷️ Tags, Releases e CI/CD

O projeto conta com automação via **GitHub Actions** (`.github/workflows/release.yml`).

O trabalho do dia a dia vai para a branch `develop`; a `main` só recebe PRs de release (veja o [CONTRIBUTING.md](CONTRIBUTING.md)).

Para gerar uma nova versão oficial:
1. Em `develop`, atualize a versão no `package.json`, `src-tauri/tauri.conf.json` e `src-tauri/Cargo.toml`, e promova o `[Unreleased]` do `CHANGELOG.md` para `[vX.Y.Z]`:
   ```powershell
   git commit -m "chore(release): bump v0.1.0"
   ```
2. Abra um Pull Request de release **`develop` → `main`** e faça o merge após o CI passar.
3. Na `main` atualizada, crie e envie a tag semântica:
   ```powershell
   git tag v0.1.0
   git push origin v0.1.0
   ```
4. O GitHub Actions iniciará automaticamente o pipeline que compila o instalador (`.msi` / `.exe`) e publica a **GitHub Release** com o changelog gerado automaticamente, junto de um `SHA256SUMS.txt` com os hashes dos instaladores.

Todo Pull Request e todo push em `develop` e `main` passam pelo workflow de CI (`.github/workflows/ci.yml`): type-check, testes, `cargo fmt`, `cargo clippy` e `cargo test`.

---

## 🔒 Privacidade

- Sem conta, sem rastreamento e sem analytics. As preferências ficam em `settings.json`, na pasta de configuração do app no seu computador.
- Chamadas externas, todas opcionais:
  - **IA no texto copiado** (opcional, desligada por padrão): quando você liga Resumir ou Traduzir, o texto reconhecido pelo OCR é enviado à API da Anthropic. A chave fica no Gerenciador de Credenciais do Windows.
  - **Letras sincronizadas** no [LRCLIB](https://lrclib.net): só o título, o artista e a duração da faixa. Dá para desligar em **Configurações → Letras sincronizadas**.
  - **Agenda** do Google Calendar: o app lê os eventos de hoje pelo endereço iCal secreto que você cadastrar. Ele fica só neste computador e só é usado para buscar a sua agenda no próprio Google.
  - **Clima** no [Open-Meteo](https://open-meteo.com): só o nome da cidade que você buscar e, depois, as coordenadas dela. Sem cidade escolhida, nada é enviado.
- O histórico da área de transferência fica desligado por padrão e, ligado, guarda os textos só na memória.

---

## 🤝 Contribuindo

Leia o [CONTRIBUTING.md](CONTRIBUTING.md) e o [Código de Conduta](CODE_OF_CONDUCT.md). Vulnerabilidades devem ser reportadas conforme o [SECURITY.md](SECURITY.md).

---

## 📄 Licença

Distribuído sob a licença [Apache 2.0](LICENSE).
