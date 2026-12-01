# Guia de Contribuição e Versionamento

## 📌 Padrão de Commits (Conventional Commits)

Cada commit deve seguir o formato:
`<tipo>(<escopo>): <descrição no imperativo>`

Exemplos:
- `feat(overlay): implementar física elástica de expansão`
- `fix(win32): corrigir click-through em áreas transparentes`
- `docs(readme): atualizar instruções de build com Rust`

## 🏷️ Fluxo de Branches e Releases

- **`main`**: contém apenas versões lançadas. Só recebe Pull Requests de release.
- **`develop`**: branch de integração. É o alvo de todo o trabalho do dia a dia.
- **Branches de trabalho**: criadas a partir de `develop` (`feat/...`, `fix/...`, `chore/...`, `docs/...`).

1. Crie sua branch a partir de `develop` e abra o Pull Request contra **`develop`** (nunca contra `main`).
2. Pull Requests devem ser validados pelo CI de lint/build (`.github/workflows/ci.yml`).
3. Para lançar uma nova versão, abra um PR de release **`develop` → `main`** contendo o bump de versão (`package.json`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`) e a seção `[Unreleased]` do `CHANGELOG.md` promovida a `[vX.Y.Z]`.
4. Após o merge na `main`, a release é marcada exclusivamente por **Git Tag** (`vX.Y.Z`), que dispara o `release.yml`.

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
