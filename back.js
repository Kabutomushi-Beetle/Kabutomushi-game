// 各ゲームの左端に出る「一覧へ戻る」タブ。誤タップで抜けないよう、2回タップで戻る。
(function(){
  if(window.top!==window) return;
  var host=document.createElement('div');
  host.style.cssText='all:initial;position:fixed;left:0;top:50%;z-index:2147483647;transform:translateY(-50%)';
  var r=host.attachShadow({mode:'open'});
  r.innerHTML='<style>div{display:flex;font:700 14px/1 "Hiragino Sans","Noto Sans JP",sans-serif}button,a{height:48px;border:0;margin:0;background:#fff;color:#14212b;display:flex;align-items:center;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}button{width:20px;padding:0;justify-content:center;opacity:.45;border-radius:0 6px 6px 0;box-shadow:0 0 0 1px #14212b}a{padding:0 16px;text-decoration:none;box-shadow:0 0 0 1px #14212b}.o button{opacity:1}a[hidden]{display:none}:focus-visible{outline:3px solid #2f7fe0}</style><div><a href="../../index.html" hidden>一覧へ戻る</a><button type="button" aria-label="一覧へ戻るボタンを出す" aria-expanded="false"><svg width="10" height="16" viewBox="0 0 10 16" aria-hidden="true"><path d="M8 2 2 8l6 6" fill="none" stroke="currentColor" stroke-width="2.5"/></svg></button></div>';
  var d=r.querySelector('div'),a=r.querySelector('a'),b=r.querySelector('button'),t;
  function set(o){a.hidden=!o;d.className=o?'o':'';b.setAttribute('aria-expanded',o);clearTimeout(t);if(o)t=setTimeout(function(){set(false)},5000)}
  b.addEventListener('click',function(){set(a.hidden);b.blur()});
  // タブの操作がゲーム側に伝わらないようにする
  ['pointerdown','pointerup','pointermove','mousedown','mouseup','touchstart','touchmove','touchend','click','keydown','keyup'].forEach(function(e){host.addEventListener(e,function(v){v.stopPropagation()},{passive:true})});
  document.documentElement.appendChild(host);
})();
