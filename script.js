const DATA = {
  web:[
    ["W1","Environnement de test en ligne et CI","Cocou","21 déc.","14",[],"Environnement de test, README pour lancer le projet, aucune clé dans les dépôts."],
    ["W2","Création de l'événement","Cocou","28 déc.","29",["W1","B2"],"Nom, date, lieu et description de l'événement."],
    ["W3","Catégories de billets","Cocou","4 janv.","29",["W2"],"Plusieurs catégories de billets avec prix en FCFA."],
    ["W4","Publication de l'événement","Cocou","11 janv.","29",["W3"],"L'organisateur publie son événement et partage le lien."],
    ["W5","Tableau de bord de l'organisateur","Cocou","11 janv.","29",["W4"],"Suivi des ventes par catégorie."],
    ["W6","Ventes espèces, invitations et pass","Cocou","25 janv.","29",["W5"],"Vente hors ligne, invitations et pass, billets en lot."]
  ],
  backend:[
    ["B1","Schéma de la base et migrations","David","21 déc.","23",[],"Schéma des événements, billets, membres et paiements."],
    ["B2","Création de compte par code et connexion","David","28 déc.","54",["B1"],"Inscription par code, connexion et accès aux billets."],
    ["B3","Isolation des données entre marchands","David","4 janv.","23",["B2"],"Chaque marchand ne voit que ses données."],
    ["B4","Accès Passerelle et Messagerie","David","4 janv.","23",["B3"],"Connexion à la Passerelle et à la Messagerie."],
    ["B5","Récupération des billets par le participant","David","11 janv.","26",["B2"],"Le participant retrouve ses billets."],
    ["B6","Paiement mobile money via Passerelle","David","11 janv.","43",["B4"],"Montants en FCFA entiers calculés côté serveur."],
    ["B7","Achat par carte","David","18 janv.","29",["B6"],"Paiement par carte, sans numéro stocké."],
    ["B8","Page d'achat et montants en FCFA","David","18 janv.","29",["B6"],"Page de paiement avec total avant validation."],
    ["B9","Billet signé et remise au participant","David","25 janv.","34",["B6","B8"],"Billet signé après confirmation du paiement."],
    ["B10","Confirmation par SMS, e-mail et WhatsApp","David","25 janv.","29",["B9"],"Confirmation sur chaque canal."]
  ],
  mobile:[
    ["M1","Maquette de l'app de scan","Gracia","21 déc.","17",[],"Écrans validés par Souhad."],
    ["M2","Connexion du staff","Gracia","28 déc.","23",["M1","B2"],"Connexion et accès à l'événement."],
    ["M3","Scan des billets en ligne","Gracia","4 janv.","34",["M2"],"Le staff scanne un billet avec connexion."],
    ["M4","Scan des billets hors ligne","Gracia","11 janv.","34",["M3"],"Le staff scanne sans connexion."],
    ["M5","Synchronisation du scan hors ligne","Gracia","18 janv.","29",["M4"],"Les scans sont envoyés dès le retour de la connexion."],
    ["M6","Gestion des entrées par catégorie","Gracia","25 janv.","17",["M5","W3"],"Contrôle selon la catégorie."],
    ["M7","Bêta avec au moins 10 testeurs","Gracia","25 janv.","3",["M6"],"Bêta avec 10 testeurs."]
  ],
  commune:[
    ["C1","Onboarding : tranche verticale de bout en bout","Responsable","21 déc.","29",[],"Un parcours complet de bout en bout."],
    ["C2","Mise en ligne de la V1 et vérification finale","Responsable","8 févr.","27",["B10","W6","M7"],"Vérification complète avec Darryl et Germain."]
  ]
};

const KEY_DONE="les-affutes-done-v1";
const KEY_PROOFS="les-affutes-proofs-v1";
let done=readJSON(KEY_DONE,{});
let authClient=null;
let currentUser=null;

function readJSON(key,fallback){try{return JSON.parse(localStorage.getItem(key)||JSON.stringify(fallback));}catch{return fallback;}}
function writeJSON(key,value){localStorage.setItem(key,JSON.stringify(value));}
function esc(value){return String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}

function normalizeTasks(key){
  return DATA[key].map(t=>({code:t[0],title:t[1],who:t[2],due:t[3],pts:+t[4],wait:t[5],desc:t[6]}));
}
function branchName(t){
  return `${t.code}-${t.title.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/(^-|-$)/g,"")}`;
}
function card(t,index){
  const complete=!!done[t.code];
  const open=t.wait.every(code=>done[code]);
  const wait=t.wait.length?`<div class="wait">En attente de : ${t.wait.map(esc).join(", ")}</div>`:"";
  const auth=currentUser;
  let action;
  if(complete) action=`<span class="status ok">Terminée</span><button type="button" class="secondary" data-code="${t.code}">Annuler</button>`;
  else if(open) action=`<span class="status">À faire</span><button type="button" data-code="${t.code}">Marquer terminée</button>`;
  else action=`<span class="status">Bloquée</span><button type="button" disabled>Marquer terminée</button>`;
  const proofBlock=open && auth?`<div class="preuves"><b>Ajouter une preuve</b><br><input class="proof-upload" type="file" accept="image/*,.pdf" data-proof="${t.code}"></div>`:"";
  return `<article class="card ${complete?"done":(!open?"locked":"")}" id="${t.code}">
    <div class="num">${index+1}</div><div class="body">
      <h4><span class="tid">${t.code}</span>${esc(t.title)}<span class="pts">${t.pts} pts</span></h4>
      <div class="meta">${esc(t.who)} · échéance ${esc(t.due)}</div><p>${esc(t.desc)}</p>${wait}
      <div class="preuves"><b>Livraison</b> · branche <code>${esc(branchName(t))}</code></div>${proofBlock}
      <div class="actions">${action}</div>
    </div></article>`;
}
function renderGroup(key){
  const tasks=normalizeTasks(key);
  const box=document.getElementById(`list-${key}`);
  if(!box)return;
  box.innerHTML=tasks.map(card).join("");
  const count=tasks.filter(t=>done[t.code]).length;
  const points=tasks.filter(t=>done[t.code]).reduce((sum,t)=>sum+t.pts,0);
  const total=tasks.reduce((sum,t)=>sum+t.pts,0);
  document.getElementById(`cnt-${key}`).textContent=`${count}/${tasks.length} tâches · ${points}/${total} pts`;
}
function render(){
  ["web","backend","mobile","commune"].forEach(renderGroup);
  const all=[...normalizeTasks("web"),...normalizeTasks("backend"),...normalizeTasks("mobile"),...normalizeTasks("commune")];
  const count=all.filter(t=>done[t.code]).length;
  const label=document.getElementById("progress-label");
  if(label)label.textContent=`${count} sur ${all.length} tâches terminées.`;
  const auth=currentUser;
  const authLink=document.getElementById("auth-link");
  const historyLink=document.getElementById("history-link");
  const leaderboardLink=document.getElementById("leaderboard-link");
  const adminUsersLink=document.getElementById("admin-users-link");
  const userLabel=document.getElementById("user-label");
  const logout=document.getElementById("logout-button");
  if(auth){
    if(authLink)authLink.hidden=true;
    if(historyLink)historyLink.hidden=auth.role!=="admin";
    if(adminUsersLink)adminUsersLink.hidden=auth.role!=="admin";
    if(leaderboardLink)leaderboardLink.hidden=false;
    if(userLabel){userLabel.hidden=false;userLabel.textContent=`${auth.display_name} · ${auth.role==="admin"?"Administrateur":auth.team}`;}
    if(logout)logout.hidden=false;
  }
}

document.addEventListener("click",async e=>{
  const button=e.target.closest("button[data-code]");
  if(button){
    const code=button.dataset.code;
    if(done[code])delete done[code];else done[code]=true;
    writeJSON(KEY_DONE,done);render();
  }
  if(e.target.id==="logout-button"&&authClient){
    const {error}=await authClient.auth.signOut();
    if(error){alert("La déconnexion a échoué.");return;}
    location.href="/login/";
  }
});
document.addEventListener("change",e=>{
  if(!e.target.matches("input[type=file][data-proof]"))return;
  const file=e.target.files[0];
  if(!file)return;
  const auth=currentUser;
  if(!auth){alert("Connecte-toi avant d'envoyer une preuve.");return;}
  if(file.size>3*1024*1024){alert("Fichier limité à 3 Mo.");e.target.value="";return;}
  const reader=new FileReader();
  reader.onload=()=>{
    const proofs=readJSON(KEY_PROOFS,[]);
    proofs.push({id:crypto.randomUUID(),code:e.target.dataset.proof,name:auth.display_name,team:auth.team,fileName:file.name,mime:file.type,data:reader.result,status:"pending",createdAt:new Date().toISOString()});
    writeJSON(KEY_PROOFS,proofs);
    alert("Preuve enregistrée dans l'historique.");
  };
  reader.readAsDataURL(file);
});

const menu=document.getElementById("menu-toggle");
const sidebar=document.getElementById("site-sidebar");
const backdrop=document.getElementById("sidebar-backdrop");
const closeButton=document.getElementById("sidebar-close");
function openMenu(){sidebar?.classList.add("is-open");sidebar?.setAttribute("aria-hidden","false");menu?.setAttribute("aria-expanded","true");if(backdrop)backdrop.hidden=false;document.body.classList.add("sidebar-open");}
function closeMenu(){sidebar?.classList.remove("is-open");sidebar?.setAttribute("aria-hidden","true");menu?.setAttribute("aria-expanded","false");if(backdrop)backdrop.hidden=true;document.body.classList.remove("sidebar-open");}
menu?.addEventListener("click",openMenu);closeButton?.addEventListener("click",closeMenu);backdrop?.addEventListener("click",closeMenu);
document.addEventListener("keydown",e=>{if(e.key==="Escape")closeMenu();});
sidebar?.querySelectorAll("a").forEach(link=>link.addEventListener("click",closeMenu));

async function initialize() {
  const accountState=document.getElementById("account-state");
  try {
    authClient=await createAffutesClient();
    const {data:{session},error:sessionError}=await authClient.auth.getSession();
    if(sessionError)throw sessionError;
    if(!session){location.replace("/login/");return;}
    const {data:profile,error:profileError}=await authClient.from("profiles")
      .select("id, username, display_name, team, role, active")
      .eq("id",session.user.id)
      .single();
    if(profileError)throw profileError;
    if(!profile.active){
      await authClient.auth.signOut();
      location.replace("/login/");
      return;
    }
    currentUser=profile;
    accountState.textContent=profile.role==="admin"
      ? `Session administrateur active pour ${profile.display_name}.`
      : `Session active · équipe ${profile.team}.`;
    render();
  } catch(error) {
    accountState.textContent=error.message||"Impossible de vérifier la session.";
    document.getElementById("auth-link").hidden=false;
  }
}
initialize();
