(function(root){
  'use strict';
  // The sky is in the painting. This only joins the days that have records.
  function mount(stage,getPoints){
    const canvas=document.createElement('canvas');canvas.className='observatory-sky';canvas.setAttribute('aria-hidden','true');stage.prepend(canvas);
    const g=canvas.getContext('2d');
    function redraw(){
      const r=stage.getBoundingClientRect(),dpr=Math.min(root.devicePixelRatio||1,2);canvas.width=Math.round(r.width*dpr);canvas.height=Math.round(r.height*dpr);
      g.setTransform(dpr,0,0,dpr,0,0);const points=getPoints();if(points.length<2)return;
      g.strokeStyle=getComputedStyle(document.documentElement).getPropertyValue('--w-gold').trim();g.lineWidth=2;g.globalAlpha=.7;g.beginPath();
      points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.stroke();
    }
    redraw();
    return {redraw,destroy(){canvas.remove();}};
  }
  root.NudgeObservatoryLife=Object.freeze({mount});
})(typeof globalThis!=='undefined'?globalThis:this);
