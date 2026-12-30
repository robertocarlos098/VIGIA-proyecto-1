// VIGIA Mobile - servidor Render + Supabase (sin dependencias)
const http=require("http"),fs=require("fs"),path=require("path"),crypto=require("crypto");
const PORT=process.env.PORT||3000;
const SB=(process.env.SUPABASE_URL||"").replace(/\/$/,"");
const KEY=process.env.SUPABASE_SERVICE_ROLE_KEY||"";
const SECRET=process.env.VIGIA_SECRET||KEY||"vigia-dev-secret";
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
    if(url.pathname==="/health")return json(200,{ok:true,supabase:!!(SB&&KEY)});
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
