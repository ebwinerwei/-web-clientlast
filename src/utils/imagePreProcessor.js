// utils/imagePreProcessor.js
// 假设 t 函数和 message 对象需要在调用时传入

const MAX_SIZE_MB = 10;
const MAX_LONG_EDGE_DOWN = 2048;
const MAX_LONG_EDGE_UP = 1088;
const TARGET_LONG_EDGE_UP = 1344;

// 额外的校验常量，从 uploadValidator.js 复制过来
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const ALLOWED_SUFFIXES = ['.jpg', '.jpeg', '.png', '.webp'];

/**
 * 通用的图片预处理函数，用于 beforeUpload。
 * 执行：1. 大小/类型校验。 2. >2048px 缩小。 3. <1088px 放大。
 * * @param {File} file - 原始文件对象。
 * @param {Function} t - 多语言翻译函数。
 * @param {Object} message - Ant Design 的 message 组件。
 * @param {boolean} shouldUpscale - 是否启用长边 < 1088px 放大到 1344px 的逻辑。
 * @returns {Promise<File|Blob>} - 成功时返回处理后的新 File/Blob；失败时返回 Promise.reject。
 */
export const preprocessImageFile = (file, t, message, shouldUpscale) => {
  return new Promise((resolve, reject) => {
    // 1. 文件大小和类型校验
    const isImg = file.type.includes('image');
    if (!isImg) {
      message.error(t(`请上传图片`));
      return reject(false); // beforeUpload 返回 false
    }
    // [新增] MIME 类型和后缀名白名单校验 (来自 validateImageFile)
    const fileName = file.name.toLowerCase();
    const isAllowedType = ALLOWED_MIME_TYPES.includes(file.type);
    const hasValidSuffix = ALLOWED_SUFFIXES.some(suffix => fileName.endsWith(suffix));

    if (!isAllowedType && !hasValidSuffix) {
      message.error(t('対応形式：JPG、PNG、WebPのみ'));
      return reject(false); 
    }

    const img_size = file.size / 1024 / 1024;
    if (img_size > MAX_SIZE_MB) {
      message.info(t(`图片大小不能超过${MAX_SIZE_MB}M哦`));
      return reject(false); // beforeUpload 返回 false
    }

    // 2. 尺寸处理
    const img = new Image();
    img.src = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(img.src);
      
      const w = img.naturalWidth;
      const h = img.naturalHeight;
      const longEdge = Math.max(w, h);
      
      let targetW = w;
      let targetH = h;
      let shouldProcess = false;

      // a) 缩小逻辑：长边 > 2048px
      if (longEdge > MAX_LONG_EDGE_DOWN) {
        const scale = MAX_LONG_EDGE_DOWN / longEdge;
        targetW = Math.round(w * scale);
        targetH = Math.round(h * scale);
        shouldProcess = true;
      } 
      // b) 放大逻辑：长边 < 1088px (且启用放大)
      else if (shouldUpscale && longEdge > 0 && longEdge < MAX_LONG_EDGE_UP) {
        const scale = TARGET_LONG_EDGE_UP / longEdge;
        targetW = Math.round(w * scale);
        targetH = Math.round(h * scale);
        shouldProcess = true;
      }

      // c) 不需要处理
      if (!shouldProcess) {
        return resolve(file); // 返回原文件，继续上传流程
      }
      
      // 3. Canvas 处理
      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');

      if (ctx) {
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high'; 
        ctx.drawImage(img, 0, 0, targetW, targetH);

        canvas.toBlob(
          (blob) => {
            if (!blob) {
              // 极少数 Safari 场景：toBlob 可能返回 null
              message.warning(t('图片优化失败，将上传原图'));
              return resolve(file);
            }
            const fileLike = new File([blob], file.name, {
              type: file.type || 'image/jpeg',
              lastModified: Date.now(),
            });
            resolve(fileLike);
          },
          file.type || 'image/jpeg',
          1 // 质量 1 (无损)
        );        
      } else {
        // Canvas 上下文获取失败，回退到原图
        message.warning(t('图片优化失败，将上传原图'));
        resolve(file); 
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(img.src);
      message.error(t('图片文件加载失败，请重新选择'));
      reject(false);
    };
  });
};