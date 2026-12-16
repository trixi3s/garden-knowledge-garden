export type Extracted={content:string;status:string};
function xml(bytes:Uint8Array) { return new DOMParser().parseFromString(new TextDecoder().decode(bytes),'application/xml'); }
export async function extractFile(file:File):Promise<Extracted> {
  const ext=file.name.split('.').pop()?.toLowerCase();
  if(['txt','md','csv','tsv'].includes(ext||''))return {content:(await file.text()).slice(0,120000),status:'ready'};
  if(file.type.startsWith('image/'))return {content:'',status:'metadata'};
  if(ext==='pdf') {
    const pdfjs=await import('pdfjs-dist');
    pdfjs.GlobalWorkerOptions.workerSrc='/pdf.worker.min.mjs';
    const task=pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer()),useSystemFonts:true});
    const pdf=await task.promise;
    let content='';const count=Math.min(pdf.numPages,80);
    for(let i=1;i<=count;i++){const page=await pdf.getPage(i),text=await page.getTextContent();content+=`\n[${i}쪽]\n`+text.items.map(item=>'str'in item?item.str:'').join(' ');if(content.length>120000)break;}
    const ready=content.replace(/\[\d+쪽\]/g,'').trim().length>0;
    await task.destroy();return {content:ready?content.slice(0,120000):'',status:ready?'ready':'metadata'};
  }
  if(ext==='docx'||ext==='xlsx') {
    const {unzipSync}=await import('fflate');
    let total=0;
    const zip=unzipSync(new Uint8Array(await file.arrayBuffer()),{filter:entry=>{
      const relevant=ext==='docx'?entry.name==='word/document.xml':/^xl\/(sharedStrings\.xml|worksheets\/sheet\d+\.xml)$/.test(entry.name);
      if(!relevant)return false;
      total+=entry.originalSize;if(total>24*1024*1024)throw new Error('압축을 푼 문서가 너무 커요. 파일을 나눠서 올려 주세요.');
      return true;
    }});
    if(ext==='docx'){
      if(!zip['word/document.xml'])throw new Error('DOCX 문서 내용을 읽을 수 없어요.');
      const doc=xml(zip['word/document.xml']);
      const content=[...doc.getElementsByTagName('w:p')].map(p=>[...p.getElementsByTagName('w:t')].map(t=>t.textContent||'').join('')).join('\n').slice(0,120000);
      return {content,status:content.trim()?'ready':'metadata'};
    }
    const shared=zip['xl/sharedStrings.xml']?[...xml(zip['xl/sharedStrings.xml']).getElementsByTagName('si')].map(el=>el.textContent||''):[];
    let content='';
    for(const key of Object.keys(zip).filter(k=>k.startsWith('xl/worksheets/')).sort()){
      content+=`\n[${key.split('/').pop()?.replace('.xml','')}]\n`;
      const doc=xml(zip[key]);
      for(const row of [...doc.getElementsByTagName('row')]) {
        content+=[...row.getElementsByTagName('c')].map(cell=>{
          const type=cell.getAttribute('t'),v=cell.getElementsByTagName('v')[0]?.textContent||'';
          return type==='s'?shared[+v]||'':type==='inlineStr'?cell.getElementsByTagName('is')[0]?.textContent||'':v;
        }).join('\t')+'\n';
        if(content.length>120000)break;
      }
      if(content.length>120000)break;
    }
    return {content:content.slice(0,120000),status:content.trim()?'ready':'metadata'};
  }
  return {content:'',status:'metadata'};
}
