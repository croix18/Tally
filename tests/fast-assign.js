// FAST results without a student (Croix, 10 Dec 2026: "I uploaded my FAST test results. Most of the students it tagged to
// a name but there were a few it couldn't figure out but didn't give me the option to assign them."). A row that matches
// nobody waits in "FAST results without a student": its closest students as one-press buttons, Someone else, Not my
// student. His answer is kept for the next import; nothing is given by likeness alone. Every name and score here is made
// up in the test; the class is the scrubbed fixture.
const { chromium, fs, path, exe, check, done, tmp, APP, pick, fullSave } = require('./lib');
function fastCsv(rows) {   // the Focus FAST report's shape (three header rows), as tests/conference.js builds it
  const q = v => /[",\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v);
  const head = ['"ID"', 'Student', 'Teacher', 'GradeLevel', 'Race', 'ELL', 'ESE', '504', 'L30', 'Percentile', 'Survey 2Match', 'TestedAboveGrade', 'PM3TestLevel', 'Gain', 'Achievement Level', '', 'Growth', '', 'Scale Score', '', 'Growth', ''].join(',');
  const y1 = '2025-2026', y2 = '2026-2027';
  return [head, ',,,,,,,,,,,,,,' + [y1, y2, y1, y2, y1, y2, y1, y2].join(','), ',,,,,,,,,,,,,,PM3,PM1,PM1,Total,PM3,PM1,PM1,Total'].concat(rows.map(r => [r.id, r.name, 'TEACHER, SAMPLE', '07', 'X', '', '', '', r.l30 ?? '', r.pct, '', '', '06', '', r.l3, r.l1, '', '', r.s3, r.s1, r.s1 - r.s3, ''].map(q).join(','))).join('\r\n') + '\r\n';
}
(async()=>{
  const b=await chromium.launch({executablePath:exe}); const ctx=await b.newContext({viewport:{width:1400,height:950},acceptDownloads:true}); const p=await ctx.newPage();
  const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('dialog',d=>d.accept());
  await p.goto('file://'+path.resolve(APP));
  const ixl=fs.readdirSync('fixtures').find(f=>f.startsWith('ixl_7T1A_scrubbed'));
  await p.setInputFiles('#file',[path.resolve('fixtures',ixl)]); await p.waitForTimeout(500);
  await p.fill('#rpText', fs.readFileSync('fixtures/focus_roster_scrubbed.txt','utf8')); await p.click('#rpSave'); await p.waitForTimeout(300);
  await p.setInputFiles('#file',[path.resolve('fixtures/focus_gradebook_scrubbed.csv')]); await p.waitForTimeout(500); await pick(p); await p.waitForTimeout(600);
  const K='1205050-7T1A'; const { S, ids }=await p.evaluate(K=>{ const g=window.__tally.state.sections[K].grades; return { S:g.students, ids:g.ids }; },K);
  const modal=()=>p.evaluate(()=>{ const m=document.querySelector('#modal'); return m.classList.contains('hidden') ? null : { h2:(m.querySelector('h2')||{}).textContent||'', text:m.textContent.replace(/\s+/g,' ') }; });
  const toastText=()=>p.evaluate(()=>document.querySelector('#toast').textContent);
  const nice=n=>{ const m=n.match(/^([^,]+),\s*(\S+)/); const t=s=>s.toLowerCase().replace(/(^|[\s'-])\S/g,c=>c.toUpperCase()); return t(m[2])+' '+t(m[1]); };
  const T=7, U=9;   // the students the made-up rows belong to
  const last=S[T].split(',')[0]; const swapCh=c=>c==='E'?'A':'E'; const miss=last.slice(0,2)+swapCh(last[2])+last.slice(3)+','+S[T].slice(last.length+1);   // one letter off in the last name
  check(miss!==S[T] && !S.includes(miss),'the misspelled row: '+miss+' (the student is '+S[T]+')');

  // ---- 1. a Focus report row with a misspelled name and an ID no roster has waits, and the list opens by itself --------
  const f1=path.join(tmp,'fast_dec.csv'); fs.writeFileSync(f1, fastCsv([ { id:ids[0], name:S[0], pct:60, l3:3, l1:3, s3:230, s1:238 }, { id:'888000111', name:miss, pct:40, l3:3, l1:3, s3:226, s1:241, l30:'Y' } ]));
  await p.setInputFiles('#file',[f1]); await p.waitForTimeout(900);
  const t1=await toastText(); const m1=await modal();
  check(/1 student matched to your classes by name · 1 not matched to a student: /.test(t1) && t1.includes(miss) && !/not in your classes|in case they join/.test(t1),'the import says which row matched nobody: '+t1.slice(0,200));
  check(m1 && m1.h2==='FAST results without a student' && m1.text.includes(miss) && /PM1 2026-27 · Level 3 · 241/.test(m1.text) && /fast_dec\.csv/.test(m1.text),'"FAST results without a student" opens by itself after the import: the name as the report has it, its newest result in words and the file');
  const sug=await p.evaluate(()=>[...document.querySelectorAll('#fastList li:first-child .xtWho')].map(b=>b.textContent.replace(/\s+/g,' ').trim()));
  check(sug.length>=1 && sug.length<=2 && sug[0].startsWith(S[T]),'the right student is the first suggestion (at most two): '+sug.join(' | '));
  check(await p.evaluate(()=>!!document.querySelector('#fastList [data-fo]') && !!document.querySelector('#fastList [data-fn]') && !document.querySelector('#fwNone')),'each row has Someone else and Not my student; "None of these" only shows with more than one row');
  check(await p.evaluate(()=>!window.__tally.state.tests['id:888000111'] || !window.__tally.testHistory(window.__tally.state.sections['1205050-7T1A'], window.__tally.state.sections['1205050-7T1A'].grades.students[7]).length),'nothing was given by likeness: the student has no result until he says so');
  await p.keyboard.press('Escape'); await p.waitForTimeout(150); check(!(await modal()),'Escape closes it');
  await p.click('#btnHome'); await p.waitForTimeout(400);
  const ov=await p.evaluate(()=>({ line:(document.querySelector('#hFast')||{}).textContent||'', count:(document.querySelector('#hAtt .hcount')||{}).textContent||'', rail:(document.querySelector('#rail .n')||{}).textContent||'' }));
  check(/FAST: 1 result is not matched to a student/.test(ov.line.replace(/\s+/g,' ')),'the Overview lists it under Needs attention: '+ov.line.replace(/\s+/g,' ').trim());
  check(ov.count && ov.rail && ov.count===ov.rail,'…counted, and the rail badge agrees ('+ov.count+' / '+ov.rail+')');
  await p.evaluate(()=>{ const d=document.querySelector('#hAtt'); if (d) d.open=true; }); await p.click('#hFast'); await p.waitForTimeout(250); check(((await modal())||{}).h2==='FAST results without a student','the Overview line opens the list');
  await p.click('#fastList li:first-child .xtWho'); await p.waitForTimeout(500);
  const given=await p.evaluate(({K,n})=>{ const T=window.__tally, A=window.__all; const s=T.state.sections[K]; return { h:T.testHistory(s,n), l30:A.isL30(s,n), fi:A.fastInfo(s,n), who:Object.keys(T.state.fastWho), ask:Object.keys(T.state.fastAsk) }; },{K,n:S[T]});
  const orphanKeys=await p.evaluate(m=>{ const A=window.__all, T=window.__tally; return Object.keys(T.state.tests).filter(k=>k==='id:888000111'||k==='n:'+A.norm(m)).concat(Object.keys(T.state.testInfo).filter(k=>k==='id:888000111'||k==='n:'+A.norm(m))); },miss);
  check(given.h.some(h=>h.pm==='PM1' && h.year==='2026-27' && h.scale===241) && given.h.some(h=>h.pm==='PM3' && h.scale===226) && given.l30 && given.fi.ID==='888000111' && given.fi.Student===miss,'pressing it puts both windows and the L30 flag on that student (testHistory, fastInfo), with the report\'s ID and name kept');
  check(orphanKeys.length===0,'the row\'s own keys are gone: '+orphanKeys.join(', '));
  check(given.who.includes('id:888000111') && given.who.includes('n:'+(await p.evaluate(m=>window.__all.norm(m),miss))) && !given.ask.includes('id:888000111'),'his answer is kept under the row\'s ID and name; the row no longer waits');
  check(!(await modal()) && !(await p.$('#hFast')),'with nothing left the list closes and the Overview line goes away');
  const tu=await toastText(); check(tu.includes(nice(S[T])) && !!(await p.$('#fastUndo')),'the toast says who it went to, with Undo: '+tu.slice(0,140));
  await p.click('#fastUndo'); await p.waitForTimeout(400);
  const un=await p.evaluate(({K,n})=>{ const T=window.__tally; const s=T.state.sections[K]; return { h:T.testHistory(s,n).length, orphan:!!T.state.tests['id:888000111'], info:!!T.state.testInfo['id:888000111'], who:Object.keys(T.state.fastWho).length, ask:Object.keys(T.state.fastAsk) }; },{K,n:S[T]});
  check(un.h===0 && un.orphan && un.info && un.who===0 && un.ask.includes('id:888000111') && !!(await p.$('#hFast')),'Undo puts everything back: the row\'s keys, the student without a result, no answer kept, the Overview line');
  // give it again through the function the button calls, then import the same report: placed without a word
  await p.evaluate(({K,n})=>{ const A=window.__all; const g=A.fastWaiting()[0]; A.fastGive(g,{ sec:K, n }); },{K,n:S[T]}); await p.waitForTimeout(300);
  await p.setInputFiles('#file',[f1]); await p.waitForTimeout(900);
  const t2=await toastText();
  check(!(await modal()) && /2 students matched to your classes \(1 as you said before, the rest by name\)/.test(t2) && !/not matched/.test(t2),'importing the same report again places the row by his answer, with no list and nothing unmatched: '+t2.slice(0,160));
  check(!(await p.$('#hFast')) && await p.evaluate(({K,n})=>window.__tally.testHistory(window.__tally.state.sections[K],n).filter(h=>h.pm==='PM1').length===1,{K,n:S[T]}),'…and the student still has one PM1, not two; nothing waits');

  // ---- 2. the score report PDF: a row under another name is assigned through Someone else; the next import knows its FLEID ----
  const fx={ grade:7, pm:'PM2', year:'2026-27', cats:['1. Number Sense and Operations'], kind:'items', students:[ { fleid:'FL000000000001', name:'Quentin Zebulonsky', scale:250, level:4, pct:70, cats:{ '1. Number Sense and Operations':'above' } }, { fleid:'FL000000000002', name:'Nobody Zed', scale:200, level:1, pct:5, cats:{} } ] };
  await p.evaluate(fx=>window.__all.importFastItems(fx,'scores.pdf'),fx); await p.waitForTimeout(500);
  const t3=await toastText(); const m3=await modal();
  check(/0 students matched to your classes by name · .* · 2 not matched to a student: Quentin Zebulonsky; Nobody Zed/.test(t3),'the score report says which rows matched nobody: '+t3.slice(0,200));
  check(m3 && m3.text.includes('Quentin Zebulonsky') && m3.text.includes('Nobody Zed') && /PM2 2026-27 · Level 4 · 250/.test(m3.text) && !!(await p.$('#fwNone')),'both rows wait in the list, with "None of these are my students" under them');
  check(await p.evaluate(()=>!!window.__tally.state.tests['id:FL000000000001'] && !!window.__tally.state.tests['id:FL000000000002']),'each row is also kept under its FLEID, so its data survives a name key that can\'t be written');
  const qi=await p.evaluate(()=>[...document.querySelectorAll('#fastList li')].findIndex(li=>/Quentin/.test(li.textContent)));
  await p.click(`#fastList li:nth-child(${qi+1}) [data-fo]`); await p.waitForTimeout(250);
  check(((await modal())||{}).h2==='Whose FAST result is this?','Someone else opens the student picker');
  await p.fill('#xtFind', S[U].split(',')[0].toLowerCase()); await p.waitForTimeout(150);
  const picked=await p.evaluate(n=>{ const b=[...document.querySelectorAll('#xtAll .xtWho')].find(b=>b.textContent.includes(window.__all.shown(n))); if (b) b.click(); return !!b; },S[U]); await p.waitForTimeout(500);
  const back=await modal();
  check(picked && back && back.h2==='FAST results without a student' && back.text.includes('Nobody Zed') && !back.text.includes('Quentin'),'picking a student assigns the row and comes back to the list with the one still waiting');
  const pm2=await p.evaluate(({K,n})=>{ const T=window.__tally; return T.testHistory(T.state.sections[K],n).find(h=>h.pm==='PM2'); },{K,n:S[U]});
  check(pm2 && pm2.scale===250 && pm2.pct===70 && pm2.cats && pm2.grade===7,'the PDF\'s score, percentile and category are on that student\'s page');
  check(await p.evaluate(({K,n})=>window.__all.fastInfo(window.__tally.state.sections[K],n).FLEID==='FL000000000001',{K,n:S[U]}),'…with the row\'s FLEID kept for the next report');
  await p.keyboard.press('Escape'); await p.waitForTimeout(150);
  // the second defect: with his answer forgotten, the next import matches the assigned row by FLEID, and the row still waiting is not "matched"
  await p.evaluate(fx=>{ const T=window.__tally; const keep=T.state.fastWho; T.state.fastWho={}; window.__all.importFastItems(fx,'scores.pdf'); T.state.fastWho=keep; T.save(); },fx); await p.waitForTimeout(500);
  const t4=await toastText();
  check(/1 student matched to your classes by name \(1 by FLEID\)/.test(t4) && /1 not matched to a student: Nobody Zed/.test(t4),'a second import matches the assigned row by its FLEID; the row kept under its own FLEID is not counted as matched: '+t4.slice(0,200));
  check(((await modal())||{}).text.includes('Nobody Zed'),'…and the list opens again for the row still waiting');

  // ---- 3. Not my student: quiet from then on ------------------------------------------------------------------------------
  await p.click('#fastList li:first-child [data-fn]'); await p.waitForTimeout(400);
  check(!(await modal()) && await p.evaluate(()=>!!window.__tally.state.fastNot['fl:FL000000000002'] && !window.__tally.state.fastAsk['fl:FL000000000002']) && !!(await p.$('#fastUndo')),'Not my student closes the list (nothing left), with Undo');
  await p.evaluate(fx=>window.__all.importFastItems(fx,'scores.pdf'),fx); await p.waitForTimeout(500);
  const t5=await toastText(); check(!(await modal()) && !/not matched/.test(t5) && !(await p.$('#hFast')),'the next import says nothing about it and opens nothing: '+t5.slice(0,160));
  check(await p.evaluate(()=>!!window.__tally.state.tests['id:FL000000000002']),'…and its data is still kept');

  // ---- 4. results stored by the build before this one are offered too -----------------------------------------------------
  await p.evaluate(()=>{ const T=window.__tally; T.state.tests['id:777000222']=[{ test:'FAST', pm:'PM1', year:'2026-27', level:2, scale:219 }]; T.state.testInfo['id:777000222']={ FAST:{ fields:{ ID:'777000222', Student:'OLDROW, ANNA', L30:'' }, at:'2026-10-01T12:00:00.000Z', file:'old.csv' } }; delete T.state.fastSeeded; T.state.fastAsk={}; T.save(); });
  await p.reload(); await p.waitForTimeout(900); await p.click('#btnHome'); await p.waitForTimeout(400);
  check(/FAST: 1 result is not matched to a student/.test(((await p.textContent('#hFast').catch(()=>''))||'').replace(/\s+/g,' ')),'after a reload, a result kept by the old build with no one waiting for it shows on the Overview');
  await p.evaluate(()=>{ const d=document.querySelector('#hAtt'); if (d) d.open=true; }); await p.click('#hFast'); await p.waitForTimeout(250); const m6=await modal();
  check(m6 && m6.text.includes('OLDROW, ANNA') && /PM1 2026-27 · Level 2 · 219/.test(m6.text) && /old\.csv/.test(m6.text) && !m6.text.includes('Nobody Zed'),'…and in the list (the row he said is not his stays out)');
  await p.keyboard.press('Escape'); await p.waitForTimeout(150);
  check(await p.evaluate(()=>window.__tally.state.fastSeeded===true && !!window.__tally.state.fastAsk['id:777000222']),'it is added once (fastSeeded)');
  // the command palette opens it while anything waits
  await p.click('#search'); await p.fill('#search','fast results'); await p.waitForTimeout(250);
  const pal=await p.evaluate(()=>[...document.querySelectorAll('#finder [data-fi]')].map(b=>b.textContent));
  check(pal.some(t=>/FAST results without a student/.test(t)),'the command palette has "FAST results without a student": '+pal.slice(0,3).join(' | '));
  await p.evaluate(()=>{ const b=[...document.querySelectorAll('#finder [data-fi]')].find(b=>/FAST results without a student/.test(b.textContent)); b.click(); }); await p.waitForTimeout(250);
  check(((await modal())||{}).h2==='FAST results without a student','…and it opens the list');
  await p.keyboard.press('Escape'); await p.waitForTimeout(150); await p.fill('#search',''); await p.keyboard.press('Escape');

  // ---- 5. a Full save carries his answers; a Board save carries none of it -----------------------------------------------
  const F=await fullSave(p); await p.keyboard.press('Escape'); await p.waitForTimeout(150);
  const fw=F.json.state.fastWho||{}; check(Object.keys(fw).includes('fl:FL000000000001') && fw['fl:FL000000000001'].nn && F.json.state.fastNot['fl:FL000000000002'] && F.json.state.fastAsk['id:777000222'],'the Full save holds his answers, the rows he said aren\'t his and the rows still waiting');
  { const q=await (await b.newContext({acceptDownloads:true})).newPage(); q.on('dialog',d=>d.accept()); await q.goto('file://'+path.resolve(APP)); await q.setInputFiles('#file',[F.file]); await q.waitForTimeout(1200);
    const back=await q.evaluate(()=>({ who:window.__tally.state.fastWho, not:window.__tally.state.fastNot, ask:window.__tally.state.fastAsk }));
    check(JSON.stringify(back.who)===JSON.stringify(F.json.state.fastWho) && JSON.stringify(back.not)===JSON.stringify(F.json.state.fastNot) && JSON.stringify(back.ask)===JSON.stringify(F.json.state.fastAsk),'…and opening it on another Tally brings them back as they were');
    await q.close(); }
  const [dl]=await Promise.all([p.waitForEvent('download'), p.evaluate(()=>window.__all.saveBoardFile())]); const bf=path.join(tmp,'board.json'); await dl.saveAs(bf); const board=fs.readFileSync(bf,'utf8');
  const leaks=['fastWho','fastNot','fastAsk','fastSeeded','FL000000000001','888000111','777000222','OLDROW','Quentin','Nobody Zed',miss].filter(x=>board.includes(x));
  check(!leaks.length,'a Board save holds none of the three lists and none of their names or IDs'+(leaks.length?': '+leaks.join(', '):''));

  // ---- 6. Hide names: no list, no names ----------------------------------------------------------------------------------
  await p.evaluate(()=>{ window.__tally.state.settings.hideNames=true; window.__tally.save(); window.__tally.render(); });
  await p.evaluate(()=>window.__tally.importFast({ students:[{ id:'555000333', name:'HIDDENROW, CARL', grade:7, tests:[{ test:'FAST', pm:'PM2', year:'2026-27', level:3, scale:240 }], info:{} }], blank:0, windows:[{ pm:'PM2', year:'2026-27' }] }, 'hidden.csv')); await p.waitForTimeout(400);
  const th=await toastText(); check(!(await modal()) && /1 not matched to a student/.test(th) && !/HIDDENROW/.test(th),'under Hide names the import opens nothing and names no one: '+th.slice(0,160));
  await p.click('#btnHome'); await p.waitForTimeout(300); const lh=(await p.textContent('#hFast')).replace(/\s+/g,' ');
  check(/FAST: 2 results are not matched to a student/.test(lh) && !/HIDDENROW|OLDROW/.test(lh),'the Overview line counts them without names: '+lh.trim());
  await p.evaluate(()=>{ const d=document.querySelector('#hAtt'); if (d) d.open=true; }); await p.click('#hFast'); await p.waitForTimeout(250); check(!(await modal()) && /hidden while names are hidden/.test(await toastText()),'…and says the list is hidden instead of opening it');
  await p.evaluate(()=>{ window.__tally.state.settings.hideNames=false; window.__tally.save(); window.__tally.render(); });
  await p.evaluate(()=>{ const d=document.querySelector('#hAtt'); if (d) d.open=true; }); await p.click('#hFast'); await p.waitForTimeout(250); const m7=await modal();
  check(m7 && m7.text.includes('HIDDENROW, CARL') && m7.text.includes('OLDROW, ANNA'),'with names showing, the list has both');
  await p.click('#fwNone'); await p.waitForTimeout(400);
  check(!(await modal()) && !(await p.$('#hFast')) && /2 results: not your students/.test(await toastText()),'"None of these are my students" answers every row at once, with Undo');
  await p.click('#fastUndo'); await p.waitForTimeout(300); check(!!(await p.$('#hFast')),'…and Undo brings them back');

  console.log('errors:',errs); check(errs.length===0,'no errors'+(errs.length?': '+errs.join(' | '):''));
  await b.close(); done();
})();
