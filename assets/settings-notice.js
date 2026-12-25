// 显示设置提示。
(function settingsNotice(){
  const toast=document.getElementById('toast')
  if(!toast) return
  const home=toast.parentNode
  // 更新当前视图。
  function update(){
    const modal=document.querySelector('dialog:modal')
    if(!toast.showPopover){
      const target=modal && toast.hasChildNodes() ? modal : home
      if(toast.parentNode!==target) target.append(toast)
      return
    }
    if(modal && toast.hasChildNodes()){
      toast.popover='manual'
      if(!toast.matches(':popover-open')) toast.showPopover()
    }else if(toast.hasAttribute('popover')){
      toast.hidePopover()
      toast.removeAttribute('popover')
    }
  }
  new MutationObserver(update).observe(toast,{childList:true})
  new MutationObserver(update).observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']})
})();
