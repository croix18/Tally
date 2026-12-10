// The weekly loop the Focus check exists for (Croix, 10 Dec 2026: "when I update the focus grades, upload a new copy of
// the gradebook, and it says those that I updated are off. But they are never off."). Five classes over both course
// exports, three weeks of IXL scores going up and down, units copied (receipts) in one of them. Each week the teacher
// makes Focus agree with Tally for every flagged student, exports the gradebooks and drops them: all in one drop one
// week, one at a time the next. What must hold: a gradebook import never moves a student's Tally points, and after it
// nobody who was fixed is still flagged. (It held when this was written: the report was not reproduced by this loop.)
const { chromium, fs, path, exe, check, done, tmp, unskip, APP } = require('./lib');
const csvParse = t => { const rows=[]; let row=[], cur='', q=false; for (let i=0;i<t.length;i++){ const c=t[i]; if(q){ if(c==='"'){ if(t[i+1]==='"'){cur+='"';i++;} else q=false; } else cur+=c; } else if(c==='"') q=true; else if(c===','){row.push(cur);cur='';} else if(c==='\n'){row.push(cur);rows.push(row);row=[];cur='';} else if(c==='\r'){} else cur+=c; } if(cur!==''||row.length){row.push(cur);rows.push(row);} return rows; };
const csvOut = rows => rows.map(r=>r.map(v=>/[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v).join(',')).join('\r\n')+'\r\n';
let seed=12345; const rnd=()=>{ seed=(seed*1103515245+12345)&0x7fffffff; return seed/0x7fffffff; };
(async()=>{
  const b=await chromium.launch({executablePath:exe}); const ctx=await b.newContext({viewport:{width:1400,height:1000}}); await ctx.grantPermissions(['clipboard-read','clipboard-write']); const p=await ctx.newPage();
  const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('dialog',d=>d.accept());
  await p.goto('file://'+path.resolve(APP)); await unskip(p);   // every unit counts, so the on-level classes' Unit 1 IXL column is checked too
  const accF=fs.readdirSync('fixtures').find(f=>f.startsWith('course_acc')), onF=fs.readdirSync('fixtures').find(f=>f.startsWith('course_on'));
  const accRows=csvParse(fs.readFileSync(path.resolve('fixtures',accF),'utf8').replace(/^﻿/,'')), onRows=csvParse(fs.readFileSync(path.resolve('fixtures',onF),'utf8').replace(/^﻿/,''));
  const names=accRows[0].slice(4);   // FIRST LAST
  const g1=csvParse(fs.readFileSync('fixtures/focus_gradebook_pool_p1.csv','utf8').replace(/^﻿/,'')), g2=csvParse(fs.readFileSync('fixtures/focus_gradebook_pool_p2.csv','utf8').replace(/^﻿/,''));
  const used=new Set([...g1.slice(1),...g2.slice(1)].map(r=>r[2]));
  const toFocus=n=>{ const parts=n.split(' '); return parts.slice(1).join(' ')+', '+parts[0]; };
  const rest=names.map(toFocus).filter(n=>!used.has(n)); check(names.length===91 && rest.length>=40,'the course export has 91 students: 46 in the two fixture gradebooks, the rest make three more classes');
  const mk=(tmpl,list,idBase)=>[tmpl[0],...list.map((n,i)=>[String(idBase+i),'',n,'70% C',...tmpl[1].slice(4)])];
  const g3=mk(g1,rest.slice(0,15),2222200000), g4=mk(g2,rest.slice(15,30),3333300000), g5=mk(g2,rest.slice(30),4444400000);
  const gbs={1:['acc',g1],2:['on',g2],3:['acc',g3],4:['on',g4],5:['on',g5]};
  const write=(n,rows)=>{ const d=path.join(tmp,'p'+n); fs.mkdirSync(d,{recursive:true}); const f=path.join(d,'Gradebook.csv'); fs.writeFileSync(f,csvOut(rows)); return f; };
  await p.setInputFiles('#file',[path.resolve('fixtures',accF), path.resolve('fixtures',onF)]); await p.waitForTimeout(800);
  for (const n of [1,2,3,4,5]) { await p.setInputFiles('#file',[write(n,gbs[n][1])]); await p.waitForTimeout(500);
    if (await p.$('#ncExisting')) {} 
    if (await p.$('#ncPeriod')) { await p.click(`#ncPeriod [data-p="${n}"]`); await p.click(`#ncPrep [data-prep="${gbs[n][0]}"]`); await p.click('#ncMake'); await p.waitForTimeout(700); }
    if ((await p.textContent('#modal')).trim()) { console.log('MODAL', n, (await p.textContent('#modal')).slice(0,160)); await p.click('#mCancel').catch(()=>{}); await p.waitForTimeout(300); } }
  const pts = () => p.evaluate(()=>{ const T=window.__tally; const out={}; T.state.order.forEach(k=>{ const s=T.state.sections[k]; const us=T.unitsOf(s).filter(u=>u.total); out[k]={}; T.gbRows(s).forEach(r=>{ out[k][r.display]= r.ixl==null?null:us.map(u=>T.points(s,u,r.ixl)).join(','); }); }); return out; });
  const rc = () => p.evaluate(()=>{ const T=window.__tally; return T.state.order.map(k=>{ const s=T.state.sections[k]; return [k, s.students.length, T.reconcile(s).map(c=>[c.unit.short,c.maxOK,c.counts.match,c.counts.stale,c.counts.differ,c.counts.missing,c.counts.unmatched])]; }); });
  { const c=await rc(); check(c.length===5 && c.every(x=>x[1]>=10 && x[2].length>=1),'five classes, each carved from its course export, each with a Focus IXL column that is checked: '+c.map(x=>x[0]+' '+x[1]).join(', ')); }
  let date=new Date('2026-10-03');
  for (let week=1; week<=3; week++) {
    // new course exports: some scores up, some down, some new
    for (const rows of [accRows,onRows]) for (let i=1;i<rows.length;i++) for (let c=4;c<rows[i].length;c++){ const r=rnd(); const v=rows[i][c]; if (v===''){ if(r<0.04) rows[i][c]=String(40+Math.floor(rnd()*60)); } else if (r<0.06) rows[i][c]=String(Math.max(0,Number(v)-Math.floor(rnd()*30))); else if (r<0.14) rows[i][c]=String(Math.min(100,Number(v)+Math.floor(rnd()*40))); }
    const ds=date.toISOString().slice(0,10); date=new Date(date.getTime()+7*864e5);
    const a2=path.join(tmp,accF.replace('2026-09-26',ds)), o2=path.join(tmp,onF.replace('2026-09-26',ds)); fs.writeFileSync(a2,csvOut(accRows)); fs.writeFileSync(o2,csvOut(onRows));
    await p.setInputFiles('#file',[a2,o2]); await p.waitForTimeout(900);
    // copy every unit of every class now and then (receipts)
    if (week%2===0) await p.evaluate(async()=>{ const T=window.__tally; for (const k of T.state.order){ const s=T.state.sections[k]; for (const u of T.unitsOf(s).filter(u=>u.assigned&&u.total)) { try { await window.__all.copyUnit(s,u); } catch(e){ console.log(e.message); } } } });
    const before=await pts(); const r0=await rc();
    // the teacher makes Focus agree with Tally for every checked unit, then exports and drops each gradebook
    const fix=await p.evaluate(()=>{ const T=window.__tally; const out={}; T.state.order.forEach(k=>{ const s=T.state.sections[k]; out[k]=T.reconcile(s).map(c=>({a:c.assignment.name,total:c.unit.total,rows:c.rows.map(r=>[r.display,r.tally,r.status])})); }); return out; });
    let changed=0; const files=[];
    for (const n of [1,2,3,4,5]) { const rows=gbs[n][1]; const key='period-'+n; (fix[key]||[]).forEach(c=>{ const col=rows[0].findIndex(h=>h.split('\n')[0].trim()===c.a); c.rows.forEach(([d,t,st])=>{ if(t==null||st==='match') return; const r=rows.find(x=>x[2]===d); if(!r){ console.log('no row',d); return; } r[col]=`${t.toFixed(1)} - ${Math.round(t/c.total*100)} % - A`; changed++; }); }); files.push(write(n,rows)); }
    if (week%2) { await p.setInputFiles('#file',files); await p.waitForTimeout(1500); } else for (const f of files) { await p.setInputFiles('#file',[f]); await p.waitForTimeout(500); }
    if ((await p.textContent('#modal')).trim()) { console.log('MODAL', (await p.textContent('#modal')).slice(0,300)); await p.click('#mCancel').catch(()=>{}); }
    const after=await pts(); const r1=await rc();
    let moved=[]; for (const k in before) for (const d in before[k]) if (before[k][d]!==(after[k]||{})[d]) moved.push(k+' '+d+': '+before[k][d]+' → '+(after[k]||{})[d]);
    const flagged=r0.reduce((n,c)=>n+c[2].reduce((m,u)=>m+u[3]+u[4]+u[5],0),0), left=r1.reduce((n,c)=>n+c[2].reduce((m,u)=>m+u[3]+u[4]+u[5],0),0);
    check(changed>0 && flagged===changed,`week ${week}: the new IXL export flags ${flagged} students across the classes, and Focus is changed for exactly those (${changed})`);
    check(moved.length===0,`week ${week}: importing the gradebooks (${week%2?'all in one drop':'one at a time, after a copy of every unit'}) moves nobody's Tally points`+(moved.length?': '+moved.slice(0,3).join(' | '):''));
    check(left===0 && r1.every(c=>c[2].every(u=>u[2]>0)),`week ${week}: after the new gradebooks every student who was fixed matches: none off, none blank, none "up since copy"`+(left?': '+JSON.stringify(r1):''));
  }
  console.log('errors:',errs); check(errs.length===0,'no errors'+(errs.length?': '+errs.join(' | '):''));
  await b.close(); done();
})();
