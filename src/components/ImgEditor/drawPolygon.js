export const drawPolygon = (canvasId, options) => {
  // Default options
  var defaultOptions = {
    strokeStyle: 'rgba(102,168,255,1)',
    lineWidth: 4,
    fillColor: 'rgba(161,195,255,0.5)',
    pointRadius: 8,
  };
  options = Object.assign({}, defaultOptions, options);

  var canvas = document.getElementById(canvasId);
  var ctx = canvas.getContext('2d');
  var points = [];
  var isDrawing = false;
  var isDraggingPoint = false;
  var isDraggingPolygon = false;
  var hoverIndex = -1;
  var dragStartX = 0;
  var dragStartY = 0;

  // [FIX-POLY-LAG] Add requestAnimationFrame throttling for move events
  var moveRafId = null;
  var lastMoveEvent = null;
  // [FIX-POLY-LAG] END

  // Event listeners
  // canvas.addEventListener('mousedown', handleMouseDown);
  // canvas.addEventListener('mousemove', handleMouseMove);
  // canvas.addEventListener('mouseup', handleMouseUp);

  // [MODIFICATION] Pointer Events（支持鼠标/触摸/笔），并关闭浏览器默认手势
  canvas.style.touchAction = 'none';
  canvas.addEventListener('pointerdown', handlePointerDown, { passive: false });
  canvas.addEventListener('pointermove', handlePointerMove, { passive: false });
  canvas.addEventListener('pointerup', handlePointerUp, { passive: false });
  canvas.addEventListener('pointercancel', handlePointerUp, { passive: false });
  canvas.addEventListener('lostpointercapture', handleLostPointerCapture, { passive: false });

  // [MODIFICATION] 统一指针坐标获取，屏蔽滚动/缩放手势 & 捕获指针
  // function getOffsetXYFromEvent(ev) {
  //   // 优先使用 offsetX/offsetY；如需更稳定可改为 getBoundingClientRect 计算
  //   return { x: ev.offsetX, y: ev.offsetY };
  // }
  // ✅ 统一/稳健的坐标换算：兼容 pen/touch/mouse、CSS 缩放、DPR 等
  function getOffsetXYFromEvent(ev) {
    const rect = canvas.getBoundingClientRect();
    // 注意：这里用“视觉尺寸”换算到“画布像素尺寸”
    const scaleX = canvas.width  / rect.width;
    const scaleY = canvas.height / rect.height;
    const x = (ev.clientX - rect.left) * scaleX;
    const y = (ev.clientY - rect.top)  * scaleY;
    return { x, y };
  }

  function handlePointerDown(ev) {
    // 仅处理主键（避免二指/副键误触）
    if (ev.pointerType === 'touch' && ev.isPrimary === false) return;
    if (ev.pointerType === 'mouse' && typeof ev.button === 'number' && ev.button !== 0) return; // 只接收主键（左键/主触点）
    try { canvas.setPointerCapture(ev.pointerId); } catch(e) {}
    ev.preventDefault();
    
    const { x, y } = getOffsetXYFromEvent(ev);

    // 复用现有逻辑
    // 构造一个形似 MouseEvent 的对象给原函数用（保持旧函数完全不动）
    handleMouseDown({ offsetX: x, offsetY: y, pointerType: ev.pointerType });
  }

  function handlePointerMove(ev) {
    if (ev.pointerType === 'touch' && ev.isPrimary === false) return;
    ev.preventDefault();
    // [FIX-POLY-LAG] Start rAF throttling
    lastMoveEvent = ev; // Store the latest event
    if (moveRafId) return; // Already requested a frame

    moveRafId = requestAnimationFrame(() => {
      moveRafId = null;
      if (!lastMoveEvent) return;
    
      const { x, y } = getOffsetXYFromEvent(lastMoveEvent);
      handleMouseMove({ offsetX: x, offsetY: y, pointerType: lastMoveEvent.pointerType });
    
      lastMoveEvent = null; // Consume the event
    });
    // [FIX-POLY-LAG] END
  }

  function handlePointerUp(ev) {
    if (ev.pointerType === 'touch' && ev.isPrimary === false) return;
    // 仅对 mouse 做 release：与 pointerdown 的 setPointerCapture(mouse) 对称
      try {
        if (typeof canvas.hasPointerCapture === 'function' ? canvas.hasPointerCapture(ev.pointerId) : true) {
          canvas.releasePointerCapture(ev.pointerId);
        }
      } catch (e) { /* no-op */ }
    ev.preventDefault();
    const { x, y } = getOffsetXYFromEvent(ev);
    handleMouseUp({ offsetX: x, offsetY: y, pointerType: ev.pointerType });    
    // [FIX-POLY-LAG] Clear any pending move frame
    if (moveRafId) {
      cancelAnimationFrame(moveRafId);
      moveRafId = null;
    }
    lastMoveEvent = null;
    // [FIX-POLY-LAG] END
  }
 
  // [PEN-FIX] pointercancel：Safari/触摸场景常见，做与 pointerup 等价的收尾，防状态悬挂
  function handleLostPointerCapture(ev) {
    try {
      if (typeof canvas.hasPointerCapture === 'function' ? canvas.hasPointerCapture(ev.pointerId) : true) {
        canvas.releasePointerCapture(ev.pointerId);
      }
    } catch (e) { /* no-op */ }

    // 与 pointerup 等价的落幕：把最后位置转成画布坐标，喂给旧的 handleMouseUp
    const { x, y } = getOffsetXYFromEvent(ev);
    handleMouseUp({ offsetX: x, offsetY: y, pointerType: ev.pointerType || 'unknown' });

    // 若还有 rAF 节流在排队，同步清掉（复用你在 handlePointerUp 的收尾逻辑思路）
    if (typeof moveRafId !== 'undefined' && moveRafId) {
      cancelAnimationFrame(moveRafId);
      moveRafId = null;
    }
    if (typeof lastMoveEvent !== 'undefined') {
      lastMoveEvent = null;
    }
  }

  function handleMouseDown(event) {
    var mouseX = event.offsetX;
    var mouseY = event.offsetY;

    if (!isDrawing) {
      // Check if clicked on a point
      for (var i = 0; i < points.length; i++) {
        var dx = mouseX - points[i].x;
        var dy = mouseY - points[i].y;
        if (dx * dx + dy * dy < options.pointRadius * options.pointRadius) {
          isDraggingPoint = true;
          hoverIndex = i;
          return;
        }
      }
      // Check if clicked inside the polygon
      if (isPointInPolygon(mouseX, mouseY)) {
        isDraggingPolygon = true;
        dragStartX = mouseX;
        dragStartY = mouseY;
        return;
      }
    }

    isDrawing = true;
    points.push({ x: mouseX, y: mouseY });
    draw();
  }

  function handleMouseMove(event) {
    var mouseX = event.offsetX;
    var mouseY = event.offsetY;

    if (isDrawing) {
      draw(event);
    } else if (isDraggingPoint) {
      points[hoverIndex] = { x: mouseX, y: mouseY };
      draw();
    } else if (isDraggingPolygon) {
      var dx = mouseX - dragStartX;
      var dy = mouseY - dragStartY;
      for (var i = 0; i < points.length; i++) {
        points[i].x += dx;
        points[i].y += dy;
      }
      draw();
      dragStartX = mouseX;
      dragStartY = mouseY;
    } else {
      hoverIndex = -1;
      for (var i = 0; i < points.length; i++) {
        var dx = mouseX - points[i].x;
        var dy = mouseY - points[i].y;
        if (dx * dx + dy * dy < options.pointRadius * options.pointRadius) {
          hoverIndex = i;
          canvas.style.cursor = 'pointer';
          return;
        } else {
          canvas.style.cursor = 'default';
        }
      }
    }
  }

  function handleMouseUp(event) {
    isDrawing = false;
    isDraggingPoint = false;
    isDraggingPolygon = false;
  }

  function draw(event) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = options.strokeStyle;
    ctx.lineWidth = options.lineWidth;
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (var i = 1; i < points.length; i++) {
      ctx.lineTo(points[i].x, points[i].y);
    }
    if (isDrawing && event) {
      ctx.lineTo(event.offsetX, event.offsetY);
    }
    ctx.closePath();
    ctx.fillStyle = options.fillColor;
    ctx.fill();
    ctx.stroke();

    drawPoints();
  }

  function drawPoints() {
    for (var i = 0; i < points.length; i++) {
      ctx.beginPath();
      ctx.arc(points[i].x, points[i].y, options.pointRadius, 0, Math.PI * 2);
      ctx.fillStyle = i === hoverIndex ? options.fillStyle : options.fillStyle;
      ctx.fill();
    }
  }

  function isPointInPolygon(x, y) {
    var inside = false;
    for (var i = 0, j = points.length - 1; i < points.length; j = i++) {
      var xi = points[i].x,
        yi = points[i].y;
      var xj = points[j].x,
        yj = points[j].y;
      var intersect = yi > y != yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  }

  function drawPolygonFromPoints(fillColor) {
    if (!points?.[0]?.x) {
      return;
    }
    // 找到最小和最大的 x 和 y 坐标，以便设置 canvas 尺寸
    var minX = points[0].x,
      maxX = points[0].x,
      minY = points[0].y,
      maxY = points[0].y;
    for (var i = 1; i < points.length; i++) {
      var point = points[i];
      minX = Math.min(minX, point.x);
      maxX = Math.max(maxX, point.x);
      minY = Math.min(minY, point.y);
      maxY = Math.max(maxY, point.y);
    }

    // 这边使用全覆盖
    minX = 0;
    minY = 0;
    maxX = canvas.width;
    maxY = canvas.height;

    // 计算 canvas 尺寸并创建 canvas 元素
    var canvasWidth = canvas.width; //maxX - minX + 1;
    var canvasHeight = canvas.height; //maxY - minY + 1;
    var canvas2 = document.createElement('canvas');
    canvas2.width = canvasWidth;
    canvas2.height = canvasHeight;
    var ctx = canvas2.getContext('2d');

    // 绘制多边形
    ctx.beginPath();
    ctx.moveTo(points[0].x - minX, points[0].y - minY);
    for (var i = 1; i < points.length; i++) {
      ctx.lineTo(points[i].x - minX, points[i].y - minY);
    }
    ctx.closePath();

    // 填充多边形区域
    ctx.fillStyle = fillColor;
    ctx.fill();

    return canvas2;
  }

  return {
    clear: function () {
      points = [];
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    },
    undo: function () {
      if (points && points.length > 0) {
        points.pop();
        // 重新清空并重绘预览
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        draw(); // 调用文件内已有的重绘函数
      }
    },    
    getPoints: function () {
      return points;
    },
    drawPolygonFromPoints: function (fillColor) {
      return drawPolygonFromPoints(fillColor);
    },
  };
};
