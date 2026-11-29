const targets=[0,3,0],inbound=[2,2,1],points=[[91,123],[220,123],[220,46]];
const offsets=[[1,0],[0,1],[-1,0],[0,-1]];
export function createRouter(){
  let dialog,release=null,gameKeys=null;
  const directions=[1,0,3];
  function close(){
    if(!dialog?.open)return;
    dialog.close();
    if(RPG.survKey===key)RPG.survKey=gameKeys;
    gameKeys=null;
    RPG.api.setPause(false);RPG.sv.V.keys={};RPG.sv.V.joy=null;
    release=null;
  }
  function key(e,down){
    if(!dialog?.open)return;
    if(e.code==='Escape'){e.preventDefault();if(down)close();return;}
    if(e.code==='Tab')return;
    if(down&&!e.repeat){
      if(/^Digit[123]$/.test(e.code)){e.preventDefault();rotate(Number(e.code.at(-1))-1);}
      else if(e.code==='Enter'||e.code==='Space'){e.preventDefault();document.activeElement?.click();}
    }
  }
  function repaint(){
    let reach=true;
    const line=(x,y,a,b,c,w=4)=>'<path d="M'+x+' '+y+'L'+a+' '+b+'" stroke="'+c+'" stroke-width="'+w+'" fill="none"/>';
    let svg=line(12,123,91,123,'#64edff');
    for(let i=0;i<3;i++){
      const [x,y]=points[i],[a,b]=points[i+1]||[347,46];
      reach=reach&&directions[i]===targets[i];svg+=line(x,y,a,b,reach?'#6ff5e9':'#294456');
    }
    svg+='<circle cx="12" cy="123" r="7" fill="#52f2df"/><circle cx="347" cy="46" r="9" fill="'+(reach?'#67ffe2':'#b778be')+'"/>';
    for(let i=0;i<3;i++){
      const [x,y]=points[i],[dx,dy]=offsets[directions[i]],[ix,iy]=offsets[inbound[i]];
      svg+='<circle cx="'+x+'" cy="'+y+'" r="25" fill="#111a2e" stroke="#71869d" stroke-width="2"/>';
      svg+=line(x+20*ix,y+20*iy,x,y,'#bad5df',3)+line(x,y,x+20*dx,y+20*dy,'#5df9f0',4);
      svg+='<circle cx="'+x+'" cy="'+y+'" r="4" fill="#cde9fa"/>';
    }
    dialog.querySelector('svg').innerHTML=svg;
    dialog.querySelector('[data-route-end]').disabled=!reach;
    dialog.querySelector('output').textContent=reach?'회선 연결 완료':'입력에서 반송함까지 회선을 연결하세요.';
    dialog.querySelectorAll('[data-switch]').forEach((b,i)=>b.setAttribute('aria-label',(i+1)+'번 중계기 회전, 현재 '+['오른쪽','아래','왼쪽','위'][directions[i]]));
  }
  function rotate(i){directions[i]=(directions[i]+1)%4;RPG.sv.sfx?.('click');repaint();}
  function open(done){
    if(dialog?.open)return;
    if(!dialog){
      dialog=document.createElement('dialog');dialog.className='darknet-router';dialog.setAttribute('aria-label','인편 반송망 라우팅');
      dialog.innerHTML=`<style>
        .darknet-router{box-sizing:border-box;width:min(470px,92vw);max-height:92dvh;padding:22px 24px;color:#d5eff5;background:linear-gradient(145deg,#122939,#0b0c1d 65%);border:1px solid #61b9cf;border-radius:4px;box-shadow:0 0 48px #182c44;font:600 14px/1.5 system-ui;text-align:left}
        .darknet-router::backdrop{background:#060713b0}body:has(.darknet-router[open]) #rpause{visibility:hidden}
        .darknet-router strong{font-size:21px}.darknet-router svg{display:block;width:100%;margin:8px 0;background:repeating-linear-gradient(0deg,transparent 0 14px,#49708729 15px),repeating-linear-gradient(90deg,transparent 0 14px,#49708729 15px)}
        .darknet-router button{padding:7px 10px;color:#c5fcff;border:1px solid #4b92a3;border-radius:3px;background:#18313d;font:inherit;cursor:pointer}
        .darknet-router button:focus-visible{outline:2px solid #f3c3fa}.darknet-router button:disabled{opacity:.35}.darknet-router output{display:block;color:#a7c9d5;margin-top:10px}
        .darknet-router footer{display:flex;gap:8px;justify-content:flex-end;margin-top:14px}
      </style><strong>인편 반송망</strong><output></output><svg viewBox="0 0 360 168" role="img" aria-label="중계 회선도"></svg><div><button data-switch="0">1 · 회전</button> <button data-switch="1">2 · 회전</button> <button data-switch="2">3 · 회전</button></div><footer><button data-cancel>접속 종료</button><button data-route-end>회선 개통</button></footer>`;
      document.body.append(dialog);
      dialog.addEventListener('click',e=>{
        const b=e.target.closest('button');if(!b)return;
        if(b.hasAttribute('data-switch'))rotate(+b.dataset.switch);
        else if(b.hasAttribute('data-route-end')){const done=release;close();done?.();}
        else if(b.hasAttribute('data-cancel'))close();
      });
      dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
    }
    release=done;RPG.api.setPause(true);dialog.showModal();repaint();
    gameKeys=RPG.survKey;RPG.survKey=key;
  }
  return {open,dispose(){close();dialog?.remove();}};
}
