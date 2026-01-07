/* ---------- Utilidades ---------- */
const STORAGE = {
  USERS: 'vp_users',
  CONSULTAS: 'vp_consultas',
  PRONTUARIOS: 'vp_prontuarios',
  SESSIONS: 'vp_tele_sessions',
  INTERNACOES: 'vp_internacoes'
};

function safeLoad(key) {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : null; }
  catch(e){ console.warn('safeLoad error', key, e); return null; }
}

function safeSave(key,obj){
  try{ localStorage.setItem(key,JSON.stringify(obj)); } 
  catch(e){ console.error('safeSave error',key,e); }
}

function $(id){ return document.getElementById(id); }
function nowISO(){ return new Date().toISOString(); }

/* ---------- Dados Demo ---------- */
function seedDemo() {
  const demo = [
    { name: "João Paciente", email: "joao@demo.com", pass: "1234", role: "paciente" },
    { name: "Dra. Ana Silva", email: "ana@demo.com", pass: "1234", role: "medico" },
    { name: "Admin VidaPlus", email: "admin@vida.com", pass: "admin", role: "admin" }
  ];
  safeSave(STORAGE.USERS, demo);
  safeSave(STORAGE.CONSULTAS, []);
  safeSave(STORAGE.PRONTUARIOS, []);
  safeSave(STORAGE.SESSIONS, []);
  safeSave(STORAGE.INTERNACOES, []);
}

/* 🔥 Novo: carregar dados demo e atualizar interface */
function seedDemoAndRefresh() {
  seedDemo();
  listarUsuarios();
  listarInternacoes();
  gerarRelatorios();
  adminVerTodosProntuarios();
  alert("Dados demo carregados!");
}


/* Email inicial */
(function initData(){
  if(!safeLoad(STORAGE.USERS)) seedDemo();
  if(!safeLoad(STORAGE.CONSULTAS)) safeSave(STORAGE.CONSULTAS,[]);
  if(!safeLoad(STORAGE.PRONTUARIOS)) safeSave(STORAGE.PRONTUARIOS,[]);
  if(!safeLoad(STORAGE.SESSIONS)) safeSave(STORAGE.SESSIONS,[]);
  if(!safeLoad(STORAGE.INTERNACOES)) safeSave(STORAGE.INTERNACOES,[]);
})();

/* ---------- Cadastro ---------- */
function register(){
  const name=$('newUser')?.value.trim();
  const email=$('newEmail')?.value.trim().toLowerCase();
  const pass=$('newPass')?.value;
  const role=$('role')?.value;
  if(!name||!email||!pass) return alert('Preencha todos os campos');
  const users = safeLoad(STORAGE.USERS)||[];
  if(users.find(u=>u.email===email)) return alert('E-mail já cadastrado');
  users.push({ name,email,pass,role }); safeSave(STORAGE.USERS,users);
  alert('Cadastro efetuado');
}

function login(){
  const email = $('loginEmail')?.value.trim().toLowerCase()||'';
  const pass = $('loginPass')?.value||'';
  const users = safeLoad(STORAGE.USERS)||[];
  const user = users.find(u=>u.email===email && u.pass===pass);
  if(!user) return alert('Usuário ou senha inválidos');
  safeSave('loggedUser',user);
  if(user.role==='paciente') location.href='paciente.html';
  if(user.role==='medico') location.href='medico.html';
  if(user.role==='admin') location.href='admin.html';
}

function logout(){
  localStorage.removeItem('loggedUser'); 
  location.href='index.html';
}

/* ---------- Controle de Acesso ---------- */
let pollTimer=null;
function clearPoll(){ if(pollTimer) clearInterval(pollTimer); pollTimer=null; }
function checkAccess(role){
  const user = safeLoad('loggedUser');
  if(!user||user.role!==role){ alert('Acesso negado'); location.href='index.html'; return; }
  window.currentUser=user; clearPoll();
  if(role==='paciente'){ populateMedicos('consultaMedico'); populateMedicos('teleMedicoSelect'); renderPatientConsultations(); updatePatientSessionUI();
    pollTimer=setInterval(()=>{ renderPatientConsultations(); updatePatientSessionUI(); },1500);
  }
  if(role==='medico'){ renderAgendaAndRequests(); populatePacientesSelect(); populateHistoricoPacienteSelect();
    pollTimer=setInterval(()=>{ renderAgendaAndRequests(); },1500);
  }
  if(role==='admin'){ listarInternacoes(); listarUsuarios(); gerarRelatorios(); }
}

/* ---------- Paciente e consultas ---------- */
function populateMedicos(selectId){
  const sel=$(selectId); if(!sel) return; sel.innerHTML='';
  const users = safeLoad(STORAGE.USERS)||[];
  users.filter(u=>u.role==='medico').forEach(m=>{
    const opt=document.createElement('option');
    opt.value=m.email; opt.textContent=`${m.name} — ${m.email}`; sel.appendChild(opt);
  });
}

function marcarConsulta(){
  const medico=$('consultaMedico').value, dt=$('consultaDate').value, reason=$('consultaReason')?.value||'';
  if(!medico||!dt) return alert('Escolha médico e data/hora');
  const consultas = safeLoad(STORAGE.CONSULTAS)||[];
  consultas.push({ id:Date.now().toString(), paciente:currentUser.email, pacienteName:currentUser.name, medico, datetime:dt, reason, type:'presencial', status:'agendada', createdAt:nowISO() });
  safeSave(STORAGE.CONSULTAS,consultas); renderPatientConsultations(); alert('Consulta agendada');
}

function cancelarConsulta(consultaId){
  if(!confirm('Deseja realmente cancelar esta consulta?')) return;
  let consultas = safeLoad(STORAGE.CONSULTAS)||[];
  consultas = consultas.filter(c=>c.id!==consultaId);
  safeSave(STORAGE.CONSULTAS,consultas); renderPatientConsultations(); alert('Consulta cancelada');
}

function renderPatientConsultations(){
  const tbody = $('historicoConsultas'); if(!tbody) return; tbody.innerHTML='';
  const consultas = safeLoad(STORAGE.CONSULTAS)||[];
  const mine = consultas.filter(c=>c.paciente===currentUser.email);
  const users = safeLoad(STORAGE.USERS)||[];
  mine.forEach(c=>{
    const med=users.find(u=>u.email===c.medico);
    const tr=document.createElement('tr'); const state=c.status||'agendada';
    let actions = `<span class="status ${state==='in_progress'?'in_progress':state==='ended'?'ended':'waiting'}">${state}</span>`;
    if(state==='agendada') actions+=` <button onclick="cancelarConsulta('${c.id}')">Cancelar</button>`;
    tr.innerHTML=`<td>${med?med.name:c.medico}</td><td>${c.datetime}</td><td>${c.reason||''}</td><td>${actions}</td>`;
    tbody.appendChild(tr);
  });
}

/* ---------- Teleconsulta ---------- */
function getSessions(){ return safeLoad(STORAGE.SESSIONS)||[]; }
function saveSessions(list){ safeSave(STORAGE.SESSIONS,list); }

function startTeleconsulta(){
  const requestedMed=$('teleMedicoSelect').value; if(!requestedMed) return alert('Escolha um médico');
  const sessions=getSessions();
  const id=Date.now().toString()+'_'+Math.floor(Math.random()*1000);
  const s={ id, pacienteEmail:currentUser.email, pacienteName:currentUser.name, requestedMedicoEmail:requestedMed, medicoEmail:null, status:'waiting', createdAt:nowISO(), updatedAt:nowISO() };
  sessions.push(s); saveSessions(sessions);
  safeSave('telechat_'+id,[]); safeSave('vp_current_session_'+currentUser.email,id);
  updatePatientSessionUI(); alert('Teleconsulta solicitada (aguarde o médico).');
}

function joinExistingSession(){
  const sid=safeLoad('vp_current_session_'+currentUser.email); if(!sid) return alert('Nenhuma sessão solicitada');
  const sessions=getSessions(); const s=sessions.find(x=>x.id===sid); if(!s) return alert('Sessão não encontrada');
  if(s.status==='ended') return alert('Sessão encerrada');
  window.currentSessionId=sid; $('medicoNome').textContent=s.medicoEmail||s.requestedMedicoEmail;
  $('teleconsultaArea').classList.remove('hidden'); startLocalVideoFor('videoPaciente'); updateChatForSession(sid,'chatMessages');
}

function updatePatientSessionUI(){
  const sid=safeLoad('vp_current_session_'+currentUser.email); const statusEl=$('vp_session_status'); if(!statusEl) return;
  if(!sid){ statusEl.textContent='Nenhuma sessão ativa.'; $('teleconsultaArea')?.classList.add('hidden'); return; }
  const s=getSessions().find(x=>x.id===sid);
  if(!s){ statusEl.textContent='Sessão não encontrada'; return; }
  statusEl.textContent=`Sessão: ${s.status} — Médico solicitado: ${s.requestedMedicoEmail}`+(s.medicoEmail?` — Médico atendendo: ${s.medicoEmail}`:'');
  if(s.status==='in_progress'){ window.currentSessionId=sid; $('medicoNome').textContent=s.medicoEmail||s.requestedMedicoEmail; $('teleconsultaArea').classList.remove('hidden'); startLocalVideoFor('videoPaciente'); updateChatForSession(sid,'chatMessages'); }
  else { updateChatForSession(sid,'chatMessages'); }
}

function sendMessage(){ 
  const input=$('chatInput'); if(!input) return; const text=input.value.trim(); if(!text) return; 
  const sid=window.currentSessionId||safeLoad('vp_current_session_'+currentUser.email); if(!sid) return alert('Nenhuma sessão ativa');
  const key='telechat_'+sid; const chat=safeLoad(key)||[]; chat.push({ userEmail:currentUser.email, userName:currentUser.name, text, ts:nowISO() });
  safeSave(key,chat); input.value=''; updateChatForSession(sid,'chatMessages');
}

function endTeleconsulta(){
  const sid=window.currentSessionId||safeLoad('vp_current_session_'+currentUser.email); if(!sid) return alert('Nenhuma sessão ativa');
  const texto=$('teleProntuario')?.value;
  if(texto && texto.trim()!==''){ 
    const pront=safeLoad(STORAGE.PRONTUARIOS)||[]; 
    pront.push({ id:Date.now().toString(), medico:null, paciente:currentUser.email, texto, ts:nowISO() });
    safeSave(STORAGE.PRONTUARIOS,pront); 
  }
  let sessions=getSessions(); const idx=sessions.findIndex(s=>s.id===sid);
  if(idx!==-1){ sessions[idx].status='ended'; sessions[idx].updatedAt=nowISO(); saveSessions(sessions); }
  safeSave('vp_current_session_'+currentUser.email,null); window.currentSessionId=null;
  $('teleconsultaArea')?.classList.add('hidden'); stopLocalVideoFor('videoPaciente'); alert('Teleconsulta encerrada');
}

/* ---------- Doutor: agenda, historico etc ---------- */
function renderAgendaAndRequests(){
  const tbody=$('agendaMedico'); if(!tbody) return; tbody.innerHTML='';
  const consultas=safeLoad(STORAGE.CONSULTAS)||[]; const sessions=getSessions(); const users=safeLoad(STORAGE.USERS)||[];

  consultas.filter(c=>c.medico===currentUser.email).forEach(c=>{
    const p=users.find(u=>u.email===c.paciente); const tipo=c.type||'presencial'; const state=c.status||'agendada';
    let actionsHtml=tipo==='presencial'?'<span class="small">Presencial</span>':`<button onclick="joinFromConsulta('${c.id}')">Atender</button>`;
    if(state==='agendada') actionsHtml+=` <button onclick="cancelarConsulta('${c.id}')">Recusar</button>`;
    const tr=document.createElement('tr');
    tr.innerHTML=`<td>${p?p.name:c.pacienteName||c.paciente}</td><td>${c.datetime||'-'}</td><td>${tipo}</td><td><span class="status ${state==='in_progress'?'in_progress':state==='ended'?'ended':'waiting'}">${state}</span></td><td><div class="actions">${actionsHtml}</div></td>`;
    tbody.appendChild(tr);
  });

  const myPending=sessions.filter(s=>s.requestedMedicoEmail===currentUser.email);
  myPending.forEach(s=>{
    const tr=document.createElement('tr');
    tr.innerHTML=`<td>${s.pacienteName}</td><td>—</td><td>teleconsulta</td><td><span class="status ${s.status}">${s.status}</span></td>
      <td><div class="actions">
        ${s.status==='waiting'?`<button onclick="joinSessionAsDoctor('${s.id}')">Atender</button>`:''}
        <button class="secondary" onclick="declineSession('${s.id}')">Recusar/Remover</button>
      </div></td>`;
    tbody.appendChild(tr);
  });
}

function joinFromConsulta(consultaId){
  const consultas = safeLoad(STORAGE.CONSULTAS)||[];
  const c = consultas.find(x=>x.id===consultaId); if(!c) return alert('Consulta não encontrada');
  const id=Date.now().toString()+'_'+Math.floor(Math.random()*1000);
  const sessions=getSessions();
  const sess={ id, pacienteEmail:c.paciente, pacienteName:c.pacienteName||c.paciente, requestedMedicoEmail:currentUser.email, medicoEmail:currentUser.email, status:'in_progress', createdAt:nowISO(), updatedAt:nowISO() };
  sessions.push(sess); saveSessions(sessions);
  safeSave('telechat_'+id,[]); safeSave('vp_current_joined_session_'+currentUser.email,id); showDoctorTeleAreaForSession(id);
  alert('Sessão iniciada a partir da consulta');
}

function declineSession(sessionId){
  if(!confirm('Deseja realmente recusar/remover esta teleconsulta?')) return;
  let sessions=getSessions();
  const idx=sessions.findIndex(s=>s.id===sessionId);
  if(idx===-1) return alert('Sessão não encontrada');
  const sid=sessions[idx].id;
  sessions.splice(idx,1); saveSessions(sessions);
  localStorage.removeItem('telechat_'+sid);
  if(window.currentSessionId===sid){ window.currentSessionId=null; safeSave('vp_current_joined_session_'+currentUser.email,null); $('teleMedicoArea')?.classList.add('hidden'); stopLocalVideoFor('videoMedico'); }
  alert('Teleconsulta recusada e removida');
}

function joinSessionAsDoctor(sessionId){
  const sessions=getSessions(); const idx=sessions.findIndex(s=>s.id===sessionId); if(idx===-1) return alert('Sessão não encontrada');
  sessions[idx].medicoEmail=currentUser.email; sessions[idx].status='in_progress'; sessions[idx].updatedAt=nowISO(); saveSessions(sessions);
  safeSave('telechat_'+sessionId,safeLoad('telechat_'+sessionId)||[]); safeSave('vp_current_joined_session_'+currentUser.email,sessionId);
  showDoctorTeleAreaForSession(sessionId); alert('Você entrou na sessão');
}

function showDoctorTeleAreaForSession(sessionId){
  const s=getSessions().find(x=>x.id===sessionId); if(!s) return alert('Sessão não encontrada');
  $('teleMedicoArea')?.classList.remove('hidden'); $('teleMedicoArea')?.setAttribute('aria-hidden','false');
  $('pacienteNome').textContent=s.pacienteName;
  startLocalVideoFor('videoMedico'); window.currentSessionId=sessionId;
  updateChatForSession(sessionId,'chatMessagesMedico');
}

function startTeleconsultaMedico(){
  const patientEmail=$('pacienteSelect').value; if(!patientEmail) return alert('Escolha um paciente');
  const users = safeLoad(STORAGE.USERS)||[]; const p = users.find(u=>u.email===patientEmail);
  const id=Date.now().toString()+'_'+Math.floor(Math.random()*1000);
  const sessions=getSessions();
  const sess={ id, pacienteEmail:p.email, pacienteName:p.name, requestedMedicoEmail:currentUser.email, medicoEmail:currentUser.email, status:'in_progress', createdAt:nowISO(), updatedAt:nowISO() };
  sessions.push(sess); saveSessions(sessions);
  safeSave('telechat_'+id,[]); safeSave('vp_current_joined_session_'+currentUser.email,id);
  showDoctorTeleAreaForSession(id);
}

function sendMessageMedico(){
  const input=$('chatInputMedico'); if(!input) return; const text=input.value.trim(); if(!text) return;
  const sid=window.currentSessionId||safeLoad('vp_current_joined_session_'+currentUser.email); if(!sid) return alert('Nenhuma sessão ativa');
  const key='telechat_'+sid; const chat=safeLoad(key)||[]; chat.push({ userEmail:currentUser.email, userName:currentUser.name, text, ts:nowISO() });
  safeSave(key,chat); input.value=''; updateChatForSession(sid,'chatMessagesMedico');
}

function endTeleconsultaMedico(){
  const sid=window.currentSessionId||safeLoad('vp_current_joined_session_'+currentUser.email); if(!sid) return alert('Nenhuma sessão ativa');
  const texto=$('teleProntuarioMedico')?.value; 
  if(texto&&texto.trim()!==''){ 
    const pront=safeLoad(STORAGE.PRONTUARIOS)||[]; const sess=getSessions().find(s=>s.id===sid);
    pront.push({ id:Date.now().toString(), medico:currentUser.email, paciente:sess?sess.pacienteEmail:null, texto, ts:nowISO() });
    safeSave(STORAGE.PRONTUARIOS,pront);
  }
  let sessions=getSessions(); const idx=sessions.findIndex(s=>s.id===sid); if(idx!==-1){ sessions[idx].status='ended'; sessions[idx].updatedAt=nowISO(); saveSessions(sessions); }
  safeSave('vp_current_joined_session_'+currentUser.email,null); window.currentSessionId=null;
  $('teleMedicoArea')?.classList.add('hidden'); $('teleMedicoArea')?.setAttribute('aria-hidden','true'); stopLocalVideoFor('videoMedico'); alert('Sessão encerrada');
}

/* ---------- Histórico e Prontuários ---------- */
function populatePacientesSelect(){ 
  const sel=$('pacienteSelect'); if(!sel) return; sel.innerHTML=''; 
  const users=safeLoad(STORAGE.USERS)||[]; 
    users.filter(u=>u.role==='paciente').forEach(p=>{
    const opt=document.createElement('option'); 
    opt.value=p.email; 
    opt.textContent=`${p.name} — ${p.email}`; 
    sel.appendChild(opt);
  }); 
}

function populateHistoricoPacienteSelect(){ 
  const sel=$('historicoPaciente'); if(!sel) return; sel.innerHTML=''; 
  const users=safeLoad(STORAGE.USERS)||[]; 
  users.filter(u=>u.role==='paciente').forEach(p=>{
    const opt=document.createElement('option'); 
    opt.value=p.email; 
    opt.textContent=p.name; 
    sel.appendChild(opt);
  }); 
}

function salvarProntuarioMedico() {
  const texto = $('teleProntuarioMedico')?.value;
  const pacienteEmail = $('pacienteSelect')?.value;
  if (!texto || !pacienteEmail) return alert('Escolha um paciente e escreva o prontuário.');
  const prontuarios = safeLoad(STORAGE.PRONTUARIOS) || [];
  prontuarios.push({ id:Date.now().toString(), medico: currentUser.email, paciente: pacienteEmail, texto, ts: nowISO() });
  safeSave(STORAGE.PRONTUARIOS, prontuarios);
  alert('Prontuário salvo.');
  $('teleProntuarioMedico').value = '';
  verHistoricoPaciente();
}

function deletarProntuario(prontuarioId) {
  if(!confirm('Deseja realmente deletar este prontuário?')) return;
  let prontuarios = safeLoad(STORAGE.PRONTUARIOS) || [];
  prontuarios = prontuarios.filter(p => p.id !== prontuarioId);
  safeSave(STORAGE.PRONTUARIOS, prontuarios);
  alert('Prontuário deletado.');
  verHistoricoPaciente();
}

function verHistoricoPaciente(){
  const pacienteEmail=$('historicoPaciente')?.value; if(!pacienteEmail) return;
  const consultas=safeLoad(STORAGE.CONSULTAS)||[]; 
  const prontuarios=safeLoad(STORAGE.PRONTUARIOS)||[]; 
  const users=safeLoad(STORAGE.USERS)||[]; 
  const paciente=users.find(u=>u.email===pacienteEmail);
  
  let html=`<div class="small"><strong>Paciente:</strong> ${paciente?paciente.name:pacienteEmail}</div>`;
  
  html+='<h4>Consultas</h4><ul>';
  consultas.filter(c=>c.paciente===pacienteEmail)
           .forEach(c=>html+=`<li>${c.datetime||'-'} — ${c.reason||''} (${c.status||'agendada'})</li>`);
  html+='</ul><h4>Prontuários</h4><ul>';
  prontuarios.filter(p=>p.paciente===pacienteEmail)
            .forEach(p=>{
              html+=`<li><strong>${p.medico||'Sistema'}:</strong> ${p.texto} 
                     <span class="small" style="color:var(--muted)">${new Date(p.ts).toLocaleString()}</span>`;
              if(currentUser.role==='medico'||currentUser.role==='admin') html+=` <button onclick="deletarProntuario('${p.id}')">Deletar</button>`;
              html+='</li>';
            });
  html+='</ul>';
  $('historicoDetalhes').innerHTML=html;
}

/* ---------- Chat e Video ---------- */
function updateChatForSession(sessionId,elementId){ 
  if(!sessionId) return; 
  const key='telechat_'+sessionId; 
  const chat=safeLoad(key)||[]; 
  const el=$(elementId); if(!el) return; el.innerHTML=''; 
  chat.forEach(m=>{ const div=document.createElement('div'); div.innerHTML=`<strong>${m.userName}:</strong> ${m.text}`; el.appendChild(div); }); 
  el.scrollTop=el.scrollHeight; 
}

function startLocalVideoFor(videoId){ 
  const vid=$(videoId); if(vid){ vid.srcObject=null; vid.autoplay=true; vid.innerHTML='Simulação de vídeo local'; } 
}
function stopLocalVideoFor(videoId){ 
  const vid=$(videoId); if(vid){ vid.srcObject=null; vid.innerHTML=''; } 
}

/* ---------- ADMIN: Gerenciamento de Usuários ---------- */
function listarUsuarios(){
  const users = safeLoad(STORAGE.USERS)||[];
  const lista = $('listaUsuarios'); if(!lista) return; lista.innerHTML='';
  users.forEach(u=>{
    const div=document.createElement('div');
    div.innerHTML=`${u.name} — ${u.email} — ${u.role} <button onclick="deletarUsuario('${u.email}')">Deletar</button>`;
    lista.appendChild(div);
  });
}

function deletarUsuario(email){
  if(!confirm('Deseja realmente deletar este usuário?')) return;
  let users = safeLoad(STORAGE.USERS)||[];
  users = users.filter(u=>u.email!==email);
  safeSave(STORAGE.USERS,users);
  listarUsuarios(); alert('Usuário deletado.');
}

/* ---------- ADMIN: Internações ---------- */
function internarPaciente(){
  const paciente=$('pacienteInternacao')?.value;
  if(!paciente) return alert('Informe o paciente');
  let internacoes = safeLoad(STORAGE.INTERNACOES)||[];
  if(internacoes.find(i=>i.paciente===paciente)) return alert('Paciente já internado');
  internacoes.push({ paciente, admissao:nowISO(), alta:null });
  safeSave(STORAGE.INTERNACOES,internacoes);
  listarInternacoes();
}

function altaPaciente(){
  const paciente=$('pacienteInternacao')?.value;
  if(!paciente) return alert('Informe o paciente');
  let internacoes = safeLoad(STORAGE.INTERNACOES)||[];
  const idx=internacoes.findIndex(i=>i.paciente===paciente && !i.alta);
  if(idx===-1) return alert('Paciente não está internado');
  internacoes[idx].alta=nowISO();
  safeSave(STORAGE.INTERNACOES,internacoes);
  listarInternacoes();
}

function listarInternacoes(){
  const lista = $('listaInternacoes'); if(!lista) return; lista.innerHTML='';
  const internacoes = safeLoad(STORAGE.INTERNACOES)||[];
  internacoes.forEach(i=>{
    const div=document.createElement('div');
    div.innerHTML=`${i.paciente} — Admitido: ${i.admissao} — Alta: ${i.alta||'Ainda internado'}`;
    lista.appendChild(div);
  });
}

/* ---------- ADMIN: Relatórios ---------- */
function gerarRelatorios(){
  const rel = $('relatorios'); if(!rel) return; rel.innerHTML='';
  const users = safeLoad(STORAGE.USERS)||[];
  const consultas = safeLoad(STORAGE.CONSULTAS)||[];
  const internacoes = safeLoad(STORAGE.INTERNACOES)||[];
  const prontuarios = safeLoad(STORAGE.PRONTUARIOS)||[];

  let html='<h4>Relatórios Gerais</h4>';
  html+=`<p>Total de usuários: ${users.length}</p>`;
  html+=`<p>Total de pacientes: ${users.filter(u=>u.role==='paciente').length}</p>`;
  html+=`<p>Total de médicos: ${users.filter(u=>u.role==='medico').length}</p>`;
  html+=`<p>Total de consultas: ${consultas.length}</p>`;
  html+=`<p>Total de internações: ${internacoes.length}</p>`;
  html+=`<p>Total de prontuários: ${prontuarios.length}</p>`;

  rel.innerHTML=html;
}

function toggleRegister() {
  $('register').classList.toggle('hidden');
}

function register(){
  const name=$('newUser')?.value.trim();
  const email=$('newEmail')?.value.trim().toLowerCase();
  const pass=$('newPass')?.value;
  const role=$('role')?.value;
  if(!name||!email||!pass) return alert('Preencha todos os campos');

  const users = safeLoad(STORAGE.USERS)||[];
  if(users.find(u=>u.email===email)) return alert('E-mail já cadastrado');

  users.push({ name,email,pass,role });
  safeSave(STORAGE.USERS,users);

  alert('Cadastro efetuado com sucesso! Agora faça login.');

  // limpa campos
  $('newUser').value='';
  $('newEmail').value='';
  $('newPass').value='';
  $('role').value='paciente';

  // volta para tela de login
  $('register').classList.add('hidden');
}

/* ---------- ADMIN: Ver todos os Prontuários ---------- */
function adminVerTodosProntuarios() {
  const prontuarios = safeLoad(STORAGE.PRONTUARIOS) || [];
  const users = safeLoad(STORAGE.USERS) || [];
  const area = $('historicoDetalhes'); if(!area) return;

  if (prontuarios.length === 0) {
    area.innerHTML = "<p>Nenhum prontuário encontrado.</p>";
    return;
  }

  let html = "<h4>Todos os Prontuários</h4><ul>";
  prontuarios.forEach(p => {
    const paciente = users.find(u => u.email === p.paciente);
    const medico = users.find(u => u.email === p.medico);
    html += `<li>
      <strong>Paciente:</strong> ${paciente ? paciente.name : p.paciente} <br>
      <strong>Médico:</strong> ${medico ? medico.name : (p.medico || "Sistema")} <br>
      <strong>Data:</strong> ${new Date(p.ts).toLocaleString()} <br>
      <strong>Texto:</strong> ${p.texto}
      ${currentUser.role === 'admin' ? ` <button onclick="deletarProntuario('${p.id}')">Deletar</button>` : ""}
    </li><hr>`;
  });
  html += "</ul>";

  area.innerHTML = html;
}

