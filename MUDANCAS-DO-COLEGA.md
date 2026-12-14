# Mudanças do colega: versão 1.5.8

## 1. Vídeos sempre em 2x (pedido do colega)

- **Antes:** só os vídeos que a extensão tocava ficavam em 2x. Se o site ou a pessoa dava play, ou se o player voltava sozinho para 1x, ficava em 1x.
- **Agora:**
  - todo `<video>` de qualquer quadro é colocado em 2x (escuta `play`, `playing`, `loadedmetadata` e `ratechange`, e confere a cada 3 s);
  - se o player desfaz em 2 s, ou "briga" mais de 30 vezes por minuto, ela abre a engrenagem do próprio player e escolhe "2x" (`velocidadePeloMenu`);
  - no painel há a caixinha **"Vídeos sempre em 2x"**, ligada por padrão.
- **Testado** com `ferramentas/simulador-jornada/teimoso.html`, um player que sempre volta para 1x: a extensão escolheu 2x pelo menu e o vídeo ficou em 2x.

## 2. Modo "Jornada" (cursos gamificados da UniFleury)

- **O que travava:** curso "Jornada do Código de Confiança", em `unifleury.qranio.com/course/<id>/scorm`. Não é Rise: tem mapa com 11 fases, cartas, abas, sanfonas, carrosséis, vídeos com caso A/B/C, milhas e passaporte. A extensão não reconhecia o quadro (não é `/scormcontent/`) e não fazia nada.
- **Causa:** `isAulaFrame()` na UniFleury só aceitava `/scormcontent/`. Os laços de clique dependiam de classes do Rise.
- **O que mudou:**
  - `ehJornada()` reconhece o curso pelo texto da tela;
  - `assistirJornada()` percorre o mapa → fase → seções → vídeo → caso → conquista → mapa e para antes da CHEGADA (avaliação);
  - os casos A/B/C são escolhidos por `notaOpcao()` (linguagem do Código de Confiança, tirada dos 11 casos reais) e, se errar, ela tenta a próxima;
  - há lista de cliques proibidos (`RE_PROIBIDO`) e anti-trava pelo texto da tela;
  - vídeo interativo: quando o vídeo para numa pergunta, `playVideo` sai sem contar como tentativa. Vídeo que já acabou não volta a tocar (`terminados` + `darPlay`). Na Jornada não se pula vídeo só por ter o mesmo arquivo de outra fase.
- **Como foi testado:**
  - 11 fases feitas à mão no curso real, anotando cada tela (fluxo descrito em CONTEXTO, seção 3.1);
  - simulador `ferramentas/simulador-jornada/jornada.html` com 3 fases, cartas com janela, abas, sanfonas, carrossel, vídeo que para no caso, caso com resposta errada de isca, conquista, passaporte, revisitar e CHEGADA;
  - resultado: 3 de 3 fases concluídas, a errada corrigida na 2ª tentativa, **nenhum clique proibido**, parou com "✅ ... A CHEGADA fica com você";
  - teste de trava (`?trava`): parou sozinha com "⚠️ Travei" em cerca de 1 minuto.
- **Não testado ao vivo:** o DOM real da Jornada é de outro domínio e não deu para inspecionar. Se travar, peça o 🔍.

## Ajuste na integração (1.5.9)

- **"Sempre em 2x" restrito aos sites de curso** (`SITE_CURSO` em content.js): qranio.com, uninter.com, grupouninter.com.br, file: e localhost.
- **Motivo:** o content.js roda em todos os sites, então YouTube, Instagram e WhatsApp Web iam para 2x, e a extensão tentava abrir a engrenagem deles.
- O resto da 1.5.8 entrou sem mudança.

## 1.6.0

- A pedido do dono, o "sempre em 2x" voltou a valer em **todo site** (a trava `SITE_CURSO` da 1.5.9 foi retirada). Para desligar, desmarque "Vídeos sempre em 2x" no painel.
