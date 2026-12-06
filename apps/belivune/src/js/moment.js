/* A voluntary, local reflection practice. No predictions, streamed audio or tracking. */
(() => {
  'use strict';
  const practices = {
    calm: { label: 'Calm', title: 'A little room to breathe.', affirmation: 'I can meet this moment one small step at a time.', settle: 'Let your shoulders soften. Breathe normally. There is nothing to get right.', action: 'Put one distraction out of reach for the next five minutes.', prompt: 'What can I make a little easier for myself today?' },
    confidence: { label: 'Confidence', title: 'Begin before you feel ready.', affirmation: 'I can be uncertain and still take a thoughtful step.', settle: 'Notice the support beneath you. Recall one small thing you have already handled.', action: 'Choose a task you have been avoiding. Give its first step two minutes.', prompt: 'What small step would I take if I did not need to do it perfectly?' },
    clarity: { label: 'Clarity', title: 'Make space for what matters.', affirmation: 'I do not have to solve everything at once.', settle: 'Notice one sound around you. Let the next thought arrive without chasing it.', action: 'Write down what is in your control, then choose just one thing.', prompt: 'What do I know, what am I assuming, and what can wait?' },
    rest: { label: 'Rest', title: 'You can set something down.', affirmation: 'My worth does not depend on finishing everything today.', settle: 'Find a comfortable position. Let your breathing keep its own rhythm.', action: 'Leave a short note for tomorrow, then put one unfinished task aside.', prompt: 'What am I ready to set down for tonight?' }
  };
  let selected = 'calm', duration = 60, remaining = 60, running = false, started = false;
  let interval, last = 0, audio, tone = false, stage = -1;
  const $ = s => document.querySelector('#moment ' + s);
  const clock = n => `${Math.floor(n / 60)}:${String(Math.ceil(n) % 60).padStart(2, '0')}`;
  const svg = '<svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="46"/><ellipse cx="60" cy="60" rx="22" ry="46" transform="rotate(40 60 60)"/><ellipse cx="60" cy="60" rx="22" ry="46" transform="rotate(-40 60 60)"/><circle cx="60" cy="60" r="5"/></svg>';
  BV.momentView = () => {
    const p = practices[selected];
    return `<section id="moment" class="moment" aria-labelledby="momentTitle" lang="en" dir="ltr">
      <div class="moment-intro"><h2 id="momentTitle">Find your moment.</h2><p>A small practice for what you need today.</p></div>
      <fieldset class="moment-choices"><legend>What would help right now?</legend>${Object.entries(practices).map(([key,p]) => `<label><input type="radio" name="momentIntent" value="${key}" ${selected===key?'checked':''}><span>${p.label}</span></label>`).join('')}</fieldset>
      <div class="moment-practice"><div class="moment-art">${svg}<p id="momentStage">A thought to carry</p><p id="momentClock" role="timer" aria-label="Time remaining">${clock(duration)}</p></div>
      <div class="moment-copy"><h3 id="momentHeading">${p.title}</h3><p id="momentWords" class="moment-words">${p.affirmation}</p><p id="momentHint">Read it slowly. Keep what feels useful; leave what does not.</p>
      <div class="moment-options"><label>Make time <select id="momentLength"><option value="60" ${duration===60?'selected':''}>1 minute</option><option value="180" ${duration===180?'selected':''}>3 minutes</option></select></label><button class="btn sm" data-act="momentTone" aria-pressed="false">Soft tones off</button></div>
      <div class="moment-controls"><button class="btn primary" data-act="momentPlay">Begin practice</button><button class="btn soft" data-act="momentReset" hidden>Start again</button><button class="btn primary" data-act="momentJournal" hidden>Reflect in my journal</button></div>
      <p id="momentStatus" class="moment-status" role="status"></p></div></div>
      <p class="moment-note">Free to use. Written reflections, not predictions or treatment. Tones are optional; stop whenever you need. English practice text.</p>
    </section>`;
  };
  function silence() { const old = audio; audio = null; if (old) old.close().catch(()=>{}); }
  async function chime() {
    if (!tone || !running) return;
    try {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) throw Error('unavailable');
      audio ||= new Context();
      await audio.resume();
      if (!audio || !running || !tone) return;
      const now=audio.currentTime, gain=audio.createGain();gain.connect(audio.destination);
      gain.gain.setValueAtTime(0,now);gain.gain.linearRampToValueAtTime(.035,now+.1);gain.gain.exponentialRampToValueAtTime(.001,now+2);
      for(const frequency of [220,330]) {const oscillator=audio.createOscillator();oscillator.frequency.value=frequency;oscillator.connect(gain);oscillator.start(now);oscillator.stop(now+2.1);}
    } catch {tone=false;silence();const b=$('[data-act="momentTone"]');if(b){b.textContent='Soft tones unavailable';b.setAttribute('aria-pressed','false');}if($('#momentStatus'))$('#momentStatus').textContent='Audio is unavailable. You can continue with the written practice.';}
  }
  function update() {
    if (!$('#momentClock')) return BV.stopMoment();
    $('#momentClock').textContent=clock(Math.max(0,Math.ceil(remaining)));
    const next=remaining<=0?3:Math.min(2,Math.floor((duration-remaining)/duration*3));
    if(next!==stage){stage=next;const p=practices[selected];
      $('#momentStage').textContent=['Read','Settle','Carry it with you','Complete'][stage];
      $('#momentWords').textContent=[p.affirmation,p.settle,p.action,p.affirmation][stage];
      $('#momentHint').textContent=['Read this at your own pace. You do not have to force yourself to believe it.','No breath holds or counting. Just a comfortable pause.','Choose whether this action fits your day. Small is enough.','You made a little space. What would you like to take with you?'][stage];
      $('#momentStatus').textContent=stage===3?'Practice complete. Your reflection is optional.':`Part ${stage+1} of 3: ${['Read','Settle','Carry it with you'][stage]}.`;
      if(stage<3)chime();
    }
    if(remaining<=0){running=false;clearInterval(interval);silence();}
  }
  function controls() {
    const done=remaining<=0;
    $('[data-act="momentPlay"]').hidden=done;
    $('[data-act="momentPlay"]').textContent=running?'Pause practice':started?'Resume practice':'Begin practice';
    $('[data-act="momentReset"]').hidden=!started;
    $('[data-act="momentJournal"]').hidden=!done;
    $('#momentLength').disabled=started;
    document.querySelectorAll('#moment input').forEach(el=>el.disabled=started);
    document.querySelector('#moment').classList.toggle('is-playing',running);
  }
  function pause(message) {if(!running)return;remaining=Math.max(0,remaining-(performance.now()-last)/1000);running=false;clearInterval(interval);silence();update();controls();if(message&&$('#momentStatus'))$('#momentStatus').textContent=message;}
  BV.stopMoment=()=>{clearInterval(interval);silence();running=false;started=false;tone=false;remaining=duration;stage=-1;};
  BV.actions.momentPlay=()=>{
    if(running)return pause('Paused. Continue when you are ready.');
    running=true;started=true;last=performance.now();if(stage>=0)chime();update();controls();
    interval=setInterval(()=>{const now=performance.now();remaining=Math.max(0,remaining-(now-last)/1000);last=now;update();controls();},250);
  };
  BV.actions.momentReset=()=>{BV.stopMoment();BV.refresh();};
  BV.actions.momentTone=el=>{tone=!tone;el.setAttribute('aria-pressed',String(tone));el.textContent=tone?'Soft tones on':'Soft tones off';if(tone)chime();else silence();};
  BV.actions.momentJournal=()=>{
    const prompt=practices[selected].prompt;
    const draft=[BV.state.draft?.trim(),prompt+'\n'].filter(Boolean).join('\n\n');
    if(draft.length>10000){BV.toast('Your current journal draft is long. Save it before adding a reflection.');return;}
    if(BV.commit(s=>{s.draft=draft;}))BV.go('journal',{focus:true});
  };
  document.addEventListener('change',e=>{
    if(e.target.name==='momentIntent'&&!started&&practices[e.target.value]){selected=e.target.value;const p=practices[selected];$('#momentHeading').textContent=p.title;$('#momentWords').textContent=p.affirmation;}
    if(e.target.id==='momentLength'&&!started){duration=e.target.value==='180'?180:60;remaining=duration;$('#momentClock').textContent=clock(duration);}
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause('Paused while you were away. Resume when you are ready.');});
  window.addEventListener('pagehide',()=>BV.stopMoment());
})();
