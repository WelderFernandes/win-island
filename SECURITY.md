# Política de Segurança

## Versões suportadas

Apenas a versão mais recente publicada em [Releases](https://github.com/WelderFernandes/win-island/releases) recebe correções de segurança.

| Versão  | Suportada |
| ------- | --------- |
| 0.3.x   | ✅        |
| < 0.3   | ❌        |

## Como reportar uma vulnerabilidade

**Não abra uma issue pública para vulnerabilidades.**

Use o reporte privado do GitHub: na aba **Security** do repositório, clique em **Report a vulnerability** ([link direto](https://github.com/WelderFernandes/win-island/security/advisories/new)).

Inclua, se possível:

- versão do win-island e do Windows afetadas;
- descrição do problema e do impacto esperado;
- passos para reproduzir ou prova de conceito;
- sugestão de correção, se houver.

## O que esperar

- Confirmação de recebimento em até **7 dias**.
- Avaliação inicial e plano de correção em até **30 dias**.
- Divulgação coordenada: o advisory e a correção são publicados juntos, com crédito a quem reportou (se desejar).

## Verificando os instaladores

Cada release publica um arquivo `SHA256SUMS.txt` com os hashes dos instaladores `.msi` e `.exe`. Para conferir um download no PowerShell:

```powershell
Get-FileHash .\win-island_0.3.0_x64-setup.exe -Algorithm SHA256
```

Compare o resultado (em minúsculas) com a linha correspondente em `SHA256SUMS.txt`.
