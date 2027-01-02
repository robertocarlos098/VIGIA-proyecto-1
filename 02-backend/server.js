// VIGIA Mobile - servidor Render + Supabase (sin dependencias)
const http=require("http"),fs=require("fs"),path=require("path"),crypto=require("crypto");
const PORT=process.env.PORT||3000;
const SB=(process.env.SUPABASE_URL||"").replace(/\/$/,"");
const KEY=process.env.SUPABASE_SERVICE_ROLE_KEY||process.env.SUPABASE_SECRET_KEY||"";
const SECRET=process.env.VIGIA_SECRET||KEY||"vigia-dev-secret";
const GOOGLE_ID=process.env.GOOGLE_CLIENT_ID||"";
const GOOGLE_SECRET=process.env.GOOGLE_CLIENT_SECRET||"";
const GOOGLE_REDIRECT=process.env.GOOGLE_REDIRECT_URI||"https://vigia-proyecto-1.onrender.com/auth/google/callback";
const ADMIN_EMAILS=new Set(String(process.env.VIGIA_ADMIN_EMAILS||process.env.ADMIN_EMAILS||"").split(",").map(x=>x.trim().toLowerCase()).filter(Boolean));
const MIME={".html":"text/html; charset=utf-8",".js":"text/javascript",".json":"application/json",".png":"image/png",".css":"text/css"};
async function sb(tabla,metodo,query,cuerpo){
  if(!SB||!KEY)throw new Error("Supabase no configurado: faltan SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY");
  const r=await fetch(`${SB}/rest/v1/${tabla}${query||""}`,{method:metodo,headers:{apikey:KEY,authorization:"Bearer "+KEY,"content-type":"application/json",prefer:"return=representation"},body:cuerpo?JSON.stringify(cuerpo):undefined});
  const d=await r.json().catch(()=>null);
  if(!r.ok)throw new Error((d&&d.message)||("Supabase HTTP "+r.status));
  return d;
}
let cacheMensajesAdmin={t:0,datos:[]};
async function mensajesDelAdmin(){
  if(Date.now()-cacheMensajesAdmin.t<15000)return cacheMensajesAdmin.datos;
  try{
    const ctrl=new AbortController();const reloj=setTimeout(()=>ctrl.abort(),8000);
    const r=await fetch("https://vigia-sio1.onrender.com/api/mensajes",{headers:{accept:"application/json"},signal:ctrl.signal});
    clearTimeout(reloj);
    const j=await r.json().catch(()=>null);
    const lista=(j&&Array.isArray(j.mensajes))?j.mensajes:[];
    cacheMensajesAdmin={t:Date.now(),datos:lista.map(m=>({id:String(m.id),value:{...m,destinatario:destinoGeneral(m.destinatario||m.destino)?"todos":(m.destinatario||m.destino),texto:m.texto||m.mensaje||""}}))};
  }catch(e){cacheMensajesAdmin.t=Date.now()}
  return cacheMensajesAdmin.datos;
}
const hash=(sal,clave)=>crypto.scryptSync(clave,sal,64).toString("hex");
const firmar=(u)=>{const p=Buffer.from(JSON.stringify({id:u.id,correo:u.correo,rol:u.rol,exp:Date.now()+30*864e5})).toString("base64url");
  return p+"."+crypto.createHmac("sha256",SECRET).update(p).digest("base64url")};
function sesion(req){try{const t=(req.headers.authorization||"").replace("Bearer ","");const[p,f]=t.split(".");
  if(crypto.createHmac("sha256",SECRET).update(p).digest("base64url")!==f)return null;
  const u=JSON.parse(Buffer.from(p,"base64url").toString());return u.exp>Date.now()?u:null}catch{return null}}
const esAdmin=(u)=>!!u&&(u.rol==="admin"||u.rol==="Administrador");
const destinoGeneral=(d)=>{d=String(d||"todos").toLowerCase().trim();return d===""||d==="todos"||d.includes("todos")||["clientes","cliente","ingenieros","ingeniero","usuarios","usuario","movil","móvil","app","app movil","app móvil"].includes(d)};
async function idsMismoCorreo(yo){const ids=new Set([String(yo.id)]);try{const filas=await sb("vigia_users","GET",`?correo=eq.${encodeURIComponent(String(yo.correo||"").toLowerCase())}&select=id`);(filas||[]).forEach(u=>ids.add(String(u.id)))}catch(e){}return[...ids]}
const rolVisible=(r)=>(r==="admin"||r==="Administrador")?"Administrador":"Ingeniero";
const pub=(u)=>({id:u.id,correo:u.correo,nombre:u.nombre||"",rol:rolVisible(u.rol),plan:(!u.plan||u.plan==="Gratis")?"Básico":u.plan,token:firmar(u)});

function origenSeguro(valor){
  try{
    const u=new URL(String(valor||""));
    const permitido=u.protocol==="https:"&&(
      u.hostname.endsWith(".pages.dev")||
      u.hostname.endsWith(".onrender.com")||
      (process.env.APP_ORIGIN&&u.origin===new URL(process.env.APP_ORIGIN).origin)
    );
    return permitido?u.origin:"";
  }catch{return ""}
}
function origenApp(req){
  return origenSeguro(req.headers["x-vigia-app-origin"])||
    origenSeguro(req.headers.referer)||
    origenSeguro(process.env.APP_ORIGIN)||
    "https://vigia-proyecto-1.onrender.com";
}
function firmarEstado(datos){
  const p=Buffer.from(JSON.stringify(datos)).toString("base64url");
  return p+"."+crypto.createHmac("sha256",SECRET).update(p).digest("base64url");
}
function verificarEstado(estado){
  try{
    const[p,f]=String(estado||"").split(".");
    const esperado=crypto.createHmac("sha256",SECRET).update(p).digest("base64url");
    if(!p||!f||f.length!==esperado.length||!crypto.timingSafeEqual(Buffer.from(f),Buffer.from(esperado)))return null;
    const datos=JSON.parse(Buffer.from(p,"base64url").toString());
    return datos.exp>Date.now()&&origenSeguro(datos.origin)?datos:null;
  }catch{return null}
}
function redirigir(res,destino){
  res.writeHead(302,{location:destino,"cache-control":"no-store"});
  res.end();
}
function googleInicio(req,res){
  if(!GOOGLE_ID||!GOOGLE_SECRET){
    res.writeHead(503,{"content-type":"text/html; charset=utf-8"});
    return res.end("<h1>Google todavia no esta conectado</h1><p>Faltan GOOGLE_CLIENT_ID o GOOGLE_CLIENT_SECRET en Render.</p>");
  }
  const estado=firmarEstado({origin:origenApp(req),exp:Date.now()+10*60*1000,nonce:crypto.randomBytes(12).toString("hex")});
  const q=new URLSearchParams({
    client_id:GOOGLE_ID,
    redirect_uri:GOOGLE_REDIRECT,
    response_type:"code",
    scope:"openid email profile",
    state:estado,
    prompt:"select_account"
  });
  return redirigir(res,"https://accounts.google.com/o/oauth2/v2/auth?"+q.toString());
}
async function usuarioGoogle(perfil){
  const correo=String(perfil.email||"").trim().toLowerCase();
  if(!correo||!(perfil.email_verified===true||perfil.email_verified==="true")){
    throw new Error("Google no confirmo un correo verificado.");
  }
  const filas=await sb("vigia_users","GET",`?correo=eq.${encodeURIComponent(correo)}&select=*`);
  if(filas.length){
    const u=filas[0];
    const cambios={};
    if(!u.nombre&&perfil.name)cambios.nombre=perfil.name;
    if(ADMIN_EMAILS.has(correo)&&u.rol!=="admin")cambios.rol="admin";
    if(Object.keys(cambios).length){
      await sb("vigia_users","PATCH",`?id=eq.${encodeURIComponent(u.id)}`,cambios);
      Object.assign(u,cambios);
    }
    return u;
  }
  const sal=crypto.randomBytes(16).toString("hex");
  const total=await sb("vigia_users","GET","?select=id");
  const nuevo={
    id:crypto.randomUUID(),
    correo,
    nombre:perfil.name||"",
    rol:total.length&&!ADMIN_EMAILS.has(correo)?"usuario":"admin",
    plan:"Gratis",
    sal,
    clave_hash:hash(sal,crypto.randomBytes(32).toString("hex"))
  };
  await sb("vigia_users","POST","",nuevo);
  return nuevo;
}
async function googleCallback(req,res,url){
  const estado=verificarEstado(url.searchParams.get("state"));
  const origin=estado?.origin||"https://vigia-proyecto-1.onrender.com";
  try{
    if(!estado)throw new Error("La sesion de Google vencio. Vuelve a intentarlo.");
    if(url.searchParams.get("error"))throw new Error("Google cancelo el acceso.");
    const code=url.searchParams.get("code");
    if(!code)throw new Error("Google no envio el codigo de acceso.");
    const tokenRes=await fetch("https://oauth2.googleapis.com/token",{
      method:"POST",
      headers:{"content-type":"application/x-www-form-urlencoded"},
      body:new URLSearchParams({
        code,
        client_id:GOOGLE_ID,
        client_secret:GOOGLE_SECRET,
        redirect_uri:GOOGLE_REDIRECT,
        grant_type:"authorization_code"
      })
    });
    const token=await tokenRes.json().catch(()=>({}));
    if(!tokenRes.ok||!token.access_token)throw new Error(token.error_description||token.error||"Google rechazo el codigo de acceso.");
    const perfilRes=await fetch("https://openidconnect.googleapis.com/v1/userinfo",{
      headers:{authorization:"Bearer "+token.access_token}
    });
    const perfil=await perfilRes.json().catch(()=>({}));
    if(!perfilRes.ok)throw new Error("No se pudo leer tu cuenta de Google.");
    const usuario=await usuarioGoogle(perfil);
    const sesionPublica=pub(usuario);
    const tokenSesion=sesionPublica.token;
    delete sesionPublica.token;
    const hashParams=new URLSearchParams({
      vigia_token:tokenSesion,
      vigia_sesion:JSON.stringify(sesionPublica)
    });
    return redirigir(res,origin+"/#"+hashParams.toString());
  }catch(e){
    res.writeHead(400,{"content-type":"text/html; charset=utf-8"});
    return res.end(`<h1>No se pudo entrar con Google</h1><p>${String(e.message||e).replace(/[<>&]/g,"")}</p><p><a href="${origin}/">Volver a VIGIA</a></p>`);
  }
}

// --- Push real (Web Push sin dependencias): aviso de admin con la app cerrada
const VAPID_PUB=process.env.VAPID_PUBLIC_KEY||"";
const VAPID_PRIV=process.env.VAPID_PRIVATE_KEY||"";
const VAPID_SUB=process.env.VAPID_SUBJECT||"mailto:admin@vigia.app";
const b64u=(b)=>Buffer.from(b).toString("base64url");
function vapidJWT(audiencia){
  const cab=b64u(JSON.stringify({typ:"JWT",alg:"ES256"}));
  const cue=b64u(JSON.stringify({aud:audiencia,exp:Math.floor(Date.now()/1000)+12*3600,sub:VAPID_SUB}));
  const pub=Buffer.from(VAPID_PUB,"base64url");
  const llave=crypto.createPrivateKey({key:{kty:"EC",crv:"P-256",
    x:b64u(pub.subarray(1,33)),y:b64u(pub.subarray(33,65)),d:VAPID_PRIV},format:"jwk"});
  const firma=crypto.sign("sha256",Buffer.from(cab+"."+cue),{key:llave,dsaEncoding:"ieee-p1363"});
  return cab+"."+cue+"."+b64u(firma);
}
function cifrarPush(sub,datos){
  const uaPub=Buffer.from(sub.keys.p256dh,"base64url");
  const auth=Buffer.from(sub.keys.auth,"base64url");
  const ecdh=crypto.createECDH("prime256v1"); ecdh.generateKeys();
  const asPub=ecdh.getPublicKey(); const secreto=ecdh.computeSecret(uaPub);
  const hkdf=(sal,ikm,info,len)=>crypto.hkdfSync("sha256",ikm,sal,info,len);
  const ikm=Buffer.from(hkdf(auth,secreto,Buffer.concat([Buffer.from("WebPush: info\0"),uaPub,asPub]),32));
  const sal=crypto.randomBytes(16);
  const cek=Buffer.from(hkdf(sal,ikm,Buffer.from("Content-Encoding: aes128gcm\0"),16));
  const nonce=Buffer.from(hkdf(sal,ikm,Buffer.from("Content-Encoding: nonce\0"),12));
  const claro=Buffer.concat([Buffer.from(JSON.stringify(datos)),Buffer.from([2])]);
  const cif=crypto.createCipheriv("aes-128-gcm",cek,nonce);
  const cuerpo=Buffer.concat([cif.update(claro),cif.final(),cif.getAuthTag()]);
  const cab=Buffer.alloc(21); sal.copy(cab,0); cab.writeUInt32BE(4096,16); cab[20]=asPub.length;
  return Buffer.concat([cab,asPub,cuerpo]);
}
async function enviarPushAdmin(aviso){
  if(!VAPID_PUB||!VAPID_PRIV)return;
  try{
    const filas=await sb("vigia_records","GET","?collection=eq.push&select=id,data");
    for(const f of filas){
      const d=f.data||{}; const sub=d.subscription;
      if(!sub||!sub.endpoint||!sub.keys)continue;
      const destino=aviso.destino||"todos";
      if(destino!=="todos"&&destino!==f.id&&String(destino).toLowerCase()!==String(d.correo||"").toLowerCase()&&destino!==d.usuarioId)continue;
      try{
        const r=await fetch(sub.endpoint,{method:"POST",headers:{
          "content-type":"application/octet-stream","content-encoding":"aes128gcm",
          ttl:"86400",urgency:"high",
          authorization:"vapid t="+vapidJWT(new URL(sub.endpoint).origin)+", k="+VAPID_PUB},
          body:cifrarPush(sub,{titulo:aviso.titulo||"VIGIA",mensaje:aviso.mensaje||aviso.texto||"",url:"./",tag:"vigia-"+(aviso.id||"aviso")})});
        if(r.status===404||r.status===410)
          await sb("vigia_records","DELETE",`?collection=eq.push&id=eq.${encodeURIComponent(f.id)}`);
      }catch(e){console.error("push",e.message)}
    }
  }catch(e){console.error("push admin",e.message)}
}

async function espejoDocumento(v,ownerId,correo,origen){
  try{
    if(!v||!v.id)return;
    let proyectoId=v.projectId||"";
    if(!proyectoId&&(v.project||v.obra)){
      const filas=await sb("vigia_records","GET",`?collection=eq.projects&owner_id=eq.${encodeURIComponent(ownerId)}&select=id,data`).catch(()=>[]);
      const f=(filas||[]).find(x=>x.data&&x.data.name===(v.project||v.obra));
      if(f)proyectoId=f.id;
    }
    const tipo=String(v.tipo||v.type||"").toUpperCase();
    let type=tipo.includes("FOTO")?"Foto":(tipo.includes("NO CONFORMIDAD")||tipo.includes("INCIDENCIA"))?"Incidencia":"Bitácora";
    if(origen==="noconformidades")type="Incidencia";
    if(origen==="inventario"){const reg=String(v.registro||"").toLowerCase();type=reg.includes("herramienta")?"Herramienta":reg.includes("equipo")?"Equipo":"Almacén";}
    if(origen==="gpspin"){await sb("vigia_records","POST","?on_conflict=collection,id",{collection:"nexgile_gps",id:v.id,owner_id:ownerId,data:{...v,ownerId}});return;}
    await sb("vigia_records","POST","?on_conflict=collection,id",{collection:"nexgile_documents",id:v.id,owner_id:ownerId,data:{...v,name:v.title||v.name||"Entrada de bitácora",type,status:v.estado||v.status||"",project:proyectoId||v.project||"",projectName:v.project||"",date:v.fecha||v.date||new Date().toISOString(),ownerId,ownerCorreo:String(correo||"").toLowerCase()}});
  }catch(e){}
}
async function accion(req,action,args){
  const yo=sesion(req);
  if(action==="auth.register"||action==="auth.login"){
    const correo=String(args.correo||"").trim().toLowerCase(),clave=String(args.clave||"");
    if(!correo||!clave)throw new Error("Escribe tu correo y tu contraseña.");
    const filas=await sb("vigia_users","GET",`?correo=eq.${encodeURIComponent(correo)}&select=*`);
    if(action==="auth.register"){
      if(filas.length)throw new Error("Ese correo ya tiene cuenta. Inicia sesión.");
      const sal=crypto.randomBytes(16).toString("hex");
      const total=await sb("vigia_users","GET","?select=id");
      const nuevo={id:crypto.randomUUID(),correo,nombre:args.nombre||"",rol:total.length?"usuario":"admin",plan:"Gratis",sal,clave_hash:hash(sal,clave)};
      await sb("vigia_users","POST","",nuevo);
      try{await sb("vigia_records","POST","?on_conflict=collection,id",{collection:"cuentas",id:nuevo.id,owner_id:nuevo.id,data:{bloqueado:false,vence:new Date(Date.now()+30*864e5).toISOString(),prueba:true}})}catch(e){}
      return pub(nuevo);
    }
    const u=filas[0];
    if(!u||hash(u.sal,clave)!==u.clave_hash)throw new Error("Correo o contraseña incorrectos.");
    try{const c=(await sb("vigia_records","GET",`?collection=eq.cuentas&id=eq.${encodeURIComponent(u.id)}&select=data`))[0];
      if(c&&c.data&&c.data.bloqueado)throw new Error("Tu cuenta está bloqueada. Contacta a administración.");}catch(e){if(/bloqueada/.test(e.message))throw e}
    return pub(u);
  }
  if(action==="cliente.ver"){
    const filas=await sb("vigia_records","GET",`?collection=eq.projects&id=eq.${encodeURIComponent(args.id||"")}&select=data,owner_id`);
    const obra=filas[0]&&filas[0].data;
    if(!obra||obra.clienteToken!==(args.token||args.t))throw new Error("Link de cliente no válido.");
    const filasBit=await sb("vigia_records","GET","?collection=eq.bitacora&select=data,owner_id").catch(()=>[]);
    const duenoObra=(filas[0]&&filas[0].owner_id)||obra.ownerId;const entradas=(filasBit||[]).filter(r=>r.owner_id===duenoObra).map(r=>r.data).filter(e=>e&&(e.project===obra.name||e.projectId===obra.id)).sort((a,b)=>String(b.fecha||"").localeCompare(String(a.fecha||""))).slice(0,12);
    avisarClienteViendo(obra.id,obra.name,obra.cliente||obra.clienteNombre,duenoObra);
    const{clienteToken,...publica}=obra;
    return{obra:publica,project:publica,entradas};
  }
  if(action==="recuperacion.solicitar"){
    const correo=String(args.correo||"").trim().toLowerCase();
    if(!correo)throw new Error("Escribe tu correo.");
    const filas=await sb("vigia_users","GET",`?correo=eq.${encodeURIComponent(correo)}&select=id`);
    const id=crypto.randomUUID();
    await sb("vigia_records","POST","?on_conflict=collection,id",{collection:"recuperacion",id,owner_id:filas[0]?filas[0].id:correo,data:{id,correo,estado:"Pendiente",fecha:new Date().toISOString()}});
    return{ok:true};
  }
  if(!yo)throw new Error("Sesión no válida. Inicia sesión otra vez.");
  if(action.startsWith("records.")){
    const col=String(args.collection||"");
    if(action==="records.list"){
      const compartida=col==="notificaciones"||col==="nexgile_mensajes"||col==="nexgile_anuncios"||(col==="recuperacion"&&esAdmin(yo));
      const misIds=compartida?[]:await idsMismoCorreo(yo);const filtro=compartida?"":(misIds.length>1?`&owner_id=in.(${misIds.map(encodeURIComponent).join(",")})`:`&owner_id=eq.${encodeURIComponent(yo.id)}`);
      const filas=await sb("vigia_records","GET",`?collection=eq.${encodeURIComponent(col)}${filtro}&select=id,data,owner_id`);
      let registros=filas.map(f=>({id:f.id,value:f.data||{},owner_id:f.owner_id}));
      if(col==="notificaciones")registros=registros.filter(r=>{const d=String((r.value&&r.value.destino)||"todos").toLowerCase();return destinoGeneral(d)||d===String(yo.correo||"").toLowerCase()||d===String(yo.id)});
      if(col==="nexgile_mensajes")registros=registros.filter(r=>{const d=String((r.value&&(r.value.destinatario||r.value.destino))||"todos").toLowerCase();return destinoGeneral(d)||d===String(yo.correo||"").toLowerCase()||d===String(yo.id)});
      if(col==="nexgile_mensajes"){
        const vistos=new Set(registros.map(r=>String(r.id)));
        for(const m of await mensajesDelAdmin())if(!vistos.has(String(m.id)))registros.push(m);
      }
      if(col==="projects"){for(const r of registros.slice(0,200))await sb("vigia_records","POST","?on_conflict=collection,id",{collection:"nexgile_projects",id:r.id,owner_id:r.owner_id||yo.id,data:{...r.value,id:r.id,ownerId:r.owner_id||yo.id,ownerCorreo:String(yo.correo||"").toLowerCase()}}).catch(()=>{});}
       if(["bitacora","inventario","noconformidades","gpspin"].includes(col)){for(const r of registros.slice(0,200))await espejoDocumento({...r.value,id:r.id},r.owner_id||yo.id,yo.correo,col);}
       return{records:registros};
    }
    if(action==="records.create"){
      if(col==="projects"&&!esAdmin(yo)){
        const u=(await sb("vigia_users","GET",`?id=eq.${encodeURIComponent(yo.id)}&select=plan`))[0]||{};
        const limites={"Básico":1,"Gratis":1,"Avanzado":5,"Profesional":5};
        const limite=limites[u.plan];
        if(limite){
          const mias=await sb("vigia_records","GET",`?collection=eq.projects&owner_id=eq.${encodeURIComponent(yo.id)}&select=id`);
          if(mias.length>=limite)throw new Error("Tu plan "+(u.plan||"Básico")+" permite "+limite+" obra(s). Eleva tu plan para crear otra.");
        }
      }
      if(col==="notificaciones"&&!esAdmin(yo)&&args.value)args.value.destino=yo.correo;
      const id=(args.value&&args.value.id&&!/^(tmp|seed)-/.test(args.value.id))?args.value.id:crypto.randomUUID();
      const yaExiste=(await sb("vigia_records","GET",`?collection=eq.${encodeURIComponent(col)}&id=eq.${encodeURIComponent(id)}&select=owner_id`))[0];
      if(yaExiste&&yaExiste.owner_id!==yo.id&&!esAdmin(yo))throw new Error("Ese registro pertenece a otra cuenta.");
      await sb("vigia_records","POST","?on_conflict=collection,id",{collection:col,id,owner_id:yaExiste?yaExiste.owner_id:yo.id,data:{...args.value,id,ownerId:yaExiste?yaExiste.owner_id:yo.id}});
      if(col==="projects")await sb("vigia_records","POST","?on_conflict=collection,id",{collection:"nexgile_projects",id,owner_id:yo.id,data:{...args.value,id,ownerId:yo.id,ownerCorreo:String(yo.correo||"").toLowerCase()}}).catch(()=>{});
      if(["bitacora","inventario","noconformidades","gpspin"].includes(col))await espejoDocumento({...args.value,id},yo.id,yo.correo,col);
      if(col==="notificaciones")enviarPushAdmin({...args.value,id});
      return{id};
    }
    if(action==="records.replace"){
      if(col==="notificaciones"&&!esAdmin(yo))throw new Error("Solo administración puede enviar avisos.");
      const previo=(await sb("vigia_records","GET",`?collection=eq.${encodeURIComponent(col)}&id=eq.${encodeURIComponent(args.id)}&select=owner_id`))[0];
      if(previo&&previo.owner_id!==yo.id&&!esAdmin(yo))throw new Error("Ese registro pertenece a otra cuenta.");
      await sb("vigia_records","POST","?on_conflict=collection,id",{collection:col,id:args.id,owner_id:previo?previo.owner_id:yo.id,data:{...args.value,id:args.id,ownerId:previo?previo.owner_id:yo.id,ownerCorreo:String(yo.correo||"").toLowerCase()}});
      if(col==="projects")await sb("vigia_records","POST","?on_conflict=collection,id",{collection:"nexgile_projects",id:args.id,owner_id:previo?previo.owner_id:yo.id,data:{...args.value,id:args.id,ownerId:previo?previo.owner_id:yo.id,ownerCorreo:String(yo.correo||"").toLowerCase()}}).catch(()=>{});
      if(["bitacora","inventario","noconformidades","gpspin"].includes(col))await espejoDocumento({...args.value,id:args.id},previo?previo.owner_id:yo.id,yo.correo,col);
      return{id:args.id};
    }
    if(action==="records.delete"){
      const filtro=esAdmin(yo)?"":`&owner_id=eq.${encodeURIComponent(yo.id)}`;
      const borrados=await sb("vigia_records","DELETE",`?collection=eq.${encodeURIComponent(col)}&id=eq.${encodeURIComponent(args.id)}${filtro}`);
      if(col==="projects")await sb("vigia_records","DELETE",`?collection=eq.nexgile_projects&id=eq.${encodeURIComponent(args.id)}${filtro}`).catch(()=>{});
      if(["bitacora","inventario","noconformidades"].includes(col))await sb("vigia_records","DELETE",`?collection=eq.nexgile_documents&id=eq.${encodeURIComponent(args.id)}${filtro}`).catch(()=>{});
      if(col==="gpspin")await sb("vigia_records","DELETE",`?collection=eq.nexgile_gps&id=eq.${encodeURIComponent(args.id)}${filtro}`).catch(()=>{});
      return{ok:true,borrados:Array.isArray(borrados)?borrados.length:0};
    }
  }
  if(action==="auth.changePassword"){
    const filas=await sb("vigia_users","GET",`?id=eq.${yo.id}&select=*`);const u=filas[0];
    if(!u||hash(u.sal,String(args.actual||""))!==u.clave_hash)throw new Error("La contraseña actual no es correcta.");
    const sal=crypto.randomBytes(16).toString("hex");
    await sb("vigia_users","PATCH",`?id=eq.${yo.id}`,{sal,clave_hash:hash(sal,String(args.nueva||""))});
    return{ok:true};
  }
  if(action==="auth.listUsers"){
    if(!esAdmin(yo))throw new Error("Solo el administrador puede ver usuarios.");
    const filas=await sb("vigia_users","GET","?select=id,correo,nombre,rol,plan");
    const cuentas=await sb("vigia_records","GET","?collection=eq.cuentas&select=id,data").catch(()=>[]);
    const mapa={};cuentas.forEach(c=>mapa[c.id]=c.data||{});
    return filas.map(u=>({...u,rol:rolVisible(u.rol),plan:(!u.plan||u.plan==="Gratis")?"Básico":u.plan,bloqueado:!!(mapa[u.id]||{}).bloqueado,vence:(mapa[u.id]||{}).vence||null}));
  }
  if(action==="auth.setRole"){
    if(!esAdmin(yo))throw new Error("Solo el administrador puede cambiar roles.");
    const rol=(args.rol==="Administrador"||args.rol==="admin")?"admin":"usuario";
    await sb("vigia_users","PATCH",`?id=eq.${encodeURIComponent(args.id)}`,{rol});return{ok:true};
  }
  if(action==="auth.resetPassword"){
    if(!esAdmin(yo))throw new Error("Solo el administrador puede restablecer claves.");
    const correo=String(args.correo||"").trim().toLowerCase();
    const filas=await sb("vigia_users","GET",`?correo=eq.${encodeURIComponent(correo)}&select=id`);
    if(!filas.length)throw new Error("Ese correo no tiene cuenta.");
    const temporal="Vigia-"+crypto.randomBytes(4).toString("hex");
    const sal=crypto.randomBytes(16).toString("hex");
    await sb("vigia_users","PATCH",`?id=eq.${encodeURIComponent(filas[0].id)}`,{sal,clave_hash:hash(sal,temporal)});
    return{temporal};
  }
  if(action==="auth.activateAdmin"){
    const filas=await sb("vigia_users","GET",`?id=eq.${encodeURIComponent(yo.id)}&select=*`);
    const u=filas[0];if(!u)throw new Error("Cuenta no encontrada.");
    if(!esAdmin(u)&&!ADMIN_EMAILS.has(String(u.correo||"").toLowerCase()))throw new Error("Tu correo no está autorizado como administración en el servidor.");
    if(!esAdmin(u)){await sb("vigia_users","PATCH",`?id=eq.${encodeURIComponent(u.id)}`,{rol:"admin"});u.rol="admin";}
    return pub(u);
  }
  if(action==="push.vapid")return{publicKey:process.env.VAPID_PUBLIC_KEY||""};
  if(action==="push.subscribe"){
    const endpoint=String(args.subscription&&args.subscription.endpoint||"");
    if(!endpoint)throw new Error("Falta la suscripción push de este equipo.");
    const equipo=yo.id+"-"+crypto.createHash("sha256").update(endpoint).digest("hex").slice(0,16);
    await sb("vigia_records","POST","?on_conflict=collection,id",{collection:"push",id:equipo,owner_id:yo.id,data:{subscription:args.subscription,correo:yo.correo,usuarioId:yo.id}});
    return{ok:true,equipo};
  }
  if(action==="push.unsubscribe"){
    const endpoint=String(args.endpoint||"");
    const equipo=yo.id+"-"+crypto.createHash("sha256").update(endpoint).digest("hex").slice(0,16);
    await sb("vigia_records","DELETE",`?collection=eq.push&id=eq.${encodeURIComponent(equipo)}&owner_id=eq.${encodeURIComponent(yo.id)}`);
    await sb("vigia_records","DELETE",`?collection=eq.push&id=eq.${encodeURIComponent(yo.id)}&owner_id=eq.${encodeURIComponent(yo.id)}`).catch(()=>{});
    return{ok:true};
  }
  if(action==="auth.adminCuenta"){
    if(!esAdmin(yo))throw new Error("Solo el administrador puede gestionar cuentas.");
    const id=String(args.id||"");if(!id)throw new Error("Falta el usuario.");
    const actual=((await sb("vigia_records","GET",`?collection=eq.cuentas&id=eq.${encodeURIComponent(id)}&select=data`))[0]||{}).data||{};
    if(args.accion==="bloquear")actual.bloqueado=!actual.bloqueado;
    if(args.accion==="extender"){const base=actual.vence&&new Date(actual.vence)>new Date()?new Date(actual.vence):new Date();actual.vence=new Date(base.getTime()+30*864e5).toISOString();actual.prueba=false}
    if(args.accion==="plan"&&["Básico","Avanzado","Superior"].includes(args.plan))
      await sb("vigia_users","PATCH",`?id=eq.${encodeURIComponent(id)}`,{plan:args.plan});
    await sb("vigia_records","POST","?on_conflict=collection,id",{collection:"cuentas",id,owner_id:id,data:actual});
    return{ok:true,...actual};
  }
  if(action==="planes.capture"){
    const cid=process.env.PAYPAL_CLIENT_ID||"",csec=process.env.PAYPAL_CLIENT_SECRET||"";
    if(!cid||!csec)throw new Error("La pasarela de pago todavía no está conectada en el servidor.");
    const basePP=process.env.PAYPAL_ENV==="live"?"https://api-m.paypal.com":"https://api-m.sandbox.paypal.com";
    const tok=await fetch(basePP+"/v1/oauth2/token",{method:"POST",headers:{authorization:"Basic "+Buffer.from(cid+":"+csec).toString("base64"),"content-type":"application/x-www-form-urlencoded"},body:"grant_type=client_credentials"}).then(r=>r.json());
    if(!tok.access_token)throw new Error("PayPal rechazó las llaves del servidor.");
    const cap=await fetch(basePP+"/v2/checkout/orders/"+encodeURIComponent(args.orderId||"")+"/capture",{method:"POST",headers:{authorization:"Bearer "+tok.access_token,"content-type":"application/json"}}).then(r=>r.json());
    const unidad=(cap.purchase_units||[])[0]||{};const custom=String(unidad.custom_id||"");
    const [uid,plan]=custom.split("|");
    if(cap.status!=="COMPLETED"||uid!==yo.id||!["Avanzado","Superior","Profesional","Empresarial"].includes(plan))
      throw new Error("El pago no se completó o no corresponde a tu cuenta.");
    const planFinal=plan==="Profesional"?"Avanzado":plan==="Empresarial"?"Superior":plan;
    await sb("vigia_users","PATCH",`?id=eq.${encodeURIComponent(yo.id)}`,{plan:planFinal});
    const pagoId="pago-"+cap.id;
    await sb("vigia_records","POST","?on_conflict=collection,id",{collection:"pagos",id:pagoId,owner_id:yo.id,data:{id:pagoId,plan:planFinal,monto:Number(((unidad.payments||{}).captures||[{}])[0].amount?.value||0)*60,fecha:new Date().toISOString(),correo:yo.correo}});
    const actual=((await sb("vigia_records","GET",`?collection=eq.cuentas&id=eq.${encodeURIComponent(yo.id)}&select=data`))[0]||{}).data||{};
    actual.vence=new Date(Date.now()+30*864e5).toISOString();actual.prueba=false;actual.bloqueado=false;
    await sb("vigia_records","POST","?on_conflict=collection,id",{collection:"cuentas",id:yo.id,owner_id:yo.id,data:actual});
    return{plan:planFinal};
  }
  if(action==="planes.checkout"){
    const plan=String(args.plan||"");
    const precios={"Avanzado":"1500.00","Superior":"3000.00","Profesional":"1500.00","Empresarial":"3000.00"};
    if(plan==="Básico"||plan==="Gratis"){
      await sb("vigia_users","PATCH",`?id=eq.${encodeURIComponent(yo.id)}`,{plan:"Básico"});
      return{plan:"Básico"};
    }
    if(!precios[plan])throw new Error("Plan no válido.");
    const cid=process.env.PAYPAL_CLIENT_ID||"",csec=process.env.PAYPAL_CLIENT_SECRET||"";
    if(!cid||!csec)throw new Error("La pasarela de pago todavía no está conectada en el servidor: faltan PAYPAL_CLIENT_ID y PAYPAL_CLIENT_SECRET en Render.");
    const basePP=process.env.PAYPAL_ENV==="live"?"https://api-m.paypal.com":"https://api-m.sandbox.paypal.com";
    const tok=await fetch(basePP+"/v1/oauth2/token",{method:"POST",headers:{authorization:"Basic "+Buffer.from(cid+":"+csec).toString("base64"),"content-type":"application/x-www-form-urlencoded"},body:"grant_type=client_credentials"}).then(r=>r.json());
    if(!tok.access_token)throw new Error("PayPal rechazó las llaves del servidor.");
    const orden=await fetch(basePP+"/v2/checkout/orders",{method:"POST",headers:{authorization:"Bearer "+tok.access_token,"content-type":"application/json"},body:JSON.stringify({intent:"CAPTURE",purchase_units:[{amount:{currency_code:"USD",value:(Number(precios[plan])/60).toFixed(2)},custom_id:yo.id+"|"+plan,description:"VIGIA "+plan+" 30 dias"}],application_context:{return_url:(process.env.APP_ORIGIN||"https://vigia-proyecto-1.onrender.com")+"/",cancel_url:(process.env.APP_ORIGIN||"https://vigia-proyecto-1.onrender.com")+"/"}})}).then(r=>r.json());
    const link=(orden.links||[]).find(l=>l.rel==="approve");
    if(!link)throw new Error("PayPal no creó la orden de pago.");
    return{url:link.href};
  }
  throw new Error("Acción no disponible: "+action);
}

// --- Conexion App <-> Admin: el admin vive en vigia-sio1.onrender.com.
// Sin esto el navegador bloquea sus llamadas a este servidor.
function corsAdmin(req,res){
  const origen=String(req.headers.origin||"");
  let ok=false;
  try{const u=new URL(origen);
    ok=u.protocol==="https:"&&(u.hostname==="vigia-sio1.onrender.com"||
      u.hostname==="vigia-proyecto-1.onrender.com"||
      u.hostname.endsWith(".pages.dev")||
      (process.env.APP_ORIGIN&&u.origin===new URL(process.env.APP_ORIGIN).origin));
  }catch{}
  if(ok){
    res.setHeader("access-control-allow-origin",origen);
    res.setHeader("access-control-allow-methods","GET,POST,OPTIONS");
    res.setHeader("access-control-allow-headers","content-type,authorization,x-vigia-app-origin");
    res.setHeader("vary","Origin");
  }
  return ok;
}
const cacheEstaticos=new Map();
function leerEstatico(archivo){
  const mtime=fs.statSync(archivo).mtimeMs;
  const guardado=cacheEstaticos.get(archivo);
  if(guardado&&guardado.mtime===mtime)return guardado.datos;
  const datos=fs.readFileSync(archivo);
  cacheEstaticos.set(archivo,{mtime,datos});
  return datos;
}
const server=http.createServer(async(req,res)=>{
  corsAdmin(req,res);
  if(req.method==="OPTIONS"){res.writeHead(204);return res.end()}
  const url=new URL(req.url,"http://x");
  const json=(code,obj)=>{res.writeHead(code,{"content-type":"application/json"});res.end(JSON.stringify(obj))};
  try{
    if(url.pathname==="/health")return json(200,{ok:true,version:"400.40UI",supabase:!!(SB&&KEY),google:!!(GOOGLE_ID&&GOOGLE_SECRET),push:!!(VAPID_PUB&&VAPID_PRIV),admin:ADMIN_EMAILS.size>0});

    if(url.pathname==="/api/admin/estado"&&req.method==="GET"){
      const yo=sesion(req);
      if(!esAdmin(yo))return json(401,{error:"Solo administracion."});
      const usuarios=await sb("vigia_users","GET","?select=id,correo,rol,plan");
      const regs=await sb("vigia_records","GET","?select=collection");
      const porColeccion={};regs.forEach(r=>porColeccion[r.collection]=(porColeccion[r.collection]||0)+1);
      return json(200,{ok:true,version:"400.40UI",usuarios:usuarios.length,
        administradores:usuarios.filter(u=>esAdmin(u)).length,registros:porColeccion});
    }
    if(url.pathname==="/api/comunicacion"&&req.method==="GET"){
      const mensajes=await mensajesDelAdmin();
      return json(200,{ok:true,version:"400.40UI",supabase:!!(SB&&KEY),
        admin:"https://vigia-sio1.onrender.com/admin",
        cliente:"https://vigia-sio1.onrender.com/cliente",
        movil:"https://vigia-proyecto-1.onrender.com/",
        mensajesDelAdmin:mensajes.length,
        titulos:mensajes.map(m=>m.value.titulo||"Sin titulo"),
        usuariosSimultaneos:100});
    }
    if(url.pathname==="/auth/providers"&&req.method==="GET")return json(200,{google:!!(GOOGLE_ID&&GOOGLE_SECRET),apple:false});
    if(url.pathname==="/auth/google"&&req.method==="GET")return googleInicio(req,res);
    if(url.pathname==="/auth/google/callback"&&req.method==="GET")return googleCallback(req,res,url);
    if(url.pathname==="/actions"&&req.method==="POST"){
      let cuerpo="";for await(const c of req)cuerpo+=c;
      const{action,args}=JSON.parse(cuerpo||"{}");
      try{return json(200,{data:await accion(req,action,args||{})})}
      catch(e){return json(400,{error:e.message})}
    }
    if(url.pathname.startsWith("/api/gps/")){
      const q=url.pathname.endsWith("buscar")
        ?`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=8&countrycodes=do&q=${encodeURIComponent(url.searchParams.get("q")||"")}`
        :`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${url.searchParams.get("lat")}&lon=${url.searchParams.get("lon")}`;
      const r=await fetch(q,{headers:{"user-agent":"VIGIA-Mobile/400.40UI"}});
      const d=await r.json().catch(()=>null);
      if(Array.isArray(d))return json(200,d.map(x=>({lat:+x.lat,lon:+x.lon,direccion:x.display_name,nombre:(x.display_name||"").split(",")[0]})));
      return json(200,{direccion:d&&d.display_name||""});
    }
    let ruta=url.pathname==="/"||url.pathname==="/instalar"?"/index.html":url.pathname;
    const base=path.join(__dirname,"..","01-frontend","publica");
    const archivo=path.join(base,path.normalize(ruta));
    if(!archivo.startsWith(base)||!fs.existsSync(archivo)||fs.statSync(archivo).isDirectory()){
      res.writeHead(200,{"content-type":MIME[".html"]});return res.end(leerEstatico(path.join(base,"index.html")));
    }
    res.writeHead(200,{"content-type":MIME[path.extname(archivo)]||"application/octet-stream",
      "cache-control":archivo.endsWith("index.html")||archivo.endsWith("sw.js")?"no-store, no-cache, must-revalidate":"public, max-age=86400"});
    res.end(leerEstatico(archivo));
  }catch(e){json(500,{error:e.message})}
});
server.keepAliveTimeout=65000;server.headersTimeout=66000;server.maxConnections=500;

/* Avisos del sistema: vigila los mensajes del admin y empuja los nuevos
   al telefono aunque la app este cerrada. La primera vez solo marca los
   viejos como vistos, para no reenviar mensajes antiguos. */
let vigilandoPush=false;
async function vigilarMensajesAdmin(){
  if(vigilandoPush||!VAPID_PUB||!VAPID_PRIV)return;
  vigilandoPush=true;
  try{
    const mensajes=await mensajesDelAdmin();
    const marcados=await sb("vigia_records","GET","?collection=eq.push_avisados&select=id&limit=1");
    const primeraVez=!marcados||!marcados.length;
    for(const m of mensajes){
      const v=m.value||{}; if(v.activo===false)continue;
      const id=String(m.id);
      const ya=await sb("vigia_records","GET",`?collection=eq.push_avisados&id=eq.${encodeURIComponent(id)}&select=id`);
      if(ya&&ya.length)continue;
      await sb("vigia_records","POST","?on_conflict=collection,id",{collection:"push_avisados",id,owner_id:"sistema",data:{fecha:new Date().toISOString()}});
      if(!primeraVez)await enviarPushAdmin({id,titulo:v.titulo||"VIGIA",mensaje:v.texto||v.mensaje||"",destino:destinoGeneral(v.destinatario||v.destino)?"todos":(v.destinatario||v.destino)});
    }
  }catch(e){console.error("vigilar push",e.message)}
  vigilandoPush=false;
}
setTimeout(vigilarMensajesAdmin,5000);

/* Aviso automatico: el cliente abrio el link y esta viendo el proyecto.
   Un aviso por obra cada 10 minutos, para no repetir en cada recarga. */
async function avisarClienteViendo(clave, nombreObra, cliente, destino){
  try{
    if(!destino)return;
    const id="cliente-visto-"+String(clave||"obra");
    const filas=await sb("vigia_records","GET",`?collection=eq.push_avisados&id=eq.${encodeURIComponent(id)}&select=data`);
    const ultima=filas&&filas[0]&&filas[0].data&&filas[0].data.fecha;
    if(ultima&&Date.now()-new Date(ultima).getTime()<10*60000)return;
    await sb("vigia_records","POST","?on_conflict=collection,id",{collection:"push_avisados",id,owner_id:"sistema",data:{fecha:new Date().toISOString()}});
    const quien=cliente?String(cliente):"El cliente";
    await enviarPushAdmin({id,titulo:"Cliente viendo tu proyecto",mensaje:`${quien} esta viendo ${nombreObra||"tu proyecto"} ahora.`,destino:String(destino)});
  }catch(e){console.error("avisar cliente viendo",e.message)}
}
async function vigilarPresenciasCliente(){
  try{
    const presencias=await sb("vigia_presencias","GET","?select=id,enlace_id,usuario_id,obra_id,estado,ultimo_latido&order=ultimo_latido.desc&limit=30");
    for(const p of presencias||[]){
      if(p.estado&&p.estado!=="activo")continue;
      if(Date.now()-new Date(p.ultimo_latido).getTime()>2*60000)continue;
      const marca="presencia-"+p.id;
      const ya=await sb("vigia_records","GET",`?collection=eq.push_avisados&id=eq.${encodeURIComponent(marca)}&select=id`);
      if(ya&&ya.length)continue;
      await sb("vigia_records","POST","?on_conflict=collection,id",{collection:"push_avisados",id:marca,owner_id:"sistema",data:{fecha:new Date().toISOString()}});
      let obra=null,dueno=p.usuario_id,cliente="";
      for(const col of ["projects","nexgile_projects"]){
        const filas=await sb("vigia_records","GET",`?collection=eq.${col}&id=eq.${encodeURIComponent(p.obra_id||"")}&select=data,owner_id`).catch(()=>[]);
        if(filas&&filas[0]){obra=filas[0].data;dueno=filas[0].owner_id||dueno;break}
      }
      const enlaces=await sb("vigia_enlaces","GET",`?id=eq.${encodeURIComponent(p.enlace_id||"")}&select=nombre_cliente`).catch(()=>[]);
      if(enlaces&&enlaces[0])cliente=enlaces[0].nombre_cliente||"";
      if(obra)cliente=cliente||obra.cliente||obra.clienteNombre||"";
      await avisarClienteViendo(p.obra_id||p.enlace_id,obra&&obra.name,cliente,dueno);
    }
  }catch(e){console.error("vigilar presencias",e.message)}
}
setInterval(vigilarMensajesAdmin,20000);
setTimeout(vigilarPresenciasCliente,7000);
setInterval(vigilarPresenciasCliente,20000);
server.listen(PORT,()=>console.log("VIGIA Mobile en puerto",PORT));
