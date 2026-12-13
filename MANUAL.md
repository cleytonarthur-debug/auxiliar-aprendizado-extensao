# Manual do Auxiliar de aprendizado 👓

Uma extensão do Chrome que percorre aulas online por você: toca os vídeos no mudo e em 2x, clica em
"Continue", abre listas e abas, responde o quiz de treino das lições e baixa o material para o resumo.
Ela **não usa IA nem gasta tokens**. O Claude só entra depois, para resumir.

**Ela nunca faz:** a prova final, a pesquisa ou a avaliação de reação. Essas são sempre suas.

---

## 1. Instalar ou atualizar (uma vez)

1. Abra `chrome://extensions` e ligue o **Modo do desenvolvedor** (canto superior direito).
2. Clique em **Carregar sem compactação** e escolha a pasta `Documentos\Auxiliar de aprendizado\extensao`.
3. Fixe o ícone: clique na peça de quebra-cabeça 🧩 ao lado da barra de endereço e no alfinete 📌 do
   "Auxiliar de aprendizado". Aparece o ícone dos **óculos vermelhos**.

A extensão se atualiza sozinha quando os arquivos mudam, mas só fora de um curso. Se ela parecer
"velha" ou não responder: em `chrome://extensions`, clique no ↻ do cartão e recarregue a página da aula (F5).

---

## 2. O painel

| Botão | O que faz |
|---|---|
| **⏭ Fazer curso inteiro** | Só na UniFleury: entra em cada módulo, conclui, clica "Salvar e sair" e abre o próximo, até terminar |
| **▶ Assistir aula** | Percorre a aula aberta na tela (qualquer site) |
| **⏸ Parar** | Para tudo |
| **📦 Baixar material** | Salva o texto da aula, os vídeos e o gabarito dos quizzes de treino em `Downloads\AuxiliarAprendizado\<curso>` |
| **🔍** | Diagnóstico, para quando ela travar (veja a seção 6) |
| **– / +** | Minimiza ou abre o painel |
| Caixinha "Salvar e sair no final" | Clica em "Salvar e sair" quando a aula acaba |
| Caixinha "Vídeos sempre em 2x" | Ligada: **todo** vídeo das aulas toca em 2x, até os que você mesmo der play. Se o player voltar para 1x sozinho, ela escolhe 2x na engrenagem ⚙ do próprio player |

A linha de baixo do painel mostra o que ela está fazendo agora ("Tocando vídeo...", "Indo para: ...").

---

## 3. Na UniFleury (o jeito mais fácil)

> **Cursos em formato de "Jornada"** (mapa com Fase 1, Fase 2..., cartas, abas, vídeos com casos A/B/C,
> milhas e passaporte, como a "Jornada do Código de Confiança"): o mesmo **⏭ Fazer curso inteiro** ou
> **▶ Assistir aula** funciona. Ela abre fase por fase, clica nas cartas/abas/setas, assiste o vídeo em 2x,
> responde o caso da aula e volta ao mapa. **Ela para antes da CHEGADA (Compromisso Ético)**: essa parte e a
> avaliação ficam com você.

1. Abra o curso, na página com a lista de módulos (onde aparecem "Módulo 1 0/1", "Módulo 2 0/1"...).
   O painel aparece sozinho.
2. Clique em **⏭ Fazer curso inteiro** e pode usar o PC normalmente. O som fica desligado.
   - O melhor é clicar **na lista de módulos**. Se você clicar dentro de uma aula, ela primeiro
     clica em "Salvar e sair" e volta para a lista sozinha.
   - Se aparecer "Sair do site?", clique em **Cancelar** e me avise: não é para acontecer.
3. Quando terminar, o painel mostra **"✅ Todos os módulos concluídos"**. Se algum módulo ficou para
   você, ela lista qual e o motivo.
4. Faça você a **pesquisa e a prova final**.

**Tempo:** ela não pula vídeo. Um curso com 1 hora de vídeo leva uns 30 a 40 minutos.

---

## 4. Em outros sites (Moodle, plataformas de curso, faculdade etc.)

1. Abra a aula.
2. Clique no **ícone dos óculos** na barra do Chrome. O painel aparece. Clique de novo para esconder.
3. Clique em **▶ Assistir aula**.
4. Clique em **📦 Baixar material** para guardar o texto e os vídeos para o resumo.

**O que esperar fora da UniFleury:**
- **Funciona melhor** em aulas feitas no Articulate Rise ou em pacotes SCORM (muito comuns em
  treinamentos de empresa) e em páginas com vídeo comum.
- **Pode não funcionar** em YouTube, Vimeo ou em vídeos protegidos (streaming). Neles o vídeo toca, mas
  o arquivo não pode ser baixado. Nesse caso, peça ao Claude para usar a skill **watch** com o link.
- O "curso inteiro" não existe fora da UniFleury: faça uma aula por vez com ▶.
- Cada site é diferente. Se travar, use o 🔍 (seção 6). Uma vez ajustado, o site fica funcionando para sempre.

---

## 5. Depois: o resumo para a prova

1. Com o material baixado, abra o Claude e diga: **"resuma a aula que baixei"**.
2. Ele lê a pasta `Downloads\AuxiliarAprendizado`, transcreve sozinho os vídeos sem legenda e escreve
   um **resumo enxuto** (cerca de 1 página por módulo, com perguntas de treino e o gabarito dos quizzes).
3. O resumo vai para o seu Google Drive em **Estudos › Instituição › Ano › Matéria**.

Assim o Claude não precisa abrir o site, e você gasta bem menos tokens.

---

## 6. Se travar

| O que aparece | O que fazer |
|---|---|
| ⚠️ "Travei na lição X de Y" | Role a aula até o fim e clique no botão de próxima lição; depois ▶ de novo |
| Vídeo parado no meio | Dê play no vídeo (no próprio player) e clique ▶ no painel |
| Painel não responde | Salve com "Salvar e sair", recarregue a página (F5) e clique de novo |
| "Sair do site?" | Clique em "Salvar e sair" da aula antes de sair, para não perder o progresso |
| Nada funciona num site novo | Clique 🔍 e mande ao Claude o arquivo `Downloads\AuxiliarAprendizado\...\diagnostico-aula.json` |

**Dica importante:** não aperte **End** com o vídeo selecionado. Isso pula o vídeo para o fim, e o site não conta.

---

## 7. Instalar em outro PC (com atualização automática)

1. Mande para a outra pessoa o arquivo **Instalador-Auxiliar.zip** (WhatsApp, e-mail ou pendrive).
2. No PC dela: descompactar e dar dois cliques em **INSTALAR.bat**.
   - Se o Windows avisar "O Windows protegeu o computador", clique em **Mais informações → Executar assim mesmo**.
3. O Chrome abre na página de extensões e aparece uma mensagem com 3 passos:
   ligar **Modo do desenvolvedor**, **Carregar sem compactação** e colar o caminho (já fica copiado) → **Selecionar pasta**.
4. Pronto. A cada 10 minutos o PC confere se há versão nova (no GitHub do Cleyton) e atualiza sozinho.
   Ninguém precisa reinstalar.

**Para mandar um problema:** clique 🔍 no painel e envie o arquivo `Downloads\AuxiliarAprendizado\...\diagnostico-aula.json`
e um print da tela. Eu corrijo aqui, publico, e em até 10 minutos a correção chega lá.
Se quiser ver se atualizou: abra `C:\Users\<nome>\AuxiliarAprendizado\atualizador.log`.

---

## 8. Onde está cada coisa

- Extensão: `Documentos\Auxiliar de aprendizado\extensao`
- Material baixado: `Downloads\AuxiliarAprendizado\<curso>`
- Resumos: Google Drive › Estudos
- Histórico do projeto: `Documentos\Auxiliar de aprendizado\REGISTRO.md`
