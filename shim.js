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
const assets={upload:async f=>{const b=await createImageBitmap(f),k=Math.min(1,1400/Math.max(b.width,b.height)),c=document.createElement('canvas');c.width=b.width*k;c.height=b.height*k;c.getContext('2d').drawImage(b,0,0,c.width,c.height);const r=slips().doc();await soon(r.set({d:c.toDataURL('image/jpeg',.6)}));return{id:r.id}},delete:i=>soon(slips().doc(i).delete())};
let worker;const ocr=()=>worker||(worker=Tesseract.createWorker('eng').catch(e=>{worker=null;throw e}));
ocr().catch(()=>{});
const sample={json:async(_,{images})=>parse((await(await ocr()).recognize(images[0])).data.text)};
function parse(t){
 const L=t.split('\n').map(x=>x.trim()).filter(Boolean),find=re=>(t.match(re)||[])[1]||'';
 const after=re=>{const i=L.findIndex(x=>re.test(x));if(i<0)return'';return L[i].replace(re,'').replace(/^[\s:\-]+/,'')||L[i+1]||''};
 const M='jan feb mar apr may jun jul aug sep oct nov dec'.split(' '),p=n=>String(n).padStart(2,'0');
 let y,m,d,x;
 if(x=t.match(/(\d{1,2})[\s\-\/]([A-Za-z]{3})[a-z]*[\s\-\/,]+(\d{4})/)){d=x[1];m=M.indexOf(x[2].toLowerCase())+1;y=x[3]}
 else if(x=t.match(/([A-Za-z]{3})[a-z]*\s(\d{1,2}),?\s(\d{4})/)){m=M.indexOf(x[1].toLowerCase())+1;d=x[2];y=x[3]}
 else if(x=t.match(/(\d{1,2})[\-\/](\d{1,2})[\-\/](\d{4})/)){d=x[1];m=x[2];y=x[3]}
 const h=t.match(/(\d{1,2}):(\d{2})(?::\d{2})?\s*([AP]M)?/i);let date='';
 if(y&&m>0&&h){let H=+h[1];if(h[3])H=H%12+(/p/i.test(h[3])?12:0);date=`${y}-${p(m)}-${p(d)}T${p(H)}:${h[2]}`}
 const a=find(/(?:amount|rs\.?|pkr)[^\d\n]{0,12}\n?\s*(?:rs\.?|pkr)?\s*([\d,]+(?:\.\d{1,2})?)/i);
 return{date,amount:a?Number(a.replace(/,/g,'')):'',sTitle:after(/^(from( account)?|sender( name)?|source account|transferred from)\b/i),rTitle:after(/^(to( account)?|beneficiary( name)?|receiver( name)?|transferred to|sent to)\b/i),txid:find(/(?:transaction|reference|trx|txn|tid|ref)\.?\s*(?:id|no\.?|number|#)?\s*[:#\-]?\s*([A-Z0-9]*\d[A-Z0-9]{4,})/i)};
}
const dl={save:async({filename,data})=>{const a=document.createElement('a');a.href=URL.createObjectURL(data instanceof Blob?data:new Blob([data]));a.download=filename;a.click()}};
window.claude={use:async n=>n=='user'?{id:async()=>(await signedIn).uid}:{db,sample,dl,assets}[n]};
window.signOutApp=()=>auth.signOut().then(()=>location.reload());
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
})();
