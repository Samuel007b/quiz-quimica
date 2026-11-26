const app=document.getElementById('app');
const QTD=10, LETRAS='ABCDE';
let banco=[], quiz=[], i=0, pontos=0, respondida=false, librasLigado=false;

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const embaralhar=a=>{a=[...a];for(let k=a.length-1;k>0;k--){const j=Math.floor(Math.random()*(k+1));[a[k],a[j]]=[a[j],a[k]];}return a;};

function validar(d){
  const l=Array.isArray(d)?d:d.questoes;
  if(!Array.isArray(l)||!l.length) throw new Error('O JSON precisa ser uma lista de questões.');
  l.forEach((q,n)=>{
    if(!q.pergunta||!Array.isArray(q.alternativas)||q.alternativas.length<2||!Number.isInteger(q.correta)||q.correta<0||q.correta>=q.alternativas.length)
      throw new Error('Questão '+(n+1)+' inválida: confira "pergunta", "alternativas" e "correta" (número da alternativa certa, começando em 0).');
  });
  return l;
}

async function iniciar(){
  try{
    const r=await fetch('perguntas.json',{cache:'no-store'});
    if(!r.ok) throw new Error('arquivo não encontrado');
    banco=validar(await r.json());
    telaInicial();
  }catch(e){
    telaArquivo(e instanceof SyntaxError?'Há um erro de digitação no perguntas.json (vírgula, aspas ou colchete faltando).':e.message);
  }
}

function telaArquivo(msg){
  app.innerHTML=`<h2>Carregue as perguntas</h2>
  <p>Não foi possível abrir o perguntas.json automaticamente (isso acontece ao abrir o site direto do computador). Selecione o arquivo manualmente:</p>
  <p class="erro" role="alert">${esc(msg)}</p>
  <label class="arquivo" style="display:inline-block">Escolher perguntas.json
  <input type="file" id="arq" accept=".json,application/json" style="position:absolute;opacity:0;width:1px"></label>`;
  document.getElementById('arq').onchange=async e=>{
    try{banco=validar(JSON.parse(await e.target.files[0].text()));telaInicial();}
    catch(err){telaArquivo(err instanceof SyntaxError?'Há um erro de digitação no arquivo JSON.':err.message);}
  };
}

function telaInicial(){
  const n=Math.min(QTD,banco.length);
  app.innerHTML=`<h2>Pronto para começar?</h2>
  <p>Você vai responder ${n} questões sorteadas entre ${banco.length} disponíveis. No final, vê sua pontuação.</p>
  <button class="principal" id="comecar">Começar quiz</button>`;
  document.getElementById('comecar').onclick=comecar;
  app.focus();
}

function comecar(){
  quiz=embaralhar(banco).slice(0,QTD).map(q=>({...q,alts:embaralhar(q.alternativas.map((t,k)=>({t,ok:k===q.correta})))}));
  i=0;pontos=0;mostrar();
}

function cardLibras(q){
  return `<h2>Conteúdo em LIBRAS</h2>
  <p>O avatar do VLibras traduz esta questão automaticamente. Se ele não aparecer, clique no botão abaixo.</p>
  <button type="button" id="traduzir">Traduzir esta questão em LIBRAS</button>
  <p>Texto enviado ao tradutor:</p><p class="glosa">${esc(textoLibras(q))}</p>`;
}
function textoLibras(q){
  return (q.audio||q.pergunta)+' '+q.alts.map((a,k)=>'Alternativa '+LETRAS[k]+': '+a.t+'.').join(' ');
}
function traduzirLibras(texto){
  const painel=document.querySelector('[vw-plugin-wrapper]');
  const botao=document.querySelector('[vw-access-button]');
  if(botao&&painel&&!painel.classList.contains('active')) botao.click();
  setTimeout(()=>{
    const w=window.vlibrasWidget;
    const p=(w&&(w.player||(w.plugin&&w.plugin.player)))||(window.plugin&&window.plugin.player);
    try{ if(p&&typeof p.translate==='function'){ p.translate(texto); return; } }catch(e){}
    document.getElementById('fb').textContent='Não consegui acionar o avatar automaticamente. Clique no texto da questão com o VLibras aberto (mão azul na lateral).';
  },1200);
}

function textoAudio(q){
  return (q.audio||q.pergunta)+'. '+q.alts.map((a,k)=>'Alternativa '+LETRAS[k]+': '+a.t).join('. ');
}
function falar(t){
  if(!('speechSynthesis' in window)){alert('Seu navegador não tem suporte a áudio por voz.');return;}
  speechSynthesis.cancel();
  const u=new SpeechSynthesisUtterance(t);u.lang='pt-BR';speechSynthesis.speak(u);
}

function mostrar(){
  if('speechSynthesis' in window) speechSynthesis.cancel();
  respondida=false;
  const q=quiz[i];
  app.innerHTML=`<div class="info"><span>Questão ${i+1} de ${quiz.length}</span><span>Acertos: ${pontos}</span></div>
  <div class="barra" aria-hidden="true"><div style="width:${i/quiz.length*100}%"></div></div>
  <form id="f"><fieldset tabindex="-1"><legend>${esc(q.pergunta)}</legend>
  ${q.alts.map((a,k)=>`<label class="alt"><input type="radio" name="alt" value="${k}"><span><strong>${LETRAS[k]}.</strong> ${esc(a.t)}</span></label>`).join('')}
  </fieldset>
  <div class="ferr">
    <button type="button" id="ouvir">Ouvir questão e alternativas</button>
    <label><input type="checkbox" id="lb" ${librasLigado?'checked':''}> Mostrar card de LIBRAS</label>
  </div>
  <aside id="libras" aria-label="Card de LIBRAS" ${librasLigado?'':'hidden'}>${cardLibras(q)}</aside>
  <p id="fb" role="status" aria-live="polite"></p>
  <button class="principal" id="ok" type="submit">Responder</button></form>`;
  document.getElementById('ouvir').onclick=()=>falar(textoAudio(q));
  const tr=()=>traduzirLibras(textoLibras(q));
  document.getElementById('traduzir').onclick=tr;
  document.getElementById('lb').onchange=e=>{librasLigado=e.target.checked;document.getElementById('libras').hidden=!librasLigado;if(librasLigado)tr();};
  if(librasLigado) tr();
  document.getElementById('f').onsubmit=responder;
  app.querySelector('fieldset').focus({preventScroll:false});
}

function responder(e){
  e.preventDefault();
  const q=quiz[i],fb=document.getElementById('fb'),btn=document.getElementById('ok');
  if(respondida){i++;i<quiz.length?mostrar():resultado();return;}
  const sel=app.querySelector('input[name=alt]:checked');
  if(!sel){fb.textContent='Escolha uma alternativa antes de responder.';return;}
  respondida=true;
  const rotulos=[...app.querySelectorAll('.alt')];
  const k=+sel.value,certa=q.alts.findIndex(a=>a.ok);
  rotulos[certa].classList.add('certa');
  if(k===certa){pontos++;fb.textContent='Correto! '+(q.explicacao||'');}
  else{rotulos[k].classList.add('errada');fb.textContent='Incorreto. A resposta certa é a alternativa '+LETRAS[certa]+': '+q.alts[certa].t+'. '+(q.explicacao||'');}
  app.querySelectorAll('input[name=alt]').forEach(r=>r.disabled=true);
  btn.textContent=i+1<quiz.length?'Próxima questão':'Ver resultado';
}

function resultado(){
  const n=quiz.length,p=pontos/n;
  const msg=p===1?'Perfeito! Você domina as funções orgânicas.':p>=.7?'Muito bem! Falta pouco para dominar o conteúdo.':p>=.4?'Bom começo. Vale revisar as funções que você errou.':'Revise o conteúdo e tente de novo, você consegue!';
  app.innerHTML=`<h2>Resultado final</h2>
  <p class="nota" id="nota">${pontos} de ${n}</p><p>${msg}</p>
  <div class="acoes"><button class="principal" id="again">Jogar de novo com novas questões</button>
  <button id="ouvirR">Ouvir resultado</button></div>`;
  document.getElementById('again').onclick=comecar;
  document.getElementById('ouvirR').onclick=()=>falar('Você acertou '+pontos+' de '+n+' questões. '+msg);
  app.focus();
}
iniciar();
