/**
 * Versão atual do Recuperafone e histórico das últimas entregas. O painel mostra um modal "O que há de novo"
 * toda vez que o usuário logado ainda não viu a versão atual (comparando com `prefs.releaseSeen`). O programa do
 * Windows (desktop/build.mjs) usa o mesmo APP_VERSION para marcar o instalador.
 *
 * Como mexer: para marcar uma entrega, adicione um novo item no início de RELEASES e suba APP_VERSION. Mantenha
 * `highlights` curtos (uma frase por item), em linguagem do usuário final (não técnico). Datas em ISO curto (yyyy-MM-dd).
 */
export const APP_VERSION = '2.4.0';

export interface ReleaseNote {
  version: string;
  date: string;
  title: string;
  highlights: string[];
}

export const RELEASES: ReleaseNote[] = [
  {
    version: '2.4.0',
    date: '2026-12-18',
    title: 'Disparos e Funil no mesmo padrão do Painel',
    highlights: [
      'Os indicadores de Disparos e do Funil agora são os mesmos quadros do Painel: rótulo, número grande e o minigráfico embaixo.',
      'Os quadros de colunas pararam de pintar o cabeçalho de verde, azul, laranja e cinza. A cor da fila ficou só na bolinha, como no resto do sistema.',
      'Os botões do sistema inteiro ficaram do mesmo tamanho e com o mesmo canto arredondado.',
      'Sumiu o último brilho branco que ainda havia em alguns quadros e botões, inclusive no menu lateral.',
    ],
  },
  {
    version: '2.3.0',
    date: '2026-12-18',
    title: 'Visual novo em todas as telas',
    highlights: [
      'Todas as telas ganharam o mesmo visual: quadros opacos e planos, sem vidro nem brilho, e o verde só onde tem ação ou situação.',
      'Os gráficos do Painel saíram do 3D. A receita virou colunas em pé, o funil virou barras deitadas que mostram o número de cada etapa mesmo quando a barra é pequena, e as roscas ficaram planas.',
      'Os balões da conversa perderam a espessura e o reflexo: só a cor, mais fáceis de ler.',
      'A tabela do Estoque não corta mais a coluna de ações nas telas de notebook.',
      'Página de vendas, programa do Windows e extensão do Chrome agora usam exatamente as mesmas cores do painel.',
    ],
  },
  {
    version: '2.2.8',
    date: '2026-12-18',
    title: 'Tema claro mais claro',
    highlights: [
      'No tema claro os quadros de Disparos e de Filas e regras agora acompanham o branco do menu lateral, em vez de ficarem acinzentados.',
    ],
  },
  {
    version: '2.2.7',
    date: '2026-12-17',
    title: 'Filas e Disparos mais fáceis de ler',
    highlights: [
      'Em Filas e regras os indicadores viraram um carrossel: clique e arraste para passar de um para outro.',
      'Novo painel "Filtrar e organizar": busca por nome, número ou etiqueta e escolha de quais colunas aparecem.',
      'Colunas e cartões do quadro ficaram sólidos, com borda e sempre na mesma altura.',
      'Disparos agora é um quadro por situação (rascunho, rodando, pausado, concluído) com mini-gráficos nos indicadores.',
      'Clicar em um disparo abre uma tela com todos os detalhes: andamento, respostas, ritmo e limite por chip.',
    ],
  },
  {
    version: '2.2.6',
    date: '2026-12-17',
    title: 'Kanban mais bonito e menu lateral flutuante',
    highlights: [
      'A tela "Filas e regras" (funil) ganhou um visual mais moderno: colunas com cantos arredondados, cabeçalho colorido por fila, cards com mais respiro e sombra suave no hover.',
      'A rolagem horizontal entre as colunas ficou mais clara (barra fina destacada) e cada card mostra melhor nome, telefone, resumo e quem está atendendo.',
      'Menu lateral agora flutua com sombra e cantos bem arredondados; em telas de notebook pequeno ele abre por cima do conteúdo e fecha ao clicar fora ou apertar Esc.',
    ],
  },
  {
    version: '2.2.5',
    date: '2026-12-17',
    title: 'Painel admin: a tela "Lojas" agora se chama "Usuários"',
    highlights: [
      'A tela do admin que mostra quem usa o Recuperafone agora se chama "Usuários" (antes era "Lojas"), refletindo melhor o que ela é na prática.',
    ],
  },
  {
    version: '2.2.4',
    date: '2026-12-17',
    title: 'Disparos como BI e Aurora com conversa de verdade',
    highlights: [
      'Tela de disparos virou um resumo tipo BI: total de mensagens enviadas, enviadas hoje, respostas (com %), pedidos de saída e disparos em andamento, tudo no topo.',
      'Cada disparo em andamento ou pausado ganhou um ajuste rápido de "Limite por dia" nos cards — mude o ritmo sem precisar abrir o editor.',
      'Loja Aurora: a Janaina agora começa toda conversa como pessoa, não como vendedora. Pede "1 minutinho", conversa 2 a 3 trocas antes de mencionar Fornecai, e só apresenta o link depois de admitir que divulga o site ("não vou te enrolar...").',
      'Follow-up das filas da Aurora (lead quente, vai pensar, achei caro, silêncio) reescrito no tom de dica entre colegas, sem insistência.',
    ],
  },
  {
    version: '2.2.3',
    date: '2026-12-17',
    title: 'Sincronizar conversas agora traz mesmo o histórico do WhatsApp',
    highlights: [
      'Ao parear um chip novo, o painel pede ao WhatsApp o histórico completo (até 90 dias): o botão "Sincronizar conversas" passa a trazer de verdade as conversas antigas do celular.',
      'Chip que já estava conectado antes dessa atualização precisa relogar (desconectar e ler o QR de novo) uma única vez pra puxar o histórico.',
    ],
  },
  {
    version: '2.2.2',
    date: '2026-12-17',
    title: 'Janaina agora fala como atendente do Fornecai e manda o link direto',
    highlights: [
      'A Janaina se apresenta como atendente do time do Fornecai (ganhou confiança) em vez de "dona de loja que usa".',
      'Nada mais de "te mando o link?": quando a pessoa mostra interesse, o link já vai na mesma resposta.',
      'Reforço explícito de que o cadastro é gratuito em cada ponto da conversa (ver fornecedores não paga nada).',
      'Fluxograma das filas (lead quente, vou pensar, achei caro, silêncio) também atualizado: link direto e cadastro gratuito nas mensagens de follow-up.',
    ],
  },
  {
    version: '2.2.1',
    date: '2026-12-17',
    title: 'Cada chip só pra quem é dono (sem misturar atendentes)',
    highlights: [
      'A lista de conversas de cada chip agora aparece só pra quem é dono do chip (dona ou atendente).',
      'Transferir ou puxar uma conversa continua funcionando: ela entra na fila da pessoa que recebeu, mesmo que seja de outro chip.',
      'Enquanto a dona não vincular um chip a alguém, ele continua com ela — nada de conversa órfã sumindo.',
    ],
  },
  {
    version: '2.2.0',
    date: '2026-12-16',
    title: 'Chip da equipe, IA sob medida e funil que vende por você',
    highlights: [
      'Cada chip tem um dono: a pessoa baixa o programa do Windows com o e-mail dela e já pega o chip dela.',
      'Na conversa, dona ou admin escolhe por qual chip responder (botão em cima do campo de mensagem) sem splitar a conversa — tudo continua na mesma thread, em ordem de horário.',
      'Dois interruptores por chip: a IA responde mensagem receptiva (cliente novo) e/ou mensagem de conversa (follow-ups).',
      'Galeria aceita vídeo até 80 MB (antes 16 MB).',
      'Loja Aurora (Forneceai): fluxograma persuasivo novo (lead quente, "vou pensar", "achei caro", silêncio) baseado em padrões de WhatsApp B2B que convertem.',
      'Rate limiter global da IA pra caber no tier free do Gemini sem derrubar conversa.',
    ],
  },
  {
    version: '2.1.1',
    date: '2026-12-10',
    title: 'Programa do Windows: vários chips, áudio transcrito',
    highlights: [
      'Um computador roda vários chips do WhatsApp.',
      'Áudio do cliente vira texto automaticamente pra IA entender.',
    ],
  },
];

/** A entrega mais recente — o painel usa para o modal e o rodapé. */
export const LATEST_RELEASE: ReleaseNote = RELEASES[0]!;
