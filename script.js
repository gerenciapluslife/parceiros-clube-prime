const state={data:null,ctmPeriod:'mes',overviewPeriod:'mes'};
const modalities=['Musculação','Pilates','Sandbox','Clube Prime','Lutas','Avaliação Física','Mensal'];
const number=v=>Number(v||0).toLocaleString('pt-BR');
const percent=v=>`${Number(v||0).toFixed(1).replace('.',',')}%`;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[c]));

async function fetchData(force=false){
  const sep=APPS_SCRIPT_URL.includes('?')?'&':'?';
  const url=`${APPS_SCRIPT_URL}${sep}acao=${force?'atualizar':'dados'}&v=9&t=${Date.now()}`;
  const response=await fetch(url,{cache:'no-store',redirect:'follow'});
  if(!response.ok)throw new Error(`Apps Script respondeu ${response.status}.`);
  const payload=await response.json();
  if(payload.sucesso===false)throw new Error(payload.erro||'Erro no Apps Script.');
  return payload.dados??payload;
}

async function load(force=false){
  const btn=document.getElementById('refresh');
  try{
    btn.disabled=true;setStatus('Atualizando...');
    document.getElementById('error').classList.add('hidden');
    state.data=await fetchData(force);
    renderAll(state.data);
    setStatus('Dados atualizados','ok');
  }catch(error){
    const box=document.getElementById('error');
    box.textContent=error.message;box.classList.remove('hidden');
    setStatus('Erro','bad');
  }finally{btn.disabled=false}
}

function setStatus(text,type=''){const el=document.getElementById('status');el.textContent=text;el.className=`status ${type}`.trim()}

function renderAll(d){
  document.getElementById('updatedAt').textContent=`Atualizado: ${d.atualizadoEm||'—'}`;
  renderReception(d);
  renderCTM(d.ctm||{});
  renderCommercial(d.comercial||{});
  renderGoals(d.metas||{});
}

function renderReception(d){
  const resumo=d.resumo||{};
  const periodos=resumo.periodos||{};
  const r=periodos[state.overviewPeriod]||resumo;

  document.getElementById('kpis').innerHTML=[
    kpi('Leads do período',r.leads,'Leads registrados no período'),
    `<button id="openLeadModal" class="card clickable" type="button"><div class="eyebrow">Leads matriculados</div><div class="kpi-value">${number(r.matriculados)}</div><div class="help">Status = Matriculou</div><span class="hint">Clique para ver por modalidade →</span></button>`,
    kpi('Conversão geral',percent(r.conversaoGeral),'Matriculados ÷ leads',true),
    `<button id="openRecordModal" class="card clickable" type="button"><div class="eyebrow">Registros de matrícula</div><div class="kpi-value">${number(r.registrosMatriculas)}</div><div class="help">Lançamentos na aba MATRÍCULAS JULHO</div><span class="hint">Clique para ver por modalidade →</span></button>`
  ].join('');

  document.getElementById('openLeadModal').onclick=()=>openModal(
    r.matriculasPorModalidade||{},
    'Leads matriculados por modalidade'
  );

  document.getElementById('openRecordModal').onclick=()=>openModal(
    r.registrosPorModalidade||{},
    'Registros de matrícula por modalidade'
  );

  const conf=d.conferencia||{};
  document.getElementById('conferenceCount').textContent=number(conf.quantidade);
  document.getElementById('conferenceDetails').innerHTML=(conf.pessoas||[]).length
    ? conf.pessoas.map(p=>`<div class="conference-row"><span>${esc(p.nome)}</span><span>${esc((p.modalidades||[]).join(' + '))}</span></div>`).join('')
    : '<div class="help">Nenhuma divergência encontrada.</div>';

  const consultants=r.consultores||{};

  document.getElementById('consultants').innerHTML=['Felipe','Iasmym'].map(name=>{
    const c=consultants[name]||{};
    return `<article class="card">
      <div class="consult-head"><div class="consult-name">${esc(name)}</div><div class="consult-conv">Conversão<b>${percent(c.conversao)}</b></div></div>
      <div class="mini-grid">
        ${mini(c.leads,'Leads')}
        ${mini(c.matriculados,'Matrículas')}
        ${mini(percent(c.conversao),'Conversão',true)}
        ${mini(c.atrasados,'Atrasados')}
        ${mini(c.paraHoje,'Para hoje')}
        ${mini(c.contatadosHoje,'Contatados hoje')}
      </div>
    </article>`;
  }).join('');
}

function kpi(label,value,help,raw=false){return `<article class="card"><div class="eyebrow">${esc(label)}</div><div class="kpi-value">${raw?value:number(value)}</div><div class="help">${esc(help)}</div></article>`}
function mini(value,label,raw=false){return `<div class="mini"><b>${raw?value:number(value)}</b><span>${esc(label)}</span></div>`}

function renderCTM(ctm){
  const item=ctm[state.ctmPeriod]||{};
  renderDynamicCards('ctmTypes',item.tipos||{});
  renderList('ctmReasons',item.motivos||{});
  renderList('ctmStatus',item.status||{});
}

function renderDynamicCards(id,obj){
  const entries=Object.entries(obj||{});
  document.getElementById(id).innerHTML=entries.length
    ? entries.map(([name,value])=>`<div class="dynamic-card"><b>${number(value)}</b><span>${esc(name)}</span></div>`).join('')
    : '<div class="help">Nenhum registro neste período.</div>';
}

function renderList(id,obj){
  const entries=Object.entries(obj||{});
  document.getElementById(id).innerHTML=entries.length
    ? entries.map(([name,value])=>`<div class="list-row"><span>${esc(name)}</span><b>${number(value)}</b></div>`).join('')
    : '<div class="help">Nenhum registro neste período.</div>';
}

function renderCommercial(c){
  const origins=c.origens||{};
  renderTable('originLeads',origins.leads||{},number);
  renderTable('originMatriculated',origins.matriculados||{},number);
  renderTable('originConversion',origins.conversao||{},percent);
  renderTable('leadStatus',c.status||{},number);

  const follow=c.followUp||{};
  const general=follow.geral||{};
  const stages=general.etapas||[];

  document.getElementById('followFunnel').innerHTML=stages.map((value,index)=>{
    const p=general.leads?Math.round(Number(value)/general.leads*100):0;
    return `<div class="follow-row"><span>${index+1}º contato</span><div class="track"><div class="fill" style="width:${p}%"></div></div><div class="right">${p}%</div><div class="right count">${number(value)}</div></div>`;
  }).join('');

  document.getElementById('followIndicators').innerHTML=[
    indicator(general.mediaContatos,'Média de contatos por lead'),
    indicator(percent(general.percentualOitavo),'Chegaram ao 8º contato',true),
    indicator((general.pararamApos||[])[0]||0,'Pararam após o 1º contato'),
    indicator((general.pararamApos||[])[1]||0,'Pararam após o 2º contato')
  ].join('');

  const consultants=follow.consultores||{};
  renderExecutionPerson('followFelipe',consultants.Felipe||{});
  renderExecutionPerson('followIasmym',consultants.Iasmym||{});
}

function renderExecutionPerson(id,data){
  const totalContatos=(data.etapas||[]).reduce((s,v)=>s+Number(v||0),0);

  document.getElementById(id).innerHTML=[
    personExecution(totalContatos,'Contatos feitos'),
    personExecution(data.leads||0,'Leads'),
    personExecution(data.chegaramAoOitavo||0,'Chegaram ao 8º'),
    personExecution(percent(data.percentualOitavo||0),'Ciclo completo',true),
    personExecution(data.mediaContatos||0,'Média por lead'),
    personExecution((data.pararamApos||[])[0]||0,'Pararam no 1º')
  ].join('');
}

function personExecution(value,label,raw=false){
  return `<div class="person-execution-mini"><b>${raw?value:number(value)}</b><span>${esc(label)}</span></div>`;
}

function indicator(value,label,raw=false){return `<div class="indicator"><b>${raw?value:number(value)}</b><span>${esc(label)}</span></div>`}

function renderTable(id,obj,formatter){
  const entries=Object.entries(obj||{});
  document.getElementById(id).innerHTML=entries.length
    ? `<table><thead><tr><th>Item</th><th>Valor</th></tr></thead><tbody>${entries.map(([name,value])=>`<tr><td>${esc(name)}</td><td>${formatter(value)}</td></tr>`).join('')}</tbody></table>`
    : '<div class="help">Nenhum dado encontrado.</div>';
}

function renderGoals(goals){
  document.getElementById('goals').innerHTML=modalities.map(name=>{
    const g=goals[name]||{};
    const target=Number(g.proximaMeta||0);
    return `<article class="panel">
      <div class="goal-head"><h3>${esc(name)}</h3><div class="goal-value">${number(g.realizado)} / ${number(target)}</div></div>
      <div class="goal-track"><div class="goal-fill" style="width:${Math.min(100,Number(g.percentual||0))}%"></div></div>
      <div class="goal-text">${target?(Number(g.faltam)>0?`Faltam <b>${number(g.faltam)}</b> para a próxima meta.`:'Meta atingida.'):'Meta ainda não cadastrada.'}<br>Metas: ${(g.metas||[]).length?(g.metas||[]).map(number).join(' / '):'não cadastradas'}</div>
    </article>`;
  }).join('');
}

function openModal(values,title='Matrículas por modalidade'){
  document.querySelector('#modal .dialog-head h2').textContent=title;
  document.getElementById('modalModalities').innerHTML=modalities.map(name=>`<div class="modal-card"><b>${number(values[name]||0)}</b><span>${esc(name)}</span></div>`).join('');
  document.getElementById('modalTotal').textContent=number(Object.values(values||{}).reduce((s,v)=>s+Number(v||0),0));
  document.getElementById('modal').classList.remove('hidden');
}

function closeModal(){document.getElementById('modal').classList.add('hidden')}

function setup(){
  document.querySelectorAll('.nav button').forEach(btn=>btn.onclick=()=>{
    document.querySelectorAll('.nav button').forEach(x=>x.classList.remove('active'));
    document.querySelectorAll('.page').forEach(x=>x.classList.remove('active'));
    btn.classList.add('active');document.getElementById(btn.dataset.page).classList.add('active');
  });

  document.querySelectorAll('.overview-tabs button').forEach(btn=>btn.onclick=()=>{
    document.querySelectorAll('.overview-tabs button').forEach(x=>x.classList.remove('active'));
    btn.classList.add('active');
    state.overviewPeriod=btn.dataset.overviewPeriod;
    if(state.data)renderReception(state.data);
  });

  document.querySelectorAll('#ctm .period-tabs button').forEach(btn=>btn.onclick=()=>{
    document.querySelectorAll('.period-tabs button').forEach(x=>x.classList.remove('active'));
    btn.classList.add('active');state.ctmPeriod=btn.dataset.period;if(state.data)renderCTM(state.data.ctm||{});
  });

  document.getElementById('conferenceButton').onclick=()=>{
    const details=document.getElementById('conferenceDetails');
    const arrow=document.getElementById('conferenceArrow');
    details.classList.toggle('hidden');
    arrow.textContent=details.classList.contains('hidden')?'▾':'▴';
  };

  document.getElementById('refresh').onclick=()=>load(true);
  document.getElementById('closeModal').onclick=closeModal;
  document.querySelectorAll('[data-close="true"]').forEach(x=>x.onclick=closeModal);
  document.addEventListener('keydown',e=>{if(e.key==='Escape')closeModal()});
}

setup();load(false);
