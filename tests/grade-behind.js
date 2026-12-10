// Focus's Grade column behind its own scores (Croix, 10 Dec 2026: "when I update the focus grades, upload a new copy of
// the gradebook, and it says those that I updated are off. But they are never off. It fixes itself eventually" … the
// message was "Tally's grade differs from Focus's", "but the grades are not different"). The scrubbed real class, whose
// Grade column Tally reproduces exactly; each later "export" is that file with scores and Grades changed by hand.
const { chromium, fs, path, exe, check, done, tmp, APP, pick } = require('./lib');
const csvParse = t => { const rows=[]; let row=[], cur='', q=false; for (let i=0;i<t.length;i++){ const c=t[i]; if(q){ if(c==='"'){ if(t[i+1]==='"'){cur+='"';i++;} else q=false; } else cur+=c; } else if(c==='"') q=true; else if(c===','){row.push(cur);cur='';} else if(c==='\n'){row.push(cur);rows.push(row);row=[];cur='';} else if(c==='\r'){} else cur+=c; } if(cur!==''||row.length){row.push(cur);rows.push(row);} return rows; };
const csvOut = rows => rows.map(r=>r.map(v=>/[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v).join(',')).join('\r\n')+'\r\n';
(async()=>{
  const b=await chromium.launch({executablePath:exe}); const ctx=await b.newContext({viewport:{width:1400,height:1000}}); const p=await ctx.newPage();
  const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('dialog',d=>d.accept());
  await p.goto('file://'+path.resolve(APP));
  const ixl=fs.readdirSync('fixtures').find(f=>f.startsWith('ixl_7T1A_scrubbed'));
  await p.setInputFiles('#file',[path.resolve('fixtures',ixl)]); await p.waitForTimeout(500);
  await p.fill('#rpText', fs.readFileSync('fixtures/focus_roster_scrubbed.txt','utf8')); await p.click('#rpSave'); await p.waitForTimeout(300);
  await p.setInputFiles('#file',[path.resolve('fixtures/focus_gradebook_scrubbed.csv')]); await p.waitForTimeout(500); await pick(p); await p.waitForTimeout(600);
  const K='1205050-7T1A';
  const st=()=>p.evaluate(K=>{ const T=window.__tally, A=window.__all; const s=T.state.sections[K]; const off=A.gradeOff(s); const fit=A.fitCategories(s); const gb=s.grades;
    return { off:off.map(x=>[gb.students[x.i],x.tally,x.focus]), fit:fit&&{exact:fit.exact,n:fit.n}, behind:A.gradeBehind(s).map(o=>[o.i,o.focus,o.tally]), att:A.attentionItems(s).map(a=>a.text).filter(t=>/grade/i.test(t)), line:(T.state.lastImport.lines.filter(l=>/gradebook/i.test(l.text)).pop()||{}).text||'', grades:gb.students.map((_,i)=>{ const r=A.computeGrade(s,i); return r?r.rounded:null; }), overall:gb.overall }; },K);
  const letter=g=>g>=90?'A':g>=80?'B':g>=70?'C':g>=60?'D':'F';
  const base=csvParse(fs.readFileSync('fixtures/focus_gradebook_scrubbed.csv','utf8').replace(/^﻿/,''));
  const H=base[0], gcol=H.indexOf('Grade'), col=n=>H.findIndex(h=>h.split('\n')[0].trim()===n), T1=col('Unit 1 Assessment'), W=col('Worksheet 1.3');
  let n=0; const drop=async rows=>{ const d=path.join(tmp,'g'+(++n)); fs.mkdirSync(d); const f=path.join(d,'focus_gradebook_scrubbed.csv'); fs.writeFileSync(f,csvOut(rows)); await p.setInputFiles('#file',[f]); await p.waitForTimeout(700); await pick(p); await p.waitForTimeout(400); const a=await p.$('#askApply'); if (a) { await a.click(); await p.waitForTimeout(300); } return !!a; };
  const s0=await st();
  check(s0.off.length===0 && s0.fit.exact && s0.fit.n===23 && s0.behind.length===0,'the first gradebook: Tally reproduces the Grade column for all 23, nobody is behind');

  // 1. three students retake the Unit 1 Assessment; Focus writes the new scores with the Grade from before them
  const g1=base.map(r=>r.slice()); [1,2,3].forEach(i=>{ g1[i][T1]='21.0 - 100 % - A'; });
  await drop(g1); const s1=await st();
  check(s1.behind.length===3 && s1.behind.every(([i,f,t],k)=>i===k && f===s0.grades[k] && t===s1.grades[k] && t>f),'the three who were updated are proved behind: the column shows the grade their old scores made, the new scores make a higher one: '+JSON.stringify(s1.behind));
  check(s1.off.length===0 && s1.att.length===0,'no "Tally\'s grade differs from Focus\'s" for them, on the Overview or anywhere'+(s1.att.length?': '+s1.att.join(' | '):''));
  check(s1.fit.exact && s1.fit.n===20 && [0,1,2].every(i=>s1.overall[i]==null) && s1.overall.slice(3).every(v=>v!=null),'their Grades leave the column, so the other 20 still prove every category');
  check(/Focus's Grade column was behind the scores for 3 students: Tally goes by the scores/.test(s1.line) && /every category confirmed/.test(s1.line),'the import line says so in one clause: '+s1.line.slice(0,220));
  await p.evaluate(K=>{ const T=window.__tally; T.state.active=K; T.render(); },K); await p.waitForTimeout(200); await p.click('#openGrades'); await p.waitForTimeout(500);
  const gl=await p.evaluate(()=>{ const e=document.querySelector('.gbehind'); return e?e.textContent.replace(/\s+/g,' '):''; });
  check(new RegExp(`Focus's Grade column was behind the scores for 3 students in this export: .*\\(it showed ${s0.grades[0]}; the scores make ${s1.grades[0]}\\).*Tally goes by the scores\\.`).test(gl),'Grades says it under Categories, with each student\'s two numbers: '+gl.slice(0,200));
  check(await p.locator('.notice.gdiff').count()===0,'…and raises no difference notice');

  // 2. the same export dropped again: still behind, still quiet; and it survives a reload
  await drop(g1); const s1b=await st();
  check(s1b.behind.length===3 && s1b.off.length===0 && s1b.att.length===0,'the same file again changes nothing: the column still shows the numbers already proved old');
  await p.reload(); await p.waitForTimeout(500); const s1c=await st();
  check(s1c.behind.length===3 && s1c.off.length===0,'a reload keeps it');

  // 3. Focus catches up: the next export's Grade column follows the scores
  const g2=g1.map(r=>r.slice()); [1,2,3].forEach(i=>{ const g=s1.grades[i-1]; g2[i][gcol]=`${g}% ${letter(g)}`; });
  await drop(g2); const s2=await st();
  check(s2.behind.length===0 && s2.off.length===0 && s2.fit.exact && s2.fit.n===23 && !/behind/.test(s2.line),'once Focus\'s column catches up all 23 match again and nothing is said');

  // 4. a Grade that is simply different (no score changed) is still a difference
  const g3=g2.map(r=>r.slice()); g3[5][gcol]=`${s2.grades[4]-6}% ${letter(s2.grades[4]-6)}`;
  await drop(g3); const s3=await st();
  check(s3.behind.length===0 && s3.off.length===1 && s3.off[0][2]===s2.grades[4]-6 && s3.att.some(t=>/differs from Focus's for 1 student/.test(t)),'a Grade that changed with no score behind it is flagged as before: '+JSON.stringify(s3.off));

  // 5. new scores with a Grade that is neither the old grade nor the new one: flagged, not excused
  const g4=g2.map(r=>r.slice()); g4[6][T1]='2.0 - 10 % - F'; g4[6][gcol]=`${s2.grades[5]+4}% ${letter(s2.grades[5]+4)}`;
  await drop(g4); const s4=await st();
  check(s4.behind.length===0 && s4.off.length===1 && s4.off[0][2]===s2.grades[5]+4 && s4.att.some(t=>/differs from Focus's for 1 student/.test(t)),'new scores beside a Grade that is neither the old grade nor the new one are a difference: '+JSON.stringify(s4.off));

  // 6. a change too small to move the grade: the column was never behind, and the student stays in the fit
  await drop(g2); const R=g2.findIndex((r,i)=>i>3 && /^\d/.test(r[W])), wv=parseFloat(g2[R][W]), mx=Number((H[W].match(/(\d+(?:\.\d+)?)\s*Points/)||[])[1]);
  let tiny=null; for (const d of [-0.1,0.1,-0.2,0.2]) { const v=wv+d; if (v<0||v>mx) continue; const rows=g2.map(r=>r.slice()); rows[R][W]=`${v.toFixed(1)} - ${Math.round(v/mx*100)} % - A`; await drop(rows); const s=await st(); if (s.grades[R-1]===s2.grades[R-1]) { tiny=s; break; } await drop(g2); }
  check(!!tiny && tiny.behind.length===0 && tiny.off.length===0 && tiny.fit.n===23 && tiny.overall[R-1]===s2.grades[R-1],'a score change that leaves the grade where it was is not "behind": the student stays in the column');

  // 7. it lasts a day at most: the same stale number a day and more after it was first proved is a difference like any other
  await drop(g2); await drop(g1); const s7=await st();
  check(s7.behind.length===0 && s7.off.length===3,'(going back to the older file: its Grades no longer follow from the gradebook before it, so they are flagged)');
  await drop(base); await drop(g1); const s7b=await st(); check(s7b.behind.length===3 && s7b.off.length===0,'(set up again: three behind)');
  await p.evaluate(K=>{ const T=window.__tally; const gb=T.state.sections[K].grades; Object.keys(gb.behind).forEach(i=>{ gb.behind[i].since=new Date(Date.now()-26*3600000).toISOString(); }); T.save(); },K);
  await drop(g1); const s7c=await st();
  check(s7c.behind.length===0 && s7c.off.length===3 && s7c.att.some(t=>/differs from Focus's for 3 students/.test(t)),'a column still showing the old number 26 hours after it was first proved behind is flagged: '+s7c.att.join(' | '));
  // 8. a new assignment entered for the whole class, every Grade still the old one: nobody is flagged, and the next export proves its category
  await drop(g2); const g8=g2.map(r=>r.slice()); g8[0].push('Unit 3 Quiz\n \n\n \n 10 Points\n \n \n\n \n Assigned 09/21\n Due 09/22'); let k8=0;
  for (let i=1;i<g8.length;i++) { const r=g8[i]; if (!r[H.indexOf('Student')] || /^average/i.test(r[H.indexOf('Student')])) { r.push(''); continue; } const v=[4,9,6.5,10,2,8,7,5,9.5,3][k8++%10]; r.push(`${v.toFixed(1)} - ${Math.round(v*10)} % - ${letter(v*10)}`); }
  await drop(g8); const s8=await st();
  check(s8.behind.length>=15 && s8.behind.length+s8.overall.filter(v=>v!=null).length===23 && s8.off.length===0 && s8.att.length===0 && /behind the scores for \d+ students/.test(s8.line),'a new quiz entered for everyone beside 23 old Grades: nobody is flagged ('+s8.behind.length+' behind; the rest, whose grade the quiz didn\'t move, stay in the column): '+s8.line.slice(0,200));
  const g9=g8.map(r=>r.slice()); let k9=0; for (let i=1;i<g9.length;i++) { const r=g9[i]; if (!r[H.indexOf('Student')] || /^average/i.test(r[H.indexOf('Student')])) continue; const g=s8.grades[k9++]; r[gcol]=`${g}% ${letter(g)}`; }
  await drop(g9); const s9=await st(); const how9=await p.evaluate(K=>{ const A=window.__all, T=window.__tally; const g=A.gradingFor(T.state.sections[K].prep); return g.map['Unit 3 Quiz']+'/'+g.how['Unit 3 Quiz']; },K);
  check(s9.behind.length===0 && s9.off.length===0 && s9.fit.exact && s9.fit.n===23 && how9==='Assessments/fit','the next export, caught up, matches for all 23 and proves the quiz\'s category: '+how9);
  console.log('errors:',errs); check(errs.length===0,'no errors'+(errs.length?': '+errs.join(' | '):''));
  await b.close(); done();
})();
