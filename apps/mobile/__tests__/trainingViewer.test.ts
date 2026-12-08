import { buildPdfViewerHtml, buildVideoPlayerHtml } from "@/features/training/trainingViewer";

describe("PDF training viewer", () => {
  it("renders a non-interactive watermark above every PDF page", () => {
    const html = buildPdfViewerHtml("dGVzdA==", {
      name: "张三",
      email: "zhangsan@example.com",
    });

    expect(html).toContain("张三");
    expect(html).toContain("zhangsan@example.com");
    expect(html).toContain("['top','middle','bottom']");
    expect(html).toContain("watermark--top");
    expect(html).toContain("watermark--middle");
    expect(html).toContain("watermark--bottom");
    expect(html).toContain("pointer-events:none");
    expect(html).toContain("pageElement.appendChild(watermark)");
  });

  it("escapes watermark text before placing it in the viewer script", () => {
    const html = buildPdfViewerHtml("dGVzdA==", {
      name: "</script><script>alert(1)</script>",
      email: "zhangsan@example.com",
    });

    expect(html).toContain("\\u003c/script>");
    expect(html).not.toContain("</script><script>alert(1)</script>");
  });

  it("caps the canvas pixel ratio and per-canvas pixel budget", () => {
    const html = buildPdfViewerHtml("dGVzdA==");

    expect(html).toContain("var baseRatio=Math.min(deviceRatio,3);");
    expect(html).toContain("Math.sqrt(8000000/(viewport.width*viewport.height))");
  });

  it("only keeps canvases for pages near the viewport and releases the rest", () => {
    const html = buildPdfViewerHtml("dGVzdA==");

    expect(html).toContain("rootMargin:'100% 0px'");
    expect(html).toContain("function releaseCanvas(entry)");
    expect(html).toContain("if(!entry.isNear){releaseCanvas(entry);return;}");
  });

  it("does not pre-render every page at load time", () => {
    const html = buildPdfViewerHtml("dGVzdA==");

    expect(html).not.toContain("return drawPage(entry,baseRatio);");
    expect(html).toContain(
      "enqueue(function(){return entry.isNear?drawPage(entry,wanted):null;});",
    );
  });

  it("re-renders visible pages at a higher ratio after pinch zoom", () => {
    const html = buildPdfViewerHtml("dGVzdA==");

    expect(html).toContain("window.visualViewport.addEventListener('resize',scheduleRefresh)");
  });

  it("loads the bundled pdf.js files instead of a CDN", () => {
    const html = buildPdfViewerHtml("dGVzdA==");

    expect(html).toContain('<script src="pdf.min.js"></script>');
    expect(html).toContain('"pdf.worker.min.js"');
    expect(html).not.toContain("cdnjs");
  });

  it("can render PDFs without a watermark for non-training previews", () => {
    const html = buildPdfViewerHtml("dGVzdA==");

    expect(html).toContain("if(false)['top','middle','bottom'].forEach");
  });
});

describe("video training viewer", () => {
  it("uses custom tap and long-press controls instead of native controls", () => {
    const html = buildVideoPlayerHtml("file:///training.mp4", 0);

    expect(html).not.toContain("<video controls");
    expect(html).toContain("video.playbackRate=2");
    expect(html).toContain("if(video.paused){video.play()");
    expect(html).toContain("document.addEventListener('touchstart'");
    expect(html).toContain("document.addEventListener('touchend'");
    expect(html).toContain("Date.now()-lastReportedAt>=400");
  });

  it("only exposes the seek control for completed materials", () => {
    const incompleteHtml = buildVideoPlayerHtml("file:///training.mp4", 0);
    const completedHtml = buildVideoPlayerHtml("file:///training.mp4", 0, true);

    expect(incompleteHtml).toContain("var seekingEnabled=false;");
    expect(completedHtml).toContain("var seekingEnabled=true;");
  });
});
