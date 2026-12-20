# Stand-ins for each supported site's page, with the DOM and the input behaviour observed on the real sites (Nov 2026).
P='000041090004000006080000070000500000007300800002060305649802000721906000358000000'
def esc(s): return s.replace('`','')
NYT = """<!doctype html><html><head><meta charset=utf-8><style>
.su-board{display:grid;grid-template-columns:repeat(9,48px);width:432px;margin:40px}.su-cell{height:48px;border:1px solid #ccc;display:flex;align-items:center;justify-content:center;font:24px sans-serif}
.su-cell.selected{background:#fe9}.su-keyboard{margin:0 40px}</style></head><body><h1>Sudoku</h1>
<div class="su-app__board-square su-board" id=b></div>
<div class="su-keyboard"><button class="su-keyboard__mode normal normalMode">Normal</button><button class="su-keyboard__mode candidate">Candidate</button>
<span id=nums></span><button class="su-keyboard__delete" aria-label="Clear cell">Clear</button></div>
<script>
const P='%P%'; let sel=-1, cand=false; const save={size:81,id:'2026-11-08',difficulty:'easy',cells:{},manualCandidates:{},autoCandidates:{},auto:false};
[...P].forEach((ch,i)=>{save.cells[i]={id:i,answer:0,prefilled:ch!=='0',...(ch!=='0'?{value:+ch}:{})};});
const b=document.getElementById('b');
function label(i){const c=save.cells[i];const r=Math.floor(i/9)+1,col=i%9+1;return `Row ${r}, column ${col}, `+(c.value?(c.prefilled?'prefilled ':'')+c.value:'empty');}
function draw(){[...b.children].forEach((el,i)=>{const c=save.cells[i];el.setAttribute('aria-label',label(i));el.className='su-cell'+(c.prefilled?' prefilled':'')+(i===sel?' selected':'');el.textContent=c.value||'';});localStorage.setItem('xwd-sudoku-easy',JSON.stringify(save));}
for(let i=0;i<81;i++){const el=document.createElement('div');el.dataset.cell=i;el.setAttribute('role','gridcell');el.addEventListener('pointerdown',()=>{sel=i;draw();});b.appendChild(el);}
const nums=document.getElementById('nums');
for(let d=1;d<=9;d++){const x=document.createElement('button');x.className='su-keyboard__number';x.setAttribute('aria-label','Number '+d);x.textContent=d;x.addEventListener('click',()=>{if(sel<0||save.cells[sel].prefilled)return;if(cand){const m=save.manualCandidates[sel]||(save.manualCandidates[sel]={});m[d]=!m[d];}else{save.cells[sel].value=d;}draw();});nums.appendChild(x);}
document.querySelector('.su-keyboard__delete').addEventListener('click',()=>{if(sel>=0&&!save.cells[sel].prefilled){delete save.cells[sel].value;draw();}});
document.querySelector('.candidate').addEventListener('click',e=>{cand=true;e.target.classList.add('candidateMode');document.querySelector('.normal').classList.remove('normalMode');});
document.querySelector('.normal').addEventListener('click',e=>{cand=false;e.target.classList.add('normalMode');document.querySelector('.candidate').classList.remove('candidateMode');});
draw();
</script></body></html>""".replace('%P%',P)

WEBSUDOKU_TOP = """<!doctype html><html><head><meta charset=utf-8><title>Web Sudoku</title></head>
<frameset cols="*" frameborder=0><frame src="https://west.websudoku.com/?" name=main></frameset></html>"""
WEBSUDOKU_FRAME = """<!doctype html><html><head><meta charset=utf-8><style>input{width:44px;height:44px;font:22px sans-serif;text-align:center;border:1px solid #bbb} .s0{font-weight:bold;background:#eee}</style></head><body>
<form name=board><table id=puzzle_grid cellspacing=0>%ROWS%</table></form></body></html>"""
rows=''
for r in range(9):
    rows+='<tr>'
    for c in range(9):
        v=P[r*9+c]
        rows+= f'<td><input class=s0 size=2 autocomplete=off name=s{c}{r} readonly value="{v}" id="f{c}{r}"></td>' if v!='0' else f'<td><input class=d0 size=2 autocomplete=off name=g{c}{r} maxlength=1 id="f{c}{r}"></td>'
    rows+='</tr>'
WEBSUDOKU_FRAME=WEBSUDOKU_FRAME.replace('%ROWS%',rows)

SUDOKU_ONLINE = """<!doctype html><html><head><meta charset=utf-8><style>.sudotable td{width:46px;height:46px;border:1px solid #bbb;text-align:center}.sudo_field{font:22px sans-serif;outline:none}</style></head><body><h1>Sudoku Online Gratis</h1>
<table class="sudotable normal">%ROWS%</table>
<script>
function onkey(e){const el=e.target;if(el.classList.contains('no_select'))return;const k=e.keyCode;if(k>=49&&k<=57)el.textContent=String(k-48);else if(k===46||k===8)el.textContent='';}
function sudo_field_blur(i){}
</script></body></html>"""
rows=''
for r in range(9):
    rows+='<tr>'
    for c in range(9):
        i=r*9+c; v=P[i]
        cls='sudo_field sudo_input_field'+(' no_select' if v!='0' else '')
        rows+=f'<td><div id="sudo_input_{i}" data-index="{i}" data-x="{r}" data-y="{c}" class="{cls}" tabindex="{i+1}" onkeydown="onkey(event)" onblur="sudo_field_blur({i})">{v if v!="0" else ""}</div></td>'
    rows+='</tr>'
SUDOKU_ONLINE=SUDOKU_ONLINE.replace('%ROWS%',rows)

LIVESUDOKU = """<!doctype html><html><head><meta charset=utf-8><style>#playtable td{width:46px;height:46px;border:1px solid #bbb;text-align:center;font:22px sans-serif}</style></head>
<body onkeydown="return processkeySudoku(event)"><h1>Easy Sudoku</h1><table id=playtable class=width400desktop>%ROWS%</table>
<div>Pencil Marks&nbsp;<input onclick="allowmarks=this.checked?1:0" class="form-check-input" type="checkbox" id="allowmarks" checked></div>
<script>
let selectedcell=-1, allowmarks=1; function selectcell(i){selectedcell=i;}
function drawMarks(td,i,m){let h='<div class="pencilmarkscell">';for(let d=1;d<=9;d++){h+=m.has(d)?`<span id="hint${i}n${d}" class="hintnumber">${d}</span>`:`<span id="hint${i}n${d}" class="hintblank">&nbsp;</span>`;if(d%3===0&&d<9)h+='<br>';}td.innerHTML=h+'</div>';}
function processkeySudoku(e){if(selectedcell<0)return true;const i=selectedcell,td=document.getElementById('td'+i);if(td.querySelector('.fixedcell'))return true;const k=e.keyCode;
 if(k>=49&&k<=57){const d=k-48;const v=td.querySelector('.varcell');const pm=td.querySelector('.pencilmarkscell');
   if(pm){const m=new Set([...pm.querySelectorAll('.hintnumber')].map(x=>+x.textContent));m.has(d)?m.delete(d):m.add(d);drawMarks(td,i,m);}
   else if(v&&+v.textContent!==d&&allowmarks){drawMarks(td,i,new Set([+v.textContent,d]));}
   else td.innerHTML='<span class="varcell" style="color:#1F45FC;">'+d+'</span>';}
 else if(k===46||k===8){td.innerHTML='&nbsp;';}return false;}
</script></body></html>"""
rows=''
for r in range(9):
    rows+='<tr>'
    for c in range(9):
        i=r*9+c; v=P[i]
        inner=f'<span class="fixedcell" style="color:#000000;">{v}</span>' if v!='0' else '&nbsp;'
        rows+=f'<td id="td{i}" class="cellnormal" onmousedown="selectcell({i})">{inner}</td>'
    rows+='</tr>'
LIVESUDOKU=LIVESUDOKU.replace('%ROWS%',rows)

SUDOKUONLINE_IO = """<!doctype html><html><head><meta charset=utf-8><style>.grid{display:grid;grid-template-columns:repeat(9,48px);margin:30px}.cell{height:48px;border:1px solid #bbb;position:relative;font:22px sans-serif;display:flex;align-items:center;justify-content:center}
.annotations{position:absolute;inset:0;display:grid;grid-template-columns:repeat(3,1fr);font-size:10px}.annotation{visibility:hidden;display:flex}.annotation.on{visibility:visible}.cell.active{background:#def}</style></head><body><h1>Sudoku Online</h1><div class=grid id=g></div>
<div id=controls><div id=actions><div id=notes title=Notes><svg id=notes-off width=54 height=54></svg><svg id=notes-on width=54 height=54 style="display:none"></svg><p>Notes</p></div></div></div>
<script>
const P='%P%'; const g=document.getElementById('g');
for(let i=0;i<81;i++){const c=document.createElement('div');c.className='cell'+(P[i]!=='0'?' fixed':'');c.dataset.value=P[i]!=='0'?P[i]:'';c.dataset.celln=i;c.dataset.row=Math.floor(i/9);c.dataset.column=i%9;c.tabIndex=0;
 const an=document.createElement('div');an.className='annotations';for(let d=1;d<=9;d++){const a=document.createElement('div');a.className='annotation color-'+d;a.textContent=d;an.appendChild(a);}c.appendChild(an);
 const v=document.createTextNode(c.dataset.value);c.appendChild(v);
 c.addEventListener('click',()=>{document.querySelectorAll('.cell.active').forEach(x=>x.classList.remove('active'));c.classList.add('active');});
 c.addEventListener('keydown',e=>{if(c.classList.contains('fixed'))return;const k=e.keyCode;
  if(k>=49&&k<=57){if(notesMode){if(!c.dataset.value)c.querySelector('.color-'+(k-48)).classList.toggle('on');}else{c.dataset.value=String(k-48);v.textContent=c.dataset.value;c.querySelectorAll('.annotation.on').forEach(a=>a.classList.remove('on'));}}
  else if(k===8||k===46){c.dataset.value='';v.textContent='';}});
 g.appendChild(c);}
let notesMode=false;document.getElementById('notes').addEventListener('click',()=>{notesMode=!notesMode;document.getElementById('notes-on').style.display=notesMode?'block':'none';document.getElementById('notes-off').style.display=notesMode?'none':'block';});
// one note, to check the panel reads the site's own notes
document.querySelector('.cell[data-celln="0"] .annotation.color-2').classList.add('on');
</script></body></html>""".replace('%P%',P)

# classic.game (React Native Web): cells are <button aria-label="cell-r{r}c{c}">, the puzzle's digits Inter-Bold
# on a disc, typed ones Inter-SemiBold, notes in small type; keys go to the document; the pencil is
# aria-label "Notes" (its icon white when on); Erase is a side button. Easy is 6×6 (boxes 2×3).
# The setup screen shows an empty board and Start Game, and no Erase.
P6='000000206105100600000002030006000050'
CLASSIC = """<!doctype html><html><head><meta charset=utf-8><style>body{margin:0;background:#2b2a28;color:#fff;font:14px sans-serif}
#board{position:absolute;left:290px;top:100px;width:450px;height:450px;background:#d9a35f}#board button{position:absolute;border:0;padding:0;background:none}
#side{position:absolute;left:975px;top:16px;width:300px;height:620px;background:#222}[tabindex]{display:inline-block;margin:8px;padding:6px;border:1px solid #555;cursor:pointer}
#won{position:absolute;left:520px;top:250px;padding:20px;background:#333}</style></head>
<body><div id=board></div><div id=side><div id=setup><div tabindex=0 id=start>Start Game</div></div></div><div id=won hidden>Puzzle Solved!<div tabindex=0 id=next>Next difficulty</div></div>
<script>
let P, n, S, val, given, notes, ghost, sel=-1, pen=false, playing=false, cells=[];
const board=document.getElementById('board');
// a new grid: new cells; like the real site, the cells keep the last grid's digits, faded out (opacity 0), where the new grid is empty
function load(p){const old=val||[];P=p;n=Math.round(Math.sqrt(P.length));S=450/n;val=[...P].map(Number);given=val.map(Boolean);notes=val.map(()=>new Set());ghost=val.map((v,i)=>v?0:(old[i]||1+i%n));sel=-1;
 board.innerHTML='';cells=[];
 for(let i=0;i<n*n;i++){const b=document.createElement('button');b.type='button';b.setAttribute('role','button');b.tabIndex=0;b.setAttribute('aria-label','cell-r'+Math.floor(i/n)+'c'+(i%n));
  b.style.cssText=`position:absolute;left:${(i%n)*S}px;top:${Math.floor(i/n)*S}px;width:${S}px;height:${S}px`;b.addEventListener('click',()=>{if(!playing)return;if(document.documentElement.dataset.sdkhTestHidden==='1'||window.dropClicks>0){window.dropClicks=Math.max(0,(window.dropClicks||0)-1);return;}sel=i;draw();});board.appendChild(b);cells.push(b);}
 draw();}
function draw(){cells.forEach((b,i)=>{const v=playing?val[i]:0, on=i===sel?'<div style="position:absolute;inset:4px;border-radius:50%;background-color:rgb(110, 71, 21)"></div>':'';
 const faded=ghost[i]&&!v?`<div style="opacity:0;transform:scale(.6)"><div style="font-family:Inter-SemiBold;font-size:${S*.52}px">${ghost[i]}</div></div>`:'';
 if(v&&given[i]) b.innerHTML=`<div><div style="position:absolute;inset:0px">${on}<div style="font-family:Inter-Bold;font-size:${S*.52}px">${v}</div></div></div>`;
 else if(v) b.innerHTML=`<div>${on}<div style="transform:scale(1)"><div style="font-family:Inter-SemiBold;font-size:${S*.52}px">${v}</div></div></div>`;
 else if(notes[i].size) b.innerHTML=`<div>${on}${faded}<div><div>${[...notes[i]].sort().map(d=>`<div class=nt style="font-family:Inter-Medium;font-size:${S*.19}px">${d}</div>`).join('')}</div></div></div>`;
 else b.innerHTML=`<div>${on}${faded}</div>`;});
 if(playing&&!val.includes(0)){document.getElementById('won').hidden=false;}}
function side(){document.getElementById('side').innerHTML='<div aria-label=Notes tabindex=0><div><svg width=20 height=20 fill="'+(pen?'#ffffff':'#989795')+'"><path d="M1 1h18v18z"/></svg></div></div><div aria-label=Erase tabindex=0>Erase</div>';
 const nb=document.querySelector('[aria-label=Notes]');nb.addEventListener('click',()=>{pen=!pen;nb.querySelector('svg').setAttribute('fill',pen?'#ffffff':'#989795');});
 document.querySelector('[aria-label=Erase]').addEventListener('click',()=>{if(sel>=0&&!given[sel]){val[sel]=0;notes[sel].clear();draw();}});}
document.getElementById('start').addEventListener('click',()=>{playing=true;side();draw();});
document.getElementById('next').addEventListener('click',()=>{document.getElementById('won').hidden=true;load('%P%');});   // Easy (6×6) → Medium (9×9)
document.addEventListener('keydown',e=>{if(!playing||sel<0||given[sel])return;const k=e.keyCode;
 if(k>=49&&k<49+n){const d=k-48;if(pen){if(!val[sel])notes[sel].has(d)?notes[sel].delete(d):notes[sel].add(d);}else{val[sel]=d;notes[sel].clear();}draw();}
 else if(k===8||k===46){val[sel]=0;notes[sel].clear();draw();}});
// for the tests: the solution, and how many digits on the board differ from it
window.wrongDigits=()=>{const br=n===6?2:3,bc=n===6?3:3,v=[...P].map(Number);
 const ok=(i,d)=>{const r=Math.floor(i/n),c=i%n,r0=r-r%br,c0=c-c%bc;for(let k=0;k<n;k++){if(v[r*n+k]===d||v[k*n+c]===d)return false;if(v[(r0+Math.floor(k/bc))*n+c0+k%bc]===d)return false;}return true;};
 const go=()=>{const i=v.indexOf(0);if(i<0)return true;for(let d=1;d<=n;d++)if(ok(i,d)){v[i]=d;if(go())return true;v[i]=0;}return false;};go();
 return val.filter((x,i)=>x&&x!==v[i]).length;};
load(location.pathname.includes('daily')?'%P6%':'%P%');
</script></body></html>""".replace('%P6%',P6).replace('%P%',P)

PAGES = {
  'https://www.nytimes.com/puzzles/sudoku/easy': NYT,
  'https://www.websudoku.com/': WEBSUDOKU_TOP,
  'https://west.websudoku.com/?': WEBSUDOKU_FRAME,
  'https://www.sudoku-online.org/': SUDOKU_ONLINE,
  'https://www.livesudoku.com/en/sudoku/easy/': LIVESUDOKU,
  'https://www.sudokuonline.io/': SUDOKUONLINE_IO,
  'https://www.classic.game/sudoku/play/solo': CLASSIC,
  'https://www.classic.game/sudoku/play/daily': CLASSIC,   # its Easy level: 6×6
  'https://www.classic.game/sudoku/play/race': CLASSIC,    # against other players: no panel
}
