const express = require('express');
const http = require('http');
const path = require('path');
const { Server } = require('socket.io');
const bank = require('./questions');
const app = express(); const server = http.createServer(app); const io = new Server(server);
app.use(express.static(path.join(__dirname, 'public')));
const rooms = new Map(), topics = Object.keys(bank), MIN=3, MAX=4, ROUND_MS=5000, TOTAL=15;
const topicNames={football:'فوتبال',gaming:'گیم',minecraft:'ماینکرفت',jets:'جنگنده'};
function code(){let s; do{s=Math.random().toString(36).slice(2,6).toUpperCase()}while(rooms.has(s));return s}
function clean(s,n=16){return String(s||'').trim().replace(/[<>]/g,'').slice(0,n)||'Player'}
function view(r){return {code:r.code,phase:r.phase,topic:r.topic,players:[...r.players.values()].map(p=>({id:p.id,name:p.name,score:p.score,topic:p.vote})),round:r.round,total:r.total,question:r.current?{text:r.current.q,options:r.current.o}:null,deadline:r.deadline,answered:r.current?Object.keys(r.answers):[],leaderboard:r.phase==='finished'?ranking(r):undefined}}
function ranking(r){return [...r.players.values()].sort((a,b)=>b.score-a.score).map((p,i)=>({...p,rank:i+1}))}
function send(r){io.to(r.code).emit('room:update',view(r))}
function playerRoom(s){const r=rooms.get(s.data.code);return r&&r.players.has(s.id)?r:null}
function stopTimer(r){if(r.timer){clearTimeout(r.timer);r.timer=null}}
function nextQuestion(r){stopTimer(r);if(r.round>=r.total){r.phase='finished';r.current=null;send(r);io.to(r.code).emit('game:finished',ranking(r));return}
 r.round++;r.current=r.deck[r.round-1];r.answers={};r.correct=false;r.deadline=Date.now()+ROUND_MS;r.phase='playing';send(r);
 io.to(r.code).emit('question:start',{round:r.round,total:r.total,question:{text:r.current.q,options:r.current.o},deadline:r.deadline});
 r.timer=setTimeout(()=>{if(r.phase==='playing'&&!r.correct){io.to(r.code).emit('question:result',{correctIndex:r.current.a,winner:null,answer:r.current.o[r.current.a]});r.phase='between';send(r);setTimeout(()=>{if(rooms.get(r.code)===r&&r.phase==='between')nextQuestion(r)},1300)}},ROUND_MS+80);
}
function begin(r){r.phase='playing';r.round=0;r.total=TOTAL;r.deck=[...bank[r.topic]].sort(()=>Math.random()-.5).slice(0,TOTAL);r.players.forEach(p=>p.score=0);io.to(r.code).emit('game:start',{topic:r.topic,total:r.total});nextQuestion(r)}
function tally(r){const votes=[...r.players.values()].filter(p=>p.vote);if(r.players.size<MIN||votes.length!==r.players.size)return;const counts={};votes.forEach(p=>counts[p.vote]=(counts[p.vote]||0)+1);const high=Math.max(...Object.values(counts));const winners=Object.keys(counts).filter(t=>counts[t]===high);if(winners.length===1){r.topic=winners[0];r.phase='ready';send(r);io.to(r.code).emit('topic:selected',{topic:r.topic,name:topicNames[r.topic]})}else{r.players.forEach(p=>p.vote=null);send(r);io.to(r.code).emit('topic:tie')}}
io.on('connection',s=>{
 s.on('room:create',(data,cb)=>{const c=code(),r={code:c,players:new Map(),phase:'lobby',topic:null,round:0,total:TOTAL,current:null,deck:[],answers:{},timer:null};rooms.set(c,r);join(r,data.name,cb,s)});
 s.on('room:join',(data,cb)=>{const r=rooms.get(String(data.code||'').toUpperCase());if(!r)return cb?.({error:'اتاق پیدا نشد.'});if(r.phase!=='lobby'||r.players.size>=MAX)return cb?.({error:'این اتاق ظرفیت ندارد یا مسابقه شروع شده است.'});join(r,data.name,cb,s)});
 function join(r,name,cb,s){r.players.set(s.id,{id:s.id,name:clean(name),score:0,vote:null});s.data.code=r.code;s.join(r.code);cb?.({ok:true,code:r.code});send(r)}
 s.on('topic:vote',t=>{const r=playerRoom(s),p=r?.players.get(s.id);if(!r||r.phase!=='lobby'||!topics.includes(t))return;p.vote=t;send(r);tally(r)});
 s.on('game:start',()=>{const r=playerRoom(s);if(!r||r.phase!=='ready'||r.players.size<MIN)return;begin(r)});
 s.on('answer',idx=>{const r=playerRoom(s),p=r?.players.get(s.id);if(!r||r.phase!=='playing'||r.correct||Date.now()>r.deadline||!Number.isInteger(idx)||idx<0||idx>3||r.answers[s.id]!==undefined)return;r.answers[s.id]=idx;if(idx===r.current.a){r.correct=true;p.score+=10;stopTimer(r);io.to(r.code).emit('question:result',{correctIndex:r.current.a,winner:p.name,answer:r.current.o[r.current.a]});send(r);r.phase='between';setTimeout(()=>{if(rooms.get(r.code)===r&&r.phase==='between')nextQuestion(r)},1500)}else{ s.emit('answer:wrong');send(r)}});
 s.on('disconnect',()=>{const r=rooms.get(s.data.code);if(!r)return;r.players.delete(s.id);if(!r.players.size){stopTimer(r);rooms.delete(r.code);return}if(r.phase==='lobby')tally(r);send(r)});
});
const PORT=process.env.PORT||3000;server.listen(PORT,()=>console.log(`Quiz Battle running on http://localhost:${PORT}`));
