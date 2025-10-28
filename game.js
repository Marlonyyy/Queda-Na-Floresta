/* game.js — motor simples e limpo para a visual novel
   Responsabilidades mínimas:
   - permitir que o jogador escolha um nome no início
   - usar esse nome em diálogos (substituindo token {{player}})
   - manter botões de escolha fora do balão de diálogo
   - carregar sprites em #leftChar e #rightChar usando convenção de nomes
*/
(function(){
  // --- Inicializações e utilitários mínimos (DOM bindings e helpers) ---
  const choicesEl = document.getElementById('choices');
  const speakerEl = document.getElementById('speaker');
  const textEl = document.getElementById('text');
  const menu = document.getElementById('menu');
  const overlay = document.getElementById('overlay');
  const chapterTitleEl = document.getElementById('chapterTitle');
  const leftChar = document.getElementById('leftChar');
  const rightChar = document.getElementById('rightChar');

  // state persisted simply
  const persisted = localStorage.getItem('VN_STATE');
  const state = persisted ? JSON.parse(persisted) : { sceneId: 'c1_0', playerName: null, relations: { rebeca:50, julia:50 } };
  function save(){ try{ localStorage.setItem('VN_STATE', JSON.stringify(state)); }catch(e){console.warn('save failed', e);} }

  // small UI helpers
  function showModal(title, html){
    const wrap = document.createElement('div'); wrap.className = 'simple-modal-overlay';
    const inner = document.createElement('div'); inner.className = 'simple-modal-content';
    inner.innerHTML = `<h3>${title}</h3>${html}<div class='simple-modal-buttons'><button class='btn wide' id='closeModal'>Fechar</button></div>`;
    wrap.appendChild(inner); document.body.appendChild(wrap);
    inner.querySelector('#closeModal').addEventListener('click', ()=> wrap.remove());
  }

  function format(t){ if (!t) return ''; return String(t).replace(/\{\{player\}\}/g, state.playerName || 'Você'); }

  // typing effect (returns a promise)
  let typer = null;
  function typeText(txt, speed = 22){
    if (!textEl) return Promise.resolve();
    return new Promise(resolve=>{
      textEl.textContent = '';
      textEl.dataset.fullText = String(txt || '');
      let i = 0;
      txt = String(txt || '');
      clearInterval(typer);
      typer = setInterval(()=>{
        i++;
        textEl.textContent = txt.slice(0,i);
        if (i >= txt.length){ clearInterval(typer); typer = null; resolve(); }
      }, speed);
    });
  }

  // choices renderer
  let currentChoices = [];
  function renderChoices(list){
    currentChoices = list || [];
    if (!choicesEl) return;
    choicesEl.innerHTML = '';
    for (let i=0;i<currentChoices.length;i++){
      const opt = currentChoices[i];
      const b = document.createElement('button'); b.className = 'choice'; b.type = 'button'; b.textContent = opt.label || '...';
      if (opt.lock && opt.lock()) b.classList.add('locked');
      choicesEl.appendChild(b);
    }
  }

  // basic goto/scene runner
  const S = {};
  async function goto(id){
    if (!id) return;
    state.sceneId = id; save();
    const fn = S[id];
    if (typeof fn === 'function'){
      try{ await fn(); }catch(e){ console.error('Scene error', e); }
    }else{
      console.warn('Scene not found:', id);
    }
  }

  // simple sprite setter
  function normName(name){ return (name||'').normalize('NFKD').replace(/\p{Diacritic}/gu,'').replace(/[^a-zA-Z0-9]/g,'').toLowerCase(); }
  function setSprite(side, name, expr){
    const el = side === 'left' ? leftChar : rightChar;
    if (!el) return;
    if (!name) { el.src = ''; el.classList.remove('show'); return; }
    const path = `assets/${normName(name)}_${expr || 'neutral'}.svg`;
    el.src = path; el.classList.add('show');
  }

  function playClickSound(){ /* no-op for now */ }

  // expose some for debug
  window.VN = window.VN || {};
  window.VN.state = state;
  window.VN.save = save;
  window.VN.goto = goto;
  window.VN.setSprite = setSprite;

  // Bind delegated click handler safely after we defined renderChoices/currentChoices
  if (choicesEl) choicesEl.addEventListener('click', (e)=>{
    const btn = e.target.closest && e.target.closest('button.choice');
    if (!btn) return;
    const idx = Array.prototype.indexOf.call(choicesEl.children, btn);
    const opt = currentChoices[idx];
    playClickSound();
    if (opt && opt.onClick) opt.onClick();
  });


  // relações entre 0 e 100 (afeta desbloqueio de contato físico)
  state.relations = state.relations || { rebeca: 50, julia: 50 };
  function changeRel(name, delta){
    if (!(name in state.relations)) state.relations[name] = 50;
    state.relations[name] = Math.max(0, Math.min(100, state.relations[name] + delta));
    save();
  }

  // helper: sequência de falas (array de [speaker,text])
  async function speakSequence(seq){
    for (const item of seq){
      const who = item[0];
      const text = format(item[1]);
      if (speakerEl) speakerEl.textContent = who;
      await typeText(text);
      // adicionar hint e aguardar clique/tecla antes de continuar
      addContinueHint();
      await waitForContinue();
    }
  }

  // Cena de abertura — Capítulo 1
  S.c1_0 = async ()=>{
    speakerEl && (speakerEl.textContent = 'Narrador');
    await typeText(format('O vento insiste entre as copas. Você acorda com folhas no rosto e uma voz feminina perguntando seu nome: "{{player}}?"'));
    renderChoices([
      { label: 'Responder que está bem', onClick: ()=> goto('c1_meet_rebeca') },
      { label: 'Tentar lembrar o que aconteceu', onClick: ()=> goto('c1_memory') }
    ]);
    setSprite('left','Rebeca','neutral');
  };

  S.c1_memory = async ()=>{
    await speakSequence([
      ['Narrador','Fragmentos vêm e vão — o barulho do motor, a luz que quebrou na cabine.'],
      ['Narrador','Mas agora não é momento de lembrar. Precisa se mover.']
    ]);
    renderChoices([{ label: 'Levantar e procurar as vozes', onClick: ()=> goto('c1_meet_rebeca') }]);
  };

  S.c1_meet_rebeca = async ()=>{
    await speakSequence([
      ['Rebeca','Ei, você acordou! Eu sou a Rebeca. Está bem?'],
      ['Você','... Acho que sim. Obrigado.']
    ]);
    changeRel('rebeca', +2);
    renderChoices([
      { label: 'Agradecer e oferecer ajuda', onClick: ()=> goto('c1_meet_julia') },
      { label: 'Perguntar pelo grupo', onClick: ()=> goto('c1_ask_group') }
    ]);
    setSprite('left','Rebeca','worried');
  };

  S.c1_ask_group = async ()=>{
    await speakSequence([
      ['Rebeca','Tem mais gente. Uma menina — Júlia — e... outra pessoa. Estamos juntos.'],
      ['Você','Certo. Vamos nos reunir então.']
    ]);
    renderChoices([{ label: 'Ir atrás das vozes', onClick: ()=> goto('c1_meet_julia') }]);
  };

  S.c1_meet_julia = async ()=>{
    await speakSequence([
      ['Júlia','Graças a Deus! Você acordou. Eu sou a Júlia.'],
      ['Rebeca','Que bom que estamos todos aqui.'],
      ['Você','Que bom ver vocês...']
    ]);
    changeRel('julia', +3);
    renderChoices([
      { label: 'Sugerir montar um acampamento', onClick: ()=> goto('c1_camp') },
      { label: 'Oferecer ajuda imediata', onClick: ()=> goto('c1_camp_help') }
    ]);
    setSprite('left','Rebeca','neutral');
    setSprite('right','Julia','neutral');
  };

  S.c1_camp = async ()=>{
    await speakSequence([
      ['Narrador','Vocês montam um acampamento improvisado. O crepitar de um pequeno fogo dá forma a conversas tímidas.'],
      ['Rebeca','Obrigada por me ajudar com a lona...'],
      ['Júlia','Precisamos racionar água amanhã.']
    ]);
    renderChoices([
      { label: 'Sentar com Rebeca', onClick: ()=> goto('c1_camp_rebeca') },
      { label: 'Sentar com Júlia', onClick: ()=> goto('c1_camp_julia') },
      { label: 'Cuidar do fogo', onClick: ()=> goto('c1_camp_fire') }
    ]);
  };

  S.c1_camp_help = async ()=>{
    await speakSequence([
      ['Você','Posso ajudar? Talvez eu consiga consertar algo.'],
      ['Rebeca','Se você fizer isso, eu te devo uma.']
    ]);
    changeRel('rebeca', +2);
    renderChoices([{ label: 'Aceitar e trabalhar juntos', onClick: ()=> goto('c1_camp') }]);
  };

  // Interações com Rebeca (toque liberado apenas se relação >= 60)
  S.c1_camp_rebeca = async ()=>{
    await speakSequence([
      ['Rebeca','Que bom que ficou por perto. Está tudo bem com você?'],
      ['Você','Sim, só um pouco tonto. Obrigado por ter cuidado.']
    ]);
    renderChoices([
      { label: 'Segurar a mão dela', lock: ()=> state.relations.rebeca < 60, onClick: async ()=>{
          // diálogo longo ao segurar a mão
          await speakSequence([
            ['Você','Posso... segurar sua mão?'],
            ['Rebeca','U-uhm...'],
            ['Narrador','Você segura a mão dela. O calor é real; por um momento há apenas silêncio e o pequeno estalo do fogo.'],
            ['Rebeca','Obrigada. Isso me acalma.']
          ]);
          changeRel('rebeca', +10);
          goto('c1_camp_after_touch');
        }
      },
      { label: 'Abraçar de leve (beijo possível se relação alta)', lock: ()=> state.relations.rebeca < 75, onClick: async ()=>{
          await speakSequence([
            ['Você','Posso te abraçar?'],
            ['Rebeca','Se você quiser...'],
            ['Narrador','Vocês se abraçam. Mais tarde, num momento íntimo, você pode tentar um beijo se a relação permitir.']
          ]);
          changeRel('rebeca', +12);
          goto('c1_camp_after_touch');
        }
      },
      { label: 'Voltar', onClick: ()=> goto('c1_camp') }
    ]);
  };

  S.c1_camp_after_touch = async ()=>{
    await speakSequence([
      ['Rebeca','Senti-me segura... obrigada.'],
      ['Você','Sempre que precisar.']
    ]);
    renderChoices([
      { label: 'Conversar com Júlia', onClick: ()=> goto('c1_camp_julia') },
      { label: 'Dormir um pouco', onClick: ()=> goto('c1_sleep') }
    ]);
  };

  // Interações com Júlia
  S.c1_camp_julia = async ()=>{
    await speakSequence([
      ['Júlia','Gosto de ouvir você falar. Tem algo em você...'],
      ['Você','Fico feliz em escutar isso.']
    ]);
    renderChoices([
      { label: 'Flertar de forma sutil', onClick: async ()=>{
          await speakSequence([
            ['Você','Sabe, sua risada tem algo que me acalma.'],
            ['Júlia','Que graça... obrigada.']
          ]);
          changeRel('julia', +8);
          goto('c1_camp_after_julia');
        }
      },
      { label: 'Segurar o ombro dela (requer relação)', lock: ()=> state.relations.julia < 65, onClick: async ()=>{
          await speakSequence([
            ['Você','Posso?'],
            ['Júlia','Claro...'],
            ['Narrador','Você segura o ombro dela com cuidado. O olhar dela encontra o seu e por um instante o mundo lá fora some.']
          ]);
          changeRel('julia', +12);
          goto('c1_camp_after_julia');
        }
      },
      { label: 'Voltar', onClick: ()=> goto('c1_camp') }
    ]);
  };

  S.c1_camp_after_julia = async ()=>{
    await speakSequence([
      ['Júlia','Gosto de como você cuida das pessoas.'],
      ['Você','Faço o que posso.']
    ]);
    renderChoices([
      { label: 'Ficar conversando', onClick: ()=> goto('c1_sleep') },
      { label: 'Propor vigília em dupla', onClick: ()=> goto('c1_watch') }
    ]);
  };

  S.c1_watch = async ()=>{
    await speakSequence([
      ['Narrador','Você e Júlia combinam de vigiar por algumas horas. O céu limpa e as estrelas aparecem.'],
      ['Júlia','Obrigada por ficar comigo.']
    ]);
    changeRel('julia', +5);
    renderChoices([{ label: 'Continuar a noite', onClick: ()=> goto('c1_sleep') }]);
  };

  S.c1_sleep = async ()=>{
    await speakSequence([
      ['Narrador','A noite é curta e cheia de pequenas esperanças. Vocês dormem, mas a proximidade mudou coisas.']
    ]);
    // Avança para final do capítulo (placeholder para próximos capítulos longos)
    renderChoices([{ label: 'Continuar para o próximo dia', onClick: ()=> goto('c1_day2') }]);
  };

  S.c1_day2 = async ()=>{
    await speakSequence([
      ['Narrador','O amanhecer traz decisões. O relacionamento com Rebeca e Júlia influenciará como elas reagem às suas propostas.'],
      ['Rebeca','Está pronto para seguir?']
    ]);
    renderChoices([
      { label: 'Seguir com o grupo', onClick: ()=> goto('c1_journey') },
      { label: 'Ficar para cuidar do acampamento', onClick: ()=> goto('c1_stay') }
    ]);
  };

  S.c1_journey = async ()=>{
    await speakSequence([
      ['Narrador','Vocês partem. Caminhos se abrem e conversas se aprofundam.']
    ]);
  renderChoices([{ label: 'Fim do Capítulo 1 (placeholder)', onClick: ()=> goto('c2_0') }]);
  };

  S.c1_stay = async ()=>{
    await speakSequence([
      ['Narrador','Você decide ficar e ajudar no acampamento. As meninas agradecem e a relação se aprofunda com pequenos gestos.']
    ]);
    changeRel('rebeca', +5); changeRel('julia', +3);
  renderChoices([{ label: 'Fim do Capítulo 1 (placeholder)', onClick: ()=> goto('c2_0') }]);
  }

  // Save / Load slots (menu)
  function saveToSlot(n){
    try{
      localStorage.setItem(`VN_SLOT_${n}`, JSON.stringify(state));
      showModal('Jogo salvo', `<p>Progresso salvo no Slot ${n}.</p>`);
    }catch(err){ showModal('Erro', '<p>Não foi possível salvar.</p>'); }
  }
  function loadFromSlot(n){
    const raw = localStorage.getItem(`VN_SLOT_${n}`);
    if (!raw){ showModal('Erro', '<p>Slot vazio.</p>'); return; }
    try{
      const s = JSON.parse(raw);
      Object.assign(state, s);
      save();
      if (menu) menu.classList.add('hidden');
      goto(state.sceneId);
    }catch(err){ showModal('Erro', '<p>Save inválido.</p>'); }
  }
  document.querySelectorAll('[data-save]').forEach(b=> b.addEventListener('click', ()=> saveToSlot(b.dataset.save) ));
  document.querySelectorAll('[data-load]').forEach(b=> b.addEventListener('click', ()=> loadFromSlot(b.dataset.load) ));

  // Bind do botão de menu superior (caso exista na HUD)
  const topMenuBtn = document.getElementById && document.getElementById('btnMenu');
  if (topMenuBtn && menu) topMenuBtn.addEventListener('click', ()=> menu.classList.toggle('hidden'));

  // Clique na caixa de diálogo: completa o texto (se estiver digitando) ou não faz nada
  const textbox = document.getElementById && document.getElementById('textbox');
  if (textbox && textEl) textbox.addEventListener('click', ()=>{
    if (typer){ clearInterval(typer); typer = null; textEl.textContent = String(textEl.dataset && textEl.dataset.fullText ? textEl.dataset.fullText : textEl.textContent); }
  });

  // HUD: relação removida (valor mantido no estado, sem HUD)

  // --- Capítulo 2: continuação do Capítulo 1 (sem finais no Capítulo 1) ---
  S.c2_0 = async ()=>{
    // Pequena transição de capítulo — título e objetivos
    if (chapterTitleEl){
      chapterTitleEl.textContent = 'Capítulo 2 — Entre Ruínas e Escolhas';
      overlay && overlay.classList.add('active');
      await new Promise(r=> setTimeout(r, 1200));
      overlay && overlay.classList.remove('active');
    }
    speakerEl && (speakerEl.textContent = 'Narrador');
    await typeText(format('O grupo segue por uma trilha marcada por destroços. O que parecia um dia simples agora traz decisões: liderança, quem vigia, e um caminho a escolher.'));
    renderChoices([
      { label: 'Assumir a liderança do grupo', onClick: ()=> goto('c2_lead') },
      { label: 'Seguir ao lado das garotas', onClick: ()=> goto('c2_follow') }
    ]);
  };

  S.c2_lead = async ()=>{
    await speakSequence([
      ['Narrador','Você se coloca à frente, tentando mapear o melhor caminho. Rebeca observa com confiança, Júlia se aproxima com um olhar atento.'],
      ['Rebeca','Se você guiar, confiamos em você.']
    ]);
    changeRel('rebeca', +3);
    renderChoices([
      { label: 'Sugerir seguir por uma trilha costeira (mais riscos)', onClick: ()=> goto('c2_risky') },
      { label: 'Escolher caminho seguro pelo vale', onClick: ()=> goto('c2_safe') }
    ]);
  };

  S.c2_follow = async ()=>{
    await speakSequence([
      ['Narrador','Você caminha entre elas, conversando baixo. Júlia conta histórias sobre a cidade de onde vinha.'],
      ['Júlia','Se você quiser, posso te mostrar um jeito de amarrar uma bota melhor.']
    ]);
    changeRel('julia', +4);
    renderChoices([
      { label: 'Pedir para ela ensinar agora', onClick: ()=> goto('c2_talk_skill') },
      { label: 'Guardar a conversa para mais tarde', onClick: ()=> goto('c2_keep_walk') }
    ]);
  };

  // pequenas cenas demonstrativas (podem ser expandidas pelo autor)
  S.c2_risky = async ()=>{ await speakSequence([['Narrador','O trecho costeiro exige cuidado — pedras soltas e ventos fortes.']]); changeRel('rebeca',+2); renderChoices([{ label:'Continuar', onClick: ()=> goto('c2_road_choice') }]); };
  S.c2_safe = async ()=>{ await speakSequence([['Narrador','Pelo vale é mais calmo, menos riscos imediatos, mas podem perder tempo.']]); changeRel('rebeca',+1); renderChoices([{ label:'Continuar', onClick: ()=> goto('c2_road_choice') }]); };
  S.c2_talk_skill = async ()=>{ await speakSequence([['Júlia','Pronto — assim não abre mais.','Narrador','Vocês seguem com o passo mais leve.']]); changeRel('julia',+5); renderChoices([{ label:'Seguir', onClick: ()=> goto('c2_road_choice') }]); };
  S.c2_keep_walk = async ()=>{ await speakSequence([['Narrador','Vocês trocam poucas palavras, mas o vínculo cresce com o tempo compartilhado.']]); changeRel('julia',+2); renderChoices([{ label:'Seguir', onClick: ()=> goto('c2_road_choice') }]); };

  S.c2_road_choice = async ()=>{
    await speakSequence([['Narrador','A trilha se divide: uma queda d\'água ao longe e ruínas parcialmente cobertas pela floresta.']]);
    renderChoices([
      { label: 'Ir até a cachoeira (recurso de água)', onClick: ()=> goto('c2_water') },
      { label: 'Investigar as ruínas (potenciais suprimentos)', onClick: ()=> goto('c2_ruins') }
    ]);
  };

  S.c2_water = async ()=>{ await speakSequence([['Narrador','Água é essencial. Vocês enchem cantis e descansam um pouco.']]); changeRel('rebeca',+2); changeRel('julia',+1); renderChoices([{ label:'Continuar jornada', onClick: ()=> goto('c2_0') }]); };
  S.c2_ruins = async ()=>{ await speakSequence([['Narrador','Nas ruínas vocês encontram restos de mantimentos e um mapa rasgado — pistas de onde podem estar outras pessoas.']]); changeRel('rebeca',+1); changeRel('julia',+2); renderChoices([{ label:'Continuar jornada', onClick: ()=> goto('c2_0') }]); };

  // --- Inicialização da tela de início: transforma o título em spans e aplica delays para a animação sequencial ---
  // create title spans helper (deferred until after entrance animation)
  function createTitleSpans(){
    try{
  const startTitle = document.getElementById && document.getElementById('startTitle');
  if (!startTitle) return;
      // unhide title container now that we'll populate it
      startTitle.classList.remove('preload');
      const txt = (startTitle.textContent || '').trim();
      startTitle.textContent = '';
      let delay = 0;
      const step = 0.26; // seconds between letters
      for (let i = 0; i < txt.length; i++){
        const ch = txt[i] === ' ' ? '\u00A0' : txt[i];
        const span = document.createElement('span'); span.className = 'title-letter';
        const base = document.createElement('span'); base.className = 'base'; base.textContent = ch;
        const front = document.createElement('span'); front.className = 'front animate'; front.textContent = ch;
        // pause per-letter animation until reveal finishes to avoid size/shift mismatch
        front.style.animationDelay = delay + 's';
        front.style.animationPlayState = 'paused';
        span.appendChild(base); span.appendChild(front);
        startTitle.appendChild(span);
        delay += step;
      }
    }catch(e){ console.warn('Init title animation failed', e); }
  }

  // play entrance animation (trees) if present, then create title spans
  (function runEntrance(){
    const entrance = document.getElementById && document.getElementById('entranceAnim');
    const startTitle = document.getElementById && document.getElementById('startTitle');
    const startNav = document.querySelector && document.querySelector('.start-nav');
    // hide start buttons while trees/entrance animation plays
    if (startNav) startNav.classList.add('buttons-hidden');
    if (!entrance || !startTitle){ createTitleSpans(); return; }
    const trees = Array.from(entrance.querySelectorAll('.tree'));
    // stagger play class
    trees.forEach((t,i)=>{ t.style.animationDelay = (i * 0.28) + 's'; setTimeout(()=> t.classList.add('play'), i * 280); });
    // total duration: last tree delay + animation length (~1100ms) + small buffer
    const total = (trees.length - 1) * 280 + 1100 + 400;
    setTimeout(()=>{
      // hide entrance
      entrance.classList.add('hide');
      // after fade, remove entrance, reveal title with slide-up/fade, then create spans
      setTimeout(()=>{
        try{ entrance.remove(); }catch(e){}
        if (startTitle){
          // create spans now but keep per-letter animations paused
          createTitleSpans();
          // play title reveal animation
          startTitle.classList.remove('preload');
          startTitle.classList.add('title-reveal');
          // after reveal, remove reveal class and start per-letter animations
          setTimeout(()=>{
            startTitle.classList.remove('title-reveal');
            // unpause all front animations so per-letter effect starts
            const fronts = startTitle.querySelectorAll('.front.animate');
            fronts.forEach(f=>{ f.style.animationPlayState = 'running'; });
              // now animate start screen buttons sequentially (slide-down + fade)
              if (startNav){
                const btns = Array.from(startNav.querySelectorAll('.btn-start'));
                btns.forEach((b, i) => {
                  // ensure starting state
                  b.classList.remove('play-in');
                  // set staggered delay in ms
                  b.style.animationDelay = (i * 140) + 'ms';
                  // trigger animation on next tick
                  setTimeout(()=> b.classList.add('play-in'), 10 + i * 10);
                });
                // finally allow pointer events after the staggered animations
                setTimeout(()=>{ if (startNav) startNav.classList.remove('buttons-hidden'); }, btns.length * 140 + 460);
              }
          }, 720);
        }else{
          createTitleSpans();
          const st = document.getElementById && document.getElementById('startTitle');
          if (st) {
            const fronts = st.querySelectorAll('.front.animate');
            fronts.forEach(f=>{ f.style.animationPlayState = 'running'; });
          }
        }
      }, 300);
    }, total);
  })();

  // ---- Star twinkle system for the start screen (random brief sparkles) ----
  (function starTwinkles(){
    const container = document.querySelector && document.querySelector('.start-stars');
    if (!container) return;
    let running = true;
    let nextTimer = null;

    function rand(min, max){ return Math.floor(Math.random()*(max-min+1))+min; }

    // spawn a single twinkle dot
    function spawnOne(){
      if (!running) return null;
      const dot = document.createElement('span');
      dot.className = 'star-dot';
      // random position inside the container
      const w = container.clientWidth || container.offsetWidth || window.innerWidth;
      const h = container.clientHeight || container.offsetHeight || window.innerHeight;
      const x = Math.round(Math.random() * (w-6));
      const y = Math.round(Math.random() * (h-6));
      dot.style.left = x + 'px';
      dot.style.top = y + 'px';
      // random size for variety
      const size = rand(2,5);
      dot.style.width = size + 'px'; dot.style.height = size + 'px';
      container.appendChild(dot);
      // force a reflow so the animation will start reliably
      void dot.offsetWidth;
      // small random delay before adding twinkle class
      const d = rand(0,200);
      setTimeout(()=> dot.classList.add('twinkle'), d);
  // cleanup after animation ends (match CSS duration ~2200ms)
  const removeAfter = 2400;
  setTimeout(()=>{ try{ dot.remove(); }catch(e){} }, removeAfter + d);
      return dot;
    }

    // spawn a small burst of twinkles (3..6) but limit concurrent dots to avoid overload
    const MAX_CONCURRENT = 7;
    function spawnBurst(){
      if (!running) return;
      const existing = container.querySelectorAll('.star-dot').length;
      const maxToAdd = Math.max(0, MAX_CONCURRENT - existing);
      if (maxToAdd <= 0) return;
      const burst = rand(3,6);
      const count = Math.min(burst, maxToAdd);
      for (let i=0;i<count;i++){
        // slight stagger inside the burst (slower)
        setTimeout(()=> spawnOne(), i * rand(120,240));
      }
    }

    function scheduleNext(){
      if (!running) return;
  // spawn bursts occasionally with random interval (slower overall)
  const delay = rand(1200, 4200);
      nextTimer = setTimeout(()=>{ spawnBurst(); scheduleNext(); }, delay);
    }

    // start
    scheduleNext();

    // expose stop function to window so we can stop when game starts
    window.__stopStartStars = ()=>{
      running = false;
      if (nextTimer) clearTimeout(nextTimer);
      // remove remaining dots
      try{ Array.from(container.querySelectorAll('.star-dot')).forEach(n=>n.remove()); }catch(e){}
    };
  })();

  // Botões da tela inicial: abrir jogo / opções / tutorial
  (function bindStartButtons(){
    const btnStart = document.getElementById && document.getElementById('btnStartGame');
    const btnOptions = document.getElementById && document.getElementById('btnStartOptions');
    const btnTut = document.getElementById && document.getElementById('btnStartTutorial');
    const startScreen = document.getElementById && document.getElementById('startScreen');
    const appEl = document.getElementById && document.getElementById('app');
    if (btnStart){
      btnStart.addEventListener('click', async ()=>{
        // show a brief loading animation (three trees) before starting the game
    await playLoadingTrees(5000);
        if (startScreen) startScreen.classList.add('hidden');
        if (appEl) appEl.classList.remove('hidden');
        // solicitar nome se necessário (fallback simples)
        if (!state.playerName){
          try{
            const n = prompt('Digite seu nome:', '');
            state.playerName = (n && n.trim()) ? n.trim() : 'Você';
            if (typeof save === 'function') save();
          }catch(e){}
        }
        // iniciar primeira cena
        goto && goto('c1_0');
      });
    }
    function fallbackModal(title, html){
      const wrap = document.createElement('div'); wrap.className = 'simple-modal-overlay';
      const inner = document.createElement('div'); inner.className = 'simple-modal-content';
      inner.innerHTML = `<h3>${title}</h3><div style="margin-top:8px">${html}</div><div class='simple-modal-buttons'><button class='btn wide' id='closeFallback'>Fechar</button></div>`;
      wrap.appendChild(inner); document.body.appendChild(wrap);
      inner.querySelector('#closeFallback').addEventListener('click', ()=> wrap.remove());
    }
    if (btnOptions) btnOptions.addEventListener('click', ()=>{
      if (typeof showModal === 'function') showModal('Opções de Áudio', '<p>Use o Menu (botão Menu) → Ajustes de Áudio para carregar BGM e sons de clique. Você também pode ajustar volumes lá.</p>');
      else fallbackModal('Opções de Áudio', '<p>Use o Menu (botão Menu) → Ajustes de Áudio para carregar BGM e sons de clique. Caso não funcione, acesse o menu dentro do jogo.</p>');
    });
    if (btnTut) btnTut.addEventListener('click', ()=>{
      const html = `<p>Controles básicos:</p><ul style='text-align:left'><li>Clique nas opções para escolher.</li><li>Clique na caixa de diálogo para avançar/mostrar texto completo.</li><li>Use o Menu para salvar/carregar e ajustar áudio.</li></ul>`;
      if (typeof showModal === 'function') showModal('Tutorial e Ajuda', html); else fallbackModal('Tutorial e Ajuda', html);
    });
  })();

  // play a short loading animation with 3 trees and resolve after duration (ms)
  function playLoadingTrees(duration = 1200){
    return new Promise((resolve)=>{
      try{
        const overlay = document.createElement('div'); overlay.className = 'loading-overlay';
        const treesWrap = document.createElement('div'); treesWrap.className = 'trees';
        const delays = [0, 400, 800];
        for (let i=0;i<3;i++){
          const s = document.createElement('span'); s.className = 'loading-tree'; s.textContent = '🌲';
          // apply anim class and stagger via animationDelay (continuous slow movement)
          s.classList.add('anim');
          s.style.animationDelay = (delays[i] || 0) + 'ms';
          treesWrap.appendChild(s);
        }
        // add a one-time sparkle/shine for each tree, staggered, then remove the shine class after it ends
        // do this after appending so CSS animations can trigger reliably
        setTimeout(()=>{
          const nodes = Array.from(treesWrap.querySelectorAll('.loading-tree'));
          nodes.forEach((n, idx)=>{
            const shineDelay = idx * 360; // ms between shines
            setTimeout(()=>{
              n.classList.add('shine');
              const onEnd = (ev)=>{ if (ev.animationName === 'tree-shine') { n.classList.remove('shine'); n.removeEventListener('animationend', onEnd); } };
              n.addEventListener('animationend', onEnd);
            }, shineDelay);
          });
        }, 40);
        overlay.appendChild(treesWrap);
        document.body.appendChild(overlay);
        // remove after duration
        setTimeout(()=>{
          try{ overlay.remove(); }catch(e){}
          resolve();
        }, duration);
      }catch(err){ resolve(); }
    });
  }

  // --- diálogo: exigir clique para continuar ---
  // adiciona um hint e aguarda clique/Enter para prosseguir entre falas
  function addContinueHint(){
    const wrap = textEl && textEl.closest('.bubble-wrap');
    if (!wrap) return null;
    let el = wrap.querySelector('.continue-hint');
    if (!el){ el = document.createElement('div'); el.className = 'continue-hint'; el.textContent = 'Clique para continuar'; wrap.appendChild(el); }
    return el;
  }

  function removeContinueHint(){
    const wrap = textEl && textEl.closest('.bubble-wrap'); if (!wrap) return;
    const el = wrap.querySelector('.continue-hint'); if (el) el.remove();
  }

  function waitForContinue(){
    return new Promise(resolve=>{
      const wrap = document.getElementById && document.getElementById('textbox');
      const onClick = ()=>{ cleanup(); resolve(); };
      const onKey = (ev)=>{ if (ev.key === 'Enter' || ev.key === ' '){ ev.preventDefault(); cleanup(); resolve(); } };
      const cleanup = ()=>{ if (wrap) wrap.removeEventListener('click', onClick); document.removeEventListener('keydown', onKey); removeContinueHint(); };
      if (wrap) wrap.addEventListener('click', onClick);
      document.addEventListener('keydown', onKey);
    });
  }


  // expose small API for console/debug
  window.VN = { state, goto, setSprite, format };

})();

