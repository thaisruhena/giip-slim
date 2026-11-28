// Motor de referência da AvaliaRS (extraído do protótipo validado).
// Reproduz o caso Protásio (VPL social A1 = R$ 1.669.054; TIR 20,6%) e a rodovia de teste (VPL A2 = R$ 11,22 mi).
// Use como especificação executável: a implementação em TypeScript deve dar os mesmos resultados (ver resultados-esperados.json).
// Entradas: c = projeto (ver casos-teste.json), par = parâmetros oficiais (PAR0). Saída: objeto com fluxos, indicadores e alertas.

export const PAR0 = {tsd:0.085, sm:1621, fcmoMaior:0.78836, fcmoMenor:0.76235, fcp:0.935, fcgp:1.33, umbral:6, f1:0.057, f3:0.114,
  psc:[[2020,139.90],[2025,159.09],[2030,180.14],[2050,304.57]]};
export const ALTS=["A1","A2","A3","A4"];
let CAT={};
export function setCategorias(cats){CAT=Object.fromEntries(cats)}
const nf0=new Intl.NumberFormat("pt-BR",{maximumFractionDigits:0}),nf1=new Intl.NumberFormat("pt-BR",{maximumFractionDigits:1,minimumFractionDigits:1});
const R$=v=>v==null||isNaN(v)?"–":(v<0?"−":"")+"R$ "+nf0.format(Math.abs(Math.round(v)));
const P=v=>v==null||isNaN(v)?"–":nf1.format(v*100)+"%";
const N=v=>(typeof v==="number"&&isFinite(v))?v:0;
const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0;

export function irr(f){const npv=r=>f.reduce((s,v,i)=>s+v/Math.pow(1+r,i),0);let lo=-0.95,hi=5,flo=npv(lo),fhi=npv(hi);if(!f.some(v=>v)||isNaN(flo)||flo*fhi>0)return null;for(let k=0;k<200;k++){const m=(lo+hi)/2,fm=npv(m);if(flo*fm<=0){hi=m}else{lo=m;flo=fm}}return (lo+hi)/2}
function psc(y,par){let v=par.psc[0][1];for(const [a,b] of par.psc)if(y>=a)v=b;return v}
export function calc(c,par){
  const pp=c.param_proj,H=Math.max(1,Math.min(20,N(pp.horizonte)||10)),base=N(pp.ano_base),tsd=par.tsd,tp=N(pp.taxa_priv);
  const ns=[...Array(H+1).keys()],cal=ns.map(n=>base+n),df=ns.map(n=>1/Math.pow(1+tsd,n)),dfp=ns.map(n=>1/Math.pow(1+tp,n)),anoFim=base+H,pv=(a,d=df)=>a.reduce((s,v,i)=>s+v*d[i],0);
  const e=c.edu||{},edu={};
  {const mat=cal.map(y=>(e.mat0&&y>=N(e.ini))?e.mat0*Math.pow(1+N(e.g),y-(N(e.ano_mat)||y)):0);
   const sem=mat.map(m=>e.coef?Math.min(m,N(e.sem)/e.coef):0),com=mat.map(m=>e.coef?Math.min(m,N(e.com)/e.coef):0),ben=com.map((v,i)=>v-sem[i]);
   const egr=ben.map((b,i)=>(cal[i]>=N(e.conc1)&&e.dur)?b*N(e.concl)/e.dur:0),stock=cal.map(y=>egr.reduce((s,v,j)=>s+((cal[j]>=y-N(e.dben)&&cal[j]<=y-1)?v:0),0));
   const vrq=egr.reduce((s,v,j)=>{const m=Math.max(0,cal[j]+N(e.dben)-anoFim);return s+(m?v*(1-Math.pow(1+tsd,-m))/tsd:0)},0);
   const p1=avg([e.e1,e.e2,e.e3,e.e4,e.e5].filter(x=>x!=null).map(N)),w1=avg([e.r1,e.r2,e.r3,e.r4,e.r5].filter(x=>x!=null).map(N)),prem=e.w0?w1/e.w0-1:0,wano=N(e.w0)*par.sm*N(e.sal_ano);
   Object.assign(edu,{ben,egr,stock,vrq,p1,prem,wano,u1:(p1-N(e.p0))*wano,u2:p1*prem*wano,alfa:N(e.alfa),aj1:1-par.fcmoMenor,benmed:avg(ben.filter(b=>b>0))})}
  const r=c.rod||{},rod={};
  {const on=cal.map(y=>r.ext&&y>=N(r.ini)),t=[0,1,2].map(j=>cal.map((y,i)=>on[i]?N(r.tmda[j])*Math.pow(1+N(r.g),y-(N(r.ano_cont)||y)):0));
   const vkm=ns.map(i=>(t[0][i]+t[1][i]+t[2][i])*365*N(r.ext)),voc=ns.map(i=>365*N(r.ext)*[0,1,2].reduce((s,j)=>s+t[j][i]*(N(r.voc0[j])-N(r.voc1[j])),0));
   const occ=ns.map(i=>[0,1,2].reduce((s,j)=>s+t[j][i]*N(r.oc[j]),0)),time=[0,1,2,3].map(a=>ns.map(i=>{const v1=N(r.v1[a]);return (r.v0&&v1)?occ[i]*365*N(r.ext)*(1/r.v0-1/v1)*N(r.vt):0}));
   Object.assign(rod,{vkm,voc,time,ind:voc.map(v=>0.5*N(r.ind)*v),acc:vkm.map(v=>v*(N(r.ac0)-N(r.ac1))/1e6*N(r.cac)),cons:on.map(o=>o?N(r.ext)*N(r.cons0):0)})}
  const srcQ={edu_b1:edu.stock,edu_b2:edu.stock,rod_4:rod.voc,rod_6:rod.time[0],rod_7:rod.time[1],rod_8:rod.time[2],rod_9:rod.time[3],rod_10:rod.ind,rod_11:rod.acc,rod_12:rod.cons};
  const lines=c.beneficios.map(b=>{const src=b.src||"manual";
    const unit=b.unit==="edu"?(src==="edu_b1"?edu.u1:edu.u2):(b.unit==null?1:N(b.unit)),alfa=b.alfa==="edu"?edu.alfa:(b.alfa==null?1:N(b.alfa));
    const aj=b.ajuste==="edu"?edu.aj1:b.ajuste==="FCP"?par.fcp:(b.ajuste==null?1:N(b.ajuste));
    const q=src==="manual"?cal.map(y=>(b.q0&&y>=(N(b.ano_ini)||base)&&(!b.ano_fim||y<=b.ano_fim))?b.q0*Math.pow(1+N(b.g),y-(N(b.ano_ini)||base)):0):(srcQ[src]||ns.map(()=>0));
    const k=unit*alfa*aj,val=q.map(v=>v*k),vr=(b.qtyvr==="edu"?edu.vrq:N(b.qtyvr))*k;return {...b,src,unitV:unit,alfaV:alfa,ajV:aj,val,vr,vp:pv(val)+vr*df[H]}});
  const costs=c.custos.map(it=>{const fc=(it.fc!=null&&it.fc!=="")?N(it.fc):(CAT[it.cat]??1),ini=N(it.ini),fim=N(it.fim)||ini;
    const priv=cal.map(y=>(N(it.valor)&&y>=ini&&y<=fim)?it.valor:0);return {...it,fcV:fc,priv,soc:priv.map(v=>it.tipo==="Receita"?0:v*fc)}});
  const sum=(a,t,k)=>ns.map(i=>costs.filter(x=>x.alt===a&&x.tipo===t).reduce((s,x)=>s+x[k][i],0));
  const alts=ALTS.map((a,k)=>{const al=c.alts[k]||{},act=!!al.nome&&al.viavel!=="Não",z=ns.map(()=>0),em=c.emissoes[a]||{};
    const mine=lines.filter(l=>l.alt===a||l.alt==="Todas");
    const ben=act?ns.map(i=>mine.reduce((s,l)=>s+l.val[i],0)):z,vrb=act?ns.map(i=>i===H?mine.reduce((s,l)=>s+l.vr,0):0):z;
    const inv=sum(a,"Investimento","soc").map(v=>-v),rep=sum(a,"Reposição","soc").map(v=>-v),op=sum(a,"Operação e manutenção","soc").map(v=>-v),vra=sum(a,"Valor residual","soc");
    const carb=ns.map(i=>act?-N(em[String(i)])*psc(cal[i],par):0),net=ns.map(i=>ben[i]+vrb[i]+inv[i]+rep[i]+op[i]+vra[i]+carb[i]);
    let acc=0;const cum=net.map((v,i)=>acc+=v*df[i]);
    const S=(t)=>sum(a,t,"priv"),pnet=ns.map(i=>S("Receita")[i]-S("Investimento")[i]-S("Reposição")[i]-S("Operação e manutenção")[i]+S("Valor residual")[i]);
    const o={a,k,act,nome:al.nome||"",al,ben,vrb,inv,rep,op,vra,carb,net,cum,pnet};
    o.vpb=pv(ben);o.vpvr=pv(vrb);o.vpbt=o.vpb+o.vpvr;o.vinv=-pv(inv);o.vrep=-pv(rep);o.vop=-pv(op);o.vvra=pv(vra);o.vac=o.vinv+o.vrep+o.vop-o.vvra;o.vcarb=pv(carb);
    o.vpl=o.vpbt-o.vac+o.vcarb;o.tir=act?irr(net):null;o.bc=o.vac>0?o.vpbt/o.vac:null;o.cae=o.vac*tsd/(1-Math.pow(1+tsd,-H));o.nb=al.benef==="edu"?edu.benmed:N(al.benef);
    o.caeb=o.nb>0?o.cae/o.nb:null;o.ivan=o.vinv>0?o.vpl/o.vinv:null;o.pvr=o.vpl>0?o.vpvr/o.vpl:null;o.rob=o.vpbt>0?o.vpl/o.vpbt:null;o.vplp=pv(pnet,dfp);o.tirp=act?irr(pnet):null;
    o.quad=o.vpl>0?(o.vplp>0?"Privado executa":"Estado executa ou incentiva"):(o.vplp>0?"Estado desincentiva":"Não executar");o.crit=pp.enfoque==="Custo-eficiência"?-o.cae:o.vpl;return o});
  const act=alts.filter(o=>o.act);act.forEach(o=>o.rank=1+act.filter(x=>x.crit>o.crit).length);
  const R={c,H,base,ns,cal,df,edu,rod,lines,costs,alts,rec:act.find(o=>o.rank===1)||null,anoFim};R.alerts=alerts(R,par);R.sem=semaforo(R.alerts);return R}

function leaves(arr){return arr.flatMap(x=>x.subs&&x.subs.length?x.subs:[x])}
function alerts(R,par){
  const c=R.c,p=c.proj,rec=R.rec,pr=(p.problema||"").toLowerCase(),pop=c.pop,d=c.diag;
  const dmax=Math.max(0,...R.cal.map(y=>Math.max(0,N(d.usuarios_base)*Math.pow(1+N(d.cresc),y-(N(d.ano_usuarios)||y))*(d.coef??1)-N(d.oferta_otim))));
  const nAct=R.alts.filter(o=>o.act).length,fc1=c.custos.filter(x=>N(x.valor)&&(x.cat==="Já a preço social (FC = 1)"||!x.cat)).length;
  const tot=R.lines.reduce((s,l)=>s+l.vp,0),low=R.lines.filter(l=>l.qual==="Baixa").reduce((s,l)=>s+l.vp,0),mx=Math.max(0,...R.lines.map(l=>l.vp));
  const rk=Object.values(c.riscos),aval=rk.filter(x=>x.E&&x.V).length,semMed=rk.filter(x=>x.E&&x.V&&x.E*x.V*(1-N(x.R))>par.umbral&&!x.medida).length;
  const em=Object.values(c.emissoes).some(o=>Object.values(o).some(v=>v)),ex=c.expost.filter(e=>e[0]&&e[3]!=null&&e[3]!==""&&e[5]!=null&&e[5]!=="").length;
  const a1=c.beneficios.filter(b=>b.alfa==null||b.alfa===1).length,base=leaves(p.arvore.causas).filter(x=>x.t),semAcao=base.filter(x=>!x.acao).length;
  const L=[
   ["M1","Problema central sem formular como falta de solução",!p.problema?"CRÍTICO":/falta de|ausência de|inexistência|construção de/.test(pr)?"ATENÇÃO":"OK","Conferir se o texto descreve a situação negativa da população, e não a falta da obra."],
   ["M1","Populações consistentes (objetivo ≤ afetada ≤ referência)",(pop.ref==null||pop.afetada==null||pop.objetivo==null)?"ATENÇÃO":(pop.objetivo<=pop.afetada&&pop.afetada<=pop.ref)?"OK":"CRÍTICO","Referência, afetada e objetivo encadeadas."],
   ["M1","Cada meio da base da árvore tem uma ação",!base.length?"ATENÇÃO":semAcao?"ATENÇÃO":"OK",base.length?`${semAcao} de ${base.length} meio(s) da base sem ação. As alternativas saem dessas ações.`:"Árvore de causas vazia."],
   ["M2","Capacidade do projeto compatível com o déficit máximo",(!dmax||N(d.capacidade)>dmax*1.1||N(d.capacidade)<dmax*0.5)?"ATENÇÃO":"OK",`Capacidade ${nf0.format(N(d.capacidade))} contra déficit máximo de ${nf0.format(dmax)}.`],
   ["M3","Pelo menos 2 alternativas ativas",nAct>=2?"OK":"CRÍTICO",`${nAct} alternativa(s) ativa(s).`],
   ["M3","Situação base otimizada descrita",c.otimizacao?"OK":"ATENÇÃO","Sem a otimização, o projeto pode estar superdimensionado."],
   ["Custos","Todos os custos com fator de conversão do catálogo",fc1?"ATENÇÃO":"OK",`${fc1} item(ns) sem categoria ou já a preço social.`],
   ["M5","VPL social da recomendada positivo",rec&&rec.vpl>0?"OK":"CRÍTICO",`VPL social: ${R$(rec?rec.vpl:NaN)}.`],
   ["M5","TIR social nas faixas do Catálogo de Parâmetros",!rec||rec.tir==null?"ATENÇÃO":rec.tir<par.tsd?"CRÍTICO":rec.tir<par.f3?"ATENÇÃO":"OK",!rec||rec.tir==null?"TIR não calculável.":`TIR de ${P(rec.tir)}: `+(rec.tir<par.f1?"inviável.":rec.tir<par.tsd?"inviável em princípio.":rec.tir<par.f3?"viável, mas o Catálogo pede análise de risco (Monte Carlo).":"viável com sensibilidade padrão.")],
   ["M5","Resultado não depende do valor residual dos benefícios",!rec||rec.pvr==null?"OK":rec.pvr>0.5?"CRÍTICO":rec.pvr>0.25?"ATENÇÃO":"OK",rec&&rec.pvr?`${nf0.format(rec.pvr*100)}% do VPL vem de benefícios posteriores ao horizonte. Sem eles, o VPL seria ${R$(rec.vpl-rec.vpvr)}.`:"Sem valor residual de benefícios."],
   ["M7","Benefícios podem cair 15% sem zerar o VPL",!rec||rec.rob==null?"ATENÇÃO":rec.rob<0.05?"CRÍTICO":rec.rob<0.15?"ATENÇÃO":"OK",rec&&rec.rob!=null?`O VPL zera com queda de ${nf0.format(rec.rob*100)}% dos benefícios.`:"Sem benefícios valorados."],
   ["Benefícios","Evidência baixa pesa menos de 30% dos benefícios",tot>0&&low>0.3*tot?"ATENÇÃO":"OK",tot>0?`${nf0.format(low/tot*100)}% do VP dos benefícios tem evidência baixa.`:""],
   ["Benefícios","Nenhum benefício passa de 60% do total",tot>0&&mx/tot>0.6?"ATENÇÃO":"OK",tot>0?`Maior benefício: ${nf0.format(mx/tot*100)}% do VP dos benefícios.`:""],
   ["Benefícios","Atribuição ao projeto (α) explícita",a1?"INFO":"OK",`${a1} benefício(s) com α = 100%: confirmar que a quantidade já é incremental.`],
   ["M6","Análise de risco de desastres preenchida",aval?"OK":"ATENÇÃO",`${aval} ameaça(s) avaliada(s).`],
   ["M6","Ameaças acima do umbral têm medida",semMed?"CRÍTICO":"OK",`${semMed} ameaça(s) acima do umbral sem medida.`],
   ["M6","Emissões de GEE estimadas",em?"OK":"INFO","Obrigatório em energia, transporte, saneamento e resíduos."],
   ["M5","Matriz social × privado","INFO",`Recomendação de execução: ${rec?rec.quad:"–"}.`],
   ["M9","Pelo menos 2 indicadores de ex post completos",ex>=2?"OK":"ATENÇÃO",`${ex} indicador(es) com linha de base e meta.`]];
  const J=c.justificativas;
  return L.map(([mod,txt,raw,det],i)=>{const key=txt.slice(0,40),j=J[key]||"";return {id:i+1,key,mod,txt,raw,det,just:j,st:(raw==="OK"||raw==="INFO")?raw:(j?"JUSTIFICADO":raw)}})}
function semaforo(A){const cr=A.filter(a=>a.st==="CRÍTICO").length,at=A.filter(a=>a.st==="ATENÇÃO").length;return {cr,at,ju:A.filter(a=>a.st==="JUSTIFICADO").length,s:cr?"VERMELHO":at>2?"AMARELO":"VERDE"}}


// Completa campos ausentes de um caso antes do cálculo (usado nos testes de referência).
export function normalizarCaso(c){const p=c.proj;if(!p.arvore){p.arvore={efeitos:(p.efeitos||[]).map((t,i)=>({t,o:(p.fins||[])[i]||"",subs:[]})),causas:(p.causas||[]).map((t,i)=>({t,o:(p.meios||[])[i]||"",acao:(p.acoes||[])[i]||"",subs:[]}))}}
 c.alts=c.alts||[];while(c.alts.length<4)c.alts.push({});c.edu=c.edu||{};c.rod=c.rod||{};for(const k of["tmda","voc0","voc1","oc"])if(!Array.isArray(c.rod[k]))c.rod[k]=[null,null,null];if(!Array.isArray(c.rod.v1))c.rod.v1=[null,null,null,null];
 c.riscos=c.riscos||{};c.emissoes=c.emissoes||{};c.expost=c.expost||[];c.justificativas={};return c}
