import type {Kind} from './shared';
const extensions={document:['pdf','docx','txt','md'],sheet:['xlsx','csv','tsv'],image:['jpg','jpeg','png','webp','gif','avif']} as const;
export const acceptedFiles=Object.values(extensions).flat().map(ext=>`.${ext}`).join(',');
export function detectFileKind(name:string):'document'|'sheet'|'image'|null {
  const ext=name.split('.').pop()?.toLowerCase();
  for(const [kind,values] of Object.entries(extensions))if((values as readonly string[]).includes(ext||''))return kind as 'document'|'sheet'|'image';
  return null;
}
export function inputLink(value:string):string|null {
  const text=value.trim();if(!text||/\s/.test(text))return null;
  const candidate=/^www\./i.test(text)?`https://${text}`:text;
  try{const url=new URL(candidate);return ['http:','https:'].includes(url.protocol)?url.toString():null;}catch{return null;}
}
