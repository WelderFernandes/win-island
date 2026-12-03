# Changelog

Todas as mudanças notáveis deste projeto serão documentadas neste arquivo.

O formato é baseado no [Keep a Changelog](https://keepachangelog.com/pt-BR/1.0.0/) e este projeto segue [Semantic Versioning (SemVer)](https://semver.org/lang/pt-BR/).

## [Unreleased]

### Added
- **Cor de destaque:** em Configurações → Aparência, escolha Automática (a cor da capa do álbum, como antes) ou uma cor fixa (rosa, azul, verde, laranja ou roxo) para a barra de progresso, o equalizador, a capa do notch em descanso e os botões do player.
- **IA no texto copiado (opcional, desligada por padrão):** depois do Ctrl+Alt+T, o texto pode ser resumido ou traduzido pela API da Anthropic, e o resultado vai para a área de transferência. A chave de API fica no Gerenciador de Credenciais do Windows. Sem ação ligada, o texto nunca sai do computador.
- **Calculadora de prazos (CPC/CLT):** nova página no notch que estima a data-limite a partir da publicação ou intimação, em dias úteis ou corridos, com feriados nacionais fixos, Carnaval e Corpus Christi; feriados locais e recesso ou suspensão são informados por você. É uma estimativa para conferência, não é salva e começa escondida (ative em Configurações → Páginas).

## [v0.5.0] - 2026-12-02
### Added
- **Atualizações:** o app checa novas versões ao abrir e a cada 6 horas (desligável em Configurações). Quando há uma versão nova, Configurações mostra as notas e o botão "Atualizar e reiniciar"; a instalação é sempre sua escolha.


## [v0.4.0] - 2026-12-02
### Changed
- **Configurações:** redesenhadas em barra lateral, no estilo do macOS, com painéis animados.
- **Setas do card:** aparecem ao passar o mouse sobre o card para trocar de página, e somem ao sair.
- **Barra de progresso:** do player um pouco mais baixa.

### Fixed
- **Clique:** a engrenagem e o botão de fechar voltam a responder com o carrossel de páginas ativo.
- **Páginas novas aparecem para quem já salvou as configurações:** páginas adicionadas numa versão nova entram no fim da lista uma vez; as que você escondeu continuam escondidas.
### Added
- **Páginas no notch:** o player expandido ganhou uma barra de abas (Música, Tarefas, Pomodoro e Água). Nas configurações dá para esconder páginas e mudar a ordem; a de música está sempre presente.
- **Tarefas:** lista do dia salva no computador. Um horário no fim do texto ("Reunião 15:00") vira lembrete, e as tarefas com horário aparecem primeiro.
- **Pomodoro:** ciclos de foco e pausa com iniciar, pausar e reiniciar, e o total de foco do dia. As durações ficam nas configurações.
- **Água:** meta diária, "+1 copo", desfazer e um lembrete a cada intervalo configurável, nunca entre 22h e 8h e só até bater a meta.
- **Copiar texto da tela (OCR):** Ctrl+Alt+T fotografa o monitor do cursor, você arrasta uma área e o texto é reconhecido pelo OCR do próprio Windows (offline) e copiado. Esc cancela.
- **Agenda do Google Calendar:** opcional. Com o endereço iCal secreto nas configurações (acesso só de leitura, guardado só neste computador), a agenda de hoje aparece no topo de Tarefas e o notch avisa 10 minutos antes de cada evento com horário.
- **Carrossel de páginas:** as páginas do notch passam a ser trocadas pelo rodapé. Ao passar o mouse nele, o notch cresce um pouco e aparecem as setas de navegação e as páginas; a roda do mouse e as setas do teclado também trocam de página.
- **Widgets:** nova página com dois widgets lado a lado, escolhidos nas configurações entre clima, relógio mundial, lua, contagem regressiva, bateria e "hoje" (foco, água e tarefas). O clima vem do [Open-Meteo](https://open-meteo.com) (CC BY 4.0) e só acessa a internet depois que você escolhe uma cidade.
- **Prateleira de arquivos:** arraste arquivos do Explorer até o notch e ele abre na prateleira; dali dá para abrir cada arquivo, mostrá-lo na pasta ou tirá-lo da lista. Os caminhos vêm só do evento nativo de soltar arquivos e ficam salvos em `shelf.json`.
- **Histórico da área de transferência (opcional, desligado por padrão):** a página "Copiados" guarda os últimos 20 textos copiados, só na memória (some ao fechar o app ou ao desligar a opção); clicar copia de novo. Conteúdo que o app de origem marca como privado, como fazem os gerenciadores de senha, fica de fora.
- **Avisos no notch:** lembretes de tarefas, fim do foco ou da pausa e o lembrete de água aparecem no próprio notch por 8 segundos, mesmo com ele recolhido; clicar no aviso abre a página de onde ele veio.

## [v0.3.0] - 2026-12-01
### Added
- **Configurações:** nova janela, aberta pela engrenagem no player expandido ou pela bandeja ("Configurações…"), para ligar ou desligar o esconder em tela cheia, data e hora, letras, cores da capa e o início com o Windows. As preferências ficam em `settings.json` na pasta de configuração do app e valem na hora.
- **Esconder em tela cheia:** o notch some durante jogos, vídeos e apresentações em tela cheia e volta sozinho, sem roubar o foco.
- **Letras sincronizadas:** a linha atual da letra aparece no player, acompanhando a música. As letras vêm do [LRCLIB](https://lrclib.net); só título, artista e duração da faixa são enviados.
- **Letra no notch (opcional):** com a opção "Letra no notch" ligada (desligada por padrão), o notch em descanso se alarga enquanto a música toca e mostra a linha atual da letra, com a largura acompanhando cada linha para não cortá-la (até a largura do player); no hover, a letra dá lugar ao título e à hora.
- **Data e hora:** hora no notch compacto e data no topo do player.
- **Cores da capa:** barra de progresso, equalizador, volume e um brilho suave no player usam a cor predominante da capa.

### Changed
- **Menos CPU em repouso:** o consumo com o notch parado caiu de cerca de 2 s para 0,2 s de CPU a cada 30 s. O cursor é acompanhado a 60 Hz só perto do notch, a capa só é reenviada quando a faixa muda e a mídia é consultada com menos frequência quando nada toca.
- **Entalhe mínimo quando nada toca:** com a mídia pausada ou sem mídia, o descanso recolhe para um entalhe bem pequeno (64 × 6 px) que não atrapalha o uso do Windows; ao passar o mouse ele se abre com mola no modo compacto. Com música tocando, o descanso continua mostrando capa e equalizador, e a troca entre os dois também é animada.
- **Player expandido fica aberto:** o terceiro estágio não fecha mais quando o mouse sai do notch; ele fecha pelo novo botão "Fechar" (X) no canto superior direito, voltando ao descanso. O descanso e o compacto continuam respondendo ao hover.

### Fixed
- **Capa borrada:** a capa do player não fica mais desfocada depois que a animação de abrir termina.

## [v0.2.1] - 2026-12-01
### Fixed
- **Publicação da release:** o workflow criava a release já publicada e só depois enviava os instaladores. Com releases imutáveis no GitHub o envio era recusado, e a v0.2.0 foi publicada sem arquivos. Agora a release nasce como rascunho, recebe os instaladores e o `SHA256SUMS.txt` e só então é publicada. Os recursos da v0.2.0 chegam aos usuários nesta versão.

## [v0.2.0] - 2026-12-01
### Added
- **CI de Pull Requests:** workflow `ci.yml` que roda `tsc --noEmit`, testes do frontend, `cargo fmt --check`, `cargo clippy -D warnings` e `cargo test` em `windows-latest`.
- **Checksums dos instaladores:** cada release passa a publicar `SHA256SUMS.txt` com os hashes SHA-256 dos instaladores `.msi` e `.exe`.
- **Governança do projeto:** licença Apache 2.0 (`LICENSE`), `CODE_OF_CONDUCT.md` (Contributor Covenant 2.1), `SECURITY.md`, templates de issue e de Pull Request e badges no README.
- **Testes automatizados:** Vitest para a geometria do notch (`npm test`) e testes unitários em Rust para a área sensível ao cursor, a conversão para px lógicos, a centralização com escala e a capa do álbum (`cargo test`).
- **Progresso real da música:** o player expandido mostra tempo decorrido e total da faixa, lidos da linha do tempo do GSMTC (com a posição projetada enquanto toca), e clicar na barra avança ou volta a faixa.
- **Abrir o player de origem:** clicar na capa do player expandido traz para a frente o app que está tocando (apps da Store são ativados pelo Windows; apps desktop são achados pelo processo e pelo título da faixa na janela).
- **Controle de volume:** botão de mudo e slider do volume do sistema no player expandido.
- **Ícone na bandeja:** menu com "Iniciar com o Windows" (liga/desliga o início automático no login) e "Sair".

### Changed
- **Notch no lugar da pílula:** forma desenhada em SVG com "orelhas" côncavas que se fundem à borda da tela; raio e orelhas crescem com a altura.
- **Três estágios no notch:** em descanso mostra só a capa e o equalizador (~80 px); 150 ms após o cursor entrar, cresce para o modo compacto com o título (~300 px); um clique expande o player com os controles. Ao sair com o mouse, volta ao descanso. Molas: abrir k=300, d=25.6; fechar k=420, d=32.8. A capa desliza da pílula para o player e o conteúdo entra com desfoque. O botão "Fechar" foi removido.
- **Fluxo de branches:** o trabalho do dia a dia passa a ser integrado na branch `develop`; a `main` só recebe Pull Requests de release (`develop` → `main`).

### Fixed
- **Capas de álbuns:** a capa da faixa atual agora é lida do GSMTC e exibida no notch fechado e no player aberto. Ela fica em cache por faixa, para não reler a imagem a cada consulta, e imagens acima de 2 MB são ignoradas.
- **Click-through de verdade:** o Rust acompanha o cursor e só aceita cliques sobre o notch; fora dele, a janela deixa os cliques passarem (antes `set_ignore_cursor_events` nunca era chamado).
- **Escala do Windows (DPI):** a janela usa tamanho lógico e é centralizada no monitor principal, então o painel aberto não é mais cortado com escala acima de 100 %.
- **`cargo test` no Windows:** o manifesto do app (comctl32 v6) agora também é embutido nos executáveis de teste, que antes podiam falhar ao abrir com `STATUS_ENTRYPOINT_NOT_FOUND`.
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
