// Gera as paginas legais em dist/ a partir de empresa.config.json (SITE-DESIGN-SYSTEM, M15).
// Sem dependencias. Roda depois do "vite build" e antes do gerar-seo.mjs.
// Regra: dado ausente vira "a informar" na pagina e entra na lista de pendencias. Nada e inventado.
// O texto e um modelo tecnico: precisa de revisao juridica antes do uso por empresa real.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const OUT = process.env.OUT_DIR || 'dist';
const E = JSON.parse(readFileSync('empresa.config.json', 'utf8'));
const P = E.privacidade || {};
const pend = new Set();
const avisos = [];

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const dado = (v, nome) => {
  if (String(v ?? '').trim()) return esc(v);
  pend.add(nome);
  return `<mark class="pendente">a informar: ${esc(nome)}</mark>`;
};
const lista = (itens) => `<ul>${itens.map((i) => `<li>${i}</li>`).join('')}</ul>`;
const tabela = (cab, linhas) => `<div class="rolavel" role="region" aria-label="Tabela" tabindex="0"><table><thead><tr>${cab.map((c) => `<th scope="col">${c}</th>`).join('')}</tr></thead><tbody>${linhas.map((l) => `<tr>${l.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;

if (P.publicoInfantil && !P.textoInfantil) {
  console.error('ERRO [gerar-legal] publicoInfantil=true exige texto proprio em privacidade.textoInfantil, escrito com apoio juridico (LGPD, art. 14, e ECA Digital, Lei 15.211/2025).');
  process.exit(1);
}

const nome = dado(E.nomeFantasia || E.razaoSocial, 'nome da empresa');
const empresaLegal = dado(E.razaoSocial || E.nomeFantasia, 'razão social');
const docTipo = E.documento?.tipo || 'CNPJ';
const doc = `${esc(docTipo)} ${dado(E.documento?.numero, docTipo)}`;
const en = E.endereco || {};
const endereco = en.rua && en.cidade && en.uf
  ? esc([en.rua, en.bairro, `${en.cidade}/${en.uf}`, en.cep && `CEP ${en.cep}`].filter(Boolean).join(', '))
  : dado('', 'endereço completo');
const emailPriv = P.email || E.email;
const canal = String(emailPriv || '').trim()
  ? (E.demonstracao ? esc(emailPriv) : `<a href="mailto:${esc(emailPriv)}?subject=${encodeURIComponent('LGPD: pedido sobre meus dados')}">${esc(emailPriv)}</a>`)
  : dado('', 'e-mail do canal de privacidade');
const vigencia = dado(P.vigencia, 'data de vigência');
const responsavel = P.encarregado
  ? `<p>Encarregado pelo tratamento de dados pessoais (DPO): <strong>${esc(P.encarregado)}</strong>. Contato: ${canal}.</p>`
  : P.pequenoPorte == null
    ? `<p>Canal de comunicação com o titular: ${canal}. ${dado('', 'encarregado (DPO), ou confirmação de que a empresa é agente de pequeno porte')}</p>`
    : P.pequenoPorte
    ? `<p>Canal de comunicação com o titular: ${canal}. A empresa se enquadra como agente de tratamento de pequeno porte e, por isso, mantém este canal no lugar da indicação de um encarregado (Resolução CD/ANPD nº 2/2022, art. 11).</p>`
    : `<p>Encarregado pelo tratamento de dados pessoais (DPO): ${dado('', 'nome do encarregado (DPO)')}. Contato: ${canal}.</p>`;

/* ---------- O que o site coleta: so entra na pagina o que estiver em "coletas" ---------- */
const COLETAS = {
  contato: ['Formulário e mensagens de contato', 'Nome, telefone, e-mail e o conteúdo da mensagem', 'Responder ao seu pedido e dar continuidade ao atendimento', 'Procedimentos preliminares a contrato, a seu pedido (art. 7º, V)', 'Enquanto durar o atendimento e, depois, pelos prazos legais aplicáveis'],
  whatsapp: ['Atendimento por WhatsApp', 'Número, nome de perfil e mensagens que você enviar', 'Atender você pelo canal que você escolheu', 'Procedimentos preliminares a contrato, a seu pedido (art. 7º, V)', 'Enquanto durar o atendimento e, depois, pelos prazos legais aplicáveis'],
  agendamento: ['Agendamento', 'Nome, contato, serviço, data e horário', 'Reservar e confirmar o seu horário', 'Execução de contrato ou procedimentos preliminares (art. 7º, V)', 'Até a conclusão do serviço e, depois, pelos prazos legais aplicáveis'],
  conta: ['Cadastro de conta', 'Nome, e-mail, telefone e senha protegida', 'Criar e manter o seu acesso', 'Execução de contrato (art. 7º, V)', 'Enquanto a conta existir'],
  compra: ['Compras', 'Dados de identificação, entrega e do pedido. O pagamento é processado pelo provedor de pagamento', 'Processar, entregar e dar suporte ao pedido', 'Execução de contrato e obrigação legal (art. 7º, V e II)', 'Pelos prazos fiscais e de defesa do consumidor'],
  newsletter: ['Novidades por e-mail', 'E-mail e, se informado, nome', 'Enviar as novidades que você pediu', 'Consentimento (art. 7º, I)', 'Até você cancelar'],
  curriculo: ['Trabalhe conosco', 'Dados do currículo', 'Avaliar a candidatura', 'Procedimentos preliminares a contrato, a seu pedido (art. 7º, V)', 'Durante o processo seletivo, salvo autorização para prazo maior'],
  analitico: ['Estatísticas de uso', 'Páginas visitadas, tipo de aparelho e localização aproximada', 'Entender o uso e melhorar o site', 'Consentimento (art. 7º, I)', 'Conforme a tabela da Política de Cookies'],
  marketing: ['Publicidade', 'Identificadores de cookies e interações com anúncios', 'Medir e direcionar anúncios', 'Consentimento (art. 7º, I)', 'Conforme a tabela da Política de Cookies'],
  mapa: ['Mapa incorporado', 'Endereço IP e dados técnicos recebidos pelo provedor do mapa', 'Mostrar como chegar', 'Consentimento, ao abrir o mapa (art. 7º, I)', 'Conforme a política do provedor do mapa'],
};
const coletas = P.coletas || [];
for (const c of coletas) if (!COLETAS[c]) { console.error(`ERRO [gerar-legal] coleta desconhecida: "${c}". Use: ${Object.keys(COLETAS).join(', ')}.`); process.exit(1); }
const registros = ['Registros técnicos de acesso', 'Endereço IP, data, hora e dados do navegador, gerados pela hospedagem', 'Segurança, estabilidade e cumprimento da lei', 'Obrigação legal e legítimo interesse (art. 7º, II e IX)', 'Pelo prazo legal, de 6 meses quando se aplica o Marco Civil da Internet (Lei 12.965/2014, art. 15)'];

const arm = E.armazenamento || [];
const opcionais = arm.filter((a) => a.categoria !== 'necessario');
for (const c of ['analitico', 'marketing']) {
  if (coletas.includes(c) && !arm.some((a) => a.categoria === c)) avisos.push(`coleta "${c}" declarada sem nenhum item correspondente em "armazenamento".`);
  if (!coletas.includes(c) && arm.some((a) => a.categoria === c)) avisos.push(`há cookie de "${c}" em "armazenamento", mas "coletas" não declara "${c}".`);
}

const hosp = P.hospedagem || {};
const exterior = hosp.pais && !/^brasil$/i.test(hosp.pais.trim());
const partilha = [
  ['Hospedagem do site', dado(hosp.nome, 'nome da hospedagem'), dado(hosp.pais, 'país da hospedagem'), 'Manter o site no ar'],
  ...(coletas.includes('whatsapp') ? [['Mensagens', 'WhatsApp (Meta)', 'Estados Unidos e outros países', 'Conversar com você, quando você escolhe esse canal']] : []),
  ...(P.compartilhamentos || []).map((c) => [esc(c.tipo), dado(c.nome, 'nome do parceiro'), dado(c.pais, 'país do parceiro'), esc(c.finalidade)]),
];
const temExterior = exterior || coletas.includes('whatsapp') || (P.compartilhamentos || []).some((c) => !/^brasil$/i.test(String(c.pais || '').trim()));

const DIREITOS = ['Confirmar se tratamos dados seus', 'Acessar os seus dados', 'Corrigir dados incompletos, inexatos ou desatualizados', 'Pedir anonimização, bloqueio ou eliminação de dados desnecessários, excessivos ou tratados em desacordo com a lei', 'Pedir a portabilidade a outro fornecedor, conforme a regulamentação', 'Eliminar os dados tratados com o seu consentimento, salvo as exceções legais', 'Saber com quem compartilhamos os seus dados', 'Saber que pode negar o consentimento e quais são as consequências', 'Revogar o consentimento a qualquer momento', 'Opor-se a tratamento feito em desacordo com a lei'];

const identificacao = `<dl>
  <dt>Empresa</dt><dd>${empresaLegal}${E.nomeFantasia && E.razaoSocial && E.nomeFantasia !== E.razaoSocial ? ` (${esc(E.nomeFantasia)})` : ''}</dd>
  <dt>${esc(docTipo)}</dt><dd>${dado(E.documento?.numero, docTipo)}</dd>
  <dt>Endereço</dt><dd>${endereco}</dd>
  <dt>Contato</dt><dd>${dado([E.telefone, E.email].filter(Boolean).join(' · '), 'telefone ou e-mail')}</dd>
  ${E.responsavelTecnico?.exigido ? `<dt>Responsável técnico</dt><dd>${dado([E.responsavelTecnico.nome, E.responsavelTecnico.registro].filter(Boolean).length === 2 ? `${E.responsavelTecnico.nome}, ${E.responsavelTecnico.registro}` : '', 'responsável técnico e registro no conselho')}</dd>` : ''}
</dl>`;

const SETOR = {
  saude: 'As informações deste site são informativas e não substituem consulta, diagnóstico ou tratamento feito por profissional habilitado. Em caso de emergência, ligue 192 (SAMU).',
  advocacia: 'O conteúdo deste site é informativo, não é consulta jurídica nem promessa de resultado. O envio de uma mensagem não cria, por si só, relação entre advogado e cliente.',
};
const setoriais = (E.avisosSetoriais || []).map((a) => `<p>${esc(SETOR[a] || a)}</p>`).join('');

/* ---------- Paginas ---------- */
const paginas = [];
const pagina = (slug, titulo, descricao, secoes) => paginas.push({ slug, titulo, descricao, secoes: secoes.filter(Boolean) });

pagina('politica-de-privacidade', 'Política de Privacidade', 'Quais dados pessoais este site trata, para quê, por quanto tempo e como exercer os seus direitos.', [
  ['Quem é responsável pelos seus dados', `<p>${empresaLegal}, ${doc}, é a controladora dos dados pessoais tratados neste site, nos termos da Lei Geral de Proteção de Dados (Lei 13.709/2018, a LGPD).</p>${identificacao}${responsavel}`],
  ['Quais dados tratamos e por quê', `<p>Coletamos só o necessário para cada finalidade.</p>${tabela(['Situação', 'Dados', 'Finalidade', 'Base legal (LGPD)', 'Por quanto tempo'], [...coletas.map((c) => COLETAS[c]), registros])}<p>Não use os campos de mensagem para enviar documentos, senhas ou informações de saúde.</p>`],
  ['Com quem compartilhamos', `<p>Não vendemos dados pessoais. Compartilhamos apenas com quem presta serviços necessários ao site, ou quando a lei exige.</p>${tabela(['Serviço', 'Quem', 'País', 'Finalidade'], partilha)}`],
  temExterior && ['Transferência internacional de dados', `<p>Parte desses serviços funciona fora do Brasil. Nesses casos, os dados técnicos de acesso e os que você nos enviar podem ser tratados nos países indicados na tabela acima, pelo tempo descrito nesta política e só para as finalidades listadas.</p><p>${empresaLegal} continua responsável por esses dados. Os prestadores os tratam em nosso nome, com medidas de segurança como criptografia e controle de acesso. Todos os seus direitos continuam valendo, inclusive o de apresentar petição à ANPD, e você pode pedir pelo canal ${canal} as cláusulas usadas na transferência.</p>`],
  ['Cookies e armazenamento no aparelho', `<p>${opcionais.length ? 'Usamos cookies opcionais somente depois da sua autorização, que pode ser retirada a qualquer momento.' : 'Usamos somente armazenamento necessário ao funcionamento do site ou às suas escolhas.'} Os detalhes estão na <a href="../politica-de-cookies/">Política de Cookies</a>.</p>`],
  ['Os seus direitos', `<p>A LGPD garante a você, entre outros, os direitos abaixo. Veja como pedir na página <a href="../lgpd/">Seus direitos na LGPD</a>.</p>${lista(DIREITOS)}`],
  ['Segurança', '<p>Adotamos medidas técnicas e administrativas para proteger os dados, como conexão criptografada (HTTPS) e acesso restrito a quem precisa atender você. Se houver incidente com risco ou dano relevante, comunicaremos a ANPD e as pessoas afetadas, como determina a lei.</p>'],
  ['Crianças e adolescentes', P.publicoInfantil ? P.textoInfantil : '<p>Este site não é dirigido a crianças e adolescentes, e não coletamos de propósito dados desse público. Se você perceber um envio desse tipo, avise pelo canal de privacidade para que possamos apagar os dados.</p>'],
  ['Mudanças nesta política', `<p>Podemos atualizar este texto quando o site ou a lei mudar. A versão em vigor é sempre a desta página. Vigente desde ${vigencia}.</p>`],
]);

pagina('politica-de-cookies', 'Política de Cookies', 'Quais cookies e dados de navegação este site guarda no seu aparelho e como controlar cada um.', [
  ['O que são', '<p>Cookies e o armazenamento local do navegador são pequenos registros guardados no seu aparelho. Eles permitem, por exemplo, lembrar uma escolha sua.</p>'],
  ['O que este site guarda', arm.length ? tabela(['Nome', 'Tipo', 'Categoria', 'Finalidade', 'Duração', 'Origem'], arm.map((a) => [`<code>${esc(a.nome)}</code>`, esc(a.tipo), a.categoria === 'necessario' ? 'Necessário' : a.categoria === 'analitico' ? 'Estatística (opcional)' : 'Publicidade (opcional)', esc(a.finalidade), esc(a.duracao), esc(a.origem)])) : '<p>Este site não guarda cookies nem dados no seu aparelho.</p>'],
  opcionais.length
    ? ['Como escolher', '<p>Os itens opcionais ficam desligados até você autorizar. Você pode aceitar, rejeitar ou mudar de ideia quando quiser, sem perder o acesso ao site.</p><p><a class="botao" href="../?preferencias-cookies">Rever minhas preferências</a></p>']
    : ['Por que não há aviso de cookies', '<p>Este site não usa cookies de estatística nem de publicidade. Por isso, não pedimos autorização ao abrir a página.</p>'],
  ['Como apagar pelo navegador', '<p>Você pode apagar ou bloquear cookies nas configurações de privacidade do seu navegador. Se bloquear os necessários, algumas escolhas deixarão de ser lembradas.</p>'],
  ['Contato', `<p>Dúvidas sobre cookies: ${canal}. Vigente desde ${vigencia}.</p>`],
]);

pagina('lgpd', 'Seus direitos na LGPD', 'Como pedir acesso, correção ou exclusão dos seus dados pessoais e em quanto tempo você recebe resposta.', [
  ['O que você pode pedir', lista(DIREITOS)],
  ['Como pedir', `<ol><li>Escreva para ${canal}.</li><li>Diga qual direito quer exercer e por qual canal falou conosco (formulário, WhatsApp ou outro).</li><li>Podemos pedir uma confirmação simples de identidade, para não entregar os seus dados a outra pessoa.</li></ol><p>O pedido é gratuito.</p>`],
  ['Em quanto tempo respondemos', P.pequenoPorte
    ? '<p>A confirmação simplificada de que tratamos seus dados é enviada em até 15 dias. A declaração completa segue o prazo do art. 19 da LGPD, contado em dobro para agentes de pequeno porte (Resolução CD/ANPD nº 2/2022, arts. 14 e 15).</p>'
    : '<p>A confirmação simplificada é imediata. A declaração completa é enviada em até 15 dias a partir do pedido (LGPD, art. 19).</p>'],
  ['Quem responde', responsavel],
  ['Se a resposta não resolver', '<p>Você pode apresentar petição à Agência Nacional de Proteção de Dados (ANPD), em <a href="https://www.gov.br/anpd" rel="noopener">gov.br/anpd</a>, e também aos órgãos de defesa do consumidor.</p>'],
]);

pagina('termos-de-uso', 'Termos de Uso', 'As condições para usar este site, os limites do conteúdo e os canais de contato da empresa.', [
  ['Quem mantém este site', identificacao],
  ['O que o site oferece', `<p>Este site apresenta ${nome} e os seus canais de atendimento. ${E.comercioEletronico ? 'As compras seguem também a página <a href="../trocas-e-devolucoes/">Trocas e devoluções</a>.' : 'Ele não vende produtos nem fecha contratos on-line: propostas, preços e prazos são confirmados no atendimento.'}</p>`],
  setoriais && ['Avisos do setor', setoriais],
  ['Uso correto', `<p>Ao usar o site, você concorda em não:</p>${lista(['enviar informações falsas ou de outras pessoas sem autorização', 'tentar acessar áreas restritas, sobrecarregar ou prejudicar o funcionamento do site', 'copiar textos, imagens, marcas ou código para uso comercial sem autorização'])}`],
  ['Conteúdo e marcas', '<p>Textos, imagens, marcas e o projeto visual pertencem à empresa ou aos seus licenciantes e são protegidos por lei. Imagens de terceiros seguem as licenças indicadas nos créditos, quando houver.</p>'],
  ['Links para outros sites', '<p>Alguns links levam a serviços de terceiros, como mapas, mensagens e redes sociais. Cada um tem regras e política de privacidade próprias.</p>'],
  ['Disponibilidade', '<p>Trabalhamos para manter o site correto e no ar, mas podem ocorrer pausas para manutenção ou falhas de terceiros. Se encontrar um erro, avise pelos canais acima.</p>'],
  ['Lei aplicável', `<p>Valem as leis do Brasil. Nada nestes termos reduz direitos garantidos ao consumidor, inclusive o de acionar a Justiça no lugar onde mora. Vigente desde ${vigencia}.</p>`],
]);

const A = E.acessibilidade || {};
pagina('acessibilidade', 'Acessibilidade', 'Recursos de acessibilidade verificados neste site, limitações conhecidas e como pedir ajuda.', [
  ['Nosso compromisso', '<p>Queremos que qualquer pessoa consiga usar este site. Ele foi projetado com base nas diretrizes internacionais WCAG e na Lei Brasileira de Inclusão (Lei 13.146/2015, art. 63).</p>'],
  ['Recursos verificados', A.recursosTestados?.length ? `${lista(A.recursosTestados.map(esc))}<p>Última verificação: ${dado(A.avaliadoEm, 'data da verificação de acessibilidade')}.</p>` : `<p>${dado('', 'recursos de acessibilidade testados')}</p>`],
  A.limitacoes?.length && ['Limitações conhecidas', lista(A.limitacoes.map(esc))],
  ['Menos movimento', '<p>As animações acompanham a sua rolagem. Se preferir uma versão calma, use o botão “Reduzir movimento” no rodapé da página inicial; a escolha fica salva neste aparelho.</p>'],
  ['Encontrou uma barreira?', `<p>Conte o que aconteceu e em qual página: ${canal}. Se preferir, peça a informação por outro meio e atenderemos você.</p>`],
]);

if (E.comercioEletronico) {
  pagina('trocas-e-devolucoes', 'Trocas e devoluções', 'Como desistir da compra, trocar um produto e receber o seu dinheiro de volta.', [
    ['Direito de arrependimento: 7 dias', '<p>Em compras feitas pela internet, você pode desistir em até 7 dias, contados da assinatura do contrato ou do recebimento do produto ou serviço, sem precisar justificar (Código de Defesa do Consumidor, art. 49). Os valores pagos são devolvidos, com atualização monetária.</p>'],
    ['Como pedir', `<p>Use o mesmo canal da compra ou escreva para ${canal}. Confirmaremos o recebimento do pedido de imediato e avisaremos a administradora do cartão ou a instituição financeira para cancelar a cobrança ou fazer o estorno (Decreto 7.962/2013, art. 5º).</p>`],
    ['Produto com defeito', '<p>Se o produto apresentar defeito, fale conosco com o número do pedido e, se possível, fotos. Aplicam-se os prazos e as opções do Código de Defesa do Consumidor.</p>'],
    ['Quem vende', identificacao],
  ]);
}

/* ---------- Molde: use scripts/molde-legal.html para dar a cada site a sua propria identidade ---------- */
const T = { fundo: '#ffffff', texto: '#161616', apoio: '#5a5a5a', acento: '#0b57d0', fonteTitulo: 'Georgia, serif', fonteTexto: 'system-ui, sans-serif', ...(E.tema || {}) };
const lum = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
for (const k of ['texto', 'apoio', 'acento']) if ([T[k], T.fundo].every((c) => /^#[0-9a-f]{6}$/i.test(c)) && contraste(T[k], T.fundo) < 4.5) avisos.push(`contraste de "${k}" sobre o fundo é ${contraste(T[k], T.fundo).toFixed(2)}:1 (mínimo 4,5:1).`);

const home = existsSync(join(OUT, 'index.html')) ? readFileSync(join(OUT, 'index.html'), 'utf8') : '';
const base = process.env.BASE_PATH || '/';
const icones = [...home.matchAll(/<link [^>]*rel="(?:icon|apple-touch-icon|manifest|shortcut icon)"[^>]*>/g)].map((m) => m[0]).join('\n    ');
const og = home.match(/<meta property="og:image" content="([^"]+)"/)?.[1] || '';

const MOLDE = existsSync('scripts/molde-legal.html') ? readFileSync('scripts/molde-legal.html', 'utf8') : `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>{{titulo}} | {{empresa}}</title>
    <meta name="description" content="{{descricao}}">
    <meta name="theme-color" content="${T.fundo}">
    <meta property="og:type" content="website">
    <meta property="og:title" content="{{titulo}} | {{empresa}}">
    <meta property="og:description" content="{{descricao}}">
    {{ogimage}}
    {{icones}}
    <style>
      :root { --fundo: ${T.fundo}; --texto: ${T.texto}; --apoio: ${T.apoio}; --acento: ${T.acento}; }
      * { box-sizing: border-box; }
      html { -webkit-text-size-adjust: 100%; scroll-padding-top: 1.5rem; }
      body { margin: 0; background: var(--fundo); color: var(--texto); font: 400 1.0625rem/1.65 ${T.fonteTexto}; }
      a { color: var(--acento); text-underline-offset: .2em; } a:focus-visible, .rolavel:focus-visible { outline: 3px solid var(--acento); outline-offset: 3px; }
      .pular { position: absolute; left: -999px; } .pular:focus { left: 1rem; top: 1rem; background: var(--fundo); padding: .75rem 1rem; }
      header, main, footer { width: min(100% - 2.5rem, 46rem); margin-inline: auto; }
      header { padding-block: 1.75rem; } header a { display: inline-block; padding-block: .6rem; color: inherit; font-weight: 600; text-decoration: none; }
      h1 { font: 400 clamp(2.1rem, 8vw, 3.6rem)/1.05 ${T.fonteTitulo}; letter-spacing: -.02em; margin: 1.5rem 0 1rem; text-wrap: balance; }
      h2 { font: 400 clamp(1.35rem, 4.5vw, 1.75rem)/1.2 ${T.fonteTitulo}; margin: 3rem 0 .75rem; text-wrap: balance; }
      p, li, dd { max-width: 68ch; } .resumo { color: var(--apoio); font-size: 1.15rem; } li + li { margin-top: .35rem; }
      dl { display: grid; grid-template-columns: minmax(7rem, auto) 1fr; gap: .4rem 1.25rem; } dt { color: var(--apoio); } dd { margin: 0; overflow-wrap: anywhere; }
      .rolavel { overflow-x: auto; margin-block: 1.25rem; } table { border-collapse: collapse; min-width: 42rem; width: 100%; font-size: .95rem; line-height: 1.5; }
      th, td { text-align: left; vertical-align: top; padding: .75rem .9rem .75rem 0; border-bottom: 1px solid color-mix(in srgb, var(--texto) 18%, transparent); } th { color: var(--apoio); font-weight: 600; }
      .pendente { background: #ffe08a; color: #3d2c00; padding: .05em .35em; } .aviso { border: 1px solid currentColor; padding: .85rem 1.1rem; }
      .botao { display: inline-block; padding: .8rem 1.2rem; border: 1px solid currentColor; text-decoration: none; }
      footer { margin-top: 4rem; padding-block: 1.5rem 3rem; border-top: 1px solid color-mix(in srgb, var(--texto) 18%, transparent); } footer ul { list-style: none; padding: 0; display: flex; flex-wrap: wrap; gap: 0 1.5rem; margin: 0; } footer a { display: inline-block; padding-block: .65rem; } footer li + li { margin: 0; }
      @media (max-width: 30rem) { dl { grid-template-columns: 1fr; gap: 0; } dd { margin-bottom: .75rem; } }
      @media print { header, footer, .pular { display: none; } }
    </style>
  </head>
  <body>
    <a class="pular" href="#conteudo">Pular para o conteúdo</a>
    <header><a href="../">← {{empresa}}</a></header>
    <main id="conteudo">
      {{demonstracao}}
      <h1>{{titulo}}</h1>
      <p class="resumo">{{descricao}}</p>
      {{conteudo}}
    </main>
    <footer><nav aria-label="Informações legais"><ul>{{navegacao}}</ul></nav></footer>
  </body>
</html>
`;

const nomeTexto = esc(E.nomeFantasia || E.razaoSocial || 'Empresa');
for (const p of paginas) {
  const nav = paginas.map((q) => `<li>${q.slug === p.slug ? `<a href="./" aria-current="page">${q.titulo}</a>` : `<a href="../${q.slug}/">${q.titulo}</a>`}</li>`).join('');
  const vars = {
    titulo: p.titulo, descricao: p.descricao, empresa: nomeTexto, icones, navegacao: nav,
    ogimage: og ? `<meta property="og:image" content="${og}">` : '',
    demonstracao: E.demonstracao ? `<p class="aviso">${esc(E.avisoDemonstracao || 'Site demonstrativo: a empresa é fictícia e este documento serve apenas de modelo.')}</p>` : '',
    conteudo: p.secoes.map(([t, h]) => `<section><h2>${t}</h2>${h}</section>`).join('\n      '),
  };
  const dir = join(OUT, p.slug);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'index.html'), MOLDE.replace(/\{\{(\w+)\}\}/g, (m, k) => vars[k] ?? m));
}

console.log(`[gerar-legal] ${paginas.length} paginas: ${paginas.map((p) => p.slug).join(', ')} (base ${base})`);
if (opcionais.length) console.log('[gerar-legal] ha cookies opcionais: o aviso de consentimento (src/consentimento.ts) e obrigatorio.');
for (const a of avisos) console.warn(`[gerar-legal] AVISO: ${a}`);
if (pend.size) console.warn(`[gerar-legal] PENDENTE (aparece marcado na pagina; copie para o ENTREGA.md): ${[...pend].join('; ')}`);
