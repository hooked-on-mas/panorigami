// The sample photo: a picture in the style of cut paper of a real place, all the way round. It is Arakurayama Sengen Park
// above the shrine Arakura Fuji Sengen in Fujiyoshida, Japan, in April, when the cherry trees are in flower.
// The viewer floats above the long stairs and looks at Mount Fuji: the gate is in front, the five-storied pagoda behind.
// A program drew it, sheet by sheet, without any photo. That takes seconds and a graphics chip, so the page has the result.
export async function loadSample(){
 const img=new Image();img.src='img/sample.webp';
 try{await img.decode();return img}
 // Without the picture the page still works, with a model of plain paper.
 catch{const c=document.createElement('canvas');c.width=2048;c.height=1024;return c}
}
