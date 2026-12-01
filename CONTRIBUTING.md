# Guia de Contribuição e Versionamento

## 📌 Padrão de Commits (Conventional Commits)

Cada commit deve seguir o formato:
`<tipo>(<escopo>): <descrição no imperativo>`

Exemplos:
- `feat(overlay): implementar física elástica de expansão`
- `fix(win32): corrigir click-through em áreas transparentes`
- `docs(readme): atualizar instruções de build com Rust`

## 🏷️ Fluxo de Branches e Releases

1. Desenvolvimento contínuo na branch `main` ou feature branches (`feature/nome-da-feature`).
2. Pull Requests devem ser validados pelo CI de lint/build (`.github/workflows/ci.yml`).
3. Releases são marcadas exclusivamente por **Git Tags** (`vX.Y.Z`).

## ✅ Validação local (mesmos passos do CI)

```powershell
npm ci
npx tsc --noEmit
npm run test --if-present
cd src-tauri
cargo fmt --check
cargo clippy --all-targets -- -D warnings
cargo test
```

## 📝 Changelog

Toda mudança visível ao usuário deve ganhar uma entrada na seção `[Unreleased]` do [CHANGELOG.md](./CHANGELOG.md), seguindo o [Keep a Changelog](https://keepachangelog.com/pt-BR/1.0.0/).

## 🤝 Conduta e segurança

Ao participar, você concorda com o [Código de Conduta](./CODE_OF_CONDUCT.md). Vulnerabilidades devem ser reportadas de forma privada conforme o [SECURITY.md](./SECURITY.md).
