# Berê — Kit de implementação para Claude Code

Este pacote contém os prompts e a estrutura para orientar a transformação de um projeto Notch existente no aplicativo Berê.

## Conteúdo

- `MASTER_PROMPT.md`: prompt principal de produto, arquitetura, UI/UX e implementação.
- `VISUAL_REFERENCES_ADDENDUM.md`: instruções para usar imagens como referências visuais.
- `references/`: diretórios para adicionar as imagens originais.
- `docs/REFERENCE_INVENTORY.md`: inventário para documentar cada referência.

## Como usar

1. Extraia este ZIP na raiz do projeto existente ou copie os arquivos para lá.
2. Coloque as imagens originais nos diretórios indicados em `references/`.
3. Atualize `docs/REFERENCE_INVENTORY.md` com o nome e a finalidade de cada imagem.
4. Abra a raiz do projeto no Claude Code.
5. Envie primeiro o conteúdo de `MASTER_PROMPT.md`.
6. Depois envie `VISUAL_REFERENCES_ADDENDUM.md` como complemento, ou peça ao Claude Code para ler os dois arquivos.
7. Peça que ele audite o projeto antes de modificar qualquer código.

## Atenção às imagens

As imagens criadas em conversas anteriores do ChatGPT não são incluídas automaticamente neste ZIP. É necessário salvá-las/exportá-las e copiá-las para os diretórios correspondentes. Os arquivos `.gitkeep` apenas mantêm as pastas no pacote.

Não substitua o mascote original por uma imagem genérica. Se o arquivo original não estiver disponível, deixe a integração preparada e solicite o asset correto.

## Estrutura

```text
references/
├── notch/
├── mascot/
│   └── mascot-poses/
└── app-screens/
```

## Dica

Use nomes descritivos e estáveis, por exemplo:
- `notch-compact.png`
- `notch-expanded.png`
- `notch-notification.png`
- `mascot-original.png`
- `dashboard.png`

Evite colocar capturas de tela da conversa inteira. Prefira imagens limpas, exportadas em PNG.
