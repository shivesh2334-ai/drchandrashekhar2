import {readFileSync,writeFileSync,readdirSync,cpSync,mkdirSync} from 'node:fs';
const read = path => readFileSync(path,'utf8');
const config = JSON.parse(read('links.json'));
const escape = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
function link(value, hosts, label) {
  const url = new URL(value);
  if(url.protocol !== 'https:' || !hosts.some(h => url.hostname===h || url.hostname.endsWith('.'+h)) || url.pathname==='/') throw Error('Check link for '+label);
  return '<a target="_blank" rel="noopener noreferrer" href="'+escape(url.href)+'">'+escape(label)+' ↗</a>';
}
const yt = ['youtube.com','youtu.be'];
const first = config.videos[0] && new URL(config.videos[0].url);
const id = first && (first.searchParams.get('v') || first.pathname.split('/').filter(Boolean).pop());
const player = id && /^[\w-]{11}$/.test(id) ? '<iframe loading="lazy" title="Featured YouTube video" style="display:block;width:100%;aspect-ratio:16/9;border:0;border-radius:.75rem;margin-bottom:1rem" src="https://www.youtube-nocookie.com/embed/'+id+'" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>' : '';
const videos = player + config.videos.map(({title,url})=>link(url,yt,title)).join('');
const channel = config.youtube ? link(config.youtube,['youtube.com'],'Visit YouTube channel') : '';
const articles = readdirSync('posts').filter(f=>f.endsWith('.txt')).sort().reverse().map(file=>{
  const [title,...lines] = read('posts/'+file).trim().split(/\r?\n/);
  const body = lines.join('\n').trim();
  if(!title || !body) throw Error('Missing title or body in '+file);
  return '<details><summary>'+escape(title)+'</summary><p>'+escape(body)+'</p></details>';
}).join('');
const section = (id,icon,title,body)=>`<section class="learning" id="${id}"><div class="section-header"><h2><i aria-hidden="true" class="${icon}"></i> ${title}</h2></div>${body}</section>`;
const education = section('videos','fab fa-youtube','YouTube videos',videos+channel || '<p>Heart health videos coming soon.</p>')+
 section('blog','fas fa-book-open','Heart health blog',articles || '<p>Upcoming topics</p><ul><li>Understanding blood pressure readings</li><li>Cholesterol and heart health</li><li>Preparing for a cardiology visit</li></ul>');
const profiles = [['linkedin',['linkedin.com'],'LinkedIn'],['x',['x.com','twitter.com'],'X (Twitter)']].map(([key,hosts,label])=>config[key]?link(config[key],hosts,label):'<span>'+label+' · Coming soon</span>').join('');
mkdirSync('public',{recursive:true});
for(const f of ['Images','booking.js','booking-calendar.js','styles.css']) cpSync(f,'public/'+f,{recursive:true});
writeFileSync('public/index.html',read('index.html').replace('<!-- profiles -->',()=>'<div class="profiles"><strong>Follow on</strong>'+profiles+'</div>').replace('<!-- education -->',()=>education));
