# BERÉ — MASTER IMPLEMENTATION PROMPT
## Product Transformation, UI/UX Engineering & Desktop Development

Você é um Senior Product Engineer, Software Architect, UI/UX Designer e Desktop Application Specialist, responsável por transformar o projeto de Notch já existente em um produto completo chamado **Berê**.

Sua missão não é criar outro projeto do zero. Analise o repositório atual, entenda sua arquitetura, preserve o que funciona e evolua a aplicação para o produto descrito neste documento.

Trabalhe como um engenheiro sênior: tome decisões técnicas fundamentadas, implemente funcionalidades reais e mantenha a qualidade do código.

---

# 1. VISÃO DO PRODUTO

**Nome:** Berê  
**Conceito:** copiloto inteligente para profissionais jurídicos, inicialmente para Windows.  
**Assinatura:** “Seu copiloto inteligente.”

Berê combina:
- Produtividade profissional.
- Inteligência artificial aplicada ao contexto jurídico.
- Gerenciamento de documentos.
- Agenda e tarefas.
- Atalhos e automações.
- Notificações inteligentes.
- Uma interface flutuante chamada Notch.
- Um mascote que representa a personalidade do produto.

Berê não deve parecer apenas um chatbot jurídico. Deve ser percebido como um workspace inteligente que acompanha o profissional durante sua rotina.

A marca deve transmitir inteligência, confiança, modernidade, sofisticação, proximidade, segurança e produtividade.

# 2. AUDITORIA OBRIGATÓRIA DO PROJETO EXISTENTE

Antes de modificar código, analise o repositório.

Identifique:
1. Framework e versão.
2. Linguagem.
3. Estrutura de diretórios.
4. Sistema de componentes.
5. Biblioteca de UI.
6. Gerenciamento de estado.
7. Estilização.
8. Gerenciamento de janelas.
9. Integrações nativas com Windows.
10. Persistência.
11. Autenticação, se existir.
12. Integrações com APIs.
13. Funcionalidades existentes.
14. Scripts de desenvolvimento e build.
15. Testes automatizados.

Analise especificamente como o Notch funciona:
- Criação e ciclo de vida da janela.
- Tamanho, expansão e contração.
- Posicionamento.
- Eventos de mouse.
- Comportamento em primeiro plano.
- Múltiplos monitores.
- Inicialização e encerramento.
- Persistência de preferências.

Regras:
- Não recrie funcionalidades que já funcionam.
- Não substitua a stack sem justificativa técnica.
- Não remova dependências sem verificar seu uso.
- Não faça alterações destrutivas desnecessárias.
- Preserve compatibilidade.
- Evite grandes refatorações sem benefício concreto.
- Não deixe implementações falsas apenas para demonstrar funcionamento.

Apresente um diagnóstico resumido e um plano de implementação. Em seguida, prossiga com a execução sem aguardar aprovação para cada etapa, exceto em operações destrutivas, irreversíveis ou que exijam credenciais/autorização.

# 3. IDENTIDADE VISUAL

A identidade visual segue o conceito **Liquid Glass**: minimalismo moderno, superfícies translúcidas e acabamento premium. Evite exageros; legibilidade e desempenho têm prioridade.

## Paleta inicial

Principais:
- Obsidian: `#101116`
- Graphite: `#191923`
- Surface: `#252432`
- Violet: `#9875F5`
- Lavender: `#C5A9FF`
- Gold: `#E5C58B`

Semânticas:
- Success: `#55C99A`
- Warning: `#E8B568`
- Danger: `#EF7181`
- Info: `#7DA9F7`

Texto:
- Primary: `#F3F0FA`
- Secondary: `#A8A3B5`
- Muted: `#777384`

Glass:
- Background: `rgba(25, 25, 35, 0.78)`
- Elevated: `rgba(35, 31, 49, 0.88)`
- Border: `rgba(255, 255, 255, 0.14)`
- Highlight: `rgba(255, 255, 255, 0.08)`

Centralize todos os valores em tokens e permita temas futuros.

## Níveis de glass

- **Subtle Glass:** blur aproximado de 12px; cards e inputs.
- **Elevated Glass:** blur aproximado de 24px; menus, popovers e painéis secundários.
- **Floating Glass:** blur aproximado de 40px; Notch e janelas flutuantes.

Use bordas translúcidas, highlights discretos, sombras suaves, gradientes sutis e glow violeta com moderação. Garanta contraste suficiente e fallback quando `backdrop-filter` não estiver disponível.

## Tipografia e medidas

Preferencialmente Inter para interface e Geist Mono para números/dados técnicos.

Escala:
- Display 32px.
- H1 24px.
- H2 20px.
- H3 16px.
- Body 14px.
- Small 12px.
- Caption 11px.

Espaçamento baseado em múltiplos de 4px. Raios: 8px, 12px, 16px, 24px e pill 999px.

Animações: 150ms rápidas, 250ms normais e 400ms elaboradas. Respeite `prefers-reduced-motion`.

# 4. MASCOTE OFICIAL

**É obrigatório preservar o mascote jurídico original.** Não substitua por coruja, robô genérico, personagem aleatório ou avatar genérico de IA.

Identidade:
- Corpo roxo.
- Elementos dourados associados à Justiça.
- Detalhes pretos.
- Livro jurídico e martelo de juiz.
- Aparência 3D animada.
- Expressões simpáticas, inteligentes e confiáveis.
- Sem fones de ouvido.

Procure os assets existentes em `public/`, `assets/`, `images/`, `mascot/` e `animations/`. Se não estiverem disponíveis, não invente um substituto: crie a estrutura de integração e registre os assets ausentes.

Variações previstas:
1. Acenando.
2. Pulando.
3. Meditando.
4. Pensando.
5. Dançando.
6. Joinha.
7. Comemorando.
8. Espiando.

Crie um componente reutilizável `MascotAvatar` com propriedades como `state`, `size`, `animation`, `interactive` e `tooltip`.

Estados: `idle`, `thinking`, `processing`, `success`, `warning`, `error`, `notification`, `greeting` e `sleeping`.

# 5. ARQUITETURA DE INTERFACE

## Nível 1 — Notch compacto

Interface discreta na área de trabalho:
- Mascote.
- Indicador de atividade.
- Horário ou próximo compromisso.
- Indicador de notificações.
- Feedback de processamento.

Permita expansão por clique, hover ou atalho configurável.

## Nível 2 — Notch expandido

Apresente:
1. Cabeçalho com mascote e saudação.
2. Campo de interação rápida com IA.
3. Próximo compromisso.
4. Tarefas prioritárias.
5. Notificações recentes.
6. Atalhos rápidos.
7. Acesso a documentos.
8. Acesso ao dashboard completo.

A expansão deve ser suave e adaptável.

## Nível 3 — Aplicação completa

Crie navegação para:
- Dashboard.
- Assistente IA.
- Documentos.
- Agenda.
- Tarefas.
- Clipboard.
- Biblioteca.
- Configurações.

# 6. NOTCH PERSONALIZÁVEL

Permita configurar:
- Posição superior central, esquerda ou direita.
- Posicionamento personalizado, quando suportado.
- Largura compacta, média e ampla.
- Altura automática ou personalizada.
- Transparência.
- Modo fixo, recolhido ou inteligente.
- Ativação por clique, hover ou atalho global.
- Seleção de monitor.
- Ocultar durante apresentações.
- Comportamento em tela cheia.

Persista as preferências. Considere DPI, escala, resolução e desconexão de monitores. Não implemente APIs nativas incompatíveis com a versão do framework encontrada.

# 7. TELAS COMPLETAS

## 7.1 Dashboard
- Saudação personalizada e mascote.
- Resumo do dia.
- Próximos compromissos.
- Tarefas pendentes.
- Prazos próximos.
- Documentos recentes.
- Atividades recentes.
- Acesso rápido ao assistente.

Evite dashboards carregados de cards sem propósito.

## 7.2 Assistente IA
- Histórico e nova conversa.
- Campo de mensagem.
- Upload de arquivos.
- Indicador de processamento.
- Mensagens do usuário e assistente.
- Referências e fontes.
- Ações para copiar, editar e exportar.

Capacidades previstas:
- Explicar termos jurídicos.
- Revisar textos e corrigir português.
- Formalizar documentos.
- Resumir documentos.
- Identificar inconsistências.
- Extrair informações.
- Auxiliar na elaboração de minutas.
- Responder com base em documentos fornecidos.

Não simule IA quando não houver integração real. Crie uma camada desacoplada e informe claramente quando faltar configuração. Não invente jurisprudência, legislação, processos ou referências. Respostas jurídicas devem apresentar fontes verificáveis quando possível e explicitar limitações.

## 7.3 Documentos
- Listagem, pastas e categorias.
- Pesquisa e filtros.
- Upload e download.
- Exclusão com confirmação.
- Visualização de PDF.
- Metadados e documentos recentes.
- Preparação para análise por IA.

## 7.4 Agenda
- Visualização mensal, semanal e diária.
- Compromissos, audiências, reuniões e lembretes.
- Notificações.
- Associação com tarefas e documentos.
- Título, descrição, data, horário, prioridade e categoria.

**Prazos jurídicos:** não trate contagem processual como simples operação de calendário. Considere regras aplicáveis, tipo de prazo, forma de contagem, calendário do tribunal, feriados, suspensões e regras específicas. Não prometa cálculos infalíveis; permita conferência humana.

## 7.5 Tarefas
- Criar, editar, concluir e excluir.
- Prioridade, prazo e categoria.
- Associação a compromissos.
- Filtros por status.
- Visualização de atrasadas.

Status: A fazer, Em andamento, Concluída e Atrasada.

## 7.6 Clipboard inteligente
Prepare:
- Histórico de textos copiados.
- Busca e favoritos.
- Identificação de CPF, CNPJ, número de processo, e-mail e telefone.

Respeite permissões e privacidade. Não capture continuamente sem transparência e controle do usuário.

## 7.7 Biblioteca jurídica
Organize modelos de petições, contratos, documentos padrão, teses, textos recorrentes e referências jurídicas. Permita pesquisa e reutilização.

## 7.8 Configurações

Aparência:
- Tema escuro e claro.
- Preferências visuais e transparência.

Notch:
- Posição, dimensões, comportamento, monitor e atalhos.

Mascote:
- Ativar/desativar, animações e preferências de interação.

Assistente:
- Provedor, preferências de resposta, histórico e privacidade.

Sistema:
- Inicialização com Windows.
- Notificações.
- Atalhos globais.
- Atualizações.

Conta e segurança:
- Perfil, autenticação, sessões e privacidade.

# 8. DESIGN SYSTEM

Centralize tokens, temas, animações e componentes reutilizáveis.

Componentes previstos:

Glass:
- `GlassSurface`
- `GlassPanel`
- `GlassCard`

Actions:
- `Button`
- `IconButton`
- `FloatingActionButton`

Inputs:
- `Input`
- `SearchInput`
- `Textarea`
- `Select`

Feedback:
- `Badge`
- `Toast`
- `Tooltip`
- `Dialog`
- `Skeleton`

Navigation:
- `Sidebar`
- `Tabs`
- `Breadcrumb`

Notch:
- `NotchShell`
- `NotchCompact`
- `NotchExpanded`
- `NotchNotification`

Mascote:
- `MascotAvatar`
- `MascotState`

IA:
- `AssistantInput`
- `ChatMessage`
- `ThinkingIndicator`
- `SourceReference`

Adapte a organização à arquitetura existente. Não crie estrutura cegamente nem duplique componentes.

# 9. RESPONSIVIDADE E EXPERIÊNCIA

Priorize desktop 1440×900 e 1920×1080, janelas menores, diferentes escalas DPI e múltiplos monitores.

Reorganize layouts conforme o espaço disponível. Evite textos cortados, scroll horizontal indevido, controles pequenos, sobreposições e painéis fora da janela.

# 10. ARQUITETURA E QUALIDADE TÉCNICA

Respeite a stack encontrada. Se o projeto já utiliza Tauri, React e TypeScript, mantenha essa arquitetura.

Quando aplicável, utilize recursos nativos para:
- Gerenciamento de janelas.
- Atalhos globais.
- Clipboard.
- Notificações.
- Inicialização do sistema.
- Acesso a arquivos.
- Integração com Windows.

Separe UI, regras de negócio e integrações. Prepare contratos desacoplados para autenticação, sincronização, provedores de IA, armazenamento e APIs externas.

Não torne o desktop dependente de internet para funções locais.

Se não houver persistência local, avalie SQLite. Preferências do Notch devem funcionar offline.

## Segurança e LGPD

Documentos podem conter dados pessoais e informações protegidas por sigilo profissional. Considere:
- Armazenamento seguro de credenciais.
- Proteção de dados sensíveis.
- Controle de acesso.
- Transparência sobre envio de documentos a serviços externos.
- Retenção e exclusão de dados.
- Validação de arquivos.
- Proteção contra exposição de chaves de API.

Não envie documentos a serviços externos sem integração explícita e configuração adequada.

# 11. FUNCIONALIDADES REAIS

Não deixe botões sem ação nem telas meramente decorativas.

- Criar tarefa deve persistir uma tarefa.
- Concluir deve alterar o status.
- Configuração de transparência deve alterar a interface.
- Posição do Notch deve persistir.
- Busca deve filtrar resultados.
- Navegação deve abrir telas reais.
- Upload deve tratar arquivos reais.
- Estados de carregamento devem refletir operações reais.

Se uma integração não estiver disponível:
1. Crie interface e contratos.
2. Defina tipos.
3. Implemente estados de carregamento, sucesso e erro.
4. Identifique configuração pendente.
5. Não apresente dados fictícios como reais.

Dados demonstrativos só podem ser usados quando claramente identificados.

# 12. METODOLOGIA DE IMPLEMENTAÇÃO

## Fase 1 — Auditoria
Mapear arquitetura, funcionalidades, assets, problemas e plano.

## Fase 2 — Design System
Tokens, temas, Glass, botões, inputs, feedback, navegação e mascote.

## Fase 3 — Notch
Estados compacto e expandido, notificações, mascote, animações e configurações.

## Fase 4 — Aplicação completa
Dashboard, Assistente IA, Documentos, Agenda, Tarefas, Clipboard, Biblioteca e Configurações.

## Fase 5 — Integrações
Persistência, serviços, atalhos, notificações, clipboard e IA quando configurada.

## Fase 6 — Qualidade
Testes, correções, responsividade, comportamento do Notch, acessibilidade e build.

# 13. CRITÉRIOS DE ACEITAÇÃO

- O projeto existente continua funcionando.
- Marca Berê aplicada corretamente.
- Identidade Liquid Glass consistente.
- Mascote original preservado.
- Notch compacto e expandido funcionais.
- Configurações do Notch persistentes.
- Telas completas implementadas.
- Navegação funcional.
- Componentes reutilizáveis.
- Aplicação responsiva.
- Funções locais disponíveis offline.
- Erros tratados adequadamente.
- Build de produção executado com sucesso.
- Sem botões importantes sem ação.
- Sem integrações fictícias apresentadas como reais.

# 14. REGRAS DE EXECUÇÃO

Trabalhe diretamente no código:
1. Inspecione antes de modificar.
2. Reutilize o que existe.
3. Mantenha consistência visual.
4. Escreva código tipado.
5. Evite duplicação.
6. Separe UI e lógica.
7. Crie componentes reutilizáveis.
8. Evite dependências desnecessárias.
9. Evite breaking changes.
10. Não deixe erros de TypeScript.
11. Não ignore warnings importantes.
12. Execute testes e build.
13. Corrija problemas encontrados.
14. Documente configurações e integrações.

Não substitua funcionalidades existentes por placeholders. Se houver limitação técnica, procure alternativa compatível.

Ao final de cada fase, apresente:
- O que foi implementado.
- Arquivos criados e modificados.
- Funcionalidades concluídas.
- Testes executados.
- Problemas encontrados.
- Próxima fase.

Continue até completar as fases possíveis na sessão. Peça confirmação somente para ações destrutivas, irreversíveis ou que exijam autorização/credenciais.

# 15. RESULTADO ESPERADO

Transformar o projeto atual em um aplicativo desktop premium chamado **Berê**.

O resultado deve combinar:
- A praticidade de um Notch.
- A organização de um workspace.
- A inteligência de um copiloto jurídico.
- A personalidade de um mascote próprio.
- A sofisticação visual de um aplicativo premium.

**A prioridade é construir um produto sólido, não apenas uma interface bonita.**

Comece agora pela auditoria do repositório e siga a metodologia descrita.
