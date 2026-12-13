/* تهيئة مبكرة: الثيم + علامة JS قبل أول رسم لمنع الوميض.
   وحماية من وضع الموقع داخل إطار بموقع ثاني (clickjacking). */
(function(){
  if (window.top !== window.self) { try { window.top.location.replace(window.location.href); } catch (e) { document.documentElement.style.display = 'none'; } }
  var d=document.documentElement;d.classList.add('js');try{var v=localStorage.getItem('taj_theme');d.dataset.theme=v==='light'?'light':'dark'}catch(e){d.dataset.theme='dark'}
})();
