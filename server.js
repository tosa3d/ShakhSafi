/* =========================================================
   شیخ الصفی — سرور سبک بدون هیچ وابستگی (فقط Node.js)
   اجرا:  node server.js      →  http://localhost:3000
   پنل ادمین:                    http://localhost:3000/admin.html
   ========================================================= */
const http = require('http');
const fs   = require('fs');
const path = require('path');
const url  = require('url');
const crypto = require('crypto');

const ROOT = __dirname;
const DATA = path.join(ROOT, 'data');
const PORT = process.env.PORT || 3000;

/* ---------------- دیتابیس فایلی ---------------- */
function ensureDir(){ if(!fs.existsSync(DATA)) fs.mkdirSync(DATA,{recursive:true}); }
function readJSON(name, fallback){
  ensureDir();
  const f = path.join(DATA, name);
  try { return JSON.parse(fs.readFileSync(f,'utf8')); }
  catch(e){ writeJSON(name, fallback); return fallback; }
}
function writeJSON(name, obj){
  ensureDir();
  const f = path.join(DATA, name);
  const tmp = f + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(obj,null,2), 'utf8');
  fs.renameSync(tmp, f);
  return obj;
}

/* ---------------- رمز و توکن ---------------- */
function hashPassword(pw, salt){
  salt = salt || crypto.randomBytes(16).toString('hex');
  const h = crypto.scryptSync(pw, salt, 32).toString('hex');
  return salt + ':' + h;
}
function checkPassword(pw, stored){
  try{
    const [salt, h] = String(stored).split(':');
    const t = crypto.scryptSync(pw, salt, 32).toString('hex');
    return crypto.timingSafeEqual(Buffer.from(h,'hex'), Buffer.from(t,'hex'));
  }catch(e){ return false; }
}
function getConfig(){
  const cfg = readJSON('config.json', {
    password: hashPassword('shakhsafi'),   // رمز اولیه — حتماً از پنل عوض کنید
    secret  : crypto.randomBytes(32).toString('hex'),
    site    : { phone:'۰۲۱–۰۰۰۰۰۰۰۰', instagram:'sheikhalsafi', telegram:'sheikhalsafi' }
  });
  if(!cfg.secret){ cfg.secret = crypto.randomBytes(32).toString('hex'); writeJSON('config.json',cfg); }
  return cfg;
}
function signToken(){
  const cfg = getConfig();
  const payload = Buffer.from(JSON.stringify({ exp: Date.now() + 12*3600*1000 })).toString('base64url');
  const sig = crypto.createHmac('sha256', cfg.secret).update(payload).digest('base64url');
  return payload + '.' + sig;
}
function validToken(token){
  if(!token) return false;
  const cfg = getConfig();
  const [payload, sig] = String(token).split('.');
  if(!payload || !sig) return false;
  const expect = crypto.createHmac('sha256', cfg.secret).update(payload).digest('base64url');
  if(sig.length !== expect.length) return false;
  if(!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expect))) return false;
  try{ return JSON.parse(Buffer.from(payload,'base64url').toString()).exp > Date.now(); }
  catch(e){ return false; }
}

/* ---------------- داده‌های پیش‌فرض ---------------- */
const DEFAULT_PRODUCTS = [
  { id:'p1', name:'باقلوای لوزی پسته‌ای', en:'BAKLAVA', category:'باقلوا',
    desc:'چهل لایه خمیر نازک، کرهٔ محلی و پستهٔ خام کرمان', price:480000, unit:'کیلو',
    image:'p-baklava.jpg', active:true, order:1 },
  { id:'p2', name:'حلوای زعفرانی', en:'HALVA', category:'حلوا',
    desc:'آرد برشته با زعفران قائنات و گلاب قمصر کاشان', price:320000, unit:'کیلو',
    image:'p-halva.jpg', active:true, order:2 },
  { id:'p3', name:'کنافهٔ پنیری', en:'KNAFEH', category:'کنافه',
    desc:'رشتهٔ کادایف، پنیر تازه و شربت گلاب — گرم و کشدار', price:420000, unit:'کیلو',
    image:'p-knafeh.jpg', active:true, order:3 },
  { id:'p4', name:'جعبهٔ هدیهٔ ترکیبی', en:'GIFT BOX', category:'جعبهٔ هدیه',
    desc:'چهار طعم منتخب در جعبهٔ مخملی با کارت دست‌نویس', price:690000, unit:'جعبه',
    image:'', active:true, order:4 }
];
const DEFAULT_BRANCHES = [
  { id:'b1', name:'تهران — ولیعصر', address:'خیابان ولیعصر، بالاتر از پارک‌وی، پلاک ۱۲', phone:'۰۲۱–۰۰۰۰۰۰۰۰', hours:'۹ تا ۲۲', active:true },
  { id:'b2', name:'اصفهان — چهارباغ', address:'چهارباغ عباسی، نبش کوچهٔ ۱۴', phone:'۰۳۱–۰۰۰۰۰۰۰۰', hours:'۹ تا ۲۲', active:true },
  { id:'b3', name:'یزد — امیرچخماق', address:'میدان امیرچخماق، بازار قدیم', phone:'۰۳۵–۰۰۰۰۰۰۰۰', hours:'۹ تا ۲۱', active:true }
];

const db = {
  products : () => readJSON('products.json', DEFAULT_PRODUCTS),
  branches : () => readJSON('branches.json', DEFAULT_BRANCHES),
  orders   : () => readJSON('orders.json', [])
};

/* ---------------- ابزار HTTP ---------------- */
const MIME = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml',
  '.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png','.webp':'image/webp',
  '.mp4':'video/mp4','.ico':'image/x-icon','.woff2':'font/woff2','.md':'text/markdown; charset=utf-8'};

function send(res, code, body, type){
  res.writeHead(code, {'Content-Type': type || 'application/json; charset=utf-8',
                       'Cache-Control':'no-store',
                       'Access-Control-Allow-Origin':'*',
                       'Access-Control-Allow-Headers':'Content-Type, Authorization',
                       'Access-Control-Allow-Methods':'GET, POST, PUT, PATCH, DELETE, OPTIONS'});
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}
function readBody(req){
  return new Promise((resolve,reject)=>{
    let d=''; let size=0;
    req.on('data',c=>{ size+=c.length; if(size>1e6){ req.destroy(); reject(new Error('too big')); } d+=c; });
    req.on('end',()=>{ try{ resolve(d? JSON.parse(d) : {}); }catch(e){ reject(e); } });
    req.on('error',reject);
  });
}
function auth(req){ return validToken((req.headers.authorization||'').replace(/^Bearer\s+/i,'')); }
function needAuth(res){ send(res,401,{error:'دسترسی ندارید؛ دوباره وارد شوید'}); }

function serveStatic(req,res,pathname){
  let rel = decodeURIComponent(pathname === '/' ? '/index.html' : pathname);
  if(rel.includes('..')) return send(res,400,{error:'bad path'});
  if(rel.startsWith('/data/')) return send(res,403,{error:'forbidden'});   // دیتابیس مستقیم سرو نشود
  const file = path.join(ROOT, rel);
  fs.stat(file,(err,st)=>{
    if(err || !st.isFile()) return send(res,404,'صفحه پیدا نشد','text/plain; charset=utf-8');
    const ext = path.extname(file).toLowerCase();
    const type = MIME[ext] || 'application/octet-stream';
    // پشتیبانی از Range برای ویدیوها
    const range = req.headers.range;
    if(range && /^bytes=/.test(range)){
      const [s,e] = range.replace('bytes=','').split('-');
      const start = parseInt(s,10) || 0;
      const end = e ? parseInt(e,10) : st.size-1;
      res.writeHead(206,{'Content-Type':type,'Content-Range':`bytes ${start}-${end}/${st.size}`,
        'Accept-Ranges':'bytes','Content-Length':end-start+1});
      return fs.createReadStream(file,{start,end}).pipe(res);
    }
    res.writeHead(200,{'Content-Type':type,'Content-Length':st.size,'Accept-Ranges':'bytes'});
    fs.createReadStream(file).pipe(res);
  });
}

const digits = s => String(s).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));

/* ---------------- سرور ---------------- */
const server = http.createServer(async (req,res)=>{
  const { pathname } = url.parse(req.url, true);
  const m = req.method.toUpperCase();

  if(m === 'OPTIONS'){                       // preflight برای وقتی صفحه با file:// باز شده
    res.writeHead(204,{'Access-Control-Allow-Origin':'*',
      'Access-Control-Allow-Headers':'Content-Type, Authorization',
      'Access-Control-Allow-Methods':'GET, POST, PUT, PATCH, DELETE, OPTIONS'});
    return res.end();
  }
  if(!pathname.startsWith('/api/')) return serveStatic(req,res,pathname);

  try{
    /* ---------- عمومی ---------- */
    if(pathname === '/api/products' && m === 'GET')
      return send(res,200, db.products().filter(p=>p.active!==false).sort((a,b)=>(a.order||0)-(b.order||0)));

    if(pathname === '/api/branches' && m === 'GET')
      return send(res,200, db.branches().filter(b=>b.active!==false));

    if(pathname === '/api/settings' && m === 'GET')
      return send(res,200, getConfig().site || {});

    if(pathname === '/api/orders' && m === 'POST'){
      const b = await readBody(req);
      const name = String(b.name||'').trim().slice(0,60);
      const phone = digits(String(b.phone||'').trim()).replace(/\D/g,'');
      const items = Array.isArray(b.items) ? b.items.slice(0,20) : [];
      if(name.length < 2)  return send(res,400,{error:'نام را وارد کنید'});
      if(phone.length < 10) return send(res,400,{error:'شمارهٔ تماس معتبر نیست'});
      if(!items.length)    return send(res,400,{error:'سبد سفارش خالی است'});

      const prods = db.products();
      let total = 0;
      const clean = items.map(it=>{
        const p = prods.find(x=>x.id===it.id);
        if(!p) return null;
        const qty = Math.max(0.5, Math.min(20, Number(it.qty)||1));
        const sum = Math.round(p.price * qty);
        total += sum;
        return { id:p.id, name:p.name, unit:p.unit, qty, unitPrice:p.price, sum };
      }).filter(Boolean);
      if(!clean.length) return send(res,400,{error:'محصولی یافت نشد'});

      const orders = db.orders();
      const order = {
        id: 'o' + Date.now().toString(36) + Math.random().toString(36).slice(2,6),
        code: 'SS-' + String(orders.length+1).padStart(4,'0'),
        createdAt: new Date().toISOString(),
        status: 'new',                                   // new | confirmed | ready | done | canceled
        customer: { name, phone, note: String(b.note||'').slice(0,300) },
        branchId: String(b.branchId||''),
        branchName: (db.branches().find(x=>x.id===b.branchId)||{}).name || '',
        items: clean, total
      };
      orders.unshift(order);
      writeJSON('orders.json', orders);
      return send(res,201,{ ok:true, code: order.code });
    }

    /* ---------- ورود ادمین ---------- */
    if(pathname === '/api/admin/login' && m === 'POST'){
      const b = await readBody(req);
      if(!checkPassword(String(b.password||''), getConfig().password))
        return send(res,401,{error:'رمز عبور اشتباه است'});
      return send(res,200,{ token: signToken() });
    }

    /* ---------- از این‌جا به بعد نیاز به توکن ---------- */
    if(pathname.startsWith('/api/admin/')){
      if(!auth(req)) return needAuth(res);

      if(pathname === '/api/admin/overview' && m === 'GET'){
        const o = db.orders();
        return send(res,200,{
          orders:{ total:o.length, new:o.filter(x=>x.status==='new').length,
                   confirmed:o.filter(x=>x.status==='confirmed').length,
                   done:o.filter(x=>x.status==='done').length,
                   revenue:o.filter(x=>['confirmed','ready','done'].includes(x.status))
                            .reduce((s,x)=>s+(x.total||0),0) },
          products: db.products().length,
          branches: db.branches().length
        });
      }

      if(pathname === '/api/admin/products'){
        if(m === 'GET')  return send(res,200, db.products().sort((a,b)=>(a.order||0)-(b.order||0)));
        if(m === 'PUT'){ const b = await readBody(req);
          if(!Array.isArray(b.products)) return send(res,400,{error:'داده نامعتبر'});
          return send(res,200, writeJSON('products.json', b.products)); }
      }

      if(pathname === '/api/admin/branches'){
        if(m === 'GET')  return send(res,200, db.branches());
        if(m === 'PUT'){ const b = await readBody(req);
          if(!Array.isArray(b.branches)) return send(res,400,{error:'داده نامعتبر'});
          return send(res,200, writeJSON('branches.json', b.branches)); }
      }

      if(pathname === '/api/admin/orders' && m === 'GET')
        return send(res,200, db.orders());

      if(pathname.startsWith('/api/admin/orders/') && (m === 'PATCH' || m === 'DELETE')){
        const id = pathname.split('/').pop();
        const orders = db.orders();
        const i = orders.findIndex(o=>o.id===id);
        if(i < 0) return send(res,404,{error:'سفارش پیدا نشد'});
        if(m === 'DELETE'){ orders.splice(i,1); writeJSON('orders.json',orders); return send(res,200,{ok:true}); }
        const b = await readBody(req);
        const allowed = ['new','confirmed','ready','done','canceled'];
        if(b.status && allowed.includes(b.status)) orders[i].status = b.status;
        if(typeof b.adminNote === 'string') orders[i].adminNote = b.adminNote.slice(0,300);
        orders[i].updatedAt = new Date().toISOString();
        writeJSON('orders.json',orders);
        return send(res,200, orders[i]);
      }

      if(pathname === '/api/admin/settings'){
        const cfg = getConfig();
        if(m === 'GET') return send(res,200, cfg.site||{});
        if(m === 'PUT'){ const b = await readBody(req);
          cfg.site = Object.assign(cfg.site||{}, b.site||{});
          writeJSON('config.json', cfg); return send(res,200, cfg.site); }
      }

      if(pathname === '/api/admin/password' && m === 'POST'){
        const b = await readBody(req); const cfg = getConfig();
        if(!checkPassword(String(b.current||''), cfg.password))
          return send(res,401,{error:'رمز فعلی درست نیست'});
        if(String(b.next||'').length < 6)
          return send(res,400,{error:'رمز جدید حداقل ۶ نویسه باشد'});
        cfg.password = hashPassword(String(b.next));
        writeJSON('config.json', cfg);
        return send(res,200,{ok:true});
      }
    }

    send(res,404,{error:'مسیر پیدا نشد'});
  }catch(err){
    send(res,500,{error:'خطای سرور: ' + err.message});
  }
});

/* ---------------- راه‌اندازی ---------------- */
getConfig(); db.products(); db.branches(); db.orders();
server.listen(PORT, ()=>{
  console.log('');
  console.log('  ✦ شیخ الصفی — سرور بالا آمد');
  console.log('  سایت : http://localhost:' + PORT);
  console.log('  پنل  : http://localhost:' + PORT + '/admin.html');
  console.log('  رمز اولیهٔ پنل: shakhsafi  (از تب تنظیمات عوضش کنید)');
  console.log('');
});
