(()=>{
const app=()=>document.querySelector('#app');
if(!window.FIREBASE_CONFIG){app().textContent='Setup incomplete: add your Firebase settings to config.js (see SETUP.txt).';window.claude={use:()=>new Promise(()=>{})};return}
firebase.initializeApp(FIREBASE_CONFIG);
const auth=firebase.auth(),fs=firebase.firestore();
fs.enablePersistence({synchronizeTabs:true}).catch(()=>{});
// offline: a write is saved on the device at once; do not wait for the server
const soon=p=>Promise.race([p,new Promise(r=>setTimeout(r,800))]);
const doc=d=>({get:()=>d.get(),set:o=>soon(d.set(o)),delete:()=>soon(d.delete())});
const db={doc:p=>doc(fs.doc(p)),collection:p=>{const c=fs.collection(p);return{doc:i=>doc(i?c.doc(i):c.doc()),onSnapshot:(a,b)=>c.onSnapshot(a,b)}}};
const signedIn=new Promise(done=>auth.onAuthStateChanged(u=>{
 if(u)return done(u);
 app().innerHTML='<div class="box"><h1>Sign in</h1><label>Email<input id="em" type="email"></label><label>Password<input id="pw" type="password"></label><div class="row"><button class="p" id="in">Sign in</button><button id="up">Create account</button><button id="fg">Forgot password</button></div><p id="am"></p></div>';
 const g=i=>document.getElementById(i),run=(f,ok)=>f().then(()=>ok&&(g('am').textContent=ok)).catch(e=>g('am').textContent=e.message);
 g('in').onclick=()=>run(()=>auth.signInWithEmailAndPassword(g('em').value,g('pw').value));
 g('up').onclick=()=>run(()=>auth.createUserWithEmailAndPassword(g('em').value,g('pw').value));
 g('fg').onclick=()=>run(()=>auth.sendPasswordResetEmail(g('em').value),'Check your email for the reset link.');
}));
const slips=()=>fs.collection('data/users/'+auth.currentUser.uid+'/files/slip');
window.slipUrl=async id=>(await slips().doc(id).get()).data().d;
window.slipPut=(id,d)=>soon(slips().doc(id).set({d}));
const assets={upload:async f=>{const b=await createImageBitmap(f),k=Math.min(1,1400/Math.max(b.width,b.height)),c=document.createElement('canvas');c.width=b.width*k;c.height=b.height*k;c.getContext('2d').drawImage(b,0,0,c.width,c.height);const r=slips().doc();await soon(r.set({d:c.toDataURL('image/jpeg',.6)}));return{id:r.id}},delete:i=>soon(slips().doc(i).delete())};
let worker;const ocr=()=>worker||(worker=Tesseract.createWorker('eng').catch(e=>{worker=null;throw e}));
setTimeout(()=>{try{ocr().catch(()=>{})}catch(e){}},6000);
const sample={json:async(_,{images})=>read(images[0])};
// grey and enlarged images read much better, especially coloured text
async function gray(f){const b=await createImageBitmap(f),k=Math.min(2,2200/b.width,3600/b.height),c=document.createElement('canvas');c.width=b.width*k;c.height=b.height*k;const g=c.getContext('2d');g.drawImage(b,0,0,c.width,c.height);const i=g.getImageData(0,0,c.width,c.height),d=i.data;for(let n=0;n<d.length;n+=4)d[n]=d[n+1]=d[n+2]=.299*d[n]+.587*d[n+1]+.114*d[n+2];g.putImageData(i,0,0);return c}
// two readings: grey first, then the original to fill anything still missing
async function read(f){const w=await ocr(),a=parse((await w.recognize(await gray(f))).data);if(Object.values(a).every(v=>v!=='')&&!a.date.endsWith('00:00'))return a;const b=parse((await w.recognize(f)).data);for(const k in a)if(a[k]===''||(k=='date'&&a[k].endsWith('00:00')&&b[k]))a[k]=b[k];return a}
function parse(data){
 // rebuild visual rows from word positions, so a label and its value stay together
 const rows=[];
 for(const w of data.words.map(w=>({t:w.text,...w.bbox})).sort((a,b)=>(a.y0+a.y1)-(b.y0+b.y1))){
  const c=(w.y0+w.y1)/2,r=rows.find(r=>Math.abs(r.c-c)<Math.min(w.y1-w.y0,r.h)*.6);
  r?r.w.push(w):rows.push({c,h:w.y1-w.y0,w:[w]});
 }
 const L=rows.map(r=>r.w.sort((a,b)=>a.x0-b.x0).map(w=>w.t).join(' ').trim()).filter(x=>/[A-Za-z0-9]{2}/.test(x)),t=L.join('\n');
 const name=s=>{const m=(s||'').match(/(?:^|\s)([A-Z][A-Za-z'.]+(?:\s+[A-Z][A-Za-z'.]+)*)\W*$/);return m&&!/\b(From|To|Account|Title|Amount|Bank|Raast|IBAN|Transaction|Status|Details|Currency|Category|Name|Receiver|Sender)\b/i.test(m[1])&&m[1].length>2?m[1]:''};
 const after=re=>{for(let i=0;i<L.length;i++){const m=L[i].match(re);if(!m)continue;const n=name(L[i].slice(m.index+m[0].length))||name(L[i+1])||name(L[i-1]);if(n)return n}return''};
 let sTitle='',rTitle='';
 const two=rows.findIndex(r=>/^From\s+To$/i.test(r.w.map(w=>w.t).join(' ')));
 if(two>=0)for(let i=two+1;i<rows.length;i++){
  const w=rows[i].w.filter(x=>/^[A-Z][A-Za-z.']+$/.test(x.t)&&x.t!=='MA');
  if(w.length<2)continue;
  let k=1;for(let n=2;n<w.length;n++)if(w[n].x0-w[n-1].x1>w[k].x0-w[k-1].x1)k=n;
  sTitle=w.slice(0,k).map(x=>x.t).join(' ');rTitle=w.slice(k).map(x=>x.t).join(' ');break;
 }
 sTitle=sTitle||after(/^\W*(?:\S{1,4}\s+){0,2}(From( Account)?|Sender( Name)?|Source Account)\b\s*:?/i);
 rTitle=rTitle||after(/\b(Receiver Name|Account Title|Beneficiary( Name)?)\b\s*:?/i)||after(/^\W*(?:\S{1,4}\s+){0,2}(To( Account)?|Transferred To|Sent To)\b\s*:?/i);
 rTitle=rTitle||after(/^(?!.*From).*Account\s*:/i);
 if(rTitle===sTitle)rTitle='';
 const M='jan feb mar apr may jun jul aug sep oct nov dec'.split(' '),p=n=>String(n).padStart(2,'0');
 let y,m,d,x,date='';
 if(x=t.match(/(\d{1,2})[\s\-\/]([A-Za-z]{3})[a-z]*[\s\-\/,]+(\d{4})/)){d=x[1];m=M.indexOf(x[2].toLowerCase())+1;y=x[3]}
 else if(x=t.match(/([A-Za-z]{3})[a-z]*\s(\d{1,2}),?\s(\d{4})/)){m=M.indexOf(x[1].toLowerCase())+1;d=x[2];y=x[3]}
 else if(x=t.match(/(\d{1,2})[\-\/](\d{1,2})[\-\/](\d{4})/)){d=x[1];m=x[2];y=x[3]}
 const h=t.match(/(\d{1,2}):(\d{2})(?::\d{2})?\s*([AP]M)?/i);
 if(y&&m>0){let H=h?+h[1]:0;if(h&&h[3])H=H%12+(/p/i.test(h[3])?12:0);date=`${y}-${p(m)}-${p(d)}T${p(H)}:${h?h[2]:'00'}`}
 const a=(t.match(/(?:PKR|Rs\.?)[ \t]*([\d,]*\d(?:\.\d{1,2})?)/i)||t.match(/Amount[^\d\n]*([\d,]*\d(?:\.\d{1,2})?)/i)||[])[1];
 const txid=(t.match(/(?:Transaction\s*ID|Reference\s*(?:Number|No\.?|ID)(?:\s*\(STAN\))?|STAN|TID|Trx\s*ID)\s*[#:.\-]*\s*([A-Z0-9]*\d[A-Z0-9]{3,})/i)||[])[1]||'';
 return{date,amount:a?Number(a.replace(/,/g,'')):'',sTitle,rTitle,txid};
}
const dl={save:async({filename,data})=>{const a=document.createElement('a');a.href=URL.createObjectURL(data instanceof Blob?data:new Blob([data]));a.download=filename;a.click()}};
window.claude={use:async n=>n=='user'?{id:async()=>(await signedIn).uid}:{db,sample,downloads:dl,assets}[n]};
window.signOutApp=()=>auth.signOut().then(()=>location.reload());
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
})();
