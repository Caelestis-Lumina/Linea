// Rasterize the original vector at each Windows icon size and pack the PNG entries.
const fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
(async()=>{
 const brand=path.join(__dirname,'../assets/brand');
 const svg=fs.readFileSync(path.join(brand,'linea.svg'),'utf8');
 const sizes=[16,20,24,32,40,48,64,96,128,256];
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
  const p=await browser.newPage({viewport:{width:620,height:300}});
  const parts=[];
  for(const size of sizes){
   const url=await p.evaluate(async({svg,size})=>{
    const img=new Image();
    const source=size<40 ? svg.replace('<path id="capital"','<path stroke="#fff6de" stroke-width="2" id="capital"')
      .replace('y="59"','y="56"').replace('y="69"','y="70"').replaceAll('height="4.5"','height="7"') : svg;
    img.src='data:image/svg+xml,'+encodeURIComponent(source);
    await img.decode();
    const c=document.createElement('canvas');c.width=c.height=size;
    const g=c.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(img,0,0,size,size);
    const el=img.cloneNode(true);el.style.width=el.style.height=size+'px';
    if([16,24,32,48,128,256].includes(size)){
     const view=document.createElement('img');view.src=c.toDataURL();
     document.body.style.cssText='margin:0;display:flex;align-items:center;justify-content:center;gap:15px;height:300px;background:#f7f4ee';
     document.body.appendChild(view);
    }
    return c.toDataURL().split(',')[1];
   },{svg,size});
   parts.push(Buffer.from(url,'base64'));
  }
  const header=Buffer.alloc(6+sizes.length*16);
  header.writeUInt16LE(1,2);header.writeUInt16LE(sizes.length,4);
  let pos=header.length;
  sizes.forEach((n,i)=>{
   const j=6+16*i;header[j]=header[j+1]=n%256;
   header.writeUInt16LE(1,j+4);header.writeUInt16LE(32,j+6);
   header.writeUInt32LE(parts[i].length,j+8);header.writeUInt32LE(pos,j+12);pos+=parts[i].length;
  });
  fs.writeFileSync(path.join(brand,'app.ico'),Buffer.concat([header,...parts]));
  await p.screenshot({path:path.join(__dirname,'../docs/images/linea-icon.png')});
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
