// Interactions and rendering for the proof desk. No stored data is required.
(() => {
  const $ = id => document.getElementById(id);
  const {pages,maxErrors} = Edition;
  let state, donorButtons=[], gapButtons=[];
  const current = () => pages[state.index];

  function beginEdition() {
    state={index:0, errors:0, status:'playing'};
    $('intro').hidden=true;
    $('ending').hidden=true;
    $('workroom').hidden=false;
    $('reset').hidden=false;
    openPage();
  }

  function makeButton(text, className, label, onPick) {
    const button=document.createElement('button');
    button.type='button';
    button.className=className;
    button.textContent=text;
    button.setAttribute('aria-label',label);
    button.addEventListener('click',onPick);
    return button;
  }

  function openPage() {
    const page=current();
    Object.assign(state,{tile:null,gap:null,verdict:null,correct:false,attempts:new Set(),note:''});
    $('left-clue').textContent=page.clues[0];
    $('right-clue').textContent=page.clues[1];
    donorButtons=Array.from(page.left,(letter,i)=>makeButton(letter,'tile',`Lift ${letter}, tile ${i+1}`,()=>chooseTile(i)));
    $('letters').replaceChildren(...donorButtons);
    const parts=[];
    gapButtons=Array.from({length:page.right.length+1},(_,i)=>{
      const gap=makeButton('+','gap',i===0?'Insert at start':i===page.right.length?'Insert at end':`Insert after ${page.right[i-1]}`,()=>chooseGap(i));
      parts.push(gap);
      if(i<page.right.length) {
        const fixed=document.createElement('span');
        fixed.textContent=page.right[i]; fixed.className='tile fixed';
        parts.push(fixed);
      }
      return gap;
    });
    $('gaps').replaceChildren(...parts);
    renderProof();
    $('job').focus();
  }

  function renderProof() {
    const page=current();
    const words=Edition.transfer(page,state.tile,state.gap);
    $('job').textContent=`Pair ${state.index+1} of ${pages.length}`;
    $('progress').replaceChildren(...pages.map((_,i)=>{
      const mark=document.createElement('i');
      mark.className=i<state.index || (i===state.index && state.correct)?'done':i===state.index?'current':'';
      return mark;
    }));
    const remaining=maxErrors-state.errors;
    $('ink').textContent=`${remaining} bad proof${remaining===1?'':'s'} left`;
    donorButtons.forEach((button,i)=>{
      button.setAttribute('aria-pressed',String(i===state.tile));
      button.disabled=state.correct;
    });
    gapButtons.forEach((button,i)=>{
      const active=i===state.gap;
      button.setAttribute('aria-pressed',String(active));
      button.textContent=active && state.tile!==null?page.left[state.tile]:'+';
      button.disabled=state.correct;
    });
    $('left-preview').textContent=words?.[0] ?? (state.tile===null?page.left:page.left.slice(0,state.tile)+page.left.slice(state.tile+1));
    $('right-preview').textContent=words?.[1] ?? page.right;
    for(const [i,side] of ['left','right'].entries()) {
      const tag=$(`${side}-mark`);
      const matches=state.verdict?.[i];
      tag.className=matches===undefined?'':matches?'good':'bad';
      tag.textContent=matches===undefined?'Not checked':matches?'✓ Clue matches':'× Clue misses';
    }
    $('message').textContent=state.note || (words?'Ready to check both clues.':state.tile===null?'Lift a letter from the left word.':'Choose a gap on the right.');
    $('check').textContent=state.correct?(state.index===pages.length-1?'Print edition':'Next pair'):'Check proof';
    $('check').disabled=!words;
  }

  function discardFeedback() { state.verdict=null; state.note=''; }
  function isEditing() { return state?.status==='playing' && !state.correct; }
  function chooseTile(i) {
    if(!isEditing()) return;
    state.tile=i; discardFeedback(); renderProof();
  }
  function chooseGap(i) {
    if(!isEditing()) return;
    state.gap=i; discardFeedback(); renderProof();
  }

  function checkProof() {
    if(state?.status!=='playing') return;
    if(state.correct) {
      if(state.index===pages.length-1) finish(true);
      else { state.index++; openPage(); }
      return;
    }
    const words=Edition.transfer(current(),state.tile,state.gap);
    if(!words) return;
    const key=words.join('/');
    state.verdict=Edition.match(current(),words);
    if(state.verdict.every(Boolean)) {
      state.correct=true;
      state.note='Both clues match. This pair is ready for print.';
    } else if(state.attempts.has(key)) {
      state.note='That proof was already checked. No penalty.';
    } else {
      state.attempts.add(key);
      state.errors++;
      state.note=state.verdict.some(Boolean)?'One clue matches. Try a different letter or gap.':'Neither clue matches. Try a different transfer.';
      if(state.errors===maxErrors) { finish(false,words); return; }
    }
    renderProof();
    if(state.correct) $('check').focus();
  }

  function finish(won, finalGuess) {
    state.status=won?'won':'lost';
    $('workroom').hidden=true;
    $('ending').hidden=false;
    $('ending').dataset.result=state.status;
    $('verdict').textContent=won?'EDITION COMPLETE':'PRESS STOPPED';
    $('headline').textContent=won?'Hot off the press.':'Out of ink.';
    $('summary').textContent=won?`All ${pages.length} pairs printed · ${state.errors} bad proofs used.`:
      `${state.index} of ${pages.length} pairs printed. Your last proof was ${finalGuess.join(' / ')}.`;
    $('reveal').textContent=won?'Every wandering letter found a home.':`The missing pair: ${current().answers.join(' / ')}.`;
    $('reprint').focus();
  }

  $('start').addEventListener('click',beginEdition);
  $('reset').addEventListener('click',beginEdition);
  $('reprint').addEventListener('click',beginEdition);
  $('check').addEventListener('click',checkProof);
  document.addEventListener('keydown',event=>{
    if(event.ctrlKey || event.altKey || event.metaKey || state?.status!=='playing') return;
    if(event.key==='Enter' && event.target!==$('reset')) {
      event.preventDefault();
      if(!event.repeat) checkProof();
    }
    if(!isEditing()) return;
    if(/^[1-5]$/.test(event.key) && Number(event.key)<=current().left.length) {
      event.preventDefault(); chooseTile(Number(event.key)-1);
    } else if(event.key==='ArrowLeft' || event.key==='ArrowRight') {
      event.preventDefault();
      const back=event.key==='ArrowLeft', last=current().right.length;
      chooseGap(state.gap===null?(back?last:0):Math.max(0,Math.min(last,state.gap+(back?-1:1))));
    } else if(event.key==='Escape') {
      state.tile=null; state.gap=null; discardFeedback(); renderProof();
    }
  });
})();
