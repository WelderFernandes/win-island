## Descrição

<!-- O que muda e por quê. Referencie issues com "Closes #123". -->

## Tipo de mudança

- [ ] `feat` — nova funcionalidade
- [ ] `fix` — correção de bug
- [ ] `refactor` / `style` — sem mudança de comportamento
- [ ] `docs` / `chore` / `ci`
- [ ] **Breaking change**

## Como foi testado

<!-- Comandos executados, cenários manuais, prints. -->

## Checklist

- [ ] Commits seguem [Conventional Commits](https://www.conventionalcommits.org/)
- [ ] `npx tsc --noEmit` e `npm test` passam
- [ ] `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings` e `cargo test` passam em `src-tauri`
- [ ] Testes adicionados ou atualizados para a mudança
- [ ] `CHANGELOG.md` atualizado na seção `[Unreleased]`
