# 16. VISUAL REFERENCE-DRIVEN DEVELOPMENT

## Objetivo

O projeto contém referências visuais oficiais do Berê no diretório `/references/`. Essas imagens foram criadas durante a concepção do produto e devem orientar a evolução visual do Notch e das telas completas.

O Claude Code não deve presumir que consegue acessar imagens de outras conversas. Trabalhe somente com arquivos realmente presentes no repositório.

## 16.1 Inspeção das referências

Antes de alterar a interface:
1. Liste os arquivos em `/references/`.
2. Identifique cada imagem e sua finalidade.
3. Abra/visualize as imagens; não se limite aos nomes.
4. Compare os estados com o Notch atual.
5. Identifique diferenças de composição, dimensões, espaçamento, cores, transparência, hierarquia e comportamento.
6. Registre elementos a preservar e oportunidades de melhoria.

Não presuma o conteúdo de uma imagem pelo nome. Se arquivos estiverem ausentes, registre a limitação e prossiga com o material disponível.

## 16.2 Prioridade das referências

As imagens de referência do Notch orientam:
- Formato externo e proporções.
- Bordas e arredondamentos.
- Estado compacto e expandido.
- Posição do mascote.
- Distribuição e hierarquia de informações.
- Transparência e efeitos Liquid Glass.
- Estados de notificação e processamento.
- Animações e transições.

Não copie apenas as cores. Reproduza a linguagem visual e a composição, adaptando-as às limitações técnicas reais do Windows.

## 16.3 Comparação com o projeto existente

Crie uma análise contendo:
- Aspecto.
- Estado atual do projeto.
- O que a referência apresenta.
- Diferença identificada.
- Alteração proposta.
- Risco/impacto técnico.

Avalie formato, dimensões, bordas, glass, mascote, tipografia, espaçamento, animações e comportamento de janela.

Não descarte componentes existentes que já atendam aos requisitos.

## 16.4 Implementação

Implemente estados do Notch como componentes independentes e reutilizáveis. Compartilhe tokens e estilos. Respeite a arquitetura atual, Design System, limitações do Windows, responsividade e acessibilidade.

Evite concentrar todos os estados em um único componente JSX gigante.

Quando uma referência mostrar algo que ainda não existe:
1. Avalie sua utilidade.
2. Verifique viabilidade técnica.
3. Implemente quando fizer sentido.
4. Preserve a consistência do produto.

Não invente elementos decorativos que descaracterizem o design aprovado.

## 16.5 Validação visual

Após implementar:
1. Execute o aplicativo.
2. Capture o Notch compacto.
3. Capture o Notch expandido.
4. Capture notificações e estados relevantes.
5. Compare com as referências.
6. Verifique alinhamento, proporção, espaçamento e contraste.
7. Corrija divergências.

Use screenshots reais do aplicativo sempre que o ambiente permitir. Não declare fidelidade visual validada se não tiver executado e inspecionado a interface.

O objetivo é evoluir o Notch existente para a experiência concebida para o Berê, sem reconstruí-lo desnecessariamente.
