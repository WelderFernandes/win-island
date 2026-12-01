# Changelog

Todas as mudanças notáveis deste projeto serão documentadas neste arquivo.

O formato é baseado no [Keep a Changelog](https://keepachangelog.com/pt-BR/1.0.0/) e este projeto segue [Semantic Versioning (SemVer)](https://semver.org/lang/pt-BR/).

## [Unreleased]
### Added
- **CI de Pull Requests:** workflow `ci.yml` que roda `tsc --noEmit`, testes do frontend, `cargo fmt --check`, `cargo clippy -D warnings` e `cargo test` em `windows-latest`.
- **Checksums dos instaladores:** cada release passa a publicar `SHA256SUMS.txt` com os hashes SHA-256 dos instaladores `.msi` e `.exe`.
- **Governança do projeto:** licença Apache 2.0 (`LICENSE`), `CODE_OF_CONDUCT.md` (Contributor Covenant 2.1), `SECURITY.md`, templates de issue e de Pull Request e badges no README.

### Changed
- **Fluxo de branches:** o trabalho do dia a dia passa a ser integrado na branch `develop`; a `main` só recebe Pull Requests de release (`develop` → `main`).

### Fixed
- **Capas de álbuns:** a capa da faixa atual agora é lida do GSMTC e exibida nos modos compacto e expandido. Ela fica em cache por faixa, para não reler a imagem a cada consulta, e imagens acima de 2 MB são ignoradas.
- **Correção das notas da v0.1.0:** duas funcionalidades listadas na v0.1.0 não estavam de fato ativas naquela versão:
  - *Capas de Álbuns Reais (Artwork):* `get_media_info` sempre retorna `thumbnail_base64: None`, então a capa do álbum nunca é exibida.
  - *Click-through Inteligente:* o comando `set_ignore_cursor_events` existe, mas nunca é acionado, então a janela continua capturando cliques fora da pílula.

## [v0.1.0] - 2026-11-02
### Added
- **Overlay Dinâmico e Sem Bordas:** Janela flutuante no topo da tela com transparência real, sem bordas, `alwaysOnTop` e sem ícone intrusivo no Alt+Tab.
- **Física de Mola do macOS (Spring Physics):** Transições suaves e elásticas entre os estados Compacto e Expandido utilizando Framer Motion.
- **Integração Nativa com GSMTC (Windows Media):** Detecção automática de músicas em reprodução (Spotify, Chrome, Edge, etc.) com controles de Play, Pause, Avançar e Voltar.
- **Capas de Álbuns Reais (Artwork):** Extração de streams de imagem da sessão do Windows e renderização em base64 nos modos compacto e expandido.
- **Click-through Inteligente:** Desativação automática de captura de cursor fora da pílula para permitir cliques nas janelas de fundo.
- **Status do Sistema e Bateria:** Monitoramento de nível de bateria e indicador de carregamento via APIs Win32 Power Management.
- **Pipeline de Release:** Workflow do GitHub Actions para compilação e publicação automática de instaladores `.msi`/`.exe`.
