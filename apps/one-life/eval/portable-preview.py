"""Bundle the built public spectator into one offline HTML file; never include canonical audits."""
import base64
import gzip
import json
import re
import sys
from pathlib import Path

app = Path(__file__).resolve().parent.parent
output = Path(sys.argv[1]) if len(sys.argv) > 1 else app / 'generated/portable-preview.html'
dist = Path(sys.argv[2]) if len(sys.argv) > 2 else app / 'dist'
html = (dist / 'index.html').read_text()

def asset(url):
    path = (dist / url.lstrip('/')).resolve()
    if not path.is_relative_to(dist.resolve()):
        raise ValueError('Asset outside static build')
    return path

def css_tag(match):
    css = asset(match[1]).read_text()
    def inline_font(m):
        url = m[1].strip('\"\'')
        if url.startswith('data:'):
            return m[0]
        data = asset(url).read_bytes()
        mime = 'font/woff2' if url.endswith('.woff2') else 'font/woff'
        return 'url(data:' + mime + ';base64,' + base64.b64encode(data).decode() + ')'
    return '<style>' + re.sub(r'url\(([^)]+)\)', inline_font, css) + '</style>'

html = re.sub(r'<link[^>]+href="([^"]+\.css)"[^>]*>', css_tag, html)
def js_tag(match):
    js = asset(match[1]).read_text().replace('</script', '<\\/script')
    return '<script type="module">' + js + '</script>'
html = re.sub(r'<script[^>]+src="([^"]+\.js)"[^>]*></script>', js_tag, html)
fixtures = {name: json.loads((dist / name).read_text()) for name in sorted(p.name for p in dist.glob('*.json'))}
packed={name:base64.b64encode(gzip.compress(json.dumps(value,separators=(',',':')).encode(),mtime=0)).decode() for name,value in fixtures.items()}
encoded=base64.b64encode(json.dumps(packed,separators=(',',':')).encode()).decode()
shim = '''<script>
const offlineReplays=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob("ENCODED"),c=>c.charCodeAt(0))));
const nativeFetch=window.fetch.bind(window);
window.fetch=(input,options)=>{
 const name=String(input).split('/').pop();
 if(!Object.hasOwn(offlineReplays,name))return nativeFetch(input,options);
 const compressed=Uint8Array.from(atob(offlineReplays[name]),c=>c.charCodeAt(0));
 return Promise.resolve(new Response(new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip')),{headers:{'content-type':'application/json'}}));
};
document.addEventListener('DOMContentLoaded',()=>{const wordmark=document.querySelector('.wordmark');if(wordmark)wordmark.href=location.pathname;});
</script>'''.replace('ENCODED', encoded)
csp = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'"
html = html.replace('<head>', '<head><meta http-equiv="Content-Security-Policy" content="' + csp + '">' + shim)
if re.search(r'(?:src|href)="/assets/', html):
    raise ValueError('Unbundled build asset remains')
output.parent.mkdir(parents=True, exist_ok=True)
output.write_text(html)
print(json.dumps({'file': str(output), 'bytes': output.stat().st_size, 'offline': True, 'content': fixtures['demo.json']['content'], 'events': len(fixtures['demo.json']['events'])}))
