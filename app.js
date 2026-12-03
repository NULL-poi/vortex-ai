const $ = (id) => document.getElementById(id);
const promptBox = $("prompt"), messagesEl = $("messages"), welcome = $("welcome");
let chats = JSON.parse(localStorage.getItem("vortex_chats") || "[]");
let activeId = null, busy = false;

function save(){ localStorage.setItem("vortex_chats", JSON.stringify(chats)); }
function current(){ return chats.find(c => c.id === activeId); }
function renderHistory(){
  $("history").innerHTML = "";
  chats.slice().reverse().forEach(chat => {
    const b = document.createElement("button");
    b.className = "history-item" + (chat.id === activeId ? " active" : "");
    b.textContent = chat.title || "Новый диалог";
    b.onclick = () => openChat(chat.id);
    $("history").appendChild(b);
  });
}
function escapeText(s){ return s.replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function drawMessages(){
  const chat = current(); messagesEl.innerHTML = "";
  const has = chat && chat.messages.length;
  welcome.style.display = has ? "none" : "block";
  if(!has) return;
  chat.messages.forEach(m => {
    const row = document.createElement("div"); row.className = "message " + m.role;
    if(m.role === "assistant"){
      const av = document.createElement("div"); av.className = "mini-avatar"; av.textContent = "V"; row.appendChild(av);
    }
    const bubble = document.createElement("div"); bubble.className = "bubble";
    const p = document.createElement("p"); p.textContent = m.content; bubble.appendChild(p); row.appendChild(bubble);
    messagesEl.appendChild(row);
  });
  messagesEl.scrollTop = messagesEl.scrollHeight;
}
function newChat(){
  const chat = {id: crypto.randomUUID(), title:"Новый диалог", messages:[]};
  chats.push(chat); activeId = chat.id; save(); renderHistory(); drawMessages(); promptBox.focus();
}
function openChat(id){ activeId=id; renderHistory(); drawMessages(); $("sidebar").classList.remove("open"); }
function toast(msg){ const t=$("toast"); t.textContent=msg; t.classList.add("show"); setTimeout(()=>t.classList.remove("show"),2600); }
async function send(text){
  text = (text || "").trim(); if(!text || busy) return;
  if(!activeId) newChat();
  const chat=current(); chat.messages.push({role:"user",content:text});
  if(chat.messages.length===1) chat.title=text.slice(0,34);
  promptBox.value=""; promptBox.style.height="auto"; save(); renderHistory(); drawMessages();
  busy=true; $("sendBtn").disabled=true;
  const typing=document.createElement("div"); typing.className="typing"; typing.textContent="VORTEX AI думает…"; messagesEl.appendChild(typing);
  try{
    const response=await fetch("/.netlify/functions/chat",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({messages:chat.messages})});
    const data=await response.json();
    if(!response.ok) throw new Error(data.error || "Ошибка сервера");
    chat.messages.push({role:"assistant",content:data.reply || "Пустой ответ от модели."});
    $("modelStatus").textContent="Модель подключена";
    $("modelStatus").previousElementSibling.style.background="#57d69a";
  }catch(err){
    chat.messages.push({role:"assistant",content:"Не удалось получить ответ: "+err.message+"\n\nИИ-модель ещё не настроена или сервер недоступен. См. README.md для подключения."});
    toast("Не удалось связаться с ИИ");
  }finally{
    busy=false; $("sendBtn").disabled=false; save(); drawMessages();
  }
}
$("newChat").onclick=newChat;
$("sendBtn").onclick=()=>send(promptBox.value);
promptBox.addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();send(promptBox.value)}});
promptBox.addEventListener("input",()=>{promptBox.style.height="auto";promptBox.style.height=Math.min(promptBox.scrollHeight,160)+"px"});
$("menuBtn").onclick=()=>$("sidebar").classList.toggle("open");
document.querySelectorAll(".suggestion").forEach(b=>b.onclick=()=>send(b.dataset.prompt));
renderHistory(); if(chats.length) openChat(chats[chats.length-1].id);
if("serviceWorker" in navigator) window.addEventListener("load",()=>navigator.serviceWorker.register("/sw.js").catch(()=>{}));
