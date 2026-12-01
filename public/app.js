const socket=io(),$=id=>document.getElementById(id);let roomCode=null,myAnswered=false,clock=null,deadline=0;
function show(id){['home','lobby','game','results'].forEach(x=>$(x).classList.toggle('hidden',x!==id))}
function escapeHtml(v){return String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
const names={football:'فوتبال',gaming:'گیم',minecraft:'ماینکرفت',jets:'جنگنده'};
function name(){return $('playerName').value.trim()||'Player'}
function enter(code){roomCode=code;$('codeDisplay').textContent=code;show('lobby')}
$('createBtn').onclick=()=>socket.emit('room:create',{name:name()},r=>r.error?$('message').textContent=r.error:enter(r.code));
$('joinBtn').onclick=()=>socket.emit('room:join',{name:name(),code:$('roomCode').value.trim()},r=>r.error?$('message').textContent=r.error:enter(r.code));
$('copyBtn').onclick=()=>navigator.clipboard?.writeText(roomCode).then(()=>$('copyBtn').textContent='کپی شد');
document.querySelectorAll('[data-topic]').forEach(b=>b.onclick=()=>{document.querySelectorAll('[data-topic]').forEach(x=>x.classList.toggle('selected',x===b));socket.emit('topic:vote',b.dataset.topic);$('lobbyStatus').textContent='رأی شما ثبت شد؛ منتظر انتخاب بقیه...'});
$('startBtn').onclick=()=>socket.emit('game:start');$('backBtn').onclick=()=>location.reload();
socket.on('room:update',r=>{if(r.code!==roomCode)return;if(r.phase==='finished')return;const html=r.players.map(p=>`<div class="player"><b>${escapeHtml(p.name)}</b><small>${p.topic?names[p.topic]:'هنوز رأی نداده'}</small><strong>${p.score} امتیاز</strong></div>`).join('');$('players').innerHTML=html;$('scoreboard').innerHTML=html;if(r.phase==='lobby')$('lobbyStatus').textContent=`${r.players.length} از ۴ بازیکن حاضرند. برای شروع حداقل ۳ نفر لازم است.`;if(r.phase==='ready'){$('lobbyStatus').textContent=`موضوع انتخاب شد: ${names[r.topic]}؛ برای شروع مسابقه دکمه را بزنید.`;$('startBtn').classList.remove('hidden')} });
socket.on('topic:selected',x=>{$('lobbyStatus').textContent=`موضوع انتخاب شد: ${x.name}`;$('startBtn').classList.remove('hidden')});
socket.on('topic:tie',()=>{$('lobbyStatus').textContent='رأی‌ها مساوی شد؛ دوباره موضوع انتخاب کنید.';document.querySelectorAll('[data-topic]').forEach(b=>b.classList.remove('selected'))});
socket.on('game:start',x=>{show('game');$('topicLabel').textContent=names[x.topic]||'مسابقه';$('feedback').textContent='اولین پاسخ درست، ۱۰ امتیاز می‌گیرد.'});
socket.on('question:start',x=>{show('game');myAnswered=false;deadline=x.deadline;$('roundLabel').textContent=`سؤال ${x.round} از ${x.total}`;$('questionText').textContent=x.question.text;$('feedback').textContent='';$('answers').innerHTML=x.question.options.map((a,i)=>`<button class="answer" data-index="${i}">${escapeHtml(a)}</button>`).join('');document.querySelectorAll('.answer').forEach(b=>b.onclick=()=>{if(myAnswered)return;myAnswered=true;document.querySelectorAll('.answer').forEach(x=>x.disabled=true);socket.emit('answer',Number(b.dataset.index));b.classList.add('chosen');$('feedback').textContent='پاسخ ثبت شد؛ منتظر نتیجه...'});runClock()});
function runClock(){clearInterval(clock);const tick=()=>{const left=Math.max(0,deadline-Date.now()),sec=Math.ceil(left/1000);$('timerText').textContent=sec;$('timerBar').style.width=(left/8000*100)+'%';if(left<=0)clearInterval(clock)};tick();clock=setInterval(tick,50)}
socket.on('answer:wrong',()=>{$('feedback').textContent='پاسخ اشتباه بود؛ بازیکنان دیگر هنوز فرصت دارند.'});
socket.on('question:result',r=>{clearInterval(clock);document.querySelectorAll('.answer').forEach((b,i)=>{b.disabled=true;if(i===r.correctIndex)b.classList.add('correct')});$('feedback').textContent=r.winner?`${r.winner} زودتر پاسخ درست داد و ۱۰ امتیاز گرفت!`:`زمان تمام شد. پاسخ درست: ${r.answer}`});
socket.on('game:finished',list=>{show('results');$('finalScores').innerHTML=list.map(p=>`<div class="rank"><b>#${p.rank}</b><span>${escapeHtml(p.name)}</span><strong>${p.score} امتیاز</strong></div>`).join('')});
socket.on('connect_error',()=>$('message').textContent='اتصال به سرور برقرار نشد.');
