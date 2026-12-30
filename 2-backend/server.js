// VIGIA Mobile - servidor Render + Supabase (sin dependencias)
const http=require("http"),fs=require("fs"),path=require("path"),crypto=require("crypto");
const PORT=process.env.PORT||3000;
const SB=(process.env.SUPABASE_URL||"").replace(/\/$/,"");
const KEY=process.env.SUPABASE_SERVICE_ROLE_KEY||"";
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
const hash=(sal,clave)=>crypto.scryptSync(clave,sal,64).toString("hex");
const firmar=(u)=>{const p=Buffer.from(JSON.stringify({id:u.id,correo:u.correo,rol:u.rol,exp:Date.now()+30*864e5})).toString("base64url");
  return p+"."+crypto.createHmac("sha256",SECRET).update(p).digest("base64url")};
function sesion(req){try{const t=(req.headers.authorization||"").replace("Bearer ","");const[p,f]=t.split(".");
  if(crypto.createHmac("sha256",SECRET).update(p).digest("base64url")!==f)return null;
  const u=JSON.parse(Buffer.from(p,"base64url").toString());return u.exp>Date.now()?u:null}catch{return null}}
const pub=(u)=>({id:u.id,correo:u.correo,nombre:u.nombre||"",rol:u.rol||"usuario",plan:u.plan||"Gratis",token:firmar(u)});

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
      await sb("vigia_users","POST","",nuevo);return pub(nuevo);
    }
    const u=filas[0];
    if(!u||hash(u.sal,clave)!==u.clave_hash)throw new Error("Correo o contraseña incorrectos.");
    return pub(u);
  }
  if(action==="cliente.ver"){
    const filas=await sb("vigia_records","GET",`?collection=eq.projects&id=eq.${encodeURIComponent(args.id||"")}&select=data`);
    const obra=filas[0]&&filas[0].data;
    if(!obra||obra.clienteToken!==args.t)throw new Error("Link de cliente no válido.");
    return{obra};
  }
  if(!yo)throw new Error("Sesión no válida. Inicia sesión otra vez.");
  if(action.startsWith("records.")){
    const col=String(args.collection||"");
    if(action==="records.list"){
      const filas=await sb("vigia_records","GET",`?collection=eq.${encodeURIComponent(col)}&owner_id=eq.${yo.id}&select=id,data`);
      return{records:filas.map(f=>({id:f.id,...f.data}))};
    }
    if(action==="records.create"){
      const id=(args.value&&args.value.id)||crypto.randomUUID();
      await sb("vigia_records","POST","?on_conflict=collection,id",{collection:col,id,owner_id:yo.id,data:{...args.value,id}});
      return{id};
    }
    if(action==="records.replace"){
      await sb("vigia_records","POST","?on_conflict=collection,id",{collection:col,id:args.id,owner_id:yo.id,data:args.value});
      return{id:args.id};
    }
    if(action==="records.delete"){
      await sb("vigia_records","DELETE",`?collection=eq.${encodeURIComponent(col)}&id=eq.${encodeURIComponent(args.id)}&owner_id=eq.${yo.id}`);
      return{ok:true};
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
    if(yo.rol!=="admin")throw new Error("Solo el administrador puede ver usuarios.");
    const filas=await sb("vigia_users","GET","?select=id,correo,nombre,rol,plan");
    return{users:filas};
  }
  if(action==="auth.setRole"){
    if(yo.rol!=="admin")throw new Error("Solo el administrador puede cambiar roles.");
    await sb("vigia_users","PATCH",`?id=eq.${encodeURIComponent(args.id)}`,{rol:args.rol});return{ok:true};
  }
  if(action==="push.vapid")return{publicKey:process.env.VAPID_PUBLIC_KEY||""};
  if(action==="push.subscribe"){
    await sb("vigia_records","POST","?on_conflict=collection,id",{collection:"push",id:yo.id,owner_id:yo.id,data:{subscription:args.subscription}});
    return{ok:true};
  }
  if(action==="planes.checkout")return{}; // conectar pasarela: devolver {url} de pago
  if(action==="recuperacion.solicitar")return{ok:true};
  throw new Error("Acción no disponible: "+action);
}
const server=http.createServer(async(req,res)=>{
  const url=new URL(req.url,"http://x");
  const json=(code,obj)=>{res.writeHead(code,{"content-type":"application/json"});res.end(JSON.stringify(obj))};
  try{
    if(url.pathname==="/health")return json(200,{ok:true,supabase:!!(SB&&KEY),google:!!(GOOGLE_ID&&GOOGLE_SECRET)});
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
      const r=await fetch(q,{headers:{"user-agent":"VIGIA-Mobile/4.12.116UI"}});
      const d=await r.json().catch(()=>null);
      if(Array.isArray(d))return json(200,d.map(x=>({lat:+x.lat,lon:+x.lon,direccion:x.display_name,nombre:(x.display_name||"").split(",")[0]})));
      return json(200,{direccion:d&&d.display_name||""});
    }
    let ruta=url.pathname==="/"||url.pathname==="/instalar"?"/index.html":url.pathname;
    const base=path.join(__dirname,"..","1-frontend","1-mobile");
    const archivo=path.join(base,path.normalize(ruta));
    if(!archivo.startsWith(base)||!fs.existsSync(archivo)||fs.statSync(archivo).isDirectory()){
      res.writeHead(200,{"content-type":MIME[".html"]});return res.end(fs.readFileSync(path.join(base,"index.html")));
    }
    res.writeHead(200,{"content-type":MIME[path.extname(archivo)]||"application/octet-stream",
      "cache-control":archivo.endsWith("index.html")||archivo.endsWith("sw.js")?"no-cache":"public, max-age=86400"});
    res.end(fs.readFileSync(archivo));
  }catch(e){json(500,{error:e.message})}
});
server.listen(PORT,()=>console.log("VIGIA Mobile en puerto",PORT));
