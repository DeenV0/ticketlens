// Minimal uncompressed ZIP with OOXML inline strings. User text is never a formula.
function archive(entries){
  const encoder=new TextEncoder(),local=[],central=[]
  const le=(n,count=4)=>Array.from({length:count},(_,i)=>(n>>>(8*i))&255)
  const word=n=>le(n,2)
  let offset=0,size=0
  const lut=Array.from({length:256},(_,v)=>{
    for(let i=0;i<8;i++)v=v&1?(v>>>1)^0xedb88320:v>>>1
    return v
  })
  for(const [name,xml] of Object.entries(entries)){
    const filename=encoder.encode(name),bytes=encoder.encode(xml)
    let crc=-1
    for(const b of bytes)crc=(crc>>>8)^lut[(crc^b)&255]
    const fields=[...word(20),...word(0),...word(0),...word(0),...word(33),...le(~crc),...le(bytes.length),...le(bytes.length),...word(filename.length),...word(0)]
    const header=new Uint8Array([80,75,3,4,...fields,...filename])
    const center=new Uint8Array([80,75,1,2,...word(20),...fields,...word(0),...word(0),...word(0),...le(0),...le(offset),...filename])
    local.push(header,bytes);central.push(center);offset+=header.length+bytes.length;size+=center.length
  }
  const end=new Uint8Array([80,75,5,6,...le(0),...word(central.length),...word(central.length),...le(size),...le(offset),...word(0)])
  return new Blob([...local,...central,end],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})
}
function workbook(sheets){
  const ns='http://schemas.openxmlformats.org/',rel=ns+'officeDocument/2006/relationships'
  const ss=ns+'spreadsheetml/2006/main',mime='application/vnd.openxmlformats-officedocument.spreadsheetml.'
  const escape=x=>String(x??'').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
  const relationships=items=>'<Relationships xmlns="'+ns+'package/2006/relationships">'+items.map(([type,path],i)=>`<Relationship Id="rId${i+1}" Type="${rel}/${type}" Target="${path}"/>`).join('')+'</Relationships>'
  const names=Object.keys(sheets)
  const files={
    '[Content_Types].xml':`<Types xmlns="${ns}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${mime}sheet.main+xml"/>`+names.map((n,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="${mime}worksheet+xml"/>`).join('')+'</Types>',
    '_rels/.rels':relationships([['officeDocument','xl/workbook.xml']]),
    'xl/workbook.xml':`<workbook xmlns="${ss}" xmlns:r="${rel}"><sheets>`+names.map((n,i)=>`<sheet name="${escape(n)}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('')+'</sheets></workbook>',
    'xl/_rels/workbook.xml.rels':relationships(names.map((n,i)=>['worksheet','worksheets/sheet'+(i+1)+'.xml']))
  }
  names.forEach((name,i)=>{
    const rows=sheets[name]
    const body=rows.map((row,j)=>'<row r="'+(j+1)+'">'+row.map((v,k)=>{
      const ref=String.fromCharCode(65+k)+(j+1)
      return typeof v==='number'?`<c r="${ref}"><v>${v}</v></c>`:`<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${escape(v)}</t></is></c>`
    }).join('')+'</row>').join('')
    files['xl/worksheets/sheet'+(i+1)+'.xml']=`<worksheet xmlns="${ss}"><cols><col min="1" max="20" width="22" customWidth="1"/></cols><sheetData>${body}</sheetData></worksheet>`
  })
  return archive(files)
}
if(typeof module!=='undefined')module.exports=workbook
