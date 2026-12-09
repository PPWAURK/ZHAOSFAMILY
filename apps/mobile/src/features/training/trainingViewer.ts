import type { AuthUser } from "@zhao/types";

import type { TrainingPlanMaterial } from "@/features/training/trainingTypes";

export function isImageMaterial(material: TrainingPlanMaterial | null): boolean {
  if (!material) return false;

  return (
    material.type.toLowerCase() === "image" || material.mimeType.toLowerCase().startsWith("image/")
  );
}

export function isVideoMaterial(material: TrainingPlanMaterial | null): boolean {
  if (!material) return false;

  return (
    material.type.toLowerCase() === "video" || material.mimeType.toLowerCase().startsWith("video/")
  );
}

export function isPdfMaterial(material: TrainingPlanMaterial | null): boolean {
  if (!material) return false;

  return (
    material.type.toLowerCase() === "pdf" || material.mimeType.toLowerCase() === "application/pdf"
  );
}

export type VideoViewerMessage = {
  kind: "video";
  positionPct: number;
  watchedPct: number;
  ended: boolean;
};

export type PdfViewerMessage = {
  kind: "pdf";
  maxPage: number;
  numPages: number;
  readSeconds: number;
};

export type ViewerMessage = VideoViewerMessage | PdfViewerMessage;

export type PdfWatermarkIdentity = {
  email: string;
  name: string;
};

export function buildPdfWatermarkIdentity(user: AuthUser): PdfWatermarkIdentity {
  const composedName = [user.familyName || user.lastName, user.givenName || user.firstName]
    .filter(Boolean)
    .join(" ")
    .trim();

  return {
    name: composedName || user.name?.trim() || "-",
    email: user.email?.trim() || "-",
  };
}

const VIEWER_MESSAGE_SOURCE = "zhao-training-viewer";

export function parseViewerMessage(rawData: string): ViewerMessage | null {
  try {
    const data = JSON.parse(rawData) as Record<string, unknown>;

    if (data.source !== VIEWER_MESSAGE_SOURCE) return null;

    if (data.kind === "video") {
      return {
        kind: "video",
        positionPct: Number(data.positionPct) || 0,
        watchedPct: Number(data.watchedPct) || 0,
        ended: data.ended === true,
      };
    }

    if (data.kind === "pdf") {
      return {
        kind: "pdf",
        maxPage: Number(data.maxPage) || 0,
        numPages: Number(data.numPages) || 0,
        readSeconds: Number(data.readSeconds) || 0,
      };
    }

    return null;
  } catch {
    return null;
  }
}

// The tracking script only counts small timeupdate deltas as watched time, so
// seeking ahead does not inflate the watched percentage.
export function buildVideoPlayerHtml(
  videoFileUri: string,
  startPct: number,
  canSeek = false,
  shouldAutoplay = true,
): string {
  return `<!DOCTYPE html>
<html style="height:100%">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<style>
*{box-sizing:border-box;margin:0;padding:0}
html,body{height:100%;background:#000;overflow:hidden;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}
body{display:flex;align-items:center;justify-content:center}
video{max-width:100%;max-height:100%;width:100%;height:100%;object-fit:contain}
#feedback{align-items:center;background:rgba(10,10,10,.6);color:#fff;display:flex;flex-direction:column;gap:6px;justify-content:center;left:50%;min-height:76px;min-width:76px;opacity:0;padding:12px;pointer-events:none;position:fixed;top:50%;transform:translate(-50%,-50%) scale(.92);transition:opacity 160ms ease-out,transform 160ms ease-out}
#feedback.visible{opacity:1;transform:translate(-50%,-50%) scale(1)}
#feedback-icon{font-family:system-ui,sans-serif;font-size:30px;font-weight:700;line-height:1}
#feedback-label{font-family:system-ui,sans-serif;font-size:12px;font-weight:700;line-height:1}
#seek{accent-color:#c11616;bottom:18px;display:block;height:24px;left:18px;position:fixed;width:calc(100% - 36px)}
@media (prefers-reduced-motion:reduce){#feedback{transition:none}}
</style>
</head>
<body>
<video ${shouldAutoplay ? "autoplay" : ""} preload="auto" playsinline webkit-playsinline disablePictureInPicture src="${videoFileUri}"></video>
<div id='feedback' aria-live='polite'>
  <span id='feedback-icon'></span>
  <span id='feedback-label'></span>
</div>
<input id='seek' type='range' min='0' max='100' value='0' aria-label='Seek' hidden>
<script>
(function(){
  var video=document.querySelector('video');
  var feedback=document.getElementById('feedback');
  var feedbackIcon=document.getElementById('feedback-icon');
  var feedbackLabel=document.getElementById('feedback-label');
  var seek=document.getElementById('seek');
  var seekingEnabled=${JSON.stringify(canSeek)};
  var watchedSeconds=0,lastTime=null,maxPosition=0,duration=0,lastReportedAt=0;
  var longPressTimer=0,feedbackTimer=0,isLongPress=false,isLongPressAttempt=false,isGestureMoved=false,startX=0,startY=0;
  function showFeedback(icon,label,persistent){
    feedbackIcon.textContent=icon;
    feedbackLabel.textContent=label;
    feedback.classList.add('visible');
    window.clearTimeout(feedbackTimer);
    if(!persistent){feedbackTimer=window.setTimeout(function(){feedback.classList.remove('visible');},460);}
  }
  function clearLongPressTimer(){
    if(longPressTimer){window.clearTimeout(longPressTimer);longPressTimer=0;}
  }
  function getTouchPoint(event){
    return event.touches&&event.touches[0]||event.changedTouches&&event.changedTouches[0]||null;
  }
  function togglePlayback(){
    if(video.paused){
      video.play().then(function(){showFeedback('▶','',false);}).catch(function(){});
      return;
    }
    video.pause();
    showFeedback('Ⅱ','',false);
  }
  window.__zhaoTrainingVideoPlayer={
    setPlaybackActive:function(isActive){
      if(isActive){video.play().catch(function(){});return;}
      video.pause();
    },
    release:function(){
      video.pause();
      video.removeAttribute('src');
      video.load();
    }
  };
  function startGesture(event){
    var point=getTouchPoint(event);
    if(!point)return;
    startX=point.clientX;
    startY=point.clientY;
    isGestureMoved=false;
    isLongPress=false;
    isLongPressAttempt=false;
    clearLongPressTimer();
    longPressTimer=window.setTimeout(function(){
      isLongPressAttempt=true;
      if(video.readyState<3){
        showFeedback('…','',false);
        return;
      }
      isLongPress=true;
      video.playbackRate=2;
      if(video.paused){video.play().catch(function(){});}
      showFeedback('2×','',true);
    },420);
  }
  function moveGesture(event){
    var point=getTouchPoint(event);
    if(!point)return;
    if(Math.abs(point.clientX-startX)>12||Math.abs(point.clientY-startY)>12){
      isGestureMoved=true;
      clearLongPressTimer();
    }
  }
  function endGesture(){
    clearLongPressTimer();
    if(isLongPress){
      isLongPress=false;
      isLongPressAttempt=false;
      video.playbackRate=1;
      showFeedback('1×','',false);
      return;
    }
    if(!isLongPressAttempt&&!isGestureMoved)togglePlayback();
    isLongPressAttempt=false;
  }
  if(seekingEnabled){
    seek.hidden=false;
    seek.addEventListener('input',function(){
      if(duration){video.currentTime=duration*Number(seek.value)/100;}
    });
    ['touchstart','touchmove','touchend','touchcancel'].forEach(function(eventName){
      seek.addEventListener(eventName,function(event){event.stopPropagation();},{passive:true});
    });
  }
  function post(ended){
    if(!window.ReactNativeWebView||!duration)return;
    window.ReactNativeWebView.postMessage(JSON.stringify({
      source:${JSON.stringify(VIEWER_MESSAGE_SOURCE)},
      kind:'video',
      positionPct:Math.min(100,Math.round(maxPosition/duration*1000)/10),
      watchedPct:Math.min(100,Math.round(watchedSeconds/duration*1000)/10),
      ended:!!ended
    }));
  }
  video.addEventListener('loadedmetadata',function(){
    duration=video.duration||0;
    var startPct=${JSON.stringify(startPct)};
    if(duration&&startPct>0&&startPct<95){video.currentTime=duration*startPct/100;}
    post(false);
  });
  video.addEventListener('timeupdate',function(){
    if(!duration&&video.duration){duration=video.duration;}
    var t=video.currentTime;
    if(lastTime!==null){var delta=t-lastTime;if(delta>0&&delta<2){watchedSeconds+=delta;}}
    lastTime=t;
    if(t>maxPosition)maxPosition=t;
    if(seekingEnabled&&duration){seek.value=String(Math.round(t/duration*100));}
    if(Date.now()-lastReportedAt>=400){
      lastReportedAt=Date.now();
      post(false);
    }
  });
  video.addEventListener('seeked',function(){lastTime=video.currentTime;});
  video.addEventListener('pause',function(){post(false);});
  video.addEventListener('ended',function(){post(true);});
  document.addEventListener('touchstart',startGesture,{passive:true});
  document.addEventListener('touchmove',moveGesture,{passive:true});
  document.addEventListener('touchend',endGesture,{passive:true});
  document.addEventListener('touchcancel',function(){
    clearLongPressTimer();
    if(isLongPress){
      isLongPress=false;
      video.playbackRate=1;
      feedback.classList.remove('visible');
    }
    isLongPressAttempt=false;
  },{passive:true});
})();
</script>
</body>
</html>`;
}

// Both platforms render PDFs with pdf.js: the Android System WebView can't
// render PDFs inline, and the iOS native <embed> viewer gives no way to track
// reading position. The PDF bytes are injected as base64 and decoded
// in-memory — the document never leaves the device; only the (public) pdf.js
// library is fetched.
// First paint uses the device ratio (capped); pinch-zoom re-renders the visible
// pages up to PDF_MAX_PIXEL_RATIO, never exceeding the per-canvas pixel budget.
// Library files sit next to pdf-viewer.html (see pdfJsAssets.ts).
export const PDFJS_LIB_FILE_NAME = "pdf.min.js";
export const PDFJS_WORKER_FILE_NAME = "pdf.worker.min.js";
const PDF_BASE_PIXEL_RATIO_CAP = 3;
const PDF_MAX_PIXEL_RATIO = 8;
const PDF_MAX_CANVAS_PIXELS = 8_000_000;
const PDF_REFRESH_DEBOUNCE_MS = 250;

export function buildPdfViewerHtml(
  base64Data: string,
  watermarkIdentity?: PdfWatermarkIdentity,
): string {
  const serializeForInlineScript = (value: string): string =>
    JSON.stringify(value).replace(/</g, "\\u003c");
  const serializedWatermarkName = serializeForInlineScript(watermarkIdentity?.name ?? "");
  const serializedWatermarkEmail = serializeForInlineScript(watermarkIdentity?.email ?? "");
  const shouldRenderWatermark = watermarkIdentity ? "true" : "false";

  return `<!DOCTYPE html>
<html style="height:100%">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=4,minimum-scale=1">
<style>
*{margin:0;padding:0;box-sizing:border-box}
html,body{min-height:100%;background:#525659}
#pages{display:flex;flex-direction:column;align-items:center;gap:8px;padding:8px}
.page{position:relative;max-width:100%;background:#fff;box-shadow:0 1px 6px rgba(0,0,0,.4)}
.page canvas{display:block;max-width:100%;height:auto}
.watermark{position:absolute;left:50%;display:flex;flex-direction:column;align-items:center;gap:4px;color:rgba(96,38,38,.5);font-family:sans-serif;pointer-events:none;transform:translate(-50%,-50%) rotate(-32deg);white-space:nowrap}
.watermark--top{top:18%}.watermark--middle{top:50%}.watermark--bottom{top:82%}
.watermark-name{font-size:18px;font-weight:600;letter-spacing:2px}.watermark-email{font-size:16px;font-weight:500;letter-spacing:1px}
#err{display:none;color:#fff;font-family:sans-serif;font-size:14px;line-height:1.5;padding:24px;text-align:center}
</style>
</head>
<body>
<div id="pages"></div>
<div id="err"></div>
<script src="${PDFJS_LIB_FILE_NAME}"></script>
<script>
(function(){
  var maxPage=0,numPages=0,readSeconds=0,lastSent='';
  function send(){
    if(!window.ReactNativeWebView||!numPages)return;
    var message=JSON.stringify({
      source:${JSON.stringify(VIEWER_MESSAGE_SOURCE)},
      kind:'pdf',
      maxPage:maxPage,
      numPages:numPages,
      readSeconds:readSeconds
    });
    if(message===lastSent)return;
    lastSent=message;
    window.ReactNativeWebView.postMessage(message);
  }
  setInterval(function(){
    readSeconds++;
    send();
  },1000);
  var observer=new IntersectionObserver(function(entries){
    entries.forEach(function(entry){
      if(!entry.isIntersecting)return;
      var page=Number(entry.target.getAttribute('data-page'))||0;
      if(page>maxPage){maxPage=page;send();}
    });
  },{threshold:0.4});
  function showError(message){
    var el=document.getElementById('err');
    el.textContent=message;
    el.style.display='block';
  }
  window.onerror=function(m){showError('PDF error: '+m);return true;};
  try{
    if(!window.pdfjsLib){showError('PDF library failed to load.');return;}
    pdfjsLib.GlobalWorkerOptions.workerSrc=new URL(${JSON.stringify(PDFJS_WORKER_FILE_NAME)},window.location.href).href;
    var raw=atob(${JSON.stringify(base64Data)});
    var bytes=new Uint8Array(raw.length);
    for(var i=0;i<raw.length;i++){bytes[i]=raw.charCodeAt(i);}
    var deviceRatio=window.devicePixelRatio||1;
    var baseRatio=Math.min(deviceRatio,${PDF_BASE_PIXEL_RATIO_CAP});
    var maxWidth=Math.min(window.innerWidth-16,1000);
    var entries=[];
    var queue=Promise.resolve();
    function enqueue(task){queue=queue.then(task).catch(function(){});}
    // Keeps one canvas under the pixel budget so a pinch-zoomed page cannot exhaust WebView memory.
    function fitRatio(viewport,wanted){
      var budget=Math.sqrt(${PDF_MAX_CANVAS_PIXELS}/(viewport.width*viewport.height));
      return Math.max(1,Math.min(wanted,${PDF_MAX_PIXEL_RATIO},budget));
    }
    // Renders into a fresh canvas and swaps it in, so the old bitmap stays visible until the sharp one is ready.
    function drawPage(entry,wanted){
      var ratio=fitRatio(entry.viewport,wanted);
      if(entry.canvas&&Math.abs(ratio-entry.ratio)<0.01)return Promise.resolve();
      var canvas=document.createElement('canvas');
      var ctx=canvas.getContext('2d');
      canvas.width=Math.floor(entry.viewport.width*ratio);
      canvas.height=Math.floor(entry.viewport.height*ratio);
      canvas.style.width=entry.viewport.width+'px';
      canvas.style.height=entry.viewport.height+'px';
      ctx.scale(ratio,ratio);
      return entry.page.render({canvasContext:ctx,viewport:entry.viewport}).promise.then(function(){
        if(!entry.isNear){canvas.width=0;canvas.height=0;return;}
        var previous=entry.canvas;
        if(previous&&previous.parentNode===entry.element){entry.element.replaceChild(canvas,previous);previous.width=0;previous.height=0;}
        else{entry.element.insertBefore(canvas,entry.element.firstChild);}
        entry.canvas=canvas;
        entry.ratio=ratio;
      });
    }
    // Only pages near the viewport keep a canvas; far pages drop theirs so long documents cannot exhaust WebView memory during fast scrolling.
    function releaseCanvas(entry){
      var canvas=entry.canvas;
      if(!canvas)return;
      entry.canvas=null;
      entry.ratio=0;
      if(canvas.parentNode)canvas.parentNode.removeChild(canvas);
      canvas.width=0;
      canvas.height=0;
    }
    function refreshSharpness(){
      var viewportScale=window.visualViewport&&window.visualViewport.scale||1;
      var zoomedRatio=viewportScale>1.05?deviceRatio*viewportScale:baseRatio;
      entries.forEach(function(entry){
        if(!entry.isNear){releaseCanvas(entry);return;}
        var wanted=entry.isVisible?Math.max(baseRatio,zoomedRatio):baseRatio;
        if(Math.abs(fitRatio(entry.viewport,wanted)-entry.ratio)<0.01)return;
        enqueue(function(){return entry.isNear?drawPage(entry,wanted):null;});
      });
    }
    var refreshTimer=0;
    function scheduleRefresh(){
      window.clearTimeout(refreshTimer);
      refreshTimer=window.setTimeout(refreshSharpness,${PDF_REFRESH_DEBOUNCE_MS});
    }
    if(window.visualViewport){window.visualViewport.addEventListener('resize',scheduleRefresh);}
    var visibilityObserver=new IntersectionObserver(function(items){
      items.forEach(function(item){
        var entry=entries[Number(item.target.getAttribute('data-page'))-1];
        if(entry){entry.isVisible=item.isIntersecting;}
      });
      scheduleRefresh();
    },{rootMargin:'50% 0px'});
    var nearObserver=new IntersectionObserver(function(items){
      items.forEach(function(item){
        var entry=entries[Number(item.target.getAttribute('data-page'))-1];
        if(entry){entry.isNear=item.isIntersecting;}
      });
      scheduleRefresh();
    },{rootMargin:'100% 0px'});
    pdfjsLib.getDocument({data:bytes}).promise.then(function(pdf){
      numPages=pdf.numPages;
      send();
      var container=document.getElementById('pages');
      var chain=Promise.resolve();
      for(var p=1;p<=pdf.numPages;p++){
        (function(pageNum){
          chain=chain.then(function(){
            return pdf.getPage(pageNum).then(function(page){
              var base=page.getViewport({scale:1});
              var viewport=page.getViewport({scale:maxWidth/base.width});
              var pageElement=document.createElement('div');
              pageElement.className='page';
              pageElement.style.width=viewport.width+'px';
              pageElement.style.height=viewport.height+'px';
              pageElement.setAttribute('data-page',String(pageNum));
              if(${shouldRenderWatermark})['top','middle','bottom'].forEach(function(position){
                var watermark=document.createElement('div');
                watermark.className='watermark watermark--'+position;
                var watermarkName=document.createElement('span');
                watermarkName.className='watermark-name';
                watermarkName.textContent=${serializedWatermarkName};
                var watermarkEmail=document.createElement('span');
                watermarkEmail.className='watermark-email';
                watermarkEmail.textContent=${serializedWatermarkEmail};
                watermark.appendChild(watermarkName);
                watermark.appendChild(watermarkEmail);
                pageElement.appendChild(watermark);
              });
              var entry={element:pageElement,page:page,viewport:viewport,canvas:null,ratio:0,isVisible:false,isNear:false};
              entries[pageNum-1]=entry;
              container.appendChild(pageElement);
              observer.observe(pageElement);
              visibilityObserver.observe(pageElement);
              nearObserver.observe(pageElement);
              return null;
            });
          });
        })(p);
      }
      return chain.then(scheduleRefresh);
    }).catch(function(e){showError('Cannot render PDF: '+(e&&e.message?e.message:e));});
  }catch(e){showError('Cannot open PDF: '+(e&&e.message?e.message:e));}
})();
</script>
</body>
</html>`;
}
